import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText, perkText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { attacks, defenses } from '../src/engine/styles.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 1, hp: 100, maxHp: 100, atk: 10, anime: 'x', rarity: 'SR', used: false, defending: false, ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 1, maxHp: c.hp, used: false, defending: false, ...extra }; };
const setup = (...units) => { const s = createMatch([arenas[0], arenas[1], arenas[2]], decks()); s.players[0].board = units; return s; };
// Player 1 attacks player 0's unit (uid `target`) with a strong attacker.
const strike = (s, target, atk = 90, extra = {}) => {
  s.players[1].board = [unit(9, { atk, ...extra })]; s.turn = 1;
  return apply(s, { type: 'attack', uid: 9, target });
};

test('Kobeni (R, Terra) and Himeno (SR, Aqua), both Chainsaw Man, are fully wired into data and banners', () => {
  const k = by('kobeni'), h = by('himeno');
  assert.equal(k.rarity, 'R'); assert.equal(k.element, 'Terra'); assert.equal(k.anime, 'csm');
  assert.equal(h.rarity, 'SR'); assert.equal(h.element, 'Aqua'); assert.equal(h.anime, 'csm');
  for (const c of [k, h]) { assert.equal(c.names.length, 4); assert.equal(c.why.length, 4); assert.ok(perkText[c.perk]); assert.ok(attacks[c.atkStyle]); assert.ok(defenses[c.defStyle]); }
  assert.ok(bannerList.some(b => b.cardIds.includes('kobeni') && b.cardIds.includes('himeno')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.match(homeText(k.home), /heals/); assert.match(homeText(h.home), /gain/);
});

test('Panicked Swing: +10 damage only while Kobeni is below max HP', () => {
  assert.equal(attacks.panicswing.bonus({ u: { hp: 115, maxHp: 115 } }), 0);
  assert.equal(attacks.panicswing.bonus({ u: { hp: 60, maxHp: 115 } }), 10);
});

test('Frantic Dodge: the first hit each round misses completely, later hits are cut by 6', () => {
  const t = { hp: 50, maxHp: 115 };
  assert.equal(defenses.frantic.take({ t, dealt: 30, s: { turnNo: 4 } }), 0);
  assert.equal(defenses.frantic.take({ t, dealt: 30, s: { turnNo: 4 } }), 24);
  assert.equal(defenses.frantic.take({ t, dealt: 30, s: { turnNo: 5 } }), 0, 'a new round dodges again');
});

test('Run Away!: once, a fatal blow makes Kobeni flee to another arena with 12 HP; the second time she falls', () => {
  let s = setup(put('kobeni', { hp: 10 }));
  s = strike(s, 1);
  let k = s.players[0].board.find(x => x.characterId === 'kobeni');
  assert.ok(k, 'she survived'); assert.equal(k.hp, 12); assert.notEqual(k.arena, 1); assert.equal(k.fled, true);
  k.arena = 1; k.hp = 5;
  s = strike(s, 1);
  assert.equal(s.players[0].board.some(x => x.characterId === 'kobeni'), false, 'second fatal blow is real');
  // No room anywhere else: she cannot flee.
  let f = setup(put('kobeni', { hp: 10 }), ...[0, 2].flatMap((ar, i) => [0, 1, 2, 3].map(j => unit(20 + i * 4 + j, { arena: ar }))));
  f = strike(f, 1);
  assert.equal(f.players[0].board.some(x => x.characterId === 'kobeni'), false);
});

test('Himeno: Ghost Devil’s Arm also hits the weakest enemy in another arena for 8', () => {
  let s = setup(put('himeno'));
  s.players[1].board = [unit(2, { hp: 300, maxHp: 300, atk: 5 }), unit(3, { hp: 40, maxHp: 100, atk: 5, arena: 0 }), unit(4, { hp: 90, maxHp: 100, atk: 5, arena: 2 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  const f = s.players[1].board;
  assert.equal(f.find(x => x.uid === 2).hp, 300 - by('himeno').atk);
  assert.equal(f.find(x => x.uid === 3).hp, 32); assert.equal(f.find(x => x.uid === 4).hp, 90);
});

test('Ghost Veil takes 6 less and mends her 6', () => {
  const t = { hp: 50, maxHp: 98 };
  assert.equal(defenses.ghostveil.take({ t, dealt: 30 }), 24); assert.equal(t.hp, 56);
  const full = { hp: 98, maxHp: 98 }; defenses.ghostveil.take({ t: full, dealt: 3 }); assert.equal(full.hp, 98);
});

test('Contract: when Himeno falls the Ghost Devil (40 HP / 30 ATK) rises in her arena and every ally heals 15', () => {
  let s = setup(put('himeno', { hp: 5 }), unit(5, { hp: 40, maxHp: 100, arena: 0 }));
  s = strike(s, 1);
  const b = s.players[0].board;
  assert.equal(b.some(x => x.characterId === 'himeno'), false);
  const g = b.find(x => x.characterId === 'ghostdevil');
  assert.ok(g && g.arena === 1 && g.hp === 40 && g.atk === 30 && g.token);
  assert.equal(b.find(x => x.uid === 5).hp, 55);
});
