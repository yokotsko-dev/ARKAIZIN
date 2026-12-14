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
const endTurns = s => apply(apply(s, { type: 'end' }), { type: 'end' });

test('Choso (SR, Aqua, JJK) and Byakuya (SR, Volt, Bleach) are fully wired into data and banners', () => {
  const ch = by('choso'), by2 = by('byakuya');
  assert.equal(ch.rarity, 'SR'); assert.equal(ch.anime, 'jjk'); assert.equal(ch.element, 'Aqua');
  assert.equal(by2.rarity, 'SR'); assert.equal(by2.anime, 'bleach'); assert.equal(by2.element, 'Volt');
  for (const c of [ch, by2]) {
    assert.equal(c.names.length, 4); assert.equal(c.why.length, 4);
    assert.ok(perkText[c.perk]); assert.ok(attacks[c.atkStyle]); assert.ok(defenses[c.defStyle]);
  }
  assert.ok(bannerList.some(b => b.cardIds.includes('choso')));
  assert.ok(bannerList.some(b => b.cardIds.includes('byakuya')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.match(homeText(ch.home), /heal/); assert.match(homeText(by2.home), /gain/);
  assert.equal(characters.some(c => 'combo' in c), false, 'suggested combos were removed');
});

test('Choso: playing him brings Eso and Kechizu (tokens) into his arena, only as far as there is room', () => {
  const card = by('choso');
  let s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].hand = [card];
  s = apply(s, { type: 'play', cardId: card.id, arena: 1 });
  const ids = s.players[0].board.map(x => x.characterId).sort();
  assert.deepEqual(ids, ['choso', 'eso', 'kechizu']);
  assert.ok(s.players[0].board.filter(x => x.token).every(x => x.arena === 1 && x.hp === 16 && x.atk === 13));
  // Only one free slot: only Eso arrives.
  let f = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  f.players[0].board = [put('mikasa', {}, 5), put('reiner', {}, 6), put('ichigo', {}, 7)];
  f.players[0].hand = [card];
  f = apply(f, { type: 'play', cardId: card.id, arena: 1 });
  assert.deepEqual(f.players[0].board.filter(x => x.arena === 1).length, 4);
  assert.equal(f.players[0].board.some(x => x.characterId === 'kechizu'), false);
});

test('Choso grieves: when Eso, Kechizu or Yuji falls beside him: +8 attack and heals 12, up to 3 times; strangers do not count', () => {
  const kill = (victim, extra = {}) => {
    let s = setup(put('choso', { hp: 50 }), victim);
    s.players[1].board = [unit(9, { atk: 90 })];
    s.turn = 1; s.players[1].board[0].used = false;
    s = apply(s, { type: 'attack', uid: 9, target: victim.uid });
    return s.players[0].board.find(x => x.characterId === 'choso');
  };
  const base = by('choso').atk;
  const brother = { uid: 2, characterId: 'eso', name: 'Eso', hp: 5, maxHp: 16, atk: 13, token: true, arena: 1, used: false, defending: false, anime: 'jjk', element: 'Aqua', rarity: 'R' };
  let c = kill(brother);
  assert.equal(c.atk, base + 8); assert.equal(c.hp, 62); assert.equal(c.grief, 1);
  c = kill(put('yuji', { hp: 5 }, 2));
  assert.equal(c.atk, base + 8);
  c = kill(put('sasha', { hp: 5 }, 2));
  assert.equal(c.atk, base); assert.equal(c.grief ?? 0, 0);
});

test('Piercing Blood ignores defense below 60% HP; Blood Armor takes 7 less, cuts the attacker and shields the family', () => {
  const fresh = unit(2, { hp: 100, maxHp: 100, defending: true });
  const hurt = unit(2, { hp: 50, maxHp: 100, defending: true });
  assert.equal(!!attacks.piercingblood.pierce({ t: fresh }), false);
  assert.equal(!!attacks.piercingblood.pierce({ t: hurt }), true);
  let hits = 0;
  const t = unit(1, { characterId: 'choso' }), eso = unit(3, { characterId: 'eso' }), other = unit(4, { characterId: 'sasha' });
  const left = defenses.bloodarmor.take({ u: { uid: 9 }, t, dealt: 30, attackers: {}, owner: { board: [t, eso, other] }, hit: (_p, _u, n) => { hits += n; } });
  assert.equal(left, 23); assert.equal(hits, 4);
  assert.equal(eso.sandUp, true); assert.equal(other.sandUp, undefined);
});

test('Byakuya: Senbonzakura hits the target in full and every other enemy in the arena for 6', () => {
  let s = setup(put('byakuya'));
  s.players[1].board = [unit(2, { hp: 200, maxHp: 200, atk: 5 }), unit(3, { hp: 200, maxHp: 200, atk: 5 }), unit(4, { hp: 200, maxHp: 200, atk: 5, arena: 0 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  const f = s.players[1].board;
  assert.equal(200 - f.find(x => x.uid === 2).hp, by('byakuya').atk);
  assert.equal(200 - f.find(x => x.uid === 3).hp, 6);
  assert.equal(200 - f.find(x => x.uid === 4).hp, 0, 'other arenas are untouched');
});

test('Flash Step takes 8 less and the attacker loses 4 attack (min 5)', () => {
  const a = { atk: 20 };
  assert.equal(defenses.flashstep.take({ u: a, dealt: 30 }), 22); assert.equal(a.atk, 16);
  const b = { atk: 6 }; defenses.flashstep.take({ u: b, dealt: 5 }); assert.equal(b.atk, 5);
});

test('Bankai: below half HP at the start of his turn, once: +10 attack and enemies here lose 4 attack; Rukia gets a shield on entry', () => {
  let s = setup(put('byakuya', { hp: 40 }));
  s.players[1].board = [unit(2, { hp: 9000, maxHp: 9000, atk: 20 })];
  const a = by('byakuya').atk;
  s = endTurns(s);
  assert.equal(s.players[0].board[0].bankai, true); assert.equal(s.players[0].board[0].atk, a + 10);
  assert.equal(s.players[1].board[0].atk, 16);
  s = endTurns(s);
  assert.equal(s.players[0].board[0].atk, a + 10, 'Bankai only opens once');
  // Entry bonus beside Rukia.
  let p = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  p.players[0].board = [put('rukia', {}, 5)];
  const card = by('byakuya');
  p.players[0].hand = [card];
  p = apply(p, { type: 'play', cardId: card.id, arena: 1 });
  assert.equal(p.players[0].board.find(x => x.characterId === 'byakuya').atk, a + 4);
  assert.equal(p.players[0].board.find(x => x.characterId === 'rukia').sandUp, true);
});
