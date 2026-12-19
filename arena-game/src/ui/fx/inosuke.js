// Inosuke Hashibira: Beast Breathing. Low, wild, unpredictable, acrobatic. Two serrated blades that move independently
// (teal blade and amber blade, each with its own arc, trail and timing).
//   inosukeStrike  attack : low crouch + ground claw marks, zig-zag lunge with a flip, alternating / opposed blade arcs, a
//                           crossed double-blade finisher. Crazy Cutting's second slash (another enemy in the arena) is
//                           drawn as the amber blade diverting onto that card. A heavy / KO blow adds extra arcs and a shockwave.
//   inosukeStance  defend : low crouch, blades crossed in front, restless bobbing.
//   inosukeParry   guarded hit: crossed-blade block, sparks, deflection; Flexible Joints leap = acrobatic backflip with afterimages; counter slash.
//   inosukeCharge  play   : Mountain King's Charge, a speed-line rush across the arena with a double slash on each foe there.
//   inosukeHit     hit + KO: tumbling recoil and a quick hop back to a fighting crouch; KO = flipped card, planted blades, dust.
// Original effect design only (no character artwork). Presentation only; reads the frame, never writes state.

import { TAU, clamp, ease, easeIn, P, add, mix, size, dir, rgba, line, ring, crackSet, drawCracks, directCamera, animEl } from './bleachKit.js';

const TEAL = '#38e0c0', AMBER = '#ffb23d', STEEL = '#e3e8ea', DUST = '#b79a6a', DARK = '#1a1208', HOT = '#ffd27a';

export function planInosuke(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const dmg = id => fx(id).reduce((n, f) => { const m = /^-(\d+) HP$/.exec(f.text); return n + (m ? +m[1] : 0); }, 0);
  const kind = frame?.kind, attack = kind === 'attack' && actor && target;
  if ((attack || (kind === 'core' && actor)) && actor.characterId === 'inosuke') {
    if (attack) {
      const second = units.find(u => u.side === target.side && u.uid !== target.uid && (dmg(u.uid) > 0 || ko(u.uid)));
      out.push({ id: 'inosukeStrike', actor: actor.uid, target: target.uid, others: [], ...(second ? { to: second.uid } : {}), ko: ko(target.uid), grand: ko(target.uid) || dmg(target.uid) >= 30, owns: [target.uid] });
    } else out.push({ id: 'inosukeStrike', actor: actor.uid, core: true, others: [], grand: false });
  }
  if (kind === 'play' && actor?.characterId === 'inosuke') out.push({ id: 'inosukeCharge', actor: actor.uid, others: units.filter(u => u.side !== actor.side && u.arena === actor.arena).map(u => u.uid) });
  if (kind === 'defend' && actor?.characterId === 'inosuke') out.push({ id: 'inosukeStance', actor: actor.uid, others: [] });
  if (attack && target.characterId === 'inosuke') {
    if (target.defending) out.push({ id: 'inosukeParry', actor: target.uid, attacker: actor.uid, others: [], leap: has(target.uid, /^to /), backlash: dmg(actor.uid) > 0 || ko(actor.uid) });
    else if (dmg(target.uid) > 0 || ko(target.uid)) out.push({ id: 'inosukeHit', actor: target.uid, attacker: actor.uid, others: [], ko: ko(target.uid), koAt: 680 });
  }
  return out;
}

// Serrated blade from base to tip: steel body with saw teeth along one edge.
function blade(c, base, tip, col, a = 1, teeth = 7) {
  const L = Math.hypot(tip.x - base.x, tip.y - base.y); if (L < 2) return; const ux = (tip.x - base.x) / L, uy = (tip.y - base.y) / L, nx = -uy, ny = ux;
  c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  c.strokeStyle = rgba(col, 0.35); c.lineWidth = 9; c.beginPath(); c.moveTo(base.x, base.y); c.lineTo(tip.x, tip.y); c.stroke();
  c.strokeStyle = STEEL; c.lineWidth = 3.4; c.stroke();
  c.fillStyle = col; c.beginPath(); c.moveTo(base.x + nx * 2, base.y + ny * 2);
  for (let i = 0; i < teeth; i++) { const f0 = (i + 0.2) / teeth, f1 = (i + 1) / teeth; c.lineTo(base.x + ux * L * f0 + nx * 3, base.y + uy * L * f0 + ny * 3); c.lineTo(base.x + ux * L * f1 + nx * 9, base.y + uy * L * f1 + ny * 9); c.lineTo(base.x + ux * L * f1 + nx * 3, base.y + uy * L * f1 + ny * 3); }
  c.closePath(); c.fill(); c.restore();
}
// Jagged serrated trail along an arc, for a blade swinging around c0 from th0 to th (current), radius R.
function jag(c, c0, R, th0, th, col, a) {
  const m = 18, pts = []; for (let i = 0; i <= m; i++) { const q = th0 + (th - th0) * i / m, r = R * (0.92 + (i % 2 ? 0.1 : -0.04)); pts.push(P(c0.x + Math.cos(q) * r, c0.y + Math.sin(q) * r)); }
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'miter'; c.globalAlpha = 0.45 * a; line(c, pts, col, 9); c.globalAlpha = a; line(c, pts, HOT, 2);
}
function swing(c, sw, ms, c0, R, a = 1) { // one blade swing: returns nothing; draws blade + trail by time
  const q = (ms - sw.t0) / sw.dur; if (q < 0) return; const f = ease(q), th = sw.th0 + (sw.th1 - sw.th0) * f, fade = 1 - clamp((q - 1) / 1.2) * 1; if (fade <= 0) return;
  jag(c, c0, R, sw.th0, th, sw.col, fade * a);
  const tip = P(c0.x + Math.cos(th) * R * 1.02, c0.y + Math.sin(th) * R * 1.02), base = P(c0.x + Math.cos(th) * R * 0.22, c0.y + Math.sin(th) * R * 0.22); if (q < 1.15) blade(c, base, tip, sw.col, fade * a);
}
function dustBurst(k, p, n, sp = 1) { for (let i = 0; i < n; i++) { const th = k.rnd(Math.PI, TAU) + (i % 4 === 0 ? Math.PI : 0), v = k.rnd(80, 300) * sp; k.addParticle({ x: p.x, y: p.y, vx: Math.cos(th) * v, vy: Math.sin(th) * v * 0.6 - 30, g: 300, drag: 1.8, life: k.rnd(380, 800), size: k.rnd(4, 11), rot: k.rnd(0, TAU), vr: k.rnd(-6, 6), shape: i % 3 ? 'ember' : 'shard', color: i % 3 ? DUST : (i % 2 ? TEAL : AMBER), shrink: true }); } }
function sparks(k, p, n) { for (let i = 0; i < n; i++) { const th = k.rnd(0, TAU), v = k.rnd(180, 520); k.addParticle({ x: p.x, y: p.y, vx: Math.cos(th) * v, vy: Math.sin(th) * v - 60, g: 420, drag: 1.4, life: k.rnd(260, 560), size: k.rnd(2, 6), rot: 0, vr: 0, shape: 'spark', color: i % 2 ? HOT : TEAL, shrink: true }); } }
const flipKeys = (u, L, dir0, up) => [{ transform: 'translate(0,0) rotate(0) scale(1)' }, { transform: `translate(${-u.x * 6}px,6px) rotate(0) scale(1.1,0.85)`, offset: 0.14 }, { transform: `translate(${u.x * L * 0.5}px,${u.y * L * 0.5 - up}px) rotate(${180 * dir0}deg) scale(1.02)`, offset: 0.24 }, { transform: `translate(${u.x * L}px,${u.y * L}px) rotate(${360 * dir0}deg) scale(1.08,0.94)`, offset: 0.32 }, { transform: `translate(${u.x * L * 0.9}px,${u.y * L * 0.9 + 4}px) rotate(${360 * dir0}deg) scale(1.04,0.96)`, offset: 0.55 }, { transform: `translate(0,0) rotate(${360 * dir0}deg) scale(1)` }];

export const INOSUKE = {
  inosukeStrike(k, a, t, e, more) {
    const s = size(a), st = e.core ? 90 : size(t), HIT = 250, gl = k.gl, grand = !!e.grand, second = more.to, DUR = grand ? 1750 : 1450;
    const { d, u, n, ang } = dir(a, t), R = st * 1.25, sg = k.rnd(-1, 1) >= 0 ? 1 : -1, cracks = crackSet(k, t, st * (grand ? 1.1 : 0.8), grand ? 10 : 7);
    const sw = [
      { col: TEAL, th0: ang - 2.2 * sg, th1: ang + 0.5 * sg, t0: HIT, dur: 90 },
      { col: AMBER, th0: ang + 2.4 * sg, th1: ang - 0.3 * sg, t0: HIT + 90, dur: 90, onSecond: true },
      { col: TEAL, th0: ang + 0.8 * sg, th1: ang - 2.4 * sg, t0: HIT + 180, dur: 85 },
      { col: AMBER, th0: ang - 1.0 * sg, th1: ang + 2.2 * sg, t0: HIT + 260, dur: 85 },
      ...(grand ? [{ col: TEAL, th0: -2.7, th1: -0.4, t0: HIT + 340, dur: 80 }, { col: AMBER, th0: -0.4, th1: -2.7, t0: HIT + 400, dur: 80 }] : []),
    ];
    const fin = HIT + (grand ? 520 : 360), zig = f => { const o = Math.sin(f * TAU * 1.5) * s * 0.55 * (1 - f * 0.3); return P(a.x + (t.x - a.x) * f * 0.8 + n.x * o, a.y + (t.y - a.y) * f * 0.8 + n.y * o); }, hist = [];
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms < 160) { // crouch: low, blades dragged back, claw marks scraped into the ground
        const f = ease(ms / 120), fade = 1 - easeIn((ms - 130) / 30); c.globalCompositeOperation = 'lighter';
        blade(c, add(a, -u.x * s * 0.2, s * 0.3), add(a, -u.x * s * 0.2 + Math.cos(ang + Math.PI - 0.5) * s * 1.1 * f, s * 0.3 + Math.sin(ang + Math.PI - 0.5) * s * 1.1 * f), TEAL, fade);
        blade(c, add(a, -u.x * s * 0.2, s * 0.3), add(a, -u.x * s * 0.2 + Math.cos(ang + Math.PI + 0.5) * s * 1.1 * f, s * 0.3 + Math.sin(ang + Math.PI + 0.5) * s * 1.1 * f), AMBER, fade);
        c.globalAlpha = 0.8 * fade; for (let i = -1; i <= 1; i++) line(c, [add(a, i * s * 0.18 - u.x * s * 0.1, a.h * 0.5), add(a, i * s * 0.18 - u.x * s * (0.1 + 0.55 * f), a.h * 0.5 + 6)], DUST, 3);
      }
      if (ms > 130 && ms < 560) { // zig-zag lunge: two serrated streaks trail the card
        const f = ease((ms - 130) / 110), pos = zig(f), fade = 1 - clamp((ms - 240) / 320); hist.push(pos); if (hist.length > 60) hist.shift();
        const half = hist.length; c.globalCompositeOperation = 'lighter';
        for (const [col, off] of [[TEAL, -s * 0.22], [AMBER, s * 0.22]]) { c.globalAlpha = 0.8 * fade; c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); hist.forEach((q, i) => { const jx = (i % 2 ? 1 : -1) * 4; i ? c.lineTo(q.x + n.x * (off + jx), q.y + n.y * (off + jx)) : c.moveTo(q.x + n.x * off, q.y + n.y * off); }); c.stroke(); }
        if (half > 2) { c.globalAlpha = 0.25 * fade; c.strokeStyle = HOT; c.lineWidth = 14; c.beginPath(); hist.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); }
      }
      for (const w of sw) { // two blades, independent arcs; Crazy Cutting's second slash diverts the amber blade onto that card
        if (w.onSecond && second) { const q = (ms - w.t0) / (w.dur + 40); if (q > 0 && q < 2) { const s2 = size(second), th = w.th0 + (w.th1 - w.th0) * ease(q); jag(c, second, s2 * 1.1, w.th0, th, AMBER, 1 - clamp(q - 1)); blade(c, P(second.x + Math.cos(th) * s2 * 0.25, second.y + Math.sin(th) * s2 * 0.25), P(second.x + Math.cos(th) * s2 * 1.15, second.y + Math.sin(th) * s2 * 1.15), AMBER, 1 - clamp(q - 1)); if (q > 0.5) { c.globalAlpha = (1 - clamp(q - 0.5)); ring(c, second.x, second.y, s2 * 0.8 * ease(q - 0.5), AMBER, 3); } } continue; }
        swing(c, w, ms, t, R);
      }
      if (ms >= fin && ms < fin + 360) { // finisher: both blades cross at once, top-left and top-right to the bottom
        const q = (ms - fin) / 70, f = ease(q), fade = 1 - clamp((ms - fin - 120) / 240), top = st * 1.6;
        blade(c, add(t, -top * 0.9, -top), mix(add(t, -top * 0.9, -top), add(t, top * 0.6, st * 0.5), f), TEAL, fade, 9); blade(c, add(t, top * 0.9, -top), mix(add(t, top * 0.9, -top), add(t, -top * 0.6, st * 0.5), f), AMBER, fade, 9);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = fade * 0.8; line(c, [add(t, -top * 0.9, -top), mix(add(t, -top * 0.9, -top), add(t, top * 0.6, st * 0.5), f)], TEAL, 5); line(c, [add(t, top * 0.9, -top), mix(add(t, top * 0.9, -top), add(t, -top * 0.6, st * 0.5), f)], AMBER, 5);
      }
      if (ms >= HIT) {
        const q = ms - HIT; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 50); c.fillStyle = HOT; c.beginPath(); c.arc(t.x, t.y, st * 0.5 * ease(q / 50), 0, TAU); c.fill();
        c.globalAlpha = 0.7 * (1 - clamp(q / 300)); ring(c, t.x, t.y, st * 1.8 * ease(q / 280), TEAL, 4);
        const r0 = ms - fin; if (r0 >= 0) { drawCracks(c, cracks, ease(r0 / 150), DARK, HOT, Math.exp(-r0 / 700)); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-r0 / 55); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(t.x, t.y, st * 0.7 * ease(r0 / 50), 0, TAU); c.fill(); c.globalAlpha = 1 - clamp(r0 / 380); ring(c, t.x, t.y + st * 0.35, st * (grand ? 3.6 : 2.6) * ease(r0 / 340), AMBER, 5); ring(c, t.x, t.y, st * 2 * ease(r0 / 300), HOT, 3); }
      }
    } });
    k.at(HIT, () => { sparks(k, t, 12); gl?.glImpactFlash({ dur: 70, strength: 0.5 }); });
    k.at(HIT + 90, () => sparks(k, second ?? t, 12)); k.at(HIT + 180, () => sparks(k, t, 12)); k.at(HIT + 260, () => sparks(k, t, 12));
    k.at(fin, () => { dustBurst(k, add(t, 0, st * 0.3), grand ? 34 : 22, 1.1); sparks(k, t, 20); gl?.glImpactFlash({ dur: 100, strength: grand ? 0.85 : 0.65 }); gl?.glPulse(t.x, t.y, { dur: 600, radius: 0.24, thickness: 0.045, chroma: 0.02, intensity: 1.15, kind: 1 }); });
    if (grand) gl?.glVignette({ dur: 1100, delay: fin - 60, strength: 0.65, color: [0.22, 0.12, 0.0] });
    const L = Math.min(d * 0.55, 100);
    animEl(k, k.cardEl?.(e.actor), flipKeys(u, L, sg, 34), { duration: 1050, easing: 'ease-out' });
    if (!e.core) {
      animEl(k, k.cardEl?.(e.target), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * 14}px,${u.y * 14}px) rotate(${sg * 2}deg)`, offset: 0.12 }, { transform: `translate(${-u.x * 8}px,${-u.y * 5}px) rotate(${-sg * 2}deg)`, offset: 0.3 }, { transform: `translate(${u.x * 10}px,0)`, offset: 0.55 }, { transform: 'translate(0,0)' }], { duration: fin - HIT + 360, delay: HIT, easing: 'ease-out' }); // shaken between the blades
      if (second) animEl(k, k.cardEl?.(e.to), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * 10}px,${u.y * 10}px) scale(0.96,1.04)`, offset: 0.25 }, { transform: 'translate(0,0)' }], { duration: 460, delay: HIT + 90, easing: 'ease-out' });
    }
    directCamera(k, t, { zoom: grand ? 1.07 : 1.045, dur: grand ? 1100 : 850, delay: fin - 40, shakeAmp: grand ? 11 : 8 });
  },

  inosukeStance(k, a, t, e) {
    const s = size(a), DUR = 1150, gl = k.gl;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 320), f = ease(ms / 200), wob = Math.sin(ms * 0.02) * 0.06; c.lineCap = 'round';
      const o = add(a, 0, s * 0.1), L = s * 1.25 * f; // blades crossed in an X in front, low
      blade(c, add(o, -s * 0.45, s * 0.35), add(o, -s * 0.45 + Math.cos(-0.9 + wob) * L, s * 0.35 + Math.sin(-0.9 + wob) * L), TEAL, fade);
      blade(c, add(o, s * 0.45, s * 0.35), add(o, s * 0.45 + Math.cos(Math.PI + 0.9 - wob) * L, s * 0.35 + Math.sin(Math.PI + 0.9 - wob) * L), AMBER, fade);
      c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { const q = ((ms * 0.003) + i / 2) % 1; c.globalAlpha = 0.6 * (1 - q) * fade; ring(c, a.x, a.y + a.h * 0.46, s * (0.4 + q * 1.0), DUST, 2.6); }
    } });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'scale(1)' }, { transform: 'translate(0,6px) scale(1.1,0.86)', offset: 0.22 }, { transform: 'translate(-3px,5px) scale(1.09,0.88)', offset: 0.45 }, { transform: 'translate(3px,5px) scale(1.09,0.88)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 800, delay: 60, easing: 'ease-in-out' });
    k.at(80, () => dustBurst(k, add(a, 0, a.h * 0.45), 8, 0.5));
    gl?.glPulse(a.x, a.y + a.h * 0.4, { dur: 500, radius: 0.12, thickness: 0.026, chroma: 0.006, intensity: 0.55, kind: 0 });
  },

  inosukeParry(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, DUR = 1200, gl = k.gl, F = size(from);
    const { u, n, ang } = dir(a, from), hitPt = mix(a, from, 0.28), ghosts = [0.2, 0.45, 0.7, 0.95].map(f => P(a.x - u.x * s * 1.7 * f, a.y - u.y * s * 1.7 * f - Math.sin(f * Math.PI) * s * 1.1));
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 300); c.lineCap = 'round';
      const cr = ease(ms / 110), L = s * 1.15; // X block
      blade(c, add(hitPt, -n.x * s * 0.55, -n.y * s * 0.55), add(hitPt, -n.x * s * 0.55 + (n.x * 2 * s * 0.55 + u.x * 0.3 * L) * cr, -n.y * s * 0.55 + (n.y * 2 * s * 0.55 + u.y * 0.3 * L) * cr), TEAL, fade);
      blade(c, add(hitPt, n.x * s * 0.55, n.y * s * 0.55), add(hitPt, n.x * s * 0.55 - (n.x * 2 * s * 0.55 - u.x * 0.3 * L) * cr, n.y * s * 0.55 - (n.y * 2 * s * 0.55 - u.y * 0.3 * L) * cr), AMBER, fade);
      if (ms >= HIT) {
        const q = ms - HIT; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 55); c.fillStyle = HOT; c.beginPath(); c.arc(hitPt.x, hitPt.y, s * 0.45 * ease(q / 45), 0, TAU); c.fill();
        c.globalAlpha = 1 - clamp(q / 300); for (let i = 0; i < 8; i++) { const th = ang + Math.PI + (i - 3.5) * 0.35, r1 = s * (0.4 + 0.7 * ease(q / 180)); line(c, [add(hitPt, Math.cos(th) * s * 0.25, Math.sin(th) * s * 0.25), add(hitPt, Math.cos(th) * r1, Math.sin(th) * r1 + (i % 2 ? 6 : -6))], i % 2 ? TEAL : AMBER, 2.4); }
        if (e.leap) ghosts.forEach((g, i) => { const gq = clamp((q - i * 45) / 80) * (1 - clamp((q - 300 - i * 45) / 200)); if (gq > 0) { c.globalAlpha = gq * 0.7; c.strokeStyle = i % 2 ? TEAL : AMBER; c.lineWidth = 2.4; c.strokeRect(g.x - a.w / 2, g.y - a.h / 2, a.w, a.h); } });
        if (e.backlash) { const r = ease((q - 220) / 90), fd = 1 - clamp((q - 340) / 240); if (r > 0 && fd > 0) { jag(c, from, F * 1.0, ang + 2.4, ang + 2.4 - 2.2 * r, AMBER, fd); blade(c, P(from.x + Math.cos(ang + 2.4 - 2.2 * r) * F * 0.25, from.y + Math.sin(ang + 2.4 - 2.2 * r) * F * 0.25), P(from.x + Math.cos(ang + 2.4 - 2.2 * r) * F * 1.05, from.y + Math.sin(ang + 2.4 - 2.2 * r) * F * 1.05), AMBER, fd); } }
      }
    } });
    k.at(HIT, () => { sparks(k, hitPt, 18); gl?.glImpactFlash({ dur: 70, strength: 0.4 }); gl?.glPulse(hitPt.x, hitPt.y, { dur: 440, radius: 0.15, thickness: 0.03, chroma: 0.01, intensity: 0.9, kind: 1 }); });
    if (e.leap) k.at(HIT + 40, () => dustBurst(k, add(a, 0, a.h * 0.4), 14, 0.9));
    if (e.backlash) k.at(HIT + 300, () => sparks(k, from, 14));
    animEl(k, k.cardEl?.(e.actor), e.leap
      ? [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${-u.x * 20}px,${-u.y * 20 - 38}px) rotate(${-180 * (u.x >= 0 ? 1 : -1)}deg)`, offset: 0.4 }, { transform: `translate(${-u.x * 40}px,${-u.y * 40}px) rotate(${-360 * (u.x >= 0 ? 1 : -1)}deg)` }]
      : [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${-u.x * 10}px,${-u.y * 10 + 4}px) scale(1.08,0.9)`, offset: 0.25 }, { transform: 'translate(0,0) scale(1)' }], { duration: e.leap ? 560 : 460, delay: HIT - 20, easing: 'ease-out' });
    if (e.leap) animEl(k, k.cardEl?.(e.actor), [{ transform: `translate(${-u.x * 40}px,${-u.y * 40}px) scale(1.1,0.88)` }, { transform: 'translate(0,0) scale(1)' }], { duration: 380, delay: HIT + 560, easing: 'ease-out' }); // rapid recovery into the fighting crouch
    animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${-u.x * 14}px,${-u.y * 14}px) scale(0.95,1.05)`, offset: 0.25 }, { transform: 'translate(0,0)' }], { duration: 480, delay: HIT + 60, easing: 'ease-out' });
    directCamera(k, hitPt, { zoom: 1.035, dur: 600, delay: HIT - 20, shakeAmp: 6 });
  },

  inosukeCharge(k, a, t, e, more) {
    const s = size(a), DUR = 1250, gl = k.gl, foes = more.others, end = foes[0] ? mix(a, foes[foes.length - 1], 1) : add(a, 0, -a.h * 2.4), { d, u, n, ang } = dir(a, end);
    const hits = foes.map((f, i) => ({ f, t0: 260 + i * 110 }));
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms < 220) { const f = ease(ms / 150), fade = 1 - easeIn((ms - 190) / 30); blade(c, add(a, -u.x * s * 0.3, s * 0.3), add(a, -u.x * s * 0.3 - u.x * s * 0.9 * f, s * 0.3 - u.y * s * 0.9 * f - s * 0.3), TEAL, fade); blade(c, add(a, -u.x * s * 0.1, s * 0.3), add(a, -u.x * s * 0.1 - u.x * s * 0.7 * f, s * 0.3 - u.y * s * 0.9 * f + s * 0.1), AMBER, fade); }
      if (ms > 150 && ms < 700) { // speed lines + dust wave behind the charge
        const f = ease((ms - 150) / 160), head = mix(a, end, f), fade = 1 - clamp((ms - 330) / 370); c.globalCompositeOperation = 'lighter';
        for (let i = -4; i <= 4; i++) { const o = i * s * 0.16; c.globalAlpha = 0.65 * fade * (1 - Math.abs(i) / 5); line(c, [add(a, n.x * o, n.y * o), add(head, n.x * o, n.y * o)], i % 2 ? TEAL : AMBER, 2 + (4 - Math.abs(i))); }
        c.globalAlpha = 0.25 * fade; line(c, [a, head], HOT, s * 0.7);
      }
      for (const h of hits) { const q = ms - h.t0; if (q < 0) continue; const fade = 1 - clamp((q - 120) / 240), S = size(h.f) * 1.1, f = ease(q / 60); if (fade <= 0) continue; // double slash X on each foe
        blade(c, add(h.f, -S, -S), mix(add(h.f, -S, -S), add(h.f, S, S), f), TEAL, fade, 6); blade(c, add(h.f, S, -S), mix(add(h.f, S, -S), add(h.f, -S, S), f), AMBER, fade, 6);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 60) ; c.fillStyle = HOT; c.beginPath(); c.arc(h.f.x, h.f.y, S * 0.5 * ease(q / 40), 0, TAU); c.fill(); c.globalAlpha = fade; ring(c, h.f.x, h.f.y, S * 1.3 * ease(q / 260), AMBER, 4); }
      const last = hits.length ? hits[hits.length - 1].t0 + 140 : 420; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7 * (1 - clamp((ms - last) / 400)); if (ms > last - 40) ring(c, end.x, end.y + 10, s * 2.6 * ease((ms - last + 40) / 360), DUST, 4);
    } });
    hits.forEach(h => k.at(h.t0, () => { sparks(k, h.f, 12); dustBurst(k, add(h.f, 0, size(h.f) * 0.4), 8, 0.8); }));
    k.at(150, () => dustBurst(k, add(a, 0, a.h * 0.4), 14, 1));
    gl?.glImpactFlash && hits.length && k.at(hits[0].t0, () => gl.glImpactFlash({ dur: 80, strength: 0.5 }));
    const L = Math.min(d * 0.7, 130);
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${-u.x * 6}px,7px) scale(1.12,0.84)`, offset: 0.14 }, { transform: `translate(${u.x * L}px,${u.y * L}px) scale(1.12,0.9)`, offset: 0.3 }, { transform: `translate(${u.x * L * 0.9}px,${u.y * L * 0.9}px) scale(1.05,0.96)`, offset: 0.6 }, { transform: 'translate(0,0) scale(1)' }], { duration: 950, easing: 'ease-out' });
    directCamera(k, end, { zoom: 1.04, dur: 800, delay: 200, shakeAmp: 6 });
  },

  inosukeHit(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, gl = k.gl, KO = e.koAt ?? 680, DUR = e.ko ? KO + 1100 : 900;
    const { u, ang } = dir(from, a), sg = u.x >= 0 ? 1 : -1;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms >= HIT && ms < HIT + 420) { const q = ms - HIT, f = 1 - clamp(q / 420); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f; // both blades flinch: two crossed spark streaks
        line(c, [add(a, -s * 0.6, -s * 0.5), add(a, s * 0.6 * ease(q / 100), s * 0.5 * ease(q / 100))], TEAL, 3); line(c, [add(a, s * 0.6, -s * 0.5), add(a, -s * 0.6 * ease(q / 100), s * 0.5 * ease(q / 100))], AMBER, 3); ring(c, a.x, a.y + a.h * 0.45, s * 1.1 * ease(q / 260), DUST, 3); }
      if (e.ko && ms >= KO) { // KO: his swords stuck point-down in the dirt where he fell
        const q = ms - KO, f = ease(q / 160), fade = 1 - clamp((q - 700) / 380), bx = a.y + a.h * 0.38;
        blade(c, P(a.x - s * 0.55, bx - s * 0.95 * f), P(a.x - s * 0.28, bx), TEAL, fade, 6); blade(c, P(a.x + s * 0.55, bx - s * 0.95 * f), P(a.x + s * 0.28, bx), AMBER, fade, 6);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.8 * (1 - clamp(q / 520)); ring(c, a.x, a.y + a.h * 0.42, s * 2.2 * ease(q / 440), DUST, 5);
      }
    } });
    k.at(HIT, () => { sparks(k, a, 12); dustBurst(k, add(a, 0, a.h * 0.4), e.ko ? 14 : 9, 0.9); });
    if (e.ko) k.at(KO, () => { dustBurst(k, add(a, 0, a.h * 0.4), 30, 1.2); gl?.glImpactFlash({ dur: 90, strength: 0.5 }); gl?.glPulse(a.x, a.y + a.h * 0.3, { dur: 600, radius: 0.2, thickness: 0.04, chroma: 0.014, intensity: 1, kind: 1 }); });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0) scale(1)' }, { transform: `translate(${u.x * 26}px,${u.y * 26 - 8}px) rotate(${sg * 24}deg) scale(0.94,1.06)`, offset: 0.25 }, { transform: `translate(${u.x * 18}px,${u.y * 18 + 4}px) rotate(${sg * 10}deg)`, offset: 0.5 }, { transform: 'translate(0,-16px) rotate(0) scale(0.96,1.08)', offset: 0.72 }, { transform: 'translate(0,3px) scale(1.1,0.88)', offset: 0.88 }, { transform: 'translate(0,0) scale(1)' }], { duration: 820, delay: HIT, easing: 'ease-out' }); // tumbles, then springs back into a crouch
    if (e.ko) animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${u.x * 12}px,-14px) rotate(${sg * 100}deg)`, offset: 0.5 }, { transform: `translate(${u.x * 20}px,16px) rotate(${sg * 180}deg)` }], { duration: 340, delay: KO - 80, easing: 'ease-in' });
  },
};
