// Shinobu Kocho — Insect Breathing & Wisteria Venom Hybrid Choreography
// Combines:
//   A) High-Res Luminance-Keyed VFX Assets (/assets/fx/shinobu-thrust.jpg, /assets/fx/shinobu-butterfly.jpg)
//   B) Frame-Based Cel Sprite Sheets (phase4Sprites.js: slender butterfly-tsuba stinger rapier, flapping morpho butterflies)
//   C) Procedural Canvas 2D (figure-8 flight wake, pinpoint multi-thrust venom spikes, falling wisteria petals & poison motes)
//   D) GPU WebGL Post-FX & WAAPI Direction (violet/mint chromatic puncture pulse, swift butterfly-step sidestep & lunge)

import { preloadTextures, drawKeyedTexture } from './hybridAssets.js';
import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const TEX_THRUST = '/assets/fx/shinobu-thrust.jpg';
const TEX_BUTTERFLY = '/assets/fx/shinobu-butterfly.jpg';
preloadTextures([TEX_THRUST, TEX_BUTTERFLY]);

const HIT = 205;
const INK = '#12081c';
const WISTERIA = '#9f6bff';
const WISTERIA_HI = '#eadbff';
const MINT = '#4ff0cf';
const VENOM = '#ff52b8';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(122, Math.max(r.w, 58));
const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;

const draw = (k, dur, delay, fn) => k.addShape({
  dur,
  delay,
  draw(c, p) {
    c.globalAlpha = clamp((1 - p) * 3.0);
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

function wisteriaMotes(k, x, y, count, { delay = 0, floorY } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(0, Math.PI * 2);
      const sp = k.rnd(75, 210);
      k.addParticle({
        x: x + k.rnd(-16, 16),
        y: y + k.rnd(-16, 16),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 45,
        g: 180,
        drag: 2.2,
        life: k.rnd(340, 620),
        size: k.rnd(3.5, 7),
        rot: a,
        vr: k.rnd(-7, 7),
        shape: i % 2 === 0 ? 'drop' : 'ember',
        color: i % 4 === 0 ? VENOM : i % 2 ? WISTERIA : MINT,
        floorY,
        bounce: 0.25,
        shrink: true,
      });
    }
  });
}

function celSeq(k, key, x, y, { scale = 0.8, angle = 0, flipX = false, delay = 0, dur = 300, moveTo = null, speedMul = 1 } = {}) {
  const sp = getPhase4Sprites('shinobu');
  const sheet = sp?.[key];
  if (!sheet) return;
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      const q = ease(p);
      const cx = moveTo ? x + (moveTo.x - x) * q : x;
      const cy = moveTo ? y + (moveTo.y - y) * q : y;
      const idx = Math.floor(p * sheet.frames * speedMul) % sheet.frames;
      drawSpriteFrame(c, sheet, idx, cx, cy, { scale, angle, flipX });
      c.restore();
    },
  });
}

function keyedArt(k, url, x, y, { w = 210, h = 210, angle = 0, delay = 0, dur = 440, zoomFrom = 0.68, zoomTo = 1.1 } = {}) {
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      const q = ease(p);
      const sc = zoomFrom + (zoomTo - zoomFrom) * q;
      const alpha = p < 0.14 ? p / 0.14 : p > 0.7 ? (1 - p) / 0.3 : 1;
      drawKeyedTexture(c, url, x, y, { w: w * sc, h: h * sc, angle, alpha: clamp(alpha) });
    },
  });
}

function animEl(k, el, frames, opts) {
  if (!el?.animate) return;
  try {
    const anim = el.animate(frames, opts);
    k.trackAnim?.(anim);
  } catch {}
}

function directCamera(k, pt, { zoom = 1.036, dur = 760, delay = 0, shakeAmp = 5 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 24;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 16;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.45).toFixed(4)})`, offset: 0.18 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.32 },
    { transform: `translate3d(${(panX - shakeAmp * 0.6).toFixed(1)}px, ${(panY + shakeAmp * 0.4).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.44 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Shinobu's exact mechanics in engine/
// =========================================================================
export function planShinobu(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const home = (u, eff) => u.home?.[1] === eff && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) Dance of the Dragonfly (+5 per poison stack; Wisteria Poison stacks on hit; Natagumo Paralysis Poison stuns)
  if ((attack || (kind === 'core' && actor)) && who === 'shinobu') {
    const poisonStacks = attack ? (target.poison ?? 0) : 0;
    const inflictedPoison = Boolean(attack && !ko(target.uid) && has(target.uid, /^Poison!$/));
    const paralyzed = Boolean(attack && !ko(target.uid) && home(actor, 'stun') && has(target.uid, /^Stunned$/));
    add('insectDragonfly', actor, { ...(attack ? { target: target.uid } : { core: true }), poisonStacks, inflictedPoison, paralyzed });
  }

  // 2) Graceful Guard Stance (Defend)
  if (kind === 'defend' && who === 'shinobu') {
    add('butterflyGuard', actor, {});
  }

  // 3) Butterfly Step (nimble passive: halves damage vs attackers with higher maxHp while defending)
  if (attack && target.characterId === 'shinobu' && target.defending && !ko(target.uid) && actor.maxHp > target.maxHp) {
    add('butterflyStep', target, { attacker: actor.uid });
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const SHINOBU = {
  // 1) ATTACK: Graceful Curved Dash -> Sudden Pinpoint Stinger Puncture -> Wisteria Venom Bloom
  insectDragonfly(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const intense = 1 + Math.min(3, e.poisonStacks ?? 0) * 0.1;

    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: e.paralyzed || e.poisonStacks >= 2 ? 1.044 : 1.032, dur: 780, shakeAmp: 5.5 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      const dx = (t.x - a.x) * 0.42, dy = (t.y - a.y) * 0.42;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-uy * 16).toFixed(1)}px, ${(ux * 10 + 4).toFixed(1)}px, 0) scale(0.95, 1.05) rotate(-8deg)`, offset: 0.16 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.06, 0.94) rotate(${(ux * 10).toFixed(1)}deg)`, offset: 0.3 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 600, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      if (tCard) {
        k.at(HIT - 10, () => animEl(k, tCard, [
          { transform: 'translate3d(0,0,0)' },
          { transform: `translate3d(${(ux * 8).toFixed(1)}px, ${(uy * 8).toFixed(1)}px, 0) scale(0.94)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0)' },
        ], { duration: 360 }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 760, strength: 0.68, color: [0.06, 0.02, 0.12] });
      k.gl.glPulse(a.x, a.y, { dur: 220, radius: 0.14, thickness: 0.02, chroma: 0.012, intensity: 0.8, kind: 1, color: [0.64, 0.42, 1.0] });
      k.at(HIT - 12, () => k.gl.glImpactFlash({ dur: 85, strength: 0.82, color: [0.82, 0.98, 0.95] }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, {
        dur: 480,
        radius: 0.24 * intense,
        thickness: 0.028,
        chroma: 0.018,
        intensity: 1.08,
        kind: 1,
        color: e.paralyzed ? [0.95, 0.34, 0.78] : [0.42, 0.94, 0.82],
      }));
    }

    if (hasLayer(e, 'cel')) {
      keyedArt(k, TEX_THRUST, t.x, t.y, { w: 230 * intense, h: 230 * intense, angle: ang + 0.78, delay: HIT - 55, dur: 430, zoomFrom: 0.72, zoomTo: 1.14 });
      celSeq(k, 'stinger', a.x, a.y, { scale: 0.72, angle: ang, delay: 45, dur: 200, moveTo: t });
      for (let i = 0; i < 3; i++) {
        celSeq(k, 'butterfly', a.x + (t.x - a.x) * (i * 0.35), a.y + (t.y - a.y) * (i * 0.35), {
          scale: 0.46,
          angle: ang + (i - 1) * 0.35,
          delay: 30 + i * 50,
          dur: 340,
          speedMul: 1.6,
        });
      }
    }

    if (hasLayer(e, 'procedural')) {
      // Sinuous Insect Breathing ribbon path darting smoothly into a razor thrust spike
      draw(k, 230, 35, (c, p) => {
        const q = ease(p * 1.7);
        const mx = (a.x + t.x) / 2 + uy * 44, my = (a.y + t.y) / 2 - ux * 44;
        const pts = Array.from({ length: 16 }, (_, i) => {
          const u = (i / 15) * q, v = 1 - u;
          return [v * v * a.x + 2 * v * u * mx + u * u * t.x, v * v * a.y + 2 * v * u * my + u * u * t.y];
        });
        path(c, pts, INK, 8);
        path(c, pts, WISTERIA, 4.5);
        path(c, pts, MINT, 2);
      });
      // Pinpoint piercing hexagonal starburst needles at impact
      k.at(HIT, () => {
        for (let i = 0; i < 6; i++) {
          const ra = ang + (i - 2.5) * 0.24;
          draw(k, 210, i * 18, (c, p) => {
            const l1 = s * 0.15, l2 = s * (0.75 + p * 0.35);
            path(c, [[t.x + Math.cos(ra) * l1, t.y + Math.sin(ra) * l1], [t.x + Math.cos(ra) * l2, t.y + Math.sin(ra) * l2]], WISTERIA_HI, Math.max(1.2, 3.2 * (1 - p)));
          });
        }
        wisteriaMotes(k, t.x, t.y, e.inflictedPoison || e.paralyzed ? 20 : 13, { delay: 10, floorY: t.y + t.h * 0.5 });
      });
    }
  },

  // 2) DEFENSE STANCE: Graceful Poise surrounded by Fluttering Haori Butterflies
  butterflyGuard(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'translateY(-5px) scale(1.04) rotate(2deg)', offset: 0.35 },
        { transform: 'scale(1)' },
      ], { duration: 480, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 460, radius: 0.16, thickness: 0.022, chroma: 0.012, intensity: 0.8, kind: 0, color: [0.58, 0.44, 1.0] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'butterfly', a.x - s * 0.45, a.y - s * 0.2, { scale: 0.5, dur: 560, speedMul: 1.5 });
      celSeq(k, 'butterfly', a.x + s * 0.45, a.y + s * 0.15, { scale: 0.46, delay: 70, dur: 520, speedMul: 1.5 });
      celSeq(k, 'stinger', a.x, a.y, { scale: 0.55, angle: -0.5, delay: 30, dur: 460 });
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 580, 0, (c, p) => {
        const pts = Array.from({ length: 20 }, (_, i) => {
          const t0 = (i / 19) * Math.PI * 2 + p * 3.5;
          return [a.x + Math.sin(t0) * s * 0.65, a.y + Math.sin(t0 * 2) * s * 0.32];
        });
        path(c, pts, WISTERIA, 2.8);
        path(c, pts, MINT, 1.3);
      });
      wisteriaMotes(k, a.x, a.y, 10, { delay: 60, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) EVASION / AGILE MITIGATION (BUTTERFLY STEP): Slipping past larger foes in a figure-8 butterfly phantom weave
  butterflyStep(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.35 };
    const s = size(a);

    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.03, dur: 640, delay: HIT - 90, shakeAmp: 4 });
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) rotate(0deg)' },
        { transform: 'translate3d(-34px, -10px, 0) scale(0.9, 1.06) rotate(-11deg)', offset: 0.25 },
        { transform: 'translate3d(28px, -12px, 0) scale(0.92, 1.04) rotate(9deg)', offset: 0.52 },
        { transform: 'translate3d(0,0,0) rotate(0deg)' },
      ], { duration: 580, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 60, () => k.gl.glPulse(a.x, a.y, { dur: 460, radius: 0.22, thickness: 0.024, chroma: 0.015, intensity: 0.62, kind: 1, color: [0.56, 0.88, 0.95] }));
    }
    if (hasLayer(e, 'cel')) {
      keyedArt(k, TEX_BUTTERFLY, a.x, a.y, { w: 225, h: 225, delay: HIT - 105, dur: 540, zoomFrom: 0.74, zoomTo: 1.08 });
      celSeq(k, 'butterfly', a.x - 42, a.y - 26, { scale: 0.48, delay: HIT - 90, dur: 400, speedMul: 1.8 });
      celSeq(k, 'butterfly', a.x + 42, a.y + 24, { scale: 0.46, delay: HIT - 40, dur: 400, speedMul: 1.8 });
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 210, HIT - 115, (c, p) => {
        const q = ease(p * 1.6);
        path(c, [[from.x, from.y], [from.x + (a.x - from.x) * q, from.y + (a.y - from.y) * q]], '#ffffff', 3.5);
      });
      // Translucent butterfly decoy outline left behind at impact point
      k.at(HIT - 75, () => {
        draw(k, 320, 0, (c, p) => {
          c.globalAlpha = (1 - p) * 0.58;
          c.strokeStyle = MINT; c.lineWidth = 2.2;
          c.strokeRect(a.x - a.w * 0.42, a.y - a.h * 0.42, a.w * 0.84, a.h * 0.84);
        });
        wisteriaMotes(k, a.x, a.y, 16, { delay: 10, floorY: a.y + a.h * 0.5 });
      });
    }
  },
};
