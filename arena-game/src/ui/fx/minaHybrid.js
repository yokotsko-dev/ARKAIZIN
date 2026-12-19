// Mina Ashiro — Tachikawa Heavy Artillery Hybrid Choreography
// Visual identity: cold, disciplined, surgical. Rangefinder lock-on -> one decisive shell -> scorched aftermath.
//   A) Baked cel sheets (muzzle blast w/ brake-port jets & smoke, shell burst w/ fireball + rising smoke cap)
//   B) Procedural Canvas 2D (laser rangefinder, converging reticle, hypervelocity tracer w/ Mach cone & vapor rings,
//      ballistic lobs for cross-arena fire, ground shock rings, crater scorch, debris, casing ejection, radar sweep)
//   C) GPU post-FX (muzzle pressure pulse, impact flash, shock distortion) and WAAPI direction (recoil, jolt, tracking camera)
// Deliberately slow-and-heavy where Kikoru is fast-and-violent: Mina holds still, aims, and one shot ends the argument.

const TAU = Math.PI * 2;
const HIT = 235;
const FIRE = 92;
const C_HOT = [255, 244, 216];
const C_AMB = [255, 179, 71];
const C_CYAN = [82, 224, 255];
const C_LOCK = [255, 66, 88];
const C_STEEL = [143, 179, 201];
const INK = '#070b14';
const BRASS = '#d9a441';

const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const easeIO = p => { const q = clamp(p); return q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2; };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const size = r => Math.min(124, Math.max(r.w, 60));
const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;

// ---------------------------------------------------------------------------
// Cel sheets (baked lazily, no network, null in non-DOM runtimes)
// ---------------------------------------------------------------------------
function mk(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function ctx2(cv) {
  const c = cv?.getContext?.('2d');
  return c && typeof c.createRadialGradient === 'function' ? c : null;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function puff(c, x, y, r, a, warm = 0) {
  c.save();
  c.globalAlpha = clamp(a);
  c.lineWidth = 3.2; c.strokeStyle = INK;
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, warm ? 'rgb(120,104,98)' : 'rgb(116,128,146)');
  g.addColorStop(0.65, 'rgb(62,72,90)');
  g.addColorStop(1, 'rgb(30,36,50)');
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = warm ? 'rgba(255,180,100,0.7)' : 'rgba(160,215,240,0.55)'; c.lineWidth = 2.2;
  c.beginPath(); c.arc(x, y, r * 0.82, Math.PI * 1.05, Math.PI * 1.55); c.stroke();
  c.restore();
}

function bakeMuzzle() {
  const fw = 300, fh = 220, n = 8, ox = 46, oy = fh / 2;
  const cv = mk(fw * n, fh), c = ctx2(cv);
  if (!c) return null;
  for (let f = 0; f < n; f++) {
    const p = f / (n - 1), R = rng(11 + f * 3);
    c.save(); c.translate(f * fw + ox, oy);
    c.lineJoin = 'round'; c.lineCap = 'round';
    if (p > 0.16) {
      const sp = (p - 0.16) / 0.84;
      for (let i = 0; i < 7; i++) {
        puff(c, 34 + i * 25 + sp * 76, -8 + Math.sin(i * 1.9) * 26 - sp * 22 * (i % 3), 11 + i * 2.2 + sp * 22, 0.9 * (1 - sp * 0.72), 1);
      }
    }
    const burst = Math.sin(Math.PI * Math.min(1, p * 1.35));
    if (burst > 0.03) {
      const L = (62 + 205 * Math.min(1, p * 2.4)) * (0.55 + burst * 0.45), W = 42 * burst + 6;
      const top = [], bot = [];
      for (let i = 0; i <= 9; i++) {
        const u = i / 9, w = W * (1 - u) ** 0.65 * (0.72 + 0.55 * R());
        top.push([L * u, -w]); bot.push([L * u, w]);
      }
      const poly = (pts, sc) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * (sc ? 1 : 1), y * sc) : c.moveTo(x, y * sc))); };
      const body = [...top, [L * 1.04, 0], ...bot.reverse()];
      c.beginPath(); body.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
      c.strokeStyle = INK; c.lineWidth = 7; c.stroke();
      const g = c.createLinearGradient(0, 0, L, 0);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.28, '#fff0a8'); g.addColorStop(0.62, '#ffad33'); g.addColorStop(1, 'rgba(255,90,20,0)');
      c.fillStyle = g; c.fill();
      c.beginPath(); body.forEach(([x, y], i) => (i ? c.lineTo(x * 0.72, y * 0.45) : c.moveTo(x * 0.72, y * 0.45))); c.closePath();
      c.fillStyle = 'rgba(255,255,240,0.92)'; c.fill();
      // brake-port jets (perpendicular to the barrel)
      const J = 92 * burst;
      for (const sg of [-1, 1]) {
        c.beginPath(); c.moveTo(22, 0); c.quadraticCurveTo(34, sg * J * 0.72, 18, sg * J); c.quadraticCurveTo(50, sg * J * 0.38, 58, 0); c.closePath();
        c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
        c.fillStyle = f % 2 ? '#ffd45a' : '#ffbe4a'; c.fill();
      }
      // flash star
      if (p < 0.55) {
        const r1 = 62 * (1 - p / 0.55) ** 0.9 + 6;
        c.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? r1 * 0.34 : r1 * (0.8 + 0.3 * R()); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        c.closePath(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.fillStyle = '#ffffff'; c.fill();
      }
    }
    c.restore();
  }
  return { canvas: cv, fw, fh, frames: n, ox, oy };
}

function bakeBurst() {
  const fw = 300, fh = 300, n = 10, ox = 150, oy = 190;
  const cv = mk(fw * n, fh), c = ctx2(cv);
  if (!c) return null;
  for (let f = 0; f < n; f++) {
    const p = f / (n - 1), R = rng(41 + f * 7);
    c.save(); c.translate(f * fw + ox, oy);
    c.lineJoin = 'round'; c.lineCap = 'round';
    // speed lines (first impact frames only)
    if (p < 0.34) {
      c.strokeStyle = 'rgba(255,240,200,0.95)';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + R() * 0.2, r0 = 38 + p * 120, r1 = r0 + 36 + R() * 44;
        c.lineWidth = 3.4 * (1 - p * 2.2);
        c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.8); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.8); c.stroke();
      }
    }
    // smoke cap rising late
    if (p > 0.28) {
      const sp = (p - 0.28) / 0.72;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU, d = 24 + sp * 58 * (0.6 + (i % 3) * 0.3);
        puff(c, Math.cos(a) * d, -26 - sp * 82 + Math.sin(a) * d * 0.55, 18 + sp * 28 - (i % 2) * 5, 0.95 * (1 - sp * 0.6), i % 2);
      }
    }
    // fireball
    const fb = 1 - clamp((p - 0.3) / 0.55);
    if (fb > 0.02) {
      const grow = ease(Math.min(1, p * 2.2));
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.4, d = (10 + 50 * grow) * (0.35 + R() * 0.65);
        const r = (18 + 34 * grow) * fb * (0.55 + R() * 0.5);
        const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.72 - p * 26;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#ffe27a'); g.addColorStop(0.65, '#ff8a2a'); g.addColorStop(1, '#c42a14');
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = INK; c.lineWidth = 4.5; c.stroke(); c.fillStyle = g; c.fill();
      }
      if (p < 0.22) { // white-hot core flash
        const g = c.createRadialGradient(0, -8, 0, 0, -8, 86);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,230,160,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, -8, 86, 0, TAU); c.fill();
      }
    }
    // embers
    c.fillStyle = '#ffd27a';
    for (let i = 0; i < 12; i++) {
      const a = R() * TAU, d = 30 + p * 110 * (0.4 + R()), r = 2.4 * (1 - p * 0.8);
      c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8 - p * 30, r, 0, TAU); c.fill();
    }
    c.restore();
  }
  return { canvas: cv, fw, fh, frames: n, ox, oy };
}

let SHEETS = null;
function sheets() {
  if (SHEETS) return SHEETS;
  const muzzle = bakeMuzzle();
  if (!muzzle) return null;
  SHEETS = { muzzle, burst: bakeBurst() };
  return SHEETS;
}

function frameAt(c, sh, idx, x, y, { scale = 1, angle = 0, alpha = 1 } = {}) {
  if (!sh || !c?.drawImage) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.drawImage(sh.canvas, idx * sh.fw, 0, sh.fw, sh.fh, -sh.ox * scale, -sh.oy * scale, sh.fw * scale, sh.fh * scale);
  c.restore();
}

function celSeq(k, key, x, y, { scale = 1, angle = 0, delay = 0, dur = 340, alpha = 1 } = {}) {
  k.addShape({
    dur, delay,
    draw(c, p) {
      const sh = sheets()?.[key];
      if (!sh) return;
      frameAt(c, sh, Math.min(sh.frames - 1, Math.floor(p * sh.frames)), x, y, { scale, angle, alpha: alpha * (p > 0.8 ? (1 - p) / 0.2 : 1) });
    },
  });
}

// ---------------------------------------------------------------------------
// Procedural helpers
// ---------------------------------------------------------------------------
const shape = (k, dur, delay, fn) => k.addShape({
  dur, delay,
  draw(c, p) { c.save(); c.lineCap = c.lineJoin = 'round'; fn(c, p, p * dur); c.restore(); },
});

function glow(c, x, y, r, col, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}

function animEl(k, el, frames, opts) {
  if (!el?.animate) return;
  try { const anim = el.animate(frames, opts); k.trackAnim?.(anim); } catch {}
}

function camera(k, pt, { zoom = 1.04, dur = 900, delay = 0, shakeAmp = 6 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const px = clamp01((sr.left + sr.width / 2 - pt.x) / sr.width, -0.5, 0.5) * 24;
  const py = clamp01((sr.top + sr.height / 2 - pt.y) / sr.height, -0.5, 0.5) * 16;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(px * 0.5).toFixed(1)}px, ${(py * 0.5).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.6).toFixed(4)})`, offset: 0.16 },
    { transform: `translate3d(${(px + shakeAmp).toFixed(1)}px, ${(py - shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.24 },
    { transform: `translate3d(${(px - shakeAmp * 0.6).toFixed(1)}px, ${(py + shakeAmp * 0.4).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.32 },
    { transform: `translate3d(${(px * 0.3).toFixed(1)}px, ${(py * 0.3).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.5).toFixed(4)})`, offset: 0.6 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run); else run();
}
function clamp01(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function groundRing(k, x, gy, R, { delay = 0, dur = 560, col = C_AMB, w = 5, squash = 0.4 } = {}) {
  shape(k, dur, delay, (c, p) => {
    const q = ease(p);
    c.globalAlpha = (1 - p) ** 1.3;
    c.strokeStyle = rgba(col, 1); c.lineWidth = w * (1 - p * 0.8) + 0.6;
    c.beginPath(); c.ellipse(x, gy, Math.max(1, R * q), Math.max(1, R * q * squash), 0, 0, TAU); c.stroke();
  });
}

function dustRing(k, x, gy, count, R, { delay = 0, col = '#9aa1ad' } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + k.rnd(-0.1, 0.1), sp = k.rnd(R * 0.7, R * 1.5);
      k.addParticle({ x: x + Math.cos(a) * 6, y: gy + Math.sin(a) * 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.32 - 6, g: 0, drag: 2.2, life: k.rnd(520, 880), size: k.rnd(7, 15), rot: 0, vr: 0, shape: 'dust', color: col, shrink: false });
    }
  });
}

function debris(k, x, y, count, gy, { delay = 0, power = 1 } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(-Math.PI * 0.98, -Math.PI * 0.02), sp = k.rnd(130, 360) * power;
      k.addParticle({
        x: x + k.rnd(-12, 12), y: y + k.rnd(-6, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 780, drag: 1.1,
        life: k.rnd(480, 900), size: k.rnd(3.5, 8.5), rot: k.rnd(0, 6), vr: k.rnd(-14, 14),
        shape: i % 4 === 0 ? 'ember' : 'shard', color: i % 5 === 0 ? '#ffb347' : i % 2 ? '#8fb3c9' : '#5a6475',
        floorY: gy, bounce: 0.4, shrink: true,
      });
    }
    for (let i = 0; i < 10; i++) {
      const a = k.rnd(0, TAU), sp = k.rnd(200, 460) * power;
      k.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 40, g: 200, drag: 2, life: k.rnd(200, 360), size: k.rnd(5, 10), rot: a, vr: 0, shape: 'spark', color: '#ffe9a8', shrink: true });
    }
  });
}

function smokeColumn(k, x, y, count, { delay = 0, spread = 20, rise = 80 } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      k.addParticle({ x: x + k.rnd(-spread, spread), y: y - k.rnd(0, 12), vx: k.rnd(-18, 18), vy: -k.rnd(rise * 0.5, rise), g: -8, drag: 1.1, life: k.rnd(820, 1250), size: k.rnd(13, 26), rot: 0, vr: 0, shape: 'dust', color: i % 3 ? '#2f3745' : '#4b5567', alpha: 0.9, shrink: false });
    }
  });
}

// Scorch decal + cracks: the ground remembers the shell.
function crater(k, x, gy, R, { delay = 0 } = {}) {
  const R2 = k.rnd(0, 1);
  shape(k, 1000, delay, (c, p) => {
    const grow = ease(Math.min(1, p * 6)), fade = p < 0.45 ? 1 : 1 - (p - 0.45) / 0.55;
    c.globalAlpha = 0.78 * fade;
    const g = c.createRadialGradient(x, gy, 0, x, gy, R * grow);
    g.addColorStop(0, 'rgba(8,10,16,0.96)'); g.addColorStop(0.62, 'rgba(14,18,28,0.78)'); g.addColorStop(1, 'rgba(14,18,28,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, gy, R * grow, R * grow * 0.4, 0, 0, TAU); c.fill();
    c.globalAlpha = 0.9 * (1 - ease(p * 1.6));
    c.strokeStyle = rgba(C_AMB, 1); c.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + R2, r0 = R * 0.2, r1 = R * (0.55 + 0.35 * ((i * 37) % 10) / 10) * grow;
      c.beginPath(); c.moveTo(x + Math.cos(a) * r0, gy + Math.sin(a) * r0 * 0.4);
      c.lineTo(x + Math.cos(a + 0.12) * (r0 + r1) * 0.55, gy + Math.sin(a + 0.12) * (r0 + r1) * 0.22);
      c.lineTo(x + Math.cos(a) * r1, gy + Math.sin(a) * r1 * 0.4); c.stroke();
    }
  });
}

// One consistent "shell lands" composition so every impact reads as heavy ordnance.
function shellImpact(k, t, e, { delay = 0, power = 1, gl = true } = {}) {
  const s = size(t) * power, gy = t.y + t.h * 0.46;
  if (hasLayer(e, 'cel')) celSeq(k, 'burst', t.x, t.y + t.h * 0.18, { scale: (s / 150) * 0.95, delay, dur: 520 });
  if (hasLayer(e, 'procedural')) {
    shape(k, 130, delay, (c, p) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.6; glow(c, t.x, t.y, s * 1.25, C_HOT, 1); });
    groundRing(k, t.x, gy, s * 1.55, { delay, dur: 560, col: C_AMB, w: 6 });
    groundRing(k, t.x, gy, s * 2.1, { delay: delay + 70, dur: 640, col: C_CYAN, w: 2.4 });
    dustRing(k, t.x, gy, Math.round(14 * power + 4), s * 2.4, { delay });
    debris(k, t.x, t.y, Math.round(16 * power + 6), gy, { delay, power });
    smokeColumn(k, t.x, t.y, Math.round(6 * power + 2), { delay: delay + 30, spread: s * 0.18, rise: 90 });
    crater(k, t.x, gy, s * 0.95, { delay: delay + 20 });
  }
  if (gl && hasLayer(e, 'gpu') && k.gl) {
    k.at(Math.max(0, delay - 12), () => k.gl.glImpactFlash({ dur: 110, strength: Math.min(1, 0.8 * power + 0.2), color: [1.0, 0.9, 0.72] }));
    k.at(delay, () => k.gl.glPulse(t.x, t.y, { dur: 560, radius: 0.27 * power, thickness: 0.034, chroma: 0.022, intensity: 1.15, kind: 0, color: [1.0, 0.58, 0.2] }));
  }
}

function muzzleBlast(k, a, aim, e, { delay = FIRE, power = 1, eject = true } = {}) {
  const ux = Math.cos(aim), uy = Math.sin(aim);
  const mx = a.x + ux * a.w * 0.5, my = a.y - a.h * 0.05 + uy * a.h * 0.25, gy = a.y + a.h * 0.46;
  if (hasLayer(e, 'cel')) celSeq(k, 'muzzle', mx, my, { scale: 0.5 * power, angle: aim, delay, dur: 400 });
  if (hasLayer(e, 'procedural')) {
    shape(k, 110, delay, (c, p) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.4; glow(c, mx, my, 74 * power, C_AMB, 0.95); glow(c, mx, my, 34 * power, C_HOT, 1); });
    // pressure ring blown off the muzzle (tilted disk perpendicular to the barrel)
    shape(k, 360, delay, (c, p) => {
      const q = ease(p);
      c.globalAlpha = (1 - p) ** 1.2; c.strokeStyle = rgba(C_HOT, 1); c.lineWidth = 3.4 * (1 - p) + 0.6;
      c.beginPath(); c.ellipse(mx + ux * q * 52, my + uy * q * 52, 10 + q * 12, 22 * power * (0.4 + q), aim, 0, TAU); c.stroke();
    });
    groundRing(k, a.x, gy, a.w * 1.1 * power, { delay, dur: 480, col: C_STEEL, w: 3 });
    k.at(delay, () => {
      // brake-gas dust sheeting backwards along the ground
      for (let i = 0; i < 9; i++) k.addParticle({ x: a.x + k.rnd(-a.w * 0.4, a.w * 0.4), y: gy - k.rnd(0, 6), vx: -ux * k.rnd(40, 190) + k.rnd(-90, 90), vy: k.rnd(-22, 6), g: 0, drag: 2, life: k.rnd(520, 900), size: k.rnd(6, 12), rot: 0, vr: 0, shape: 'dust', color: '#59627a', alpha: 0.55 });
      if (eject) k.addParticle({ x: a.x - ux * 6, y: a.y - a.h * 0.12, vx: -ux * 60 + k.rnd(-30, 30), vy: -k.rnd(150, 230), g: 760, drag: 0.6, life: 780, size: 4.5, rot: 0, vr: 16, shape: 'shard', color: BRASS, floorY: gy, bounce: 0.36 });
      for (let i = 0; i < 8; i++) k.addParticle({ x: mx, y: my, vx: ux * k.rnd(120, 340) + k.rnd(-70, 70), vy: uy * k.rnd(120, 340) + k.rnd(-70, 70), g: 80, drag: 2.2, life: k.rnd(180, 320), size: k.rnd(5, 10), rot: aim, vr: 0, shape: 'spark', color: '#ffe0a0', shrink: true });
    });
  }
  if (hasLayer(e, 'gpu') && k.gl) {
    k.at(delay, () => {
      k.gl.glImpactFlash({ dur: 70, strength: 0.45 * power, color: [1.0, 0.86, 0.6] });
      k.gl.glPulse(mx, my, { dur: 300, radius: 0.12 * power, thickness: 0.022, chroma: 0.014, intensity: 0.95, kind: 0, color: [1.0, 0.78, 0.4] });
    });
  }
  return { mx, my, ux, uy };
}

function recoil(k, cardEl, aim, { delay = FIRE - 36, power = 1, dur = 680 } = {}) {
  const ux = Math.cos(aim), uy = Math.sin(aim);
  k.at(delay, () => animEl(k, cardEl, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(ux * 3).toFixed(1)}px, 2px, 0) scale(1.03, 0.96)`, offset: 0.1 },
    { transform: `translate3d(${(-ux * 19 * power).toFixed(1)}px, ${(-uy * 9 * power + 2).toFixed(1)}px, 0) scale(0.95, 1.05) rotate(${(-ux * 3.4 * power).toFixed(1)}deg)`, offset: 0.2 },
    { transform: `translate3d(${(ux * 5).toFixed(1)}px, 0, 0) scale(1.02, 0.99)`, offset: 0.42 },
    { transform: `translate3d(${(-ux * 3).toFixed(1)}px, 0, 0) scale(0.995)`, offset: 0.62 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }));
}

// Path of a shell: flat hypervelocity line, or a high ballistic lob when fired across arenas / at the Core.
function makePath(from, to, lob) {
  if (!lob) return u => ({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u });
  const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - (Math.hypot(to.x - from.x, to.y - from.y) * 0.42 + 70);
  return u => { const v = 1 - u; return { x: v * v * from.x + 2 * v * u * mx + u * u * to.x, y: v * v * from.y + 2 * v * u * my + u * u * to.y }; };
}

// The shell itself: white-hot head, amber body, cyan vapour, Mach cone and condensation rings.
function shell(k, from, to, { lob = false, launch = FIRE, land = HIT, e, big = 1 } = {}) {
  if (!hasLayer(e, 'procedural')) return;
  const P = makePath(from, to, lob), dur = (land - launch) * 1.45;
  shape(k, dur, launch, (c, p) => {
    const w = p * 1.45, head = Math.min(1, lob ? ease(w) * 1.0 + (1 - ease(w)) * w * 0.0 : w), tail = clamp(w - (lob ? 0.4 : 0.5));
    const N = 18, pts = [];
    for (let i = 0; i <= N; i++) pts.push(P(tail + (head - tail) * (i / N)));
    c.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= N; i++) {
      const f = (i / N) ** 1.6, a = pts[i - 1], b = pts[i];
      c.globalAlpha = f * (head >= 1 ? 1 - clamp((w - 1) / 0.45) : 1);
      for (const [col, lw] of [[C_CYAN, 3 + 12 * f * big], [C_AMB, 2 + 5.5 * f * big], [C_HOT, 1 + 2.6 * f * big]]) {
        c.strokeStyle = rgba(col, f > 0.5 ? 0.9 : 0.55); c.lineWidth = lw;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
    }
    const hd = pts[N], pv = pts[N - 1], ang = Math.atan2(hd.y - pv.y, hd.x - pv.x);
    if (head < 1) {
      c.globalAlpha = 1;
      glow(c, hd.x, hd.y, 20 * big, C_AMB, 0.95); glow(c, hd.x, hd.y, 9 * big, C_HOT, 1);
      // Mach cone
      c.strokeStyle = rgba(C_HOT, 0.65); c.lineWidth = 1.6;
      for (const sg of [-1, 1]) {
        c.beginPath(); c.moveTo(hd.x, hd.y);
        c.lineTo(hd.x - Math.cos(ang + sg * 0.34) * 64 * big, hd.y - Math.sin(ang + sg * 0.34) * 64 * big); c.stroke();
      }
      // condensation rings stepping back along the shot
      for (let j = 1; j <= 6; j++) {
        const q = P(Math.max(0, head - j * 0.055)), rr = (5 + j * 3.1) * big;
        c.globalAlpha = (1 - j / 7) * 0.7; c.strokeStyle = rgba(C_CYAN, 0.9); c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(q.x, q.y, rr * 0.34, rr, ang, 0, TAU); c.stroke();
      }
    }
  });
  // after-image: the vapour trail lingers and shimmers
  shape(k, 560, land - 20, (c, p) => {
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.5 * 0.5;
    c.strokeStyle = rgba(C_CYAN, 1); c.lineWidth = 2.6 * (1 - p) + 0.6;
    c.beginPath();
    for (let i = 0; i <= 26; i++) { const q = P(i / 26), off = Math.sin(i * 0.7 + p * 11) * (1 - p) * 2.6; i ? c.lineTo(q.x + off * 0.4, q.y + off) : c.moveTo(q.x, q.y); }
    c.stroke();
  });
}

// Rangefinder: thin laser, converging reticle, then the reticle shatters on impact.
function lockOn(k, from, t, { lob = false, big = 1, until = HIT, e }) {
  if (!hasLayer(e, 'procedural')) return;
  const P = makePath(from, t, lob), R = size(t) * 0.6 * big;
  shape(k, until + 190, 0, (c, p, ms) => {
    const q = ease(ms / (FIRE + 40)), bk = ms > until ? clamp((ms - until) / 190) : 0;
    const locked = q > 0.78, col = locked ? C_LOCK : C_CYAN, fl = locked ? 0.72 + 0.28 * Math.sin(ms * 0.09) : 1;
    c.globalAlpha = (1 - bk) * fl;
    // laser / predicted arc with ranging ticks
    c.strokeStyle = rgba(col, 0.62); c.lineWidth = 1.2;
    const reach = Math.min(1, ms / 70);
    if (!lob) { c.beginPath(); c.moveTo(from.x, from.y); const q2 = P(reach); c.lineTo(q2.x, q2.y); c.stroke(); }
    const steps = lob ? 30 : 14;
    for (let i = 1; i < steps; i++) {
      const u = i / steps; if (u > reach) break;
      const q2 = P(u), q3 = P(Math.min(1, u + 0.01));
      if (lob) { c.fillStyle = rgba(col, 0.7); c.beginPath(); c.arc(q2.x, q2.y, 1.6, 0, TAU); c.fill(); }
      else { const nx = -(q3.y - q2.y), ny = q3.x - q2.x, nl = Math.hypot(nx, ny) || 1; const L = i % 3 ? 3 : 6; c.beginPath(); c.moveTo(q2.x - nx / nl * L, q2.y - ny / nl * L); c.lineTo(q2.x + nx / nl * L, q2.y + ny / nl * L); c.stroke(); }
    }
    // reticle
    const spread = 1 + (1 - q) * 1.5, rot = (1 - q) * 0.9 + bk * 0.6;
    c.save(); c.translate(t.x, t.y); c.rotate(rot);
    c.strokeStyle = rgba(col, 0.95); c.lineWidth = 2.2;
    c.beginPath(); c.ellipse(0, 0, R * 0.62 * (1 + bk * 0.7), R * 0.62 * (1 + bk * 0.7), 0, 0, TAU); c.stroke();
    for (let i = 0; i < 4; i++) {
      c.save(); c.rotate((i * TAU) / 4 + Math.PI / 4);
      const d = R * spread * (1 + bk * 1.1);
      c.beginPath(); c.moveTo(d, -R * 0.2); c.lineTo(d, 0); c.lineTo(d - R * 0.2, 0); c.stroke();
      c.restore();
      c.beginPath(); c.moveTo(Math.cos((i * TAU) / 4) * R * 0.3, Math.sin((i * TAU) / 4) * R * 0.3); c.lineTo(Math.cos((i * TAU) / 4) * R * 0.58, Math.sin((i * TAU) / 4) * R * 0.58); c.stroke();
    }
    for (let i = 0; i < 24; i++) { c.beginPath(); const a = (i / 24) * TAU, r0 = R * 0.62, r1 = r0 + (i % 6 ? 3 : 7); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineWidth = 1.2; c.stroke(); }
    c.fillStyle = rgba(C_LOCK, locked ? 1 : 0.4); c.beginPath(); c.arc(0, 0, 2.8, 0, TAU); c.fill();
    c.restore();
    if (lob) { // descent marker pulsing on the ground where the shell will fall
      c.strokeStyle = rgba(C_LOCK, 0.6); c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(t.x, t.y + t.h * 0.46, R * (0.9 + 0.1 * Math.sin(ms * 0.05)), R * 0.36, 0, 0, TAU); c.stroke();
    }
  });
}

// ---------------------------------------------------------------------------
// PLANNER — mirrors engine rules; presentation only.
// ---------------------------------------------------------------------------
export function planMina(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });
  const who = actor?.characterId, kind = frame?.kind;

  // Zero-Deviation Barrage: any-arena snipe, kills punch 12 straight into the Core, Long Cannon pierces a second foe for 8.
  if (kind === 'attack' && who === 'mina' && target) {
    const pierced = units.filter(u => u.side !== actor.side && u.uid !== target.uid && u.arena === target.arena && lost(u.uid)).map(u => u.uid);
    const kill = ko(target.uid);
    add('minaSnipe', actor, {
      target: target.uid, others: pierced, kill,
      cross: actor.arena !== target.arena,
      charged: actor.hp === actor.maxHp,
      coreThrough: kill && (frame.core ?? []).some(n => n > 0),
    });
  }

  // Tachikawa Overwatch: Core hit; at home, a salvo drops on the weakest foe of every arena.
  if (kind === 'core' && who === 'mina') {
    const home = actor.home?.[1] === 'salvo' && frame.state?.arenas?.[actor.arena]?.anime === actor.anime;
    const hit = units.filter(u => u.side !== actor.side && lost(u.uid)).map(u => u.uid);
    add('minaBarrage', actor, { core: true, others: home ? hit : [], salvo: home && hit.length > 0 });
  }

  // Defensive stance: planted, scanning, brackets locked.
  if (kind === 'defend' && who === 'mina') add('minaOverwatch', actor, {});

  // Guarded Mina struck: ward flares, she sidesteps and returns fire (Bakko's maul shows as a counter hit).
  if (kind === 'attack' && actor && target?.characterId === 'mina' && target.defending && !ko(target.uid)) {
    add('minaCounterfire', target, { attacker: actor.uid, mauled: lost(actor.uid) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// CHOREOGRAPHY
// ---------------------------------------------------------------------------
export const MINA = {
  // 1) ZERO-DEVIATION SHOT: rangefinder lock -> recoil + muzzle -> tracer / ballistic lob -> shell impact -> (pierce, Core punch-through)
  minaSnipe(k, a, t, e, more) {
    const dx = t.x - a.x, dy = t.y - a.y, aim = Math.atan2(dy, dx), ux = Math.cos(aim), uy = Math.sin(aim);
    const lob = !!e.cross, big = e.charged || lob ? 1.18 : 1, card = k.cardEl?.(e.actor);
    const muz = { x: a.x + ux * a.w * 0.5, y: a.y - a.h * 0.05 + uy * a.h * 0.25 };

    if (hasLayer(e, 'direction')) {
      recoil(k, card, aim, { power: big });
      const tCard = k.cardEl?.(e.target);
      k.at(HIT - 10, () => animEl(k, tCard, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(ux * 12 * big).toFixed(1)}px, ${(uy * 8 * big).toFixed(1)}px, 0) scale(0.93, 1.05) rotate(${(ux * 6).toFixed(1)}deg)`, offset: 0.18 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 460, easing: 'ease-out' }));
      // small camera jolt at the muzzle, then a tracking push onto the impact point
      k.at(FIRE - 10, () => animEl(k, k.stageEl, [
        { transform: 'translate3d(0,0,0)' },
        { transform: `translate3d(${(-ux * 5).toFixed(1)}px, ${(-uy * 3).toFixed(1)}px, 0)` },
        { transform: 'translate3d(0,0,0)' },
      ], { duration: 150, easing: 'ease-out' }));
      camera(k, t, { zoom: big > 1 ? 1.05 : 1.038, dur: 920, delay: HIT - 22, shakeAmp: big > 1 ? 8 : 6 });
    }

    if (hasLayer(e, 'gpu') && k.gl) k.gl.glVignette({ dur: 900, strength: 0.6, color: [0.01, 0.03, 0.08] });

    lockOn(k, muz, t, { lob, big, e });
    muzzleBlast(k, a, aim, e, { power: big });
    shell(k, muz, { x: t.x, y: t.y }, { lob, e, big });
    shellImpact(k, t, e, { delay: HIT, power: big });

    // Long Cannon: the round keeps going and tears through the foe behind.
    (more.others ?? []).forEach((r, i) => {
      if (hasLayer(e, 'procedural')) shell(k, { x: t.x, y: t.y }, { x: r.x, y: r.y }, { launch: HIT + 30 + i * 40, land: HIT + 150 + i * 40, e, big: 0.7 });
      shellImpact(k, r, e, { delay: HIT + 150 + i * 40, power: 0.6, gl: false });
    });

    // Zero-Deviation: a kill punches straight through into the enemy Core.
    if (e.coreThrough && k.core) {
      const c0 = k.core, d = HIT + 180;
      if (hasLayer(e, 'procedural')) {
        shape(k, 380, d, (c, p) => {
          const q = ease(p * 1.3), hx = t.x + (c0.x - t.x) * q, hy = t.y + (c0.y - t.y) * q;
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - clamp((p - 0.7) / 0.3);
          for (const [col, lw] of [[C_LOCK, 9], [C_AMB, 4.5], [C_HOT, 1.8]]) { c.strokeStyle = rgba(col, 0.9); c.lineWidth = lw; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(hx, hy); c.stroke(); }
          glow(c, hx, hy, 22, C_HOT, 1);
        });
      }
      shellImpact(k, { ...c0, w: Math.min(c0.w, 120), h: Math.min(c0.h, 60) }, e, { delay: d + 290, power: 0.95 });
      if (hasLayer(e, 'gpu') && k.gl) k.at(d + 290, () => k.gl.glVignette({ dur: 700, strength: 0.7, color: [0.2, 0.01, 0.02] }));
    }
  },

  // 2) OVERWATCH BARRAGE (Core strike): three-round lob onto the Core; at home a salvo painted onto every arena.
  minaBarrage(k, a, t, e, more) {
    const aim = Math.atan2(t.y - a.y, t.x - a.x), card = k.cardEl?.(e.actor);
    const rounds = [{ off: -0.3, fire: FIRE, land: HIT, pw: 1.0 }, { off: 0.3, fire: FIRE + 56, land: HIT + 82, pw: 1.0 }, { off: 0, fire: FIRE + 112, land: HIT + 170, pw: 1.3 }];
    if (hasLayer(e, 'direction')) {
      rounds.forEach((r, i) => recoil(k, card, aim, { delay: r.fire - 36, power: 0.8 + i * 0.2, dur: 520 }));
      camera(k, t, { zoom: 1.05, dur: 1100, delay: HIT - 20, shakeAmp: 9 });
    }
    if (hasLayer(e, 'gpu') && k.gl) k.gl.glVignette({ dur: 1100, strength: 0.72, color: [0.02, 0.03, 0.09] });
    lockOn(k, { x: a.x, y: a.y - a.h * 0.1 }, { ...t, w: 100, h: 40 }, { lob: true, big: 1.1, until: HIT + 120, e });
    rounds.forEach((r, i) => {
      const dest = { x: t.x + r.off * Math.min(t.w, 320) * 0.5, y: t.y };
      muzzleBlast(k, a, aim, e, { delay: r.fire, power: 1 + i * 0.1, eject: true });
      shell(k, { x: a.x + Math.cos(aim) * a.w * 0.5, y: a.y - a.h * 0.1 }, dest, { lob: true, launch: r.fire, land: r.land, e, big: 1 + i * 0.1 });
      shellImpact(k, { x: dest.x, y: dest.y, w: Math.min(t.w, 110), h: Math.min(t.h, 50) }, e, { delay: r.land, power: r.pw });
    });

    // Tachikawa Overwatch: after the Core, the salvo walks onto the weakest foe of each arena.
    const others = more.others ?? [];
    if (e.salvo && others.length) {
      const base = HIT + 330;
      if (hasLayer(e, 'procedural')) {
        shape(k, 520, base - 120, (c, p, ms) => {
          c.globalCompositeOperation = 'lighter';
          others.forEach((r, i) => {
            const on = clamp((ms - i * 80) / 90); if (on <= 0) return;
            c.globalAlpha = on * (1 - clamp((p - 0.8) / 0.2)) * 0.8;
            c.strokeStyle = rgba(C_LOCK, 0.8); c.lineWidth = 1.2;
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + (r.x - a.x) * on, a.y + (r.y - a.y) * on); c.stroke();
            const R = size(r) * 0.55 * (1 + (1 - on) * 1.2);
            c.beginPath(); c.arc(r.x, r.y, R, 0, TAU); c.stroke();
            c.beginPath(); c.moveTo(r.x - R * 1.3, r.y); c.lineTo(r.x - R * 0.4, r.y); c.moveTo(r.x + R * 0.4, r.y); c.lineTo(r.x + R * 1.3, r.y);
            c.moveTo(r.x, r.y - R * 1.3); c.lineTo(r.x, r.y - R * 0.4); c.moveTo(r.x, r.y + R * 0.4); c.lineTo(r.x, r.y + R * 1.3); c.stroke();
          });
        });
      }
      others.forEach((r, i) => {
        const land = base + i * 95;
        if (hasLayer(e, 'procedural')) shape(k, 190, land - 190, (c, p) => { // vertical plunging round
          const y = r.y - 380 * (1 - ease(p)), x = r.x;
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1;
          const g = c.createLinearGradient(x, y - 130, x, y);
          g.addColorStop(0, rgba(C_CYAN, 0)); g.addColorStop(0.7, rgba(C_AMB, 0.7)); g.addColorStop(1, rgba(C_HOT, 1));
          c.strokeStyle = g; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y - 130); c.lineTo(x, y); c.stroke();
          glow(c, x, y, 14, C_HOT, 1);
        });
        shellImpact(k, r, e, { delay: land, power: 0.72, gl: i === 0 });
      });
    }
  },

  // 3) OVERWATCH STANCE (Defend): anchor spikes, radar sweep with blips, locking corner brackets.
  minaOverwatch(k, a, t, e) {
    const s = size(a), gy = a.y + a.h * 0.46;
    const sr = k.stageEl?.getBoundingClientRect?.();
    const face = sr ? Math.atan2(sr.top + sr.height / 2 - a.y, sr.left + sr.width / 2 - a.x) : -Math.PI / 2;
    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: 'translate3d(0,5px,0) scale(1.04, 0.94)', offset: 0.2 },
        { transform: 'translate3d(0,3px,0) scale(1.02, 0.97)', offset: 0.7 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 920, easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 620, radius: 0.18, thickness: 0.02, chroma: 0.01, intensity: 0.8, kind: 0, color: [0.32, 0.88, 1.0] });
    }
    if (hasLayer(e, 'procedural')) {
      // anchor stakes hammer into the ground either side
      for (const sg of [-1, 1]) {
        const x = a.x + sg * a.w * 0.38;
        shape(k, 520, 20, (c, p, ms) => {
          const drop = ease(ms / 110), hold = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
          c.globalAlpha = hold;
          const y1 = gy - 30 * (1 - drop), y2 = gy + 6;
          c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(x, y1 - 22); c.lineTo(x, y2); c.stroke();
          c.strokeStyle = rgba(C_STEEL, 1); c.lineWidth = 4.2; c.beginPath(); c.moveTo(x, y1 - 22); c.lineTo(x, y2); c.stroke();
          c.strokeStyle = rgba(C_CYAN, 0.95); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 1, y1 - 22); c.lineTo(x - 1, y2 - 4); c.stroke();
        });
        dustRing(k, x, gy, 7, 70, { delay: 130 });
        groundRing(k, x, gy, 36, { delay: 130, dur: 380, col: C_STEEL, w: 3 });
      }
      // radar sweep: wedge with afterglow, blips painted as it passes
      const blips = Array.from({ length: 4 }, (_, i) => ({ a: face + (i - 1.5) * 0.36 + k.rnd(-0.08, 0.08), r: s * k.rnd(0.9, 1.7) }));
      shape(k, 820, 90, (c, p) => {
        const sw = ease(p * 1.25), cur = face - 1.0 + sw * 2.0, fade = p > 0.72 ? 1 - (p - 0.72) / 0.28 : 1, R = s * 1.95;
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = fade;
        for (let i = 0; i < 12; i++) { // trailing afterglow wedges
          c.fillStyle = rgba(C_CYAN, 0.17 * (1 - i / 12));
          c.beginPath(); c.moveTo(a.x, a.y); c.arc(a.x, a.y, R, cur - (i + 1) * 0.07, cur - i * 0.07); c.closePath(); c.fill();
        }
        c.strokeStyle = rgba(C_CYAN, 0.95); c.lineWidth = 2.2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + Math.cos(cur) * R, a.y + Math.sin(cur) * R); c.stroke();
        c.strokeStyle = rgba(C_CYAN, 0.35); c.lineWidth = 1;
        for (const rr of [0.5, 1]) { c.beginPath(); c.arc(a.x, a.y, R * rr, face - 1.0, face + 1.0); c.stroke(); }
        for (const b of blips) {
          const since = cur - b.a; if (since < 0) continue;
          const pulse = Math.max(0, 1 - since * 1.6);
          c.fillStyle = rgba(C_LOCK, 0.4 + 0.6 * pulse); c.beginPath(); c.arc(a.x + Math.cos(b.a) * b.r, a.y + Math.sin(b.a) * b.r, 2.4 + 3 * pulse, 0, TAU); c.fill();
        }
      });
      // corner brackets snap onto the card
      shape(k, 760, 0, (c, p, ms) => {
        const q = ease(ms / 220), fade = p > 0.65 ? 1 - (p - 0.65) / 0.35 : 1;
        c.globalAlpha = fade; c.strokeStyle = rgba(q > 0.95 ? C_LOCK : C_CYAN, 0.95); c.lineWidth = 2.4;
        const hw = a.w * 0.56 * (1 + (1 - q) * 0.9), hh = a.h * 0.56 * (1 + (1 - q) * 0.9), L = Math.min(hw, hh) * 0.34;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          c.beginPath(); c.moveTo(a.x + sx * hw, a.y + sy * (hh - L)); c.lineTo(a.x + sx * hw, a.y + sy * hh); c.lineTo(a.x + sx * (hw - L), a.y + sy * hh); c.stroke();
        }
      });
    }
  },

  // 4) COUNTERFIRE: ward flares on the incoming blow, Mina sidesteps and returns one decisive round.
  minaCounterfire(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.35, w: a.w, h: a.h };
    const aim = Math.atan2(from.y - a.y, from.x - a.x), ux = Math.cos(aim), uy = Math.sin(aim);
    const sg = ux >= 0 ? -1 : 1, FIRE2 = HIT + 105, LAND2 = HIT + 235, card = k.cardEl?.(e.actor);

    if (hasLayer(e, 'direction')) {
      k.at(HIT - 30, () => animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(sg * 15).toFixed(0)}px, 1px, 0) scale(0.97, 1.03) rotate(${(sg * 4).toFixed(0)}deg)`, offset: 0.2 },
        { transform: `translate3d(${(sg * 11).toFixed(0)}px, 0, 0) scale(1.02, 0.98) rotate(${(sg * 2).toFixed(0)}deg)`, offset: 0.34 },
        { transform: `translate3d(${(sg * 5 - ux * 9).toFixed(1)}px, ${(-uy * 5).toFixed(1)}px, 0) scale(0.96, 1.04)`, offset: 0.42 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 760, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' }));
      camera(k, e.mauled ? from : a, { zoom: 1.036, dur: 880, delay: FIRE2 - 10, shakeAmp: 6 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 22, () => k.gl.glPulse(a.x, a.y, { dur: 420, radius: 0.2, thickness: 0.026, chroma: 0.016, intensity: 0.95, kind: 0, color: [0.32, 0.88, 1.0] }));
    }
    if (hasLayer(e, 'procedural')) {
      // hexagonal ward flaring where the blow lands
      shape(k, 480, HIT - 40, (c, p) => {
        const q = ease(p), R = size(a) * (0.5 + q * 0.7);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.2;
        c.strokeStyle = rgba(C_CYAN, 1); c.lineWidth = 2.6;
        for (const [rr, off] of [[1, 0], [0.62, 0.52]]) {
          c.beginPath(); for (let i = 0; i <= 6; i++) { const ang = off + (i / 6) * TAU; const x = a.x + Math.cos(ang) * R * rr, y = a.y + Math.sin(ang) * R * rr * 0.9; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
        }
        glow(c, a.x, a.y, R, C_CYAN, 0.28 * (1 - p));
      });
      k.at(HIT - 10, () => { for (let i = 0; i < 10; i++) { const ang = k.rnd(0, TAU), sp = k.rnd(120, 300); k.addParticle({ x: a.x, y: a.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: 260, drag: 1.8, life: k.rnd(260, 480), size: k.rnd(4, 8), rot: k.rnd(0, 6), vr: k.rnd(-10, 10), shape: 'shard', color: i % 2 ? '#52e0ff' : '#c8f4ff', shrink: true }); } });
      lockOn(k, a, from, { big: 0.9, until: LAND2 - 20, e });
    }
    muzzleBlast(k, a, aim, e, { delay: FIRE2, power: 0.9 });
    shell(k, { x: a.x + ux * a.w * 0.5, y: a.y - a.h * 0.05 + uy * a.h * 0.25 }, { x: from.x, y: from.y }, { launch: FIRE2, land: LAND2, e, big: 0.95 });
    // Bakko's bite makes it a real counter; otherwise the round is suppressing fire that scars the ground beside the attacker.
    shellImpact(k, e.mauled ? from : { ...from, x: from.x + ux * 26 + 20 * sg, y: from.y + 14 }, e, { delay: LAND2, power: e.mauled ? 0.85 : 0.5 });
  },
};
