import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { characters } from '../src/data/sample.js';
import { PROPOSED } from '../src/engine/config.js';
import { normalizeDecks, saveDeckSlot, selectDeckSlot, chosenDeck } from '../src/engine/deck.js';
import { createStore } from '../server/db.js';

test('multiple deck slots save, rename, switch active, and feed chosenDeck', () => {
  const owned = characters.slice(0, PROPOSED.deckSize + 3).map(c => c.characterId);
  let save = { owned };
  const deckA = owned.slice(0, PROPOSED.deckSize);
  const deckB = owned.slice(3, 3 + PROPOSED.deckSize);

  save = saveDeckSlot(save, 0, 'Main Rush', deckA, characters);
  assert.equal(normalizeDecks(save).active, 0);
  assert.equal(chosenDeck(save, characters)[0].characterId, deckA[0]);

  save = saveDeckSlot(save, 1, 'Alt Control', deckB, characters);
  assert.equal(normalizeDecks(save).active, 1);
  assert.equal(normalizeDecks(save).slots[1].name, 'Alt Control');
  assert.equal(chosenDeck(save, characters)[0].characterId, deckB[0]);

  // Cannot activate an empty slot
  assert.throws(() => selectDeckSlot(save, 2, characters), /needs 15/);

  // Switch back to slot 0
  save = selectDeckSlot(save, 0, characters);
  assert.equal(normalizeDecks(save).active, 0);
  assert.equal(chosenDeck(save, characters)[0].characterId, deckA[0]);
});

test('SQLite saves multi-deck slots and server pullLog, and migrates legacy DBs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'db-decks-'));
  const file = join(dir, 'legacy.sqlite');
  const raw = new DatabaseSync(file);
  raw.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE saves (user_id INTEGER PRIMARY KEY, cleared INTEGER NOT NULL DEFAULT 0, tickets INTEGER NOT NULL DEFAULT 50, shards INTEGER NOT NULL DEFAULT 0, pity INTEGER NOT NULL DEFAULT 0, owned_json TEXT NOT NULL DEFAULT '[]', deck_json TEXT);
  `);
  raw.close();

  const db = createStore(file);
  try {
    const { token } = db.googleLogin({ sub: 'google-deck-master', email: 'deck@example.com', name: 'Deck Master' });
    let i = 0;
    const rng = () => ((i++ * 0.137) % 1);
    let save;
    for (let k = 0; k < 4; k++) {
      save = db.pullGacha(token, 10, rng, Date.UTC(2026, 6, 1) + k * 1000, 'all-stars').save;
    }
    assert.equal(save.pullLog.length, 4);
    assert.equal(save.pullLog[0].items.length, 10);

    while (save.owned.length < PROPOSED.deckSize + 2) {
      const next = characters.find(c => c.rarity === 'SR' && !save.owned.includes(c.characterId));
      save = db.buyShard(token, next.characterId).save;
    }
    const d1 = save.owned.slice(0, PROPOSED.deckSize);
    const d2 = save.owned.slice(2, 2 + PROPOSED.deckSize);
    db.saveDeck(token, d1, { slot: 0, name: 'Alpha' });
    const after2 = db.saveDeck(token, d2, { slot: 1, name: 'Beta' }).save;
    assert.equal(after2.decks.active, 1);
    assert.equal(after2.decks.slots[0].name, 'Alpha');
    assert.equal(after2.decks.slots[1].name, 'Beta');
    const switched = db.selectDeck(token, 0).save;
    assert.equal(switched.decks.active, 0);
    assert.deepEqual(switched.deck, d1);
  } finally {
    db.close();
  }
});
