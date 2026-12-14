import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { viewFor } from '../server/rooms.js';
import { aiTurn } from '../src/engine/ai.js';
import { buildDeck } from '../src/engine/deck.js';
import { characters, arenas } from '../src/data/sample.js';
import { PROPOSED as P } from '../src/engine/config.js';

const make = first => createMatch(arenas.slice(0, 3), [buildDeck(characters.slice(0, 15)), buildDeck(characters.slice(15, 30))], first);

test('coin: either side can start; only the second player gets +2 stars, once', () => {
  for (const first of [0, 1]) {
    let s = make(first);
    assert.equal(s.turn, first);
    assert.equal(s.plays, P.cardPlaysPerTurn);
    assert.equal(s.players[first].hand.length, P.startHand);
    assert.equal(s.players[1 - first].hand.length, P.secondStartHand);
    s = apply(s, { type: 'end' });
    assert.equal(s.plays, P.cardPlaysPerTurn + 2);
    s = apply(s, { type: 'end' });
    assert.equal(s.plays, P.cardPlaysPerTurn);
    s = apply(s, { type: 'end' });
    assert.equal(s.plays, P.cardPlaysPerTurn);
  }
});
test('coin: when the AI starts it hands the turn to the player, and views flip the starter', () => {
  const s = aiTurn(make(1));
  assert.equal(s.turn, 0);
  assert.equal(s.plays, P.cardPlaysPerTurn + 2);
  assert.equal(viewFor(make(0), 1).first, 1);
});
