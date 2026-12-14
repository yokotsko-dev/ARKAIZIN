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

test('fifth roster batch adds 5 unique characters covered in banners', () => {
  assert.ok(characters.length >= 55);
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  for (const id of ['aki', 'hoshina', 'sasuke', 'aizen', 'inosuke']) {
    const c = by(id);
    assert.ok(c, `missing ${id}`);
    assert.ok(bannerList.some(b => b.cardIds.includes(id)), `missing banner for ${id}`);
  }
});

test('fifth roster batch abilities, styles, and home effects behave as described', () => {
  // Aki was reworked in Build 23 (tests/roster22.test.js covers his card). The generic Future Sight style still works:
  const aki = by('aki');
  let s = start();
  s.players[0].board = [unit(1, { burn: 1, atk: 30 }), unit(2, { atk: 30 })];
  s.players[1].board = [unit(3, { defStyle: 'futureeye', defending: true, hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 3 });
  assert.equal(s.players[1].board[0].hp, 100); // dodged debuffed attacker
  s = apply(s, { type: 'attack', uid: 2, target: 3 });
  assert.equal(s.players[1].board[0].hp, 97); // ceil(30/2) - 12 = 3
  assert.equal(s.players[0].board[1].hp, 92); // 8 counter
  assert.ok(aki);

  // Hoshina: Twin-Blade Blitz, Blade Deflection, 92% Suit execute, Tachikawa kill action refresh
  const tachikawa = arenas.find(a => a.id === 'tachikawa-base');
  const hoshina = by('hoshina');
  s = createMatch([tachikawa, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = [{ ...hoshina, uid: 1, arena: 0, maxHp: hoshina.hp }];
  s.players[1].board = [unit(2, { arena: 0, hp: 55, maxHp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  // 32 primary + 12 dualblades = 44 (hp 11 < 50) + 10 twinblade = 54 (hp 1)
  assert.equal(s.players[1].board[0].hp, 1);
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  s.players[1].board.push(unit(3, { arena: 0, hp: 50 }));
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[0].board[0].used, false); // Tachikawa kill refreshed Action once
  assert.equal(s.actions, 3);

  // Sasuke: Chidori pierces, Susanoo burns attacker, Amenotejikara strips & shocks on move
  s = start();
  s.players[0].board = [unit(1, { atkStyle: 'kirin', perk: 'chidori', atk: 30, arena: 0 })];
  s.players[1].board = [unit(2, { arena: 1, defending: true, hp: 100, atk: 40 })];
  s = apply(s, { type: 'move', uid: 1, arena: 1 });
  assert.equal(s.players[1].board[0].defending, false);
  assert.equal(s.players[1].board[0].hp, 92);
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  s.players[1].board[0].defending = true;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 52); // 92 - (30 + 10 alone/defending) pierced
  s = start();
  s.players[0].board = [unit(1, { atk: 40 })];
  s.players[1].board = [unit(2, { defStyle: 'susanoo', defending: true, hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 94); // 20 - 14
  assert.equal(s.players[0].board[0].burn, 2);

  // Aizen: Kyoka Suigetsu redirects onto attacker's ally; Hado #90 roots; Hogyoku weakens & heals
  s = start();
  s.players[0].board = [unit(1, { atk: 40 }), unit(2, { hp: 100 })];
  s.players[1].board = [unit(3, { defStyle: 'illusionswap', defending: true, hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 3 });
  assert.equal(s.players[1].board[0].hp, 100);
  assert.equal(s.players[0].board[1].hp, 80); // redirected 20 onto attacker's ally
  s = start();
  s.players[0].board = [unit(1, { atkStyle: 'hado90', perk: 'kyoka', atk: 30, hp: 80, maxHp: 115 })];
  s.players[1].board = [unit(2, { hp: 100, atk: 30 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 60);
  assert.equal(s.players[1].board[0].rooted, 1);
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  assert.equal(s.players[0].board[0].hp, 86);
  assert.equal(s.players[1].board[0].atk, 26);

  // Inosuke: Spatial Awareness strips guard & sandUp on play; Crazy Cutting solo bonus & splash; Flexible Joints leaps below half HP
  s = start();
  const inosuke = by('inosuke');
  s.players[0].hand = [inosuke];
  s.players[1].board = [unit(2, { defending: true, sandUp: true, hp: 100 }), unit(3, { hp: 100 })];
  s = apply(s, { type: 'play', cardId: inosuke.id, arena: 0 });
  assert.equal(s.players[1].board[0].defending, false);
  assert.equal(s.players[1].board[0].sandUp, false);
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  s = apply(s, { type: 'attack', uid: s.players[0].board[0].uid, target: 2 });
  assert.equal(s.players[1].board[0].hp, 100 - (inosuke.atk + 8)); // solo crazycutting
  assert.equal(s.players[1].board[1].hp, 94); // 6 splash
  s = apply(s, { type: 'end' });
  s.players[0].board[0].defending = true;
  s.players[1].board = [unit(9, { atk: 120 })];
  s = apply(s, { type: 'attack', uid: 9, target: s.players[0].board[0].uid });
  assert.equal(s.players[0].board[0].arena, 1); // leaped to arena 1 below half HP
});
