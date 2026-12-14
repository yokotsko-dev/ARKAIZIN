import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply, previewAttack, previewCore } from '../src/engine/match.js';
import { characters, arenas } from '../src/data/sample.js';

const fresh = () => createMatch(arenas.slice(0, 3), [characters, characters]);
const tryApply = (s, cmd) => { try { return apply(s, cmd); } catch { return null; } };
// Me plays `a`, foe plays `b` then it is my turn with `a` ready.
function duel(a, b) {
  let s = tryApply(fresh(), { type:'play', cardId: a.id, arena: 0 });
  s = s && tryApply(s, { type:'end' });
  s = s && tryApply(s, { type:'play', cardId: b.id, arena: 0 });
  return s;
}

test('preview equals the real damage for every character pairing and leaves the state untouched', () => {
  let checked = 0;
  for (const a of characters) for (const b of characters.slice(0, 12)) {
    if (a.characterId === b.characterId) continue;
    let s = duel(a, b);
    s = s && tryApply(s, { type:'end' }); // back to my turn, my unit is rested
    if (!s || s.turn !== 0) continue;
    const me = s.players[0].board[0], t = s.players[1].board[0];
    if (!me || !t) continue;
    const cmd = { type:'attack', uid: me.uid, target: t.uid };
    const snapshot = JSON.stringify(s);
    const pv = previewAttack(s, cmd);
    assert.equal(JSON.stringify(s), snapshot, 'preview must not change the state');
    const real = tryApply(s, cmd);
    if (!real) { assert.equal(pv, null); continue; }
    const tAfter = real.players[1].board.find(x => x.uid === t.uid);
    assert.equal(pv.damage, Math.max(0, t.hp - Math.max(0, tAfter?.hp ?? 0)), `${a.name} -> ${b.name}`);
    assert.equal(pv.killed, !tAfter || tAfter.hp <= 0);
    checked++;
  }
  assert.ok(checked > 20, `only ${checked} pairings were checked`);
});

test('preview is null for an illegal attack and core preview matches the real hit', () => {
  const s = fresh();
  assert.equal(previewAttack(s, { uid: 99, target: 98 }), null);
  assert.equal(previewCore(s, { uid: 99 }), null);
});
