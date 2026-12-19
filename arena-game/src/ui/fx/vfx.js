// Phase 3: Combat VFX. Purely presentational Canvas 2D overlay driven by describe() frames.
// Reads the frame (actor, target, element, per-unit fx, core damage) and never touches game state.
// One fixed, click-through canvas on <body>; the rAF loop runs only while effects are alive.

import { planRecipes, runRecipe } from './recipes.js';
import { glPulse, glVignette, glImpactFlash, glSetPlayback, glCancel, glIsActive } from './glfx.js';

const TAU = Math.PI * 2;
const MAX_PARTICLES = 520;

const PAL = {
  Aqua:    { c: '#5bc4e8', h: '#e6f9ff', g: '91,196,232' },
  Inferno: { c: '#e66245', h: '#fff3b0', g: '235,95,60' },
  Terra:   { c: '#7ccf62', h: '#eaffd6', g: '124,207,98' },
  Volt:    { c: '#f2cf4e', h: '#ffffff', g: '242,207,78' },
  none:    { c: '#d9b25f', h: '#fff4d6', g: '217,178,95' },
};
const GOOD = { heal: '#7be0a0', healG: '123,224,160', buff: '#9fd8f0', buffG: '159,216,240' };
const BAD = { c: '#c77dff', g: '199,125,255', amber: '#f5b77a' };

// Per-element particle recipe: how impact/destruction debris behaves.
const RECIPE = {
  Aqua:    { shape: 'drop',  speed: [90, 300],  gravity: 520,  drag: 1.6, life: [380, 640], size: [2, 4.5], rise: 0 },
  Inferno: { shape: 'ember', speed: [60, 240],  gravity: -150, drag: 1.2, life: [480, 820], size: [2, 5],   rise: 1 },
  Terra:   { shape: 'shard', speed: [110, 330], gravity: 820,  drag: 0.8, life: [420, 700], size: [3, 6.5], rise: 0 },
  Volt:    { shape: 'bolt',  speed: [220, 520], gravity: 0,    drag: 3.4, life: [180, 340], size: [6, 14],  rise: 0 },
  none:    { shape: 'ember', speed: [80, 240],  gravity: 120,  drag: 1.4, life: [380, 640], size: [2, 4.5], rise: 0 },
};

let canvas = null, ctx = null, dpr = 1, vw = 0, vh = 0;
let raf = 0, last = 0, clock = 0;
let particles = [], shapes = [], timeline = [];
let shakeAnim = null, lastFrame = null;
let speed = 1, paused = false;
const idleListeners = new Set();
const recipeAnims = new Set();

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = p => 1 - (1 - p) * (1 - p) * (1 - p);
const easeIn = p => p * p;
const pal = el => PAL[el] ?? PAL.none;

function ensureCanvas() {
  if (canvas?.isConnected) return true;
  if (typeof document === 'undefined') return false;
  canvas = document.createElement('canvas');
  canvas.className = 'vfx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  ctx = canvas.getContext('2d');
  if (!ctx) { canvas = null; return false; }
  document.body.append(canvas);
  size();
  return true;
}

function size() {
  if (!canvas) return;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  vw = window.innerWidth; vh = window.innerHeight;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = vw + 'px';
  canvas.style.height = vh + 'px';
}
const onResize = () => { if (canvas) size(); };

function removeCanvas() {
  if (canvas) canvas.remove();
  canvas = null; ctx = null;
}

// ---------- scheduling ----------
const at = (ms, fn) => timeline.push({ t: clock + ms, fn, done: false });
const addShape = s => { s.start = clock + (s.delay ?? 0); shapes.push(s); };
function addParticle(p) {
  if (particles.length >= MAX_PARTICLES) return;
  p.age = 0; particles.push(p);
}

function startLoop() {
  if (raf) return;
  last = performance.now();
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize, { passive: true });
  raf = requestAnimationFrame(tick);
}

function trackRecipeAnim(anim) {
  if (!anim) return anim;
  recipeAnims.add(anim);
  try {
    anim.playbackRate = speed;
    if (paused) anim.pause();
  } catch {}
  const done = () => recipeAnims.delete(anim);
  anim.onfinish = done;
  anim.oncancel = done;
  return anim;
}

function stopLoop(cancelled = false) {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  paused = false;
  if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  removeCanvas();
  for (const fn of [...idleListeners]) { try { fn({ cancelled }); } catch {} }
}

export function vfxCancel() {
  lastFrame = null;
  particles = []; shapes = []; timeline = [];
  if (shakeAnim) { try { shakeAnim.cancel(); } catch {} shakeAnim = null; }
  for (const anim of [...recipeAnims]) { try { anim.cancel(); } catch {} }
  recipeAnims.clear();
  glCancel();
  stopLoop(true);
}

export function vfxSetPlayback({ speed: nextSpeed, paused: nextPaused } = {}) {
  if (Number.isFinite(nextSpeed)) speed = Math.max(0.1, Math.min(3, nextSpeed));
  if (shakeAnim) { try { shakeAnim.playbackRate = speed; } catch {} }
  for (const anim of recipeAnims) { try { anim.playbackRate = speed; } catch {} }
  glSetPlayback({ speed });
  if (typeof nextPaused === 'boolean' && nextPaused !== paused) {
    if (nextPaused) vfxPause();
    else vfxResume();
  }
  return vfxGetPlayback();
}

export function vfxPause() {
  if (paused) return false;
  if (!(particles.length || shapes.length || timeline.length || glIsActive() || recipeAnims.size)) return false;
  paused = true;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  if (shakeAnim) { try { shakeAnim.pause(); } catch {} }
  for (const anim of recipeAnims) { try { anim.pause(); } catch {} }
  glSetPlayback({ paused: true });
  return true;
}

export function vfxResume() {
  if (!paused) return false;
  paused = false;
  if (shakeAnim) { try { shakeAnim.playbackRate = speed; shakeAnim.play(); } catch {} }
  for (const anim of recipeAnims) { try { anim.playbackRate = speed; anim.play(); } catch {} }
  glSetPlayback({ speed, paused: false });
  if (ctx && (particles.length || shapes.length || timeline.length)) {
    last = performance.now();
    startLoop();
  }
  return true;
}

export function vfxGetPlayback() {
  return {
    active: Boolean(particles.length || shapes.length || timeline.length || glIsActive() || recipeAnims.size),
    paused,
    speed,
    clock,
  };
}

export function vfxOnIdle(fn) {
  if (typeof fn !== 'function') return () => {};
  idleListeners.add(fn);
  return () => idleListeners.delete(fn);
}

function tick(now) {
  raf = 0;
  if (!ctx || paused) return;
  const rawDt = Math.max(0, Math.min(50, now - last));
  last = now;
  const dt = rawDt * speed;
  clock += dt;
  for (const e of timeline) if (!e.done && clock >= e.t) { e.done = true; try { e.fn(); } catch {} }
  timeline = timeline.filter(e => !e.done);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);
  ctx.globalCompositeOperation = 'lighter';

  shapes = shapes.filter(s => clock < s.start + s.dur);
  for (const s of shapes) {
    const p = (clock - s.start) / s.dur;
    if (p < 0) continue;
    ctx.save();
    try { s.draw(ctx, p); } catch {}
    ctx.restore();
  }

  const sec = dt / 1000;
  particles = particles.filter(p => (p.age += dt) < p.life);
  for (const p of particles) {
    const drag = Math.exp(-p.drag * sec);
    p.vx *= drag; p.vy = p.vy * drag + p.g * sec;
    p.x += p.vx * sec; p.y += p.vy * sec; p.rot += p.vr * sec;
    if (p.floorY !== undefined && p.y > p.floorY && p.vy > 0) {
      p.y = p.floorY;
      p.vy = -p.vy * (p.bounce ?? 0.42);
      p.vx *= 0.78;
    }
    drawParticle(ctx, p);
  }

  if (particles.length || shapes.length || timeline.length) raf = requestAnimationFrame(tick);
  else stopLoop(false);
}

function drawParticle(c, p) {
  const k = 1 - p.age / p.life;
  c.save();
  c.globalAlpha = clamp(k * 1.4) * (p.alpha ?? 1);
  c.fillStyle = c.strokeStyle = p.color;
  c.translate(p.x, p.y); c.rotate(p.rot);
  const s = p.size * (p.shrink ? (0.35 + 0.65 * k) : 1);
  switch (p.shape) {
    case 'drop': c.beginPath(); c.ellipse(0, 0, s * 0.7, s, 0, 0, TAU); c.fill(); break;
    case 'ember': c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); break;
    case 'shard': c.beginPath(); c.moveTo(-s, -s * 0.5); c.lineTo(s, -s * 0.2); c.lineTo(s * 0.4, s); c.closePath(); c.fill(); break;
    case 'bolt': c.lineWidth = 1.6; c.beginPath(); c.moveTo(-s * 0.5, 0); c.lineTo(s * 0.5, 0); c.stroke(); break;
    case 'spark': c.lineWidth = 1.4; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.stroke(); break;
    case 'plus': c.fillRect(-s, -s * 0.28, s * 2, s * 0.56); c.fillRect(-s * 0.28, -s, s * 0.56, s * 2); break;
    case 'chev': c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s, s * 0.5); c.lineTo(0, -s * 0.5); c.lineTo(s, s * 0.5); c.stroke(); break;
    case 'chevdown': c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s, -s * 0.5); c.lineTo(0, s * 0.5); c.lineTo(s, -s * 0.5); c.stroke(); break;
    case 'dust': c.globalAlpha *= 0.5; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); break;
    default: c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
  }
  c.restore();
}

// ---------- geometry ----------
const rectOf = el => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 2 && r.height > 2 ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, l: r.left, t: r.top } : null;
};

function arenaOf(el) {
  const a = el?.closest?.('.arena');
  return a ? rectOf(a) : null;
}

// ---------- shape builders ----------
function flash(x, y, r, P, dur = 160, a = 0.9) {
  addShape({ dur, draw(c, p) {
    const k = 1 - p;
    const g = c.createRadialGradient(x, y, 0, x, y, r * (0.6 + 0.6 * p));
    g.addColorStop(0, `rgba(255,255,255,${a * k})`);
    g.addColorStop(0.35, `rgba(${P.g},${0.7 * a * k})`);
    g.addColorStop(1, `rgba(${P.g},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.3, 0, TAU); c.fill();
  } });
}

function ring(x, y, r0, r1, P, { dur = 380, width = 4, squash = 0.7, delay = 0, a = 0.85, color } = {}) {
  addShape({ dur, delay, draw(c, p) {
    const r = r0 + (r1 - r0) * easeOut(p);
    c.globalAlpha = a * (1 - p);
    c.lineWidth = Math.max(0.6, width * (1 - p));
    c.strokeStyle = color ?? P.c;
    c.beginPath(); c.ellipse(x, y, r, r * squash, 0, 0, TAU); c.stroke();
  } });
}

function slash(x, y, len, ang, P, { dur = 280, width = 13 } = {}) {
  const dx = Math.cos(ang), dy = Math.sin(ang), x0 = x - dx * len / 2, y0 = y - dy * len / 2;
  addShape({ dur, draw(c, p) {
    const head = clamp(p / 0.35), tail = clamp((p - 0.3) / 0.7);
    if (head <= tail) return;
    const n = 14, up = [], dn = [];
    for (let i = 0; i <= n; i++) {
      const s = tail + (head - tail) * (i / n);
      const w = width * Math.sin(Math.PI * clamp((s - tail) / Math.max(0.001, 1 - tail) * 0.9 + 0.05)) * (1 - p * 0.5);
      const px = x0 + dx * len * s, py = y0 + dy * len * s;
      up.push([px - dy * w, py + dx * w]); dn.push([px + dy * w, py - dx * w]);
    }
    const poly = (scale) => {
      c.beginPath();
      up.forEach(([px, py], i) => { const cx = x + (px - x) * scale, cy = y + (py - y) * scale; i ? c.lineTo(cx, cy) : c.moveTo(cx, cy); });
      dn.slice().reverse().forEach(([px, py]) => c.lineTo(x + (px - x) * scale, y + (py - y) * scale));
      c.closePath(); c.fill();
    };
    c.globalAlpha = 0.65 * (1 - p); c.fillStyle = P.c; poly(1.5);
    c.globalAlpha = 0.95 * (1 - p * 0.8); c.fillStyle = P.h; poly(0.55);
  } });
}

function bolt(x0, y0, x1, y1, P, { dur = 200, width = 2.4, jag = 14, a = 1 } = {}) {
  const pts = [[x0, y0]], n = 7, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i < n; i++) { const o = rnd(-jag, jag); pts.push([x0 + dx * i / n + nx * o, y0 + dy * i / n + ny * o]); }
  pts.push([x1, y1]);
  addShape({ dur, draw(c, p) {
    c.lineJoin = 'round';
    c.globalAlpha = a * (1 - p);
    c.strokeStyle = P.c; c.lineWidth = width * 3; c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke();
    c.strokeStyle = P.h; c.lineWidth = width; c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke();
  } });
}

function trail(a, b, P, { dur = 190, width = 7, el } = {}) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const bend = Math.min(60, L * 0.12) * (dx >= 0 ? 1 : -1);
  const cx = (a.x + b.x) / 2 + nx * bend, cy = (a.y + b.y) / 2 + ny * bend;
  const at2 = t => { const u = 1 - t; return [u * u * a.x + 2 * u * t * cx + t * t * b.x, u * u * a.y + 2 * u * t * cy + t * t * b.y]; };
  const jit = Array.from({ length: 16 }, () => rnd(-9, 9));
  addShape({ dur, draw(c, p) {
    const head = easeIn(clamp(p * 1.02)), tailLen = 0.38, steps = 16;
    c.lineCap = 'round';
    for (let i = 0; i < steps; i++) {
      const t0 = head - tailLen * (i + 1) / steps, t1 = head - tailLen * i / steps;
      if (t1 <= 0) continue;
      const [x0, y0] = at2(clamp(t0)), [x1, y1] = at2(clamp(t1));
      const k = 1 - i / steps, j = el === 'Volt' ? jit[i] : 0;
      c.globalAlpha = k * 0.9 * (p > 0.9 ? (1 - p) * 10 : 1);
      c.strokeStyle = i < 3 ? P.h : P.c; c.lineWidth = width * k + 1;
      c.beginPath(); c.moveTo(x0 + nx * j, y0 + ny * j); c.lineTo(x1 + nx * j, y1 + ny * j); c.stroke();
    }
    const [hx, hy] = at2(clamp(head));
    const g = c.createRadialGradient(hx, hy, 0, hx, hy, width * 3);
    g.addColorStop(0, '#fff'); g.addColorStop(0.4, P.c); g.addColorStop(1, `rgba(${P.g},0)`);
    c.globalAlpha = p > 0.9 ? (1 - p) * 10 : 1; c.fillStyle = g;
    c.beginPath(); c.arc(hx, hy, width * 3, 0, TAU); c.fill();
  } });
}

function windup(x, y, r, P) {
  addShape({ dur: 210, draw(c, p) {
    const k = easeOut(p);
    c.globalAlpha = 0.85 * (1 - p * 0.5);
    c.lineWidth = 3 * (1 - p) + 1; c.strokeStyle = P.c;
    c.beginPath(); c.ellipse(x, y, r * (1.5 - 0.7 * k), r * (1.5 - 0.7 * k) * 0.75, 0, 0, TAU); c.stroke();
    const g = c.createRadialGradient(x, y, 0, x, y, r * 0.9);
    g.addColorStop(0, `rgba(255,255,255,${0.45 * k})`); g.addColorStop(1, `rgba(${P.g},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.9, 0, TAU); c.fill();
  } });
}

function arenaPulse(ar, P, strength, dur = 460) {
  if (!ar) return;
  addShape({ dur, draw(c, p) {
    const a = strength * Math.sin(Math.PI * Math.pow(p, 0.7)) * 0.55;
    c.translate(ar.x, ar.y); c.scale(1, ar.h / ar.w);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, ar.w * 0.55);
    g.addColorStop(0, `rgba(${P.g},${a})`); g.addColorStop(0.7, `rgba(${P.g},${a * 0.35})`); g.addColorStop(1, `rgba(${P.g},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, ar.w * 0.55, 0, TAU); c.fill();
  } });
}

function vignette(rgb, strength, dur = 420) {
  addShape({ dur, draw(c, p) {
    const a = strength * (1 - p) * (p < 0.1 ? p * 10 : 1);
    const g = c.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.hypot(vw, vh) * 0.55);
    g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},${a})`);
    c.fillStyle = g; c.fillRect(0, 0, vw, vh);
  } });
}

// ---------- particle emitters ----------
function burst(x, y, n, el, { dirx = 0, diry = 0, spread = TAU, scale = 1, up = 0 } = {}) {
  const R = RECIPE[el] ?? RECIPE.none, P = pal(el);
  const base = Math.atan2(diry, dirx), directed = dirx || diry;
  for (let i = 0; i < n; i++) {
    const ang = directed ? base + rnd(-spread / 2, spread / 2) : rnd(0, TAU);
    const sp = rnd(...R.speed) * scale;
    addParticle({
      x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - up * rnd(40, 160) - (R.rise ? rnd(30, 110) : 0),
      g: R.gravity, drag: R.drag, life: rnd(...R.life), size: rnd(...R.size) * Math.min(1.4, scale), rot: rnd(0, TAU), vr: rnd(-9, 9),
      shape: R.shape, color: Math.random() < 0.3 ? P.h : P.c, shrink: true,
    });
  }
  for (let i = 0; i < Math.ceil(n * 0.4); i++) { // directional white sparks
    const ang = directed ? base + rnd(-0.6, 0.6) : rnd(0, TAU), sp = rnd(260, 520) * scale;
    addParticle({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: 0, drag: 4.5, life: rnd(140, 260), size: rnd(5, 11), rot: ang, vr: 0, shape: 'spark', color: P.h });
  }
}

// ---------- compound effects ----------
const TIER = { light: { n: 8, shake: 0, flash: 0.6, ring: 0.8, arena: 0.25 }, mid: { n: 15, shake: 2.6, flash: 0.8, ring: 1, arena: 0.5 }, heavy: { n: 26, shake: 5.5, flash: 1, ring: 1.25, arena: 0.9 } };
const tierOf = (dmg, heavy) => heavy || dmg >= 6 ? 'heavy' : dmg >= 3 ? 'mid' : 'light';

function impact(r, el, tier, dir, ar) {
  const P = pal(el), T = TIER[tier], s = Math.min(150, Math.max(r.w, 56));
  flash(r.x, r.y, s * 0.9 * T.flash, P, 170, 0.9);
  ring(r.x, r.y, s * 0.18, s * 0.85 * T.ring, P, { dur: 380, width: 4.5 });
  if (tier !== 'light') ring(r.x, r.y, s * 0.1, s * 1.15 * T.ring, P, { dur: 480, width: 2.2, delay: 60, a: 0.6, color: P.h });
  slash(r.x, r.y, s * 1.7, Math.atan2(dir.y, dir.x) + 0.95, P, { dur: 300, width: 9 + (tier === 'heavy' ? 6 : tier === 'mid' ? 3 : 0) });
  if (el === 'Volt') {
    const k = tier === 'light' ? 1 : tier === 'mid' ? 2 : 3;
    for (let i = 0; i < k; i++) { const a = rnd(0, TAU), L = s * rnd(0.6, 1.1); bolt(r.x, r.y, r.x + Math.cos(a) * L, r.y + Math.sin(a) * L, P, { dur: 190, jag: 10 }); }
  }
  burst(r.x, r.y, T.n, el, { dirx: dir.x, diry: dir.y, spread: 2.3, scale: tier === 'heavy' ? 1.25 : 1 });
  arenaPulse(ar, P, T.arena);
}

function destroy(r, el, ar, plain = false) {
  const P = pal(el), s = Math.max(r.w, 56);
  if (!plain) {
    flash(r.x, r.y, s * 1.1, P, 220, 0.8);
    ring(r.x, r.y, s * 0.2, s * 1.3, P, { dur: 520, width: 5 });
    burst(r.x, r.y, 30, el, { scale: 1.15, up: el === 'Inferno' ? 1.4 : 0.5 });
  }
  const R = RECIPE[el] ?? RECIPE.none;
  for (let i = 0; i < 12; i++) { // card shatter: fragment grid flies outward, falls, fades
    const ang = rnd(0, TAU), sp = rnd(70, 210);
    addParticle({ x: r.x + rnd(-r.w * 0.35, r.w * 0.35), y: r.y + rnd(-r.h * 0.35, r.h * 0.35), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, g: Math.max(300, R.gravity), drag: 1, life: rnd(420, 760), size: rnd(4, 8), rot: rnd(0, TAU), vr: rnd(-8, 8), shape: 'shard', color: Math.random() < 0.5 ? P.c : '#e8d9b8', shrink: true, alpha: 0.9 });
  }
  if (plain) return;
  if (el === 'Volt') bolt(r.x, r.y - s * 0.7, r.x + rnd(-14, 14), r.y + s * 0.7, P, { dur: 240, width: 3, jag: 16 });
  arenaPulse(ar, P, 0.75, 620);
}

function healFx(r) {
  const G = { c: GOOD.heal, h: '#e8fff0', g: GOOD.healG };
  ring(r.x, r.y + r.h * 0.15, r.w * 0.2, r.w * 0.75, G, { dur: 560, width: 3, a: 0.7 });
  flash(r.x, r.y, r.w * 0.8, G, 300, 0.45);
  for (let i = 0; i < 9; i++) addParticle({ x: r.x + rnd(-r.w * 0.4, r.w * 0.4), y: r.y + rnd(0, r.h * 0.4), vx: rnd(-14, 14), vy: rnd(-90, -45), g: 0, drag: 0.4, life: rnd(560, 900), size: rnd(3, 6), rot: 0, vr: 0, shape: 'plus', color: i % 3 ? GOOD.heal : '#e8fff0', shrink: true });
}

function buffFx(r) {
  const B = { c: GOOD.buff, h: '#ffffff', g: GOOD.buffG };
  ring(r.x, r.y, r.w * 0.25, r.w * 0.8, B, { dur: 520, width: 3, a: 0.7 });
  for (let i = 0; i < 6; i++) addParticle({ x: r.x + rnd(-r.w * 0.38, r.w * 0.38), y: r.y + rnd(0, r.h * 0.4), vx: 0, vy: rnd(-110, -60), g: 0, drag: 0.5, life: rnd(520, 820), size: rnd(4, 7), rot: 0, vr: 0, shape: 'chev', color: i % 2 ? GOOD.buff : '#ffffff', shrink: true });
}

function debuffFx(r, ar) {
  const D = { c: BAD.c, h: BAD.amber, g: BAD.g };
  ring(r.x, r.y, r.w * 0.8, r.w * 0.2, D, { dur: 480, width: 3, a: 0.65 });
  addShape({ dur: 520, draw(c, p) { // dim violet pulse (source-over so it dulls rather than glows)
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.28 * Math.sin(Math.PI * p);
    c.fillStyle = '#2a1238'; c.beginPath(); c.ellipse(r.x, r.y, r.w * 0.62, r.h * 0.62, 0, 0, TAU); c.fill();
  } });
  for (let i = 0; i < 6; i++) addParticle({ x: r.x + rnd(-r.w * 0.38, r.w * 0.38), y: r.y - rnd(0, r.h * 0.4), vx: rnd(-10, 10), vy: rnd(50, 110), g: 0, drag: 0.4, life: rnd(520, 820), size: rnd(4, 7), rot: 0, vr: 0, shape: 'chevdown', color: i % 2 ? BAD.c : BAD.amber, shrink: true });
}

function shieldFx(r, el) {
  const P = pal(el);
  addShape({ dur: 640, draw(c, p) {
    const e = easeOut(clamp(p * 2.2)), R0 = Math.max(r.w, r.h * 0.8) * (0.55 + 0.4 * e);
    const a = (p < 0.5 ? 1 : 1 - (p - 0.5) * 2) * 0.9;
    c.translate(r.x, r.y);
    c.globalAlpha = a; c.lineWidth = 3.2; c.strokeStyle = '#f1dba0';
    c.beginPath(); for (let i = 0; i < 6; i++) { const t = TAU * i / 6 - Math.PI / 2; i ? c.lineTo(Math.cos(t) * R0, Math.sin(t) * R0 * 1.05) : c.moveTo(Math.cos(t) * R0, Math.sin(t) * R0 * 1.05); } c.closePath(); c.stroke();
    const g = c.createRadialGradient(0, 0, R0 * 0.3, 0, 0, R0);
    g.addColorStop(0, `rgba(${P.g},0)`); g.addColorStop(1, `rgba(${P.g},${0.4 * a})`);
    c.fillStyle = g; c.fill();
    const sh = (p * 1.4) % 1; // sweeping shimmer
    c.globalAlpha = a * 0.5 * Math.sin(Math.PI * sh); c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-R0 + sh * R0 * 2, -R0 * 0.8); c.lineTo(-R0 * 0.6 + sh * R0 * 2, R0 * 0.8); c.stroke();
  } });
}

function awakenFx(r, el, ar) {
  const P = pal(el), s = Math.max(r.w, 56);
  flash(r.x, r.y, s * 1.1, P, 320, 0.8);
  ring(r.x, r.y, s * 0.2, s * 1.2, P, { dur: 560, width: 5 });
  ring(r.x, r.y, s * 0.1, s * 0.9, { ...P, c: '#ffe9a8' }, { dur: 640, width: 2.5, delay: 80, a: 0.7 });
  addShape({ dur: 520, draw(c, p) { // radiating rays
    c.translate(r.x, r.y); c.globalAlpha = 0.8 * (1 - p); c.strokeStyle = '#ffe9a8'; c.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = TAU * i / 12 + p * 0.4, r0 = s * (0.3 + 0.5 * easeOut(p)), r1 = r0 + s * 0.28 * (1 - p); c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); c.stroke(); }
  } });
  for (let i = 0; i < 12; i++) addParticle({ x: r.x + rnd(-r.w * 0.4, r.w * 0.4), y: r.y + rnd(0, r.h * 0.4), vx: rnd(-20, 20), vy: rnd(-150, -60), g: 0, drag: 0.5, life: rnd(560, 900), size: rnd(2, 4.5), rot: 0, vr: 0, shape: 'ember', color: '#ffe9a8', shrink: true });
  arenaPulse(ar, { g: '255,226,150' }, 0.7, 620);
}

function landFx(r, el, ar) {
  const P = pal(el);
  const by = r.y + r.h * 0.45;
  ring(r.x, by, r.w * 0.15, r.w * 0.8, P, { dur: 340, width: 3, a: 0.6, squash: 0.35 });
  for (let i = 0; i < 8; i++) {
    const dir = i % 2 ? 1 : -1;
    addParticle({ x: r.x + dir * rnd(r.w * 0.1, r.w * 0.4), y: by, vx: dir * rnd(40, 120), vy: rnd(-40, -10), g: 60, drag: 2.2, life: rnd(260, 480), size: rnd(3, 6), rot: 0, vr: 0, shape: 'dust', color: '#cdb98f', shrink: false });
  }
  arenaPulse(ar, P, 0.22, 380);
}

// ---------- shake ----------
function shake(root, amp, dur = 260) {
  if (!amp) return;
  const stage = root?.querySelector?.('.bt-stage');
  if (!stage || !stage.animate) return;
  if (shakeAnim) { try { shakeAnim.cancel(); } catch {} }
  const frames = [];
  for (let i = 0; i <= 8; i++) { const d = (1 - i / 8) * amp; frames.push({ translate: `${i ? (i % 2 ? d : -d) : 0}px ${i ? (i % 3 ? -d * 0.5 : d * 0.5) : 0}px` }); }
  frames.push({ translate: '0px 0px' });
  shakeAnim = stage.animate(frames, { duration: dur, easing: 'ease-out' });
  try { shakeAnim.playbackRate = speed; if (paused) shakeAnim.pause(); } catch {}
  const mine = shakeAnim;
  mine.onfinish = mine.oncancel = () => { if (shakeAnim === mine) shakeAnim = null; };
}

// ---------- entry point ----------
const hpDelta = list => (list ?? []).reduce((n, f) => { const m = /^(-?\d+) HP$/.exec(f.text); return m ? n + Number(m[1]) : n; }, 0);
const SHIELD_TEXT = /^(Guard!|Shield!)$/;

export function vfxPlay(root, frame) {
  if (!root || !frame || frame === lastFrame || reduced()) return;
  lastFrame = frame; // a redraw of the same frame must not replay its effects
  if (!ensureCanvas()) return;
  const unitEl = uid => uid ? root.querySelector(`.unit-cell[data-uid="${uid}"]`) : null;
  const cardEl = uid => unitEl(uid)?.querySelector('.card') ?? unitEl(uid);
  const el = frame.element ?? 'none', P = pal(el);

  const actorR = rectOf(cardEl(frame.actor));
  const actorAr = arenaOf(unitEl(frame.actor));
  const lanes = [rectOf(root.querySelector('.bar.me')), rectOf(root.querySelector('.bar.foe'))];
  const coreIdx = frame.core?.findIndex(n => n > 0) ?? -1;
  const coreR = coreIdx >= 0 ? lanes[coreIdx] : null;

  let strongest = 'light';
  const rank = { light: 0, mid: 1, heavy: 2 };
  const bump = t => { if (rank[t] > rank[strongest]) strongest = t; };
  const unitDirFrom = (r, from) => { const dx = from ? r.x - from.x : 0, dy = from ? r.y - from.y : 1; const L = Math.hypot(dx, dy) || 1; return { x: dx / L, y: dy / L }; };

  const isHit = frame.kind === 'attack' || frame.kind === 'core';
  const HIT_T = isHit ? 230 : 120;

  const isolatedLayer = Boolean(frame.studioLayers && frame.studioLayers !== 'all');

  // Phase 4: character recipes replace the generic effect for the same moment (never both).
  const kit = {
    at,
    addShape,
    addParticle,
    flash,
    ring,
    slash,
    trail,
    rnd,
    core: coreR,
    root,
    stageEl: root?.querySelector?.('.bt-stage') ?? null,
    cardEl,
    trackAnim: trackRecipeAnim,
    gl: { glPulse, glVignette, glImpactFlash },
  };
  const ran = planRecipes(frame).filter(e => runRecipe(kit, e, uid => rectOf(cardEl(uid))));
  const ids = new Set(ran.map(e => e.id));
  const ownAttack = isolatedLayer || ran.some(e => ['keenNose', 'spinningSlash', 'hollowPurple', 'shadowArmy', 'nail', 'bombSpark', 'thermal', 'fist', 'blackFlash', 'dogs', 'odmCut', 'charge', 'getsuga', 'rikka', 'cloud', 'boogie', 'rampage', 'strategy', 'chakraPunch', 'explodingBlood', 'chainsawSlash', 'bloodHammer', 'huntersShot', 'sixfoldThunder', 'cleaveSlash', 'nozarashiCleave', 'sandCoffinCrush', 'counterKick', 'insectDragonfly', 'jinkiStrike', 'guildSlash', 'amaterasu', 'crimsonBlade', 'quakeOfLight', 'assistaff', 'kaijuPunch', 'hakuren', 'zabimaruLash', 'aizenStrike', 'inosukeStrike', 'inosukeCharge'].includes(e.id));
  const ownDebuff = new Set(ran.flatMap(e => e.owns ?? []));
  const koOwn = new Set(ran.filter(e => e.ko && ['rukiaHit', 'renjiHit', 'aizenHit', 'inosukeHit'].includes(e.id)).map(e => e.actor));
  const ownHits = ownAttack || ids.has('blitz');
  const guarded = ran.filter(e => e.attacker).map(e => e.actor);
  const covered = new Set(ran.flatMap(e => {
    if (['curse', 'backlash', 'blastoff', 'iceBarrier', 'parry', 'bladeBlock', 'santen', 'blur', 'furyHit', 'steamVent', 'terrifiedFlight', 'butterflyStep', 'honorParry', 'chaParry', 'staffParry', 'frostWall', 'zabimaruParry', 'kyokaSwap', 'inosukeParry', 'staffStance', 'carapaceStance', 'shirayukiStance', 'zabimaruStance', 'aizenStance', 'inosukeStance'].includes(e.id)) {
      return [e.attacker, ...(e.others ?? [])];
    }
    if (['sawCounter', 'sawBlock', 'dismantleDeflect', 'reiatsuCrush', 'sandArmorAbsorb', 'crystalCocoon', 'glovesDeflect', 'heavyPlateBlock', 'loyalShield', 'yataMirror', 'honorParry', 'chaParry'].includes(e.id)) return [e.actor, e.attacker, ...(e.others ?? [])];
    return [];
  }));
  const ownShield = ran.filter(e => ['waterGuard', 'hinokami', 'odmGuard', 'infinity', 'fuseGuard', 'iceGuard', 'yujiGuard', 'nueGuard', 'wireGuard', 'titanGuard', 'ichigoGuard', 'mendGuard', 'makiGuard', 'todoGuard', 'erenGuard', 'arminGuard', 'sakuraGuard', 'nezukoGuard', 'chainsawArms', 'bloodGuard', 'forageGuard', 'thunderGuard', 'dismantleGuard', 'reiatsuGuard', 'sandArmorStance', 'crystalStance', 'butterflyGuard', 'glovesGuardStance', 'heavyPlateStance', 'susanoo', 'knightGuard', 'swordDancer'].includes(e.id)).map(e => e.actor);
  const ownLanding = isolatedLayer || ids.has('blitz') || ids.has('unlimitedVoid') || ids.has('glacier') || ids.has('garden') || ids.has('hundredHealings') || ids.has('bloodArmorPlay') || ids.has('huntersPath') || ids.has('sleepingThunder') || ids.has('thunderDash') || ids.has('absoluteDefense') || ids.has('titanScream') || ids.has('giversTouch') || ids.has('knightEntrance') || ids.has('manaSense');

  // 1) Attack start: wind-up at attacker, travelling trail toward the target (or Core bar).
  const targetR = frame.kind === 'core' ? coreR : rectOf(cardEl(frame.target));
  if (isHit && actorR && !ownAttack) {
    windup(actorR.x, actorR.y, Math.max(actorR.w, 56) * 0.7, P);
    if (targetR) at(30, () => {
      trail(actorR, targetR, P, { dur: HIT_T - 40, width: el === 'Volt' ? 5 : 7, el });
      if (el === 'Inferno' || el === 'Terra') for (let i = 0; i < 5; i++) at(i * 28, () => { const t = (i + 1) / 6; addParticle({ x: actorR.x + (targetR.x - actorR.x) * t * t, y: actorR.y + (targetR.y - actorR.y) * t * t, vx: rnd(-30, 30), vy: rnd(-40, 10), g: 0, drag: 2, life: 320, size: rnd(2, 4), rot: 0, vr: 0, shape: 'ember', color: pal(el).c, shrink: true }); });
    });
  }

  // 2) Per-unit feedback from the frame's fx lists.
  const done = new Set();
  const entries = Object.entries(frame.fx ?? {});
  for (const [uid, list] of entries) {
    const r = rectOf(cardEl(uid));
    if (!r) continue;
    const ar = arenaOf(unitEl(uid));
    const dmg = -Math.min(0, hpDelta(list));
    const ko = list.some(f => f.kind === 'ko');
    const dir = unitDirFrom(r, uid === frame.target ? actorR : (actorR ?? null));
    const elemHere = el;

    if (frame.transforms?.includes(uid) && !ids.has('titanForm') && !ids.has('pullCord') && !ids.has('eyepatchUnleash') && !isolatedLayer) { done.add(uid); at(100, () => awakenFx(r, elemHere, ar)); bump('mid'); }
    if (dmg > 0 || ko) {
      const tier = ko ? 'heavy' : tierOf(dmg, false);
      bump(tier); done.add(uid + ':hit');
      if (!ownHits && !covered.has(Number(uid))) at(HIT_T, () => impact(r, elemHere, tier, dir, ar));
      if (ko && !isolatedLayer && !koOwn.has(Number(uid))) at(isHit ? 680 : 450, () => destroy(r, elemHere, ar, ownHits));
    }
    if (!isolatedLayer && list.some(f => f.kind === 'heal' && / HP$/.test(f.text))) at(150, () => healFx(r));
    if (!isolatedLayer && (list.some(f => f.kind === 'heal' && / ATK$/.test(f.text)) || list.some(f => f.kind === 'buff' && !SHIELD_TEXT.test(f.text)))) if (!(ids.has('hinokami') && uid === frame.actor)) at(150, () => buffFx(r));
    if (!isolatedLayer && list.some(f => f.kind === 'buff' && SHIELD_TEXT.test(f.text))) if (!ownShield.includes(uid)) at(100, () => shieldFx(r, el));
    if (!isolatedLayer && !(ids.has('amaterasu') && Number(uid) === frame.target) && !ownDebuff.has(Number(uid)) && list.some(f => f.kind === 'debuff' || (f.kind === 'hurt' && !/ HP$/.test(f.text)))) at(HIT_T, () => debuffFx(r, ar));
    if (!isolatedLayer && list.some(f => f.kind === 'move' && f.text === 'Enters')) if (!(ownLanding && uid === frame.actor)) at(260, () => landFx(r, elemHere, ar));
  }

  // A connected attack that changed nothing visible (blocked / 0 damage) still gets a light hit.
  if (!isolatedLayer && frame.kind === 'attack' && targetR && !done.has(frame.target + ':hit') && !ownAttack && !guarded.includes(frame.target)) at(HIT_T, () => impact(targetR, el, 'light', unitDirFrom(targetR, actorR), arenaOf(unitEl(frame.target))));

  // 3) Actor-only feedback with no unit fx entry: guard shield, landing on play, core strike.
  if (!isolatedLayer && frame.kind === 'defend' && actorR && !(frame.fx?.[frame.actor] ?? []).some(f => SHIELD_TEXT.test(f.text)) && !ownShield.includes(frame.actor)) at(80, () => shieldFx(actorR, el));
  if (!isolatedLayer && frame.kind === 'play' && actorR && !(frame.fx?.[frame.actor] ?? []).some(f => f.text === 'Enters') && !ownLanding) at(280, () => landFx(actorR, el, actorAr));
  if (!isolatedLayer && frame.kind === 'move' && actorR && !ownLanding) at(260, () => landFx(actorR, el, actorAr));

  // 4) Core hit: impact on the Core bar, edge flash, strong shake.
  if (coreR && !isolatedLayer) {
    const n = frame.core[coreIdx];
    const tier = n >= 6 ? 'heavy' : 'mid';
    bump(tier);
    const dir = unitDirFrom(coreR, actorR);
    at(HIT_T, () => {
      if (!ownAttack) impact(coreR, el, tier, dir, null);
      vignette(coreIdx === 0 ? '255,60,70' : P.g, tier === 'heavy' ? 0.5 : 0.3);
    });
  }

  // 5) Screen shake scaled by importance, timed to the first impact.
  const amp = TIER[strongest].shake;
  const hitsLand = coreR || entries.some(([, l]) => hpDelta(l) < 0 || l.some(f => f.kind === 'ko'));
  if (amp && hitsLand && !isolatedLayer) at(HIT_T, () => shake(root, amp, strongest === 'heavy' ? 300 : 200));

  if (timeline.length || shapes.length || particles.length) startLoop();
  else if (!glIsActive() && !recipeAnims.size) stopLoop(false);
}
