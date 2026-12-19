import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { createRiftRun, generateFloors, relicDraft, createTagMatch, enemyDeckForRun, bossBattleConfig, loadRun, saveRun, RIFT_KEY } from '../src/engine/riftRun.js';
import { arenas, characters } from '../src/data/sample.js';

test('Rift maps and relic drafts are deterministic',()=>{
  assert.deepEqual(generateFloors(123,8),generateFloors(123,8));
  const run=createRiftRun({deckA:characters.slice(0,15),deckB:characters.slice(15,30),seed:123,maxFloors:8});
  assert.deepEqual(relicDraft(run),relicDraft(structuredClone(run)));
});
test('run enemy decks are seeded and elite/bosses scale modestly',()=>{
  const normal=enemyDeckForRun(4,'normal',77,characters), elite=enemyDeckForRun(4,'elite',77,characters);
  assert.deepEqual(normal,enemyDeckForRun(4,'normal',77,characters));assert.equal(normal.length,15);
  assert.ok(elite.reduce((n,c)=>n+c.atk,0)>normal.reduce((n,c)=>n+c.atk,0));
});
test('boss phases telegraph distinct arena pressure and scale enemy power',()=>{
  const one=bossBattleConfig({currentFloor:7,bossPhase:1,seed:90},arenas.slice(0,3),characters);
  const three=bossBattleConfig({currentFloor:7,bossPhase:3,seed:90},arenas.slice(0,3),characters);
  assert.notEqual(one.telegraph,three.telegraph);assert.ok(three.enemyDeck.reduce((a,c)=>a+c.atk,0)>one.enemyDeck.reduce((a,c)=>a+c.atk,0));
});
test('tag match preserves separate deck zones and charges one action',()=>{
  let s=createTagMatch(arenas.slice(0,3),characters.slice(0,15),characters.slice(15,30),characters.slice(30,45));
  const core=s.players[0].core, board=structuredClone(s.players[0].board), before=s.actions;
  const handA=s.players[0].hand.map(c=>c.id);
  s=apply(s,{type:'switchDeck'});
  assert.equal(s.players[0].activeDeck,1);assert.equal(s.actions,before-1);assert.equal(s.players[0].core,core);assert.deepEqual(s.players[0].board,board);
  assert.throws(()=>apply(s,{type:'switchDeck'}),/Already switched/);
  const handB=s.players[0].hand.map(c=>c.id), deckB=s.players[0].deck.map(c=>c.id);
  s=apply(s,{type:'end'});s=apply(s,{type:'end'});s=apply(s,{type:'switchDeck'});
  assert.deepEqual(s.players[0].hand.map(c=>c.id),handA);assert.deepEqual(s.players[0].decks[1].hand.map(c=>c.id),handB);assert.deepEqual(s.players[0].decks[1].deck.map(c=>c.id),deckB);
});
test('Borrowed Core grants one nonrecursive free switch below 40 percent',()=>{
  const s=createTagMatch(arenas.slice(0,3),characters.slice(0,15),characters.slice(15,30),characters.slice(30,45),0,['borrowed-core']);
  s.players[0].core=79;const actions=s.actions;
  const n=apply(s,{type:'switchDeck'});assert.equal(n.actions,actions);
});
test('Twin Resonance buffs strongest unit on switch once',()=>{
  const s=createTagMatch(arenas.slice(0,3),characters.slice(0,15),characters.slice(15,30),characters.slice(30,45),0,['twin-resonance']);
  s.players[0].board=[{uid:99,atk:21,arena:0,hp:50,maxHp:50}];
  const n=apply(s,{type:'switchDeck'});assert.equal(n.players[0].board[0].atk,27);
});
test('run save resumes valid state and preserves malformed input for recovery',()=>{
  const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  const run=createRiftRun({deckA:characters.slice(0,15),deckB:characters.slice(15,30),seed:92,maxFloors:7});
  saveRun(run,storage);assert.equal(loadRun(storage).id,run.id);
  storage.setItem(RIFT_KEY,'{corrupt');assert.equal(loadRun(storage),null);assert.ok(storage.getItem(`${RIFT_KEY}.recovery`));assert.equal(storage.getItem(RIFT_KEY),'{corrupt');
});
test('Echo Draft creates one temporary token and never echoes the token',()=>{
  const s=createTagMatch(arenas.slice(0,3),characters.slice(0,15),characters.slice(15,30),characters.slice(30,45),0,['echo-draft']);
  s.turn=1;s.players[1].board=[{uid:100,arena:0,hp:40,maxHp:40,atk:40,used:false}];
  s.players[0].board=[{uid:101,arena:0,hp:1,maxHp:1,atk:0,used:true}];
  const n=apply(s,{type:'attack',uid:100,target:101});
  assert.equal(n.players[0].board.length,1);assert.equal(n.players[0].board.filter(u=>u.isEcho).length,1);
});
