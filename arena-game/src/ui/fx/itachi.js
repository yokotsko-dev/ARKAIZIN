// Itachi Uchiha: Amaterasu + Tsukuyomi (attack), Susanoo (guard stance), Yata Mirror (guarded hit).
// Presentation only: every entry mirrors a real engine rule (styles.js amaterasu/yata, abilities.js tsukuyomi).
// Identity: precise and quiet. No shake storms. A gaze locks, a world is imposed, black fire is lit and left to burn.

import { directCamera, animEl } from './denjiHybrid.js';

const TAU = Math.PI * 2;
const CRIM = '#d1122b', CRIM_HI = '#ff6a7a', BONE = '#f4ebe6', INK = '#05020a', VIO = ['#6d3df0', '#c3b0ff'];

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

// ---------- planner ----------
export function planItachi(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const kind = frame?.kind, attack = kind === 'attack' && actor && target;
  if ((attack || (kind === 'core' && actor)) && actor.characterId === 'itachi') {
    out.push({ id: 'amaterasu', actor: actor.uid, others: [], ...(attack ? { target: target.uid, burn: has(target.uid, /^Burn!$/), daze: has(target.uid, /^-\d+ ATK$/), ko: ko(target.uid) } : { core: true }) });
  }
  if (kind === 'defend' && actor?.characterId === 'itachi') out.push({ id: 'susanoo', actor: actor.uid, others: [] });
  if (attack && target.characterId === 'itachi' && target.defending) out.push({ id: 'yataMirror', actor: target.uid, attacker: actor.uid, others: [], reflected: lost(actor.uid), broke: ko(target.uid) });
  return out;
}

// ---------- drawing pieces ----------
// Mangekyo Sharingan: red iris, three curved blades, black pupil.
function mangekyo(c, x, y, r, rot, a = 1) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.8;
  const g = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.2); g.addColorStop(0, rgba(CRIM, 0.7)); g.addColorStop(1, rgba(CRIM, 0));
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 2.2, 0, TAU); c.fill();
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = a;
  c.fillStyle = CRIM; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.fillStyle = INK;
  for (let i = 0; i < 3; i++) {
    const th = i * TAU / 3, p = (rr, ang) => [Math.cos(ang) * r * rr, Math.sin(ang) * r * rr];
    c.beginPath(); c.moveTo(...p(0.22, th)); c.quadraticCurveTo(...p(0.8, th + 0.1), ...p(0.94, th + 0.95)); c.quadraticCurveTo(...p(0.5, th + 0.75), ...p(0.22, th + 0.4)); c.closePath(); c.fill();
  }
  c.beginPath(); c.arc(0, 0, r * 0.19, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.07); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
  c.restore();
}
// Amaterasu: ink-black tongues with a crimson rim. Drawn source-over because black cannot glow.
function blackFlame(c, cx, baseY, w, h, ms, seed, grow) {
  if (grow <= 0.01) return;
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1; // heat under the black
  const g = c.createRadialGradient(cx, baseY - h * 0.3, 0, cx, baseY - h * 0.3, Math.max(w, h) * 0.85);
  g.addColorStop(0, rgba(CRIM, 0.4 * grow)); g.addColorStop(1, rgba(CRIM, 0));
  c.fillStyle = g; c.fillRect(cx - w, baseY - h * 1.5, w * 2, h * 1.7);
  const n = Math.max(7, Math.round(w / 8));
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < n; i++) {
      const x0 = cx - w / 2 + w * (i + 0.5) / n, ph = seed * 7.3 + i * 1.7 + layer * 2, bw = w / n * (1.5 + layer * 0.3);
      const hgt = h * grow * (layer ? 0.78 : 1) * (0.5 + 0.5 * Math.sin(ms * 0.009 + ph)) * (0.65 + 0.35 * Math.sin(i * 2.3 + seed)) + h * 0.16 * grow, sway = Math.sin(ms * 0.007 + ph) * bw * 1.1;
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = layer ? 0.9 : 0.96; c.fillStyle = INK;
      c.beginPath(); c.moveTo(x0 - bw, baseY);
      c.bezierCurveTo(x0 - bw * 0.9, baseY - hgt * 0.35, x0 + sway * 0.2 - bw * 0.1, baseY - hgt * 0.6, x0 + sway * 1.4, baseY - hgt);
      c.bezierCurveTo(x0 + sway * 0.3 + bw * 0.5, baseY - hgt * 0.55, x0 + bw * 0.9, baseY - hgt * 0.3, x0 + bw, baseY);
      c.closePath(); c.fill();
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = (layer ? 0.3 : 0.6) * grow; c.strokeStyle = i % 3 ? CRIM : CRIM_HI; c.lineWidth = 1.3; c.stroke();
    }
  }
}
// Magatama comma (Yata Mirror's ring).
function comma(c, x, y, r, ang) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.moveTo(0, -r); c.quadraticCurveTo(r * 1.8, -r * 1.6, r * 2.4, -r * 0.4); c.quadraticCurveTo(r * 1.3, -r * 0.9, r * 0.9, -r * 0.2); c.fill();
  c.restore();
}

export const ITACHI = {
  // Attack. Act 1 the Mangekyo opens and bleeds. Act 2 a straight gaze locks the target. Act 3 (when Tsukuyomi lands)
  // the target is pulled into a red world, cut five times, and the world closes like an eye. Act 4 black fire is lit.
  amaterasu(k, a, t, e) {
    const s = size(a), st = e.core ? 70 : size(t), eye = add(a, 0, -a.h * 0.18), HIT = 230, gl = k.gl;
    const F0 = e.daze ? HIT + 540 : HIT;
    const fw = e.core ? Math.min(t.w * 0.55, 240) : t.w * 0.94, fh = e.core ? 60 : t.h * 0.95, base = e.core ? t.y + t.h / 2 : t.y + t.h * 0.5;
    const burnFor = e.ko ? 380 : e.burn ? 1000 : 520, seed = (a.x * 0.013 + t.x * 0.007) % 6;

    k.addShape({ dur: 560, draw(c, p) {
      const ms = p * 560, fade = clamp((560 - ms) / 200);
      c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
      mangekyo(c, eye.x, eye.y, s * 0.17 * ease(ms / 90), -ease(ms / 260) * 5 + ms * 0.002, Math.min(1, ms / 60) * fade);
      c.globalAlpha = 0.85 * fade; // the bleeding eye
      const tear = ease(ms / 300); line(c, [add(eye, s * 0.04, s * 0.14), add(eye, s * 0.06, s * 0.14 + s * 0.42 * tear)], CRIM, 2.2);
      c.fillStyle = CRIM; c.beginPath(); c.arc(eye.x + s * 0.06, eye.y + s * 0.14 + s * 0.42 * tear, 2.6, 0, TAU); c.fill();
      if (ms > 50 && ms < 240) { // the gaze: instant, straight, exact
        const f = clamp((ms - 50) / 40), head = mix(eye, t, f); c.globalAlpha = (1 - clamp((ms - 150) / 90)) * 0.9;
        line(c, [eye, head], CRIM, 2.6); line(c, [eye, head], '#fff', 1);
      }
      if (ms > 110 && ms < 330) { const f = (ms - 110) / 220; mangekyo(c, t.x, t.y, st * (0.42 - 0.2 * ease(f)), -ms * 0.02, (1 - easeIn(f, 3)) * Math.min(1, (ms - 110) / 40)); } // lock-on over the victim
    } });
    animEl(k, k.cardEl?.(e.actor), [{ filter: 'none' }, { filter: 'brightness(1.35) contrast(1.1)', offset: 0.3 }, { filter: 'none' }], { duration: 520 });

    if (e.daze) {
      // Tsukuyomi: blood-red sky, black moon, a cross, five cuts, then the world closes like an eye.
      const R = Math.max(st * 1.25, 84), DUR = 700;
      k.addShape({ dur: DUR, delay: HIT, draw(c, p) {
        const ms = p * DUR, rad = R * ease(ms / 100) * (1 - easeIn((ms - 520) / 150, 2));
        if (rad < 2) return;
        c.save(); c.beginPath(); c.arc(t.x, t.y, rad, 0, TAU); c.clip();
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.86;
        const g = c.createRadialGradient(t.x, t.y - R * 0.3, 0, t.x, t.y, R); g.addColorStop(0, '#c4122a'); g.addColorStop(0.55, '#5a0613'); g.addColorStop(1, '#12010a');
        c.fillStyle = g; c.fillRect(t.x - R, t.y - R, R * 2, R * 2);
        c.globalAlpha = 1; c.fillStyle = INK; c.beginPath(); c.arc(t.x, t.y - R * 0.4, R * 0.3, 0, TAU); c.fill();
        c.globalCompositeOperation = 'lighter'; ring(c, t.x, t.y - R * 0.4, R * 0.3, rgba(CRIM_HI, 0.8), 2);
        for (let i = 0; i < 6; i++) { c.globalAlpha = 0.35; const y = t.y + R * (0.3 + i * 0.1); c.strokeStyle = CRIM; c.lineWidth = 1; c.beginPath(); for (let x = -R; x <= R; x += 10) { const yy = y + Math.sin(x * 0.05 + ms * 0.006 + i) * 2.5; x === -R ? c.moveTo(t.x + x, yy) : c.lineTo(t.x + x, yy); } c.stroke(); }
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.95; c.fillStyle = INK; // the post and crossbar
        c.fillRect(t.x - R * 0.05, t.y - R * 0.6, R * 0.1, R * 1.3); c.fillRect(t.x - R * 0.4, t.y - R * 0.2, R * 0.8, R * 0.1);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.strokeStyle = BONE; c.lineWidth = 1; c.strokeRect(t.x - R * 0.05, t.y - R * 0.6, R * 0.1, R * 1.3); c.strokeRect(t.x - R * 0.4, t.y - R * 0.2, R * 0.8, R * 0.1);
        [-0.6, 0.5, -0.15, 0.95, -1.0].forEach((ang, i) => {
          const q = ms - (150 + i * 65); if (q < 0) return;
          const d = P(Math.cos(ang), Math.sin(ang)), o = add(t, -d.y * (i - 2) * R * 0.09, d.x * (i - 2) * R * 0.09), len = R * 2.3, f = clamp(q / 30);
          c.globalAlpha = 1 - clamp(q / 170);
          const A = add(o, -d.x * len / 2, -d.y * len / 2), B = add(A, d.x * len * f, d.y * len * f), w = 6 * (1 - clamp(q / 170));
          c.fillStyle = BONE; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(mix(A, B, 0.5).x - d.y * w, mix(A, B, 0.5).y + d.x * w); c.lineTo(B.x, B.y); c.lineTo(mix(A, B, 0.5).x + d.y * w * 0.3, mix(A, B, 0.5).y - d.x * w * 0.3); c.fill();
        });
        c.restore();
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1; ring(c, t.x, t.y, rad, rgba(CRIM_HI, 0.9), 2.4);
        if (ms > 560 && ms < 700) mangekyo(c, t.x, t.y, st * 0.34, ms * 0.012, Math.sin(Math.PI * (ms - 560) / 140)); // the stamp as the eye shuts
      } });
      for (let i = 0; i < 5; i++) k.at(HIT + 150 + i * 65, () => { for (let j = 0; j < 4; j++) k.addParticle({ x: t.x + k.rnd(-12, 12), y: t.y + k.rnd(-12, 12), vx: k.rnd(-160, 160), vy: k.rnd(-190, 30), g: 520, drag: 1.2, life: k.rnd(260, 460), size: k.rnd(3, 6), rot: 0, vr: 0, shape: 'drop', color: CRIM_HI, shrink: true }); });
      if (gl) { k.at(HIT, () => gl.glImpactFlash({ dur: 110, strength: 0.9 })); k.at(HIT + 560, () => gl.glImpactFlash({ dur: 90, strength: 0.6 })); }
    }

    // Amaterasu: a seed of white heat, an ink ring, then fire that does not go out.
    k.at(F0, () => {
      const dur = burnFor + 460;
      k.addShape({ dur, draw(c, p) {
        const ms = p * dur, grow = ease(ms / 170) * (1 - easeIn((ms - burnFor) / 460, 1.6)), life = ms < 180 ? ms / 180 : 1;
        if (ms < 220) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.85 * (1 - ms / 220); ring(c, t.x, t.y, st * 0.9 * ease(ms / 220), INK, 5); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.7 * (1 - ms / 220); ring(c, t.x, t.y, st * 0.9 * ease(ms / 220) + 4, CRIM, 1.5); }
        if (ms < 90) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - ms / 90; c.fillStyle = '#fff'; c.beginPath(); c.arc(t.x, t.y, 4 + ms * 0.05, 0, TAU); c.fill(); }
        blackFlame(c, t.x, base, fw * (0.6 + 0.4 * life), fh, ms, seed, grow);
        if (e.ko) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.7 * grow; c.fillStyle = INK; for (let i = 0; i < 9; i++) { const f = (ms * 0.0007 + i * 0.37) % 1; c.fillRect(t.x + Math.sin(i * 5.1) * fw * 0.45, base - f * fh * 1.4, 2.5, 2.5); } } // the victim turns to ash
      } });
      for (let i = 0; i < (e.core ? 6 : 10); i++) k.at(i * 90, () => k.addParticle({ x: t.x + k.rnd(-fw * 0.4, fw * 0.4), y: base - k.rnd(0, fh * 0.5), vx: k.rnd(-12, 12), vy: k.rnd(-95, -45), g: 0, drag: 0.5, life: k.rnd(520, 900), size: k.rnd(1.8, 3.4), rot: 0, vr: 0, shape: 'ember', color: i % 3 ? CRIM : CRIM_HI, shrink: true }));
      if (!e.core && !e.ko) animEl(k, k.cardEl?.(e.target), [{ filter: 'none' }, { filter: 'brightness(0.5) saturate(0.55)', offset: 0.2 }, { filter: 'brightness(0.5) saturate(0.55)', offset: 0.75 }, { filter: 'none' }], { duration: dur });
      gl?.glPulse(t.x, t.y, { dur: 420, radius: 0.12, thickness: 0.022, chroma: 0.008, intensity: 0.6, kind: 0 });
    });
    directCamera(k, t, { zoom: 1.018, dur: e.daze ? 1000 : 760, delay: HIT - 30, shakeAmp: 2 });
    gl?.glVignette({ dur: burnFor + 600, delay: HIT, strength: 0.78, color: [0.09, 0, 0.02] });
  },

  // Susanoo: the ribcage and skull assemble around the card from the spine outward, with the Mangekyo opening first.
  susanoo(k, a, t, e) {
    const s = size(a), DUR = 1100, top = a.y - a.h * 0.62, gl = k.gl, eye = add(a, 0, -a.h * 0.18);
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 320);
      c.lineCap = c.lineJoin = 'round'; c.globalCompositeOperation = 'lighter';
      mangekyo(c, eye.x, eye.y, s * 0.15 * ease(ms / 90), -ms * 0.008, Math.min(1, ms / 50) * clamp((300 - ms) / 120));
      const g = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, a.h * 0.9); g.addColorStop(0, rgba(VIO[0], 0.22 * fade * ease(ms / 500))); g.addColorStop(1, rgba(VIO[0], 0));
      c.fillStyle = g; c.globalAlpha = 1; c.beginPath(); c.ellipse(a.x, a.y, a.w * 0.95, a.h * 0.85, 0, 0, TAU); c.fill();
      const spine = ease((ms - 80) / 220);
      c.globalAlpha = fade * 0.9; line(c, [P(a.x, a.y + a.h * 0.62), P(a.x, a.y + a.h * 0.62 - a.h * 0.12 * spine)], VIO[1], 3); line(c, [P(a.x, top + a.h * 0.1), P(a.x, top + a.h * 0.1 + a.h * 0.1 * spine)], VIO[1], 3);
      for (let j = 0; j < 6; j++) { // ribs, lowest first
        const f = ease((ms - 160 - j * 55) / 220); if (f <= 0) continue;
        const y = a.y + a.h * 0.5 - a.h * (j + 0.5) / 6 * 1.05, wd = 0.5 + 0.12 * Math.sin(j / 5 * Math.PI);
        for (const d of [-1, 1]) {
          const A = P(a.x + d * a.w * 0.52, y), C1 = P(a.x + d * a.w * (wd + 0.55), y - a.h * 0.05), B = P(a.x + d * a.w * (wd + 0.1), y + a.h * 0.14);
          const mA = mix(A, B, f), mC = mix(A, C1, f);
          c.globalAlpha = fade * 0.95; c.strokeStyle = VIO[1]; c.lineWidth = 3.2; c.beginPath(); c.moveTo(A.x, A.y); c.quadraticCurveTo(mC.x, mC.y, mA.x, mA.y); c.stroke();
          c.globalAlpha = fade * 0.4; c.strokeStyle = VIO[0]; c.lineWidth = 8; c.stroke();
        }
      }
      const sh = ease((ms - 480) / 220); // shoulder arch and skull
      if (sh > 0) {
        c.globalAlpha = fade * sh; c.strokeStyle = VIO[1]; c.lineWidth = 3.2; c.beginPath(); c.moveTo(a.x - a.w * 0.72, top + a.h * 0.32); c.quadraticCurveTo(a.x, top - a.h * 0.12, a.x + a.w * 0.72, top + a.h * 0.32); c.stroke();
        const w = a.w * 0.55, h = a.h * 0.3, y = top - h * 0.1;
        c.strokeStyle = VIO[1]; c.lineWidth = 2.6; c.beginPath(); c.moveTo(a.x - w * 0.5, y + h * 0.1); c.lineTo(a.x - w * 0.42, y - h * 0.2); c.quadraticCurveTo(a.x, y - h * 0.75, a.x + w * 0.42, y - h * 0.2); c.lineTo(a.x + w * 0.5, y + h * 0.1); c.lineTo(a.x + w * 0.18, y + h * 0.4); c.lineTo(a.x - w * 0.18, y + h * 0.4); c.closePath(); c.stroke();
        c.globalAlpha = fade * sh * 0.9; c.fillStyle = CRIM_HI;
        for (const d of [-1, 1]) { c.beginPath(); c.moveTo(a.x + d * w * 0.1, y - h * 0.02); c.lineTo(a.x + d * w * 0.34, y - h * 0.12); c.lineTo(a.x + d * w * 0.3, y + h * 0.06); c.closePath(); c.fill(); }
      }
    } });
    for (let i = 0; i < 12; i++) k.at(100 + i * 45, () => k.addParticle({ x: a.x + k.rnd(-a.w * 0.7, a.w * 0.7), y: a.y + a.h * 0.55, vx: k.rnd(-10, 10), vy: k.rnd(-120, -60), g: 0, drag: 0.5, life: k.rnd(420, 760), size: k.rnd(2, 3.8), rot: 0, vr: 0, shape: 'ember', color: i % 2 ? VIO[0] : CRIM, shrink: true }));
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'scale(1)' }, { transform: 'scale(0.975)', offset: 0.25 }, { transform: 'scale(1.015)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
    gl?.glVignette({ dur: 1000, strength: 0.55, color: [0.07, 0.02, 0.16] });
    gl?.glPulse(a.x, a.y, { dur: 600, radius: 0.12, thickness: 0.022, chroma: 0.008, intensity: 0.6, kind: 0 });
  },

  // Yata Mirror: the mirror forms in the blow's path, the blow rings on it, and half of it is returned along the same line.
  yataMirror(k, a, t, e, more) {
    const s = size(a), gl = k.gl, from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230;
    const d0 = Math.hypot(a.x - from.x, a.y - from.y) || 1, u = P((a.x - from.x) / d0, (a.y - from.y) / d0), n = P(-u.y, u.x);
    const R = s * 0.8, mc = add(a, -u.x * s * 1.0, -u.y * s * 1.0), DUR = 960;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 220), sc = ease(ms / 100) * (0.85 + 0.15 * ease(ms / 200));
      c.lineCap = 'round';
      if (ms < HIT + 20) { // the blow arrives
        const f = easeIn((ms - 60) / (HIT - 60), 1.8); if (f > 0) { const head = mix(from, mc, f), tail = mix(from, mc, Math.max(0, f - 0.35)); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9; line(c, [tail, head], BONE, 4); line(c, [tail, head], CRIM, 9); }
      }
      c.save(); c.translate(mc.x, mc.y); c.scale(sc, sc);
      c.globalAlpha = fade; c.globalCompositeOperation = 'source-over'; c.fillStyle = INK; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
      c.globalCompositeOperation = 'lighter';
      const flash = ms > HIT ? Math.exp(-(ms - HIT) / 90) : 0, g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.8);
      g.addColorStop(0, rgba(BONE, 0.35 + 0.5 * flash)); g.addColorStop(1, rgba(CRIM, 0.18 + 0.3 * flash)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 0.8, 0, TAU); c.fill();
      ring(c, 0, 0, R * 0.8, rgba(BONE, 0.9 * fade), 2.2); ring(c, 0, 0, R, rgba(CRIM_HI, 0.8 * fade), 3);
      c.fillStyle = rgba(CRIM, 0.95 * fade); for (let i = 0; i < 8; i++) { const th = i * TAU / 8 + ms * 0.0022; comma(c, Math.cos(th) * R * 0.9, Math.sin(th) * R * 0.9, R * 0.075, th + Math.PI / 2); }
      for (let i = 0; i < 3; i++) { const q = (ms - HIT - i * 70) / 280; if (q > 0 && q < 1) ring(c, 0, 0, R * 0.8 * (0.2 + 0.8 * ease(q)), rgba(BONE, 0.8 * (1 - q)), 1.8); } // the surface rings
      if (e.broke && ms > 520) { c.strokeStyle = rgba('#ffffff', fade); c.lineWidth = 2; [[-0.8, -0.6, 0.3, 0.9], [0.7, -0.7, -0.2, 0.5], [-0.3, 0.8, 0.9, 0.1]].forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1 * R * 0.2, y1 * R * 0.2); c.lineTo(x1 * R * 0.8, y1 * R * 0.8); c.lineTo(x2 * R * 0.5, y2 * R * 0.5); c.stroke(); }); }
      c.restore();
      if (e.reflected && ms > HIT + 30 && ms < HIT + 260) { // half of it goes back
        const f = ease((ms - HIT - 30) / 170), head = mix(mc, from, f), tail = mix(mc, from, Math.max(0, f - 0.4));
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - clamp((ms - HIT - 200) / 60); line(c, [tail, head], '#fff', 3.4); line(c, [tail, head], CRIM, 11);
      }
      if (e.reflected && ms > HIT + 190 && ms < HIT + 520) { // it lands on the attacker: two exact cuts and a black ring
        const q = (ms - HIT - 190) / 330, w = size(from) * 0.8;
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.8 * (1 - q); ring(c, from.x, from.y, w * ease(q), INK, 5);
        c.globalCompositeOperation = 'lighter';
        for (const sd of [-1, 1]) { c.globalAlpha = 1 - q; line(c, [add(from, -n.x * w * 0.9 + u.x * sd * w * 0.5, -n.y * w * 0.9 + u.y * sd * w * 0.5), add(from, n.x * w * 0.9 - u.x * sd * w * 0.5, n.y * w * 0.9 - u.y * sd * w * 0.5)], sd > 0 ? BONE : CRIM_HI, 3.2 * (1 - q) + 1); }
      }
    } });
    k.at(HIT, () => {
      for (let i = 0; i < 12; i++) { const sd = i % 2 ? 1 : -1, sp = k.rnd(150, 340); k.addParticle({ x: mc.x, y: mc.y, vx: n.x * sd * sp * k.rnd(0.4, 1) - u.x * sp * 0.5, vy: n.y * sd * sp * k.rnd(0.4, 1) - u.y * sp * 0.5, g: 0, drag: 4, life: k.rnd(200, 340), size: k.rnd(4, 8), rot: Math.atan2(n.y * sd, n.x * sd), vr: 0, shape: 'spark', color: i % 3 ? BONE : CRIM_HI, shrink: true }); }
      gl?.glPulse(mc.x, mc.y, { dur: 440, radius: 0.14, thickness: 0.026, chroma: 0.012, intensity: 0.85, kind: 0 });
    });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * 5}px,${u.y * 5}px)`, offset: 0.3 }, { transform: 'translate(0,0)' }], { duration: 360, delay: HIT, easing: 'ease-out' });
    if (e.reflected) {
      k.at(HIT + 220, () => gl?.glPulse(from.x, from.y, { dur: 460, radius: 0.16, thickness: 0.028, chroma: 0.016, intensity: 0.95, kind: 1 }));
      animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${-u.x * 12}px,${-u.y * 12}px)`, offset: 0.3 }, { transform: 'translate(0,0)' }], { duration: 420, delay: HIT + 210, easing: 'ease-out' });
    }
  },
};
