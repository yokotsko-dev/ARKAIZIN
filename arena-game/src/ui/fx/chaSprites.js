// Cha Hae-In — baked cel assets. Hairline light: ivory-white cores, champagne gold edges, a cool glass-blue accent
// for perception. Thin straight lines, lattices, brackets and glints — never a soft aura.
// Each asset carries a faint navy underline so it still reads on bright backgrounds.

import { TAU, bake, clamp, ease, rng } from './heroKit.js';

export const CH = { IVORY: '#fffdf2', GOLD: '#ffd86b', AMBER: '#f0a93a', GLASS: '#bfeaff', GLASS_DK: '#5fb4e6', NAVY: '#0d2036' };
const { IVORY, GOLD, AMBER, GLASS, GLASS_DK, NAVY } = CH;
const PX = 2;
let cache;

// A tapered sliver from (x0,y) to (x1,y), thickest at `bias` along its length.
function sliver(c, x0, x1, y, w, bias = 0.4, fill = IVORY) {
  c.beginPath(); const N = 24;
  for (let i = 0; i <= N; i++) { const u = i / N, x = x0 + (x1 - x0) * u, t = u < bias ? u / bias : (1 - u) / (1 - bias); c.lineTo(x, y - w * Math.pow(Math.max(0, t), 0.8)); }
  for (let i = N; i >= 0; i--) { const u = i / N, x = x0 + (x1 - x0) * u, t = u < bias ? u / bias : (1 - u) / (1 - bias); c.lineTo(x, y + w * Math.pow(Math.max(0, t), 0.8)); }
  c.closePath(); c.fillStyle = fill; c.fill();
}
function star(c, x, y, L, w, rot = 0, col = IVORY) {
  c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col;
  for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); const l = i % 2 ? L * 0.55 : L; c.beginPath(); c.moveTo(0, -w); c.quadraticCurveTo(l * 0.12, -w * 0.3, l, 0); c.quadraticCurveTo(l * 0.12, w * 0.3, 0, w); c.closePath(); c.fill(); }
  c.restore();
}

// Needle cut, horizontal: the head races across (f0-3), then the tail catches up and the line dissolves (f4-7).
function bakeNeedle() {
  const fw = 340, fh = 60, y = 30, frames = 8;
  return bake(fw, fh, frames, PX, (c, f, n) => {
    const q = f / (n - 1), headU = ease(Math.min(1, q / 0.45)), tailU = q < 0.4 ? 0 : ease((q - 0.4) / 0.6);
    const x0 = 10 + (fw - 30) * tailU, x1 = 10 + (fw - 30) * headU;
    if (x1 - x0 < 4) return;
    c.globalAlpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
    c.save(); c.shadowColor = GOLD; c.shadowBlur = 10;
    sliver(c, x0, x1, y, 4.6, 0.7, NAVY);                 // underline for bright backdrops
    sliver(c, x0, x1, y, 3.6, 0.72, GOLD);
    c.shadowBlur = 0; sliver(c, x0, x1, y, 1.7, 0.74, IVORY);
    c.restore();
    c.strokeStyle = 'rgba(255,253,242,0.55)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x0 - 6, y); c.lineTo(x1 + 10, y); c.stroke();
    if (headU > 0.05 && q < 0.75) star(c, x1, y, 14 * (1 - q * 0.6), 1.6, 0.0, IVORY);
  });
}

// The resolved cut pattern: seven chords drawn through one point, a fencer's diagram, closing in a small diamond.
function bakeLattice() {
  const fw = 300, fh = 300, cx = 150, cy = 150, frames = 7, r = rng(12);
  const chords = Array.from({ length: 7 }, (_, i) => ({ a: i * 0.449 + 0.1, off: (r() - 0.5) * 26, len: 118 + r() * 24 }));
  return bake(fw, fh, frames, PX, (c, f, n) => {
    const q = f / (n - 1), reach = ease(Math.min(1, q / 0.4)), fade = q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45;
    c.globalAlpha = fade; c.lineCap = 'round';
    chords.forEach((h, i) => {
      const on = clamp((q * 7 - i * 0.55) / 1.6); if (on <= 0) return;
      c.save(); c.translate(cx, cy); c.rotate(h.a); c.translate(0, h.off);
      const L = h.len * ease(on) * reach / Math.max(reach, 0.001) * (0.35 + 0.65 * reach);
      c.shadowColor = GOLD; c.shadowBlur = 6; sliver(c, -L, L, 0, 2.6, 0.5, GOLD); c.shadowBlur = 0; sliver(c, -L, L, 0, 1.1, 0.5, IVORY);
      c.restore();
    });
    if (q > 0.25) { // intersection glints
      const k = clamp((q - 0.25) / 0.3);
      for (let i = 0; i < chords.length - 1; i++) { const a = chords[i], b = chords[i + 1]; const px = cx + Math.cos(a.a + 0.2) * (10 + i * 7) * 0.5, py = cy + Math.sin(b.a) * (8 + i * 6) * 0.5; star(c, px, py, 5 + 5 * k, 0.9, 0.6, IVORY); }
    }
    if (q > 0.35) { c.strokeStyle = GLASS; c.lineWidth = 1; c.globalAlpha = fade * 0.9; const d = 7 * ease((q - 0.35) / 0.3); c.beginPath(); c.moveTo(cx, cy - d); c.lineTo(cx + d, cy); c.lineTo(cx, cy + d); c.lineTo(cx - d, cy); c.closePath(); c.stroke(); }
  });
}

// Perception lock: brackets close from afar, scanning arcs rotate, a diamond confirms.
function bakeLock() {
  const fw = 230, fh = 230, cx = 115, cy = 115, frames = 6;
  return bake(fw, fh, frames, PX, (c, f, n) => {
    const q = f / (n - 1), d = 102 - 50 * ease(Math.min(1, q / 0.72)), arm = 26, locked = f === n - 1;
    c.lineCap = 'square'; c.shadowColor = GLASS; c.shadowBlur = 8;
    const L = (col, w) => { c.strokeStyle = col; c.lineWidth = w; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(cx + sx * d, cy + sy * (d - arm)); c.lineTo(cx + sx * d, cy + sy * d); c.lineTo(cx + sx * (d - arm), cy + sy * d); c.stroke(); } };
    L(NAVY, 5); L(locked ? IVORY : GLASS, 2.2);
    c.shadowBlur = 0; c.lineWidth = 1.2; c.strokeStyle = GOLD; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const a0 = q * 1.4 + i * Math.PI / 2; c.beginPath(); c.arc(cx, cy, d + 12, a0, a0 + 0.55); c.stroke(); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * (d + 18), cy + Math.sin(a) * (d + 18)); c.lineTo(cx + Math.cos(a) * (d + 28), cy + Math.sin(a) * (d + 28)); c.stroke(); }
    if (q > 0.5) { const m = 5 + 3 * ease((q - 0.5) / 0.5); c.fillStyle = locked ? IVORY : GOLD; c.shadowColor = GOLD; c.shadowBlur = 8; c.beginPath(); c.moveTo(cx, cy - m); c.lineTo(cx + m, cy); c.lineTo(cx, cy + m); c.lineTo(cx - m, cy); c.closePath(); c.fill(); }
    if (locked) { c.shadowBlur = 0; c.strokeStyle = 'rgba(255,253,242,0.8)'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, d + 6, 0, TAU); c.stroke(); }
  });
}

// Lens glint: long vertical/horizontal spikes with short diagonals.
function bakeGlint() {
  const fw = 150, fh = 150, frames = 6;
  return bake(fw, fh, frames, PX, (c, f, n) => {
    const q = f / (n - 1), k = q < 0.4 ? ease(q / 0.4) : 1 - (q - 0.4) / 0.6, L = 66 * k;
    if (L < 2) return;
    c.shadowColor = GOLD; c.shadowBlur = 12;
    star(c, 75, 75, L, 3.4 * k + 0.4, 0, GOLD); c.shadowBlur = 0;
    star(c, 75, 75, L * 0.9, 1.6 * k + 0.3, 0, IVORY); star(c, 75, 75, L * 0.5, 1.3 * k + 0.2, Math.PI / 4, IVORY);
    c.fillStyle = IVORY; c.beginPath(); c.arc(75, 75, 3 * k + 0.5, 0, TAU); c.fill();
  });
}

// Her sword: a slim straight blade with a swept knuckle-guard. Hilt at left (pivot = pommel).
function bakeRapier() {
  const fw = 400, fh = 56, y = 28;
  const sheet = bake(fw, fh, 1, PX, c => {
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = NAVY; c.lineWidth = 6; c.beginPath(); c.moveTo(18, y); c.lineTo(392, y); c.stroke();
    c.fillStyle = AMBER; c.beginPath(); c.arc(12, y, 5, 0, TAU); c.fill(); c.strokeStyle = NAVY; c.lineWidth = 1; c.stroke();
    c.strokeStyle = '#3b2c18'; c.lineWidth = 7; c.beginPath(); c.moveTo(16, y); c.lineTo(62, y); c.stroke();
    c.strokeStyle = GOLD; c.lineWidth = 1; for (let x = 22; x < 60; x += 8) { c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + 4, y + 3); c.stroke(); }
    // swept guard
    c.shadowColor = GOLD; c.shadowBlur = 6; c.strokeStyle = GOLD; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(68, y - 18); c.quadraticCurveTo(76, y, 68, y + 18); c.stroke();
    c.lineWidth = 1.8; c.beginPath(); c.moveTo(70, y - 12); c.quadraticCurveTo(96, y - 10, 100, y); c.stroke();
    c.beginPath(); c.moveTo(70, y + 12); c.quadraticCurveTo(96, y + 10, 100, y); c.stroke();
    // blade
    sliver(c, 74, 392, y, 4.2, 0.08, GLASS); c.shadowBlur = 0;
    sliver(c, 74, 392, y, 2.2, 0.1, IVORY);
    c.strokeStyle = GOLD; c.lineWidth = 0.9; c.beginPath(); c.moveTo(80, y - 2.6); c.lineTo(380, y - 0.6); c.stroke();
    star(c, 391, y, 10, 1.2, 0, IVORY);
  });
  if (sheet) { sheet.ax = 12; sheet.ay = y; }
  return sheet;
}

export function getChaSprites() {
  if (cache !== undefined) return cache;
  const needle = bakeNeedle();
  if (!needle) return (cache = null);
  cache = { needle, lattice: bakeLattice(), lock: bakeLock(), glint: bakeGlint(), rapier: bakeRapier() };
  return cache;
}
