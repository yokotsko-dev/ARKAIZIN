import test from 'node:test';
import assert from 'node:assert/strict';
import { characters, arenas } from '../src/data/sample.js';
import { PROPOSED } from '../src/engine/config.js';
import { createDraft, currentPair, isDraftDone, aiDraftPick, pickDraftCard } from '../src/engine/draft.js';
import { buildDeck } from '../src/engine/deck.js';
import { createMatch } from '../src/engine/match.js';
import { aiTurn } from '../src/engine/ai.js';

test('twin-pick draft offers 15 unique pairs and alternates picks between player and enemy', () => {
  let d = createDraft(characters);
  assert.equal(d.pairs.length, PROPOSED.deckSize);
  const allOffered = d.pairs.flat().map(c => c.characterId);
  assert.equal(new Set(allOffered).size, PROPOSED.deckSize * 2);
  assert.equal(d.turn, 0);
  assert.equal(isDraftDone(d), false);

  while (!isDraftDone(d)) {
    const pair = currentPair(d);
    assert.equal(pair.length, 2);
    const beforeTurn = d.turn;
    const choice = beforeTurn === 0 ? 0 : aiDraftPick(pair, d.decks[1]);
    d = pickDraftCard(d, choice);
    assert.equal(d.log.at(-1).picker, beforeTurn);
    assert.equal(d.log.at(-1).chosen.characterId, pair[choice].characterId);
    assert.equal(d.log.at(-1).other.characterId, pair[1 - choice].characterId);
    assert.equal(d.decks[beforeTurn].at(-1).characterId, pair[choice].characterId);
    assert.equal(d.decks[1 - beforeTurn].at(-1).characterId, pair[1 - choice].characterId);
  }

  assert.equal(currentPair(d), null);
  assert.equal(d.decks[0].length, PROPOSED.deckSize);
  assert.equal(d.decks[1].length, PROPOSED.deckSize);
  // Both decks have 15 distinct characters with zero overlap between them
  const combined = [...d.decks[0], ...d.decks[1]].map(c => c.characterId);
  assert.equal(new Set(combined).size, PROPOSED.deckSize * 2);

  // Reject invalid indices or picking after draft ends
  assert.throws(() => pickDraftCard(d, 0), /complete/);
  assert.throws(() => pickDraftCard(createDraft(characters), 2), /0 or 1/);

  // Drafted decks run a full match to a winner
  let m = createMatch(arenas.slice(0, 3), [buildDeck(d.decks[0]), buildDeck(d.decks[1])]);
  for (let t = 0; t < 200 && m.winner === null; t++) m = aiTurn(m);
  assert.notEqual(m.winner, null);
});
