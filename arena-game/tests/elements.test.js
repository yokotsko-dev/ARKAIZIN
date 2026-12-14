import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, createMatch } from '../src/engine/match.js';
import { characters, arenas } from '../src/data/sample.js';
import { ELEMENT as E } from '../src/engine/config.js';

// Bare-bones state: plain units with no perk so only the element passive is measured.
const unit = (uid, element, o = {}) => ({ uid, id: 'x' + uid, characterId: 'x' + uid, name: 'X' + uid, anime: 'none', element, rarity: 'R', hp: 100, maxHp: 100, atk: 20, arena: 0, used: false, defending: false, ...o });
const mk = (mine, theirs, o = {}) => {
  const s = createMatch(arenas.slice(0, 3), [characters, characters]);
  s.players[0].board = mine; s.players[1].board = theirs; s.turnNo = 10; s.turn = 0; s.actions = 3; Object.assign(s, o);
  return s;
};

test('Terra takes the same 15% less from every attacker', () => {
  for (const el of ['Aqua', 'Inferno', 'Volt', 'Terra']) {
    const s = apply(mk([unit(1, el, { atk: 40 })], [unit(2, 'Terra')]), { type: 'attack', uid: 1, target: 2 });
    const t = s.players[1].board[0];
    assert.equal(100 - t.hp, 34, `${el} -> Terra`);
  }
  const plain = apply(mk([unit(1, 'Volt', { atk: 40 })], [unit(2, 'Inferno')]), { type: 'attack', uid: 1, target: 2 });
  assert.equal(100 - plain.players[1].board[0].hp, 40, 'non-Terra takes full damage');
});

test('Aqua can never be stunned or debuffed; others still can', () => {
  const vs = (el, setup) => { const s = mk([unit(1, 'Inferno')], [unit(2, el, { atk: 30 })]); setup(s.players[1].board[0], s); return s; };
  // Direct engine check: attacker effects that stun / lower ATK / bind / burn / freeze land on non-Aqua only.
  for (const [el, immune] of [['Aqua', true], ['Volt', false]]) {
    const s = mk([{ ...unit(1, 'Inferno'), perk: 'chill', atkStyle: 'frost' }], [unit(2, el, { atk: 30 })]); // chill: -10 ATK, frost: no defend
    const t = apply(s, { type: 'attack', uid: 1, target: 2 }).players[1].board[0];
    assert.equal(t.atk, immune ? 30 : 20, `${el} ATK`);
    assert.equal(!!t.noDefend, !immune, `${el} freeze`);
  }
  for (const [el, immune] of [['Aqua', true], ['Terra', false]]) {
    const s = mk([{ ...unit(1, 'Inferno'), perk: 'shadow' }], [unit(2, el)]); // shadow: stun after hit
    const t = apply(s, { type: 'attack', uid: 1, target: 2 }).players[1].board[0];
    assert.equal(!!t.stunned, !immune, `${el} stun`);
  }
  const s = mk([unit(1, 'Inferno')], [unit(2, 'Aqua')]);
  s.players[1].board[0].burn = 2; s.players[1].board[0].poison = 2; s.players[1].board[0].rooted = 1;
  const t = apply(s, { type: 'defend', uid: 1 }).players[1].board[0];
  assert.deepEqual([t.burn, t.poison, t.rooted], [0, 0, 0], 'DoTs and bind are wiped');
  // An Aqua unit hit by something that stuns it still takes its turn.
  const k = mk([unit(1, 'Inferno')], [unit(2, 'Aqua')], {});
  k.players[1].board[0].stunned = true;
  const e = apply(apply(apply(k, { type: 'defend', uid: 1 }), { type: 'end' }), { type: 'end' });
  assert.equal(e.players[1].board[0].used, false);
});

test('Inferno hits the Core harder; other elements are unchanged', () => {
  const inf = apply(mk([unit(1, 'Inferno', { atk: 32 })], []), { type: 'core', uid: 1 });
  assert.equal(200 - inf.players[1].core, Math.ceil(32 * E.Inferno.coreMult));
  const aq = apply(mk([unit(1, 'Aqua', { atk: 32 })], []), { type: 'core', uid: 1 });
  assert.equal(200 - aq.players[1].core, 32);
});

test('Volt first move each turn is free and keeps the unit ready; the 2nd move costs an Action', () => {
  let s = apply(mk([unit(1, 'Volt'), unit(2, 'Aqua')], [unit(3, 'Terra', { arena: 1 })]), { type: 'move', uid: 1, arena: 1 });
  assert.equal(s.actions, 3, 'no Action spent');
  assert.equal(s.players[0].board[0].used, false, 'unit can still act');
  s = apply(s, { type: 'attack', uid: 1, target: 3 });            // move then attack in the same turn
  assert.equal(s.actions, 2);
  let t = apply(mk([unit(1, 'Volt')], []), { type: 'move', uid: 1, arena: 1 });
  t = apply(t, { type: 'move', uid: 1, arena: 2 });               // second move is a normal move
  assert.equal(t.actions, 2); assert.equal(t.players[0].board[0].used, true);
  const non = apply(mk([unit(1, 'Aqua')], []), { type: 'move', uid: 1, arena: 1 });
  assert.equal(non.actions, 2, 'non-Volt still pays');
});

test('Volt free move resets next turn and works with 0 Actions left', () => {
  let s = mk([unit(1, 'Volt')], [], { actions: 0 });
  s = apply(s, { type: 'move', uid: 1, arena: 1 });
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  assert.equal(s.players[0].board[0].voltMoves, 0);
  s = apply(s, { type: 'move', uid: 1, arena: 2 });
  assert.equal(s.actions, 3);
});
