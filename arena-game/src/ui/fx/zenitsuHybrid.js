// Zenitsu Agatsuma — Thunder Breathing Hybrid Choreography
// Combines:
//   A) Frame-Based Cel Sprites (phase4Sprites.js: zigzag thunder-arc smears, Nichirin lightning katana, electric impact)
//   B) Procedural Canvas 2D (multi-point Sixfold ricochet thunderbolts, afterimages, bouncing static arcs, comic panic cues)
//   C) GPU WebGL Post-FX (glfx.js: electric cyan/gold radial shockwaves, deep storm vignette, thunder-flash)
//   D) Cinematic Direction (WAAPI iaijutsu crouch, blink-speed lunge, tremor guard, afterimage dash)

import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const HIT = 225;
const INK = '#0a070c';
const GOLD = '#ffd43b';
const CYAN = '#4de8ff';
const WHITE = '#fffef2';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(124, Math.max(r.w, 60));
const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;

const draw = (k, dur, delay, fn) => k.addShape({
  dur,
  delay,
  draw(c, p) {
    c.globalAlpha = clamp((1 - p) * 3.1);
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

function jaggedBolt(k, from, to, delay, dur = 260, { width = 5, kink = 18 } = {}) {
  const pts = [];
  const segs = 9;
  const dx = to.x - from.x, dy = to.y - from.y;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const off = i === 0 || i === segs ? 0 : k.rnd(-kink, kink);
    pts.push([from.x + dx * t + nx * off, from.y + dy * t + ny * off]);
  }
  draw(k, dur, delay, (c, p) => {
    const count = Math.max(2, Math.round(pts.length * clamp(p * 3.6)));
    const slice = pts.slice(0, count);
    c.globalAlpha = clamp((1 - p) * 2.8);
    path(c, slice, INK, width + 3.6);
    path(c, slice, GOLD, width);
    path(c, slice, CYAN, Math.max(1.5, width * 0.45));
    path(c, slice, WHITE, 1.4);
  });
}

function electricSparks(k, x, y, count, { delay = 0, floorY } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(0, Math.PI * 2);
      const sp = k.rnd(130, 340);
      k.addParticle({
        x: x + k.rnd(-10, 10),
        y: y + k.rnd(-10, 10),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 45,
        g: 420,
        drag: 1.5,
        life: k.rnd(210, 420),
        size: k.rnd(5, 11),
        rot: a,
        vr: k.rnd(-12, 12),
        shape: 'bolt',
        color: i % 3 === 0 ? CYAN : i % 2 ? GOLD : WHITE,
        floorY,
        bounce: 0.48,
        shrink: true,
      });
    }
  });
}

function celSeq(k, key, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 280, moveTo = null } = {}) {
  const sp = getPhase4Sprites('zenitsu');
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

function directCamera(k, pt, { zoom = 1.036, dur = 700, delay = 0, shakeAmp = 6 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 26;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 18;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.5).toFixed(4)})`, offset: 0.16 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.34 },
    { transform: `translate3d(${(panX - shakeAmp * 0.7).toFixed(1)}px, ${(panY + shakeAmp * 0.4).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.44 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Zenitsu's exact mechanics in engine/
// =========================================================================
export function planZenitsu(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const loss = id => num(id, /^-\d+ HP$/);
  const lost = id => ko(id) || loss(id) > 0;
  const home = (u, eff) => u.home?.[1] === eff && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) Sixfold Thunderclap (Attack / Core strike)
  if ((attack || (kind === 'core' && actor)) && who === 'zenitsu') {
    add('sixfoldThunder', actor, attack ? { target: target.uid } : { core: true });
  }

  // 2) Thunder Guard Stance (Defend)
  if (kind === 'defend' && who === 'zenitsu') {
    add('thunderGuard', actor, {});
  }

  // 3) Terrified Flight (flee: zero damage + arena move while defending)
  if (attack && target.characterId === 'zenitsu' && target.defending && !lost(target.uid) && has(target.uid, /^to /)) {
    add('terrifiedFlight', target, { attacker: actor.uid });
  }

  // 4) Sleeping Thunder (play: stunned asleep + +15 ATK)
  if (kind === 'play' && who === 'zenitsu' && actor.stunned) {
    add('sleepingThunder', actor, {});
  }

  // 5) Thunderclap Dash (home move power 8: +8 ATK)
  if (kind === 'move' && who === 'zenitsu' && home(actor, 'power') && has(actor.uid, /^\+8 ATK$/)) {
    add('thunderDash', actor, {});
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const ZENITSU = {
  // 1) ATTACK: Iaijutsu Crouch -> Sixfold Ricochet Zigzag -> Snap Impact -> Sheathe Glint
  sixfoldThunder(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const mid = { x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 };

    // Sixfold multi-angle ricochet waypoints arcing tightly around the target
    const pts = [
      a,
      { x: a.x - ux * 16 - uy * s * 0.45, y: a.y - uy * 16 + ux * s * 0.45 },
      { x: mid.x + uy * s * 0.72, y: mid.y - ux * s * 0.72 },
      { x: t.x - uy * s * 0.65, y: t.y + ux * s * 0.65 },
      { x: t.x + ux * s * 0.45 + uy * s * 0.55, y: t.y + uy * s * 0.45 - ux * s * 0.55 },
      { x: t.x - ux * s * 0.35 - uy * s * 0.5, y: t.y - uy * s * 0.35 + ux * s * 0.5 },
      t,
    ];

    if (hasLayer(e, 'direction')) {
      directCamera(k, mid, { zoom: 1.04, dur: 820, shakeAmp: 7 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      const dx = (t.x - a.x) * 0.42, dy = (t.y - a.y) * 0.42;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-ux * 10).toFixed(1)}px, 6px, 0) scale(1.08, 0.86) rotate(${(-ux * 6).toFixed(1)}deg)`, offset: 0.16 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.12, 0.9) rotate(${(ux * 11).toFixed(1)}deg)`, offset: 0.31 },
        { transform: `translate3d(${(dx * 0.35).toFixed(1)}px, ${(dy * 0.35).toFixed(1)}px, 0) scale(0.98)`, offset: 0.48 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 640, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      if (tCard) {
        k.at(HIT - 15, () => animEl(k, tCard, [
          { transform: 'translate3d(0,0,0)' },
          { transform: `translate3d(${(ux * 10).toFixed(1)}px, ${(uy * 10).toFixed(1)}px, 0) scale(0.94)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0)' },
        ], { duration: 360, easing: 'ease-out' }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 740, strength: 0.7, color: [0.02, 0.04, 0.14] });
      k.gl.glPulse(a.x, a.y, { dur: 220, radius: 0.16, thickness: 0.022, chroma: 0.014, intensity: 0.85, kind: 1, color: [1.0, 0.86, 0.22] });
      k.at(HIT - 15, () => k.gl.glImpactFlash({ dur: 90, strength: 0.92, color: [0.98, 0.97, 0.76] }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, { dur: 460, radius: 0.25, thickness: 0.028, chroma: 0.018, intensity: 1.05, kind: 1, color: [0.28, 0.85, 1.0] }));
    }

    if (hasLayer(e, 'cel')) {
      // Drawn Nichirin blade shoots across target on blink step
      celSeq(k, 'katana', a.x, a.y, { scale: 0.62, angle: ang, delay: 95, dur: 210, moveTo: t });
      k.at(HIT - 30, () => {
        celSeq(k, 'boltSmear', t.x, t.y, { scale: s / 108, angle: ang - 0.35, dur: 260 });
        celSeq(k, 'boltSmear', t.x, t.y, { scale: s / 114, angle: ang + 2.2, flipX: true, delay: 45, dur: 260 });
        celSeq(k, 'impact', t.x, t.y, { scale: s / 112, delay: 20, dur: 170 });
      });
      // Final crisp katana sheathe flash back at Zenitsu
      k.at(HIT + 120, () => celSeq(k, 'katana', a.x, a.y, { scale: 0.5, angle: 0.25, dur: 160 }));
    }

    if (hasLayer(e, 'procedural')) {
      // Footground lightning crackle beneath Zenitsu during crouch
      electricSparks(k, a.x, a.y + a.h * 0.22, 8, { delay: 10, floorY: a.y + a.h * 0.5 });
      // Six rapid zigzag thunder cuts sequentially joining waypoints
      for (let i = 0; i < pts.length - 1; i++) {
        jaggedBolt(k, pts[i], pts[i + 1], 80 + i * 24, 240, { width: 5.5 - i * 0.4, kink: 20 });
      }
      // Sharp cross-air pressure wakes at target
      k.at(HIT, () => {
        for (const a0 of [-0.65, 0.55, 1.9]) {
          draw(k, 230, 0, (c, p) => {
            const len = s * (0.65 + p * 0.45);
            path(c, [
              [t.x - Math.cos(a0) * len, t.y - Math.sin(a0) * len],
              [t.x + Math.cos(a0) * len, t.y + Math.sin(a0) * len],
            ], WHITE, Math.max(1, 3.5 * (1 - p)));
          });
        }
        electricSparks(k, t.x, t.y, 18, { delay: 0, floorY: t.y + t.h * 0.5 });
      });
    }
  },

  // 2) DEFENSE STANCE: Trembling Iaijutsu Brace inside Orbiting Lightning Lattice
  thunderGuard(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: 'translate3d(-3px, 5px, 0) scale(1.04, 0.92)', offset: 0.22 },
        { transform: 'translate3d(3px, 4px, 0) scale(1.04, 0.92)', offset: 0.44 },
        { transform: 'translate3d(-2px, 3px, 0) scale(1.03, 0.94)', offset: 0.66 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 480, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 450, radius: 0.16, thickness: 0.022, chroma: 0.012, intensity: 0.8, kind: 0, color: [1.0, 0.84, 0.24] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'katana', a.x - 10, a.y + 8, { scale: 0.58, angle: -0.35, dur: 420 });
    }
    if (hasLayer(e, 'procedural')) {
      // Twin orbiting thunder arcs whipping around card edges (not a flat circle shield)
      draw(k, 680, 0, (c, p) => {
        for (const base of [0, Math.PI]) {
          const pts = [];
          for (let i = 0; i <= 7; i++) {
            const ang = base + p * 8 + i * 0.38;
            const rr = s * (0.58 + (i % 2 ? 0.14 : -0.06));
            pts.push([a.x + Math.cos(ang) * rr, a.y + Math.sin(ang) * rr * 1.1]);
          }
          path(c, pts, GOLD, 3.2);
          path(c, pts, CYAN, 1.4);
        }
      });
      electricSparks(k, a.x, a.y, 10, { delay: 60, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) EVASION / FLEE: Attack cuts 3 golden afterimages as Zenitsu bolts into another arena
  terrifiedFlight(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.4 };
    const s = size(a);
    const dirX = a.x >= from.x ? 1 : -1;

    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.03, dur: 620, delay: HIT - 120, shakeAmp: 4 });
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(dirX * 36).toFixed(1)}px, -18px, 0) scale(0.86, 1.12) rotate(${(dirX * 14).toFixed(1)}deg)`, offset: 0.28 },
        { transform: `translate3d(${(dirX * 62).toFixed(1)}px, -8px, 0) scale(1.06, 0.94)`, offset: 0.55 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 520, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 90, () => k.gl.glPulse(a.x, a.y, { dur: 420, radius: 0.2, thickness: 0.025, chroma: 0.015, intensity: 0.9, kind: 1, color: [1.0, 0.88, 0.28] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(HIT - 60, () => celSeq(k, 'boltSmear', a.x + dirX * s * 0.45, a.y, { scale: 0.72, angle: dirX > 0 ? 0.1 : Math.PI - 0.1, dur: 280 }));
    }
    if (hasLayer(e, 'procedural')) {
      // Ghost afterimage outlines left behind at impact spot while bolt escapes
      k.at(HIT - 110, () => {
        for (let i = 0; i < 3; i++) {
          draw(k, 320, i * 35, (c, p) => {
            const ox = a.x + dirX * i * 24, oy = a.y - i * 8;
            c.globalAlpha = (1 - p) * 0.6;
            c.strokeStyle = i === 0 ? CYAN : GOLD;
            c.lineWidth = 2.4;
            c.strokeRect(ox - a.w * 0.42, oy - a.h * 0.42, a.w * 0.84, a.h * 0.84);
          });
        }
        jaggedBolt(k, from, a, 0, 200, { width: 4, kink: 14 });
        jaggedBolt(k, a, { x: a.x + dirX * s * 1.35, y: a.y - s * 0.25 }, 45, 300, { width: 6, kink: 22 });
        electricSparks(k, a.x, a.y, 12, { delay: 30, floorY: a.y + a.h * 0.5 });
      });
    }
  },

  // 4) SPECIAL: Sleeping Thunder (Unconscious trance ignites latent lightning +15 ATK)
  sleepingThunder(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.04, dur: 760, delay: 140, shakeAmp: 5.5 });
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.95) rotate(-4deg)', offset: 0.25 },
        { transform: 'scale(1.09) translateY(-5px)', offset: 0.5 },
        { transform: 'scale(1)' },
      ], { duration: 680, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(160, () => {
        k.gl.glVignette({ dur: 640, strength: 0.68, color: [0.02, 0.04, 0.14] });
        k.gl.glPulse(a.x, a.y, { dur: 520, radius: 0.22, thickness: 0.028, chroma: 0.018, intensity: 1.0, kind: 2, color: [1.0, 0.88, 0.25] });
      });
    }
    if (hasLayer(e, 'cel')) {
      k.at(170, () => {
        celSeq(k, 'impact', a.x, a.y, { scale: 0.78, dur: 190 });
        celSeq(k, 'boltSmear', a.x, a.y, { scale: 0.82, angle: -0.6, delay: 40, dur: 320 });
      });
    }
    if (hasLayer(e, 'procedural')) {
      // Quiet sleep bubble pops -> latent lightning arcs discharge outward
      draw(k, 220, 0, (c, p) => {
        const r = 6 + Math.sin(p * Math.PI) * 10;
        c.strokeStyle = '#cfe8ff'; c.lineWidth = 2;
        c.beginPath(); c.arc(a.x + a.w * 0.26, a.y - a.h * 0.28 - p * 12, r, 0, Math.PI * 2); c.stroke();
      });
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        jaggedBolt(k, a, { x: a.x + Math.cos(ang) * s * 0.9, y: a.y + Math.sin(ang) * s * 0.9 }, 175 + i * 25, 340, { width: 4.5, kink: 16 });
      }
      electricSparks(k, a.x, a.y, 16, { delay: 190, floorY: a.y + a.h * 0.5 });
    }
  },

  // 5) HOME ARENA MOVE: Thunderclap Dash (+8 ATK)
  thunderDash(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(0.92, 1.08) translateX(-18px)' },
        { transform: 'scale(1.1, 0.92) translateX(6px)', offset: 0.4 },
        { transform: 'scale(1)' },
      ], { duration: 420, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(120, () => k.gl.glPulse(a.x, a.y, { dur: 380, radius: 0.2, thickness: 0.025, chroma: 0.014, intensity: 0.9, kind: 1, color: [0.3, 0.86, 1.0] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(120, () => celSeq(k, 'boltSmear', a.x, a.y, { scale: 0.8, angle: -0.25, dur: 280 }));
    }
    if (hasLayer(e, 'procedural')) {
      jaggedBolt(k, { x: a.x - s * 1.1, y: a.y + 18 }, { x: a.x + s * 0.5, y: a.y - 14 }, 110, 290, { width: 6, kink: 18 });
      electricSparks(k, a.x, a.y, 14, { delay: 130, floorY: a.y + a.h * 0.5 });
    }
  },
};
