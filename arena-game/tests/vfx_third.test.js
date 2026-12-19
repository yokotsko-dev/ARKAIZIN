import test from 'node:test';
import assert from 'node:assert/strict';
import { planThird } from '../src/ui/fx/third.js';

const U = (uid, characterId, o = {}) => ({ uid, characterId, arena: 0, hp: 90, maxHp: 90, atk: 30, ...o });
const plan = (kind, a, b, fx = {}, extra = {}) => planThird({ kind, side: 0, actor: kind === 'end' ? undefined : a[0]?.uid, target: b[0]?.uid, fx, state: { arenas: [{}], players: [{ board: a }, { board: b }] }, ...extra }).map(e => e.id);
const t = (text, kind = 'hurt') => [{ text, kind }];

test('Titan form needs the engine +40 HP and +10 ATK together', () => {
  assert.deepEqual(plan('attack', [U(1, 'x')], [U(2, 'eren', { hp: 40 })], { 2: [...t('+40 HP', 'heal'), ...t('+10 ATK', 'buff')] }), ['titanForm']);
  assert.deepEqual(plan('attack', [U(1, 'x')], [U(2, 'eren')], { 2: t('+10 ATK', 'buff') }), []);
});
test('Colossal Steam needs the 10 damage to the attacker; Fury needs its +5 ATK', () => {
  const hit = (who, o, fx) => plan('attack', [U(1, 'x')], [U(2, who, { defending: true, ...o })], fx);
  assert.deepEqual(hit('armin', {}, { 1: t('-10 HP') }), ['steamVent']);
  assert.deepEqual(hit('armin', {}, {}), []);
  assert.deepEqual(hit('eren', {}, { 2: t('+5 ATK', 'buff') }), ['furyHit']);
});
test('Boogie Woogie marks a thrown target; Armin orders list only buffed allies', () => {
  assert.equal(plan('attack', [U(1, 'todo')], [U(2, 'x')], { 2: [{ text: 'to B', kind: 'move' }] })[0], 'boogie');
  assert.deepEqual(plan('end', [], [U(2, 'x')]), []);
});
