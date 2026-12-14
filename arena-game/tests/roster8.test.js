import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 30, anime: 'x', rarity: 'SR', ...extra });
const by = id => characters.find(c => c.characterId === id);

test('eighth roster batch adds 3 unique characters (66 total) with banner coverage', () => {
  assert.ok(characters.length >= 66);
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.equal(by('narumi').anime, 'kaiju8');
  assert.equal(by('narumi').rarity, 'SSR');
  assert.equal(by('giyu').anime, 'ds');
  assert.equal(by('gunhee').anime, 'sl');
  for (const id of ['narumi', 'giyu', 'gunhee']) {
    const c = by(id);
    assert.ok(c, `missing ${id}`);
    assert.ok(bannerList.some(b => b.cardIds.includes(id)), `missing banner for ${id}`);
  }
});

test('eighth roster batch abilities, styles, and home effects behave as described', () => {
  // Gen Narumi: firstcaptain scans/hits 10 on play, bayonetburst +12 vs 100+ HP & breaks guard, futuresight dodges marked attackers, Tachikawa kill signalboost
  const tachikawa = arenas.find(a => a.id === 'tachikawa-base');
  const narumi = by('narumi');
  let s = createMatch([tachikawa, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].hand = [narumi];
  s.players[1].board = [unit(2, { arena: 0, hp: 120, maxHp: 120, atk: 35, defending: true, sandUp: true })];
  s = apply(s, { type: 'play', cardId: narumi.id, arena: 0 });
  assert.equal(s.players[1].board[0].hp, 110); // firstcaptain 10 dmg on play
  assert.equal(s.players[1].board[0].nailed, true);
  assert.equal(s.players[1].board[0].defending, false);
  const narumiUid = s.players[0].board[0].uid;
  s = apply(s, { type: 'end' });
  s.players[0].board[0].defending = true;
  s = apply(s, { type: 'attack', uid: 2, target: narumiUid });
  assert.equal(s.players[0].board[0].hp, narumi.hp); // futuresight dodged nailed attacker
  s = apply(s, { type: 'end' });
  s.players[1].board[0].hp = 40;
  s = apply(s, { type: 'attack', uid: narumiUid, target: 2 });
  assert.equal(s.players[1].board.length, 0);
  assert.equal(s.players[0].board[0].atk, narumi.atk + 8); // signalboost +8 ATK on kill

  // Giyu Tomioka: Dead Calm nullifies first hit & stuns attacker, Water Hashira cleanses & charges Constant Flux, Natagumo slices strongest foe 14 & shields ally
  const natagumo = arenas.find(a => a.id === 'natagumo');
  const giyu = by('giyu');
  s = createMatch([natagumo, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = [{ ...giyu, uid: 1, arena: 0, hp: 70, maxHp: giyu.hp, burn: 2 }, unit(5, { arena: 0, hp: 50, maxHp: 100, poison: 2 })];
  s.players[1].board = [unit(2, { arena: 0, hp: 100, atk: 50, defending: true, sandUp: true }), unit(3, { arena: 0, hp: 100, atk: 20 })];
  s = apply(s, { type: 'defend', uid: 1 });
  assert.equal(s.players[0].board[0].hp, 78); // waterhashira +8 HP
  assert.equal(s.players[0].board[0].burn, 0); // cleansed self & lane allies
  assert.equal(s.players[0].board[1].poison, 0);
  assert.equal(s.players[0].board[0].flux, 1); // +1 Constant Flux from defend
  assert.equal(s.players[1].board[0].hp, 86); // Natagumo waterflow slices strongest foe 14 & strips guard
  assert.equal(s.players[1].board[0].defending, false);
  assert.equal(s.players[0].board[1].sandUp, true); // shields weakest ally
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[0].board[0].hp, 78); // Dead Calm negated hit to 0!
  assert.equal(s.players[1].board[0].stunned, true); // Attacker stunned in stillness!
  s = apply(s, { type: 'end' });
  // Turn 2: Giyu attacks with flux=1 (+6 bonus = 25 + 6 + 3 Natagumo = 34 dmg), reaches flux=2 and splashes unit 3 for 10!
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 52); // 86 - 34 = 52
  assert.equal(s.players[1].board[1].hp, 90); // 100 - 10 Constant Flux dragon splash!
  assert.equal(s.players[0].board[0].flux, 2);

  // Go Gunhee: Jeju play lightblessing heals board & shields allies here, rulerlight buffs allies, brilliantlight counters 8 & shields ally
  const jeju = arenas.find(a => a.id === 'jeju-island');
  const gunhee = by('gunhee');
  s = createMatch([jeju, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].hand = [gunhee];
  s.players[0].board = [unit(5, { arena: 0, hp: 50, atk: 20 }), unit(6, { arena: 1, hp: 40, atk: 20 })];
  s.players[1].board = [unit(2, { arena: 0, hp: 100, atk: 30 })];
  s = apply(s, { type: 'play', cardId: gunhee.id, arena: 0 });
  assert.equal(s.players[0].board[0].hp, 62); // +12 lightblessing
  assert.equal(s.players[0].board[0].sandUp, true); // shielded in Jeju lane
  assert.equal(s.players[0].board[1].hp, 52); // +12 across board
  const gunheeUid = s.players[0].board[2].uid;
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 2, target: gunheeUid }); // not defending yet
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: gunheeUid, target: 2 });
  assert.equal(s.players[0].board[0].atk, 24); // rulerlight +4 ATK
  assert.equal(s.players[0].board[0].hp, 68); // rulerlight +6 HP
});
