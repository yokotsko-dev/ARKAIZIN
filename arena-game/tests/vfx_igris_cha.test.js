import test from 'node:test';
import assert from 'node:assert/strict';
import { planIgris, IGRIS } from '../src/ui/fx/igrisHybrid.js';
import { planCha, CHA } from '../src/ui/fx/chaHybrid.js';
import { getIgrisSprites } from '../src/ui/fx/igrisSprites.js';
import { getChaSprites } from '../src/ui/fx/chaSprites.js';
import { getCharacterAnimations } from '../src/ui/studioCatalog.js';
import { planRecipes, runRecipe } from '../src/ui/fx/recipes.js';
import { characters } from '../src/data/sample.js';

const ctx = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'canvas' ? { width: 1600, height: 900 } : k === 'getTransform' ? () => ({ a: 1, d: 1 }) : () => {}), set: () => true });

function mkKit() {
  const n = { shapes: 0, particles: 0, anims: 0, gl: 0 };
  const el = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }), animate: () => ({ cancel() {}, pause() {}, play() {} }) };
  const k = {
    core: { x: 400, y: 20, w: 600, h: 24 }, stageEl: el, cardEl: () => el, trackAnim: () => { n.anims++; }, root: null,
    gl: { glPulse: () => { n.gl++; return true; }, glVignette: () => { n.gl++; return true; }, glImpactFlash: () => true },
    addShape(s) { n.shapes++; for (const p of [0, 0.2, 0.5, 0.9]) s.draw(ctx, p); },
    addParticle() { n.particles++; }, rnd: (a, b) => (a + b) / 2, at(_d, fn) { fn(); },
  };
  return { k, n };
}
const rect = uid => ({ x: 100 + uid, y: 200 + (uid % 7) * 10, w: 90, h: 120 });
const char = id => characters.find(c => c.characterId === id);
const frames = id => getCharacterAnimations(char(id)).categories.flatMap(c => c.items).map(it => ({ it, frame: it.buildSequence().frame }));

test('sprite bakers degrade to null without a DOM', () => {
  assert.equal(getIgrisSprites(), null);
  assert.equal(getChaSprites(), null);
});

test('Igris planner is driven by real combat frames', () => {
  const ids = Object.fromEntries(frames('igris').map(({ it, frame }) => [it.id, planIgris(frame).map(e => e.id)]));
  assert.deepEqual(ids['igris-blade-duel'], ['crimsonBlade']);
  assert.deepEqual(ids['igris-knight-guard'], ['knightGuard']);
  assert.deepEqual(ids['igris-honor-parry'], ['honorParry']);
  assert.deepEqual(ids['igris-shadow-commander'], ['shadowCommand']);
  assert.deepEqual(ids['igris-red-challenge'], ['knightEntrance']);
  const duel = planIgris(frames('igris').find(f => f.it.id === 'igris-blade-duel').frame)[0];
  const sweep = planIgris(frames('igris').find(f => f.it.id === 'igris-blade-sweep').frame)[0];
  const parry = planIgris(frames('igris').find(f => f.it.id === 'igris-honor-parry').frame)[0];
  const chal = planIgris(frames('igris').find(f => f.it.id === 'igris-red-challenge').frame)[0];
  assert.equal(duel.duel, true); assert.equal(sweep.duel, false); assert.equal(sweep.others.length, 1);
  assert.equal(parry.bound, true); assert.equal(parry.reflect, true); assert.equal(chal.pulled, true);
});

test('Cha planner is driven by real combat frames', () => {
  const all = frames('cha'), get = id => planCha(all.find(f => f.it.id === id).frame);
  assert.equal(get('cha-quake-of-light')[0].guard, true);
  assert.equal(get('cha-quake-of-light')[0].others.length, 1);
  assert.equal(get('cha-quake-execution')[0].ko, true);
  assert.deepEqual(get('cha-sword-dancer-stance').map(e => e.id), ['swordDancer']);
  assert.deepEqual(get('cha-sword-dancer-parry').map(e => e.id), ['chaParry']);
  assert.equal(get('cha-sword-dancer-parry')[0].off, true);
  assert.deepEqual(get('cha-mana-sensitivity-play').map(e => e.id), ['manaSense']);
  assert.deepEqual(get('cha-quicksilver-step').map(e => e.id), ['quakeOfLight', 'quicksilver']);
});

test('neither planner fires for other characters', () => {
  for (const id of ['jinwoo', 'gojo', 'denji']) for (const { frame } of frames(id)) {
    assert.deepEqual(planIgris(frame).filter(e => e.id !== 'shadowCommand'), []);
    assert.deepEqual(planCha(frame), []);
  }
});

test('every Igris and Cha sequence runs on every layer without throwing', () => {
  for (const id of ['igris', 'cha']) for (const { it, frame } of frames(id)) for (const layers of ['all', 'cel', 'procedural', 'gpu', 'direction']) {
    const f = { ...frame, studioLayers: layers };
    for (const entry of planRecipes(f)) if (IGRIS[entry.id] || CHA[entry.id]) {
      const { k, n } = mkKit();
      assert.doesNotThrow(() => runRecipe(k, entry, rect), `${it.id}/${entry.id}/${layers}`);
      if (layers === 'all') assert.ok(n.shapes + n.particles > 0, `${it.id} drew nothing`);
    }
  }
});

test('layer isolation: gpu layer draws no 2D shapes, direction animates cards only', () => {
  for (const id of ['igris', 'cha']) {
    const { frame } = frames(id).find(f => f.it.category === 'attack');
    for (const [layer, check] of [['gpu', n => n.shapes === 0 && n.gl > 0], ['direction', n => n.shapes === 0 && n.anims > 0]]) {
      const entry = planRecipes({ ...frame, studioLayers: layer }).find(e => IGRIS[e.id] || CHA[e.id]);
      const { k, n } = mkKit(); runRecipe(k, entry, rect);
      assert.ok(check(n), `${id} ${layer} ${JSON.stringify(n)}`);
    }
  }
});
