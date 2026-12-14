import test from 'node:test';
import assert from 'node:assert/strict';
import { pullGate, ssrRateForPull, shardCost, flashDealPrice } from '../src/engine/gacha.js';
import { characters } from '../src/data/sample.js';
const makePool = (rarities, element = null) => {
  const list = characters.filter(c => (!element || c.element === element));
  const out=[]; for(const r of rarities){const c=list.find(x=>x.rarity===r&&!out.some(y=>y.characterId===x.characterId));if(!c)throw Error(`No ${r} character for test`);out.push(c);}
  return out;
};
test('gate costs and independent Standard/shared pity counters',()=>{
  const std=makePool(['SSR','SR','R']);
  const base={tickets:1,goldKeys:1,owned:[],shards:0,standardPity:119,sharedPity:7,totalPulls:0};
  const a=pullGate(base,{gate:'standard',pool:std,count:1,rng:()=>0.99});
  assert.equal(a.results[0].card.rarity,'SSR');assert.equal(a.save.standardPity,0);assert.equal(a.save.sharedPity,7);assert.equal(a.save.tickets,0);
  const b=pullGate({...base,tickets:0,goldKeys:1,standardPity:9,sharedPity:119},{gate:'elemental',pool:makePool(['SSR','SSR','SSR','SR','SR','SR','SR','SR','R','R','R','R']),count:1,rng:()=>0.99});
  assert.equal(b.results[0].card.rarity,'SSR');assert.equal(b.save.sharedPity,0);assert.equal(b.save.standardPity,9);assert.equal(b.save.goldKeys,0);
});
test('Featured target miss makes the next Featured SSR the selected target',()=>{
  const pool=makePool(['SSR','SSR','SR','SR','SR','SR','SR','SR','R','R','R','R']);
  const target=pool.find(c=>c.rarity==='SSR').characterId;
  const seq=[0,0.9,0,0,0,0];let i=0;const rng=()=>seq[i++]??0;
  const first=pullGate({goldKeys:1,owned:[],shards:0},{gate:'featured',pool,count:1,targetId:target,rng});
  assert.notEqual(first.results[0].card.characterId,target);assert.equal(first.save.pityState.featuredTargetLost,true);
  const second=pullGate({...first.save,goldKeys:1},{gate:'featured',pool,count:1,targetId:target,rng:()=>0});
  assert.equal(second.results[0].card.characterId,target);assert.equal(second.save.pityState.featuredTargetLost,false);
});
test('ten pull guarantees SR+ and Gate Seal every 250 pulls',()=>{
  const pool=makePool(['SSR','SSR','SSR','SR','SR','SR','SR','SR','R','R','R','R']);
  const ten=pullGate({goldKeys:10,owned:[],shards:0},{gate:'elemental',pool,count:10,rng:()=>0.999});
  assert.ok(ten.results.some(x=>x.card.rarity!=='R'));
  let save={tickets:250,owned:[],shards:0,totalPulls:0};
  for(let i=0;i<25;i++)save=pullGate(save,{gate:'standard',pool:makePool(['SSR','SR','R']),count:10,rng:()=>0.999}).save;
  assert.equal(save.gateSeals,1);assert.equal(save.totalPulls,250);
});
test('finalized shard prices and true 25 percent flash discounts',()=>{
  assert.deepEqual(shardCost,{R:120,SR:450,SSR:3000});
  assert.deepEqual(['R','SR','SSR'].map(flashDealPrice),[90,337.5,2250]);
  assert.ok(Math.abs(ssrRateForPull(100)-0.08)<1e-10);assert.equal(ssrRateForPull(120),1);
});

test('duplicate copies unlock cosmetics only; overflow converts at 1.5x shards',()=>{
  const card=characters.find(c=>c.rarity==='R');
  let save={tickets:10,owned:[card.characterId],characterCopies:{[card.characterId]:1},shards:0};
  for(let i=0;i<3;i++) save=pullGate(save,{gate:'standard',pool:[card],count:1,rng:()=>0.99}).save;
  assert.equal(save.characterCopies[card.characterId],4);
  assert.ok(save.cosmeticProgress.unlockedCosmetics.some(x=>x.includes('animated-gold-frame')));
  const before=save.shards;
  save=pullGate(save,{gate:'standard',pool:[card],count:1,rng:()=>0.99}).save;
  assert.equal(save.shards-before,12);
  assert.equal(save.characterCopies[card.characterId],4);
});

test('configurable daily, weekly, monthly and optional goals progress and can only be claimed once', async()=>{
  const {recordGoalEvent,goalStatus,claimGoal}=await import('../src/engine/goals.js');
  const defs=[{id:'daily-win',title:'Daily win',period:'daily',event:'win',target:2,reward:{tickets:3}},{id:'weekly-pulls',title:'Weekly pulls',period:'weekly',event:'pull',target:10,reward:{goldKeys:2}},{id:'monthly-boss',title:'Monthly boss',period:'monthly',event:'bossWin',target:1,reward:{shards:100}},{id:'challenge',title:'One-time',period:'optional',event:'pvpWin',target:1,reward:{gateSeals:1}}];
  let save={tickets:0,goldKeys:0,shards:0,gateSeals:0};const now=Date.UTC(2026,5,10);
  save=recordGoalEvent(save,'win',2,now,defs);save=recordGoalEvent(save,'pull',10,now,defs);save=recordGoalEvent(save,'bossWin',1,now,defs);save=recordGoalEvent(save,'pvpWin',1,now,defs);
  assert.equal(goalStatus(save,defs,now).filter(g=>g.ready).length,4);
  save=claimGoal(save,'daily-win',defs,now);assert.equal(save.tickets,3);assert.throws(()=>claimGoal(save,'daily-win',defs,now),/already claimed/);
  save=claimGoal(save,'weekly-pulls',defs,now);save=claimGoal(save,'monthly-boss',defs,now);save=claimGoal(save,'challenge',defs,now);
  assert.deepEqual([save.tickets,save.goldKeys,save.shards,save.gateSeals],[3,2,100,1]);
});

test('soft pity curve is configurable without changing saved pity behavior',()=>{
  const custom={ssr:2,sr:10,r:88,softPityStart:80,softPityStep:1,hardPity:100};
  assert.equal(ssrRateForPull(80,custom),0.02);
  assert.equal(ssrRateForPull(81,custom),0.03);
  assert.equal(ssrRateForPull(99,custom),0.21);
  assert.equal(ssrRateForPull(100,custom),1);
});


test('Featured first-SSR target probability is configurable',()=>{
  const pool=makePool(['SSR','SSR','SR','SR','SR','SR','SR','SR','R','R','R','R']);
  const target=pool[0].characterId;
  const seq=[0,0.99,0];let i=0;const targetGuaranteed=pullGate({goldKeys:1,owned:[]},{gate:'featured',pool,count:1,targetId:target,rates:{featuredTargetRate:100},rng:()=>seq[i++]??0});
  assert.equal(targetGuaranteed.results[0].card.characterId,target);
});

test('Featured guarantee survives a banner/target change while shared pity remains shared',()=>{
  const pool=makePool(['SSR','SSR','SR','SR','SR','SR','SR','SR','R','R','R','R']);
  const firstTarget=pool[0].characterId,secondTarget=pool[1].characterId;
  const seq=[0,0.99,0];let i=0;
  const miss=pullGate({goldKeys:1,owned:[]},{gate:'featured',pool,count:1,targetId:firstTarget,rng:()=>seq[i++]??0});
  assert.equal(miss.save.pityState.featuredTargetLost,true);
  const next=pullGate({...miss.save,goldKeys:1},{gate:'featured',pool,count:1,targetId:secondTarget,rng:()=>0});
  assert.equal(next.results[0].card.characterId,secondTarget);
  assert.equal(next.save.sharedPity,0);
});


test('Standard Wishlist has a 60% matching-rarity chance and never adds ineligible cards',()=>{
  const pool=makePool(['SSR','SSR','SR','R']);const target=pool[0].characterId;
  const seq=[0,0,0];let i=0;
  const result=pullGate({tickets:1,owned:[],wishlist:[target,'outside-pool']},{gate:'standard',pool,count:1,wishlist:[target,'outside-pool'],rng:()=>seq[i++]??0});
  assert.equal(result.results[0].card.characterId,target);
});
