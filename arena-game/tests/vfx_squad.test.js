import test from 'node:test';
import assert from 'node:assert/strict';
import { planSquad } from '../src/ui/fx/squad.js';

const U = (uid, characterId, o = {}) => ({ uid, characterId, arena: 0, hp: 90, maxHp: 90, atk: 30, ...o });
const plan = (kind, a, b, fx = {}) => planSquad({ kind, side: 0, actor: kind === 'end' ? undefined : a[0].uid, target: b[0]?.uid, fx, state: { arenas: [{}], players: [{ board: a }, { board: b }] } });
const ids = (...args) => plan(...args).map(e => e.id);

test('Black Flash needs two Flow', () => {
  assert.deepEqual(ids('attack', [U(1, 'yuji', { flow: 1 })], [U(2, 'x')]), ['fist']);
  assert.deepEqual(ids('attack', [U(1, 'yuji', { flow: 2 })], [U(2, 'x')]), ['blackFlash']);
});
test('defences need a guard', () => {
  const attacked = (who, o, fx) => ids('attack', [U(1, 'x')], [U(2, who, o)], fx);
  assert.deepEqual(attacked('megumi', { defending: true }, {}), ['sink']);
  assert.deepEqual(attacked('megumi', {}, {}), []);
  assert.deepEqual(attacked('mikasa', { defending: true }, { 1: [{ text: '-8 HP', kind: 'hurt' }] }), ['parry']);
});
test('second impact plays for the incoming side only', () => {
  assert.deepEqual(ids('end', [], [U(2, 'x', { delayed: 12 })]), ['echo']);
  assert.deepEqual(ids('end', [U(1, 'x', { delayed: 12 })], []), []);
});
