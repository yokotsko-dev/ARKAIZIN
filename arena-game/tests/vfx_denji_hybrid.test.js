import test from 'node:test';
import assert from 'node:assert/strict';
import { planDenji, DENJI } from '../src/ui/fx/denjiHybrid.js';
import { getDenjiSprites, drawSpriteFrame } from '../src/ui/fx/denjiSprites.js';
import { glPulse, glVignette, glImpactFlash, glSetPlayback, glCancel, glIsActive } from '../src/ui/fx/glfx.js';
import { describe } from '../src/engine/events.js';

const U = (uid, characterId, o = {}) => ({
  uid,
  characterId,
  name: characterId,
  anime: characterId === 'denji' ? 'csm' : 'other',
  arena: 0,
  hp: 95,
  maxHp: 95,
  atk: 34,
  ...o,
});

function mkKit({ withGl = true, withDom = true } = {}) {
  const counts = { shapes: 0, sparks: 0, delayed: 0, glPulse: 0, glVig: 0, glFlash: 0, anims: 0 };
  const fakeAnim = { pause() {}, play() {}, cancel() {}, playbackRate: 1, playState: 'running' };
  const fakeEl = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    animate: () => ({ ...fakeAnim }),
  };
  const k = {
    stageEl: withDom ? fakeEl : null,
    cardEl: withDom ? () => ({ ...fakeEl }) : () => null,
    trackAnim: () => { counts.anims++; },
    gl: withGl ? {
      glPulse: () => { counts.glPulse++; return true; },
      glVignette: () => { counts.glVig++; return true; },
      glImpactFlash: () => { counts.glFlash++; return true; },
    } : null,
    addShape(s) { counts.shapes++; s.draw({ save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, fill() {}, translate() {}, rotate() {}, arc() {}, fillRect() {} }, 0.35); },
    addSpark() { counts.sparks++; },
    addParticle() { counts.sparks++; },
    rnd: (a, b) => (a + b) / 2,
    at(_d, fn) { counts.delayed++; fn(); },
  };
  return { k, counts };
}

test('glfx gracefully no-ops and cleans up in headless non-DOM Node runtime', () => {
  assert.equal(glPulse(100, 100), false);
  assert.equal(glVignette(), false);
  assert.equal(glImpactFlash(), false);
  assert.equal(glIsActive(), false);
  assert.doesNotThrow(() => {
    glSetPlayback({ speed: 0.5, paused: true });
    glSetPlayback({ speed: 1, paused: false });
    glCancel();
  });
});

test('denjiSprites safely returns null when document is unavailable', () => {
  assert.equal(getDenjiSprites(), null);
  assert.doesNotThrow(() => drawSpriteFrame(null, null, 0, 10, 10));
});

test('planDenji tags studioLayers and emits all supported Denji sequences cleanly', () => {
  const before = {
    turn: 0,
    arenas: [{ name: 'Public Safety HQ', anime: 'csm' }],
    players: [
      { core: 100, board: [U(1, 'denji', { cm: true })] },
      { core: 100, board: [U(2, 'foe'), U(3, 'foe2')] },
    ],
  };
  const after = structuredClone(before);
  after.players[1].board[0].hp = 40;
  after.players[1].board[1].hp = 78;
  const frame = describe(before, { type: 'attack', uid: 1, target: 2 }, after);
  frame.studioLayers = 'gpu';

  const plan = planDenji(frame);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].id, 'chainsawSlash');
  assert.equal(plan[0].layers, 'gpu');
  assert.deepEqual(plan[0].others, [3]);
});

test('Denji hybrid layer isolation selectively gates procedural, GPU, and camera direction channels', () => {
  const a = { x: 200, y: 400, w: 90, h: 120 };
  const t = { x: 200, y: 180, w: 90, h: 120 };
  const more = { others: [{ x: 320, y: 180, w: 90, h: 120 }], attacker: t };

  // GPU only -> only GL calls, zero 2D procedural shapes/sparks and zero WAAPI direction
  {
    const { k, counts } = mkKit();
    DENJI.chainsawSlash(k, a, t, { actor: 1, target: 2, cm: true, layers: 'gpu' }, more);
    assert.ok(counts.glPulse >= 1 && counts.glVig === 1 && counts.glFlash === 1);
    assert.equal(counts.shapes, 0);
    assert.equal(counts.sparks, 0);
    assert.equal(counts.anims, 0);
  }

  // Procedural only -> only Canvas 2D shapes + physics sparks, zero GL and zero WAAPI
  {
    const { k, counts } = mkKit();
    DENJI.chainsawSlash(k, a, t, { actor: 1, target: 2, cm: true, layers: 'procedural' }, more);
    assert.ok(counts.shapes > 0 && counts.sparks > 0);
    assert.equal(counts.glPulse, 0);
    assert.equal(counts.anims, 0);
  }

  // Direction only -> only WAAPI camera/card choreography
  {
    const { k, counts } = mkKit();
    DENJI.chainsawSlash(k, a, t, { actor: 1, target: 2, cm: false, layers: 'direction' }, more);
    assert.ok(counts.anims >= 3);
    assert.equal(counts.shapes, 0);
    assert.equal(counts.sparks, 0);
    assert.equal(counts.glPulse, 0);
  }

  // Combined all-layers across defense, counter, pullCord, bloodDrink, revUp
  for (const [name, fn, evt] of [
    ['chainsawArms', DENJI.chainsawArms, { actor: 1, cm: false, layers: 'all' }],
    ['sawBlock', DENJI.sawBlock, { actor: 1, attacker: 2, layers: 'all' }],
    ['sawCounter', DENJI.sawCounter, { actor: 1, attacker: 2, layers: 'all' }],
    ['pullCord', DENJI.pullCord, { actor: 1, pochita: true, layers: 'all' }],
    ['bloodDrink', DENJI.bloodDrink, { actor: 1, target: 2, layers: 'all' }],
    ['revUp', DENJI.revUp, { actor: 1, layers: 'all' }],
  ]) {
    const { k, counts } = mkKit();
    fn(k, a, t, evt, more);
    assert.ok(counts.shapes + counts.glPulse + counts.sparks > 0, `${name} should schedule hybrid output`);
  }
});
