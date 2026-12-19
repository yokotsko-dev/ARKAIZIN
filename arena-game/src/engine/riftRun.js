import { PROPOSED } from './config.js';
import { createMatch } from './match.js';

export const RIFT_KEY = 'riftRunState';
const VERSION = 1;
const RELICS = [
  { id:'twin-resonance', name:'Twin Resonance', rarity:'Rare', category:'Tag', description:'Switching decks grants +6 ATK to your strongest unit.', hook:'onTagSwitch' },
  { id:'borrowed-core', name:'Borrowed Core', rarity:'Epic', category:'Survival', description:'Below 40% Core HP, your first switch each turn is free.', hook:'onTagSwitch' },
  { id:'echo-draft', name:'Echo Draft', rarity:'Rare', category:'Combat', description:'Your first defeated unit each turn can leave a 1 HP Echo.', hook:'onUnitDeath' },
  { id:'overdrive-cleave', name:'Overdrive Cleave', rarity:'Epic', category:'Combat', description:'Your second attack each turn splashes adjacent Arenas.', hook:'onAttack' },
  { id:'field-medic', name:'Field Medic', rarity:'Common', category:'Survival', description:'Restore 8 Core HP after each battle.', hook:'onFloorClear' },
  { id:'arena-reader', name:'Arena Reader', rarity:'Common', category:'Arena', description:'Your units gain +2 ATK in their home Arena.', hook:'passive' },
  { id:'rift-tax', name:'Rift Tax', rarity:'Cursed', category:'Cursed', description:'Start each battle with 15 less Core HP; elite rewards improve.', hook:'passive' },
  { id:'first-blood', name:'First Blood', rarity:'Rare', category:'Card Synergy', description:'The first unit you play each battle gains +5 ATK.', hook:'onCardPlayed' },
  { id:'phase-crystal', name:'Phase Crystal', rarity:'Legendary', category:'Boss', description:'Heal 20 Core HP when a boss changes phase.', hook:'onBossPhaseChange' }
];
const clone = x => structuredClone(x);
export function seeded(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
export function generateFloors(seed, maxFloors=7) {
  if (![7,8,9,10].includes(maxFloors)) throw new Error('Run length must be 7–10 floors');
  const rng=seeded(seed), floors=[];
  for(let i=0;i<maxFloors;i++) { const boss=i===maxFloors-1; const types=boss?['boss']:i<2?['normal','normal','event','treasure']:['normal','elite','event','treasure']; floors.push({ index:i,id:`f${i}`,nodes:Array.from({length:i===0||boss?1:2},(_,j)=>({id:`f${i}n${j}`,type:boss?'boss':types[Math.floor(rng()*types.length)],seed:Math.floor(rng()*0xffffffff),completed:false, next:[]})) }); }
  floors.forEach((f,i)=>f.nodes.forEach((n,j)=>n.next=i===maxFloors-1?[]:floors[i+1].nodes.map(x=>x.id))); return floors;
}
export function createRiftRun({deckA,deckB,maxFloors=7,seed=Date.now(),difficulty='Standard'}) {
  if(!Array.isArray(deckA)||!Array.isArray(deckB)||deckA.length!==PROPOSED.deckSize||deckB.length!==PROPOSED.deckSize) throw new Error('Choose two complete decks');
  for(const d of [deckA,deckB]) if(new Set(d.map(c=>c.characterId)).size!==d.length) throw new Error('Each deck needs unique characters');
  const decks=[clone(deckA),clone(deckB)];
  return {schemaVersion:VERSION,id:`rift-${seed}`,seed,maxFloors,currentFloor:0,activeDeck:0,deckSnapshots:decks,match:null,relics:[],modifiers:[],floorMap:generateFloors(seed,maxFloors),pending:null,bossPhase:0,status:'map',difficulty,history:{floors:0,battles:0,upgrades:[],startedAt:Date.now()}};
}
export function validateRun(run) { return !!run&&run.schemaVersion===VERSION&&Array.isArray(run.deckSnapshots)&&run.deckSnapshots.length===2&&Array.isArray(run.floorMap)&&run.floorMap.length===run.maxFloors&&['map','battle','reward','draft','victory','defeat'].includes(run.status); }
export function relicPool(){return clone(RELICS);}
export function relicDraft(run) { const rng=seeded(run.seed+run.currentFloor*7919+run.relics.length); const pool=RELICS.filter(r=>!run.relics.some(x=>x.id===r.id)); for(let i=pool.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];} return pool.slice(0,3); }
export function startFloor(run, arenas, enemyDeck) { const next=clone(run); next.match=createMatch(arenas,[next.deckSnapshots[0],enemyDeck]); next.status='battle'; return next; }
export function createTagMatch(arenas, deckA, deckB, enemyDeck, first=0, relics=[]) {
  const match=createMatch(arenas,[deckA,enemyDeck],first), p=match.players[0];
  const n=match.turn===0?5:6;
  const zoneA={hand:p.hand,deck:p.deck,discard:p.discard};
  const ordered=[...deckB];
  const zoneB={hand:ordered.slice(0,n),deck:ordered.slice(n),discard:[]};
  p.decks=[zoneA,zoneB]; p.activeDeck=0; p.switchedTurn=-1; p.riftRelics=relics.map(r=>typeof r==='string'?r:r.id);
  if(p.riftRelics.includes('rift-tax'))p.core=Math.max(1,p.core-15);
  return match;
}
export function enemyDeckForRun(floor, type, seed, allCharacters) {
  const rng=seeded((seed>>>0)+floor*104729+(type==='boss'?971: type==='elite'?313:0));
  const pool=[...allCharacters];
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  const scale=type==='boss'?0.12:type==='elite'?0.07:Math.min(0.04,Math.max(0,floor)*0.006);
  return pool.slice(0,15).map(c=>({...c,atk:Math.round(c.atk*(1+scale)),hp:Math.round(c.hp*(1+scale))}));
}
export function bossBattleConfig(run, sourceArenas, allCharacters) {
  const phase=Math.max(1,run.bossPhase??1), arenas=clone(sourceArenas);
  const target=arenas[phase%arenas.length];
  target.text=`${target.text} Rift Boss Phase ${phase}: enemy units gain pressure.`;
  target.effect={...(target.effect??{}),atk:(target.effect?.atk??0)+(phase-1)*3};
  const deck=enemyDeckForRun(run.currentFloor,'boss',run.seed+phase*997,allCharacters).map(c=>({...c,atk:Math.round(c.atk*(1+(phase-1)*0.08)),hp:Math.round(c.hp*(1+(phase-1)*0.08))}));
  return {phase,arenas,enemyDeck:deck,telegraph:phase===1?'The boss tests your defenses across the Arenas.':phase===2?'The boss distorts an Arena and increases pressure.':'Overdrive: the boss enters its final assault.'};
}
export function saveRun(run, storage=globalThis.localStorage) { storage?.setItem(RIFT_KEY,JSON.stringify(run)); }
export function loadRun(storage=globalThis.localStorage) {
  try {
    const raw=storage?.getItem(RIFT_KEY); if(!raw)return null;
    let x; try{x=JSON.parse(raw);}catch(error){storage?.setItem(`${RIFT_KEY}.recovery`,JSON.stringify({raw,reason:'invalid-json',recoveredAt:Date.now()}));return null;}
    if(validateRun(x))return x;
    if(x&&typeof x==='object'&&Array.isArray(x.deckSnapshots)&&x.deckSnapshots.length===2&&Array.isArray(x.floorMap)){
      const recovered={...x,schemaVersion:VERSION,status:['map','battle','draft','reward','victory','defeat'].includes(x.status)?x.status:'map',pending:x.pending??null,match:x.match??null};
      if(validateRun(recovered)){storage?.setItem(`${RIFT_KEY}.recovery`,JSON.stringify({reason:'schema-recovered',recoveredAt:Date.now(),runId:x.id??null}));storage?.setItem(RIFT_KEY,JSON.stringify(recovered));return recovered;}
    }
    storage?.setItem(`${RIFT_KEY}.recovery`,JSON.stringify({raw,reason:'invalid-run-shape',recoveredAt:Date.now()}));return null;
  } catch { return null; }
}
export function abandonRun(storage=globalThis.localStorage) { storage?.removeItem(RIFT_KEY); }
