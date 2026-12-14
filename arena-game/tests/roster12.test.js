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
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 0, maxHp: c.hp, used: false, defending: false, ...extra }; };
const setup = (...units) => { const s = createMatch([arenas[0], arenas[1], arenas[2]], decks()); s.players[0].board = units; return s; };

test('Rock Lee (R, Volt) and Fern (SR, Volt) are fully wired into data and banners', () => {
  const lee = by('lee'), fern = by('fern');
  assert.equal(lee.rarity, 'R'); assert.equal(lee.anime, 'naruto'); assert.equal(lee.element, 'Volt');
  assert.equal(fern.rarity, 'SR'); assert.equal(fern.anime, 'frieren'); assert.equal(fern.element, 'Volt');
  for (const c of [lee, fern]) { assert.equal(c.names.length, 4); assert.equal(c.why.length, 4); }
  assert.ok(bannerList.some(b => b.cardIds.includes('lee')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.match(homeText(lee.home), /gains 5 attack/);
  assert.match(homeText(fern.home), /draws a card/);
});

test('Consecutive Normal Hits: +5 per earlier hit on the same target (max +15); switching target breaks the chain', () => {
  let s = setup(put('lee'));
  s.players[1].board = [unit(2, { hp: 900, maxHp: 900, atk: 5 }), unit(3, { hp: 900, maxHp: 900, atk: 5 })];
  const dmg = []; let prev = 900;
  for (let i = 0; i < 5; i++) {
    s.players[0].board[0].used = false; s.actions = 9;
    s = apply(s, { type: 'attack', uid: 1, target: 2 });
    const hp = s.players[1].board.find(x => x.uid === 2).hp; dmg.push(prev - hp); prev = hp;
  }
  assert.deepEqual(dmg.map((d, i) => d - dmg[0]), [0, 5, 10, 15, 15]);
  s.players[0].board[0].used = false; s.actions = 9;
  s = apply(s, { type: 'attack', uid: 1, target: 3 });
  assert.equal(900 - s.players[1].board.find(x => x.uid === 3).hp, dmg[0], 'new target starts a fresh chain');
});

test('Weights Off: the first defended hit drops the weights (+8 attack once); Genius of Hard Work and the Inner Gate', () => {
  let s = setup(put('lee'));
  const base = s.players[0].board[0].atk;
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 20, used: false })];
  s.players[0].board[0].defending = true;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  const lee = () => s.players[0].board[0];
  assert.equal(lee().atk, base + 8, 'weights drop on the first defended hit');
  s.players[1].board[0].used = false; s.actions = 9;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(lee().atk, base + 8, 'only once');
  s = apply(s, { type: 'end' });
  assert.equal(lee().atk, base + 8 + 2); assert.equal(lee().trained, 1);
  // Inner Gate: hurt below a third of his HP.
  let g = setup(put('lee', { hp: 30 }));
  g.players[1].board = [unit(2, { atk: 15, used: false })];
  g = apply(g, { type: 'end' });
  g = apply(g, { type: 'attack', uid: 2, target: 1 });
  assert.equal(g.players[0].board[0].gateOpen, true);
  assert.ok(g.players[0].board[0].atk >= base + 10);
});

test('Rapid-fire Zoltraak: a second half-ATK shot; pierces defense only while Frieren is on the board', () => {
  const run = withFrieren => {
    let s = setup(put('fern'), ...(withFrieren ? [put('frieren', {}, 4)] : []));
    s.players[1].board = [unit(2, { hp: 500, maxHp: 500, atk: 5, defending: true })];
    s = apply(s, { type: 'attack', uid: 1, target: 2 });
    return 500 - s.players[1].board[0].hp;
  };
  const alone = run(false), together = run(true);
  assert.ok(together > alone, `with Frieren ${together} should beat alone ${alone}`);
  assert.equal(together, 32 + 16); // pierced hit + second shot at half attack
});

test('Concentrated Barrier absorbs 14 per round; Frieren’s Apprentice draws on play and feeds Frieren Mana', () => {
  let s = setup(put('fern', { hp: 88 }));
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 20, used: false }), unit(3, { atk: 20, used: false })];
  s.players[0].board[0].defending = true;
  const hp0 = s.players[0].board[0].hp;
  s = apply(s, { type: 'attack', uid: 2, target: 1 }); // 20 -> halved 10 -> fully absorbed
  assert.equal(s.players[0].board[0].hp, hp0);
  s = apply(s, { type: 'attack', uid: 3, target: 1 }); // 4 left to soak, then 6 more minus 4
  assert.ok(hp0 - s.players[0].board[0].hp <= 6);
  // Mana sharing.
  let m = setup(put('fern'), put('frieren', {}, 4));
  m = apply(m, { type: 'end' }); m = apply(m, { type: 'end' });
  assert.ok((m.players[0].board.find(x => x.uid === 4).mana ?? 0) >= 2); // her own +1 and Fern's +1
});
