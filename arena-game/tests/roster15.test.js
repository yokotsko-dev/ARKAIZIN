import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText, perkText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { defenses } from '../src/engine/styles.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 1, hp: 100, maxHp: 100, atk: 10, anime: 'x', rarity: 'SR', used: false, defending: false, ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 1, maxHp: c.hp, used: false, defending: false, ...extra }; };
const setup = (...units) => { const s = createMatch([arenas[0], arenas[1], arenas[2]], decks()); s.players[0].board = units; return s; };

test('Hakari (SR, Inferno, JJK) is wired into data and banners', () => {
  const h = by('hakari');
  assert.equal(h.rarity, 'SR'); assert.equal(h.anime, 'jjk'); assert.equal(h.element, 'Inferno');
  assert.equal(h.names.length, 4); assert.equal(h.why.length, 4); assert.ok(perkText[h.perk]);
  assert.ok(bannerList.some(b => b.cardIds.includes('hakari')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.match(homeText(h.home), /draws a card/);
});

test('Spins: each attack adds +3 damage (max +9); the 4th Spin is a Jackpot (+10 attack, 2 turns)', () => {
  let s = setup(put('hakari'));
  s.players[1].board = [unit(2, { hp: 9000, maxHp: 9000, atk: 5 })];
  const a = by('hakari').atk, dmg = []; let prev = 9000;
  for (let i = 0; i < 4; i++) {
    s.players[0].board[0].used = false; s.actions = 9;
    s = apply(s, { type: 'attack', uid: 1, target: 2 });
    const hp = s.players[1].board[0].hp; dmg.push(prev - hp); prev = hp;
  }
  assert.deepEqual(dmg, [a, a + 3, a + 6, a + 9]);
  const h = s.players[0].board[0];
  assert.equal(h.jackpot, 2); assert.equal(h.atk, a + 10); assert.equal(h.spins, 0);
});

test('Getting hurt also spins the reels; during a Jackpot he cannot fall, and the Jackpot heals then fades', () => {
  let s = setup(put('hakari', { hp: 80, maxHp: 102 }));
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 12, used: false })];
  s.actions = 9;
  for (let i = 0; i < 4; i++) { s.players[1].board[0].used = false; s = apply(s, { type: 'attack', uid: 2, target: 1 }); }
  assert.equal(s.players[0].board[0].jackpot, 2, 'four hits taken = Jackpot');
  s.players[0].board[0].hp = 5;
  s.players[1].board[0].used = false; s.players[1].board[0].atk = 200;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[0].board[0].hp, 1, 'survives at 1 HP');
  const a = by('hakari').atk;
  s = apply(s, { type: 'end' });
  assert.equal(s.players[0].board[0].hp, 13); assert.equal(s.players[0].board[0].jackpot, 1);
  s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' });
  assert.equal(s.players[0].board[0].hp, 25); assert.equal(s.players[0].board[0].jackpot, 0);
  assert.equal(s.players[0].board[0].atk, a, 'the +10 attack fades');
  // Without a Jackpot he dies as usual.
  let d = setup(put('hakari', { hp: 5 }));
  d = apply(d, { type: 'end' });
  d.players[1].board = [unit(2, { atk: 200, used: false })];
  d = apply(d, { type: 'attack', uid: 2, target: 1 });
  assert.equal(d.players[0].board.length, 0);
});

test('Lucky Guard takes 8 less, and halves again during a Jackpot', () => {
  const g = jackpot => defenses.luckyguard.take({ t: { jackpot }, dealt: 30 });
  assert.equal(g(0), 22); assert.equal(g(2), 11);
});
