// Zanka Nijik: Assistaff (attack), staff guard stance, Staff Parry (guarded hit).
// Identity: a technician. A spinning staff disc, a vault, a feint then a low sweep, forked prongs that pin.
// Everything mirrors real rules: assistaff (+8 vs debuffed, binds), staffparry (-9 vs R/SR, attacker loses guard, counter 6).
// Original effect design only (no character artwork).

import { directCamera, animEl } from './denjiHybrid.js';

const TAU = Math.PI * 2;
const AQUA = '#37d6c9', AQUA_HI = '#d9fffb', STEEL = '#c9d3e0', AMBER = '#ffb347', INK = '#07131a';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const easeIn = (p, n = 2) => clamp(p) ** n;
const P = (x, y) => ({ x, y });
const add = (a, dx, dy) => P(a.x + dx, a.y + dy);
const mix = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const size = r => Math.min(130, Math.max(r.w, 56));
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${clamp(a).toFixed(3)})`; };
const line = (c, pts, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); };
const ring = (c, x, y, r, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.stroke(); };

export function planZanka(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const kind = frame?.kind, attack = kind === 'attack' && actor && target;
  const debuffed = u => !!(u.nailed || u.burn || u.poison || u.rooted || u.dazed || u.noDefend);
  if ((attack || (kind === 'core' && actor)) && actor.characterId === 'zanka') {
    out.push({ id: 'assistaff', actor: actor.uid, others: [], ...(attack ? { target: target.uid, marked: debuffed(target), bound: has(target.uid, /^Bound!$/), ko: ko(target.uid) } : { core: true }) });
  }
  if (kind === 'defend' && actor?.characterId === 'zanka') out.push({ id: 'staffStance', actor: actor.uid, others: [] });
  if (attack && target.characterId === 'zanka' && target.defending) out.push({ id: 'staffParry', actor: target.uid, attacker: actor.uid, others: [], countered: lost(actor.uid), noGuard: has(actor.uid, /^No Guard!$/), broke: ko(target.uid) });
  return out;
}

// Staff with banded shaft and optional forked head (the Assistaff).
function staff(c, x, y, ang, len, w, fork, a = 1) {
  c.save(); c.translate(x, y); c.rotate(ang); c.lineCap = 'round'; c.globalAlpha = a;
  c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(AQUA, 0.45); c.lineWidth = w * 2.6; c.beginPath(); c.moveTo(-len / 2, 0); c.lineTo(len / 2, 0); c.stroke();
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = INK; c.lineWidth = w + 3; c.beginPath(); c.moveTo(-len / 2, 0); c.lineTo(len / 2, 0); c.stroke();
  c.strokeStyle = STEEL; c.lineWidth = w; c.stroke();
  c.fillStyle = AQUA; for (const f of [-0.38, 0, 0.38]) c.fillRect(len * f - 2, -w * 0.95, 4, w * 1.9);
  if (fork) { c.strokeStyle = AQUA_HI; c.lineWidth = w * 0.7; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(len / 2, 0); c.lineTo(len / 2 + w * 2.4, d * w * 1.9); c.lineTo(len / 2 + w * 6, d * w * 1.9); c.stroke(); } }
  c.restore();
}
// The spinning staff as a disc: ghosts of past angles.
function disc(c, x, y, len, ms, a, w = 5) { for (let g = 0; g < 6; g++) staff(c, x, y, ms * 0.05 - g * 0.32, len, w, false, a * (1 - g * 0.15)); c.globalCompositeOperation = 'lighter'; ring(c, x, y, len / 2, rgba(AQUA, 0.5 * a), 1.4); }

export const ZANKA = {
  // Act 1 staff pinwheel, act 2 feint arc, act 3 low sweep carrying the forked head to the target, act 4 prongs pin.
  assistaff(k, a, t, e) {
    const s = size(a), st = e.core ? 70 : size(t), L = s * 1.55, gl = k.gl, HIT = 230;
    const d = Math.hypot(t.x - a.x, t.y - a.y) || 1, u = P((t.x - a.x) / d, (t.y - a.y) / d), n = P(-u.y, u.x);
    const ctrl = add(mix(a, t, 0.5), n.x * s * 1.1, n.y * s * 1.1 - s * 0.55);
    const bez = f => P((1 - f) ** 2 * a.x + 2 * (1 - f) * f * ctrl.x + f * f * t.x, (1 - f) ** 2 * a.y + 2 * (1 - f) * f * ctrl.y + f * f * t.y);
    const tan = f => { const q = bez(Math.min(1, f + 0.02)), r = bez(f); return Math.atan2(q.y - r.y, q.x - r.x); };
    k.addShape({ dur: 900, draw(c, p) {
      const ms = p * 900; c.lineCap = 'round';
      if (ms < 140) disc(c, a.x, a.y, L, ms, ease(ms / 40) * (1 - easeIn((ms - 100) / 40)));
      if (ms > 90 && ms < 200) { c.globalCompositeOperation = 'lighter'; const f = clamp((ms - 90) / 110); c.globalAlpha = (1 - f) * 0.8; c.strokeStyle = AQUA_HI; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i <= 14; i++) { const q = add(bez(i / 14 * 0.9), -n.x * s * 0.5, -n.y * s * 0.5 - s * 0.3); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } c.stroke(); } // the feint
      const sw = clamp((ms - 140) / (HIT - 140));
      if (sw > 0 && ms < 520) {
        const f = ms < HIT ? easeIn(sw, 1.6) : 1, hold = ms < HIT ? 1 : 1 - easeIn((ms - 380) / 140);
        for (let g = 4; g >= 0; g--) { const ff = Math.max(0, f - g * 0.07), q = bez(ff), an = tan(ff); staff(c, q.x - Math.cos(an) * L / 2, q.y - Math.sin(an) * L / 2, an, L, 5, g === 0, hold * (1 - g * 0.2)); }
      }
      if (ms >= HIT) { // prongs clamp
        const q = ms - HIT, f = ease(q / 90); c.globalCompositeOperation = 'lighter';
        for (const sd of [-1, 1]) { c.globalAlpha = 1 - clamp((q - 200) / 200); line(c, [add(t, n.x * sd * st * 0.9 * (1 - f * 0.55), n.y * sd * st * 0.9 * (1 - f * 0.55)), add(t, n.x * sd * st * 0.2, n.y * sd * st * 0.2)], AQUA_HI, 4); }
        c.globalAlpha = 1 - clamp(q / 260); ring(c, t.x, t.y, st * 0.8 * ease(q / 200), AQUA, 2.4);
        if (e.marked && q < 220) { c.globalAlpha = 1 - q / 220; for (let i = 0; i < 8; i++) { const th = i * TAU / 8 + 0.4; line(c, [add(t, Math.cos(th) * st * 0.3, Math.sin(th) * st * 0.3), add(t, Math.cos(th) * st * (0.3 + 0.7 * ease(q / 160)), Math.sin(th) * st * (0.3 + 0.7 * ease(q / 160)))], AMBER, 2.6); } } // +8 vs debuffed
        if (e.bound && q < 640) { // the pin: counter-rotating bands and ground pins
          const g = clamp(q / 90) * (1 - easeIn((q - 480) / 160));
          c.globalAlpha = g; for (let i = 0; i < 2; i++) { c.setLineDash?.([st * 0.5, st * 0.2]); c.lineDashOffset = (i ? -1 : 1) * q * 0.12; ring(c, t.x, t.y, st * (0.62 + i * 0.1), i ? AQUA : AQUA_HI, 2.6); }
          c.setLineDash?.([]); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = t.x + x * t.w * 0.42, cy = t.y + y * t.h * 0.42; line(c, [P(cx, cy), P(cx, cy + 16 * ease(q / 120))], AQUA_HI, 2.2); }
        }
      }
    } });
    k.at(HIT, () => {
      for (let i = 0; i < 14; i++) { const sd = i % 2 ? 1 : -1, sp = k.rnd(160, 420); k.addParticle({ x: t.x, y: t.y, vx: n.x * sd * sp * k.rnd(0.3, 1) + u.x * sp * 0.4, vy: n.y * sd * sp * k.rnd(0.3, 1) + u.y * sp * 0.4, g: 0, drag: 4, life: k.rnd(200, 360), size: k.rnd(4, 9), rot: Math.atan2(n.y * sd, n.x * sd), vr: 0, shape: 'spark', color: i % 3 ? AQUA_HI : e.marked ? AMBER : AQUA, shrink: true }); }
      gl?.glPulse(t.x, t.y, { dur: 420, radius: 0.12, thickness: 0.022, chroma: 0.01, intensity: 0.75, kind: 0 });
    });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${-u.x * 8}px,-16px) rotate(${-u.x * 6}deg)`, offset: 0.3 }, { transform: `translate(${u.x * 10}px,${u.y * 6}px) rotate(${u.x * 5}deg)`, offset: 0.62 }, { transform: 'translate(0,0) rotate(0)' }], { duration: 420, easing: 'ease-out' });
    if (!e.core) animEl(k, k.cardEl?.(e.target), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * 9}px,${u.y * 9}px)`, offset: 0.25 }, { transform: 'translate(0,0)' }], { duration: 340, delay: HIT, easing: 'ease-out' });
    directCamera(k, t, { zoom: 1.02, dur: 520, delay: HIT - 40, shakeAmp: 3 });
    gl?.glVignette({ dur: 700, delay: HIT - 40, strength: 0.4, color: [0.02, 0.12, 0.13] });
  },

  // Guard stance: the staff becomes a spinning disc, a planted fork anchors the ground.
  staffStance(k, a, t, e) {
    const s = size(a), L = s * 1.7, DUR = 1000, gl = k.gl;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, f = ease(ms / 160) * clamp((DUR - ms) / 260);
      c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(a.x, a.y, L * 0.1, a.x, a.y, L * 0.55); g.addColorStop(0, rgba(AQUA, 0)); g.addColorStop(0.8, rgba(AQUA, 0.18 * f)); g.addColorStop(1, rgba(AQUA, 0));
      c.fillStyle = g; c.beginPath(); c.arc(a.x, a.y, L * 0.55, 0, TAU); c.fill();
      disc(c, a.x, a.y, L, ms * 1.1, f, 5);
      c.globalAlpha = f; for (let i = 0; i < 3; i++) { const q = (ms * 0.002 + i / 3) % 1; ring(c, a.x, a.y + a.h * 0.5, s * (0.3 + q * 0.9), rgba(AQUA_HI, 0.6 * (1 - q)), 1.6); }
    } });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0)' }, { transform: 'translate(0,2px) scale(0.98)', offset: 0.25 }, { transform: 'translate(0,0)' }], { duration: 420 });
    gl?.glPulse(a.x, a.y, { dur: 500, radius: 0.1, thickness: 0.02, chroma: 0.006, intensity: 0.5, kind: 0 });
  },

  // Parry: the disc catches the blow, bends it off along a tangent, and a forked thrust strips the attacker's guard.
  staffParry(k, a, t, e, more) {
    const s = size(a), gl = k.gl, from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, L = s * 1.7;
    const d0 = Math.hypot(a.x - from.x, a.y - from.y) || 1, u = P((a.x - from.x) / d0, (a.y - from.y) / d0), n = P(-u.y, u.x), side = u.x >= 0 ? 1 : -1;
    const hitPt = add(a, -u.x * L * 0.5, -u.y * L * 0.5), W = size(from);
    k.addShape({ dur: 900, draw(c, p) {
      const ms = p * 900, f = ease(ms / 80) * clamp((560 - ms) / 200);
      c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
      if (f > 0) disc(c, a.x, a.y, L, ms * 1.2, f, 5);
      if (ms < HIT + 30) { const q = easeIn((ms - 60) / (HIT - 60), 1.8); if (q > 0) { c.globalAlpha = 0.9; line(c, [mix(from, hitPt, Math.max(0, q - 0.35)), mix(from, hitPt, q)], '#fff', 3.4); } }
      if (ms >= HIT) { // the blow is bent away
        const q = (ms - HIT) / 260; c.globalAlpha = 1 - clamp(q);
        line(c, [hitPt, add(hitPt, n.x * side * s * 0.5 * ease(q), n.y * side * s * 0.5 * ease(q)), add(hitPt, n.x * side * s * 0.9 * ease(q) - u.x * s * 0.5 * ease(q), n.y * side * s * 0.9 * ease(q) - u.y * s * 0.5 * ease(q))], AQUA_HI, 3);
        c.globalAlpha = Math.exp(-(ms - HIT) / 70); ring(c, hitPt.x, hitPt.y, s * 0.3 * ease((ms - HIT) / 120) + 4, '#fff', 3);
      }
      const th = (ms - 270) / 110; // the counter-thrust
      if (th > 0 && th < 3) { const ex = ease(th), tip = mix(a, from, 0.8 * ex); c.globalAlpha = 1 - clamp((th - 1.6) / 1.4); staff(c, (a.x + tip.x) / 2, (a.y + tip.y) / 2, Math.atan2(from.y - a.y, from.x - a.x), Math.hypot(tip.x - a.x, tip.y - a.y) + s * 0.3, 5, true, 1); }
      if (e.countered && ms > 360 && ms < 800) { const q = (ms - 360) / 440; c.globalAlpha = 1 - easeIn(q, 2); ring(c, from.x, from.y, W * 0.5 * ease(q * 2), AQUA, 2.6);
        if (e.noGuard) { c.globalAlpha = clamp(q * 5) * (1 - easeIn(q, 3)); ring(c, from.x, from.y - 4, W * 0.42, AMBER, 3); line(c, [add(from, -W * 0.3, -W * 0.3 - 4), add(from, W * 0.3, W * 0.3 - 4)], AMBER, 3); } } // guard struck off
    } });
    k.at(HIT, () => {
      for (let i = 0; i < 12; i++) { const sp = k.rnd(150, 360), sd = i % 2 ? 1 : -1; k.addParticle({ x: hitPt.x, y: hitPt.y, vx: n.x * sd * sp, vy: n.y * sd * sp, g: 0, drag: 4, life: k.rnd(180, 320), size: k.rnd(4, 8), rot: Math.atan2(n.y * sd, n.x * sd), vr: 0, shape: 'spark', color: i % 3 ? AQUA_HI : AQUA, shrink: true }); }
      gl?.glPulse(hitPt.x, hitPt.y, { dur: 420, radius: 0.13, thickness: 0.024, chroma: 0.012, intensity: 0.8, kind: 0 });
    });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${u.x * 5}px,${u.y * 5}px)`, offset: 0.25 }, { transform: `translate(${-u.x * 8}px,${-u.y * 8}px) rotate(${side * 3}deg)`, offset: 0.55 }, { transform: 'translate(0,0) rotate(0)' }], { duration: 520, delay: HIT - 20, easing: 'ease-out' });
    if (e.countered) animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${-u.x * 12}px,${-u.y * 12}px)`, offset: 0.3 }, { transform: 'translate(0,0)' }], { duration: 400, delay: 380, easing: 'ease-out' });
  },
};
