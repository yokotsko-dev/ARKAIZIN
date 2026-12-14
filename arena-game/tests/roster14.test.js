import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText, perkText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 1, hp: 100, maxHp: 100, atk: 10, anime: 'x', rarity: 'SR', used: false, defending: false, ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 1, maxHp: c.hp, used: false, defending: false, ...extra }; };
const setup = (...units) => { const s = createMatch([arenas[0], arenas[1], arenas[2]], decks()); s.players[0].board = units; return s; };

test('Mitsuri (SR, Volt, Demon Slayer) is wired into data and banners', () => {
  const m = by('mitsuri');
  assert.equal(m.rarity, 'SR'); assert.equal(m.anime, 'ds'); assert.equal(m.element, 'Volt');
  assert.equal(m.names.length, 4); assert.equal(m.why.length, 4); assert.ok(perkText[m.perk]);
  assert.ok(bannerList.some(b => b.cardIds.includes('mitsuri')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.match(homeText(m.home), /allies here heal 8/);
});

test('Swaying Love: the target takes the full hit, every other enemy in the arena takes a fifth of her attack and is tangled', () => {
  let s = setup(put('mitsuri'));
  s.players[1].board = [unit(2, { hp: 900, maxHp: 900, atk: 20 }), unit(3, { atk: 20 }), unit(4, { atk: 20 }), unit(5, { arena: 2, atk: 20 })];
  const a = by('mitsuri').atk;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  const get = id => s.players[1].board.find(x => x.uid === id);
  assert.equal(900 - get(2).hp, a);
  for (const id of [3, 4]) { assert.equal(100 - get(id).hp, Math.ceil(a / 5)); assert.equal(get(id).atk, 17); }
  assert.equal(get(5).hp, 100, 'other arenas are untouched'); assert.equal(get(5).atk, 20);
});

test('Ribbon Blade Guard: takes 6 less and binds the attacker through its next turn', () => {
  let s = setup(put('mitsuri'));
  s = apply(s, { type: 'end' });
  s.players[0].board[0].defending = true;
  s.players[1].board = [unit(2, { atk: 30, used: false })];
  const hp0 = s.players[0].board[0].hp;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(hp0 - s.players[0].board[0].hp, 9); // 30 / 2 - 6
  assert.ok(s.players[1].board[0].rooted > 0);
  s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' });
  assert.ok(s.players[1].board[0].rooted > 0, 'still bound on its next turn');
  assert.throws(() => apply(s, { type: 'move', uid: 2, arena: 0 }), /Bound/);
});

test('Love Pangs: hurt allies beside her add Love (max 4); her next attack gets +4 per Love and heals every ally here', () => {
  let s = setup(put('mitsuri', { hp: 60 }), put('tanjiro', { hp: 80, maxHp: 140 }, 4), put('rengoku', { arena: 2 }, 6));
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 10, used: false }), unit(3, { atk: 10, used: false }), unit(5, { arena: 2, atk: 10, used: false })];
  s.actions = 9;
  s = apply(s, { type: 'attack', uid: 2, target: 4 });
  s = apply(s, { type: 'attack', uid: 3, target: 4 });
  s = apply(s, { type: 'attack', uid: 5, target: 6 }); // an ally in ANOTHER arena: no Love
  const m = () => s.players[0].board.find(x => x.uid === 1);
  assert.equal(m().love, 2);
  s = apply(s, { type: 'end' }); // back to Mitsuri's turn
  s.players[1].board = [unit(2, { hp: 900, maxHp: 900, atk: 10 })];
  const tan0 = s.players[0].board.find(x => x.uid === 4).hp, mit0 = m().hp;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(900 - s.players[1].board[0].hp, by('mitsuri').atk + 8);
  assert.equal(s.players[0].board.find(x => x.uid === 4).hp - tan0, 8);
  assert.equal(m().hp - mit0, 8); assert.equal(m().love, 0);
  // Love is capped at 4.
  let c = setup(put('mitsuri', { love: 3 }), put('tanjiro', { hp: 130, maxHp: 140 }, 4));
  c = apply(c, { type: 'end' });
  c.players[1].board = [unit(2, { atk: 10, used: false }), unit(3, { atk: 10, used: false })];
  c = apply(c, { type: 'attack', uid: 2, target: 4 }); c = apply(c, { type: 'attack', uid: 3, target: 4 });
  assert.equal(c.players[0].board[0].love, 4);
});
