import test from 'node:test';
import assert from 'node:assert/strict';
import { planPair } from '../src/ui/fx/pair.js';

const U = (uid, characterId, o = {}) => ({ uid, characterId, arena: 0, atk: 30, ...o });
const ids = (kind, a, b, fx = {}, o = {}) => planPair({ kind, side: 0, actor: a[0]?.uid, target: b[0]?.uid, fx, state: { arenas: [{ anime: 'x' }], players: [{ board: a }, { board: b }] }, ...o }).map(e => e.id);
const hurt = [{ text: '-10 HP', kind: 'hurt' }];

test('defences need a guard and a result', () => {
  assert.ok(ids('attack', [U(1, 'x')], [U(2, 'reze', { defending: true })], { 1: hurt }).includes('blastoff'));
  assert.ok(!ids('attack', [U(1, 'x')], [U(2, 'reze')], { 1: hurt }).includes('blastoff'));
  assert.ok(ids('attack', [U(1, 'x')], [U(2, 'todoroki', { defending: true })], { 1: [{ text: 'Bound!', kind: 'debuff' }] }).includes('iceBarrier'));
  assert.ok(ids('attack', [U(1, 'x')], [U(2, 'todoroki')], { 2: hurt }).includes('todoHurt'));
});
test('Half-Cold Half-Hot follows fireTurn for the incoming side only', () => {
  const end = o => ids('end', [], [U(2, 'todoroki', { perk: 'halfcold', ...o })], {}, { actor: undefined });
  assert.deepEqual(end({}), ['coldTurn']);
  assert.deepEqual(end({ fireTurn: true }), ['hotTurn']);
  assert.deepEqual(ids('end', [U(1, 'todoroki', { perk: 'halfcold' })], [], {}, { actor: undefined }), []);
});
