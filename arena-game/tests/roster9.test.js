import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 30, anime: 'x', rarity: 'SR', ...extra });
const by = id => characters.find(c => c.characterId === id);
const aureole = arenas.find(a => a.id === 'aureole');
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
// Frieren is on the board, ready to act, in the given arena.
const setup = (arenaList, extra = {}) => {
  const f = by('frieren');
  const s = createMatch(arenaList, decks());
  s.players[0].board = [{ ...f, uid: 1, arena: 0, maxHp: f.hp, used: false, defending: false, ...extra }];
  return s;
};

test('Frieren (9th roster batch): SSR Aqua mage with her own anime, arena and banner coverage', () => {
  const f = by('frieren');
  assert.ok(f);
  assert.equal(f.anime, 'frieren');
  assert.equal(f.rarity, 'SSR');
  assert.equal(f.element, 'Aqua');
  assert.ok(f.hp >= 98 && f.atk <= 32); // Aqua stat band
  assert.ok(aureole && aureole.anime === 'frieren', 'Frieren needs her own home arena');
  assert.ok(bannerList.some(b => b.cardIds.includes('frieren')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.equal(f.names.length, 4);
  assert.equal(f.why.length, 4);
  assert.match(homeText(f.home), /dispels/);
});

test('Mana Suppression: +1 Mana each turn (max 3); next attack releases it for +5 each', () => {
  let s = setup([arenas[0], arenas[1], arenas[2]]);
  s.players[1].board = [unit(2, { hp: 400, maxHp: 400, atk: 10 })];
  // Zoltraak is the first spell. With 0 Mana the hit is plain ATK (30).
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 400 - 30);
  assert.equal(s.players[0].board[0].mana ?? 0, 0);
  // Turn passes twice: she stores 1 Mana at the start of her own turn.
  s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' });
  assert.equal(s.players[0].board[0].mana, 1);
  s.players[0].board[0].spell = 0; // keep Zoltraak so the number is clean
  const before = s.players[1].board[0].hp;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(before - s.players[1].board[0].hp, 30 + 5); // +5 for one Mana
  assert.equal(s.players[0].board[0].mana, 0); // all released
  // Mana is capped at 3.
  for (let i = 0; i < 5; i++) { s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' }); }
  assert.equal(s.players[0].board[0].mana, 3);
});

test('Spell rotation: Zoltraak pierces, Judradjim +8 and paralyzes, Vollzanbel burns, strips guard and scorches max HP', () => {
  let s = setup([arenas[0], arenas[1], arenas[2]], { mana: 0 });
  s.players[1].board = [unit(2, { hp: 300, maxHp: 300, atk: 10, defending: true, defStyle: 'parry' })];
  // 1) Zoltraak: pierces defense (a defending target would normally halve 30 and parry 15).
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 270);
  assert.equal(s.players[0].board[0].spell, 1);
  // 2) Judradjim: +8 damage and paralysis (target skips its next turn).
  s.players[0].board[0].used = false; s.players[1].board[0].defending = false;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 270 - 38);
  assert.equal(s.players[1].board[0].stunned, true);
  assert.equal(s.players[0].board[0].spell, 2);
  // 3) Vollzanbel: 2-turn burn, strips guard/shield, -6 max HP.
  s.players[0].board[0].used = false; s.players[1].board[0].sandUp = true;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  const t = s.players[1].board[0];
  assert.equal(t.burn, 2);
  assert.ok(!t.defending && !t.sandUp);
  assert.equal(t.maxHp, 294);
  assert.equal(s.players[0].board[0].spell, 0); // back to Zoltraak
});

test('Layered Defensive Magic: the first two hits each round are halved again, the third is not', () => {
  const hitOnce = (s, uid) => { const before = s.players[0].board[0].hp; s = apply(s, { type: 'attack', uid, target: 1 }); return [s, before - s.players[0].board[0].hp]; };
  let s = setup([arenas[0], arenas[1], arenas[2]], { defending: true, hp: 112 });
  s.players[0].board[0].hp = 112;
  s = apply(s, { type: 'end' }); // enemy turn
  s.players[1].board = [unit(2, { atk: 40, used: false }), unit(3, { atk: 40, used: false }), unit(4, { atk: 40, used: false })];
  s.players[0].board[0].defending = true;
  let d;
  [s, d] = hitOnce(s, 2); const first = d;
  [s, d] = hitOnce(s, 3); const second = d;
  [s, d] = hitOnce(s, 4); const third = d;
  assert.equal(first, second);
  assert.ok(third > first, `third hit ${third} should exceed layered hit ${first}`);
  // Aqua (Frieren) takes the normal guard halving (40 -> 20) and the layer halves it again (10); the third hit is 20.
  assert.equal(first, 10);
  assert.equal(third, 20);
});

test('Aureole home: she dispels every enemy here at the start of her turn, only inside Aureole', () => {
  for (const [arenaList, shouldDispel] of [[[aureole, arenas[0], arenas[1]], true], [[arenas[0], arenas[1], arenas[2]], false]]) {
    let s = setup(arenaList);
    s.players[1].board = [unit(2, { defending: true, sandUp: true, atk: 40, fx: { atk: [{ uid: 9, name: 'Buffer', n: 10 }] } }), unit(3, { defending: true, sandUp: true, atk: 30 })];
    s = apply(s, { type: 'end' }); // enemy turn begins (they keep their guard for ... )
    s.players[1].board.forEach(x => { x.defending = true; x.sandUp = true; });
    s = apply(s, { type: 'end' }); // Frieren's turn starts: turn-trigger home fires
    const [a, b] = s.players[1].board;
    if (shouldDispel) {
      assert.ok(!a.defending && !a.sandUp && !b.defending && !b.sandUp, 'guards removed');
      assert.equal(a.atk, 40 - 6, 'up to 6 attack buff stripped');
      assert.equal(b.atk, 30, 'no buff means no attack loss');
    } else {
      assert.ok(a.defending && b.defending, 'no dispel outside Aureole');
      assert.equal(a.atk, 40);
    }
  }
});

test('Aqua enemies are immune to Judradjim paralysis and Vollzanbel burn', () => {
  let s = setup([arenas[0], arenas[1], arenas[2]], { spell: 1 });
  s.players[1].board = [unit(2, { element: 'Aqua', hp: 200, maxHp: 200 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.ok(!s.players[1].board[0].stunned);
  s.players[0].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.ok(!s.players[1].board[0].burn);
});
