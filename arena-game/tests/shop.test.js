import test from 'node:test';
import assert from 'node:assert/strict';
import { buyWithShards } from '../src/engine/gacha.js';
import { characters } from '../src/data/sample.js';
test('shards buy an unowned SSR once', () => {
  const levi = characters.find(c => c.characterId === 'levi');
  assert.throws(() => buyWithShards({ owned: [], shards: 2999 }, levi), /Not enough/);
  const s = buyWithShards({ owned: [], shards: 3000 }, levi);
  assert.deepEqual([s.shards, s.owned], [0, ['levi']]);
  assert.throws(() => buyWithShards(s, levi), /Already owned/);
});
