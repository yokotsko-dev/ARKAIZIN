// Gaara — Living Desert Sand & Monolithic Control Hybrid Choreography
// Combines:
//   A) Frame-Based Cel Sprites (phase4Sprites.js: spiraling gourd sand vortex, closing Sandstone Coffin, autonomous Sand Wave wall)
//   B) Procedural Canvas 2D (intelligent curving sand tendrils, gourd launch trails, settling floor sand grain physics)
//   C) GPU WebGL Post-FX (glfx.js: desert amber pressure implosions, sunlit dust vignette, golden crush flash)
//   D) Cinematic Direction (WAAPI gourd release pulse, inward crushing squeeze on coffin victim, steady Kazekage poise)

import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const HIT = 260;
const INK = '#1c1208';
const SAND = '#deb366';
const SAND_DK = '#855923';
const SAND_HI = '#ffefc7';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(124, Math.max(r.w, 60));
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

// Sinuous living sand stream curving from src to dst
function sandStream(k, from, to, arcOffset, delay, dur = 380, width = 10) {
  const mx = (from.x + to.x) / 2 + arcOffset;
  const my = (from.y + to.y) / 2 - Math.abs(arcOffset) * 0.45;
  draw(k, dur, delay, (c, p) => {
    const head = ease(p * 1.9);
    const tail = clamp((p - 0.35) / 0.65);
    const pts = Array.from({ length: 16 }, (_, i) => {
      const t = tail + (head - tail) * (i / 15);
      const u = 1 - t;
      const wv = Math.sin(t * 10 - p * 8) * 5;
      return [u * u * from.x + 2 * u * t * mx + t * t * to.x + wv, u * u * from.y + 2 * u * t * my + t * t * to.y];
    });
    path(c, pts, INK, width + 3);
    path(c, pts, SAND_DK, width);
    path(c, pts, SAND, width * 0.68);
    path(c, pts, SAND_HI, Math.max(1.5, width * 0.25));
  });
}

function sandDust(k, x, y, count, { delay = 0, floorY } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(0, Math.PI * 2);
      const sp = k.rnd(60, 210);
      k.addParticle({
        x: x + k.rnd(-18, 18),
        y: y + k.rnd(-14, 14),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        g: 360,
        drag: 1.8,
        life: k.rnd(320, 620),
        size: k.rnd(3, 6.5),
        rot: a,
        vr: k.rnd(-6, 6),
        shape: i % 3 === 0 ? 'shard' : 'ember',
        color: i % 4 === 0 ? SAND_DK : i % 2 ? SAND : SAND_HI,
        floorY,
        bounce: 0.25,
        shrink: true,
      });
    }
  });
}

function celSeq(k, key, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 360 } = {}) {
  const sp = getPhase4Sprites('gaara');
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

function directCamera(k, pt, { zoom = 1.036, dur = 860, delay = 0, shakeAmp = 6 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 24;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 16;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.45).toFixed(4)})`, offset: 0.25 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.42 },
    { transform: `translate3d(${(panX - shakeAmp * 0.6).toFixed(1)}px, ${(panY + shakeAmp * 0.4).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.52 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Gaara's exact mechanics in engine/
// =========================================================================
export function planGaara(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const gain = id => num(id, /^\+\d+ HP$/);
  const home = (u, eff) => u.home?.[1] === eff && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const mates = u => units.filter(e => e.side === u.side && e.uid !== u.uid && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) Sand Coffin (Attack / Core strike — binds surviving targets: rooted)
  if ((attack || (kind === 'core' && actor)) && who === 'gaara') {
    const bound = attack && !ko(target.uid) && (has(target.uid, /^Bound!$/) || target.rooted > 0);
    add('sandCoffinCrush', actor, { ...(attack ? { target: target.uid } : { core: true }), bound });
  }

  // 2) Sand Armor Stance (Defend)
  if (kind === 'defend' && who === 'gaara') {
    add('sandArmorStance', actor, {});
  }

  // 3) Sand Armor Absorb (Guard Hit: Living Sand Wall blocks & re-knits armor)
  if (attack && target.characterId === 'gaara' && target.defending && !ko(target.uid)) {
    add('sandArmorAbsorb', target, { attacker: actor.uid });
  }

  // 4) Absolute Defense (Play shields Gaara + weakest ally, OR turn-end Rest grants Shield!)
  if (kind === 'play' && who === 'gaara' && actor.sandUp) {
    const shieldedAlly = mates(actor).filter(m => m.sandUp).map(m => m.uid);
    add('absoluteDefense', actor, { others: shieldedAlly });
  }
  for (const u of units) {
    if (kind === 'end' && u.characterId === 'gaara' && !ko(u.uid)) {
      if (u.side === frame.side && has(u.uid, /^Shield!$/)) {
        add('absoluteDefense', u, {});
      }
      // 5) Gathering Sand (Hidden Leaf turn-start armor +5 HP/+5 MaxHP)
      if (u.side !== frame.side && home(u, 'armor') && gain(u.uid) > 0) {
        add('gatheringSand', u, {});
      }
    }
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const GAARA = {
  // 1) ATTACK: Gourd Release -> Winding Sand Tendrils -> Monolithic Coffin Encasement -> Implosive Crush
  sandCoffinCrush(k, a, t, e) {
    const s = size(t);
    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: 1.042, dur: 940, delay: 90, shakeAmp: 7 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.04) translateY(-3px)', offset: 0.2 },
        { transform: 'scale(1)' },
      ], { duration: 480 });
      if (tCard) {
        k.at(HIT - 30, () => animEl(k, tCard, [
          { transform: 'scale(1)' },
          { transform: 'scale(0.84, 0.92)', offset: 0.28 },
          { transform: 'scale(0.9, 0.95)', offset: 0.55 },
          { transform: 'scale(1)' },
        ], { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 880, strength: 0.68, color: [0.12, 0.08, 0.02] });
      k.at(HIT, () => k.gl.glImpactFlash({ dur: 95, strength: 0.72, color: [1.0, 0.88, 0.62] }));
      k.at(HIT + 20, () => k.gl.glPulse(t.x, t.y, {
        dur: 500,
        radius: 0.26,
        thickness: 0.032,
        chroma: 0.018,
        intensity: 1.05,
        kind: 0,
        color: [0.92, 0.68, 0.24],
      }));
    }

    if (hasLayer(e, 'cel')) {
      celSeq(k, 'swirl', a.x, a.y - a.h * 0.1, { scale: 0.68, dur: 320 });
      k.at(125, () => celSeq(k, 'coffin', t.x, t.y, { scale: (s / 108) * 0.96, dur: 460 }));
      k.at(HIT + 40, () => celSeq(k, 'swirl', t.x, t.y, { scale: 0.88, dur: 360 }));
    }

    if (hasLayer(e, 'procedural')) {
      // Twin living desert sand streams coil around target before imploding
      sandStream(k, a, t, -54, 15, 340, 10);
      sandStream(k, a, t, 54, 35, 340, 10);
      sandDust(k, t.x, t.y, 18, { delay: HIT + 20, floorY: t.y + t.h * 0.52 });
      if (e.bound) {
        // Persistent sandstone binding bands grip the rooted target
        draw(k, 460, HIT + 70, (c, p) => {
          c.globalAlpha = clamp((1 - p) * 2.5);
          for (const dy of [-t.h * 0.24, t.h * 0.16]) {
            path(c, [[t.x - t.w * 0.52, t.y + dy - 4], [t.x, t.y + dy + 6], [t.x + t.w * 0.52, t.y + dy - 4]], SAND_DK, 6);
            path(c, [[t.x - t.w * 0.52, t.y + dy - 4], [t.x, t.y + dy + 6], [t.x + t.w * 0.52, t.y + dy - 4]], SAND_HI, 2.2);
          }
        });
      }
    }
  },

  // 2) DEFENSE STANCE: Sculpting Autonomous Sand Wave Wall
  sandArmorStance(k, a, t, e) {
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.04, 0.96)', offset: 0.3 },
        { transform: 'scale(1)' },
      ], { duration: 480, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 480, radius: 0.17, thickness: 0.025, chroma: 0.012, intensity: 0.8, kind: 0, color: [0.9, 0.68, 0.28] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'wall', a.x, a.y + a.h * 0.08, { scale: 0.72, dur: 640 });
    }
    if (hasLayer(e, 'procedural')) {
      sandStream(k, { x: a.x - a.w * 0.55, y: a.y + a.h * 0.45 }, { x: a.x + a.w * 0.45, y: a.y - a.h * 0.3 }, -26, 20, 480, 7);
      sandDust(k, a.x, a.y + a.h * 0.2, 10, { delay: 50, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) GUARD HIT (SAND ARMOR): Living Sand Wave intercepts the strike and re-knits cleanly
  sandArmorAbsorb(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.35 };
    const hitPt = { x: (from.x + a.x) * 0.25 + a.x * 0.75, y: (from.y + a.y) * 0.25 + a.y * 0.75 };

    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.028, dur: 560, delay: HIT - 90, shakeAmp: 5 });
      const card = k.cardEl?.(e.actor);
      k.at(HIT - 30, () => animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.95, 1.04)', offset: 0.25 },
        { transform: 'scale(1)' },
      ], { duration: 360, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 20, () => k.gl.glPulse(hitPt.x, hitPt.y, { dur: 420, radius: 0.2, thickness: 0.028, chroma: 0.015, intensity: 0.9, kind: 0, color: [0.92, 0.7, 0.28] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(HIT - 110, () => {
        celSeq(k, 'wall', a.x, a.y, { scale: 0.78, dur: 460 });
        celSeq(k, 'swirl', hitPt.x, hitPt.y, { scale: 0.64, delay: 90, dur: 320 });
      });
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 210, HIT - 120, (c, p) => {
        const q = ease(p * 1.6);
        path(c, [[from.x, from.y], [from.x + (hitPt.x - from.x) * q, from.y + (hitPt.y - from.y) * q]], SAND_HI, 4);
      });
      sandDust(k, hitPt.x, hitPt.y, 18, { delay: HIT - 20, floorY: a.y + a.h * 0.5 });
    }
  },

  // 4) SPECIAL (ABSOLUTE DEFENSE): Autonomous sand reaches out from Gaara to crest around self & ally
  absoluteDefense(k, a, t, e, more) {
    const protectedUnits = [a, ...(more.others ?? [])];
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.032, dur: 720, shakeAmp: 4 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 520, radius: 0.22, thickness: 0.026, chroma: 0.014, intensity: 0.88, kind: 0, color: [0.92, 0.72, 0.3] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'swirl', a.x, a.y, { scale: 0.84, dur: 440 });
      protectedUnits.forEach((u, i) => k.at(90 + i * 70, () => {
        celSeq(k, 'wall', u.x, u.y + u.h * 0.08, { scale: 0.72, dur: 520 });
      }));
    }
    if (hasLayer(e, 'procedural')) {
      (more.others ?? []).forEach((ally, i) => sandStream(k, a, ally, -36, 40 + i * 60, 420, 8));
      sandDust(k, a.x, a.y, 12, { delay: 100, floorY: a.y + a.h * 0.5 });
    }
  },

  // 5) HOME TURN-START (GATHERING SAND): Rising Hidden Leaf mineral sand reinforces Gaara (+5 HP/+5 MaxHP)
  gatheringSand(k, a, t, e) {
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 440, radius: 0.18, thickness: 0.024, chroma: 0.012, intensity: 0.8, kind: 0, color: [0.88, 0.68, 0.28] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'swirl', a.x, a.y, { scale: 0.74, dur: 440 });
    }
    if (hasLayer(e, 'procedural')) {
      sandStream(k, { x: a.x - a.w * 0.55, y: a.y + a.h * 0.45 }, { x: a.x, y: a.y - a.h * 0.35 }, -24, 0, 420, 7);
      sandStream(k, { x: a.x + a.w * 0.55, y: a.y + a.h * 0.45 }, { x: a.x, y: a.y - a.h * 0.35 }, 24, 40, 420, 7);
      sandDust(k, a.x, a.y, 10, { delay: 80, floorY: a.y + a.h * 0.5 });
    }
  },
};
