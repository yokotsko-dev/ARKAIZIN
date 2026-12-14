import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, perkText } from '../src/data/sample.js';
import { attacks, defenses } from '../src/engine/styles.js';
import { PROPOSED as P } from '../src/engine/config.js';
import { viewFor } from '../server/rooms.js';

const by = id => characters.find(c => c.characterId === id);
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 0, maxHp: c.hp, used: false, defending: false, ...extra }; };
const foeU = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 20, anime: 'x', element: 'Inferno', rarity: 'SR', name: 'Dummy', used: false, defending: false, ...extra });
const NEUTRAL = ['hidden-leaf', 'natagumo', 'soul-society'].map(id => ({ ...arenas.find(a => a.id === id), anime: 'none' }));
const game = (mine, theirs) => {
  const s = createMatch(NEUTRAL, [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = mine; s.players[1].board = theirs; s.turnNo = 6; s.nextUid = 50;
  return s;
};
const playIt = (s, id) => { s.players[0].hand = [by(id)]; s.plays = 5; return apply(s, { type: 'play', cardId: by(id).id, arena: 0 }); };

test('four new fighters are fully wired', () => {
  for (const id of ['pain', 'urahara', 'mahito', 'toga']) {
    const c = by(id);
    assert.ok(perkText[c.perk] && attacks[c.atkStyle] && defenses[c.defStyle], id);
    assert.equal(c.names.length, 4); assert.equal(c.why.length, 4);
  }
});
test('Pain: pushes on arrival, pulls from any arena, rebirth', () => {
  let s = playIt(game([], [foeU(2)]), 'pain');
  assert.notEqual(s.players[1].board[0].arena, 0);
  s = apply(game([put('pain')], [foeU(2, { arena: 2 })]), { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].arena, 0);
  s = game([foeU(2, { atk: 500 })], [put('pain')]);
  s.players[1].discard = [put('toga', {}, 7)];
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.ok(s.players[1].hand.some(c => c.characterId === 'toga'));
});
test('Urahara: traps spring on an entering enemy, and online seats see the right owner', () => {
  let s = playIt(game([], [foeU(2, { arena: 2 })]), 'urahara');
  assert.equal(s.traps.length, 2);
  assert.ok(viewFor(s, 1).traps.every(t => t.owner === 1));
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'move', uid: 2, arena: 1 });
  const e = s.players[1].board[0];
  assert.equal(e.hp, 82); assert.equal(e.rooted, 2); assert.equal(s.traps.length, 1);
});
test('Mahito: max HP drops and a kill makes a Transfigured Human', () => {
  let s = apply(game([put('mahito')], [foeU(2)]), { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].maxHp, 90);
  s = apply(game([put('mahito')], [foeU(2, { hp: 5 })]), { type: 'attack', uid: 1, target: 2 });
  assert.ok(s.players[0].board.some(x => x.name === 'Transfigured Human'));
});
test('Toga: becomes the enemy and fools an attacker', () => {
  let s = playIt(game([], [foeU(2, { atk: 44, atkStyle: 'frost', name: 'Rukia' })]), 'toga');
  const t = s.players[0].board[0];
  assert.equal(t.atk, 44); assert.equal(t.atkStyle, 'frost'); assert.equal(t.disguise, 'Rukia');
  s = apply(game([foeU(2, { atk: 30 }), foeU(3)], [put('toga', { defending: true })]), { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[1].board[0].hp, 90);
  assert.ok(s.players[0].board.find(x => x.uid === 3).hp < 100);
});
