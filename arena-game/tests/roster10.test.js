import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 30, anime: 'x', rarity: 'SR', ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const setup = (extra = {}) => {
  const m = by('muzan');
  const s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [{ ...m, uid: 1, arena: 0, maxHp: m.hp, used: false, defending: false, ...extra }];
  return s;
};

test('Muzan (10th roster batch): SSR Terra Demon Slayer, wired into data and banners', () => {
  const m = by('muzan');
  assert.ok(m);
  assert.equal(m.anime, 'ds');
  assert.equal(m.rarity, 'SSR');
  assert.equal(m.element, 'Terra');
  assert.ok(m.hp >= 130 && m.atk <= 30); // Terra stat band
  assert.ok(arenas.some(a => a.anime === 'ds'), 'Demon Slayer arena exists');
  assert.ok(bannerList.some(b => b.cardIds.includes('muzan')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.equal(m.names.length, 4);
  assert.equal(m.why.length, 4);
  assert.match(homeText(m.home), /weakest enemy here takes 8, he heals 8/);
});

test('Blood Infusion: poisons a survivor; a kill rises as a Newborn Demon on his side (max 2)', () => {
  let s = setup();
  s.players[1].board = [unit(2, { hp: 300, maxHp: 300, atk: 10 }), unit(3, { hp: 10, maxHp: 10, atk: 10 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.find(x => x.uid === 2).poison, 1);
  assert.ok(!s.players[0].board.some(x => x.characterId === 'newborn'));
  s.players[0].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 1, target: 3 });
  const nb = s.players[0].board.filter(x => x.characterId === 'newborn');
  assert.equal(nb.length, 1);
  assert.equal(nb[0].hp, 20); assert.equal(nb[0].atk, 18);
  assert.ok(!s.players[1].board.some(x => x.uid === 3));
});

test('Adaptive Flesh: each defended hit hurts 3 less (max 15); Inferno attackers add +10', () => {
  const hitFrom = (s, atk, el) => { s.players[1].board = [unit(2, { atk, used: false, element: el })]; s.players[0].board[0].defending = true; const b = s.players[0].board[0].hp; s = apply(s, { type: 'attack', uid: 2, target: 1 }); return [s, b - s.players[0].board[0].hp]; };
  let s = setup({ hp: 138 });
  s = apply(s, { type: 'end' });
  let d1, d2; [s, d1] = hitFrom(s, 40); s.players[1].board[0].used = false; [s, d2] = hitFrom(s, 40);
  assert.equal(d1 - d2, 3, `first ${d1}, second ${d2}`);
  assert.equal(s.players[0].board[0].adapt, 2);
  const fresh = setup({ hp: 138 }); const f1 = apply(fresh, { type: 'end' });
  const [, base] = hitFrom(f1, 40, 'Volt');
  const f2 = apply(setup({ hp: 138 }), { type: 'end' });
  const [, sun] = hitFrom(f2, 40, 'Inferno');
  assert.ok(sun - base >= 9 && sun - base <= 10, `sun bonus ${sun - base}`); // +10, trimmed by Terra's 15% reduction
});

test('Five Brains, Seven Hearts: the first fall shatters him into fragments; survivors heal him 15 each, the second fall is real', () => {
  let s = setup({ hp: 5 });
  s.players[1].board = [unit(2, { atk: 60, used: false })];
  s = apply(s, { type: 'end' });
  s.players[0].board[0].hp = 5; s.players[0].board[0].defending = false;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  const m = s.players[0].board.find(x => x.uid === 1);
  assert.ok(m, 'Muzan survived');
  assert.equal(m.hp, 25); assert.equal(m.shattered, true);
  const frags = s.players[0].board.filter(x => x.characterId === 'fragment');
  assert.equal(frags.length, 2);
  assert.ok(frags.every(f => f.arena !== m.arena && f.hp === 14));
  // Fragments left alone flow back at the start of his turn: 25 + 30 (+ own turn effects none).
  s = apply(s, { type: 'end' });
  const m2 = s.players[0].board.find(x => x.uid === 1);
  assert.equal(s.players[0].board.filter(x => x.characterId === 'fragment').length, 0);
  assert.equal(m2.hp, 55);
  // Second fall: real death.
  s = apply(s, { type: 'end' });
  s.players[0].board.find(x => x.uid === 1).hp = 3; s.players[1].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.ok(!s.players[0].board.some(x => x.uid === 1));
});

test('Infinity Castle home (Natagumo arena): when hit, drains 8 from the weakest enemy here and heals him 8', () => {
  const nat = arenas.find(a => a.anime === 'ds');
  const m = by('muzan');
  let s = createMatch([nat, arenas[1], arenas[2]], decks());
  s.players[0].board = [{ ...m, uid: 1, arena: 0, maxHp: m.hp, used: false, defending: false }];
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 30, used: false, hp: 100 }), unit(3, { atk: 10, used: false, hp: 90 })];
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  const weakest = s.players[1].board.find(x => x.uid === 3);
  assert.equal(weakest.hp, 82, 'weakest enemy takes 8');
  assert.equal(s.players[1].board.find(x => x.uid === 2).hp, 100 - 0, 'others untouched');
});
