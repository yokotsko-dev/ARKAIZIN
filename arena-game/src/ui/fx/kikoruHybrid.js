// Kikoru Shinomiya — Numbers Weapon 4 / 94% Combat Suit Hybrid Choreography
// Visual identity: explosive, physical, fast. Where Mina holds still and aims, Kikoru is already gone.
//   A) Baked cel sheet (ink-outlined slam burst: starburst, cracked ground slabs, lime kinetic ring)
//   B) Procedural Canvas 2D (suit-capacitor filaments, accelerating dash with card afterimages, a weighty axe with
//      tapered crescent smear, ground fractures, rock chunks, guard-shatter glass, arena-wide axe shockwave, thruster dive)
//   C) GPU post-FX (kinetic distortion, impact flash) and WAAPI direction (crouch/leap/slam keyframes, decoy sidestep, camera)
// Palette: acid-lime suit energy + white-hot edges + magenta kinetic accents over deep violet ink (nothing like Mina's cold steel/amber).

const TAU = Math.PI * 2;
const HIT = 235;
const LIME = [182, 255, 60];
const WHITE = [250, 255, 236];
const MAG = [255, 61, 139];
const DEEP = [92, 38, 168];
const INK = '#12081c';
const METAL = '#cfd2e0';

const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const easeIn = p => clamp(p) ** 2.2;
const lerp = (a, b, u) => a + (b - a) * u;
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const size = r => Math.min(124, Math.max(r.w, 60));
const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;

// ---------------------------------------------------------------------------
// Cel sheet: slam burst
// ---------------------------------------------------------------------------
let SLAM;
function bakeSlam() {
  if (SLAM !== undefined) return SLAM;
  SLAM = null;
  if (typeof document === 'undefined') return SLAM;
  const fw = 300, fh = 300, n = 9, ox = 150, oy = 170;
  const cv = document.createElement('canvas');
  cv.width = fw * n; cv.height = fh;
  const c = cv.getContext('2d');
  if (!c || typeof c.createRadialGradient !== 'function') return SLAM;
  let seed = 9;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let f = 0; f < n; f++) {
    const p = f / (n - 1);
    c.save(); c.translate(f * fw + ox, oy); c.lineJoin = 'round'; c.lineCap = 'round';
    const grow = 1 - (1 - Math.min(1, p * 2.4)) ** 3, fade = 1 - clamp((p - 0.35) / 0.65);
    // kinetic starburst (jagged, ink-outlined, cel look)
    if (fade > 0.03) {
      const spikes = 14, r1 = (34 + 96 * grow) * (0.5 + fade * 0.5), r0 = r1 * 0.42;
      c.beginPath();
      for (let i = 0; i < spikes * 2; i++) { const a = (i / (spikes * 2)) * TAU, r = i % 2 ? r0 * (0.8 + R() * 0.4) : r1 * (0.7 + R() * 0.5); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.78); }
      c.closePath(); c.strokeStyle = INK; c.lineWidth = 6; c.stroke();
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r1);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#e8ff9a'); g.addColorStop(0.75, '#9be32a'); g.addColorStop(1, '#3f8f1a');
      c.fillStyle = g; c.fill();
      c.beginPath(); c.arc(0, 0, r0 * 0.55, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.95)'; c.fill();
    }
    // magenta kinetic rim ring
    c.globalAlpha = fade; c.strokeStyle = '#ff3d8b'; c.lineWidth = 7 * (1 - p * 0.7);
    c.beginPath(); c.ellipse(0, 20, 30 + 110 * grow, (30 + 110 * grow) * 0.42, 0, 0, TAU); c.stroke();
    c.strokeStyle = '#faffec'; c.lineWidth = 2.2; c.stroke();
    c.globalAlpha = 1;
    // cracked ground slabs thrown up (cel-shaded polygons)
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI + (R() - 0.5) * 0.2, d = 24 + grow * (60 + R() * 54), lift = Math.sin(p * Math.PI) * (26 + R() * 36);
      const x = Math.cos(a) * d, y = 24 + Math.sin(a) * d * 0.28 - lift, w = 10 + R() * 12;
      c.save(); c.translate(x, y); c.rotate((R() - 0.5) * 2 + p * 2); c.globalAlpha = 1 - clamp((p - 0.7) / 0.3);
      c.beginPath(); c.moveTo(-w, -w * 0.5); c.lineTo(w * 0.8, -w * 0.7); c.lineTo(w, w * 0.4); c.lineTo(-w * 0.3, w * 0.7); c.closePath();
      c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); c.fillStyle = '#4a3a66'; c.fill();
      c.beginPath(); c.moveTo(-w, -w * 0.5); c.lineTo(w * 0.8, -w * 0.7); c.lineTo(w * 0.7, -w * 0.3); c.lineTo(-w * 0.8, -w * 0.1); c.closePath();
      c.fillStyle = '#b6ff3c'; c.globalAlpha *= 0.85; c.fill();
      c.restore();
    }
    c.restore();
  }
  SLAM = { canvas: cv, fw, fh, frames: n, ox, oy };
  return SLAM;
}

function slamSeq(k, x, y, { scale = 1, delay = 0, dur = 420 } = {}) {
  k.addShape({
    dur, delay,
    draw(c, p) {
      const sh = bakeSlam();
      if (!sh || !c?.drawImage) return;
      const idx = Math.min(sh.frames - 1, Math.floor(p * sh.frames));
      c.save();
      c.globalAlpha *= p > 0.85 ? (1 - p) / 0.15 : 1;
      c.translate(x, y);
      c.drawImage(sh.canvas, idx * sh.fw, 0, sh.fw, sh.fh, -sh.ox * scale, -sh.oy * scale, sh.fw * scale, sh.fh * scale);
      c.restore();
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

function camera(k, pt, { zoom = 1.05, dur = 900, delay = 0, shakeAmp = 9 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const px = Math.max(-0.5, Math.min(0.5, (sr.left + sr.width / 2 - pt.x) / sr.width)) * 28;
  const py = Math.max(-0.5, Math.min(0.5, (sr.top + sr.height / 2 - pt.y) / sr.height)) * 20;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(px * 0.3).toFixed(1)}px, ${(py * 0.3).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.35).toFixed(4)}) rotate(-0.4deg)`, offset: 0.12 },
    { transform: `translate3d(${(px + shakeAmp).toFixed(1)}px, ${(py + shakeAmp * 0.8).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(0.8deg)`, offset: 0.22 },
    { transform: `translate3d(${(px - shakeAmp * 0.9).toFixed(1)}px, ${(py - shakeAmp * 0.6).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(-0.6deg)`, offset: 0.3 },
    { transform: `translate3d(${(px + shakeAmp * 0.4).toFixed(1)}px, ${(py + shakeAmp * 0.3).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.38 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run); else run();
}

function silhouette(c, x, y, w, h, col, a) {
  c.fillStyle = rgba(col, a); c.strokeStyle = rgba(WHITE, a * 0.9); c.lineWidth = 1.6;
  c.beginPath();
  if (c.roundRect) c.roundRect(x - w / 2, y - h / 2, w, h, 9); else c.rect(x - w / 2, y - h / 2, w, h);
  c.fill(); c.stroke();
}

// Heavy bearded axe: pole spike, broad crescent blade with a lime-lit cutting edge. Drawn at angle `ang` from pivot, reach `len`.
function axe(c, px, py, ang, len, alpha = 1) {
  const s = len * 0.6;
  c.save(); c.translate(px, py); c.rotate(ang); c.globalAlpha *= alpha;
  c.lineCap = c.lineJoin = 'round';
  // haft with grip wraps
  c.strokeStyle = INK; c.lineWidth = 13; c.beginPath(); c.moveTo(-len * 0.2, 0); c.lineTo(len * 0.72, 0); c.stroke();
  c.strokeStyle = '#5b5f7a'; c.lineWidth = 8; c.stroke();
  c.strokeStyle = rgba(LIME, 0.95); c.lineWidth = 1.8; c.beginPath(); c.moveTo(len * 0.04, -2.4); c.lineTo(len * 0.58, -2.4); c.stroke();
  c.strokeStyle = INK; c.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) { const x = -len * 0.14 + i * len * 0.07; c.beginPath(); c.moveTo(x, -4); c.lineTo(x + 5, 4); c.stroke(); }
  // pole spike behind the blade
  c.beginPath(); c.moveTo(len * 0.56, -6); c.lineTo(len * 0.46, -s * 0.16); c.lineTo(len * 0.62, -2); c.closePath();
  c.fillStyle = METAL; c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.fill();
  // crescent blade
  const blade = () => {
    c.beginPath(); c.moveTo(len * 0.58, -8);
    c.quadraticCurveTo(len * 0.6, -s * 0.9, len * 0.78, -s * 1.12);
    c.bezierCurveTo(len * 1.3, -s * 0.8, len * 1.3, s * 0.8, len * 0.78, s * 1.04);
    c.quadraticCurveTo(len * 0.6, s * 0.82, len * 0.58, 8); c.closePath();
  };
  blade(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke();
  const g = c.createLinearGradient(len * 0.6, -s, len * 1.2, s * 0.6);
  g.addColorStop(0, '#fbfcff'); g.addColorStop(0.45, METAL); g.addColorStop(1, '#5d6288');
  c.fillStyle = g; c.fill();
  // inner bevel line (reads as a forged ridge, not an eye)
  c.beginPath(); c.moveTo(len * 0.66, -s * 0.62); c.quadraticCurveTo(len * 1.02, -s * 0.32, len * 1.02, 0); c.quadraticCurveTo(len * 1.02, s * 0.32, len * 0.66, s * 0.6);
  c.strokeStyle = 'rgba(60,56,110,0.8)'; c.lineWidth = 3; c.stroke();
  // glowing cutting edge
  c.beginPath(); c.moveTo(len * 0.78, -s * 1.12); c.bezierCurveTo(len * 1.3, -s * 0.8, len * 1.3, s * 0.8, len * 0.78, s * 1.04);
  c.strokeStyle = rgba(LIME, 1); c.lineWidth = 4.4; c.stroke(); c.strokeStyle = rgba(WHITE, 0.95); c.lineWidth = 1.4; c.stroke();
  c.restore();
}

// Tapered crescent smear between two angles around a pivot (thickest at the leading edge).
function smear(c, px, py, a0, a1, rOut, rIn, alpha) {
  const N = 16;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, f = u1 ** 1.7;
    const A = lerp(a0, a1, u0), B = lerp(a0, a1, u1);
    const ri = lerp(rOut, rIn, 1 - f * 0.9);
    c.beginPath();
    c.arc(px, py, rOut, A, B); c.arc(px, py, ri, B, A, true); c.closePath();
    for (const [col, k2] of [[MAG, 1], [LIME, 0.82], [WHITE, 0.5]]) {
      c.fillStyle = rgba(col, alpha * f * (k2 === 1 ? 0.55 : 0.85));
      c.save(); c.translate(px, py); c.scale(k2, k2); c.translate(-px, -py); c.fill(); c.restore();
    }
  }
}

function fracture(k, x, gy, R, { delay = 0 } = {}) {
  const sd = k.rnd(0, 6);
  shape(k, 1000, delay, (c, p) => {
    const q = ease(Math.min(1, p * 7)), fade = p < 0.5 ? 1 : 1 - (p - 0.5) / 0.5;
    c.globalAlpha = fade;
    const g = c.createRadialGradient(x, gy, 0, x, gy, R * q);
    g.addColorStop(0, 'rgba(10,4,20,0.85)'); g.addColorStop(1, 'rgba(10,4,20,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, gy, R * q, R * q * 0.4, 0, 0, TAU); c.fill();
    for (let i = 0; i < 9; i++) {
      const a = sd + (i / 9) * TAU, pts = [];
      for (let j = 0; j <= 4; j++) { const rr = R * q * (j / 4) * (0.95 + 0.08 * Math.sin(i * 3 + j * 2)), w = Math.sin(i * 5 + j * 7) * 0.14; pts.push([x + Math.cos(a + w) * rr, gy + Math.sin(a + w) * rr * 0.4]); }
      c.beginPath(); pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py)));
      c.strokeStyle = INK; c.lineWidth = 5; c.stroke();
      c.strokeStyle = rgba(LIME, 0.95); c.lineWidth = 2.2; c.stroke();
    }
  });
}

function chunks(k, x, y, gy, n, { delay = 0, power = 1 } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < n; i++) {
      const a = k.rnd(-Math.PI * 0.95, -Math.PI * 0.05), sp = k.rnd(170, 430) * power;
      k.addParticle({ x: x + k.rnd(-24, 24), y: gy - 4, vx: Math.cos(a) * sp * 0.8, vy: Math.sin(a) * sp, g: 920, drag: 0.9, life: k.rnd(620, 1000), size: k.rnd(6, 13), rot: k.rnd(0, 6), vr: k.rnd(-12, 12), shape: 'shard', color: i % 3 === 0 ? '#b6ff3c' : i % 2 ? '#4a3a66' : '#8a7ab0', floorY: gy + 4, bounce: 0.38, shrink: true });
    }
    for (let i = 0; i < 12; i++) {
      const a = k.rnd(0, TAU), sp = k.rnd(220, 520) * power;
      k.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, g: 120, drag: 2.1, life: k.rnd(200, 360), size: k.rnd(6, 12), rot: a, vr: 0, shape: 'spark', color: i % 2 ? '#e8ff9a' : '#ff7fb5', shrink: true });
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      k.addParticle({ x, y: gy, vx: Math.cos(a) * k.rnd(150, 300), vy: Math.sin(a) * 40, g: 0, drag: 2.3, life: k.rnd(500, 820), size: k.rnd(8, 15), rot: 0, vr: 0, shape: 'dust', color: '#6d5c93', alpha: 0.6 });
    }
  });
}

// Kinetic pressure: vertical dome ring plus flat ground ring, both hard-edged.
function domeRing(k, x, y, gy, R, { delay = 0, dur = 520 } = {}) {
  shape(k, dur, delay, (c, p) => {
    const q = ease(p), a = (1 - p) ** 1.2;
    c.globalAlpha = a; c.lineWidth = 7 * (1 - p) + 1;
    c.strokeStyle = INK; c.beginPath(); c.arc(x, y, R * q, 0, TAU); c.stroke();
    c.strokeStyle = rgba(LIME, 1); c.lineWidth = 4.4 * (1 - p) + 0.8; c.stroke();
    c.strokeStyle = rgba(MAG, 0.9); c.lineWidth = 2; c.beginPath(); c.ellipse(x, gy, R * q * 1.25, R * q * 0.42, 0, 0, TAU); c.stroke();
  });
}

// Shared "something very heavy just landed" composition.
function slam(k, t, e, { delay = HIT, power = 1, glImpact = true, guard = false } = {}) {
  const s = size(t) * power, gy = t.y + t.h * 0.48;
  if (hasLayer(e, 'cel')) slamSeq(k, t.x, t.y + t.h * 0.15, { scale: (s / 150) * 0.88, delay, dur: 440 });
  if (hasLayer(e, 'procedural')) {
    shape(k, 120, delay, (c, p) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.5; glow(c, t.x, t.y, s * 1.0, LIME, 0.9); glow(c, t.x, t.y, s * 0.45, WHITE, 0.9); });
    domeRing(k, t.x, t.y, gy, s * 1.5, { delay });
    fracture(k, t.x, gy, s * 1.3, { delay: delay + 10 });
    chunks(k, t.x, t.y, gy, Math.round(14 * power + 6), { delay, power });
    if (guard) {
      k.at(delay, () => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + k.rnd(-0.1, 0.1), sp = k.rnd(180, 420); k.addParticle({ x: t.x, y: t.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 340, drag: 1.4, life: k.rnd(420, 760), size: k.rnd(5, 11), rot: a, vr: k.rnd(-12, 12), shape: 'shard', color: i % 2 ? '#e8f4ff' : '#9fd8ff', shrink: true }); } });
      shape(k, 300, delay, (c, p) => { // the guard's hexagon cracks and bursts open
        const R = s * (0.55 + ease(p) * 0.7); c.globalAlpha = (1 - p) ** 1.1; c.strokeStyle = rgba(WHITE, 1); c.lineWidth = 2.6;
        c.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU; const x = t.x + Math.cos(a) * R, y = t.y + Math.sin(a) * R * 0.92; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(t.x + Math.cos(a) * R * 0.3, t.y + Math.sin(a) * R * 0.28); c.lineTo(t.x + Math.cos(a) * R, t.y + Math.sin(a) * R * 0.92); c.stroke(); }
      });
    }
  }
  if (glImpact && hasLayer(e, 'gpu') && k.gl) {
    k.at(Math.max(0, delay - 12), () => k.gl.glImpactFlash({ dur: 100, strength: Math.min(1, 0.7 + power * 0.25), color: [0.82, 1.0, 0.5] }));
    k.at(delay, () => k.gl.glPulse(t.x, t.y, { dur: 520, radius: 0.28 * power, thickness: 0.04, chroma: 0.026, intensity: 1.2, kind: 2, color: [0.7, 1.0, 0.24] }));
  }
}

// Suit capacitor gauge: three cells around the base of the card, filled by stored energy (0..24).
function gauge(k, a, stored, { delay = 0, dur = 700, pulse = 0 } = {}) {
  const fill = clamp(stored / 24) * 3;
  shape(k, dur, delay, (c, p, ms) => {
    c.globalAlpha = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
    const R = size(a) * 0.62, cy = a.y + a.h * 0.38;
    for (let i = 0; i < 3; i++) {
      const A0 = Math.PI * (0.12 + i * 0.29), A1 = A0 + Math.PI * 0.25, on = clamp(fill - i);
      c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.ellipse(a.x, cy, R, R * 0.42, 0, A0, A1); c.stroke();
      c.strokeStyle = 'rgba(130,110,190,0.95)'; c.lineWidth = 5; c.stroke();
      if (on > 0) {
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = rgba(LIME, 0.5 + 0.5 * on * (0.8 + 0.2 * Math.sin(ms * 0.03 + i + pulse))); c.lineWidth = 4.5;
        c.beginPath(); c.ellipse(a.x, cy, R, R * 0.42, 0, A0, lerp(A0, A1, on)); c.stroke();
        c.globalCompositeOperation = 'source-over';
      }
    }
  });
}

// ---------------------------------------------------------------------------
// PLANNER — mirrors engine rules; presentation only.
// ---------------------------------------------------------------------------
export function planKikoru(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });
  const who = actor?.characterId, kind = frame?.kind;
  const home = u => u.home?.[1] === 'airstrike' && frame.state?.arenas?.[u.arena]?.anime === u.anime;

  // Numbers Weapon 4: stored energy released, guard shattered, second foe cleaved; a Tachikawa kill sends the axe shockwave across the arena.
  if ((kind === 'attack' && target || kind === 'core') && who === 'kikoru') {
    const hit = units.filter(u => u.side !== actor.side && u.uid !== target?.uid && lost(u.uid)).map(u => u.uid);
    const charge = clamp((actor.stored ?? 0) / 24);
    if (kind === 'attack') add('kikoruAxeStrike', actor, { target: target.uid, others: hit, charge, guardBreak: !!target.defending, wave: ko(target.uid) && home(actor) });
    else add('kikoruAxeStrike', actor, { core: true, others: [], charge, guardBreak: false, wave: false });
  }

  // Flight suit: every move charges the suit (+8) and dives onto the strongest foe.
  if (kind === 'move' && who === 'kikoru') {
    const hit = units.filter(u => u.side !== actor.side && u.arena === actor.arena && lost(u.uid)).map(u => u.uid);
    add('kikoruDive', actor, { to: hit[0], others: [], stored: actor.stored ?? 8 });
  }

  // 94% Combat Suit stance.
  if (kind === 'defend' && who === 'kikoru') add('kikoruCapacitor', actor, { stored: actor.stored ?? 0 });

  // Guarded Kikoru struck: she slips the blow, the suit drinks it, and she reverses.
  if (kind === 'attack' && actor && target?.characterId === 'kikoru' && target.defending && !ko(target.uid)) {
    add('kikoruCounter', target, { attacker: actor.uid, stored: target.stored ?? 0 });
  }
  return out;
}

// ---------------------------------------------------------------------------
// CHOREOGRAPHY
// ---------------------------------------------------------------------------
export const KIKORU = {
  // 1) NUMBERS WEAPON 4: charge filaments -> accelerating dash with afterimages -> overhead axe -> ground-breaking slam
  kikoruAxeStrike(k, a, t, e, more) {
    const dx = t.x - a.x, dy = t.y - a.y, dist = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx), ux = dx / dist, uy = dy / dist;
    const reach = e.core ? 0.5 : 0.6, charge = e.charge ?? 0, pw = 1 + charge * 0.35 + (e.guardBreak ? 0.1 : 0);
    const P = { x: a.x + dx * reach, y: a.y + dy * reach + 4 };
    const len = Math.max(78, Math.min(150, Math.hypot(t.x - P.x, t.y - P.y) / 1.05));
    const side = ux >= 0 ? 1 : -1, A1 = ang, A0 = ang - side * Math.PI * 1.15;

    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor), tCard = !e.core ? k.cardEl?.(e.target) : null;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)', easing: 'cubic-bezier(.3,.7,.4,1)' },
        { transform: `translate3d(${(-ux * 9).toFixed(1)}px, 7px, 0) scale(1.08, 0.88) rotate(${(-side * 5).toFixed(0)}deg)`, offset: 0.1, easing: 'cubic-bezier(.65,0,.95,.5)' },
        { transform: `translate3d(${(dx * reach * 0.9).toFixed(1)}px, ${(dy * reach * 0.9 - 40).toFixed(1)}px, 0) scale(0.93, 1.14) rotate(${(side * 9).toFixed(0)}deg)`, offset: 0.24, easing: 'cubic-bezier(.2,.5,.3,1)' },
        { transform: `translate3d(${(dx * reach).toFixed(1)}px, ${(dy * reach + 4).toFixed(1)}px, 0) scale(1.14, 0.86) rotate(${(side * 6).toFixed(0)}deg)`, offset: 0.31, easing: 'ease-out' },
        { transform: `translate3d(${(dx * reach - ux * 3).toFixed(1)}px, ${(dy * reach).toFixed(1)}px, 0) scale(1.02, 0.99)`, offset: 0.5, easing: 'cubic-bezier(.3,.6,.3,1)' },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 780 });
      if (tCard) k.at(HIT - 8, () => animEl(k, tCard, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(ux * 16).toFixed(1)}px, ${(uy * 14 + 4).toFixed(1)}px, 0) scale(1.06, 0.88) rotate(${(side * 7).toFixed(0)}deg)`, offset: 0.15 },
        { transform: `translate3d(${(ux * 5).toFixed(1)}px, 0, 0) scale(0.98, 1.02)`, offset: 0.4 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 480, easing: 'ease-out' }));
      camera(k, t, { zoom: 1.05 + charge * 0.01, dur: 920, delay: HIT - 30, shakeAmp: 9 + charge * 4 });
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 860, strength: 0.66, color: [0.06, 0.02, 0.14] });
      k.gl.glPulse(a.x, a.y, { dur: 260, radius: 0.15, thickness: 0.026, chroma: 0.018, intensity: 0.9, kind: 1, color: [0.72, 1.0, 0.24] });
      k.at(120, () => k.gl.glPulse(P.x, P.y, { dur: 220, radius: 0.12, thickness: 0.02, chroma: 0.02, intensity: 0.85, kind: 1, color: [1.0, 0.24, 0.55] }));
    }

    if (hasLayer(e, 'procedural')) {
      // suit-capacitor filaments streaming up the body (brighter with stored energy)
      shape(k, 130, 0, (c, p) => {
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) * (0.6 + charge * 0.4);
        for (let i = 0; i < 9; i++) {
          const x = a.x + (i / 8 - 0.5) * a.w * 1.1, off = (p * 1.6 + i * 0.17) % 1, y0 = a.y + a.h * 0.5 - off * a.h * 1.05;
          c.strokeStyle = rgba(i % 3 ? LIME : WHITE, 0.95); c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + (i % 2 ? 3 : -3), y0 - 22 - charge * 16); c.stroke();
        }
        glow(c, a.x, a.y + a.h * 0.1, size(a) * 0.9, LIME, 0.28 + charge * 0.2);
      });
      // afterimages along the dash, pulled from the same arc the card follows
      const along = ms => {
        const u = clamp((ms - 76) / 160), f = u < 0.75 ? easeIn(u / 0.75) * 0.9 : 0.9 + (u - 0.75) / 0.25 * 0.1;
        return { x: a.x + dx * reach * f, y: a.y + dy * reach * f - 40 * Math.sin(Math.PI * Math.min(1, u * 1.1)) + 4 * (u >= 1) };
      };
      shape(k, 420, 0, (c, p, ms) => {
        if (ms < 80) return;
        c.globalCompositeOperation = 'lighter';
        for (let j = 1; j <= 5; j++) {
          const lag = j * 26, pos = along(Math.min(ms - lag, 236)); if (ms - lag < 76) continue;
          const fade = ms > 260 ? 1 - clamp((ms - 260) / 150) : 1;
          silhouette(c, pos.x, pos.y, a.w * 0.96, a.h * 0.96, j % 2 ? LIME : MAG, 0.34 * (1 - j / 6) * fade);
        }
        // speed lines ripped along the heading
        if (ms < 260) {
          c.strokeStyle = rgba(WHITE, 0.8); c.lineWidth = 1.6;
          for (let i = 0; i < 10; i++) {
            const o = (i - 4.5) * 11, hd = along(ms), L = 60 + (i % 3) * 36;
            c.globalAlpha = 0.65 * (1 - i / 14);
            c.beginPath(); c.moveTo(hd.x - uy * o - ux * 12, hd.y + ux * o - uy * 12); c.lineTo(hd.x - uy * o - ux * L, hd.y + ux * o - uy * L); c.stroke();
          }
        }
      });
      // the axe: slow wind-up over the head, explosive drop; thick crescent smear behind the blade
      shape(k, 220, 78, (c, p) => {
        const w = easeIn(p), ang1 = lerp(A0, A1, w), ghost = 0.5 * Math.min(1, p * 3);
        c.globalCompositeOperation = 'lighter';
        smear(c, P.x, P.y, lerp(A0, A1, easeIn(Math.max(0, p - 0.32))), ang1, len * 1.12, len * 0.5, ghost + 0.35);
        c.globalCompositeOperation = 'source-over';
        for (let j = 3; j >= 1; j--) axe(c, P.x, P.y, lerp(A0, A1, easeIn(Math.max(0, p - j * 0.07))), len, 0.2 * (4 - j) / 3);
        axe(c, P.x, P.y, ang1, len, 1);
      });
      // axe stays planted a beat, then lifts away as the impact settles
      shape(k, 260, HIT, (c, p) => { axe(c, P.x, P.y, A1 + side * 0.04 * Math.sin(p * 18) * (1 - p), len, (1 - clamp((p - 0.4) / 0.6))); });
    }

    slam(k, t, e, { delay: HIT, power: pw, guard: !!e.guardBreak });

    // charged release: suit energy bursts out through the blade edge
    if (charge > 0 && hasLayer(e, 'procedural')) {
      shape(k, 420, HIT, (c, p) => {
        const q = ease(p), R = size(t) * (0.8 + q * 1.8);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.3 * charge;
        c.strokeStyle = rgba(LIME, 1); c.lineWidth = 5 * (1 - p) + 1;
        for (let i = 0; i < 8; i++) { const A = ang + (i - 3.5) * 0.28; c.beginPath(); c.moveTo(t.x + Math.cos(A) * R * 0.3, t.y + Math.sin(A) * R * 0.3); c.lineTo(t.x + Math.cos(A) * R, t.y + Math.sin(A) * R); c.stroke(); }
      });
    }

    // cleave: the blade's wake slashes through the next foe (8 + half the released energy)
    (more.others ?? []).forEach((r, i) => {
      const d = HIT + 70 + i * 60;
      if (hasLayer(e, 'procedural')) shape(k, 260, d - 40, (c, p) => {
        const q = ease(p * 1.5), x0 = t.x, y0 = t.y, x1 = lerp(x0, r.x, q), y1 = lerp(y0, r.y, q);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - clamp((p - 0.6) / 0.4);
        for (const [col, lw] of [[MAG, 12], [LIME, 6], [WHITE, 2]]) { c.strokeStyle = rgba(col, 0.9); c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      });
      slam(k, r, e, { delay: d + 30, power: 0.62 + charge * 0.2, glImpact: false });
    });

    // Tachikawa shockwave (kill at home): the axe's pressure front tears across the whole arena
    if (e.wave && hasLayer(e, 'procedural')) {
      const gy = t.y + t.h * 0.48;
      shape(k, 640, HIT + 90, (c, p) => {
        const q = ease(p), W = 520 * q;
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.1;
        for (const s2 of [-1, 1]) {
          const x = t.x + s2 * W;
          c.strokeStyle = INK; c.lineWidth = 12 * (1 - p) + 2; c.beginPath(); c.ellipse(x, gy - 18, 16 + 20 * q, 70, 0, -Math.PI / 2, Math.PI / 2, s2 < 0); c.stroke();
          c.strokeStyle = rgba(LIME, 1); c.lineWidth = 6 * (1 - p) + 1; c.stroke();
          c.strokeStyle = rgba(WHITE, 0.9); c.lineWidth = 1.6; c.stroke();
        }
        c.strokeStyle = rgba(MAG, 0.6); c.lineWidth = 2.4; c.beginPath(); c.moveTo(t.x - W, gy + 4); c.lineTo(t.x + W, gy + 4); c.stroke();
      });
      if (hasLayer(e, 'gpu') && k.gl) k.at(HIT + 90, () => k.gl.glPulse(t.x, t.y, { dur: 640, radius: 0.5, thickness: 0.03, chroma: 0.02, intensity: 1.0, kind: 0, color: [0.7, 1.0, 0.3] }));
    }
  },

  // 2) AERIAL DIVE (move): thrusters flare, she rockets up, then plummets onto the strongest foe; the suit gauge climbs.
  kikoruDive(k, a, t, e, more) {
    const hasFoe = !!more.to;
    const dest = more.to ?? { x: a.x, y: a.y, w: a.w, h: a.h };
    const dx = dest.x - a.x, dy = dest.y - a.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
    const gy = a.y + a.h * 0.48, reach = hasFoe ? 0.7 : 0;

    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) scale(1)', easing: 'cubic-bezier(.4,0,.9,.6)' },
        { transform: 'translate3d(0,5px,0) scale(1.06, 0.9)', offset: 0.08, easing: 'cubic-bezier(.2,.7,.3,1)' },
        { transform: `translate3d(${(dx * 0.1).toFixed(1)}px, -52px, 0) scale(0.92, 1.16)`, offset: 0.2, easing: 'cubic-bezier(.7,0,.95,.5)' },
        { transform: `translate3d(${(dx * reach).toFixed(1)}px, ${(dy * reach + 4).toFixed(1)}px, 0) scale(0.9, 1.2) rotate(${(ux * 12).toFixed(0)}deg)`, offset: 0.3, easing: 'ease-out' },
        { transform: `translate3d(${(dx * reach).toFixed(1)}px, ${(dy * reach + 6).toFixed(1)}px, 0) scale(1.12, 0.88)`, offset: 0.36, easing: 'cubic-bezier(.3,.6,.3,1)' },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 840 });
      if (hasFoe) camera(k, dest, { zoom: 1.046, dur: 900, delay: HIT - 30, shakeAmp: 8 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, gy, { dur: 300, radius: 0.15, thickness: 0.024, chroma: 0.018, intensity: 0.9, kind: 1, color: [0.72, 1.0, 0.24] });
    }
    if (hasLayer(e, 'procedural')) {
      // twin thruster plumes under the card, then a long contrail while she plunges
      shape(k, 190, 0, (c, p) => {
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - p * 0.6;
        for (const sx of [-1, 1]) {
          const x = a.x + sx * a.w * 0.24, L = 70 * (0.5 + ease(Math.min(1, p * 2.5)) * 0.8);
          const g = c.createLinearGradient(x, gy - 10, x, gy + L);
          g.addColorStop(0, rgba(WHITE, 1)); g.addColorStop(0.4, rgba(LIME, 0.9)); g.addColorStop(1, rgba(LIME, 0));
          c.fillStyle = g; c.beginPath(); c.moveTo(x - 9, gy - 10); c.lineTo(x + 9, gy - 10); c.lineTo(x + 2, gy + L); c.lineTo(x - 2, gy + L); c.closePath(); c.fill();
        }
      });
      k.at(10, () => { for (let i = 0; i < 12; i++) { const s2 = i % 2 ? 1 : -1; k.addParticle({ x: a.x + s2 * a.w * 0.2, y: gy, vx: s2 * k.rnd(120, 300), vy: k.rnd(-20, 10), g: 0, drag: 2.2, life: k.rnd(480, 800), size: k.rnd(7, 14), rot: 0, vr: 0, shape: 'dust', color: '#6d5c93', alpha: 0.6 }); } });
      // contrail: rises to an apex, then plunges; tapered ribbon with a white-hot head
      const apex = { x: a.x + dx * 0.1, y: a.y - 58 }, end = { x: a.x + dx * reach, y: a.y + dy * reach + 4 }, start = { x: a.x, y: a.y - 6 };
      const at = u => (u < 0.38 ? { x: lerp(start.x, apex.x, ease(u / 0.38)), y: lerp(start.y, apex.y, ease(u / 0.38)) } : { x: lerp(apex.x, end.x, easeIn((u - 0.38) / 0.62)), y: lerp(apex.y, end.y, easeIn((u - 0.38) / 0.62)) });
      shape(k, 330, 70, (c, p) => {
        const head = clamp(p * 1.7), tail = clamp(head - 0.55) * (p > 0.6 ? 1 + (p - 0.6) * 1.2 : 1), N = 16;
        c.globalCompositeOperation = 'lighter';
        for (let i = 1; i <= N; i++) {
          const u0 = lerp(tail, head, (i - 1) / N), u1 = lerp(tail, head, i / N), f = (i / N) ** 1.4, A = at(u0), B = at(u1);
          c.globalAlpha = f * (1 - clamp((p - 0.85) / 0.15));
          for (const [col, lw, al] of [[MAG, 4 + 16 * f, 0.45], [LIME, 2 + 8 * f, 0.8], [WHITE, 1 + 2.4 * f, 0.95]]) { c.strokeStyle = rgba(col, al); c.lineWidth = lw; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke(); }
        }
        if (head < 1) { const H = at(head); c.globalAlpha = 1; glow(c, H.x, H.y, 26, LIME, 0.9); glow(c, H.x, H.y, 11, WHITE, 1); }
      });
      if (hasFoe) {
        slam(k, dest, e, { delay: HIT, power: 1.05 });
      } else {
        const LP = { x: a.x, y: a.y, w: a.w, h: a.h };
        domeRing(k, LP.x, LP.y + a.h * 0.3, gy, size(a) * 0.9, { delay: HIT, dur: 420 });
        chunks(k, LP.x, LP.y + a.h * 0.3, gy, 8, { delay: HIT, power: 0.7 });
      }
    }
    gauge(k, a, e.stored ?? 8, { delay: HIT + 380, dur: 760, pulse: 1 });
  },

  // 3) SUIT CAPACITOR STANCE (Defend): coils down, filaments converge into the chest, gauge cells light up.
  kikoruCapacitor(k, a, t, e) {
    const s = size(a), gy = a.y + a.h * 0.48;
    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) scale(1)', easing: 'cubic-bezier(.3,0,.3,1)' },
        { transform: 'translate3d(0,6px,0) scale(1.07, 0.88)', offset: 0.22, easing: 'ease-in-out' },
        { transform: 'translate3d(0,4px,0) scale(1.05, 0.92)', offset: 0.7, easing: 'cubic-bezier(.2,1.4,.4,1)' },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 900 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 560, radius: 0.16, thickness: 0.022, chroma: 0.014, intensity: 0.85, kind: 1, color: [0.72, 1.0, 0.24] });
    }
    if (hasLayer(e, 'procedural')) {
      // filaments are drawn inwards from the arena, compressing onto the chest (the opposite of her attack's outward burst)
      const seeds = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * TAU + k.rnd(-0.15, 0.15), r: s * k.rnd(1.3, 2.1), d: k.rnd(0, 0.3), s: k.rnd(0.6, 1) }));
      shape(k, 640, 20, (c, p) => {
        c.globalCompositeOperation = 'lighter';
        for (const f of seeds) {
          const u = clamp((p - f.d) / (0.7 * f.s)); if (u <= 0 || u >= 1) continue;
          const r0 = f.r * (1 - ease(u)), r1 = r0 + 26 * (1 - u) + 6;
          c.globalAlpha = Math.sin(Math.PI * u);
          c.strokeStyle = rgba(f.d > 0.15 ? LIME : MAG, 0.95); c.lineWidth = 2.4;
          c.beginPath(); c.moveTo(a.x + Math.cos(f.a) * r0, a.y + Math.sin(f.a) * r0 * 0.8); c.lineTo(a.x + Math.cos(f.a) * r1, a.y + Math.sin(f.a) * r1 * 0.8); c.stroke();
        }
        c.globalAlpha = 0.35 * Math.sin(Math.PI * Math.min(1, p * 1.2)); glow(c, a.x, a.y, s * 0.95, LIME, 1);
      });
      // armour plates snap shut as a coiled spiral band round the card
      shape(k, 760, 150, (c, p) => {
        const q = ease(p * 2), A = -Math.PI / 2 + q * TAU * 0.92;
        c.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
        c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.ellipse(a.x, a.y + a.h * 0.05, s * 0.72, s * 0.8, 0, -Math.PI / 2, A); c.stroke();
        c.strokeStyle = rgba(LIME, 0.95); c.lineWidth = 3.6; c.stroke();
        c.strokeStyle = rgba(WHITE, 0.95); c.lineWidth = 1.2; c.stroke();
      });
      dustRing2(k, a.x, gy, s);
    }
    gauge(k, a, (e.stored ?? 0) || 6, { delay: 260, dur: 700 });
  },

  // 4) SLIP & REVERSE (guarded hit): decoy takes the blow, the suit drinks the impact, she reappears and cuts back.
  kikoruCounter(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.4, w: a.w, h: a.h };
    const dx = from.x - a.x, dy = from.y - a.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
    const side = ux >= 0 ? 1 : -1, flank = { x: a.x + (-uy) * 40 * side + dx * 0.42, y: a.y + ux * 30 * side + dy * 0.42 };
    const decoy = { x: a.x, y: a.y }, gy = a.y + a.h * 0.48;

    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) scale(1)', easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: `translate3d(${(-uy * 26 * side).toFixed(1)}px, ${(ux * 18 * side).toFixed(1)}px, 0) scale(0.94, 1.08) rotate(${(-side * 9).toFixed(0)}deg)`, offset: 0.15, easing: 'cubic-bezier(.3,.7,.4,1)' },
        { transform: `translate3d(${(flank.x - a.x).toFixed(1)}px, ${(flank.y - a.y).toFixed(1)}px, 0) scale(1.1, 0.92) rotate(${(side * 7).toFixed(0)}deg)`, offset: 0.4, easing: 'ease-out' },
        { transform: `translate3d(${(flank.x - a.x).toFixed(1)}px, ${(flank.y - a.y).toFixed(1)}px, 0) scale(1.02)`, offset: 0.62, easing: 'cubic-bezier(.3,.6,.3,1)' },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 940 });
      k.at(HIT + 150, () => animEl(k, k.cardEl?.(e.attacker), [
        { transform: 'translate3d(0,0,0) rotate(0)' },
        { transform: `translate3d(${(ux * 12).toFixed(1)}px, ${(uy * 10).toFixed(1)}px, 0) rotate(${(side * 5).toFixed(0)}deg) scale(0.96, 1.03)`, offset: 0.2 },
        { transform: 'translate3d(0,0,0) rotate(0)' },
      ], { duration: 400, easing: 'ease-out' }));
      camera(k, from, { zoom: 1.034, dur: 820, delay: HIT + 120, shakeAmp: 6 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT, () => k.gl.glPulse(decoy.x, decoy.y, { dur: 420, radius: 0.2, thickness: 0.028, chroma: 0.02, intensity: 1.0, kind: 1, color: [0.72, 1.0, 0.24] }));
      k.at(HIT + 150, () => k.gl.glPulse(from.x, from.y, { dur: 380, radius: 0.2, thickness: 0.026, chroma: 0.018, intensity: 0.95, kind: 2, color: [1.0, 0.24, 0.55] }));
    }
    if (hasLayer(e, 'procedural')) {
      // decoy afterimage stays where she was and takes the hit, then bursts into lime pixels
      shape(k, 360, 20, (c, p, ms) => {
        if (ms < 20) return;
        c.globalCompositeOperation = 'lighter';
        const burst = ms > HIT ? clamp((ms - HIT) / 125) : 0, flick = 0.5 + 0.5 * Math.sin(ms * 0.12);
        c.globalAlpha = (1 - burst);
        silhouette(c, decoy.x, decoy.y, a.w * (1 + burst * 0.5), a.h * (1 + burst * 0.3), LIME, 0.34 + 0.2 * flick);
      });
      k.at(HIT, () => {
        for (let i = 0; i < 22; i++) { const A = k.rnd(0, TAU), sp = k.rnd(110, 340); k.addParticle({ x: decoy.x + k.rnd(-a.w * 0.4, a.w * 0.4), y: decoy.y + k.rnd(-a.h * 0.4, a.h * 0.4), vx: Math.cos(A) * sp, vy: Math.sin(A) * sp - 30, g: 200, drag: 1.7, life: k.rnd(320, 620), size: k.rnd(3, 7), rot: 0, vr: 0, shape: 'ember', color: i % 3 ? '#b6ff3c' : '#faffec', shrink: true }); }
      });
      domeRing(k, decoy.x, decoy.y, gy, size(a) * 1.1, { delay: HIT, dur: 420 });
      // the absorbed force streams from the strike point into the suit's gauge
      shape(k, 420, HIT + 20, (c, p) => {
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 8; i++) {
          const u = clamp((p - i * 0.04) / 0.6); if (u <= 0 || u >= 1) continue;
          const x = lerp(decoy.x + (i - 3.5) * 14, flank.x, ease(u)), y = lerp(decoy.y - 26 - (i % 3) * 8, flank.y + a.h * 0.1, ease(u)) - Math.sin(Math.PI * u) * 24;
          c.globalAlpha = Math.sin(Math.PI * u); glow(c, x, y, 7, i % 2 ? LIME : MAG, 1);
        }
      });
      // reversal: axe flashes across the attacker; it stops on the guard with a hard clash, no damage claimed
      const sA1 = Math.atan2(from.y - flank.y, from.x - flank.x), sA0 = sA1 - side * 2.0, len = Math.max(76, Math.min(130, Math.hypot(from.x - flank.x, from.y - flank.y) / 1.05));
      shape(k, 220, HIT + 90, (c, p) => {
        const w = easeIn(p), ang = lerp(sA0, sA1, w);
        c.globalCompositeOperation = 'lighter';
        smear(c, flank.x, flank.y, lerp(sA0, sA1, easeIn(Math.max(0, p - 0.35))), ang, len * 1.12, len * 0.52, 0.8);
        c.globalCompositeOperation = 'source-over';
        axe(c, flank.x, flank.y, ang, len, 1);
      });
      shape(k, 360, HIT + 290, (c, p) => {
        const q = ease(p);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - p) ** 1.2;
        glow(c, from.x, from.y, size(from) * 0.8 * (0.5 + q), WHITE, 0.8);
        c.strokeStyle = rgba(LIME, 1); c.lineWidth = 3;
        for (let i = 0; i < 12; i++) { const A = (i / 12) * TAU, r0 = 12 + q * 24, r1 = r0 + 18 + (i % 3) * 10; c.beginPath(); c.moveTo(from.x + Math.cos(A) * r0, from.y + Math.sin(A) * r0); c.lineTo(from.x + Math.cos(A) * r1, from.y + Math.sin(A) * r1); c.stroke(); }
      });
      chunks(k, from.x, from.y, from.y + from.h * 0.48, 8, { delay: HIT + 290, power: 0.6 });
    }
    gauge(k, { ...a, x: flank.x, y: flank.y }, (e.stored ?? 0) || 12, { delay: HIT + 220, dur: 700 });
  },
};

function dustRing2(k, x, gy, s) {
  k.at(30, () => {
    for (let i = 0; i < 10; i++) {
      const A = (i / 10) * TAU;
      k.addParticle({ x, y: gy, vx: Math.cos(A) * k.rnd(80, 190), vy: Math.sin(A) * 22, g: 0, drag: 2.1, life: k.rnd(460, 760), size: k.rnd(6, 12), rot: 0, vr: 0, shape: 'dust', color: '#6d5c93', alpha: 0.6 });
    }
  });
  shape(k, 460, 30, (c, p) => {
    const q = ease(p); c.globalAlpha = (1 - p) ** 1.3; c.strokeStyle = rgba(LIME, 1); c.lineWidth = 3.4 * (1 - p) + 0.6;
    c.beginPath(); c.ellipse(x, gy, s * 1.1 * q + 4, s * 0.45 * q + 2, 0, 0, TAU); c.stroke();
  });
}
