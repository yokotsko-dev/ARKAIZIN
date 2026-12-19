// Cha Hae-In — "Sword Dancer". Cinematic hybrid choreography.
//
// Visual identity: hairline light, geometry, speed. Where Igris is dark ink and weight, Cha is precision:
// her perception draws the PREDICTED path first (dashed glass-blue lines, closing lock-on brackets), she blinks
// along it in afterimages, the cuts land almost at once as a fencer's diagram, and the finishing thrust passes
// clean through. Defence is read, not braced: the blow is foreseen, side-stepped, deflected and answered.
// Layers: cel (baked sheets) · procedural (Canvas 2D) · gpu (WebGL thin rings) · direction (WAAPI cards / camera).
//
// Presentation only: reads describe() frames; never touches rules, damage, targeting or turn logic.

import { getChaSprites, CH } from './chaSprites.js';
import { TAU, clamp, ease, easeIn, easeInOut, lerp, sizeOf as size, hasLayer, angleOf, drawFrame, animEl, directCamera } from './heroKit.js';

const HIT = 240;
const { IVORY, GOLD, AMBER, GLASS, GLASS_DK, NAVY } = CH;
const P = (x, y) => ({ x, y });
const foot = r => ({ x: r.x, y: r.y + r.h * 0.38 });

// ===========================================================================
// PLANNER
// ===========================================================================
export function planCha(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const foesHere = u => units.filter(e => e.side !== u.side && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });
  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // Quake of Light: shatters the target's guard and splashes 8 to another enemy here.
  if ((attack || (kind === 'core' && actor)) && who === 'cha') {
    add('quakeOfLight', actor, {
      ...(attack ? { target: target.uid } : { core: true }),
      ko: attack && ko(target.uid), guard: attack && (target.defending || has(target.uid, /^No Guard!$/)),
      others: attack ? foesHere(actor).filter(u => u.uid !== target.uid && lost(u.uid)).map(u => u.uid) : [],
    });
    // Quicksilver Step (home): after striking in Jeju she is already gone to another arena.
    const gone = fx(actor.uid).find(f => f.kind === 'move' && f.text !== 'Enters');
    if (attack && gone) {
      const dest = (frame.state.arenas ?? []).findIndex(ar => gone.text === `to ${ar.name}`);
      add('quicksilver', actor, { target: target.uid, dest });
    }
  }
  // Sword Dancer stance.
  if (kind === 'defend' && who === 'cha') add('swordDancer', actor, {});
  // Sword Dancer when struck: foresee, sidestep, deflect (10 less), attacker thrown off balance.
  if (attack && target.characterId === 'cha' && target.defending && !ko(target.uid)) {
    add('chaParry', target, { attacker: actor.uid, hurt: lost(target.uid), off: has(actor.uid, /^No Guard!$/) });
  }
  // Mana Sensitivity: on play or move she exposes the strongest enemy in her arena.
  if ((kind === 'play' || kind === 'move') && who === 'cha') {
    const foes = foesHere(actor).sort((a, b) => b.atk - a.atk);
    if (foes.length) add('manaSense', actor, { target: foes[0].uid, others: foes.slice(1).map(u => u.uid) });
  }
  return out;
}

// ===========================================================================
// HELPERS
// ===========================================================================
const shape = (k, dur, delay, fn) => k.addShape({ dur, delay, draw(c, p) { c.save(); c.lineCap = c.lineJoin = 'round'; fn(c, p); c.restore(); } });
function cel(k, key, x, y, { delay = 0, dur = 240, scale = 1, sy, angle = 0, flipY = false, frameFn, alpha = 1, fadeFrom = 0.8, blend } = {}) {
  const sheet = getChaSprites()?.[key];
  if (!sheet) return;
  shape(k, dur, delay, (c, p) => {
    if (blend) c.globalCompositeOperation = blend;
    c.globalAlpha = alpha * (p > fadeFrom ? 1 - (p - fadeFrom) / (1 - fadeFrom) : 1);
    drawFrame(c, sheet, frameFn ? frameFn(p) : Math.min(sheet.frames - 1, Math.floor(p * sheet.frames)), x, y, { scale, sy, angle, flipY });
  });
}
// needle sprite spanning from A to B (sprite is 340 wide; its drawn line covers ~10..320)
function needle(k, A, B, { delay = 0, dur = 220, over = 1.0 } = {}) {
  const ang = angleOf(A, B), len = Math.hypot(B.x - A.x, B.y - A.y) * over;
  cel(k, 'needle', A.x, A.y, { delay, dur, scale: Math.max(0.2, len / 310), angle: ang, fadeFrom: 0.7 });
}
// pull a needle through a point at an angle, centred, with a given length
function cut(k, at, ang, len, { delay = 0, dur = 220 } = {}) {
  const u = P(Math.cos(ang), Math.sin(ang));
  needle(k, P(at.x - u.x * len / 2, at.y - u.y * len / 2), P(at.x + u.x * len / 2, at.y + u.y * len / 2), { delay, dur });
}
const glint = (k, x, y, sc, delay = 0) => cel(k, 'glint', x, y, { delay, dur: 260, scale: sc, fadeFrom: 0.9 });
function hair(k, A, B, { delay = 0, dur = 300, col = GLASS, w = 1.3, dash = [6, 5], grow = 0.4, fade = 0.5 } = {}) {
  shape(k, dur, delay, (c, p) => {
    const g = ease(p / grow);
    c.globalAlpha = p > fade ? 1 - (p - fade) / (1 - fade) : 1;
    c.setLineDash(dash); c.lineDashOffset = -p * 60; c.strokeStyle = NAVY; c.lineWidth = w + 2; c.globalAlpha *= 0.5;
    c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(lerp(A.x, B.x, g), lerp(A.y, B.y, g)); c.stroke();
    c.globalAlpha = p > fade ? 1 - (p - fade) / (1 - fade) : 1; c.strokeStyle = col; c.lineWidth = w; c.stroke();
  });
}
function ring(k, x, y, R, { delay = 0, dur = 480, col = GOLD, flat = 0.4, w = 1.6 } = {}) {
  shape(k, dur, delay, (c, p) => {
    const r = R * ease(p), a = (1 - p) ** 1.2;
    c.globalAlpha = a * 0.5; c.strokeStyle = NAVY; c.lineWidth = w + 2; c.beginPath(); c.ellipse(x, y, r, r * flat, 0, 0, TAU); c.stroke();
    c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, r, r * flat, 0, 0, TAU); c.stroke();
    c.strokeStyle = IVORY; c.lineWidth = 0.7; c.beginPath(); c.ellipse(x, y, r * 0.97, r * 0.97 * flat, 0, 0, TAU); c.stroke();
  });
}
function motes(k, x, y, n, { delay = 0, spd = [200, 520], ang = 0, spread = TAU } = {}) {
  k.at(delay, () => { for (let i = 0; i < n; i++) { const a = ang + k.rnd(-spread / 2, spread / 2), sp = k.rnd(spd[0], spd[1]); k.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, drag: 5.5, life: k.rnd(150, 300), size: k.rnd(5, 11), rot: a, vr: 0, shape: 'spark', color: i % 3 ? IVORY : GOLD, shrink: true }); } });
}
const ghostCard = (c, r, { col = GOLD, lean = 0, alpha = 1 } = {}) => {
  const w = r.w * 0.5, h = r.h * 0.5;
  c.globalAlpha = alpha; c.beginPath(); c.moveTo(r.x - w + lean, r.y - h); c.lineTo(r.x + w + lean, r.y - h); c.lineTo(r.x + w - lean, r.y + h); c.lineTo(r.x - w - lean, r.y + h); c.closePath();
  c.fillStyle = 'rgba(255,253,242,0.07)'; c.fill(); c.strokeStyle = NAVY; c.lineWidth = 3.2; c.globalAlpha = alpha * 0.45; c.stroke(); c.globalAlpha = alpha; c.strokeStyle = col; c.lineWidth = 1.5; c.stroke();
};
function hexShards(k, x, y, n, { delay = 0, dur = 640, R = 40 } = {}) {
  const parts = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + k.rnd(-0.3, 0.3), sp: k.rnd(90, 210), r: k.rnd(6, 11), rot: k.rnd(0, TAU), vr: k.rnd(-6, 6) }));
  shape(k, dur, delay, (c, p) => {
    for (const q of parts) {
      const d = q.sp * p * 1.2 + R * 0.3, px = x + Math.cos(q.a) * d, py = y + Math.sin(q.a) * d * 0.8 + 90 * p * p;
      c.save(); c.translate(px, py); c.rotate(q.rot + q.vr * p); c.globalAlpha = (1 - p) ** 1.2;
      c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; i ? c.lineTo(Math.cos(a) * q.r, Math.sin(a) * q.r) : c.moveTo(Math.cos(a) * q.r, Math.sin(a) * q.r); } c.closePath();
      c.fillStyle = 'rgba(191,234,255,0.18)'; c.fill(); c.strokeStyle = GLASS; c.lineWidth = 1.2; c.stroke(); c.restore();
    }
  });
}
const pulse = (k, x, y, o) => k.gl?.glPulse(x, y, { chroma: 0.006, kind: 0, ...o });
const wash = (k, o) => k.gl?.glVignette({ color: [0.7, 0.66, 0.46], ...o });

// ===========================================================================
// SEQUENCES
// ===========================================================================
export const CHA = {
  // ATTACK — Quake of Light. Foresee, blink, the diagram of cuts, the thrust that passes through, the quake.
  quakeOfLight(k, a, t, e, more) {
    const s = size(t), ang = angleOf(a, t), u = P(Math.cos(ang), Math.sin(ang)), n = P(-u.y, u.x), dist = Math.hypot(t.x - a.x, t.y - a.y) || 1;
    const base = ang + Math.PI / 2, offs = [-0.55, 0.62, -0.18, 0.95, -0.92, 0.22], S = getChaSprites();
    const blink = P(t.x - u.x * s * 0.85, t.y - u.y * s * 0.85);

    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: 1.02, dur: 720, delay: HIT - 20, shake: 2.2, tilt: 0.2 });
      const ac = k.cardEl?.(e.actor), tc = !e.core ? k.cardEl?.(e.target) : null, bx = (blink.x - a.x), by = (blink.y - a.y);
      animEl(k, ac, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-u.x * 6).toFixed(1)}px,${(-u.y * 6 + 3).toFixed(1)}px,0) scale(0.96,1.03)`, offset: 0.13 },
        { transform: `translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0) scale(1.04,0.97)`, offset: 0.2 },
        { transform: `translate3d(${(bx * 1.05).toFixed(1)}px,${(by * 1.05).toFixed(1)}px,0) scale(1.03)`, offset: 0.42 },
        { transform: `translate3d(${(bx * 0.6).toFixed(1)}px,${(by * 0.6).toFixed(1)}px,0) scale(1)`, offset: 0.58 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 820, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      if (tc) k.at(HIT, () => animEl(k, tc, [{ transform: 'translate3d(0,0,0)' }, ...[5, -4, 3.5, -2.5, 1.5, 0].map((j, i) => ({ transform: `translate3d(${(n.x * j).toFixed(1)}px,${(n.y * j).toFixed(1)}px,0) scale(${(0.97 + i * 0.006).toFixed(3)})`, offset: (i + 1) / 7 }))], { duration: 520, easing: 'linear' }));
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      wash(k, { dur: 760, strength: 0.2, delay: HIT - 40 });
      pulse(k, a.x, a.y, { dur: 260, radius: 0.1, thickness: 0.01, intensity: 0.8, color: [0.75, 0.9, 1], edge: [1, 1, 1] });
      k.at(HIT, () => pulse(k, t.x, t.y, { dur: 520, radius: 0.2, thickness: 0.011, intensity: 1, color: [1, 0.85, 0.42], edge: [1, 1, 0.95], chroma: 0.01 }));
      k.at(HIT + 230, () => pulse(k, t.x, foot(t).y, { dur: 640, radius: 0.34, thickness: 0.008, intensity: 0.85, color: [1, 0.9, 0.55], edge: [0.8, 0.95, 1] }));
    }

    if (hasLayer(e, 'procedural')) {
      // foresight: three candidate lines, then the chosen one stays
      [-0.22, 0, 0.22].forEach((o, i) => hair(k, a, P(t.x + n.x * s * o * 2, t.y + n.y * s * o * 2), { dur: 260, grow: 0.35, fade: 0.55, col: i === 1 ? GOLD : GLASS }));
      // afterimages of the blink
      shape(k, 360, 90, (c, p) => { for (let i = 0; i < 4; i++) { const q = clamp(p * 3.2 - i * 0.14); if (q <= 0 || q >= 1) continue; ghostCard(c, { x: lerp(a.x, blink.x, ease(q)), y: lerp(a.y, blink.y, ease(q)), w: a.w, h: a.h }, { lean: 7, alpha: (1 - p) * (0.75 - i * 0.14) }); } });
      motes(k, blink.x, blink.y, 6, { delay: 190, ang: ang + Math.PI, spread: 1.2 });
      // horizontal quake line through the whole row, plus floor rings
      k.at(HIT + 230, () => {
        shape(k, 420, 0, (c, p) => { const L = s * 4.2 * ease(p * 1.6), y = foot(t).y; c.globalAlpha = (1 - p) ** 1.5; c.strokeStyle = NAVY; c.lineWidth = 3.6; c.beginPath(); c.moveTo(t.x - L, y); c.lineTo(t.x + L, y); c.stroke(); c.strokeStyle = IVORY; c.lineWidth = 1.4; c.stroke(); });
        ring(k, t.x, foot(t).y, s * 1.9, { dur: 560 }); ring(k, t.x, foot(t).y, s * 1.1, { dur: 460, delay: 70, col: GLASS });
      });
      if (e.guard) hexShards(k, t.x, t.y, 9, { delay: HIT + 40, R: s * 0.5 });
      if (e.ko) motes(k, t.x, t.y, 16, { delay: HIT + 240, spd: [140, 460] });
      more.others.forEach((r, i) => { // the light refracts into the next enemy in three diverging rays
        const d = HIT + 270 + i * 80;
        [[GOLD, -0.05], [IVORY, 0], [GLASS, 0.05]].forEach(([col, off], j) => hair(k, t, P(r.x + n.x * off * 120, r.y + n.y * off * 120), { delay: d + j * 14, dur: 300, grow: 0.28, fade: 0.55, col, dash: [], w: 1.5 }));
        k.at(d + 60, () => { cut(k, r, angleOf(t, r) + Math.PI / 2 - 0.5, size(r) * 2.2); cut(k, r, angleOf(t, r) + Math.PI / 2 + 0.55, size(r) * 2.2, { delay: 40 }); glint(k, r.x, r.y, size(r) / 120, 20); ring(k, r.x, foot(r).y, size(r) * 1.2, { dur: 420 }); });
        motes(k, r.x, r.y, 8, { delay: d + 70, spd: [160, 380] });
      });
    }

    if (hasLayer(e, 'cel') && S) {
      cel(k, 'lock', t.x, t.y, { dur: 420, delay: 10, scale: s * 1.55 / 200, frameFn: p => Math.min(5, p * 420 / 55), fadeFrom: 0.62 });
      needle(k, a, P(t.x - u.x * s * 0.3, t.y - u.y * s * 0.3), { delay: 90, dur: 200 });
      offs.forEach((o, i) => { // six cuts land 34ms apart around one point
        const d = HIT + i * 34, jit = (i % 2 ? 1 : -1) * s * 0.1;
        cut(k, P(t.x + n.x * jit, t.y + n.y * jit), base + o, s * 2.5, { delay: d, dur: 230 });
        if (i % 2 === 0) glint(k, t.x + Math.cos(base + o) * s * 1.1, t.y + Math.sin(base + o) * s * 1.1, 0.4, d + 20);
      });
      cel(k, 'lattice', t.x, t.y, { delay: HIT + 190, dur: 400, scale: s * 2.7 / 300, frameFn: p => Math.min(6, p * 6.99) });
      // the finishing thrust passes straight through and out the other side
      const rs = clamp(dist * 0.95 / 390, 0.4, 0.62), len = 388 * rs;
      shape(k, 360, HIT + 230, (c, p) => {
        const tip = lerp(-s * 0.9, s * 1.35, ease(p / 0.3)), pv = P(t.x + u.x * (tip - len), t.y + u.y * (tip - len));
        c.globalAlpha = p > 0.55 ? 1 - (p - 0.55) / 0.45 : 1;
        drawFrame(c, S.rapier, 0, pv.x, pv.y, { scale: rs, angle: ang });
      });
      glint(k, t.x + u.x * s * 1.35, t.y + u.y * s * 1.35, 0.9, HIT + 275);
    }
  },

  // DEFENCE — Sword Dancer stance. Three blades orbit; the perception rings read the field.
  swordDancer(k, a, t, e) {
    const s = size(a), S = getChaSprites(), g = foot(a);
    if (hasLayer(e, 'direction')) animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate3d(0,0,0) rotate(0deg)' }, { transform: 'translate3d(-5px,1px,0) rotate(-1.4deg)', offset: 0.2 }, { transform: 'translate3d(5px,-1px,0) rotate(1.2deg)', offset: 0.5 }, { transform: 'translate3d(-2px,0,0) rotate(-0.5deg)', offset: 0.78 }, { transform: 'translate3d(0,0,0) rotate(0deg)' }], { duration: 900, easing: 'ease-in-out' });
    if (hasLayer(e, 'gpu') && k.gl) { wash(k, { dur: 800, strength: 0.14 }); pulse(k, a.x, a.y, { dur: 560, radius: 0.16, thickness: 0.008, intensity: 0.8, color: [0.62, 0.86, 1], edge: [1, 1, 1] }); }
    if (hasLayer(e, 'procedural')) {
      [0, 130, 260].forEach((d, i) => ring(k, g.x, g.y, s * (2.9 - i * 0.5), { delay: d, dur: 640, col: i === 1 ? GOLD : GLASS, w: 1.3 }));
      shape(k, 700, 60, (c, p) => { // perception sweep: one hairline turning through the floor plane
        const th = p * TAU * 1.1 - Math.PI / 2, R = s * 2.3;
        c.globalAlpha = (1 - p) * 0.9;
        for (let i = 0; i < 9; i++) { const q = th - i * 0.07; c.globalAlpha = (1 - p) * (0.9 - i * 0.1); c.strokeStyle = i ? GLASS : IVORY; c.lineWidth = i ? 1 : 1.5; c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x + Math.cos(q) * R, g.y + Math.sin(q) * R * 0.4); c.stroke(); }
      });
      shape(k, 520, 120, (c, p) => { for (const d of [-1, 1]) ghostCard(c, { x: a.x + d * s * 0.2 * Math.sin(p * Math.PI), y: a.y, w: a.w, h: a.h }, { lean: d * 6, alpha: 0.5 * Math.sin(p * Math.PI) }); });
    }
    if (hasLayer(e, 'cel') && S) {
      cel(k, 'lock', a.x, a.y, { dur: 780, scale: s * 1.7 / 200, frameFn: p => Math.min(5, p * 780 / 70), fadeFrom: 0.6 });
      shape(k, 900, 40, (c, p) => { // three blades orbit her on an ellipse and settle into a fan
        const settle = ease((p - 0.72) / 0.28);
        for (let b = 0; b < 3; b++) {
          const ph = b / 3 * TAU, th = ph + easeInOut(p / 0.78) * TAU * 1.5, fan = (b - 1) * 0.5 - Math.PI / 2;
          const ox = Math.cos(th) * s * 0.9, oy = Math.sin(th) * s * 0.34 - s * 0.05;
          const x = lerp(a.x + ox, a.x + Math.cos(fan) * s * 0.62, settle), y = lerp(a.y + oy, a.y + Math.sin(fan) * s * 0.62 - s * 0.1, settle);
          const rot = lerp(th + Math.PI / 2, fan, settle);
          for (let tr = 5; tr >= 1; tr--) { const tt = th - tr * 0.1; c.globalAlpha = 0.07 * (6 - tr) * (1 - p * 0.5) * (1 - settle); drawFrame(c, S.rapier, 0, a.x + Math.cos(tt) * s * 0.9, a.y + Math.sin(tt) * s * 0.34 - s * 0.05, { scale: 0.26, angle: tt + Math.PI / 2 }); }
          c.globalAlpha = p > 0.9 ? 1 - (p - 0.9) / 0.1 : Math.min(1, p * 9);
          drawFrame(c, S.rapier, 0, x, y, { scale: 0.26, angle: rot });
        }
      });
      glint(k, a.x, a.y - s * 0.7, 0.5, 700);
    }
  },

  // DEFENCE — struck while on guard: foreseen, side-stepped, deflected, answered.
  chaParry(k, a, t, e, more) {
    const s = size(a), S = getChaSprites(), at = more.attacker ?? P(a.x, a.y - s * 2), ang = angleOf(a, at), u = P(Math.cos(ang), Math.sin(ang)), n = P(-u.y, u.x);
    const hitP = P(a.x + u.x * s * 0.5, a.y + u.y * s * 0.5), side = (e.actor % 2 ? 1 : -1), out = ang + side * 0.95;
    if (hasLayer(e, 'direction')) {
      const ac = k.cardEl?.(e.actor), atc = k.cardEl?.(e.attacker);
      k.at(HIT - 90, () => animEl(k, ac, [{ transform: 'translate3d(0,0,0) rotate(0deg)' }, { transform: `translate3d(${(n.x * side * 15).toFixed(1)}px,${(n.y * side * 15).toFixed(1)}px,0) rotate(${side * 3}deg)`, offset: 0.35 }, { transform: `translate3d(${(n.x * side * 9).toFixed(1)}px,${(n.y * side * 9).toFixed(1)}px,0) rotate(${side}deg)`, offset: 0.7 }, { transform: 'translate3d(0,0,0) rotate(0deg)' }], { duration: 560, easing: 'cubic-bezier(0.2,0.9,0.3,1)' }));
      k.at(HIT + 80, () => animEl(k, atc, [{ transform: 'translate3d(0,0,0) rotate(0deg)' }, { transform: `translate3d(${(-n.x * side * 12).toFixed(1)}px,${(-n.y * side * 12).toFixed(1)}px,0) rotate(${-side * 7}deg) scale(0.95,1.05)`, offset: 0.22 }, { transform: `translate3d(${(-n.x * side * 5).toFixed(1)}px,0,0) rotate(${-side * 3}deg)`, offset: 0.6 }, { transform: 'translate3d(0,0,0) rotate(0deg)' }], { duration: 620, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) k.at(HIT, () => pulse(k, hitP.x, hitP.y, { dur: 420, radius: 0.14, thickness: 0.009, intensity: 1, color: [1, 0.9, 0.55], edge: [1, 1, 1] }));
    if (hasLayer(e, 'procedural')) {
      hair(k, at, a, { delay: HIT - 200, dur: 230, grow: 0.4, fade: 0.8, col: GLASS }); // the predicted line
      shape(k, 360, HIT - 90, (c, p) => { for (let i = 0; i < 3; i++) ghostCard(c, { x: a.x, y: a.y, w: a.w, h: a.h }, { lean: side * 6, alpha: (1 - p) * (0.5 - i * 0.14), col: GLASS }); });
      k.at(HIT, () => { // the blow becomes solid, meets the blade, and is bent away
        const bend = P(hitP.x + Math.cos(out) * s * 1.5, hitP.y + Math.sin(out) * s * 1.5);
        shape(k, 300, 0, (c, p) => {
          c.globalAlpha = 1 - p; c.strokeStyle = NAVY; c.lineWidth = 4; c.beginPath(); c.moveTo(at.x, at.y); c.lineTo(hitP.x, hitP.y); c.lineTo(lerp(hitP.x, bend.x, ease(p * 2.4)), lerp(hitP.y, bend.y, ease(p * 2.4))); c.stroke();
          c.strokeStyle = IVORY; c.lineWidth = 1.8; c.stroke();
        });
        ring(k, hitP.x, hitP.y, s * 0.9, { dur: 300, flat: 1, w: 1.4 });
      });
      motes(k, hitP.x, hitP.y, 14, { delay: HIT, ang: out, spread: 1.6, spd: [220, 560] });
      if (e.off) shape(k, 640, HIT + 100, (c, p) => { // attacker staggers: three tick-arcs wobble over its head
        const y = at.y - at.h * 0.62; c.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1; c.strokeStyle = AMBER; c.lineWidth = 2; c.shadowColor = GOLD; c.shadowBlur = 6;
        for (let i = 0; i < 3; i++) { const r = 9 + i * 7; c.beginPath(); c.arc(at.x, y, r, -2.6 + Math.sin(p * 14) * 0.2, -0.55 + Math.sin(p * 14) * 0.2); c.stroke(); }
      });
      if (e.hurt) ring(k, a.x, a.y, s * 0.8, { delay: HIT + 20, dur: 380, flat: 1, col: AMBER });
    }
    if (hasLayer(e, 'cel') && S) {
      cel(k, 'lock', at.x, at.y, { delay: HIT - 230, dur: 260, scale: size(at) * 1.5 / 200, frameFn: p => Math.min(5, p * 260 / 45), fadeFrom: 0.5 });
      shape(k, 260, HIT - 40, (c, p) => { const q = ease(p / 0.45); c.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1; drawFrame(c, S.rapier, 0, hitP.x - Math.cos(out) * s * 0.2, hitP.y - Math.sin(out) * s * 0.2, { scale: 0.32, angle: lerp(ang + side * 1.5, out + Math.PI * 0 + side * 0.2, q) }); });
      glint(k, hitP.x, hitP.y, 0.8, HIT - 10);
      cut(k, at, ang + Math.PI / 2 + 0.5 * side, size(at) * 2.4, { delay: HIT + 100 }); glint(k, at.x, at.y, 0.45, HIT + 120);
    }
  },

  // PERK — Mana Sensitivity. A radar bloom, brackets snapping onto each enemy, three pins fixing the strongest.
  manaSense(k, a, t, e, more) {
    const s = size(a), S = getChaSprites(), g = foot(a);
    if (hasLayer(e, 'gpu') && k.gl) { wash(k, { dur: 900, strength: 0.14 }); pulse(k, a.x, a.y, { dur: 700, radius: 0.3, thickness: 0.008, intensity: 0.8, color: [0.62, 0.86, 1], edge: [1, 1, 1] }); }
    if (hasLayer(e, 'procedural')) {
      [0, 140, 280].forEach((d, i) => ring(k, g.x, g.y, s * (4 - i * 0.7), { delay: d, dur: 720, col: i === 1 ? GOLD : GLASS, w: 1.3 }));
      shape(k, 640, 0, (c, p) => { const th = p * TAU - Math.PI / 2, R = s * 3.6; for (let i = 0; i < 12; i++) { const q = th - i * 0.06; c.globalAlpha = (1 - p) * (0.85 - i * 0.07); c.strokeStyle = i ? GLASS : IVORY; c.lineWidth = i ? 1 : 1.6; c.beginPath(); c.moveTo(g.x, g.y); c.lineTo(g.x + Math.cos(q) * R, g.y + Math.sin(q) * R * 0.4); c.stroke(); } });
      hair(k, a, t, { delay: 360, dur: 700, grow: 0.28, fade: 0.7, col: GOLD, dash: [3, 6], w: 1.4 });
      shape(k, 700, 480, (c, p) => { const q = ease(p / 0.5); c.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1; const x = lerp(a.x, t.x, q), y = lerp(a.y, t.y, q); c.fillStyle = IVORY; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 4, y); c.lineTo(x, y + 6); c.lineTo(x - 4, y); c.closePath(); c.fill(); });
      motes(k, t.x, t.y, 10, { delay: 620, spd: [90, 260] });
    }
    if (hasLayer(e, 'cel') && S) {
      more.others.forEach((r, i) => cel(k, 'lock', r.x, r.y, { delay: 220 + i * 90, dur: 360, scale: size(r) * 1.5 / 200, frameFn: p => Math.min(5, p * 360 / 50), fadeFrom: 0.55 }));
      cel(k, 'lock', t.x, t.y, { delay: 300, dur: 1000, scale: size(t) * 1.65 / 200, frameFn: p => Math.min(5, p * 1000 / 55), fadeFrom: 0.78 });
      [-1, 0, 1].forEach((d, i) => { // three pins fix the strongest in place
        const from = angleOf(t, a) + Math.PI + d * 0.9 + Math.PI / 2 * 0, ts = size(t);
        needle(k, P(t.x + Math.cos(from) * ts * 1.5, t.y + Math.sin(from) * ts * 1.5), P(t.x + Math.cos(from) * ts * 0.62, t.y + Math.sin(from) * ts * 0.62), { delay: 560 + i * 70, dur: 260 });
        glint(k, t.x + Math.cos(from) * ts * 0.62, t.y + Math.sin(from) * ts * 0.62, 0.35, 600 + i * 70);
      });
    }
  },

  // HOME — Quicksilver Step. She is already somewhere else.
  quicksilver(k, a, t, e) {
    const s = size(a), root = k.root, ar = root?.querySelectorAll?.('.arena')?.[e.dest]?.getBoundingClientRect?.();
    const to = ar && ar.width ? P(ar.left + ar.width / 2, ar.top + ar.height / 2) : P(a.x, a.y - s * 3), D = HIT + 330;
    if (hasLayer(e, 'direction')) { const dx = (to.x - a.x) * 0.5, dy = (to.y - a.y) * 0.5; k.at(D, () => animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: `translate3d(${dx.toFixed(0)}px,${dy.toFixed(0)}px,0) scale(0.9,1.1)`, opacity: 0.15, offset: 0.7 }, { transform: `translate3d(${dx.toFixed(0)}px,${dy.toFixed(0)}px,0)`, opacity: 0.15 }], { duration: 300, easing: 'cubic-bezier(0.7,0,0.9,0.4)' })); }
    if (hasLayer(e, 'gpu') && k.gl) k.at(D, () => pulse(k, a.x, a.y, { dur: 360, radius: 0.12, thickness: 0.009, intensity: 0.9, color: [0.82, 0.93, 1], edge: [1, 1, 1] }));
    if (hasLayer(e, 'procedural')) {
      ring(k, a.x, a.y, s * 1.1, { delay: D, dur: 360, flat: 1, col: GLASS });
      shape(k, 380, D, (c, p) => { for (let i = 0; i < 5; i++) { const q = clamp(p * 1.7 - i * 0.12); if (q <= 0 || q >= 1) continue; ghostCard(c, { x: lerp(a.x, to.x, ease(q)), y: lerp(a.y, to.y, ease(q)), w: a.w, h: a.h }, { col: GLASS, lean: 8, alpha: (1 - p) * (0.7 - i * 0.12) }); } });
      motes(k, a.x, a.y, 10, { delay: D + 20, ang: angleOf(a, to) + Math.PI, spread: 1.4, spd: [200, 480] });
    }
    if (hasLayer(e, 'cel')) { needle(k, a, to, { delay: D, dur: 260 }); glint(k, to.x, to.y, 0.9, D + 150); }
  },
};
