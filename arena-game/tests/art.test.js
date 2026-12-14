import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanArt } from '../server/art.js';
import { chosenDeck } from '../src/engine/deck.js';
import { characters } from '../src/data/sample.js';
import { PROPOSED } from '../src/engine/config.js';

test('finds images in "My Art" with loose names', async () => {
  const base = mkdtempSync(join(tmpdir(), 'art-')), root = join(base, 'game'), art = join(base, 'My Art');
  mkdirSync(root); mkdirSync(art);
  for (const f of ['Yuji Itadori.PNG', 'levi.png.jpg', 'Soul Society.jpeg', 'ackerman.png']) writeFileSync(join(art, f), 'x');
  const r = await scanArt(root);
  assert.ok(r.characters.yuji && r.characters.levi && r.arenas['soul-society']);
  assert.equal(r.unmatched.length, 1);
});
test('saved deck is used only when valid and starts empty without gacha pulls', () => {
  const ids = characters.filter(c => c.rarity !== 'SSR').slice(0, PROPOSED.deckSize).map(c => c.characterId);
  const save = { owned: ['levi', ...ids] };
  assert.deepEqual(chosenDeck({ owned: [] }, characters), []);
  assert.deepEqual(chosenDeck({ ...save, deck: ids }, characters).map(c => c.characterId).sort(), [...ids].sort());
  assert.ok(chosenDeck({ ...save, deck: ['yuji'] }, characters).some(c => c.characterId === 'levi'));
});
