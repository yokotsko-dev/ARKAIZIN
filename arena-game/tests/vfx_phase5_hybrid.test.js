import test from 'node:test';
import assert from 'node:assert/strict';
import { planAnnie, ANNIE } from '../src/ui/fx/annieHybrid.js';
import { planShinobu, SHINOBU } from '../src/ui/fx/shinobuHybrid.js';
import { planRudo, RUDO } from '../src/ui/fx/rudoHybrid.js';
import { planYoo, YOO } from '../src/ui/fx/yooHybrid.js';
import { getKeyedTexture, drawKeyedTexture } from '../src/ui/fx/hybridAssets.js';
import { describe } from '../src/engine/events.js';

const U = (uid, characterId, o = {}) => ({
  uid,
  characterId,
  name: characterId,
  anime: { annie: 'aot', shinobu: 'ds' }[characterId] ?? 'other',
  arena: 0,
  hp: 92,
  maxHp: 92,
  atk: 31,
  ...o,
});

function mkKit() {
  const counts = { shapes: 0, sparks: 0, glPulse: 0, glVig: 0, glFlash: 0, anims: 0 };
  const fakeAnim = { pause() {}, play() {}, cancel() {}, playbackRate: 1, playState: 'running' };
  const fakeEl = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    animate: () => ({ ...fakeAnim }),
  };
  return {
    counts,
    k: {
      stageEl: fakeEl,
      cardEl: () => ({ ...fakeEl }),
      trackAnim: () => { counts.anims++; },
      gl: {
        glPulse: () => { counts.glPulse++; return true; },
        glVignette: () => { counts.glVig++; return true; },
        glImpactFlash: () => { counts.glFlash++; return true; },
      },
      addShape(s) { counts.shapes++; s.draw({ save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, fill() {}, translate() {}, rotate() {}, arc() {} }, 0.35); },
      addParticle() { counts.sparks++; },
      rnd: (a, b) => (a + b) / 2,
      at(_d, fn) { fn(); },
    },
  };
}

test('hybridAssets gracefully no-ops in non-DOM Node runtime', () => {
  assert.equal(getKeyedTexture('/assets/fx/annie-kick.jpg'), null);
  assert.equal(drawKeyedTexture(null, '/assets/fx/annie-crystal.jpg', 50, 50), false);
});

test('Annie: plans counterKick (empowered when struck), crystalStance, crystalCocoon (0 dmg + Stunned), and titanScream pull', () => {
  const arenas = [{ name: 'Wall Rose', anime: 'aot' }, { name: 'Other', anime: 'other' }];

  // Attack empowered after taking damage + home hardening
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'annie', { struck: true, home: ['attack', 'armor', 5] })] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b);
    a.players[1].board[0].hp = 49;
    a.players[0].board[0].struck = false;
    a.players[0].board[0].maxHp += 5;
    a.players[0].board[0].hp += 5;
    const p = planAnnie(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.equal(p[0].id, 'counterKick');
    assert.equal(p[0].counterEmpowered, true);
    assert.equal(p[0].hardenedBoost, true);
  }

  // Crystal cocoon only on zero-damage + Stunned guard hit
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'annie', { defending: true })] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b);
    a.players[0].board[0].stunned = true;
    const p = planAnnie(describe(b, { type: 'attack', uid: 2, target: 1 }, a));
    assert.equal(p[0].id, 'crystalCocoon');
  }

  // Play Female Titan Scream pulls foe from adjacent arena
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [] }, { core: 100, board: [U(2, 'foe', { arena: 1 })] }] };
    const a = structuredClone(b);
    a.players[0].board.push(U(1, 'annie', { arena: 0 }));
    a.players[1].board[0].arena = 0;
    const p = planAnnie(describe(b, { type: 'play', cardId: 'annie', arena: 0 }, a));
    assert.equal(p[0].id, 'titanScream');
    assert.deepEqual(p[0].others, [2]);
  }

  const g = mkKit();
  ANNIE.counterKick(g.k, { x: 200, y: 380, w: 90, h: 120 }, { x: 200, y: 180, w: 90, h: 120 }, { actor: 1, target: 2, counterEmpowered: true, layers: 'all' });
  assert.ok(g.counts.shapes > 0 && g.counts.sparks > 0 && g.counts.glPulse >= 2 && g.counts.anims >= 3);
});

test('Shinobu: plans insectDragonfly (poison + home stun), butterflyGuard, and butterflyStep (only vs larger maxHp foe)', () => {
  const arenas = [{ name: 'Natagumo', anime: 'ds' }, { name: 'Other', anime: 'other' }];

  // Attack with poison + stun
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'shinobu', { maxHp: 98, home: ['attack', 'stun', 1] })] }, { core: 100, board: [U(2, 'foe', { poison: 2 })] }] };
    const a = structuredClone(b);
    a.players[1].board[0].hp = 60;
    a.players[1].board[0].poison = 3;
    a.players[1].board[0].stunned = true;
    const p = planShinobu(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.equal(p[0].id, 'insectDragonfly');
    assert.equal(p[0].poisonStacks, 2);
    assert.equal(p[0].inflictedPoison, true);
    assert.equal(p[0].paralyzed, true);
  }

  // Butterfly Step only triggers when guarding against higher maxHp attacker
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'shinobu', { defending: true, maxHp: 98 })] }, { core: 100, board: [U(2, 'big', { maxHp: 120 })] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 82;
    assert.equal(planShinobu(describe(b, { type: 'attack', uid: 2, target: 1 }, a))[0].id, 'butterflyStep');

    const bSmall = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'shinobu', { defending: true, maxHp: 98 })] }, { core: 100, board: [U(2, 'small', { maxHp: 85 })] }] };
    const aSmall = structuredClone(bSmall); aSmall.players[0].board[0].hp = 72;
    assert.equal(planShinobu(describe(bSmall, { type: 'attack', uid: 2, target: 1 }, aSmall)).length, 0);
  }

  const g = mkKit();
  SHINOBU.insectDragonfly(g.k, { x: 200, y: 380, w: 90, h: 120 }, { x: 200, y: 180, w: 90, h: 120 }, { actor: 1, target: 2, poisonStacks: 2, paralyzed: true, layers: 'all' });
  assert.ok(g.counts.shapes > 0 && g.counts.sparks > 0 && g.counts.glPulse >= 2 && g.counts.anims >= 3);
});

test('Rudo: plans jinkiStrike (with fueled splash), glovesGuardStance, glovesDeflect (with reflected hit), and giversTouch construct summon', () => {
  const arenas = [{ name: 'The Pit', anime: 'gachiakuta' }, { name: 'Other', anime: 'other' }];

  // Attack + 8 splash
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'rudo')] }, { core: 100, board: [U(2, 'foe'), U(3, 'foe2')] }] };
    const a = structuredClone(b); a.players[1].board[0].hp = 40; a.players[1].board[1].hp = 84;
    const p = planRudo(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.equal(p[0].id, 'jinkiStrike');
    assert.equal(p[0].fuelled, true);
    assert.deepEqual(p[0].others, [3]);
  }

  // Watchman Gloves reflect while guarding
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'rudo', { defending: true })] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 80; a.players[1].board[0].hp = 80;
    const p = planRudo(describe(b, { type: 'attack', uid: 2, target: 1 }, a));
    assert.equal(p[0].id, 'glovesDeflect');
    assert.equal(p[0].reflected, true);
  }

  // Play summons Jinki Construct
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b);
    a.players[0].board.push(U(1, 'rudo'), { id: 'jinki.construct', characterId: 'jinki', name: 'Jinki Construct', anime: 'gachiakuta', arena: 0, hp: 30, maxHp: 30, atk: 20, uid: 9, token: true });
    const p = planRudo(describe(b, { type: 'play', cardId: 'rudo', arena: 0 }, a));
    assert.equal(p[0].id, 'giversTouch');
    assert.equal(p[0].to, 9);
  }

  const g = mkKit();
  RUDO.jinkiStrike(g.k, { x: 200, y: 380, w: 90, h: 120 }, { x: 200, y: 180, w: 90, h: 120 }, { actor: 1, target: 2, fuelled: true, layers: 'all' }, { others: [{ x: 320, y: 180, w: 90, h: 120 }] });
  assert.ok(g.counts.shapes > 0 && g.counts.sparks > 0 && g.counts.glPulse >= 2 && g.counts.anims >= 3);
});

test('Yoo Jinho: plans guildSlash (with autoGuard), heavyPlateStance, heavyPlateBlock (with ally heal ribbon), and loyalShield save', () => {
  const arenas = [{ name: 'Jeju Island', anime: 'sl' }, { name: 'Other', anime: 'other' }];

  // Attack + autoGuard beside ally
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'yoo'), U(3, 'ally')] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[1].board[0].hp = 70; a.players[0].board[0].defending = true;
    const p = planYoo(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.equal(p[0].id, 'guildSlash');
    assert.equal(p[0].autoGuard, true);
  }

  // Heavy Plate guard block heals ally
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'yoo', { defending: true, hp: 105 }), U(3, 'ally', { hp: 70 })] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 92; a.players[0].board[1].hp = 78;
    const p = planYoo(describe(b, { type: 'attack', uid: 2, target: 1 }, a));
    assert.equal(p[0].id, 'heavyPlateBlock');
    assert.equal(p[0].to, 3);
  }

  // Loyal Shield save on ally's fatal blow
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'yoo', { hp: 90, savedAlly: false }), U(3, 'ally', { hp: 18 })] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 78; a.players[0].board[0].savedAlly = true; a.players[0].board[1].hp = 20;
    const p = planYoo(describe(b, { type: 'attack', uid: 2, target: 3 }, a));
    assert.equal(p[0].id, 'loyalShield');
    assert.equal(p[0].to, 3);
  }

  const g = mkKit();
  YOO.guildSlash(g.k, { x: 200, y: 380, w: 90, h: 120 }, { x: 200, y: 180, w: 90, h: 120 }, { actor: 1, target: 2, autoGuard: true, layers: 'all' });
  assert.ok(g.counts.shapes > 0 && g.counts.sparks > 0 && g.counts.glPulse >= 1 && g.counts.anims >= 3);
});
