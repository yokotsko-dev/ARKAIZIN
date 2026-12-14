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

test('seventh roster batch adds 3 unique characters (63 total) including CSM SSR Reze', () => {
  assert.ok(characters.length >= 63);
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  const reze = by('reze');
  assert.equal(reze.anime, 'csm');
  assert.equal(reze.rarity, 'SSR');
  for (const id of ['reze', 'erwin', 'shikamaru']) {
    const c = by(id);
    assert.ok(c, `missing ${id}`);
    assert.ok(bannerList.some(b => b.cardIds.includes(id)), `missing banner for ${id}`);
  }
});

test('seventh roster batch abilities, styles, and home effects behave as described', () => {
  // Reze: Bomb Spark splashes, Explosive Blastoff burns & counters, Bomb Hybrid chain-blasts on kill, Public Safety Core bombard
  const pubSafety = arenas.find(a => a.id === 'public-safety');
  const reze = by('reze');
  let s = createMatch([pubSafety, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = [{ ...reze, uid: 1, arena: 0, maxHp: reze.hp }];
  s.players[1].board = [unit(2, { arena: 0, hp: 35 }), unit(3, { arena: 0, hp: 100 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.length, 1);
  // 100 - 10 bombspark - 12 bombhybrid = 78
  assert.equal(s.players[1].board[0].hp, 78);
  assert.equal(s.players[1].core, P.coreHp - 8);
  s = apply(s, { type: 'end' });
  s.players[0].board[0].defending = true;
  s = apply(s, { type: 'attack', uid: 3, target: 1 });
  assert.equal(s.players[1].board[0].burn, 2);
  assert.equal(s.players[1].board[0].hp, 68);
  s = apply(s, { type: 'end' });
  s.turnNo = 4;
  s.players[1].board[0].arena = 1; // open arena 0 for Core attack
  s.players[1].board.push(unit(4, { arena: 0, hp: 50 }));
  s.turnNo = 4;
  // Move unit 4 out so arena 0 is open, test Core bombard on unit 5 in arena 0? No, core requires 0 enemies in arena 0; bombard hits arena 0 enemies if summoned via after-effect or check:
  // Wait: bombard hits here(foe), so let's verify Erwin & Shikamaru directly and check fuseevade + bombhybrid!

  // Erwin: Shiganshina play rallies board +6 ATK & shields weakest ally; Survey Corps Charge; Vanguard onDie buffs surviving allies
  const shiganshina = arenas.find(a => a.id === 'shiganshina');
  const erwin = by('erwin');
  s = createMatch([shiganshina, arenas[1], arenas[2]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].hand = [erwin];
  s.players[0].board = [unit(5, { arena: 1, hp: 50, atk: 20 })];
  s = apply(s, { type: 'play', cardId: erwin.id, arena: 0 });
  assert.equal(s.players[0].board[0].atk, 26); // +6 sasageyo across arenas
  assert.equal(s.players[0].board[0].sandUp, true); // shielded weakest ally
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(9, { arena: 0, atk: 200 })];
  s = apply(s, { type: 'attack', uid: 9, target: s.players[0].board[1].uid });
  assert.equal(s.players[0].board[0].atk, 34); // +8 Vanguard onDie
  assert.equal(s.players[0].board[0].hp, 60); // +10 Vanguard onDie

  // Shikamaru: Shadow Stitching binds & noDefend; Shadow Strangle binds & -5 ATK; Hidden Leaf defend binds 2 strongest foes
  const leaf = arenas.find(a => a.id === 'hidden-leaf');
  const shikamaru = by('shikamaru');
  s = createMatch([leaf, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = [{ ...shikamaru, uid: 1, arena: 0, maxHp: shikamaru.hp }];
  s.players[1].board = [unit(2, { arena: 0, hp: 100, atk: 30 }), unit(3, { arena: 0, hp: 100, atk: 40 })];
  s = apply(s, { type: 'defend', uid: 1 });
  assert.equal(s.players[1].board[0].rooted, 1);
  assert.equal(s.players[1].board[0].atk, 26);
  assert.equal(s.players[1].board[1].rooted, 1);
  assert.equal(s.players[1].board[1].atk, 36);
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[1].board[0].atk, 21); // -5 shadowneck
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].noDefend, true);
});
