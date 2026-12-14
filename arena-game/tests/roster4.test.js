import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas } from '../src/data/sample.js';
import { bannerList } from '../src/data/banners.js';
import { PROPOSED as P } from '../src/engine/config.js';

const allAnime = ['jjk', 'aot', 'mha', 'sl', 'gachiakuta', 'bleach', 'naruto', 'csm', 'kaiju8', 'ds'];
const start = () => createMatch(arenas.slice(0, 3), [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
const unit = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 30, anime: 'x', rarity: 'SR', ...extra });
const by = id => characters.find(c => c.characterId === id);

test('all 10 anime from the spec have characters, arenas, and banner coverage', () => {
  for (const a of allAnime) {
    assert.ok(characters.some(c => c.anime === a), `missing characters for ${a}`);
    assert.ok(arenas.some(ar => ar.anime === a), `missing arena for ${a}`);
    const ids = new Set(characters.filter(c => c.anime === a).map(c => c.characterId));
    assert.ok(bannerList.some(b => b.cardIds.some(id => ids.has(id))), `missing banner for ${a}`);
  }
});

test('fourth roster batch abilities and styles behave as described', () => {
  // Jinwoo: Shadow Monarch summons a Shadow Soldier & heals 8 on kill; Shadow Exchange swaps & takes 0
  let s = start();
  s.players[0].board = [unit(1, { perk: 'monarch', atkStyle: 'arise', defStyle: 'shadowstep', hp: 80, maxHp: 110, atk: 30, anime: 'sl' }), unit(3, { arena: 1, anime: 'sl' })];
  s.players[1].board = [unit(2, { hp: 35 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.length, 0);
  assert.equal(s.players[0].board[0].hp, 88);
  assert.ok(s.players[0].board.some(u => u.name === 'Shadow Soldier' && u.arena === 0));
  s = apply(s, { type: 'end' });
  s.players[0].board[0].defending = true;
  s.players[1].board = [unit(4, { atk: 40 })];
  s = apply(s, { type: 'attack', uid: 4, target: 1 });
  assert.equal(s.players[0].board.find(u => u.uid === 1).hp, 88);
  assert.equal(s.players[0].board.find(u => u.uid === 1).arena, 1);

  // Igris & Yoo Jinho: Shadow Commander crossfires on ally attack; Loyal Shield saves an ally from lethal
  s = start();
  s.players[0].board = [unit(1, { atk: 20 }), unit(2, { perk: 'commander', atk: 30 })];
  s.players[1].board = [unit(3, { hp: 50 })];
  s = apply(s, { type: 'attack', uid: 1, target: 3 });
  assert.equal(s.players[1].board[0].hp, 20); // 20 + 10 crossfire
  s = start();
  s.players[0].board = [unit(1, { atk: 200 })];
  s.players[1].board = [unit(2, { hp: 30, maxHp: 100 }), unit(3, { perk: 'viceguild', hp: 50 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 20);
  assert.equal(s.players[1].board[1].hp, 38);

  // Mina: barrage snipes any arena and deals 12 Core damage on kill
  s = start();
  s.players[0].board = [unit(1, { perk: 'barrage', arena: 0, atk: 40 })];
  s.players[1].board = [unit(2, { arena: 2, hp: 30 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].core, P.coreHp - 12);

  // Deku: Blackwhip binds attacker and charges Fa Jin (+16 with no recoil)
  s = start();
  s.players[0].board = [unit(1, { atkStyle: 'delaware', atk: 30, hp: 100 })];
  s.players[1].board = [unit(2, { defStyle: 'blackwhip', defending: true, hp: 100, atk: 30, atkStyle: 'delaware' })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 86); // ceil((30+14)/2) - 8 = 14
  assert.equal(s.players[0].board[0].hp, 95); // 5 recoil
  assert.equal(s.players[0].board[0].rooted, 1);
  assert.equal(s.players[1].board[0].fajin, true);
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[1].board[0].hp, 86); // Fa Jin spent: 0 recoil
  assert.equal(s.players[1].board[0].fajin, false);
  assert.equal(s.players[0].board[0].hp, 47); // 95 - (30+18) = 47

  // Bakugo: Howitzer blasts other foes and burns; Cluster detonates every 2nd attack
  s = start();
  s.players[0].board = [unit(1, { atkStyle: 'howitzer', perk: 'explosion', atk: 30 })];
  s.players[1].board = [unit(2, { hp: 100 }), unit(3, { hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 70);
  assert.equal(s.players[1].board[0].burn, 1);
  assert.equal(s.players[1].board[1].hp, 92);
  assert.equal(s.players[0].board[0].cluster, true);
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].core, P.coreHp - 6);
  assert.equal(s.players[0].board[0].cluster, false);

  // Todoroki: Flashfreeze burns + freezes + triggers thermal shock; Half-Cold alternates Ice/Fire
  s = start();
  s.players[0].board = [unit(1, { atkStyle: 'flashfreeze', perk: 'halfcold', atk: 20, hp: 80, maxHp: 100 })];
  s.players[1].board = [unit(2, { hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].burn, 2);
  assert.equal(s.players[1].board[0].noDefend, true);
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  assert.equal(s.players[0].board[0].hp, 88); // Ice turn healed 8

  // Rudo: reclaim animates a Jinki Construct from discard; Enjin cleanses & grants Umbrella Shield
  s = start();
  const rudo = by('rudo'), enjin = by('enjin');
  s.plays = 5;
  s.players[0].discard = [unit(9)];
  s.players[0].hand = [rudo, enjin];
  s.players[0].board = [unit(5, { hp: 50, maxHp: 100, burn: 2, noDefend: true })];
  s = apply(s, { type: 'play', cardId: rudo.id, arena: 0 });
  assert.ok(s.players[0].board.some(u => u.name === 'Jinki Construct'));
  s = apply(s, { type: 'play', cardId: enjin.id, arena: 0 });
  assert.equal(s.players[0].board[0].burn, 0);
  assert.equal(s.players[0].board[0].noDefend, false);
  assert.equal(s.players[0].board[0].sandUp, true);

  // All Might: Symbol of Peace reduces enemy Core damage by 10; Kikoru dives on move
  s = start();
  s.turnNo = 4;
  s.players[0].board = [unit(1, { atk: 30 })];
  s.players[1].board = [unit(2, { arena: 1, perk: 'symbolpeace' })];
  s = apply(s, { type: 'core', uid: 1 });
  assert.equal(s.players[1].core, P.coreHp - 20);
  s = start();
  s.players[0].board = [unit(1, { perk: 'prodigy', arena: 0 })];
  s.players[1].board = [unit(2, { arena: 1, hp: 50, atk: 35 })];
  s = apply(s, { type: 'move', uid: 1, arena: 1 });
  assert.equal(s.players[1].board[0].hp, 38);
  assert.equal(s.players[1].board[0].noDefend, true);

  // Kafka: Anatomy pierces high-HP targets & crushes maxHp; Kaiju Punch hits Core
  s = start();
  s.players[0].board = [unit(1, { perk: 'anatomy', atkStyle: 'kaijupunch', atk: 30, hp: 90 })];
  s.players[1].board = [unit(2, { hp: 120, maxHp: 120, defending: true })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 90); // pierced defending
  assert.equal(s.players[1].board[0].maxHp, 108);
  assert.equal(s.players[1].core, P.coreHp - 8);

  // Cha Hae-In, Riyo, Zanka, Iharu, Ochaco
  s = start();
  s.players[0].board = [unit(1, { perk: 'manascent', atkStyle: 'ripper', atk: 20 }), unit(4, { perk: 'rookie', atk: 10 })];
  s.players[1].board = [unit(2, { hp: 50, maxHp: 100, defending: true })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 12); // 20 + 10 (ripper <60) pierced + 8 Iharu crossfire

  s = start();
  s.players[0].board = [unit(1, { atkStyle: 'zerogravity', perk: 'weightless', arena: 0, atk: 20 })];
  s.players[1].board = [unit(2, { arena: 0, hp: 50 }), unit(3, { arena: 0, hp: 50 }), unit(4, { arena: 1, hp: 50 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].arena, 1); // floated to next arena
  assert.equal(s.players[1].board[1].hp, 44); // 6 Meteor Shower debris
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  s = apply(s, { type: 'move', uid: 1, arena: 1 });
  assert.equal(s.players[1].board.find(u => u.uid === 4).hp, 44);
});
