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
const strike = (s, target, atk = 90, extra = {}) => {
  s.players[1].board = [unit(9, { atk, ...extra })]; s.turn = 1;
  return apply(s, { type: 'attack', uid: 9, target });
};

test('Uryu (R Aqua Bleach), Jean (R Volt AOT), Toji (SSR Inferno JJK), Baek (SR Terra SL) are fully wired', () => {
  const want = { uryu: ['R', 'Aqua', 'bleach'], jean: ['R', 'Volt', 'aot'], toji: ['SSR', 'Inferno', 'jjk'], baek: ['SR', 'Terra', 'sl'] };
  for (const [id, [r, e, a]] of Object.entries(want)) {
    const c = by(id);
    assert.equal(c.rarity, r, id); assert.equal(c.element, e, id); assert.equal(c.anime, a, id);
    assert.equal(c.names.length, 4); assert.equal(c.why.length, 4);
    assert.ok(perkText[c.perk]); assert.ok(attacks[c.atkStyle]); assert.ok(defenses[c.defStyle]);
    assert.ok(bannerList.some(b => b.cardIds.includes(id)), `${id} is in a banner`);
    assert.ok(homeText(c.home).length > 6);
  }
  assert.equal(characters.filter(c => c.rarity === 'R' && ['uryu', 'jean'].includes(c.characterId)).length, 2);
  assert.equal(poolOf(allBanner, characters).length, characters.length);
});

test('Heilig Pfeil: +3 damage and it pierces only a defending target', () => {
  assert.equal(attacks.heiligpfeil.bonus({}), 3);
  assert.equal(attacks.heiligpfeil.pierce({ t: { defending: true } }), true);
  assert.equal(attacks.heiligpfeil.pierce({ t: { defending: false } }), false);
});

test('Blut Vene: takes 5 less and the attacker loses 3 attack (never below 5)', () => {
  const u = { atk: 20 };
  assert.equal(defenses.blutvene.take({ u, dealt: 30 }), 25); assert.equal(u.atk, 17);
  const w = { atk: 6 }; defenses.blutvene.take({ u: w, dealt: 30 }); assert.equal(w.atk, 5);
});

test('The Last Quincy: Bleach allies +3 (Ichigo shielded), others untouched; below half HP he gains +6 once', () => {
  const card = by('uryu');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [put('rukia', { atk: 20 }, 5), put('yuji', { atk: 20 }, 6), put('ichigo', { atk: 30 }, 7)];
  s.players[0].hand = [card]; s.plays = 6;
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  const b = s.players[0].board;
  assert.equal(b.find(x => x.characterId === 'rukia').atk, 23);
  assert.equal(b.find(x => x.characterId === 'yuji').atk, 20);
  const ich = b.find(x => x.characterId === 'ichigo'); assert.equal(ich.atk, 33); assert.equal(ich.sandUp, true);
  let t = setup(put('uryu', { hp: 60 }));
  t = strike(t, 1, 12);
  const u = t.players[0].board.find(x => x.characterId === 'uryu');
  assert.equal(u.unleashed, true); assert.equal(u.atk, by('uryu').atk + 6);
  t.players[1].board[0].used = false; t = strike(t, 1, 5);
  assert.equal(t.players[0].board.find(x => x.characterId === 'uryu').atk, by('uryu').atk + 6, 'only once');
});

test('ODM Gear Slash: a second cut for a third of his attack lands only if the target survives', () => {
  const t = { hp: 50 }, foe = {}; const hits = [];
  attacks.odmslash.after({ u: { atk: 27 }, t, foe, hit: (f, x, n) => hits.push(n) });
  assert.deepEqual(hits, [9]);
  attacks.odmslash.after({ u: { atk: 27 }, t: { hp: 0 }, foe, hit: (f, x, n) => hits.push(n) });
  assert.deepEqual(hits, [9]);
});

test('Cadet Formation: 3 less per ally beside him, capped at 9', () => {
  const t = unit(1), mk = n => ({ board: [t, ...Array.from({ length: n }, (_, i) => unit(10 + i))] });
  assert.equal(defenses.ranksguard.take({ t, dealt: 30, owner: mk(0) }), 30);
  assert.equal(defenses.ranksguard.take({ t, dealt: 30, owner: mk(2) }), 24);
  assert.equal(defenses.ranksguard.take({ t, dealt: 30, owner: { board: [t, unit(2), unit(3), unit(4), unit(5)] } }), 21);
});

test('Natural Leader: with 2+ allies beside him the squad gains +2 each turn, up to 3 times', () => {
  let s = setup(put('jean', { used: false }, 1), unit(2, { atk: 10 }), unit(3, { atk: 10 }), unit(4, { atk: 10, arena: 0 }));
  for (let i = 0; i < 5; i++) { s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' }); }
  const b = s.players[0].board;
  assert.equal(b.find(x => x.uid === 2).atk, 16, '3 rallies of +2 and no more');
  assert.equal(b.find(x => x.uid === 4).atk, 10, 'other arenas untouched');
  assert.equal(b.find(x => x.uid === 1).lead, 3);
  const alone = setup(put('jean'), unit(2, { atk: 10 }));
  const r = apply(apply(alone, { type: 'end' }), { type: 'end' });
  assert.equal(r.players[0].board.find(x => x.uid === 2).atk, 10, 'one ally is not a squad');
});

test('Stomach Armory rotates Spear (pierce, cancels shield) -> Playful Cloud (+6, sweeps another enemy 8) -> Chain (binds, -5 attack)', () => {
  const a = attacks.armory, hits = [];
  const u = { weapon: 0 }, t = { hp: 50, sandUp: true, atk: 20 };
  const foe = { board: [t, { hp: 90, arena: 1 }] }; t.arena = 1;
  assert.equal(a.pierce({ u }), true); assert.equal(a.bonus({ u }), 0);
  a.after({ u, t, foe, hit: (f, x, n) => hits.push(n) });
  assert.equal(t.sandUp, false); assert.equal(u.weapon, 1);
  assert.equal(a.pierce({ u }), false); assert.equal(a.bonus({ u }), 6);
  a.after({ u, t, foe, hit: (f, x, n) => hits.push(n) });
  assert.deepEqual(hits, [8]); assert.equal(u.weapon, 2);
  a.after({ u, t, foe, hit: () => {} });
  assert.equal(t.rooted, 2); assert.equal(t.atk, 15); assert.equal(u.weapon, 0, 'back to the spear');
});

test('Unseen by Curses: first hit each round from a stronger attacker misses; other hits cut by 6 with a counter of 8', () => {
  const t = { atk: 38 }, hits = [];
  const run = (u, s) => defenses.unseen.take({ u, t, dealt: 30, attackers: {}, hit: (f, x, n) => hits.push(n), s });
  assert.equal(run({ atk: 50 }, { turnNo: 4 }), 0);
  assert.equal(run({ atk: 50 }, { turnNo: 4 }), 24, 'second hit that round lands');
  assert.equal(run({ atk: 50 }, { turnNo: 5 }), 0, 'new round dodges again');
  assert.equal(run({ atk: 20 }, { turnNo: 6 }), 24, 'a weaker attacker is not dodged');
  assert.deepEqual(hits, [8, 8]);
});

test('Sorcerer Killer: ambush +12 on the first attack only, +10 vs JJK, +4 attack per kill', async () => {
  const { hooks } = await import('../src/engine/abilities.js');
  const u = { atk: 38 }; hooks.sorcererkiller.play({ u }); assert.equal(u.ambush, true);
  assert.equal(hooks.sorcererkiller.attack(u, { anime: 'bleach' }), 12);
  assert.equal(hooks.sorcererkiller.attack(u, { anime: 'jjk' }), 22);
  hooks.sorcererkiller.after({ u, t: { hp: 0 } });
  assert.equal(u.ambush, false); assert.equal(u.atk, 42);
  assert.equal(hooks.sorcererkiller.attack(u, { anime: 'jjk' }), 10);
});

test('Pack Hunt: +6, and the White Tiger pounces for 10 more only while it stands in his arena', () => {
  const hits = [], t = { hp: 50 }, u = { arena: 1 };
  const me = { board: [{ characterId: 'tigerspirit', arena: 1 }] };
  assert.equal(attacks.packhunt.bonus({}), 6);
  attacks.packhunt.after({ u, t, me, foe: {}, hit: (f, x, n) => hits.push(n) });
  assert.deepEqual(hits, [10]);
  attacks.packhunt.after({ u, t, me: { board: [{ characterId: 'tigerspirit', arena: 2 }] }, foe: {}, hit: (f, x, n) => hits.push(n) });
  attacks.packhunt.after({ u, t: { hp: 0 }, me, foe: {}, hit: (f, x, n) => hits.push(n) });
  assert.deepEqual(hits, [10], 'no tiger here, or the target already fell: no pounce');
});

test('Tiger Bond: takes 5 less; the White Tiger takes half of the rest', () => {
  const t = unit(1), tiger = unit(2, { characterId: 'tigerspirit' }), hits = [];
  assert.equal(defenses.tigerbond.take({ t, dealt: 30, owner: { board: [t] }, hit: () => {} }), 25);
  assert.equal(defenses.tigerbond.take({ t, dealt: 30, owner: { board: [t, tiger] }, hit: (o, x, n) => hits.push([x.uid, n]) }), 12);
  assert.deepEqual(hits, [[2, 13]]);
});

test('White Tiger: playing Baek summons the tiger (34 HP / 18 ATK); when it falls Baek roars once (+10 attack, heals 15)', () => {
  const card = by('baek');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].hand = [card]; s.plays = 6;
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  let b = s.players[0].board;
  const tiger = b.find(x => x.characterId === 'tigerspirit');
  assert.ok(tiger && tiger.hp === 34 && tiger.atk === 18 && tiger.token && tiger.arena === 1);
  b.find(x => x.characterId === 'baek').hp = 80; tiger.hp = 3;
  s = strike(s, tiger.uid, 90);
  b = s.players[0].board;
  assert.equal(b.some(x => x.characterId === 'tigerspirit'), false);
  const baek = b.find(x => x.characterId === 'baek');
  assert.equal(baek.atk, by('baek').atk + 10); assert.equal(baek.hp, 95); assert.equal(baek.roared, true);
});

test('White Tiger: no room in the arena means no tiger, and Baek still plays', () => {
  const card = by('baek');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [1, 2, 3].map(i => unit(i + 10, { arena: 1 }));
  s.players[0].hand = [card]; s.plays = 6;
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  assert.equal(s.players[0].board.some(x => x.characterId === 'baek'), true);
  assert.equal(s.players[0].board.some(x => x.characterId === 'tigerspirit'), false);
});
