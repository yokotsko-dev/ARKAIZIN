import test from 'node:test';
import assert from 'node:assert/strict';
import { levels, enemyDeckFor, pickLevelArenas, setupLevel, reward, replayReward } from '../src/engine/levels.js';
import { createMatch } from '../src/engine/match.js';
import { aiTurn } from '../src/engine/ai.js';
import { characters, arenas } from '../src/data/sample.js';

test('all PvE levels have valid arenas, curated 15-card decks, and rising difficulty', () => {
  assert.equal(levels.length, 14);
  const coveredAnime = new Set(levels.map(l => l.anime));
  for (const a of ['jjk', 'aot', 'bleach', 'naruto', 'ds', 'csm', 'sl', 'gachiakuta', 'kaiju8', 'mha']) {
    assert.ok(coveredAnime.has(a), `missing PvE stage for ${a}`);
  }
  for (let i = 0; i < levels.length; i++) {
    const lvl = levels[i];
    assert.ok(arenas.some(a => a.id === lvl.arena), `invalid arena on level ${i}`);
    const deck = enemyDeckFor(i, characters);
    assert.equal(deck.length, 15, `deck size on level ${i}`);
    assert.equal(new Set(deck.map(c => c.characterId)).size, 15, `unique characters on level ${i}`);
    if (i > 0) assert.ok(lvl.core >= levels[i - 1].core, `core HP does not drop on level ${i}`);
  }
  const bosses = levels.filter(l => l.boss);
  assert.ok(bosses.length >= 6);
});

test('pickLevelArenas selects player choice, enemy favored arena, and a distinct 3rd arena', () => {
  const playerArena = arenas[0]; // shibuya
  const pickedSame = pickLevelArenas(playerArena, 4, arenas, () => 0); // level 4 prefers shibuya too
  assert.equal(pickedSame[0].id, 'shibuya');
  assert.equal(new Set(pickedSame.map(a => a.id)).size, 3);

  const pickedOther = pickLevelArenas(arenas[1], 4, arenas, () => 0); // level 4 prefers shibuya
  assert.equal(pickedOther[0].id, arenas[1].id);
  assert.equal(pickedOther[1].id, 'shibuya');
  assert.equal(new Set(pickedOther.map(a => a.id)).size, 3);
});

test('first clear pays tickets & shards once; replayReward gives replay tickets & shards after first clear', () => {
  const startSave = { cleared: 0, tickets: 0, shards: 0 };
  const afterFirst = reward(startSave, 0);
  assert.equal(afterFirst.cleared, 1);
  assert.equal(afterFirst.tickets, levels[0].tickets);
  assert.equal(afterFirst.shards, levels[0].shards);

  const afterReplay = replayReward(afterFirst, 0);
  assert.equal(afterReplay.cleared, 1);
  assert.equal(afterReplay.tickets, levels[0].tickets + levels[0].replayTickets);
  assert.equal(afterReplay.shards, levels[0].shards + levels[0].replayShards);
});

test('each AI strategy plays valid turns to completion', () => {
  const deckA = characters.slice(0, 15);
  for (const idx of [0, 1, 2, 3, 4, 9, 10, 11, 12, 13]) {
    let m = setupLevel(createMatch(pickLevelArenas(arenas[0], idx, arenas), [deckA, enemyDeckFor(idx, characters)]), idx);
    for (let t = 0; t < 200 && m.winner === null; t++) m = aiTurn(m);
    assert.notEqual(m.winner, null, `level ${idx} (${levels[idx].ai}) did not finish`);
  }
});
