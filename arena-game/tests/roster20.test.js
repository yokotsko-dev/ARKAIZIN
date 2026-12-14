import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText, perkText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { attacks, defenses } from '../src/engine/styles.js';
import { hooks } from '../src/engine/abilities.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 1, hp: 100, maxHp: 100, atk: 10, anime: 'x', rarity: 'SR', used: false, defending: false, ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 1, maxHp: c.hp, used: false, defending: false, ...extra }; };

test('Hinata (R Aqua Naruto) and Dabi (SR Inferno MHA) are fully wired', () => {
  const h = by('hinata'), d = by('dabi');
  assert.deepEqual([h.rarity, h.element, h.anime], ['R', 'Aqua', 'naruto']);
  assert.deepEqual([d.rarity, d.element, d.anime], ['SR', 'Inferno', 'mha']);
  for (const c of [h, d]) { assert.equal(c.names.length, 4); assert.equal(c.why.length, 4); assert.ok(perkText[c.perk]); assert.ok(attacks[c.atkStyle]); assert.ok(defenses[c.defStyle]); assert.ok(homeText(c.home).length > 6); }
  assert.ok(bannerList.some(b => b.cardIds.includes('dabi')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
});

test('Gentle Fist: three palm strikes of a fifth of her attack, then -3 attack on a survivor', () => {
  const hits = [], t = { hp: 50, atk: 20 };
  attacks.palms.after({ u: { atk: 20 }, t, foe: {}, hit: (f, x, n) => hits.push(n) });
  assert.deepEqual(hits, [4, 4, 4]); assert.equal(t.atk, 17);
  const dead = { hp: 0, atk: 20 }; hits.length = 0;
  attacks.palms.after({ u: { atk: 20 }, t: dead, foe: {}, hit: (f, x, n) => hits.push(n) });
  assert.deepEqual(hits, []); assert.equal(dead.atk, 20);
});

test('Revolving Heaven: first hit each round is turned aside and half is reflected; later hits -4', () => {
  const t = { hp: 80 }, hits = [];
  const run = turnNo => defenses.kaiten.take({ u: { id: 1 }, t, dealt: 30, attackers: {}, hit: (f, x, n) => hits.push(n), s: { turnNo } });
  assert.equal(run(3), 0); assert.equal(run(3), 26); assert.equal(run(4), 0);
  assert.deepEqual(hits, [15, 15]);
});

test('Byakugan: strips guards on arrival, exposes the strongest enemy each turn, and finds courage beside Naruto', () => {
  const card = by('hinata');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [put('naruto', {}, 5)];
  s.players[1].board = [unit(7, { atk: 30, defending: true, sandUp: true }), unit(8, { atk: 10, arena: 0, sandUp: true })];
  s.players[0].hand = [card]; s.plays = 6;
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  const h = s.players[0].board.find(x => x.characterId === 'hinata');
  assert.equal(h.atk, card.atk + 4); assert.equal(s.players[0].board.find(x => x.characterId === 'naruto').sandUp, true);
  const f = s.players[1].board;
  assert.equal(f.find(x => x.uid === 7).defending, false); assert.equal(f.find(x => x.uid === 7).sandUp, false);
  assert.equal(f.find(x => x.uid === 8).sandUp, true, 'other arenas untouched');
  const foe = { board: [unit(1, { atk: 12 }), unit(2, { atk: 40 })] };
  hooks.byakugan.turn({ u: { arena: 1 }, foe });
  assert.equal(foe.board[1].nailed, true); assert.equal(foe.board[0].nailed, undefined);
});

test('Blue Flames: +8 against a burning target, then it burns 2 turns; Dabi takes 4', () => {
  assert.equal(attacks.blueflame.bonus({ t: { burn: 0 } }), 0);
  assert.equal(attacks.blueflame.bonus({ t: { burn: 1 } }), 8);
  const t = { hp: 30 }, hits = [], u = { id: 'dabi' };
  attacks.blueflame.after({ u, t, me: {}, hit: (p, x, n) => hits.push([x, n]) });
  assert.equal(t.burn, 2); assert.deepEqual(hits, [[u, 4]]);
});

test('Cinder Veil: takes 5 less and the attacker burns', () => {
  const a = {}; assert.equal(defenses.cinderveil.take({ u: a, dealt: 30 }), 25); assert.equal(a.burn, 2);
});

test('Cremation: a kill sets every other enemy in the arena on fire; +12 against Endeavor', () => {
  assert.equal(hooks.cremation.attack({}, { characterId: 'endeavor' }), 12);
  assert.equal(hooks.cremation.attack({}, { characterId: 'deku' }), 0);
  const foe = { board: [unit(1, { hp: 0 }), unit(2), unit(3, { arena: 0 })] };
  hooks.cremation.after({ u: { arena: 1 }, t: foe.board[0], foe });
  assert.equal(foe.board[1].burn, 2); assert.equal(foe.board[2].burn, undefined);
  const alive = { board: [unit(1, { hp: 5 }), unit(2)] };
  hooks.cremation.after({ u: { arena: 1 }, t: alive.board[0], foe: alive });
  assert.equal(alive.board[1].burn, undefined);
});
