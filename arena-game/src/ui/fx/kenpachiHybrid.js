// Kenpachi Zaraki — Raw Physical Power & Overwhelming Reiatsu Hybrid Choreography
// Combines:
//   A) Frame-Based Cel Sprites (phase4Sprites.js: chipped Nozarashi broadsword, colossal cleave smear, skull reiatsu pillar)
//   B) Procedural Canvas 2D (tectonic floor fissures, flying rock rubble, reiatsu heat pillars, berserker impact waves)
//   C) GPU WebGL Post-FX (glfx.js: scorching amber-gold shockwaves, heavy contrast flash, ember-gold pressure vignette)
//   D) Cinematic Direction (WAAPI heavy windup slam, colossal recoil squash/stretch, full-stage seismic camera jolt)

import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const HIT = 250;
const INK = '#0a0705';
const GOLD = '#ffb224';
const FLAME = '#ff5722';
const BONE = '#fff3cf';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(126, Math.max(r.w, 60));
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

// Radiating jagged tectonic floor fissures under heavy impacts
function floorCracks(k, cx, cy, span, delay, dur = 460) {
  const dirs = [-2.5, -1.7, -0.8, 0.25, 0.95, 2.15];
  const polys = dirs.map(a => {
    const pts = [[cx, cy]];
    for (let i = 1; i <= 4; i++) {
      const len = (span * i) / 4;
      const jit = (i % 2 ? 1 : -1) * 9;
      pts.push([cx + Math.cos(a) * len - Math.sin(a) * jit, cy + Math.sin(a) * len * 0.6 + Math.cos(a) * jit * 0.5]);
    }
    return pts;
  });
  draw(k, dur, delay, (c, p) => {
    const ext = ease(p * 2.5);
    c.globalAlpha = clamp((1 - p) * 2.4);
    for (const pts of polys) {
      const sub = pts.slice(0, Math.max(2, Math.round(pts.length * ext)));
      path(c, sub, INK, 5.5);
      path(c, sub, GOLD, 2.2);
    }
  });
}

function rubbleBurst(k, x, y, count, { delay = 0, floorY } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(-Math.PI, 0.35);
      const sp = k.rnd(120, 320);
      k.addParticle({
        x: x + k.rnd(-16, 16),
        y: y + k.rnd(-12, 12),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 70,
        g: 640,
        drag: 1.1,
        life: k.rnd(340, 620),
        size: k.rnd(4, 9),
        rot: k.rnd(0, 6),
        vr: k.rnd(-11, 11),
        shape: 'shard',
        color: i % 3 === 0 ? '#6e5c4a' : i % 2 ? GOLD : FLAME,
        floorY,
        bounce: 0.44,
        shrink: false,
      });
    }
  });
}

function celSeq(k, key, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 320, moveTo = null } = {}) {
  const sp = getPhase4Sprites('kenpachi');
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
      const idx = Math.min(sheet.frames - 1, Math.floor(p * sheet.frames));
      drawSpriteFrame(c, sheet, idx, cx, cy, { scale, angle, flipX });
      c.restore();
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

function directCamera(k, pt, { zoom = 1.044, dur = 860, delay = 0, shakeAmp = 8.5 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 26;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 18;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.45).toFixed(4)}) rotate(-0.4deg)`, offset: 0.2 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.7).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(0.7deg)`, offset: 0.34 },
    { transform: `translate3d(${(panX - shakeAmp * 0.8).toFixed(1)}px, ${(panY + shakeAmp * 0.6).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(-0.5deg)`, offset: 0.44 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Kenpachi's exact mechanics in engine/
// =========================================================================
export function planKenpachi(frame) {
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
  const home = (u, eff) => u.home?.[1] === eff && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) Nozarashi Slash (Attack / Core strike — Joy of Battle heal +8 HP in Soul Society home arena)
  if ((attack || (kind === 'core' && actor)) && who === 'kenpachi') {
    const strongFoe = attack ? target.atk > actor.atk : false;
    const joyHeal = Boolean(attack && home(actor, 'heal') && gain(actor.uid) > 0);
    add('nozarashiCleave', actor, { ...(attack ? { target: target.uid } : { core: true }), strongFoe, joyHeal });
  }

  // 2) Overwhelming Reiatsu Guard Stance (Defend)
  if (kind === 'defend' && who === 'kenpachi') {
    add('reiatsuGuard', actor, {});
  }

  // 3) Overwhelming Reiatsu Crush Counter (Attack hits guarding Kenpachi & weaker attacker takes 10)
  if (attack && target.characterId === 'kenpachi' && target.defending && actor.atk < target.atk && lost(actor.uid)) {
    add('reiatsuCrush', target, { attacker: actor.uid });
  }

  // 4) Eyepatch Limiter Unleash (+20 ATK / transforms[] on first wound)
  for (const u of units) {
    if (u.characterId === 'kenpachi' && !ko(u.uid) && (frame.transforms?.includes(u.uid) || has(u.uid, /^\+20 ATK$/))) {
      add('eyepatchUnleash', u, {});
    }
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const KENPACHI = {
  // 1) ATTACK: Heavy Overhead Windup -> Chipped Broadsword Cleave -> Seismic Floor Shatter
  nozarashiCleave(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const boost = e.strongFoe ? 1.18 : 1;

    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: e.strongFoe ? 1.052 : 1.038, dur: 920, shakeAmp: e.strongFoe ? 10.5 : 8 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      const dx = (t.x - a.x) * 0.34, dy = (t.y - a.y) * 0.34;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-ux * 16).toFixed(1)}px, ${(-uy * 16 + 8).toFixed(1)}px, 0) scale(1.08, 0.92) rotate(${(-ux * 10).toFixed(1)}deg)`, offset: 0.22 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.14, 0.9) rotate(${(ux * 12).toFixed(1)}deg)`, offset: 0.38 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 760, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });
      if (tCard) {
        k.at(HIT - 15, () => animEl(k, tCard, [
          { transform: 'translate3d(0,0,0) scale(1)' },
          { transform: `translate3d(${(ux * 14).toFixed(1)}px, ${(uy * 14 + 6).toFixed(1)}px, 0) scale(0.88, 1.08) rotate(${(ux * 9).toFixed(1)}deg)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0) scale(1)' },
        ], { duration: 460, easing: 'ease-out' }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 880, strength: e.strongFoe ? 0.88 : 0.72, color: [0.14, 0.06, 0.01] });
      k.gl.glPulse(a.x, a.y, { dur: 280, radius: 0.16 * boost, thickness: 0.026, chroma: 0.014, intensity: 0.85, kind: 0, color: [1.0, 0.7, 0.14] });
      k.at(HIT - 10, () => k.gl.glImpactFlash({ dur: 115, strength: e.strongFoe ? 0.96 : 0.85, color: [1.0, 0.88, 0.56] }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, { dur: 520, radius: 0.28 * boost, thickness: 0.036, chroma: 0.02, intensity: 1.2, kind: 1, color: [1.0, 0.62, 0.12] }));
    }

    if (hasLayer(e, 'cel')) {
      if (e.strongFoe) {
        celSeq(k, 'reiatsu', a.x, a.y - a.h * 0.18, { scale: 0.78, dur: 460 });
      }
      celSeq(k, 'nozarashi', a.x, a.y, { scale: 0.72 * boost, angle: ang, delay: 40, dur: 250, moveTo: t });
      k.at(HIT - 20, () => {
        celSeq(k, 'smear', t.x, t.y, { scale: (s / 114) * boost, angle: ang, dur: 310 });
      });
    }

    if (hasLayer(e, 'procedural')) {
      // Heavy sweeping shock trail & tectonic ground fissures + bouncing stone rubble
      draw(k, 230, 80, (c, p) => {
        const q = ease(p * 1.6);
        path(c, [[a.x, a.y], [a.x + (t.x - a.x) * q, a.y + (t.y - a.y) * q]], INK, 12);
        path(c, [[a.x, a.y], [a.x + (t.x - a.x) * q, a.y + (t.y - a.y) * q]], GOLD, 6);
        path(c, [[a.x, a.y], [a.x + (t.x - a.x) * q, a.y + (t.y - a.y) * q]], BONE, 2.5);
      });
      floorCracks(k, t.x, t.y + t.h * 0.22, s * 1.15 * boost, HIT, 500);
      rubbleBurst(k, t.x, t.y, e.strongFoe ? 22 : 15, { delay: HIT, floorY: t.y + t.h * 0.52 });
      if (e.joyHeal) {
        rubbleBurst(k, a.x, a.y, 10, { delay: HIT + 90, floorY: a.y + a.h * 0.5 });
      }
    }
  },

  // 2) DEFENSE STANCE: Erupting Spiritual Pressure Columns (No shield bubble)
  reiatsuGuard(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.08, 0.94) translateY(3px)', offset: 0.3 },
        { transform: 'scale(1)' },
      ], { duration: 480, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 520, radius: 0.18, thickness: 0.028, chroma: 0.015, intensity: 0.9, kind: 2, color: [1.0, 0.68, 0.15] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'reiatsu', a.x, a.y - a.h * 0.15, { scale: 0.72, dur: 640 });
    }
    if (hasLayer(e, 'procedural')) {
      floorCracks(k, a.x, a.y + a.h * 0.35, s * 0.85, 20, 560);
      rubbleBurst(k, a.x, a.y + a.h * 0.2, 8, { delay: 40, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) GUARD COUNTER (OVERWHELMING REIATSU): Weaker foe's blow shatters -> Gold Skull Pressure Crushes Attacker
  reiatsuCrush(k, a, t, e, more) {
    const b = more.attacker; if (!b) return;
    const s = size(b);
    const CRUSH_HIT = HIT + 120;

    if (hasLayer(e, 'direction')) {
      directCamera(k, b, { zoom: 1.045, dur: 820, delay: HIT - 40, shakeAmp: 8 });
      const card = k.cardEl?.(e.actor);
      const bCard = k.cardEl?.(e.attacker);
      k.at(HIT - 50, () => animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.1)', offset: 0.35 },
        { transform: 'scale(1)' },
      ], { duration: 420 }));
      k.at(CRUSH_HIT - 20, () => animEl(k, bCard, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: 'translate3d(0, 14px, 0) scale(1.1, 0.82)', offset: 0.25 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 420, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 780, delay: HIT - 40, strength: 0.78, color: [0.14, 0.06, 0.01] });
      k.gl.glPulse(a.x, a.y, { dur: 300, delay: HIT - 40, radius: 0.16, thickness: 0.025, chroma: 0.014, intensity: 0.9, kind: 0, color: [1.0, 0.7, 0.16] });
      k.at(CRUSH_HIT, () => k.gl.glPulse(b.x, b.y, { dur: 460, radius: 0.25, thickness: 0.032, chroma: 0.02, intensity: 1.15, kind: 2, color: [1.0, 0.58, 0.1] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(HIT - 50, () => celSeq(k, 'nozarashi', a.x, a.y, { scale: 0.65, angle: -0.7, dur: 260 }));
      k.at(CRUSH_HIT - 40, () => {
        celSeq(k, 'reiatsu', b.x, b.y - b.h * 0.1, { scale: 0.88, dur: 460 });
        celSeq(k, 'smear', b.x, b.y, { scale: s / 120, angle: Math.PI / 2, delay: 40, dur: 280 });
      });
    }
    if (hasLayer(e, 'procedural')) {
      // Shockbeam & heavy crush fissures beneath attacker
      draw(k, 280, HIT, (c, p) => {
        const q = ease(p * 1.8);
        path(c, [[a.x, a.y], [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q]], GOLD, 8);
        path(c, [[a.x, a.y], [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q]], BONE, 3);
      });
      floorCracks(k, b.x, b.y + b.h * 0.22, s * 1.1, CRUSH_HIT, 480);
      rubbleBurst(k, b.x, b.y, 18, { delay: CRUSH_HIT, floorY: b.y + b.h * 0.52 });
    }
  },

  // 4) TRANSFORMATION (EYEPATCH LIMITER OFF): Torn Strap -> Colossal Blazing Skull Reiatsu Eruption
  eyepatchUnleash(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.058, dur: 1000, delay: 110, shakeAmp: 10 });
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.91) rotate(-5deg)', offset: 0.16 },
        { transform: 'scale(1.16) rotate(3deg)', offset: 0.42 },
        { transform: 'scale(1)' },
      ], { duration: 860, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 980, strength: 0.9, color: [0.16, 0.06, 0.01] });
      k.at(160, () => k.gl.glImpactFlash({ dur: 130, strength: 1.0, color: [1.0, 0.9, 0.55] }));
      k.at(190, () => k.gl.glPulse(a.x, a.y, { dur: 640, radius: 0.3, thickness: 0.036, chroma: 0.024, intensity: 1.3, kind: 2, color: [1.0, 0.66, 0.12] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(140, () => {
        celSeq(k, 'reiatsu', a.x, a.y - a.h * 0.25, { scale: 1.08, dur: 740 });
        celSeq(k, 'smear', a.x, a.y, { scale: 0.96, angle: -Math.PI / 2, delay: 60, dur: 320 });
      });
    }
    if (hasLayer(e, 'procedural')) {
      // Torn black eyepatch ribbon snaps outward
      draw(k, 260, 0, (c, p) => {
        const q = ease(p * 2.5);
        const rx = a.x + s * 0.72 * q, ry = a.y - a.h * 0.25 - s * 0.35 * q;
        path(c, [[a.x - 10, a.y - a.h * 0.2], [rx, ry]], INK, 6);
        path(c, [[rx - 8, ry - 6], [rx + 8, ry + 6], [rx + 2, ry + 12], [rx - 10, ry + 2]], INK, 2, '#1f1a18');
      });
      floorCracks(k, a.x, a.y + a.h * 0.3, s * 1.25, 180, 560);
      rubbleBurst(k, a.x, a.y, 24, { delay: 190, floorY: a.y + a.h * 0.52 });
    }
  },
};
