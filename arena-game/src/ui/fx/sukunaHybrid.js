// Ryomen Sukuna — King of Curses Hybrid Choreography
// Combines:
//   A) Frame-Based Cel Sprites (phase4Sprites.js: Dismantle ink/crimson cleave arcs, Malevolent Shrine torii, Cleave spiderweb)
//   B) Procedural Canvas 2D (invisible surgical cleave grids, slicing confetti deflections, cursed ash/blood embers)
//   C) GPU WebGL Post-FX (glfx.js: abyssal blood vignette, crimson contrast flash, spatial distortion rings)
//   D) Cinematic Direction (WAAPI composed finger-snap lean, shear-slice enemy recoil, Shrine camera pressure)

import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const HIT = 230;
const INK = '#090407';
const CRIMSON = '#e61938';
const BLOOD = '#6e0615';
const EDGE = '#fff5f7';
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

// Surgical Dismantle slash line: telegraphed chalk fissure -> snaps open into pitch-black & crimson void cut
function razorLine(k, o, ang, len, delay = 0, dur = 310, width = 5) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const a = { x: o.x - dx * len * 0.5, y: o.y - dy * len * 0.5 };
  const b = { x: o.x + dx * len * 0.5, y: o.y + dy * len * 0.5 };
  draw(k, dur, delay, (c, p) => {
    const ext = clamp(p * 4.5);
    const tip = { x: a.x + (b.x - a.x) * ext, y: a.y + (b.y - a.y) * ext };
    c.globalAlpha = clamp((1 - p) * 3);
    path(c, [[a.x, a.y], [tip.x, tip.y]], INK, width + 3.5);
    path(c, [[a.x, a.y], [tip.x, tip.y]], CRIMSON, width);
    path(c, [[a.x, a.y], [tip.x, tip.y]], EDGE, Math.max(1.2, width * 0.35));
  });
}

function cursedEmbers(k, x, y, count, { delay = 0, floorY } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(0, Math.PI * 2);
      const sp = k.rnd(70, 220);
      k.addParticle({
        x: x + k.rnd(-16, 16),
        y: y + k.rnd(-16, 16),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 35,
        g: 260,
        drag: 2.0,
        life: k.rnd(280, 520),
        size: k.rnd(3, 7),
        rot: a,
        vr: k.rnd(-8, 8),
        shape: i % 3 === 0 ? 'shard' : 'ember',
        color: i % 4 === 0 ? INK : i % 2 ? CRIMSON : '#ff6b7f',
        floorY,
        bounce: 0.35,
        shrink: true,
      });
    }
  });
}

function celSeq(k, key, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 320 } = {}) {
  const sp = getPhase4Sprites('sukuna');
  const sheet = sp?.[key];
  if (!sheet) return;
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      const idx = Math.min(sheet.frames - 1, Math.floor(p * sheet.frames));
      drawSpriteFrame(c, sheet, idx, x, y, { scale, angle, flipX });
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

function directCamera(k, pt, { zoom = 1.038, dur = 820, delay = 0, shakeAmp = 6 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 24;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 16;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.5).toFixed(4)})`, offset: 0.2 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.6).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.34 },
    { transform: `translate3d(${(panX - shakeAmp * 0.7).toFixed(1)}px, ${(panY + shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.44 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Sukuna's exact mechanics in engine/
// =========================================================================
export function planSukuna(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const loss = id => num(id, /^-\d+ HP$/);
  const gain = id => num(id, /^\+\d+ HP$/);
  const lost = id => ko(id) || loss(id) > 0;
  const home = (u, eff) => u.home?.[1] === eff && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const foes = u => units.filter(e => e.side !== u.side && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) Cleave (Attack / Core strike — Cleave intensifies on healthy targets)
  if ((attack || (kind === 'core' && actor)) && who === 'sukuna') {
    const heavy = attack ? target.hp >= 60 : true;
    add('cleaveSlash', actor, { ...(attack ? { target: target.uid } : { core: true }), heavy });
  }

  // 2) Dismantle Stance (Defend)
  if (kind === 'defend' && who === 'sukuna') {
    add('dismantleGuard', actor, {});
  }

  // 3) Passive Guard Hit: Dismantle cuts incoming strike apart
  if (attack && target.characterId === 'sukuna' && target.defending && !ko(target.uid)) {
    add('dismantleDeflect', target, { attacker: actor.uid });
  }

  // 4) Feast of the King of Curses (home kill heal +15 HP in Shibuya)
  if (attack && who === 'sukuna' && ko(target.uid) && home(actor, 'heal') && gain(actor.uid) > 0) {
    add('cursedFeast', actor, { target: target.uid });
  }

  // 5) Malevolent Shrine (Turn-start domain slices every enemy in arena for 3)
  for (const u of units) {
    if (kind === 'end' && u.side !== frame.side && !ko(u.uid) && u.perk === 'shrine') {
      const sliced = foes(u).filter(e => lost(e.uid)).map(e => e.uid);
      if (sliced.length) add('malevolentShrine', u, { others: sliced });
    }
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const SUKUNA = {
  // 1) ATTACK: Sovereign Gesture -> Spatial Spiderweb Lattice -> Invisible Severance Flash
  cleaveSlash(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: e.heavy ? 1.046 : 1.032, dur: 840, shakeAmp: e.heavy ? 8 : 5.5 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.06) translateY(-4px)', offset: 0.2 },
        { transform: 'scale(1.02) rotate(-2deg)', offset: 0.45 },
        { transform: 'scale(1)' },
      ], { duration: 540, easing: 'ease-out' });
      if (tCard) {
        k.at(HIT - 15, () => animEl(k, tCard, [
          { transform: 'translate3d(0,0,0) skewX(0deg)' },
          { transform: 'translate3d(9px, 3px, 0) skewX(-9deg) scale(0.92)', offset: 0.22 },
          { transform: 'translate3d(-6px, -2px, 0) skewX(5deg)', offset: 0.5 },
          { transform: 'translate3d(0,0,0) skewX(0deg)' },
        ], { duration: 400, easing: 'ease-out' }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 840, strength: e.heavy ? 0.86 : 0.7, color: [0.09, 0.0, 0.02] });
      k.at(HIT - 15, () => k.gl.glImpactFlash({ dur: 105, strength: 0.92, color: [0.95, 0.14, 0.25] }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, {
        dur: 500,
        radius: e.heavy ? 0.28 : 0.22,
        thickness: 0.032,
        chroma: 0.02,
        intensity: 1.15,
        kind: 1,
        color: [0.92, 0.08, 0.22],
      }));
    }

    if (hasLayer(e, 'cel')) {
      k.at(70, () => celSeq(k, 'spiderweb', t.x, t.y, { scale: (s / 110) * 0.95, dur: 220 }));
      k.at(HIT - 30, () => {
        celSeq(k, 'cleave', t.x, t.y, { scale: (s / 106) * (e.heavy ? 1.12 : 0.96), angle: ang - 0.35, dur: 310 });
        celSeq(k, 'cleave', t.x, t.y, { scale: (s / 112), angle: ang + 1.45, flipX: true, delay: 55, dur: 300 });
      });
    }

    if (hasLayer(e, 'procedural')) {
      // Dark cursed aura spikes on Sukuna's gesture
      draw(k, 240, 0, (c, p) => {
        for (let i = 0; i < 6; i++) {
          const rA = (i / 6) * Math.PI * 2 + p * 0.5;
          const r1 = s * 0.25, r2 = s * (0.55 + Math.sin(p * Math.PI) * 0.25);
          path(c, [[a.x + Math.cos(rA) * r1, a.y + Math.sin(rA) * r1], [a.x + Math.cos(rA) * r2, a.y + Math.sin(rA) * r2]], CRIMSON, 2.4);
        }
      });
      // Telegraph fissure grid across target -> surgical multi-angle cuts
      const cuts = e.heavy ? [-0.62, 0.42, 1.52, -0.12, 0.98] : [-0.62, 0.42, 1.52];
      cuts.forEach((ca, i) => razorLine(k, t, ca, s * 1.48, HIT - 45 + i * 32, 320, e.heavy ? 5.5 : 4.5));
      cursedEmbers(k, t.x, t.y, e.heavy ? 20 : 14, { delay: HIT, floorY: t.y + t.h * 0.5 });
    }
  },

  // 2) DEFENSE STANCE: Orbiting Invisible Dismantle Perimeter Planes
  dismantleGuard(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.05)', offset: 0.3 },
        { transform: 'scale(1)' },
      ], { duration: 420, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 480, radius: 0.16, thickness: 0.025, chroma: 0.014, intensity: 0.85, kind: 0, color: [0.9, 0.08, 0.2] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'cleave', a.x, a.y, { scale: 0.72, angle: -0.45, dur: 420 });
    }
    if (hasLayer(e, 'procedural')) {
      razorLine(k, { x: a.x - s * 0.3, y: a.y }, 1.25, s * 1.1, 0, 560, 3.8);
      razorLine(k, { x: a.x + s * 0.3, y: a.y }, -1.25, s * 1.1, 50, 560, 3.8);
      razorLine(k, { x: a.x, y: a.y - s * 0.38 }, 0.04, s * 1.15, 95, 520, 3.8);
      cursedEmbers(k, a.x, a.y, 10, { delay: 60, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) GUARD HIT (DISMANTLE): Slices incoming attack apart mid-air in front of Sukuna
  dismantleDeflect(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.35 };
    const mid = { x: (from.x + a.x) * 0.35 + a.x * 0.65, y: (from.y + a.y) * 0.35 + a.y * 0.65 };
    const s = size(a);

    if (hasLayer(e, 'direction')) {
      directCamera(k, mid, { zoom: 1.028, dur: 520, delay: HIT - 90, shakeAmp: 4.5 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 55, () => k.gl.glPulse(mid.x, mid.y, { dur: 380, radius: 0.2, thickness: 0.028, chroma: 0.016, intensity: 0.92, kind: 1, color: [0.92, 0.08, 0.2] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(HIT - 95, () => {
        celSeq(k, 'cleave', mid.x, mid.y, { scale: 0.78, angle: -0.7, dur: 270 });
        celSeq(k, 'cleave', mid.x, mid.y, { scale: 0.72, angle: 0.8, flipX: true, delay: 40, dur: 270 });
      });
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 190, HIT - 125, (c, p) => {
        const q = ease(p * 1.5);
        path(c, [[from.x, from.y], [from.x + (mid.x - from.x) * q, from.y + (mid.y - from.y) * q]], EDGE, 3.5);
      });
      razorLine(k, mid, -0.75, s * 1.3, HIT - 85, 290, 5);
      razorLine(k, mid, 0.78, s * 1.3, HIT - 50, 290, 5);
      razorLine(k, mid, 0.05, s * 1.1, HIT - 15, 290, 4);
      cursedEmbers(k, mid.x, mid.y, 16, { delay: HIT - 55, floorY: a.y + a.h * 0.5 });
    }
  },

  // 4) SPECIAL / TURN DOMAIN: Malevolent Shrine (Torii gate manifests + slashes every foe in arena)
  malevolentShrine(k, a, t, e, more) {
    const victims = more.others.length ? more.others : [a];
    const center = victims.reduce((acc, v) => ({ x: acc.x + v.x / victims.length, y: acc.y + v.y / victims.length }), { x: 0, y: 0 });
    const focal = { x: (a.x + center.x) / 2, y: (a.y + center.y) / 2 - 20 };

    if (hasLayer(e, 'direction')) {
      directCamera(k, focal, { zoom: 1.045, dur: 960, delay: 60, shakeAmp: 6.5 });
      victims.forEach((v, i) => {
        const vc = k.cardEl?.(v.uid ?? e.others?.[i]);
        k.at(210 + i * 50, () => animEl(k, vc, [
          { transform: 'translate3d(0,0,0)' },
          { transform: 'translate3d(5px, 2px, 0) skewX(-6deg)', offset: 0.25 },
          { transform: 'translate3d(-5px, 0, 0) skewX(5deg)', offset: 0.5 },
          { transform: 'translate3d(0,0,0)' },
        ], { duration: 360, easing: 'ease-out' }));
      });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 980, strength: 0.88, color: [0.11, 0.0, 0.025] });
      k.at(180, () => k.gl.glImpactFlash({ dur: 95, strength: 0.78, color: [0.95, 0.12, 0.22] }));
      victims.forEach((v, i) => k.at(220 + i * 65, () => {
        k.gl.glPulse(v.x, v.y, { dur: 400, radius: 0.2, thickness: 0.028, chroma: 0.016, intensity: 0.95, kind: 1, color: [0.92, 0.06, 0.18] });
      }));
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'shrine', a.x, a.y - a.h * 0.2, { scale: 1.15, delay: 0, dur: 880 });
      victims.forEach((v, i) => k.at(200 + i * 60, () => {
        celSeq(k, 'cleave', v.x, v.y, { scale: size(v) / 110, angle: -0.5 + i * 0.7, dur: 290 });
      }));
    }
    if (hasLayer(e, 'procedural')) {
      victims.forEach((v, i) => {
        const s = size(v);
        razorLine(k, v, -0.75, s * 1.4, 210 + i * 60, 290, 4.5);
        razorLine(k, v, 0.75, s * 1.4, 260 + i * 60, 290, 4.5);
        razorLine(k, v, 0.05, s * 1.25, 310 + i * 60, 260, 3.5);
        cursedEmbers(k, v.x, v.y, 10, { delay: 230 + i * 60, floorY: v.y + v.h * 0.5 });
      });
    }
  },

  // 5) HOME KILL: Feast of the King of Curses (+15 HP)
  cursedFeast(k, a, t, e) {
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(400, () => k.gl.glPulse(a.x, a.y, { dur: 420, radius: 0.2, thickness: 0.025, chroma: 0.014, intensity: 0.85, kind: 0, color: [0.9, 0.08, 0.2] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(420, () => celSeq(k, 'spiderweb', a.x, a.y, { scale: 0.75, dur: 280 }));
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 440, 390, (c, p) => {
        const q = ease(p * 1.6);
        for (const off of [-14, 0, 14]) {
          const mx = (t.x + a.x) / 2 + off * 2, my = (t.y + a.y) / 2 - 22;
          const pts = Array.from({ length: 12 }, (_, i) => {
            const u = (i / 11) * q, v = 1 - u;
            return [v * v * t.x + 2 * v * u * mx + u * u * a.x, v * v * t.y + 2 * v * u * my + u * u * a.y];
          });
          path(c, pts, BLOOD, 6);
          path(c, pts, CRIMSON, 3);
        }
      });
      cursedEmbers(k, a.x, a.y, 10, { delay: 440, floorY: a.y + a.h * 0.5 });
    }
  },
};
