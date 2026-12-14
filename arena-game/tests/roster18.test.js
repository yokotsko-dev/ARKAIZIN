import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText, perkText } from '../src/data/sample.js';
import { allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { attacks, defenses } from '../src/engine/styles.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 1, hp: 100, maxHp: 100, atk: 10, anime: 'x', rarity: 'SR', used: false, defending: false, ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 1, maxHp: c.hp, used: false, defending: false, ...extra }; };
const setup = (...units) => { const s = createMatch([arenas[0], arenas[1], arenas[2]], decks()); s.players[0].board = units; return s; };

test('Himmel (SSR, Terra, Frieren) is fully wired into data and the All-Worlds pool', () => {
  const h = by('himmel');
  assert.equal(h.rarity, 'SSR'); assert.equal(h.element, 'Terra'); assert.equal(h.anime, 'frieren');
  assert.equal(h.names.length, 4); assert.equal(h.why.length, 4);
  assert.ok(perkText[h.perk]); assert.ok(attacks[h.atkStyle]); assert.ok(defenses[h.defStyle]);
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.match(homeText(h.home), /gain/);
});

test('Hero’s Sword Slash: +8 only against the strongest enemy in the arena', () => {
  const foe = { board: [unit(2, { atk: 30 }), unit(3, { atk: 20 }), unit(4, { atk: 99, arena: 0 })] };
  assert.equal(attacks.heroblade.bonus({ t: foe.board[0], foe }), 8);
  assert.equal(attacks.heroblade.bonus({ t: foe.board[1], foe }), 0);
});

test('Hero’s Guard takes 8 less and shields every ally beside him', () => {
  const t = unit(1), ally = unit(2), far = unit(3, { arena: 0 });
  assert.equal(defenses.heroshield.take({ t, dealt: 30, owner: { board: [t, ally, far] } }), 22);
  assert.equal(ally.sandUp, true); assert.equal(far.sandUp, undefined);
});

test('Party of the Hero: entry gives allies here +4 attack (+8 for Frieren, Fern, Stark)', () => {
  const card = by('himmel');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [put('frieren', { atk: 30 }, 5), put('sasha', { atk: 20 }, 6), put('mikasa', { atk: 20, arena: 0 }, 7)];
  s.players[0].hand = [card]; s.plays = 6;
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  const b = s.players[0].board;
  assert.equal(b.find(x => x.characterId === 'frieren').atk, 38);
  assert.equal(b.find(x => x.characterId === 'sasha').atk, 24);
  assert.equal(b.find(x => x.characterId === 'mikasa').atk, 20, 'other arenas are untouched');
});

test('When Himmel falls his statue (35 HP / 14 ATK) stays and every ally in the arena gains +6 attack', () => {
  let s = setup(put('himmel', { hp: 5 }), unit(5, { atk: 20 }));
  s.players[1].board = [unit(9, { atk: 90 })]; s.turn = 1;
  s = apply(s, { type: 'attack', uid: 9, target: 1 });
  const b = s.players[0].board;
  assert.equal(b.some(x => x.characterId === 'himmel'), false);
  const st = b.find(x => x.characterId === 'statue');
  assert.ok(st && st.hp === 35 && st.atk === 20 && st.token, 'statue gets the +6 too');
  assert.equal(b.find(x => x.uid === 5).atk, 26);
});
