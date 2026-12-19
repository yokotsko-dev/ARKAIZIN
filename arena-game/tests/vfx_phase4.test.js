import test from 'node:test';
import assert from 'node:assert/strict';
import { planZenitsu, ZENITSU } from '../src/ui/fx/zenitsuHybrid.js';
import { planSukuna, SUKUNA } from '../src/ui/fx/sukunaHybrid.js';
import { planKenpachi, KENPACHI } from '../src/ui/fx/kenpachiHybrid.js';
import { planGaara, GAARA } from '../src/ui/fx/gaaraHybrid.js';
import { getPhase4Sprites, drawSpriteFrame } from '../src/ui/fx/phase4Sprites.js';
import { describe } from '../src/engine/events.js';

const U = (uid, characterId, o = {}) => ({
  uid,
  characterId,
  name: characterId,
  anime: { zenitsu: 'ds', sukuna: 'jjk', kenpachi: 'bleach', gaara: 'naruto' }[characterId] ?? 'other',
  arena: 0,
  hp: 95,
  maxHp: 95,
  atk: 30,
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
      addShape(s) { counts.shapes++; s.draw({ save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, stroke() {}, fill() {}, translate() {}, rotate() {}, arc() {}, strokeRect() {} }, 0.35); },
      addParticle() { counts.sparks++; },
      rnd: (a, b) => (a + b) / 2,
      at(_d, fn) { fn(); },
    },
  };
}

test('phase4Sprites degrades cleanly without DOM', () => {
  assert.equal(getPhase4Sprites('zenitsu'), null);
  assert.doesNotThrow(() => drawSpriteFrame(null, null, 0, 0, 0));
});

test('Zenitsu: plans sixfoldThunder, thunderGuard, terrifiedFlight (only on zero-damage flee), sleepingThunder, and thunderDash', () => {
  const arenas = [{ name: 'Mugen', anime: 'ds' }, { name: 'Other', anime: 'other' }];

  // Attack
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'zenitsu')] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[1].board[0].hp = 54;
    const p = planZenitsu(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.deepEqual(p.map(e => e.id), ['sixfoldThunder']);
  }

  // Terrified Flight only fires when guarding, taking 0 dmg, and changing arena
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'zenitsu', { defending: true })] }, { core: 100, board: [U(2, 'foe')] }] };
    const fled = structuredClone(b); fled.players[0].board[0].arena = 1;
    assert.equal(planZenitsu(describe(b, { type: 'attack', uid: 2, target: 1 }, fled))[0].id, 'terrifiedFlight');

    const blockedButHurt = structuredClone(b); blockedButHurt.players[0].board[0].hp = 60;
    assert.equal(planZenitsu(describe(b, { type: 'attack', uid: 2, target: 1 }, blockedButHurt)).length, 0);
  }

  // Sleeping Thunder on play + Thunderclap Dash on home move
  {
    const bPlay = { turn: 0, arenas, players: [{ core: 100, board: [] }, { core: 100, board: [U(2, 'foe')] }] };
    const aPlay = structuredClone(bPlay); aPlay.players[0].board.push(U(1, 'zenitsu', { stunned: true, atk: 44 }));
    assert.equal(planZenitsu(describe(bPlay, { type: 'play', cardId: 'zenitsu', arena: 0 }, aPlay))[0].id, 'sleepingThunder');

    const bMove = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'zenitsu', { arena: 1, home: ['move', 'power', 8] })] }, { core: 100, board: [U(2, 'foe')] }] };
    const aMove = structuredClone(bMove); aMove.players[0].board[0].arena = 0; aMove.players[0].board[0].atk += 8;
    assert.equal(planZenitsu(describe(bMove, { type: 'move', uid: 1, arena: 0 }, aMove))[0].id, 'thunderDash');
  }

  // Hybrid channel verification
  const a = { x: 180, y: 380, w: 90, h: 120 }, t = { x: 180, y: 160, w: 90, h: 120 };
  const g = mkKit();
  ZENITSU.sixfoldThunder(g.k, a, t, { actor: 1, target: 2, layers: 'gpu' });
  assert.ok(g.counts.glPulse >= 2 && g.counts.glVig === 1 && g.counts.glFlash === 1);
  assert.equal(g.counts.shapes, 0);
});

test('Sukuna: plans cleaveSlash (heavy vs >=60 HP), dismantleGuard, dismantleDeflect, malevolentShrine, and cursedFeast', () => {
  const arenas = [{ name: 'Shibuya', anime: 'jjk' }, { name: 'Other', anime: 'other' }];

  // Attack heavy check
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'sukuna')] }, { core: 100, board: [U(2, 'foe', { hp: 80 })] }] };
    const a = structuredClone(b); a.players[1].board[0].hp = 20;
    const p = planSukuna(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.equal(p[0].id, 'cleaveSlash');
    assert.equal(p[0].heavy, true);
  }

  // Dismantle guard hit
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'sukuna', { defending: true })] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 80;
    const p = planSukuna(describe(b, { type: 'attack', uid: 2, target: 1 }, a));
    assert.equal(p[0].id, 'dismantleDeflect');
  }

  // Malevolent Shrine turn start + Cursed Feast home kill
  {
    const bEnd = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'sukuna', { perk: 'shrine' })] }, { core: 100, board: [U(2, 'foe')] }] };
    const aEnd = structuredClone(bEnd); aEnd.turn = 0; aEnd.players[1].board[0].hp = 92;
    const pEnd = planSukuna(describe(bEnd, { type: 'end' }, aEnd));
    assert.equal(pEnd[0].id, 'malevolentShrine');
    assert.deepEqual(pEnd[0].others, [2]);

    const bKill = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'sukuna', { hp: 70, home: ['kill', 'heal', 15] })] }, { core: 100, board: [U(2, 'foe', { hp: 20 })] }] };
    const aKill = structuredClone(bKill); aKill.players[1].board.splice(0, 1); aKill.players[0].board[0].hp = 85;
    const pKill = planSukuna(describe(bKill, { type: 'attack', uid: 1, target: 2 }, aKill));
    assert.deepEqual(pKill.map(x => x.id), ['cleaveSlash', 'cursedFeast']);
  }

  const g = mkKit();
  SUKUNA.malevolentShrine(g.k, { x: 200, y: 380, w: 90, h: 120 }, { x: 200, y: 180, w: 90, h: 120 }, { actor: 1, others: [2], layers: 'all' }, { others: [{ x: 200, y: 180, w: 90, h: 120 }] });
  assert.ok(g.counts.shapes > 0 && g.counts.glPulse >= 1 && g.counts.glVig === 1);
});

test('Kenpachi: plans nozarashiCleave, reiatsuGuard, reiatsuCrush (only vs weaker attacker), and eyepatchUnleash', () => {
  const arenas = [{ name: 'Soul Society', anime: 'bleach' }, { name: 'Other', anime: 'other' }];

  // Attack strongFoe flag + Joy of Battle home heal
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'kenpachi', { atk: 36, hp: 70, home: ['attack', 'heal', 8] })] }, { core: 100, board: [U(2, 'foe', { atk: 44 })] }] };
    const a = structuredClone(b); a.players[1].board[0].hp = 40; a.players[0].board[0].hp = 78;
    const p = planKenpachi(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.equal(p[0].id, 'nozarashiCleave');
    assert.equal(p[0].strongFoe, true);
    assert.equal(p[0].joyHeal, true);
  }

  // Reiatsu crush counter only when weaker foe attacks defending Kenpachi
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'kenpachi', { atk: 36, defending: true })] }, { core: 100, board: [U(2, 'foe', { atk: 24 })] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 80; a.players[1].board[0].hp = 85;
    const p = planKenpachi(describe(b, { type: 'attack', uid: 2, target: 1 }, a));
    assert.equal(p[0].id, 'reiatsuCrush');
  }

  // Eyepatch unleash on wound +20 ATK
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'kenpachi', { atk: 26, unleashed: false })] }, { core: 100, board: [U(2, 'foe', { atk: 38 })] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 70; a.players[0].board[0].unleashed = true; a.players[0].board[0].atk = 46;
    const p = planKenpachi(describe(b, { type: 'attack', uid: 2, target: 1 }, a));
    assert.ok(p.some(x => x.id === 'eyepatchUnleash'));
  }

  const g = mkKit();
  KENPACHI.nozarashiCleave(g.k, { x: 200, y: 380, w: 90, h: 120 }, { x: 200, y: 180, w: 90, h: 120 }, { actor: 1, target: 2, strongFoe: true, layers: 'all' });
  assert.ok(g.counts.shapes > 0 && g.counts.sparks > 0 && g.counts.glPulse >= 2 && g.counts.anims >= 3);
});

test('Gaara: plans sandCoffinCrush (bound on survivor), sandArmorStance, sandArmorAbsorb, absoluteDefense, and gatheringSand', () => {
  const arenas = [{ name: 'Hidden Leaf', anime: 'naruto' }, { name: 'Other', anime: 'other' }];

  // Attack + bind
  {
    const b = { turn: 0, arenas, players: [{ core: 100, board: [U(1, 'gaara')] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[1].board[0].hp = 60; a.players[1].board[0].rooted = 1;
    const p = planGaara(describe(b, { type: 'attack', uid: 1, target: 2 }, a));
    assert.equal(p[0].id, 'sandCoffinCrush');
    assert.equal(p[0].bound, true);
  }

  // Sand Armor Absorb while defending
  {
    const b = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'gaara', { defending: true })] }, { core: 100, board: [U(2, 'foe')] }] };
    const a = structuredClone(b); a.players[0].board[0].hp = 75;
    assert.equal(planGaara(describe(b, { type: 'attack', uid: 2, target: 1 }, a))[0].id, 'sandArmorAbsorb');
  }

  // Absolute Defense on play (Gaara + weakest ally) and Gathering Sand at turn start
  {
    const bPlay = { turn: 0, arenas, players: [{ core: 100, board: [U(3, 'ally', { hp: 70 })] }, { core: 100, board: [U(2, 'foe')] }] };
    const aPlay = structuredClone(bPlay);
    aPlay.players[0].board.unshift(U(1, 'gaara', { sandUp: true }));
    aPlay.players[0].board[1].sandUp = true;
    const pPlay = planGaara(describe(bPlay, { type: 'play', cardId: 'gaara', arena: 0 }, aPlay));
    assert.equal(pPlay[0].id, 'absoluteDefense');
    assert.deepEqual(pPlay[0].others, [3]);

    const bEnd = { turn: 1, arenas, players: [{ core: 100, board: [U(1, 'gaara', { home: ['turn', 'armor', 5] })] }, { core: 100, board: [U(2, 'foe')] }] };
    const aEnd = structuredClone(bEnd); aEnd.turn = 0; aEnd.players[0].board[0].maxHp += 5; aEnd.players[0].board[0].hp += 5;
    assert.equal(planGaara(describe(bEnd, { type: 'end' }, aEnd))[0].id, 'gatheringSand');
  }

  const g = mkKit();
  GAARA.sandCoffinCrush(g.k, { x: 200, y: 380, w: 90, h: 120 }, { x: 200, y: 180, w: 90, h: 120 }, { actor: 1, target: 2, bound: true, layers: 'all' });
  assert.ok(g.counts.shapes > 0 && g.counts.sparks > 0 && g.counts.glPulse === 1 && g.counts.glVig === 1);
});
