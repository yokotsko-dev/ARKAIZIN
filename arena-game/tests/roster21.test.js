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

test('Minato (SSR Volt Naruto), Hange (SR Aqua AOT) and Eisen (R Terra Frieren) are fully wired', () => {
  const m = by('minato'), h = by('hange'), e = by('eisen');
  assert.deepEqual([m.rarity, m.element, m.anime], ['SSR', 'Volt', 'naruto']);
  assert.deepEqual([h.rarity, h.element, h.anime], ['SR', 'Aqua', 'aot']);
  assert.deepEqual([e.rarity, e.element, e.anime], ['R', 'Terra', 'frieren']);
  for (const c of [m, h, e]) { assert.equal(c.names.length, 4); assert.equal(c.why.length, 4); assert.ok(perkText[c.perk]); assert.ok(attacks[c.atkStyle]); assert.ok(defenses[c.defStyle]); assert.ok(homeText(c.home).length > 6); }
  assert.ok(bannerList.some(b => b.id === 'leaf' && b.cardIds.includes('minato')));
  assert.ok(bannerList.some(b => b.id === 'paradis' && b.cardIds.includes('hange')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.equal(characters.length, 98);
});

test('Tri-Pronged Kunai: every hit leaves a kunai, +6 against a target that already carries one', () => {
  assert.equal(attacks.tripronged.bonus({ t: {} }), 0);
  assert.equal(attacks.tripronged.bonus({ t: { kunai: true } }), 6);
  const t = {}; attacks.tripronged.after({ t }); assert.equal(t.kunai, true);
});

test('Flying Thunder God: arrival marks the strongest enemy of every OTHER arena with a kunai', () => {
  const card = by('minato');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[1].board = [unit(7, { atk: 30, arena: 0 }), unit(8, { atk: 12, arena: 0 }), unit(9, { atk: 20, arena: 2 }), unit(10, { atk: 40, arena: 1 })];
  s.players[0].hand = [card]; s.plays = 6;
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  const f = s.players[1].board;
  assert.equal(f.find(x => x.uid === 7).kunai, true); assert.equal(f.find(x => x.uid === 8).kunai, undefined);
  assert.equal(f.find(x => x.uid === 9).kunai, true); assert.equal(f.find(x => x.uid === 10).kunai, undefined, 'own arena untouched');
});

test('Flying Thunder God: he strikes a kunai-marked enemy in another arena and appears there; unmarked or no room = illegal', () => {
  const mk = (extra, mine = []) => {
    const s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
    s.players[0].board = [put('minato', { atk: 20 }, 1), ...mine];
    s.players[1].board = [unit(7, { arena: 0, ...extra })];
    s.plays = 0; return s;
  };
  const r = apply(mk({ kunai: true }), { type: 'attack', uid: 1, target: 7 });
  assert.equal(r.players[0].board.find(x => x.uid === 1).arena, 0, 'teleported');
  assert.ok(r.players[1].board[0].hp < 100);
  assert.throws(() => apply(mk({}), { type: 'attack', uid: 1, target: 7 }), /same arena/);
  const crowd = [2, 3, 4, 5].map(n => put('naruto', { characterId: 'x' + n, uid: n + 10, arena: 0 }, n + 10));
  assert.throws(() => apply(mk({ kunai: true }, crowd), { type: 'attack', uid: 1, target: 7 }), /same arena/);
});

test('Marked Kunai Swap: first hit each round is dodged by jumping to a kunai in another arena; later hits -8', () => {
  const t = unit(1, { arena: 1 }), owner = { board: [t] };
  const attackers = { board: [unit(5, { arena: 0, kunai: true })] };
  assert.equal(defenses.kunaiswap.take({ t, dealt: 30, owner, attackers, s: { turnNo: 4 } }), 0);
  assert.equal(t.arena, 0);
  assert.equal(defenses.kunaiswap.take({ t, dealt: 30, owner, attackers, s: { turnNo: 4 } }), 22, 'once per round');
  const t2 = unit(1, { arena: 1 });
  assert.equal(defenses.kunaiswap.take({ t: t2, dealt: 30, owner: { board: [t2] }, attackers: { board: [unit(5, { arena: 1, kunai: true })] }, s: { turnNo: 4 } }), 22, 'a kunai in its own arena is no jump');
  const full = { board: [unit(1, { arena: 1 }), ...[2, 3, 4, 5].map(n => unit(n, { arena: 0 }))] };
  assert.equal(defenses.kunaiswap.take({ t: full.board[0], dealt: 30, owner: full, attackers, s: { turnNo: 9 } }), 22, 'no room there');
});

test('Reaper Death Seal: when Minato falls the strongest enemy in his arena is sealed away and Naruto gains +10 attack', () => {
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [put('minato', { hp: 1 }, 1), put('naruto', {}, 2)];
  s.players[1].board = [unit(7, { atk: 50 }), unit(8, { atk: 20 }), unit(9, { atk: 99, arena: 0 })];
  s.turn = 1; s.plays = 0; s.turnNo = 3;
  s = apply(s, { type: 'attack', uid: 8, target: 1 });
  assert.ok(!s.players[0].board.some(x => x.uid === 1));
  assert.ok(!s.players[1].board.some(x => x.uid === 7), 'strongest enemy here is sealed');
  assert.ok(s.players[1].discard.some(x => x.uid === 7));
  assert.ok(s.players[1].board.some(x => x.uid === 9), 'other arenas untouched');
  assert.equal(s.players[0].board.find(x => x.uid === 2).atk, by('naruto').atk + 10);
});

test('Thunder Spear: a surviving target gets a spear (60% of her attack), a kill does not', () => {
  const t = { hp: 50 }; attacks.thunderspear.after({ u: { atk: 26 }, t }); assert.equal(t.spear, 16);
  attacks.thunderspear.after({ u: { atk: 26 }, t }); assert.equal(t.spear, 32, 'spears stack');
  const dead = { hp: 0 }; attacks.thunderspear.after({ u: { atk: 26 }, t: dead }); assert.equal(dead.spear, undefined);
});

test('Thunder Spear explodes at the start of its owner’s turn: full damage to it, half to its neighbors', () => {
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[1].board = [unit(7, { spear: 20 }), unit(8, { arena: 1 }), unit(9, { arena: 0 })];
  s.players[0].board = [unit(1)];
  s = apply(s, { type: 'end' });
  const f = s.players[1].board;
  assert.equal(f.find(x => x.uid === 7).hp, 80); assert.equal(f.find(x => x.uid === 7).spear, 0);
  assert.equal(f.find(x => x.uid === 8).hp, 90); assert.equal(f.find(x => x.uid === 9).hp, 100);
});

test('Thunder Spear Trap: takes 6 less and a spear sticks to the attacker', () => {
  const a = {}; assert.equal(defenses.spearcounter.take({ u: a, dealt: 20 }), 14); assert.equal(a.spear, 10);
  assert.equal(defenses.spearcounter.take({ u: a, dealt: 4 }), 0); assert.equal(a.spear, 20);
});

test('Titan Researcher: first hit studies the enemy (Nailed), later hits +6; when she falls every studied enemy takes 15', () => {
  const u = { studied: undefined }, t = { uid: 9, hp: 50 };
  assert.equal(hooks.researcher.attack(u, t), 0);
  hooks.researcher.after({ u, t });
  assert.deepEqual(u.studied, [9]); assert.equal(t.nailed, true);
  assert.equal(hooks.researcher.attack(u, t), 6);
  const other = { uid: 10, hp: 50 }; assert.equal(hooks.researcher.attack(u, other), 0);
  const dead = { uid: 11, hp: 0 }; hooks.researcher.after({ u, t: dead }); assert.equal(dead.nailed, undefined);
  hooks.researcher.after({ u, t }); assert.deepEqual(u.studied, [9, 11], 'a studied enemy is not added twice');
  const foe = { board: [unit(9), unit(10)] }, hits = [];
  hooks.researcher.onDie({ foe, unit: u, hit: (f, x, n) => hits.push([x.uid, n]) });
  assert.deepEqual(hits, [[9, 15]]);
});

test('Dwarf’s Heavy Chop: +7 against a defending target and it loses its guard', () => {
  assert.equal(attacks.heavychop.bonus({ t: { defending: true } }), 7);
  assert.equal(attacks.heavychop.bonus({ t: { defending: false } }), 0);
  const t = { defending: true }; attacks.heavychop.after({ t }); assert.equal(t.defending, false);
});

test('Veteran’s Stand: takes 7 less, 12 less while Stark stands beside him', () => {
  const t = unit(1, { characterId: 'eisen' });
  assert.equal(defenses.veteranstand.take({ t, dealt: 30, owner: { board: [t] } }), 23);
  const stark = unit(2, { characterId: 'stark' });
  assert.equal(defenses.veteranstand.take({ t, dealt: 30, owner: { board: [t, stark] } }), 18);
  const far = unit(3, { characterId: 'stark', arena: 0 });
  assert.equal(defenses.veteranstand.take({ t, dealt: 30, owner: { board: [t, far] } }), 23);
});

test('Master of the Warrior: Stark gets +6 attack and a shield; without Stark Eisen shields himself', () => {
  const card = by('eisen');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [put('stark', {}, 5)]; s.players[0].hand = [card]; s.plays = 6;
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  const stark = s.players[0].board.find(x => x.characterId === 'stark'), eisen = s.players[0].board.find(x => x.characterId === 'eisen');
  assert.equal(stark.atk, by('stark').atk + 6); assert.equal(stark.sandUp, true); assert.notEqual(eisen.sandUp, true);
  let t = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  t.players[0].hand = [card]; t.plays = 6;
  t = apply(t, { type: 'play', cardId: card.id, arena: 1 });
  assert.equal(t.players[0].board[0].sandUp, true);
});
