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

test('Obito: the second Kamui removes the target for one turn, then it returns', () => {
  let s = game([put('obito', { kamui: 1 })], [foeU(2, { hp: 200, maxHp: 200 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.length, 0);
  assert.equal(viewFor(s, 1).void[0].owner, 0);
  s = apply(s, { type: 'end' }); assert.equal(s.players[1].board.length, 0);
  s = apply(s, { type: 'end' }); assert.equal(s.players[1].board.length, 1);
});
test('Zeke: rocks reach other arenas, and Titans answer when he is hurt', () => {
  let s = apply(game([put('zeke')], [foeU(2), foeU(3, { arena: 1 })]), { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.find(x => x.uid === 3).hp, 94);
  s = game([], [put('zeke', { hp: 40 })]);
  s = apply(s, { type: 'end' });
  assert.equal(s.players[1].board.filter(x => x.name === 'Pure Titan').length, 2);
});
test('Shigaraki: Decay spreads and the arena he leaves becomes ruins', () => {
  let s = apply(game([put('shigaraki')], [foeU(2), foeU(3)]), { type: 'attack', uid: 1, target: 2 });
  s = apply(s, { type: 'end' });
  assert.equal(s.players[1].board.find(x => x.uid === 3).decay, 1);
  s = apply(game([put('shigaraki')], []), { type: 'move', uid: 1, arena: 1 });
  assert.equal(s.arenas[0].anime, 'ruins'); assert.notEqual(s.arenas[1].anime, 'ruins');
});
