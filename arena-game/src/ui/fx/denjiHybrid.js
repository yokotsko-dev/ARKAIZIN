// Denji — Cinematic Hybrid Combat Choreography
// Combines:
//   1) Frame-Based Cel Sprite Sheets (denjiSprites.js: spinning saw blades, sakuga smears, blood jets, manga impact frames)
//   2) Procedural Canvas 2D Physics (bouncing sparks, mechanical vibration, exhaust smoke, blood ribbons, chain tracks)
//   3) GPU WebGL Post-FX (glfx.js: radial shockwaves, chromatic aberration, vignette grading, manga impact flash)
//   4) Cinematic Direction (controlled camera zoom/pan/recoil, card anticipation lunge & impact recoil via WAAPI)
//
// Strictly presentation-only. Mirrors Denji's real mechanics in abilities.js / styles.js / home.js.

import { getDenjiSprites, drawSpriteFrame } from './denjiSprites.js';

const TAU = Math.PI * 2;
const HIT = 260;
const INK = '#0a0507';
const CRIMSON = '#e6192e';
const CRIMSON_DK = '#750613';
const STEEL = '#dce6f0';
const SPARK = '#ffc947';
const WHITE = '#fffaf0';
const SMOKE = 'rgba(42, 34, 38, 0.72)';

const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const easeIn = p => clamp(p) ** 2;
const size = r => Math.min(124, Math.max(r.w, 60));

const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;

const draw = (k, dur, delay, fn) => k.addShape({
  dur,
  delay,
  draw(c, p) {
    c.globalAlpha = clamp((1 - p) * 3.2);
    c.lineCap = c.lineJoin = 'round';
    fn(c, p);
  },
});

function path(c, pts, stroke, width, fill) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
  if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

// =========================================================================
// PLANNER: Mirrors Denji's engine rules from describe() frames
// =========================================================================
export function planDenji(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const loss = id => num(id, /^-\d+ HP$/);
  const gain = id => num(id, /^\+\d+ HP$/);
  const lost = id => ko(id) || loss(id) > 0;
  const home = (u, effect) => u.home?.[1] === effect && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const foes = u => units.filter(e => e.side !== u.side && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;
  const aim = attack ? { target: target.uid } : { core: true };

  // 1) Attack & Core Strike (Chainsaw Revving)
  if ((attack || (kind === 'core' && actor)) && who === 'denji') {
    const splash = attack ? foes(actor).filter(u => u.uid !== target.uid && lost(u.uid)).map(u => u.uid) : [];
    const foeCount = attack ? foes(actor).length : 0;
    add('chainsawSlash', actor, { ...aim, cm: !!actor.cm, foeCount, others: actor.cm ? splash : [] });
  }

  // 2) Kill Feast (Chainsaw Man blood drink heal +30 HP)
  if (attack && who === 'denji' && ko(target.uid) && gain(actor.uid) > 0) {
    add('bloodDrink', actor, { target: target.uid });
  }

  // 3) Defend Stance (Chainsaw Arms)
  if (kind === 'defend' && who === 'denji') {
    add('chainsawArms', actor, { cm: !!actor.cm });
  }

  // 4) Passive Guard Hit: CM Counterattack vs Non-CM Guard Block
  if (attack && target.characterId === 'denji' && target.defending) {
    const d = { attacker: actor.uid };
    if (target.cm && lost(actor.uid)) add('sawCounter', target, d);
    else if (!ko(target.uid)) add('sawBlock', target, d);
  }

  // 5) Home Arena Hurt (Public Safety HQ revup: +3 ATK, +8 HP)
  if (attack && target.characterId === 'denji' && !ko(target.uid) && home(target, 'revup') && has(target.uid, /^\+3 ATK$/)) {
    add('revUp', target, {});
  }

  // 6) Transformation: Pull the Cord (Chainsaw Man +14 ATK OR Pochita's Heart revival at 30 HP)
  for (const u of units) {
    if (u.characterId !== 'denji') continue;
    if (!u.cm && has(u.uid, /^\+14 ATK$/)) {
      add('pullCord', u, { pochita: false });
    } else if (attack && target?.uid === u.uid && !u.pochita && !ko(u.uid)) {
      const left = u.hp - loss(u.uid) + gain(u.uid);
      const minHit = u.defending ? Math.max(0, Math.ceil(actor.atk / 2) - 8) : actor.atk;
      if (left === 30 && minHit >= u.hp) add('pullCord', u, { pochita: true });
    }
  }

  return out;
}

// =========================================================================
// PROCEDURAL + CEL + GPU + DIRECTION HELPERS
// =========================================================================

// Procedural toothed chain track with alternating teeth and ink casing
function sawTrack(k, a, b, teethW, delay, dur = 320) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  draw(k, dur, delay, (c, p) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    const reach = ease(p * 3.2), steps = Math.max(6, Math.floor(len / 12));
    const phase = (p * 6) % 1;
    path(c, [[a.x, a.y], [a.x + dx * reach, a.y + dy * reach]], INK, teethW * 1.35);
    path(c, [[a.x, a.y], [a.x + dx * reach, a.y + dy * reach]], STEEL, teethW * 0.42);
    for (let i = 0; i < steps; i++) {
      const t = ((i + phase) / steps) * reach;
      if (t > reach) continue;
      const px = a.x + dx * t, py = a.y + dy * t;
      const dir = i % 2 ? 1 : -1;
      path(c, [
        [px - ux * 4, py - uy * 4],
        [px + nx * dir * teethW + ux * 3, py + ny * dir * teethW + uy * 3],
        [px + ux * 5, py + uy * 5],
      ], INK, 1.2, STEEL);
    }
    c.restore();
  });
}

// High-velocity sparks with gravity & floor bounce
function sparkShower(k, x, y, n, { dirX = 0, dirY = 0, spread = TAU, delay = 0, floorY = y + 60 } = {}) {
  k.at(delay, () => {
    const base = Math.atan2(dirY, dirX), directed = dirX || dirY;
    for (let i = 0; i < n; i++) {
      const ang = directed ? base + k.rnd(-spread / 2, spread / 2) : k.rnd(0, TAU);
      const sp = k.rnd(190, 490);
      k.addParticle({
        x: x + k.rnd(-8, 8),
        y: y + k.rnd(-8, 8),
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 55,
        g: 560,
        drag: 1.9,
        life: k.rnd(240, 520),
        size: k.rnd(4.5, 10),
        rot: ang,
        vr: 0,
        shape: 'spark',
        color: i % 4 === 0 ? WHITE : i % 3 === 0 ? CRIMSON : SPARK,
        shrink: true,
        floorY,
        bounce: 0.42,
      });
    }
  });
}

// Exhaust smoke puffs
function exhaustSmoke(k, x, y, dirX, dirY, n = 6, delay = 0) {
  k.at(delay, () => {
    for (let i = 0; i < n; i++) {
      k.addParticle({
        x: x + k.rnd(-8, 8),
        y: y + k.rnd(-8, 8),
        vx: dirX * k.rnd(30, 90) + k.rnd(-35, 35),
        vy: dirY * k.rnd(30, 90) - k.rnd(25, 75),
        g: -30,
        drag: 2.2,
        life: k.rnd(300, 560),
        size: k.rnd(6, 13),
        rot: 0,
        vr: 0,
        shape: 'dust',
        color: i % 3 ? SMOKE : '#5e4b4f',
        shrink: false,
      });
    }
  });
}

// Arterial blood spray droplets + ink shards
function bloodSpray(k, x, y, n = 14, delay = 0, dirX = 0, dirY = -0.3) {
  k.at(delay, () => {
    const base = Math.atan2(dirY, dirX);
    for (let i = 0; i < n; i++) {
      const ang = base + k.rnd(-1.6, 1.6);
      const sp = k.rnd(120, 340);
      k.addParticle({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 45,
        g: 680,
        drag: 1.3,
        life: k.rnd(300, 580),
        size: k.rnd(2.8, 6.2),
        rot: ang,
        vr: k.rnd(-7, 7),
        shape: i % 3 === 0 ? 'shard' : 'drop',
        color: i % 4 === 0 ? INK : i % 2 ? CRIMSON : '#ff4d5e',
        shrink: true,
      });
    }
  });
}

// Animated cel sprite saw bar (8-frame spinning chain teeth)
function celSaw(k, x, y, { scale = 0.72, angle = 0, flipX = false, delay = 0, dur = 400, rpm = 0.036, vib = 2.5, moveTo = null } = {}) {
  const sprites = getDenjiSprites();
  if (!sprites?.saw) return;
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = p < 0.12 ? p / 0.12 : p > 0.8 ? (1 - p) / 0.2 : 1;
      const q = ease(p);
      const cx = moveTo ? x + (moveTo.x - x) * q : x;
      const cy = moveTo ? y + (moveTo.y - y) * q : y;
      const jx = (Math.sin(p * 85) * vib) * (1 - p * 0.4);
      const jy = (Math.cos(p * 95) * vib) * (1 - p * 0.4);
      const fIdx = Math.floor(p * dur * rpm);
      drawSpriteFrame(c, sprites.saw, fIdx, cx + jx, cy + jy, { scale, angle, flipX });
      c.restore();
    },
  });
}

// Cel sakuga smear / blood jet / manga impact helper
function celSeq(k, sheetKey, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 320, blend = 'source-over' } = {}) {
  const sprites = getDenjiSprites();
  const sheet = sprites?.[sheetKey];
  if (!sheet) return;
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      c.save();
      c.globalCompositeOperation = blend;
      const fIdx = Math.min(sheet.frames - 1, Math.floor(p * sheet.frames));
      drawSpriteFrame(c, sheet, fIdx, x, y, { scale, angle, flipX });
      c.restore();
    },
  });
}

// Cinematic Direction: WAAPI camera focus & card lunge/recoil (tracked by playback controller)
export function animEl(k, el, keyframes, options) {
  if (!el?.animate) return;
  try {
    const anim = el.animate(keyframes, options);
    k.trackAnim?.(anim);
  } catch {}
}

export function directCamera(k, focusPt, { zoom = 1.032, dur = 760, delay = 0, shakeAmp = 6 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - focusPt.x) / sr.width, -0.5, 0.5) * 26;
  const panY = clamp((sy - focusPt.y) / sr.height, -0.5, 0.5) * 18;
  const push = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.45).toFixed(4)}) rotate(-0.35deg)`, offset: 0.22 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.6).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(0.55deg)`, offset: 0.34 },
    { transform: `translate3d(${(panX - shakeAmp * 0.8).toFixed(1)}px, ${(panY + shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(-0.4deg)`, offset: 0.42 },
    { transform: `translate3d(${(panX * 0.6).toFixed(1)}px, ${(panY * 0.6).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.5).toFixed(4)}) rotate(0.15deg)`, offset: 0.64 },
    { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, push);
  else push();
}

// =========================================================================
// CHOREOGRAPHED SEQUENCES
// =========================================================================
export const DENJI = {
  // 1) ATTACK: Anticipation -> High-Speed Lunge & Grind -> Hit-Stop Manga Climax -> Follow-Through
  chainsawSlash(k, a, t, e, more) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const mid = { x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 };

    // --- LAYER D: Cinematic Direction (Camera focus + Denji coil-lunge + Target hit recoil) ---
    if (hasLayer(e, 'direction')) {
      directCamera(k, mid, { zoom: e.cm ? 1.045 : 1.03, dur: 900, shakeAmp: e.cm ? 8 : 5.5 });
      const actorCard = k.cardEl?.(e.actor);
      const targetCard = !e.core ? k.cardEl?.(e.target) : null;
      const dx = (t.x - a.x) * 0.32, dy = (t.y - a.y) * 0.32;
      animEl(k, actorCard, [
        { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
        { transform: `translate3d(${(-ux * 14).toFixed(1)}px, ${(-uy * 14 + 5).toFixed(1)}px, 0) scale(0.94, 1.06) rotate(${(-ux * 7).toFixed(1)}deg)`, offset: 0.18 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.1, 0.94) rotate(${(ux * 9).toFixed(1)}deg)`, offset: 0.36 },
        { transform: `translate3d(${(dx * 0.92).toFixed(1)}px, ${(dy * 0.92).toFixed(1)}px, 0) scale(1.06) rotate(${(ux * 5).toFixed(1)}deg)`, offset: 0.56 },
        { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
      ], { duration: 760, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });

      if (targetCard) {
        k.at(HIT - 20, () => animEl(k, targetCard, [
          { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
          { transform: `translate3d(${(ux * 12).toFixed(1)}px, ${(uy * 10).toFixed(1)}px, 0) rotate(${(ux * 8).toFixed(1)}deg) scale(0.92, 1.07)`, offset: 0.2 },
          { transform: `translate3d(${(-ux * 6).toFixed(1)}px, ${(-uy * 5).toFixed(1)}px, 0) rotate(${(-ux * 4).toFixed(1)}deg) scale(1.03)`, offset: 0.52 },
          { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
        ], { duration: 420, easing: 'ease-out' }));
      }
    }

    // --- LAYER C: GPU WebGL Shaders (Vignette + Charge Pulse + Impact Flash + Chromatic Shockwave) ---
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 860, strength: e.cm ? 0.85 : 0.68, color: [0.38, 0.03, 0.06] });
      k.gl.glPulse(a.x, a.y, { dur: 280, radius: 0.15, thickness: 0.024, chroma: 0.012, intensity: 0.82, kind: 1 });
      k.at(HIT - 15, () => k.gl.glImpactFlash({ dur: 110, strength: e.cm ? 0.98 : 0.82 }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, {
        dur: 520,
        radius: e.cm ? 0.28 : 0.22,
        thickness: 0.034,
        chroma: e.cm ? 0.02 : 0.015,
        intensity: e.cm ? 1.2 : 1.0,
        kind: 1,
      }));
    }

    // --- LAYER A: Frame-Based Cel Sprite Sheets ---
    if (hasLayer(e, 'cel')) {
      // Act 1-2: Twin revving saw blades snap out at Denji and lunge so teeth bite cleanly across target
      const biteX = t.x - ux * 24, biteY = t.y - uy * 24;
      celSaw(k, a.x - a.w * 0.22, a.y, { scale: 0.56, angle: ang - 0.16, delay: 0, dur: HIT + 140, rpm: 0.042, moveTo: { x: biteX - s * 0.12, y: biteY - 8 } });
      celSaw(k, a.x + a.w * 0.22, a.y, { scale: 0.56, angle: ang + 0.16, delay: 30, dur: HIT + 140, rpm: 0.042, moveTo: { x: biteX + s * 0.12, y: biteY + 8 } });
      if (e.cm) {
        // Dorsal head-blade sweeps overhead
        celSaw(k, a.x, a.y - a.h * 0.35, { scale: 0.64, angle: ang, delay: 40, dur: HIT + 170, rpm: 0.05, moveTo: { x: biteX, y: biteY - s * 0.22 } });
      }
      // Act 3: Manga impact frame + sakuga cross-smear + arterial blood burst
      k.at(HIT - 20, () => {
        celSeq(k, 'impact', t.x, t.y, { scale: (s / 115) * (e.cm ? 1.05 : 0.88), dur: 180 });
        celSeq(k, 'smear', t.x, t.y, { scale: (s / 110) * 1.02, angle: ang - 0.4, delay: 25, dur: 290 });
        celSeq(k, 'smear', t.x, t.y, { scale: (s / 110) * 0.92, angle: ang + 1.8, flipX: true, delay: 75, dur: 290 });
        celSeq(k, 'blood', t.x, t.y, { scale: (s / 100) * (e.cm ? 1.12 : 0.9), angle: ang, delay: 55, dur: 380 });
      });
      if (e.cm) {
        more.others.forEach((r, i) => k.at(HIT + 110 + i * 75, () => {
          celSaw(k, t.x, t.y, { scale: 0.62, angle: Math.atan2(r.y - t.y, r.x - t.x), dur: 250, rpm: 0.045, moveTo: r });
          celSeq(k, 'smear', r.x, r.y, { scale: size(r) / 115, angle: 0.3, delay: 60, dur: 240 });
          celSeq(k, 'blood', r.x, r.y, { scale: size(r) / 115, delay: 90, dur: 320 });
        }));
      }
    }

    // --- LAYER B: Procedural Canvas 2D Motion, Exhaust, Grinding Sparks & Blood ---
    if (hasLayer(e, 'procedural')) {
      // Anticipation exhaust puffs
      exhaustSmoke(k, a.x, a.y + a.h * 0.25, -ux, -uy, 7, 10);
      // Lunge speed wake
      draw(k, 210, 90, (c, p) => {
        const q = easeIn(p * 1.5);
        for (const o of [-10, 0, 10]) {
          path(c, [[a.x + o, a.y - o * 0.4], [a.x + (t.x - a.x) * q + o, a.y + (t.y - a.y) * q]], o ? CRIMSON : WHITE, o ? 3 : 5);
        }
      });
      // Contact grinding sparks (during saw lock) + explosive cross chain tracks
      sparkShower(k, t.x, t.y, 8, { dirX: -ux, dirY: -uy, spread: 1.8, delay: HIT - 75, floorY: t.y + t.h * 0.5 });
      k.at(HIT, () => {
        sawTrack(k, { x: t.x - s * 0.78, y: t.y - s * 0.72 }, { x: t.x + s * 0.78, y: t.y + s * 0.72 }, 9.5, 0, 340);
        sawTrack(k, { x: t.x + s * 0.74, y: t.y - s * 0.66 }, { x: t.x - s * 0.74, y: t.y + s * 0.66 }, 8.5, 65, 320);
        sparkShower(k, t.x, t.y, e.cm ? 24 : 16, { floorY: t.y + t.h * 0.5 });
        bloodSpray(k, t.x, t.y, e.cm ? 18 : 12, 20, ux, uy - 0.3);
        if (e.cm) more.others.forEach((r, i) => {
          sawTrack(k, { x: r.x - size(r) * 0.75, y: r.y + 10 }, { x: r.x + size(r) * 0.75, y: r.y - 10 }, 8.5, 110 + i * 75, 290);
          sparkShower(k, r.x, r.y, 12, { delay: 130 + i * 75, floorY: r.y + r.h * 0.5 });
          bloodSpray(k, r.x, r.y, 10, 140 + i * 75, 0, -0.4);
        });
      });
    }
  },

  // 2) DEFENSE STANCE: Mechanical Chainsaw Arms X-Brace + Idle Revving + Guard Settle
  chainsawArms(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      const actorCard = k.cardEl?.(e.actor);
      animEl(k, actorCard, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: 'translate3d(0,-6px,0) scale(1.06)', offset: 0.25 },
        { transform: 'translate3d(0,3px,0) scale(0.97, 1.03)', offset: 0.5 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 480, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 460, radius: 0.16, thickness: 0.025, chroma: 0.012, intensity: 0.85, kind: 0 });
    }
    if (hasLayer(e, 'cel')) {
      celSaw(k, a.x, a.y, { scale: 0.64, angle: -0.78, delay: 0, dur: 760, rpm: e.cm ? 0.045 : 0.032, vib: 2.2 });
      celSaw(k, a.x, a.y, { scale: 0.64, angle: 0.78, flipX: true, delay: 40, dur: 720, rpm: e.cm ? 0.045 : 0.032, vib: 2.2 });
    }
    if (hasLayer(e, 'procedural')) {
      sawTrack(k, { x: a.x - s * 0.6, y: a.y + s * 0.52 }, { x: a.x + s * 0.6, y: a.y - s * 0.52 }, 7, 0, 740);
      sawTrack(k, { x: a.x + s * 0.6, y: a.y + s * 0.52 }, { x: a.x - s * 0.6, y: a.y - s * 0.52 }, 7, 45, 700);
      exhaustSmoke(k, a.x, a.y + a.h * 0.35, 0, -1, 5, 40);
      sparkShower(k, a.x, a.y, e.cm ? 14 : 9, { delay: 110, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) ACTIVE GUARD BLOCK (Non-CM): Braced Chainsaw Arms deflect incoming strike in sparks
  sawBlock(k, a, t, e, more) {
    const b = more.attacker;
    const s = size(a);
    const from = b ?? { x: a.x, y: a.y - s * 1.4 };
    const ang = Math.atan2(from.y - a.y, from.x - a.x);
    const hitPt = { x: a.x + Math.cos(ang) * a.w * 0.28, y: a.y + Math.sin(ang) * a.h * 0.28 };

    if (hasLayer(e, 'direction')) {
      directCamera(k, hitPt, { zoom: 1.024, dur: 520, delay: HIT - 90, shakeAmp: 4.5 });
      const card = k.cardEl?.(e.actor);
      k.at(HIT - 40, () => animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-Math.cos(ang) * 8).toFixed(1)}px, ${(-Math.sin(ang) * 8).toFixed(1)}px, 0) scale(0.95, 1.04)`, offset: 0.3 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 360, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 20, () => k.gl.glPulse(hitPt.x, hitPt.y, { dur: 380, radius: 0.22, thickness: 0.03, chroma: 0.016, intensity: 0.9, kind: 0 }));
    }
    if (hasLayer(e, 'cel')) {
      celSaw(k, a.x - 10, a.y - 4, { scale: 0.64, angle: -0.75, delay: HIT - 120, dur: 440, rpm: 0.044, vib: 3.4 });
      celSaw(k, a.x + 10, a.y + 4, { scale: 0.64, angle: 0.75, flipX: true, delay: HIT - 100, dur: 440, rpm: 0.044, vib: 3.4 });
      k.at(HIT - 10, () => celSeq(k, 'impact', hitPt.x, hitPt.y, { scale: 0.68, dur: 170 }));
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 220, HIT - 110, (c, p) => {
        const q = ease(p * 1.6);
        path(c, [[from.x, from.y], [from.x + (hitPt.x - from.x) * q, from.y + (hitPt.y - from.y) * q]], STEEL, 4);
      });
      sawTrack(k, { x: a.x - s * 0.55, y: a.y + s * 0.45 }, { x: a.x + s * 0.55, y: a.y - s * 0.45 }, 7.5, HIT - 100, 400);
      sparkShower(k, hitPt.x, hitPt.y, 18, { dirX: Math.cos(ang), dirY: Math.sin(ang), spread: 2.2, delay: HIT - 15, floorY: a.y + a.h * 0.5 });
      exhaustSmoke(k, a.x, a.y + a.h * 0.3, 0, -1, 5, HIT);
    }
  },

  // 4) GUARD COUNTER (Chainsaw Man): Absorbs strike on X-blades -> Overload Push-Through -> Rip Counter
  sawCounter(k, a, t, e, more) {
    const b = more.attacker; if (!b) return;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const s = size(b);
    const COUNTER_HIT = HIT + 150;

    if (hasLayer(e, 'direction')) {
      directCamera(k, b, { zoom: 1.042, dur: 820, delay: HIT - 40, shakeAmp: 7 });
      const actorCard = k.cardEl?.(e.actor);
      const attCard = k.cardEl?.(e.attacker);
      k.at(HIT - 60, () => animEl(k, actorCard, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-ux * 10).toFixed(1)}px, ${(-uy * 10).toFixed(1)}px, 0) scale(0.94)`, offset: 0.2 },
        { transform: `translate3d(${(ux * 26).toFixed(1)}px, ${(uy * 26).toFixed(1)}px, 0) scale(1.09) rotate(${(ux * 7).toFixed(1)}deg)`, offset: 0.46 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 600, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }));
      k.at(COUNTER_HIT - 15, () => animEl(k, attCard, [
        { transform: 'translate3d(0,0,0) rotate(0deg)' },
        { transform: `translate3d(${(ux * 12).toFixed(1)}px, ${(uy * 10).toFixed(1)}px, 0) rotate(${(ux * 8).toFixed(1)}deg) scale(0.93)`, offset: 0.25 },
        { transform: 'translate3d(0,0,0) rotate(0deg)' },
      ], { duration: 380, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 760, delay: HIT - 60, strength: 0.76, color: [0.36, 0.03, 0.06] });
      k.at(HIT - 20, () => k.gl.glPulse(a.x, a.y, { dur: 260, radius: 0.16, thickness: 0.026, chroma: 0.014, intensity: 0.85, kind: 0 }));
      k.at(COUNTER_HIT - 10, () => k.gl.glImpactFlash({ dur: 110, strength: 0.88 }));
      k.at(COUNTER_HIT, () => k.gl.glPulse(b.x, b.y, { dur: 480, radius: 0.24, thickness: 0.034, chroma: 0.02, intensity: 1.1, kind: 1 }));
    }
    if (hasLayer(e, 'cel')) {
      // Brace then shoot forward into attacker
      celSaw(k, a.x, a.y, { scale: 0.65, angle: -0.78, delay: HIT - 120, dur: 220, rpm: 0.045, vib: 3 });
      celSaw(k, a.x, a.y, { scale: 0.68, angle: ang, delay: HIT + 40, dur: 320, rpm: 0.05, moveTo: b });
      k.at(COUNTER_HIT - 15, () => {
        celSeq(k, 'impact', b.x, b.y, { scale: 0.9, dur: 170 });
        celSeq(k, 'smear', b.x, b.y, { scale: size(b) / 110, angle: ang - 0.5, delay: 20, dur: 260 });
        celSeq(k, 'blood', b.x, b.y, { scale: size(b) / 110, angle: ang, delay: 45, dur: 340 });
      });
    }
    if (hasLayer(e, 'procedural')) {
      sparkShower(k, a.x, a.y, 12, { delay: HIT - 30, floorY: a.y + a.h * 0.5 });
      sawTrack(k, a, b, 8, HIT + 50, 310);
      k.at(COUNTER_HIT, () => {
        sawTrack(k, { x: b.x - s * 0.68, y: b.y + s * 0.62 }, { x: b.x + s * 0.68, y: b.y - s * 0.62 }, 8.5, 0, 290);
        sparkShower(k, b.x, b.y, 16, { floorY: b.y + b.h * 0.5 });
        bloodSpray(k, b.x, b.y, 12, 20, ux, uy - 0.3);
      });
    }
  },

  // 5) TRANSFORMATION: Pull the Starter Cord (Chainsaw Man / Pochita Revival)
  pullCord(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.055, dur: 980, delay: 90, shakeAmp: e.pochita ? 9 : 7 });
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.92) rotate(-3deg)', offset: 0.18 },
        { transform: 'scale(1.14) rotate(2deg)', offset: 0.42 },
        { transform: 'scale(1.06)', offset: 0.72 },
        { transform: 'scale(1)' },
      ], { duration: 860, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 960, strength: 0.9, color: [0.44, 0.03, 0.07] });
      k.gl.glPulse(a.x, a.y, { dur: 280, radius: 0.18, thickness: 0.026, chroma: 0.014, intensity: 0.9, kind: 2 });
      k.at(190, () => k.gl.glImpactFlash({ dur: 130, strength: 1.0 }));
      k.at(210, () => k.gl.glPulse(a.x, a.y - a.h * 0.15, { dur: 660, radius: 0.29, thickness: 0.038, chroma: 0.024, intensity: 1.3, kind: 2 }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(190, () => {
        celSeq(k, 'impact', a.x, a.y - a.h * 0.15, { scale: 1.25, dur: 240 });
        celSeq(k, 'blood', a.x, a.y - a.h * 0.1, { scale: 1.15, angle: -Math.PI / 2, delay: 40, dur: 460 });
      });
      // Triple chainsaw burst: head saw + left & right arm saws
      celSaw(k, a.x, a.y - a.h * 0.15, { scale: 0.76, angle: -Math.PI / 2, delay: 210, dur: 680, rpm: 0.05, vib: 3.2 });
      celSaw(k, a.x - a.w * 0.18, a.y, { scale: 0.66, angle: -Math.PI * 0.82, delay: 240, dur: 640, rpm: 0.048, vib: 2.8 });
      celSaw(k, a.x + a.w * 0.18, a.y, { scale: 0.66, angle: -Math.PI * 0.18, delay: 240, dur: 640, rpm: 0.048, vib: 2.8 });
    }
    if (hasLayer(e, 'procedural')) {
      // Starter ripcord snaps taut
      draw(k, 230, 0, (c, p) => {
        const q = ease(p * 3), tx = a.x + s * 0.92 * q, ty = a.y - s * 0.2 * q;
        path(c, [[a.x, a.y], [tx, ty]], WHITE, 3.5);
        path(c, [[tx, ty - 10], [tx + 13, ty], [tx, ty + 10]], CRIMSON, 2.8, WHITE);
      });
      sawTrack(k, { x: a.x, y: a.y - a.h * 0.1 }, { x: a.x, y: a.y - a.h * 1.15 }, 9.5, 220, 620);
      sawTrack(k, { x: a.x - a.w * 0.22, y: a.y }, { x: a.x - a.w * 0.98, y: a.y - a.h * 0.42 }, 7.5, 250, 580);
      sawTrack(k, { x: a.x + a.w * 0.22, y: a.y }, { x: a.x + a.w * 0.98, y: a.y - a.h * 0.42 }, 7.5, 250, 580);
      exhaustSmoke(k, a.x, a.y + a.h * 0.2, 0, -1, 10, 200);
      sparkShower(k, a.x, a.y - a.h * 0.25, e.pochita ? 28 : 20, { delay: 215, floorY: a.y + a.h * 0.5 });
      bloodSpray(k, a.x, a.y - a.h * 0.2, 16, 210, 0, -0.8);
    }
  },

  // 6) KILL FEAST: Arterial blood streams whip back into Denji (+30 HP)
  bloodDrink(k, a, t, e) {
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(420, () => k.gl.glPulse(a.x, a.y, { dur: 420, radius: 0.22, thickness: 0.025, chroma: 0.014, intensity: 0.85, kind: 0 }));
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'blood', a.x, a.y, { scale: 0.85, angle: Math.atan2(a.y - t.y, a.x - t.x), delay: 460, dur: 380 });
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 460, 410, (c, p) => {
        const q = ease(p * 1.7);
        for (const o of [-16, 0, 16]) {
          const mx = (t.x + a.x) / 2 + o * 2, my = (t.y + a.y) / 2 + Math.sin(p * 18 + o) * 18;
          const pts = Array.from({ length: 12 }, (_, i) => {
            const u = (i / 11) * q, v = 1 - u;
            return [v * v * t.x + 2 * v * u * mx + u * u * a.x, v * v * t.y + 2 * v * u * my + u * u * a.y];
          });
          path(c, pts, CRIMSON_DK, 6);
          path(c, pts, CRIMSON, 3);
        }
      });
      bloodSpray(k, a.x, a.y, 10, 500, 0, -0.5);
    }
  },

  // 7) HOME ARENA HURT (Chainsaw Rev-Up: +3 ATK, +8 HP)
  revUp(k, a, t, e) {
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      k.at(HIT, () => animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.08) translateY(-6px)', offset: 0.35 },
        { transform: 'scale(1)' },
      ], { duration: 360, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT, () => k.gl.glPulse(a.x, a.y, { dur: 360, radius: 0.2, thickness: 0.028, chroma: 0.015, intensity: 0.85, kind: 1 }));
    }
    if (hasLayer(e, 'cel')) {
      celSaw(k, a.x, a.y, { scale: 0.62, angle: -0.45, delay: HIT, dur: 400, rpm: 0.048, vib: 3.2 });
    }
    if (hasLayer(e, 'procedural')) {
      sawTrack(k, { x: a.x - a.w * 0.45, y: a.y + a.h * 0.3 }, { x: a.x + a.w * 0.45, y: a.y - a.h * 0.3 }, 6.5, HIT, 380);
      exhaustSmoke(k, a.x, a.y + a.h * 0.3, 0, -1, 6, HIT);
      sparkShower(k, a.x, a.y, 12, { delay: HIT + 30, floorY: a.y + a.h * 0.5 });
    }
  },
};
