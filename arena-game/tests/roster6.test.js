import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { PROPOSED as P } from '../src/engine/config.js';

const start = () => createMatch(arenas.slice(0, 3), [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
const unit = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 30, anime: 'x', rarity: 'SR', ...extra });
const by = id => characters.find(c => c.characterId === id);

test('sixth roster batch adds 5 unique characters covered in banners', () => {
  assert.ok(characters.length >= 60);
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  for (const id of ['yuta', 'thomas', 'jabber', 'akaza', 'kaminari']) {
    const c = by(id);
    assert.ok(c, `missing ${id}`);
    assert.ok(bannerList.some(b => b.cardIds.includes(id)), `missing banner for ${id}`);
  }
});

test('sixth roster batch abilities, styles, and home effects behave as described', () => {
  // Yuta: Cursed Speech Katana (+10 vs 30+ ATK, noDefend), Rika Manifestation (-12 & heals ally 12), Mimicry RCT + Shibuya Rika summon
  const shibuya = arenas.find(a => a.id === 'shibuya');
  const yuta = by('yuta');
  let s = createMatch([shibuya, arenas[1], arenas[2]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].hand = [yuta];
  s.players[0].board = [unit(5, { arena: 0, hp: 60, maxHp: 100 })];
  s.players[1].board = [unit(2, { arena: 0, atk: 40, hp: 100 })];
  s = apply(s, { type: 'play', cardId: yuta.id, arena: 0 });
  assert.ok(s.players[0].board.some(u => u.name === 'Rika (Queen of Curses)' && u.arena === 0));
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  const yu = s.players[0].board.find(u => u.characterId === 'yuta');
  assert.equal(yu.atk, yuta.atk + 5); // Mimicry copied +5 ATK vs 40 ATK foe
  assert.equal(s.players[0].board[0].hp, 68); // RCT healed ally 8
  s = apply(s, { type: 'attack', uid: yu.uid, target: 2 });
  assert.equal(s.players[1].board[0].hp, 54); // 100 - (26 + 5 mimicry + 10 copykatana + 5 Shibuya)
  assert.equal(s.players[1].board[0].noDefend, true);
  s = apply(s, { type: 'end' });
  s.players[0].board.find(u => u.characterId === 'yuta').defending = true;
  s = apply(s, { type: 'attack', uid: 2, target: yu.uid });
  assert.equal(s.players[0].board[0].hp, 80); // Rika Manifestation healed most wounded ally +12

  // Thomas Andre: Power Smash, Reinforcement, Capture pull, Jeju Goliath buff
  const jeju = arenas.find(a => a.id === 'jeju-island');
  const thomas = by('thomas');
  s = createMatch([jeju, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].hand = [thomas];
  s.players[1].board = [unit(2, { arena: 1, atk: 40, hp: 100, maxHp: 100, defending: true })];
  s = apply(s, { type: 'play', cardId: thomas.id, arena: 0 });
  assert.equal(s.players[1].board[0].arena, 0); // Capture pulled strongest enemy
  assert.equal(s.players[1].board[0].defending, false);
  s = apply(s, { type: 'end' });
  s.players[0].board[0].defending = true;
  s = apply(s, { type: 'attack', uid: 2, target: s.players[0].board[0].uid });
  const tu = s.players[0].board[0];
  assert.equal(s.players[1].board[0].hp, 92); // 8 Reinforcement counter
  assert.equal(tu.maxHp, thomas.hp + 6); // Jeju Goliath +6 maxHp
  assert.equal(tu.atk, thomas.atk + 4); // Jeju Goliath +4 atk

  // Jabber: Mancira poisons + bonus below maxHp, Claw Parry, Thrill wound ATK, Pit Neurotoxin
  const pit = arenas.find(a => a.id === 'the-pit');
  const jabber = by('jabber');
  s = createMatch([pit, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = [{ ...jabber, uid: 1, arena: 0, hp: 70, maxHp: jabber.hp }];
  s.players[1].board = [unit(2, { arena: 0, hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].poison, 2); // 1 mancira + 1 Pit neurotoxin
  assert.equal(s.players[1].board[0].noDefend, true);
  assert.equal(s.players[1].board[0].hp, 100 - (jabber.atk + 8 + 3)); // 100 - (atk + 8 mancira + 3 pit)
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[0].board[0].atk, jabber.atk + 6); // Thrill wound +6 ATK

  // Akaza: Compass Lock pierces 30+ ATK foes, Upper Moon 3 regen & shockwave, Natagumo kill blast
  const natagumo = arenas.find(a => a.id === 'natagumo');
  const akaza = by('akaza');
  s = createMatch([natagumo, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = [{ ...akaza, uid: 1, arena: 0, hp: 80, maxHp: akaza.hp }];
  s.players[1].board = [unit(2, { arena: 0, hp: 40, atk: 35, defending: true }), unit(3, { arena: 0, hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.length, 1); // pierced defending 35 ATK foe & killed it
  assert.equal(s.players[0].board[0].hp, 90); // Natagumo kill healed 10
  assert.equal(s.players[1].board[0].hp, 90); // Natagumo kill blasted surviving foe for 10

  // Kaminari: Electrification zaps on play, 1.3M Volts splashes & short-circuits, UA defend discharges
  const ua = arenas.find(a => a.id === 'ua-high');
  const kaminari = by('kaminari');
  s = createMatch([ua, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].hand = [kaminari];
  s.players[1].board = [unit(2, { arena: 0, hp: 100 }), unit(3, { arena: 0, hp: 100 })];
  s = apply(s, { type: 'play', cardId: kaminari.id, arena: 0 });
  assert.deepEqual(s.players[1].board.map(u => u.hp), [94, 94]); // 6 Electrification on play
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  s = apply(s, { type: 'defend', uid: s.players[0].board[0].uid });
  assert.deepEqual(s.players[1].board.map(u => u.hp), [86, 86]); // 8 UA discharge
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  s = apply(s, { type: 'attack', uid: s.players[0].board[0].uid, target: 2 });
  assert.equal(s.players[1].board[0].hp, 86 - (kaminari.atk + 10)); // 86 - (atk + 10)
  assert.equal(s.players[1].board[1].hp, 79); // 86 - 7 splash
  assert.equal(s.players[0].board[0].stunned, true); // short-circuited
});
