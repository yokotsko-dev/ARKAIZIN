import test from 'node:test';
import assert from 'node:assert/strict';
import { planDuo } from '../src/ui/fx/duo.js';
import { describe } from '../src/engine/events.js';

const U = (uid, characterId, o = {}) => ({ uid, characterId, name: characterId, anime: characterId === 'jinwoo' ? 'sl' : 'jjk', arena: 0, hp: 90, maxHp: 90, atk: 30, ...o });
function plan(a, b, change, extra = []) {
  const before = { turn: 0, arenas: [{ name: 'A', anime: 'sl' }, { name: 'B', anime: 'jjk' }, { name: 'C' }], players: [{ core: 100, board: a }, { core: 100, board: b }] };
  const after = structuredClone(before);
  change(after.players[0].board, after.players[1].board);
  after.players[0].board.push(...extra);
  return planDuo(describe(before, { type: 'attack', uid: a[0].uid, target: b[0].uid }, after)).map(e => e.id);
}
const jw = o => U(1, 'jinwoo', { home: ['kill', 'beru', 1], ...o });
const kill = (a, b) => b.splice(0, 1);

test('arise only when the engine really summoned', () => {
  assert.ok(!plan([jw({ arena: 2 })], [U(2, 'x')], kill).includes('arise'));
  assert.ok(plan([jw({ arena: 2 })], [U(2, 'x')], kill, [U(9, 'shadow', { name: 'Shadow Soldier' })]).includes('arise'));
});
test('Beru and the Action reward never both play', () => {
  const summoned = plan([jw()], [U(2, 'x')], kill, [U(9, 'beru', { name: 'Beru (Shadow)' })]);
  assert.ok(summoned.includes('beru') && !summoned.includes('command'));
  const reward = plan([jw({ beru: true })], [U(2, 'x')], kill);
  assert.ok(reward.includes('command') && !reward.includes('beru'));
});
test('exchange needs a real swap', () => {
  const run = change => plan([U(1, 'x')], [U(2, 'jinwoo', { defending: true }), U(3, 'y', { arena: 1 })], change);
  assert.ok(run((a, b) => { b[0].arena = 1; b[1].arena = 0; }).includes('exchange'));
  assert.ok(!run((a, b) => { b[0].hp = 60; }).includes('exchange'));
});
test('Resonance reaches nailed enemies in other arenas; third Nail is Hairpin', () => {
  const ids = plan([U(1, 'nobara')], [U(2, 'x', { nails: 2 }), U(3, 'y', { arena: 2, nails: 1 })], (a, b) => { b[0].hp = 40; b[1].hp = 85; });
  assert.deepEqual(ids, ['nail', 'resonance']);
});
test('curse needs a guard; backlash needs the home arena', () => {
  const hit = (a, b) => { a[0].hp = 70; b[0].hp = 80; };
  const run = o => plan([U(1, 'x', { nails: 1 })], [U(2, 'nobara', { home: ['hurt', 'hairpin', 8], ...o })], hit);
  assert.deepEqual(run({ defending: true, arena: 1 }), ['curse', 'backlash']);
  assert.deepEqual(run({ arena: 0 }), []);
});
