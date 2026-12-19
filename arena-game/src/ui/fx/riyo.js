// Riyo Reaper — The Ripper (giant shears). Cinematic hybrid choreography.
// Identity: the CUT. Every strike opens a rift in the picture (white-hot edges, black void, magenta glow) while the
// serrated shears snap shut with volt scrape sparks; she tumbles, jinks mid-dash, and blocks by crossing the blades into an X.
// Presentation only. Mirrors Riyo's real rules (styles.js ripper/scissors, abilities.js ambush, home.js snipe).

import { getRiyoSprites, drawSheet } from './cleanerSprites.js';
import { pierces } from './enjin.js';
import { TAU, clamp, lerp, ease, easeIn, size, hasLayer, shape, strokePts, animEl, directCamera, streaks, hexShatter } from './cleanerKit.js';

const HIT = 250;
const VOLT = '#ffe94a', VOLT_HI = '#fffbc4', CUT = '#ff2f7a', VOID = '#07030f';
const SHEARS_LEN = 160; // blade length in sprite px

// =========================================================================================
// PLANNER
// =========================================================================================
export function planRiyo(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const home = (u, effect) => u.home?.[1] === effect && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], extra: [], layers: frame.studioLayers ?? 'all', ...data });
  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // The Ripper: pierces wounded targets, +10 below 60 HP.
  if (who === 'riyo' && (attack || (kind === 'core' && actor))) {
    if (attack) add('ripperSnip', actor, { target: target.uid, cutGuard: !!(target.defending || target.sandUp) && pierces(actor, target), heavy: target.hp < 60 });
    else add('ripperSnip', actor, { core: true });
  }
  // Cleaner Acrobatics: defend stance.
  if (who === 'riyo' && kind === 'defend') add('scissorGuard', actor, {});
  // Scissor block: catches the blow, strips the attacker's guard, snips wounded attackers for 10.
  if (attack && target.characterId === 'riyo' && target.defending && !pierces(actor, target) && !ko(target.uid)) {
    add('shearBlock', target, { attacker: actor.uid, stripped: fx(actor.uid).some(f => f.text === 'No Guard!'), countered: fx(actor.uid).some(f => /^-\d+ HP$/.test(f.text)) });
  }
  // Former Hitman Ambush (on play): the weakest enemy in the arena is cut from behind and loses its guard.
  if (who === 'riyo' && kind === 'play') {
    const foe = units.find(u => u.side !== actor.side && u.arena === actor.arena && lost(u.uid) && !ko(u.uid));
    if (foe) add('hitmanAmbush', actor, { target: foe.uid });
  }
  // Sharp Cut (home): moving in The Pit snipes the weakest enemy anywhere for 12.
  if (who === 'riyo' && kind === 'move' && home(actor, 'snipe')) {
    const foe = units.find(u => u.side !== actor.side && lost(u.uid) && !ko(u.uid));
    if (foe) add('sharpCut', actor, { target: foe.uid });
  }
  return out;
}

// =========================================================================================
// HELPERS
// =========================================================================================
function sprite(k, key, dur, delay, fn) {
  const sheet = getRiyoSprites()?.[key];
  if (!sheet) return;
  k.addShape({
    dur, delay,
    draw(c, p) {
      const o = fn(p);
      if (!o || (o.alpha ?? 1) <= 0) return;
      c.globalCompositeOperation = o.blend ?? 'source-over';
      drawSheet(c, sheet, o.frame ?? 0, o.x, o.y, o);
    },
  });
}

// The signature rift: a hairline is drawn, the picture splits open into a black void with white-hot edges, then zips shut.
function rift(k, x0, y0, x1, y1, { delay = 0, dur = 640, width = 11, hold = 0.45 } = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = -dy, ny = dx;
  shape(k, dur, delay, (c, p) => {
    const draw = ease(clamp(p / 0.16));
    const open = clamp((p - 0.1) / 0.18) * (1 - clamp((p - hold) / (1 - hold)));
    const head = draw * L;
    const N = 28, top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * draw, w = width * open * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.0)), 0.7) * (1 + 0.12 * Math.sin(i * 2.3));
      const px = x0 + dx * u * L, py = y0 + dy * u * L;
      top.push([px + nx * w, py + ny * w]); bot.push([px - nx * w, py - ny * w]);
    }
    c.globalCompositeOperation = 'source-over';
    if (open > 0.02) {
      c.globalAlpha = 0.5 * open; strokePts(c, top, CUT, 12); strokePts(c, bot, CUT, 12);
      c.globalAlpha = 1;
      c.beginPath(); top.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); [...bot].reverse().forEach(([x, y]) => c.lineTo(x, y)); c.closePath();
      c.fillStyle = VOID; c.fill();
      c.globalAlpha = 0.5 * open; c.fillStyle = '#5a1c8a';
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + dx * head, y0 + dy * head); c.lineTo(x0 + dx * head + nx * 1, y0 + dy * head + ny * 1); c.closePath(); c.fill();
      c.globalAlpha = 1; strokePts(c, top, VOLT, 3); strokePts(c, bot, VOLT, 3);
      strokePts(c, top, '#fff', 1.2); strokePts(c, bot, '#fff', 1.2);
    }
    c.globalAlpha = clamp(1 - Math.max(0, p - 0.7) / 0.3);
    strokePts(c, [[x0, y0], [x0 + dx * head, y0 + dy * head]], CUT, 5 * (1 - open * 0.6));
    strokePts(c, [[x0, y0], [x0 + dx * head, y0 + dy * head]], '#fff', 2.2 * (1 - open * 0.6));
  });
}

// Electric scrape along a line: re-rolled zigzag every few frames (flicker).
function voltArc(k, x0, y0, x1, y1, { delay = 0, dur = 300, amp = 14 } = {}) {
  shape(k, dur, delay, (c, p) => {
    const seed = Math.floor(p * dur / 38), L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    const rng = i => { const v = Math.sin((i + seed * 13.7) * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const pts = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12, w = (rng(i) - 0.5) * 2 * amp * Math.sin(Math.PI * u); pts.push([lerp(x0, x1, u) + nx * w, lerp(y0, y1, u) + ny * w]); }
    c.globalAlpha = clamp((1 - p) * 1.8);
    strokePts(c, pts, CUT, 6); strokePts(c, pts, VOLT, 3); strokePts(c, pts, '#fff', 1.2);
  });
}

function sparks(k, x, y, n, { ang = null, spread = TAU, delay = 0, speed = [160, 480], size: sz = [2.4, 4.6] } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < n; i++) {
      const a = ang === null ? k.rnd(0, TAU) : ang + k.rnd(-spread / 2, spread / 2), sp = k.rnd(speed[0], speed[1]);
      k.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 420, drag: 1.5, life: k.rnd(240, 520), size: k.rnd(sz[0], sz[1]), rot: a, vr: 0, shape: i % 3 ? 'spark' : 'bolt', color: i % 4 === 0 ? '#fff' : i % 4 === 1 ? CUT : VOLT, shrink: true });
    }
  });
}

// Paper-thin shreds of the picture peeled away along the cut.
function shreds(k, x, y, ang, n, delay = 0) {
  k.at(delay, () => {
    for (let i = 0; i < n; i++) {
      const dir = ang + (i % 2 ? 0 : Math.PI) + k.rnd(-0.35, 0.35), sp = k.rnd(120, 360);
      k.addParticle({ x: x + k.rnd(-14, 14), y: y + k.rnd(-14, 14), vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp - 30, g: 200, drag: 1.3, life: k.rnd(420, 800), size: k.rnd(4, 8), rot: dir, vr: k.rnd(-14, 14), shape: 'shard', color: i % 3 ? '#f7efe0' : '#c9b8ff', shrink: true });
    }
  });
}

// Card slips along the cut (as if the picture is sheared) then snaps back.
function jolt(k, id, ang, mag = 9, delay = 0) {
  const ux = Math.cos(ang), uy = Math.sin(ang);
  k.at(delay, () => animEl(k, k.cardEl?.(id), [
    { transform: 'translate3d(0,0,0) skew(0deg)' },
    { transform: `translate3d(${(ux * mag).toFixed(1)}px, ${(uy * mag).toFixed(1)}px, 0) skew(${(-ux * 7).toFixed(1)}deg, ${(-uy * 4).toFixed(1)}deg)`, offset: 0.18 },
    { transform: `translate3d(${(-ux * mag * 0.5).toFixed(1)}px, ${(-uy * mag * 0.5).toFixed(1)}px, 0) skew(${(ux * 3).toFixed(1)}deg)`, offset: 0.4 },
    { transform: 'translate3d(0,0,0) skew(0deg)' },
  ], { duration: 460, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }));
}

// =========================================================================================
// CHOREOGRAPHY
// =========================================================================================
export const RIYO = {
  // 1) THE RIPPER — backflip into a pinwheel, jinking dash, snap-shut snip that opens a rift (double X-cut on a weakened target).
  ripperSnip(k, a, t, e) {
    const s = size(t), dx = t.x - a.x, dy = t.y - a.y, dist = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
    const ux = Math.cos(ang), uy = Math.sin(ang), side = dx >= 0 ? 1 : -1;
    const sc = Math.max(0.5, Math.min(0.9, (s * 1.5) / SHEARS_LEN));
    const elbow = { x: a.x + ux * dist * 0.42 - uy * side * dist * 0.4, y: a.y + uy * dist * 0.42 + ux * side * dist * 0.4 - 10 };
    const pivotEnd = { x: t.x - ux * s * 0.5, y: t.y - uy * s * 0.5 };
    const start = { x: a.x, y: a.y - a.h * 0.1 };
    const cutAng = ang + Math.PI / 2 + 0.35 * side;
    const cx = Math.cos(cutAng), cy = Math.sin(cutAng), half = s * 0.95;

    if (hasLayer(e, 'direction')) {
      directCamera(k, { x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 }, { zoom: 1.034, dur: 880, shake: 6, roll: 0.55 });
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
        { transform: `translate3d(0,-20px,0) rotate(${(-170 * side)}deg) scale(0.94)`, offset: 0.2 },
        { transform: `translate3d(${(ux * 14).toFixed(1)}px,-10px,0) rotate(${(-345 * side)}deg) scale(1.02)`, offset: 0.4 },
        { transform: `translate3d(${(ux * 20).toFixed(1)}px,${(uy * 10).toFixed(1)}px,0) rotate(${(-360 * side)}deg) scale(1.05)`, offset: 0.55 },
        { transform: `translate3d(0,0,0) rotate(${(-360 * side)}deg) scale(1)` },
      ], { duration: 760, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)' });
      if (!e.core) jolt(k, e.target, cutAng, 11, HIT + 10);
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 280, radius: 0.12, thickness: 0.018, chroma: 0.012, intensity: 0.7, kind: 0, tint: 2 });
      k.at(HIT - 8, () => k.gl.glImpactFlash({ dur: 70, strength: 0.35 }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, { dur: 520, radius: 0.22, thickness: 0.028, chroma: 0.02, intensity: 1.0, kind: 1, tint: 2 }));
      k.gl.glVignette({ dur: 760, strength: 0.38, color: [0.22, 0.02, 0.12] });
    }
    if (hasLayer(e, 'cel')) {
      const S = getRiyoSprites();
      if (S) k.addShape({
        dur: HIT + 460, delay: 0,
        draw(c, p) {
          const ms = p * (HIT + 460);
          const pos = m => {
            if (m < 110) return { x: start.x, y: start.y, ang: 0 };
            if (m < 170) { const u = ease((m - 110) / 60); return { x: lerp(start.x, elbow.x, u), y: lerp(start.y, elbow.y, u), ang: Math.atan2(elbow.y - start.y, elbow.x - start.x) }; }
            const u = easeIn(clamp((m - 170) / 45)); return { x: lerp(elbow.x, pivotEnd.x, u), y: lerp(elbow.y, pivotEnd.y, u), ang: lerp(Math.atan2(elbow.y - start.y, elbow.x - start.x), ang, ease(clamp((m - 170) / 40))) };
          };
          if (ms < 110) {
            c.globalCompositeOperation = 'source-over';
            drawSheet(c, S.spin, ms / 14, start.x, start.y, { scale: (s * 1.5) / 340, alpha: clamp(ms / 40) });
            return;
          }
          if (ms < 205) {
            for (const [lag, al] of [[34, 0.14], [20, 0.26], [9, 0.4], [0, 1]]) {
              const q = pos(Math.max(110, ms - lag));
              drawSheet(c, S.shears, 0, q.x, q.y, { scale: sc, angle: q.ang, ox: 40, alpha: al });
            }
            return;
          }
          const q = pos(205);
          const fr = Math.min(9, Math.floor((ms - 205) / 9));
          const hold = ms > HIT + 240 ? clamp(1 - (ms - HIT - 240) / 160) : 1;
          drawSheet(c, S.shears, fr, pivotEnd.x, pivotEnd.y, { scale: sc * (1 + (fr >= 6 ? 0.04 : 0)), angle: ang, ox: 40, alpha: hold });
          if (e.heavy && ms > HIT + 110) {
            const f2 = Math.min(9, Math.floor((ms - HIT - 110) / 9));
            drawSheet(c, S.shears, f2, t.x + cx * 0 + uy * s * 0.5, t.y - ux * s * 0.5, { scale: sc * 0.95, angle: ang + Math.PI * 0.62, ox: 40, alpha: hold });
          }
        },
      });
      k.at(HIT - 6, () => sprite(k, 'burst', 340, 0, p => ({ x: t.x, y: t.y, frame: Math.min(5, Math.floor(p * 6)), scale: (s / 126) * 1.1, angle: cutAng })));
      if (e.heavy) k.at(HIT + 114, () => sprite(k, 'burst', 340, 0, p => ({ x: t.x, y: t.y, frame: Math.min(5, Math.floor(p * 6)), scale: (s / 126) * 0.95, angle: cutAng + 1.1 })));
    }
    if (hasLayer(e, 'procedural')) {
      streaks(k, a.x, a.y, Math.atan2(elbow.y - a.y, elbow.x - a.x), { n: 4, spread: 30, travel: dist * 0.5, len: 70, delay: 100, dur: 130, color: VOLT_HI });
      streaks(k, elbow.x, elbow.y, Math.atan2(pivotEnd.y - elbow.y, pivotEnd.x - elbow.x), { n: 5, spread: 40, travel: dist * 0.5, len: 70, delay: 165, dur: 130, color: '#ffc4e0' });
      k.at(HIT - 4, () => {
        rift(k, t.x - cx * half, t.y - cy * half, t.x + cx * half, t.y + cy * half, { dur: 700, width: s * 0.1 });
        voltArc(k, t.x - cx * half, t.y - cy * half, t.x + cx * half, t.y + cy * half, { dur: 300 });
        sparks(k, t.x, t.y, 18, { ang: cutAng, spread: 3.2 });
        shreds(k, t.x, t.y, cutAng, 12);
        if (e.cutGuard) hexShatter(k, t, { dur: 560, color: '#ffe2f0', edge: CUT, cut: { x: cx, y: cy } });
      });
      if (e.heavy) k.at(HIT + 110, () => {
        const a2 = cutAng + 1.1, x2 = Math.cos(a2), y2 = Math.sin(a2);
        rift(k, t.x - x2 * half, t.y - y2 * half, t.x + x2 * half, t.y + y2 * half, { dur: 640, width: s * 0.08 });
        voltArc(k, t.x - x2 * half, t.y - y2 * half, t.x + x2 * half, t.y + y2 * half, { dur: 260 });
        sparks(k, t.x, t.y, 12, { ang: a2, spread: 3 });
        jolt(k, e.target, a2, 8, 0);
      });
    }
  },

  // 2) CLEANER ACROBATICS — hop-flip while the shears whirl in and lock into a crossed-blade X guard.
  scissorGuard(k, a, t, e) {
    const s = size(a), sc = (s * 1.35) / SHEARS_LEN;
    if (hasLayer(e, 'direction')) animEl(k, k.cardEl?.(e.actor), [
      { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
      { transform: 'translate3d(0,-22px,0) rotate(-180deg) scale(0.96)', offset: 0.3 },
      { transform: 'translate3d(0,-4px,0) rotate(-360deg) scale(1.05)', offset: 0.55 },
      { transform: 'translate3d(0,0,0) rotate(-360deg) scale(1)' },
    ], { duration: 640, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)' });
    if (hasLayer(e, 'gpu') && k.gl) k.at(190, () => k.gl.glPulse(a.x, a.y, { dur: 520, radius: 0.17, thickness: 0.026, chroma: 0.014, intensity: 0.95, kind: 0, tint: 2 }));
    if (hasLayer(e, 'cel')) {
      const S = getRiyoSprites();
      if (S) k.addShape({
        dur: 1100, delay: 0,
        draw(c, p) {
          const ms = p * 1100;
          c.globalCompositeOperation = 'source-over';
          if (ms < 200) { drawSheet(c, S.spin, ms / 12, a.x, a.y, { scale: (s * 1.7) / 340 * (1.3 - ms / 700), alpha: clamp(ms / 50) * clamp((200 - ms) / 60 + 0.2) }); return; }
          const q = ease(clamp((ms - 200) / 70)), hold = ms > 800 ? clamp(1 - (ms - 800) / 300) : 1;
          const fr = ms < 280 ? 5 + Math.floor((ms - 200) / 40) : ms < 420 ? 7 : 6;
          const slam = ms < 300 ? 1.25 - 0.25 * q : 1;
          for (const sgn of [-1, 1]) drawSheet(c, S.shears, Math.min(9, fr), a.x, a.y, { scale: sc * slam, angle: sgn * 0.75 - Math.PI / 2 + (sgn > 0 ? 0 : 0), ox: -40, alpha: hold });
        },
      });
    }
    if (hasLayer(e, 'procedural')) {
      k.at(200, () => {
        sparks(k, a.x, a.y, 16, { delay: 0 });
        for (let i = 0; i < 2; i++) shape(k, 440, i * 70, (c, p) => {
          c.globalAlpha = clamp((1 - p) * 1.7); c.strokeStyle = i ? '#fff' : CUT; c.lineWidth = 4 * (1 - p) + 0.8;
          c.beginPath(); c.arc(a.x, a.y, s * (0.3 + 0.7 * ease(p)), 0, TAU); c.stroke();
        });
      });
      shape(k, 1000, 260, (c, p) => {
        const R = s * 0.7, al = Math.sin(Math.PI * clamp(p)) * 0.5;
        c.globalAlpha = al; c.strokeStyle = CUT; c.lineWidth = 3;
        c.beginPath(); for (let i = 0; i < 6; i++) { const ang = (i / 6) * TAU + Math.PI / 6; i ? c.lineTo(a.x + Math.cos(ang) * R, a.y + Math.sin(ang) * R * 0.92) : c.moveTo(a.x + Math.cos(ang) * R, a.y + Math.sin(ang) * R * 0.92); }
        c.closePath(); c.stroke();
      });
    }
  },

  // 3) SHEAR BLOCK — the blades X-cross to catch the blow, clang, strip the attacker's guard, and snip back if they're hurt.
  shearBlock(k, a, t, e, more) {
    const b = more.attacker ?? { x: a.x, y: a.y - 90, w: 80, h: 100 };
    const s = size(a), sb = size(b), ang = Math.atan2(b.y - a.y, b.x - a.x), ux = Math.cos(ang), uy = Math.sin(ang);
    const sc = (s * 1.3) / SHEARS_LEN, contact = { x: a.x + ux * s * 0.6, y: a.y + uy * s * 0.6 };
    if (hasLayer(e, 'direction')) {
      k.at(HIT - 10, () => {
        animEl(k, k.cardEl?.(e.actor), [
          { transform: 'translate3d(0,0,0) scale(1)' },
          { transform: `translate3d(${(-ux * 6).toFixed(1)}px,${(-uy * 6).toFixed(1)}px,0) scale(0.97)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0) scale(1)' },
        ], { duration: 340, easing: 'ease-out' });
        animEl(k, k.cardEl?.(e.attacker), [
          { transform: 'translate3d(0,0,0) rotate(0deg)' },
          { transform: `translate3d(${(ux * 14).toFixed(1)}px,${(uy * 14).toFixed(1)}px,0) rotate(${(ux * 8).toFixed(1)}deg)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0) rotate(0deg)' },
        ], { duration: 460, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      });
    }
    if (hasLayer(e, 'gpu') && k.gl) k.at(HIT, () => {
      k.gl.glImpactFlash({ dur: 70, strength: 0.4 });
      k.gl.glPulse(contact.x, contact.y, { dur: 500, radius: 0.2, thickness: 0.028, chroma: 0.018, intensity: 1.0, kind: 0, tint: 2 });
    });
    if (hasLayer(e, 'cel')) {
      const S = getRiyoSprites();
      if (S) k.addShape({
        dur: 700, delay: HIT - 110,
        draw(c, p) {
          const ms = p * 700, hold = ms > 520 ? clamp(1 - (ms - 520) / 180) : clamp(ms / 40);
          const fr = ms < 110 ? Math.min(6, Math.floor(ms / 18)) : 7;
          c.globalCompositeOperation = 'source-over';
          for (const sgn of [-1, 1]) drawSheet(c, S.shears, fr, contact.x - ux * s * 0.1, contact.y - uy * s * 0.1, { scale: sc, angle: ang + Math.PI / 2 + sgn * 0.75, ox: -40, alpha: hold });
        },
      });
      k.at(HIT, () => sprite(k, 'burst', 320, 0, p => ({ x: contact.x, y: contact.y, frame: Math.min(5, Math.floor(p * 6)), scale: (s / 126) * 0.95 })));
    }
    if (hasLayer(e, 'procedural')) {
      k.at(HIT, () => {
        sparks(k, contact.x, contact.y, 22, { ang: ang + Math.PI / 2, spread: 0.9, speed: [200, 520] });
        sparks(k, contact.x, contact.y, 22, { ang: ang - Math.PI / 2, spread: 0.9, speed: [200, 520] });
        shape(k, 380, 0, (c, p) => {
          c.globalAlpha = clamp((1 - p) * 1.8); c.strokeStyle = '#fff'; c.lineWidth = 3 * (1 - p) + 0.8;
          c.beginPath(); c.ellipse(contact.x, contact.y, s * (0.1 + 0.3 * ease(p)), s * (0.28 + 0.55 * ease(p)), ang, 0, TAU); c.stroke();
        });
      });
      if (e.stripped) hexShatter(k, b, { delay: HIT + 40, dur: 560, color: '#ffe2f0', edge: CUT });
      if (e.countered) {
        const ca = Math.atan2(a.y - b.y, a.x - b.x) + Math.PI / 2 + 0.5, cxx = Math.cos(ca), cyy = Math.sin(ca), hf = sb * 0.9;
        k.at(HIT + 170, () => {
          rift(k, b.x - cxx * hf, b.y - cyy * hf, b.x + cxx * hf, b.y + cyy * hf, { dur: 620, width: sb * 0.08 });
          voltArc(k, b.x - cxx * hf, b.y - cyy * hf, b.x + cxx * hf, b.y + cyy * hf, { dur: 240 });
          sparks(k, b.x, b.y, 14, { ang: ca, spread: 3 });
          shreds(k, b.x, b.y, ca, 8);
          jolt(k, e.attacker, ca, 9, 0);
          if (hasLayer(e, 'gpu') && k.gl) k.gl.glPulse(b.x, b.y, { dur: 420, radius: 0.16, thickness: 0.024, chroma: 0.014, intensity: 0.85, kind: 1, tint: 2 });
        });
      }
    }
  },

  // 4) FORMER HITMAN AMBUSH — a shadow streaks across the board; the target is cut from behind with a crossed double rift.
  hitmanAmbush(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x), ux = Math.cos(ang), uy = Math.sin(ang);
    const dist = Math.hypot(t.x - a.x, t.y - a.y) || 1, sc = Math.max(0.5, Math.min(0.9, (s * 1.5) / SHEARS_LEN));
    const behind = { x: t.x + ux * s * 0.5, y: t.y + uy * s * 0.5 };
    const SNIP = 380;
    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: `translate3d(${(-ux * 40).toFixed(1)}px, ${(-uy * 40).toFixed(1)}px, 0) scale(0.9)`, opacity: 0 },
        { transform: 'translate3d(0,-6px,0) scale(1.06)', opacity: 1, offset: 0.45 },
        { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
      ], { duration: 560, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      jolt(k, e.target, ang + Math.PI / 2, 11, SNIP + 10);
      directCamera(k, { x: t.x, y: t.y }, { zoom: 1.03, dur: 900, delay: 180, shake: 5, roll: 0.5 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 1000, strength: 0.55, color: [0.12, 0.0, 0.18] });
      k.at(SNIP - 8, () => k.gl.glImpactFlash({ dur: 70, strength: 0.35 }));
      k.at(SNIP, () => k.gl.glPulse(t.x, t.y, { dur: 540, radius: 0.22, thickness: 0.028, chroma: 0.02, intensity: 1.0, kind: 1, tint: 2 }));
    }
    if (hasLayer(e, 'procedural')) {
      // shadow streak: dark core with volt edges, from Riyo to behind the target
      shape(k, 320, 120, (c, p) => {
        const head = ease(clamp(p / 0.6)), tail = ease(clamp((p - 0.3) / 0.7));
        const x0 = lerp(a.x, behind.x, tail), y0 = lerp(a.y, behind.y, tail), x1 = lerp(a.x, behind.x, head), y1 = lerp(a.y, behind.y, head);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = clamp((1 - p) * 2);
        strokePts(c, [[x0, y0], [x1, y1]], VOLT, 16); strokePts(c, [[x0, y0], [x1, y1]], VOID, 11); strokePts(c, [[x0, y0], [x1, y1]], '#fff', 1.6);
      });
      k.at(SNIP, () => {
        for (const [da, w] of [[0.72, 0.1], [-0.72, 0.08]]) {
          const ca = ang + Math.PI / 2 + da, cxx = Math.cos(ca), cyy = Math.sin(ca), hf = s * 0.95;
          rift(k, t.x - cxx * hf, t.y - cyy * hf, t.x + cxx * hf, t.y + cyy * hf, { dur: 700, width: s * w });
          voltArc(k, t.x - cxx * hf, t.y - cyy * hf, t.x + cxx * hf, t.y + cyy * hf, { dur: 280 });
        }
        sparks(k, t.x, t.y, 24, {});
        shreds(k, t.x, t.y, ang + Math.PI / 2, 14);
        hexShatter(k, t, { dur: 560, color: '#ffe2f0', edge: CUT });
      });
    }
    if (hasLayer(e, 'cel')) {
      const S = getRiyoSprites();
      if (S) k.addShape({
        dur: SNIP + 420, delay: 0,
        draw(c, p) {
          const ms = p * (SNIP + 420);
          if (ms < 120) return;
          c.globalCompositeOperation = 'source-over';
          const u = easeIn(clamp((ms - 120) / 200));
          const ang2 = ang + Math.PI;
          const px = ms < 320 ? lerp(a.x, behind.x, u) : behind.x, py = ms < 320 ? lerp(a.y, behind.y, u) : behind.y;
          const fr = ms < 320 ? 0 : Math.min(9, Math.floor((ms - 320) / 9));
          const hold = ms > SNIP + 260 ? clamp(1 - (ms - SNIP - 260) / 160) : 1;
          drawSheet(c, S.shears, fr, px, py, { scale: sc, angle: ang2, ox: 40, alpha: hold });
        },
      });
      k.at(SNIP - 6, () => sprite(k, 'burst', 340, 0, p => ({ x: t.x, y: t.y, frame: Math.min(5, Math.floor(p * 6)), scale: (s / 126) * 1.15, angle: ang })));
    }
  },

  // 5) SHARP CUT — a rift unzips across the whole board toward the weakest enemy and giant shears snap shut on it.
  sharpCut(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x), ux = Math.cos(ang), uy = Math.sin(ang);
    const dist = Math.hypot(t.x - a.x, t.y - a.y) || 1, sc = Math.max(0.7, (s * 2.1) / SHEARS_LEN), SNAP = 330;
    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(ux * 14).toFixed(1)}px,${(uy * 14).toFixed(1)}px,0) scale(1.06)`, offset: 0.25 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 520, easing: 'ease-out' });
      jolt(k, e.target, ang + Math.PI / 2, 12, SNAP + 10);
      directCamera(k, { x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 }, { zoom: 1.03, dur: 940, shake: 5, roll: 0.5 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 300, radius: 0.12, thickness: 0.018, chroma: 0.012, intensity: 0.7, kind: 0, tint: 2 });
      k.at(SNAP, () => { k.gl.glImpactFlash({ dur: 80, strength: 0.4 }); k.gl.glPulse(t.x, t.y, { dur: 580, radius: 0.26, thickness: 0.03, chroma: 0.022, intensity: 1.0, kind: 1, tint: 2 }); });
      k.gl.glVignette({ dur: 900, strength: 0.4, color: [0.2, 0.02, 0.12] });
    }
    if (hasLayer(e, 'procedural')) {
      rift(k, a.x, a.y, t.x + ux * s * 0.3, t.y + uy * s * 0.3, { dur: 900, width: 15, hold: 0.55 });
      voltArc(k, a.x, a.y, t.x, t.y, { delay: 60, dur: 360, amp: 18 });
      k.at(SNAP, () => {
        sparks(k, t.x, t.y, 26, {});
        shreds(k, t.x, t.y, ang + Math.PI / 2, 14);
        for (let i = 0; i < 2; i++) shape(k, 460, i * 70, (c, p) => {
          c.globalAlpha = clamp((1 - p) * 1.7); c.strokeStyle = i ? '#fff' : CUT; c.lineWidth = 4 * (1 - p) + 0.8;
          c.beginPath(); c.arc(t.x, t.y, s * (0.3 + 0.9 * ease(p)), 0, TAU); c.stroke();
        });
      });
    }
    if (hasLayer(e, 'cel')) {
      const S = getRiyoSprites();
      if (S) k.addShape({
        dur: SNAP + 480, delay: 0,
        draw(c, p) {
          const ms = p * (SNAP + 480);
          if (ms < 140) return;
          c.globalCompositeOperation = 'source-over';
          const fr = ms < SNAP - 60 ? 0 : Math.min(9, Math.floor((ms - (SNAP - 60)) / 9));
          const grow = ease(clamp((ms - 140) / 120)), hold = ms > SNAP + 300 ? clamp(1 - (ms - SNAP - 300) / 180) : 1;
          drawSheet(c, S.shears, fr, t.x - ux * s * 0.7, t.y - uy * s * 0.7, { scale: sc * (0.55 + 0.45 * grow), angle: ang, ox: 40, alpha: clamp((ms - 140) / 60) * hold });
        },
      });
      k.at(SNAP - 6, () => sprite(k, 'burst', 340, 0, p => ({ x: t.x, y: t.y, frame: Math.min(5, Math.floor(p * 6)), scale: (s / 126) * 1.2, angle: ang })));
    }
  },
};
