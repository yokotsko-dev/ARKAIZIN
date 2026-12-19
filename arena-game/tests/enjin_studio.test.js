import test from 'node:test';
import assert from 'node:assert/strict';
import { characters } from '../src/data/sample.js';
import { getCharacterAnimations, verifyPreviewFrame } from '../src/ui/studioCatalog.js';
import { runRecipe } from '../src/ui/fx/recipes.js';

const ENJIN_RECIPES = [
  'umbreakerSmash',
  'canopyGuard',
  'canopyBlock',
  'cleanerLeader',
  'umbreakerShelter',
];

test('Enjin exposes every dedicated animation preview and each preview resolves to its recipe', () => {
  const enjin = characters.find(c => c.characterId === 'enjin');
  assert.ok(enjin, 'Enjin exists in the roster');
  const catalog = getCharacterAnimations(enjin);
  const custom = catalog.categories.flatMap(c => c.items).filter(i => i.source === 'custom');
  assert.equal(custom.length, 6, 'two Smash variants plus guard, block, leader, and shelter previews');

  const resolved = new Set();
  for (const item of custom) {
    const sequence = item.buildSequence();
    const entries = verifyPreviewFrame(sequence.frame);
    for (const expected of item.expectedRecipes) {
      assert.ok(entries.some(e => e.id === expected), `${item.id} should trigger ${expected}`);
      resolved.add(expected);
    }
  }
  for (const id of ENJIN_RECIPES) assert.ok(resolved.has(id), `missing Enjin recipe ${id}`);
});

test('every Enjin recipe can be played on each supported studio layer without throwing', () => {
  const enjin = characters.find(c => c.characterId === 'enjin');
  const catalog = getCharacterAnimations(enjin);
  const custom = catalog.categories.flatMap(c => c.items).filter(i => i.source === 'custom');
  for (const item of custom) {
    const sequence = item.buildSequence();
    const entries = verifyPreviewFrame(sequence.frame);
    assert.ok(entries.length, `${item.id} produces a recipe`);
    for (const entry of entries) {
      for (const layer of ['all', 'cel', 'procedural', 'gpu', 'direction']) {
        const frame = { ...sequence.frame, studioLayers: layer };
        const current = verifyPreviewFrame(frame).find(e => e.id === entry.id);
        assert.ok(current, `${item.id} remains planned on ${layer}`);
        // Exercise recipe dispatch with harmless geometry. Canvas drawing is invoked by the
        // renderer, but recipe scheduling and layer gates are covered here.
        const k = {
          core: { x: 500, y: 300, w: 120, h: 120 },
          addShape() {}, addParticle() {}, at(_t, fn) { /* schedule without running callbacks */ },
          rnd(a) { return a; },
          slash() {}, trail() {},
          gl: { glPulse() {}, glVignette() {} },
          cardEl() { return null; },
        };
        const rects = new Map(sequence.frame.state.players.flatMap(p => p.board).map(u => [u.uid, { x: 200 + u.uid % 3 * 100, y: 250, w: 100, h: 120, uid: u.uid }]));
        assert.doesNotThrow(() => runRecipe(k, { ...current, layers: layer }, id => rects.get(id) ?? null));
      }
    }
  }
});
