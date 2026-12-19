import test from 'node:test';
import assert from 'node:assert/strict';
import { planTrio } from '../src/ui/fx/trio.js';

const U = (uid, characterId, o = {}) => ({ uid, characterId, arena: 0, hp: 90, maxHp: 90, atk: 30, ...o });
const plan = (kind, a, b, fx = {}, extra = {}) => planTrio({ kind, side: 0, actor: kind === 'end' ? undefined : a[0]?.uid, target: b[0]?.uid, fx, state: { arenas: [{}], players: [{ board: a }, { board: b }] }, ...extra }).map(e => e.id);
const hurt = [{ text: '-9 HP', kind: 'hurt' }];

test('Santen Kesshun only at full HP; Heavenly Speed only under the limit', () => {
  const hit = (who, o, atk, fx = {}) => plan('attack', [U(1, 'x', { atk })], [U(2, who, { defending: true, ...o })], fx);
  assert.deepEqual(hit('orihime', {}, 30), ['santen']);
  assert.deepEqual(hit('orihime', { hp: 60 }, 30, { 2: hurt }), []);
  assert.deepEqual(hit('maki', {}, 28), ['blur']);
  assert.deepEqual(hit('maki', {}, 40, { 2: hurt }), []);
  assert.deepEqual(hit('maki', { awakened: true }, 40, { 2: hurt }), ['blur']);
});
test('Hollow Mask needs the engine ATK gain', () => {
  const end = fx => plan('end', [], [U(2, 'ichigo', { perk: 'getsuga' })], fx);
  assert.deepEqual(end({ 2: [{ text: '+15 ATK', kind: 'buff' }] }), ['mask']);
  assert.deepEqual(end({}), []);
});
test('Heavenly Restriction awakens once', () => {
  const up = [{ text: '+16 ATK', kind: 'buff' }];
  assert.deepEqual(plan('end', [], [U(2, 'maki')], { 2: up }), ['awaken']);
  assert.deepEqual(plan('end', [], [U(2, 'maki', { awakened: true })], { 2: up }), []);
});
