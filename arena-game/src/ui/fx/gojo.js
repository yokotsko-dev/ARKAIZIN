// Satoru Gojo: cinematic upgrade (Hollow Purple, Infinity, Unlimited Void). Presentation only.
// Identity: space is a surface Gojo controls. A lattice drawn over the stage is pulled, pushed, erased and frozen.
//   Hollow Purple  = blue pulls, red pushes, they spiral into one sphere that erases a lane, then space heals.
//   Infinity       = the blow halves its remaining distance forever (measured ticks), and never arrives.
//   Unlimited Void = a domain swallows the arena; foes are spotlit, read, pinned, then it shatters.

import { directCamera, animEl } from './denjiHybrid.js';

const TAU = Math.PI * 2;
const BLUE = ['#4f8bff', '#dbe9ff'], RED = ['#ff3b5c', '#ffd6dd'], VIOLET = ['#9b4dff', '#f0dcff'];
const VOIDC = '#06000d';

const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const easeIn = (p, n = 2) => clamp(p) ** n;
const P = (x, y) => ({ x, y });
const add = (a, dx, dy) => P(a.x + dx, a.y + dy);
const mix = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const size = r => Math.min(130, Math.max(r.w, 56));
const VW = () => (typeof window !== 'undefined' ? window.innerWidth : 1280);
const VH = () => (typeof window !== 'undefined' ? window.innerHeight : 800);
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${clamp(a).toFixed(3)})`; };
const line = (c, pts, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); };
const ring = (c, x, y, r, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.stroke(); };

// Space as a lattice: one gradient-faded grid, bent by mass sources {x, y, s (+pull / -push), r}.
function lattice(k, focus, reach, color, sources, { dur, delay = 0, step = 44, alpha = 0.55 }) {
  k.addShape({ dur, delay, draw(c, p) {
    const ms = p * dur, S = sources(ms).filter(q => q.s);
    if (!S.length) return;
    const bend = (x, y) => { let px = x, py = y; for (const q of S) { const dx = q.x - x, dy = q.y - y, w = q.s * Math.exp(-(dx * dx + dy * dy) / (q.r * q.r)); px += dx * w * 0.65; py += dy * w * 0.65; } return [px, py]; };
    const x0 = Math.floor((focus.x - reach) / step) * step, y0 = Math.floor((focus.y - reach) / step) * step;
    const g = c.createRadialGradient(focus.x, focus.y, reach * 0.15, focus.x, focus.y, reach);
    g.addColorStop(0, rgba(color, alpha)); g.addColorStop(1, rgba(color, 0));
    c.strokeStyle = g; c.lineWidth = 1.1; c.beginPath();
    for (let x = x0; x <= focus.x + reach; x += step) for (let y = y0, f = true; y <= focus.y + reach; y += 12, f = false) { const [px, py] = bend(x, y); f ? c.moveTo(px, py) : c.lineTo(px, py); }
    for (let y = y0; y <= focus.y + reach; y += step) for (let x = x0, f = true; x <= focus.x + reach; x += 12, f = false) { const [px, py] = bend(x, y); f ? c.moveTo(px, py) : c.lineTo(px, py); }
    c.stroke();
  } });
}

// Blue "Lapse" / red "Reversal" mass: bright halo around a dark heart.
function mass(c, x, y, r, [col, hi], a = 1) {
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y, r * 0.2, x, y, r * 2.3);
  g.addColorStop(0, rgba(hi, 0.9 * a)); g.addColorStop(0.3, rgba(col, 0.6 * a)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.3, 0, TAU); c.fill();
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; c.fillStyle = VOIDC; c.beginPath(); c.arc(x, y, r * 0.6, 0, TAU); c.fill();
  c.globalCompositeOperation = 'lighter'; ring(c, x, y, r * 0.64, rgba(hi, a), 2);
}
// Hollow Purple: a black sphere with a violet corona and the two spent forces still orbiting inside it.
function purple(c, x, y, r, ms, a = 1) {
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y, r * 0.7, x, y, r * 2.7);
  g.addColorStop(0, rgba(VIOLET[1], 0.85 * a)); g.addColorStop(0.25, rgba(VIOLET[0], 0.5 * a)); g.addColorStop(1, rgba(VIOLET[0], 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.7, 0, TAU); c.fill();
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; c.fillStyle = VOIDC; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.globalCompositeOperation = 'lighter';
  ring(c, x, y, r, rgba(VIOLET[1], a), 2.4);
  for (let i = 0; i < 3; i++) { c.strokeStyle = rgba(i % 2 ? BLUE[0] : RED[0], 0.9 * a); c.lineWidth = 2.2; c.beginPath(); c.arc(x, y, r * (1.2 + i * 0.12), ms * 0.012 * (i + 1) + i * 2.1, ms * 0.012 * (i + 1) + i * 2.1 + 1, false); c.stroke(); }
}
// The Six Eyes: an almond that opens, with a cyan iris.
function sixEyes(c, x, y, w, open, a) {
  if (open <= 0.02) return;
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
  c.strokeStyle = BLUE[1]; c.lineWidth = 2; c.beginPath(); c.moveTo(x - w, y);
  c.quadraticCurveTo(x, y - w * 0.8 * open, x + w, y); c.quadraticCurveTo(x, y + w * 0.8 * open, x - w, y); c.stroke();
  const g = c.createRadialGradient(x, y, 1, x, y, w * 0.42 * open);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, rgba(BLUE[0], 0.9)); g.addColorStop(1, rgba(BLUE[0], 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, w * 0.42 * open, 0, TAU); c.fill();
}

export const GOJO = {
  // Hollow Purple. Act 1 blue pulls / red pushes. Act 2 they spiral together. Act 3 the sphere launches,
  // act 4 hit-stop as it bites the target, act 5 it passes through and the erased lane heals shut.
  hollowPurple(k, a, t, e, more) {
    const s = size(a), m = add(a, 0, -a.h * 0.55), R = s * 0.4, gl = k.gl;
    const LAUNCH = 150, ARRIVE = 232, STOP = 340, HEAL = 520;
    const far = (() => { const d = dist(m, t) || 1; return add(t, (t.x - m.x) / d * s * 1.5, (t.y - m.y) / d * s * 1.5); })();
    const legs = [{ from: m, to: t, t0: LAUNCH, dur: ARRIVE - LAUNCH, r: R, hold: STOP - ARRIVE }];
    if (more.others.length) more.others.forEach((o, i) => legs.push({ from: i ? more.others[i - 1] : t, to: o, t0: STOP + i * 80, dur: 160, r: R * 0.72, hold: 90 }));
    else legs.push({ from: t, to: far, t0: STOP, dur: 190, r: R, hold: 0, through: true });
    const pos = (l, ms) => (ms < l.t0 ? l.from : mix(l.from, l.to, easeIn((ms - l.t0) / l.dur, 2.2)));
    const lead = ms => { for (let i = legs.length - 1; i >= 0; i--) if (ms >= legs[i].t0) return { l: legs[i], q: pos(legs[i], ms) }; return { l: legs[0], q: m }; };
    const orbit = ms => { const rho = dist(P(m.x - s, m.y), m) * (1 - ease(ms / 120)), th = Math.PI + ms * 0.022 * (1 + ms / 90); return [add(m, Math.cos(th) * rho, Math.sin(th) * rho), add(m, -Math.cos(th) * rho, -Math.sin(th) * rho)]; };

    // Space itself: pulled by blue, pushed by red, crushed by purple, then rung like a struck plate.
    lattice(k, mix(m, t, 0.55), dist(m, t) * 0.7 + s * 2.6, '#a98bff', ms => {
      const [b, r] = orbit(ms), out = [];
      if (ms < 130) out.push({ ...b, s: 0.9 * ease(ms / 60), r: s * 0.9 }, { ...r, s: -0.9 * ease(ms / 60), r: s * 0.9 });
      const { l, q } = lead(ms);
      if (ms >= 100 && ms < STOP) out.push({ ...(ms < LAUNCH ? m : q), s: 1.2 * ease((ms - 100) / 50), r: s * 1.5 });
      if (ms >= ARRIVE) { const d = Math.max(0, ms - ARRIVE); out.push({ ...(ms < STOP ? t : q), s: ms < STOP ? 1.3 : -1.0 * Math.exp(-(ms - STOP) / 150) * Math.cos((ms - STOP) / 40) + 0.5 * Math.exp(-d / 500), r: s * 1.8 }); }
      return out;
    }, { dur: 1150, alpha: 0.6 });

    k.addShape({ dur: 1100, draw(c, p) {
      const ms = p * 1100;
      c.lineCap = c.lineJoin = 'round';
      if (ms < 150) { const [b, r] = orbit(ms), f = ease(ms / 40); mass(c, b.x, b.y, s * 0.2, BLUE, f); mass(c, r.x, r.y, s * 0.2, RED, f); }
      for (const l of legs) {
        if (ms < l.t0) continue;
        const end = l.t0 + l.dur + l.hold, q = pos(l, ms), u = (() => { const d = dist(l.from, l.to) || 1; return P((l.to.x - l.from.x) / d, (l.to.y - l.from.y) / d); })(), n = P(-u.y, u.x);
        const close = ease((ms - end - 60) / 340), head = l.through && ms > l.t0 + l.dur ? l.to : q;
        // The erased lane: a dark band with hard violet edges that zips shut from the origin end.
        if (close < 1) {
          const A = mix(l.from, head, close), wA = l.r * 0.35 * (1 - close), wB = l.r * 0.95 * (1 - close * 0.6);
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.9 * (1 - close * 0.4); c.fillStyle = VOIDC;
          c.beginPath(); c.moveTo(A.x + n.x * wA, A.y + n.y * wA); c.lineTo(head.x + n.x * wB, head.y + n.y * wB); c.lineTo(head.x - n.x * wB, head.y - n.y * wB); c.lineTo(A.x - n.x * wA, A.y - n.y * wA); c.fill();
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - close;
          line(c, [add(A, n.x * wA, n.y * wA), add(head, n.x * wB, n.y * wB)], rgba(VIOLET[1], 0.85), 1.6);
          line(c, [add(A, -n.x * wA, -n.y * wA), add(head, -n.x * wB, -n.y * wB)], rgba(VIOLET[0], 0.85), 1.6);
        }
        // The bite: a hole opens in whatever the sphere touches, then closes with the lane.
        if (ms >= l.t0 + l.dur && close < 1) {
          const hr = l.r * 1.5 * ease((ms - l.t0 - l.dur) / 70) * (1 - close);
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.92; c.fillStyle = VOIDC; c.beginPath(); c.arc(l.to.x, l.to.y, hr, 0, TAU); c.fill();
          c.globalCompositeOperation = 'lighter'; ring(c, l.to.x, l.to.y, hr, rgba(VIOLET[1], 0.9 * (1 - close)), 2.2);
          ring(c, l.to.x, l.to.y, hr * (1 + 0.5 * ease((ms - l.t0 - l.dur) / 160)), rgba(VIOLET[0], 0.6 * (1 - ease((ms - l.t0 - l.dur) / 200))), 1.4);
        }
        // The sphere itself: stretched into a streak while it travels, trembling during hit-stop.
        if (ms < end + (l.through ? 0 : 20)) {
          const grow = ease((ms - Math.max(90, l.t0 - 60)) / 60) * (ms > l.t0 + l.dur && ms < end ? 1.15 : 1);
          const shake = ms > l.t0 + l.dur && ms < end ? 1.6 : 0, jx = Math.sin(ms * 2.1) * shake, jy = Math.cos(ms * 1.7) * shake;
          if (ms < l.t0 + l.dur && ms > l.t0) { const tail = pos(l, ms - 26); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55; line(c, [tail, q], rgba(VIOLET[0], 0.8), l.r * 1.5); }
          if (l === legs[0] && ms < LAUNCH) purple(c, m.x, m.y, l.r * clamp((ms - 100) / 50) * 1.2, ms);
          else purple(c, q.x + jx, q.y + jy, l.r * grow, ms, l.through ? clamp((end + 80 - ms) / 80) : 1);
        }
      }
    } });

    // Debris is pulled toward the lane's axis as it is erased.
    k.at(ARRIVE, () => {
      const d = dist(m, t) || 1, u = P((t.x - m.x) / d, (t.y - m.y) / d), n = P(-u.y, u.x);
      for (let i = 0; i < 22; i++) {
        const off = k.rnd(-1.1, 1.1) * s, side = k.rnd(-1, 1) * s * 0.9, sp = k.rnd(220, 480);
        k.addParticle({ x: t.x + u.x * off + n.x * side, y: t.y + u.y * off + n.y * side, vx: -n.x * Math.sign(side) * sp * 0.6 + u.x * sp * 0.5, vy: -n.y * Math.sign(side) * sp * 0.6 + u.y * sp * 0.5, g: 0, drag: 3.2, life: k.rnd(220, 420), size: k.rnd(3, 7), rot: k.rnd(0, TAU), vr: k.rnd(-10, 10), shape: i % 3 ? 'shard' : 'spark', color: i % 4 ? VIOLET[0] : VIOLET[1], shrink: true });
      }
    });
    // Direction: the card lifts to form the technique, the victim is partly erased then returns.
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translateY(0)' }, { transform: 'translateY(-9px) scale(1.03)', offset: 0.35 }, { transform: 'translateY(0)' }], { duration: 420, easing: 'ease-out' });
    if (!e.core) animEl(k, k.cardEl?.(e.target), [{ opacity: 1, filter: 'none' }, { opacity: 0.25, filter: 'brightness(0.2) hue-rotate(40deg)', offset: 0.25 }, { opacity: 0.9, offset: 0.7 }, { opacity: 1, filter: 'none' }], { duration: 760, delay: ARRIVE });
    directCamera(k, mix(m, t, 0.6), { zoom: 1.05, dur: 980, delay: 90, shakeAmp: 7 });
    if (gl) {
      gl.glVignette({ dur: 1000, strength: 0.8, color: [0.12, 0.02, 0.26] });
      k.at(110, () => gl.glPulse(m.x, m.y, { dur: 420, radius: 0.12, thickness: 0.03, chroma: 0.02, intensity: 0.9, kind: 1 }));
      k.at(ARRIVE - 12, () => gl.glImpactFlash({ dur: 120, strength: 0.9 }));
      k.at(ARRIVE, () => gl.glPulse(t.x, t.y, { dur: 560, radius: 0.26, thickness: 0.04, chroma: 0.024, intensity: 1.15, kind: 1 }));
    }
  },

  // Infinity. Stance: Zeno's rings settle inward and the lattice is shoved clear of Gojo.
  // Passive: the blow crosses half the remaining gap again and again; the ticks bunch up; it never arrives.
  infinity(k, a, t, e, more) {
    const s = size(a), R = s * 0.78, gl = k.gl, att = more.attacker;
    if (!att) {
      lattice(k, a, R * 4, BLUE[0], ms => [{ ...a, s: -0.6 * Math.sin(Math.PI * clamp(ms / 1000)) ** 0.6, r: R * 1.7 }], { dur: 1000, alpha: 0.5 });
      k.addShape({ dur: 1000, draw(c, p) {
        const ms = p * 1000, fade = clamp((1000 - ms) / 260);
        c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) {
          const settle = ease((ms - i * 70) / 130); if (settle <= 0) continue;
          const r = R * (1 + 1.1 / 2 ** i) * (1 + 0.14 * (1 - settle));
          c.globalAlpha = Math.min(1, settle * 1.4) * fade * (0.45 + i * 0.13);
          c.setLineDash?.(i % 2 ? [r * 0.5, r * 0.12] : [r * 0.9, r * 0.2]); c.lineDashOffset = (i % 2 ? -1 : 1) * ms * 0.04;
          ring(c, a.x, a.y, r, i > 3 ? BLUE[1] : BLUE[0], 1.4 + i * 0.5);
        }
        c.setLineDash?.([]); c.globalAlpha = fade;
        for (let i = 0; i < 4; i++) { const th = i * TAU / 4 + ms * 0.0016, gx = a.x + Math.cos(th) * R * 1.07, gy = a.y + Math.sin(th) * R * 1.07, g = 4 + 3 * Math.sin(ms * 0.012 + i); line(c, [P(gx - g, gy), P(gx + g, gy)], BLUE[1], 1.2); line(c, [P(gx, gy - g), P(gx, gy + g)], BLUE[1], 1.2); }
        sixEyes(c, a.x, a.y - a.h * 0.62, s * 0.3, Math.sin(Math.PI * clamp(ms / 420)), fade);
      } });
      k.gl?.glPulse(a.x, a.y, { dur: 600, radius: 0.1, thickness: 0.02, chroma: 0.008, intensity: 0.6, kind: 0 });
      return;
    }
    const d0 = dist(att, a) || 1, u = P((a.x - att.x) / d0, (a.y - att.y) / d0), n = P(-u.y, u.x);
    const contact = add(a, -u.x * R * 1.05, -u.y * R * 1.05), D = dist(att, contact);
    const T = [0, 35, 75, 125, 185, 255], stepAt = i => mix(att, contact, 1 - 1 / 2 ** (i + 1));
    lattice(k, a, R * 4.2, BLUE[0], ms => [{ ...contact, s: ms > 255 ? -0.8 * Math.exp(-(ms - 255) / 170) * Math.cos((ms - 255) / 45) : 0.4 * clamp(ms / 255), r: R * 1.5 }], { dur: 950, alpha: 0.5 });
    k.addShape({ dur: 950, draw(c, p) {
      const ms = p * 950, fade = clamp((950 - ms) / 300);
      c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'; c.shadowColor = BLUE[0]; c.shadowBlur = 10;
      ring(c, a.x, a.y, R, rgba(BLUE[0], 0.5 * fade), 2);
      for (let i = 0; i < T.length; i++) {
        if (ms < T[i]) continue;
        const q = stepAt(i), prev = i ? stepAt(i - 1) : att, since = ms - T[i], last = i === T.length - 1;
        c.globalAlpha = 0.95 * fade * (1 - clamp(since / 120) * 0.7); line(c, [prev, q], BLUE[1], 3.4 - i * 0.3); // the blow's travel
        c.globalAlpha = (0.9 - i * 0.07) * fade; line(c, [add(q, -n.x * R * 0.5, -n.y * R * 0.5), add(q, n.x * R * 0.5, n.y * R * 0.5)], BLUE[1], 3); // measuring tick
        c.globalAlpha = (last ? 0.7 : 0.45 * (1 - clamp(since / 170))) * fade; // card-shaped afterimage
        const w = att.w * 0.36, h = att.h * 0.4; c.strokeStyle = BLUE[1]; c.lineWidth = 2.2; c.strokeRect(q.x - w, q.y - h, w * 2, h * 2);
        if (since < 110) { c.globalAlpha = (1 - since / 110) * (0.4 + i * 0.1) * fade; ring(c, a.x, a.y, R * (1 + 0.07 * ease(since / 110)), BLUE[1], 1.8); } // the bubble answers each step
      }
      if (ms > 255) { // the frozen gap
        const q = stepAt(T.length - 1), g = dist(q, contact), sh = ease((ms - 255) / 120);
        c.globalAlpha = sh * fade; for (const sd of [-1, 1]) line(c, [add(q, n.x * sd * R * 0.5, n.y * sd * R * 0.5), add(q, n.x * sd * R * 0.5 + u.x * g, n.y * sd * R * 0.5 + u.y * g)], rgba(BLUE[1], 0.8), 1.2);
        c.fillStyle = '#fff'; c.beginPath(); c.arc(contact.x, contact.y, 3.2, 0, TAU); c.fill();
      }
    } });
    k.at(255, () => {
      for (let i = 0; i < 14; i++) { const sd = i % 2 ? 1 : -1, sp = k.rnd(160, 380); k.addParticle({ x: contact.x, y: contact.y, vx: n.x * sd * sp - u.x * sp * 0.4, vy: n.y * sd * sp - u.y * sp * 0.4, g: 0, drag: 4, life: k.rnd(180, 340), size: k.rnd(4, 9), rot: Math.atan2(n.y * sd, n.x * sd), vr: 0, shape: 'spark', color: i % 3 ? BLUE[1] : BLUE[0], shrink: true }); }
      gl?.glPulse(contact.x, contact.y, { dur: 460, radius: 0.15, thickness: 0.028, chroma: 0.014, intensity: 0.9, kind: 0 });
    });
    animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${-u.x * 13}px,${-u.y * 13}px)`, offset: 0.3 }, { transform: 'translate(0,0)' }], { duration: 480, delay: 255, easing: 'ease-out' });
  },

  // Unlimited Void. The domain swallows the arena (Gojo and his captives stay lit), information pours in,
  // each foe is read and pinned, then the domain implodes and cracks apart.
  unlimitedVoid(k, a, t, e, more) {
    const s = size(a), foes = more.others, W = VW(), H = VH(), gl = k.gl;
    const rmax = Math.hypot(Math.max(a.x, W - a.x), Math.max(a.y, H - a.y)) * 1.03;
    const holes = [a, ...foes].map(r => [r.x - r.w * 0.54, r.y - r.h * 0.54, r.w * 1.08, r.h * 1.08]);
    const stars = Array.from({ length: 80 }, () => ({ ang: k.rnd(0, TAU), o: k.rnd(0, 1), v: k.rnd(0.8, 1.7), len: k.rnd(0.1, 0.4) }));
    const cracks = Array.from({ length: 9 }, (_, i) => { const th = i * TAU / 9 + k.rnd(-0.2, 0.2); let q = a; return Array.from({ length: 7 }, (_, j) => (q = add(q, Math.cos(th + k.rnd(-0.35, 0.35)) * rmax * 0.09, Math.sin(th + k.rnd(-0.35, 0.35)) * rmax * 0.09))); });
    const GROW = 400, COLLAPSE = 1300, GONE = 1640, DUR = 2000;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR;
      const rad = ms < GROW ? rmax * ease(ms / GROW) : ms < COLLAPSE ? rmax : rmax * (1 - easeIn((ms - COLLAPSE) / (GONE - COLLAPSE), 2.4));
      c.lineCap = 'round';
      if (rad > 2) {
        c.save();
        c.beginPath(); c.arc(a.x, a.y, rad, 0, TAU); c.clip();
        const g = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, rmax);
        g.addColorStop(0, '#17093f'); g.addColorStop(0.55, '#07021a'); g.addColorStop(1, '#010004');
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.9; c.fillStyle = g;
        c.beginPath(); c.rect(0, 0, W, H); holes.forEach(h => c.rect(...h)); c.fill('evenodd');
        c.clip('evenodd'); // everything below stays out of the lit cards
        c.globalCompositeOperation = 'lighter';
        for (const st of stars) {
          const q = (st.o + ms * 0.0011 * st.v) % 1, d0 = rad * q ** 1.7, L = rad * st.len * q, v = P(Math.cos(st.ang), Math.sin(st.ang));
          c.globalAlpha = 0.8 * Math.sin(Math.PI * q); line(c, [add(a, v.x * d0, v.y * d0), add(a, v.x * (d0 + L), v.y * (d0 + L))], q > 0.6 ? BLUE[1] : VIOLET[0], 1 + q * 1.4);
        }
        c.restore();
        // the domain's edge, with a chromatic fringe
        c.globalCompositeOperation = 'lighter';
        const edge = ms < GROW ? 1 : clamp((GONE - ms) / 200);
        c.globalAlpha = edge; ring(c, a.x, a.y, rad, BLUE[1], 3); c.globalAlpha = 0.45 * edge; ring(c, a.x, a.y, rad + 5, VIOLET[0], 5); c.globalAlpha = 0.3 * edge; ring(c, a.x, a.y, rad - 5, RED[0], 3);
      }
      c.globalCompositeOperation = 'lighter';
      sixEyes(c, a.x, a.y - a.h * 0.62, s * 0.32, Math.sin(Math.PI * clamp(ms / 520)), 1);
      // each captive: locked, read, pinned
      foes.forEach((r, i) => {
        const t0 = 300 + i * 90, lt = ms - t0; if (lt < 0 || ms > COLLAPSE + 120) return;
        const g = 1 + 0.7 * (1 - ease(lt / 160)), w = r.w * 0.56 * g, h = r.h * 0.56 * g, fade = ms > COLLAPSE ? clamp((COLLAPSE + 120 - ms) / 120) : 1;
        c.globalAlpha = fade;
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) line(c, [P(r.x + x * w, r.y + y * h * 0.6), P(r.x + x * w, r.y + y * h), P(r.x + x * w * 0.6, r.y + y * h)], BLUE[1], 2.5);
        const sweep = clamp((lt - 120) / 220); // the read-out line
        if (sweep > 0 && sweep < 1) { const y = r.y - r.h / 2 + r.h * sweep; c.globalAlpha = 0.9 * fade; line(c, [P(r.x - r.w / 2, y), P(r.x + r.w / 2, y)], '#fff', 2); c.globalAlpha = 0.2 * fade; c.fillStyle = BLUE[0]; c.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h * sweep); }
        if (lt > 200) { // data static, reseeded every 45 ms
          const seed = Math.floor(ms / 45) * 17 + i * 5; c.globalAlpha = 0.2 * fade; c.fillStyle = BLUE[1];
          for (let j = 0; j < 7; j++) { const y = ((seed * (j + 3) * 37) % 100) / 100 * r.h, off = (((seed + j * 11) % 21) - 10) * 0.9; c.fillRect(r.x - r.w / 2 + off, r.y - r.h / 2 + y, r.w * (0.35 + ((seed + j) % 5) * 0.1), 2); }
        }
        if (lt > 340) { c.globalAlpha = 0.55 * fade * clamp((lt - 340) / 120); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = r.x + x * r.w / 2, cy = r.y + y * r.h / 2; line(c, [P(cx, cy), P(cx + x * s * 1.6, cy + y * s * 1.6)], VIOLET[1], 1.2); } } // pinning threads
      });
      if (ms > GONE - 20) { // the break: cracks across the arena
        const f = clamp((ms - GONE + 20) / 60) * clamp((DUR - ms) / 300); c.globalAlpha = f;
        for (const cr of cracks) line(c, [a, ...cr], '#fff', 2.4);
        for (const cr of cracks) line(c, [a, ...cr], VIOLET[0], 6);
      }
    } });
    lattice(k, a, Math.min(rmax, 520), VIOLET[0], ms => [{ ...a, s: ms > COLLAPSE ? 1.2 * clamp((ms - COLLAPSE) / (GONE - COLLAPSE)) : 0.3 * ease(ms / GROW), r: s * 2.4 }, ...(ms > GONE ? [{ ...a, s: -1.1 * Math.exp(-(ms - GONE) / 120) * Math.cos((ms - GONE) / 38), r: s * 3.2 }] : [])], { dur: DUR, alpha: 0.35 });
    k.at(GONE, () => {
      for (let i = 0; i < 28; i++) { const th = k.rnd(0, TAU), sp = k.rnd(260, 620); k.addParticle({ x: a.x, y: a.y, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp, g: 120, drag: 2.4, life: k.rnd(360, 720), size: k.rnd(4, 11), rot: k.rnd(0, TAU), vr: k.rnd(-9, 9), shape: i % 3 ? 'shard' : 'spark', color: i % 3 ? VIOLET[1] : BLUE[1], shrink: true }); }
      gl?.glImpactFlash({ dur: 130, strength: 0.95 });
      gl?.glPulse(a.x, a.y, { dur: 620, radius: 0.3, thickness: 0.04, chroma: 0.026, intensity: 1.2, kind: 1 });
    });
    directCamera(k, a, { zoom: 1.03, dur: 1000, delay: 40, shakeAmp: 2.5 });
    directCamera(k, a, { zoom: 1.045, dur: 520, delay: GONE - 40, shakeAmp: 8 });
    if (gl) {
      gl.glPulse(a.x, a.y, { dur: 700, radius: 0.3, thickness: 0.04, chroma: 0.02, intensity: 1, kind: 1 });
      gl.glVignette({ dur: 1600, strength: 0.75, color: [0.05, 0.02, 0.2] });
    }
  },
};
