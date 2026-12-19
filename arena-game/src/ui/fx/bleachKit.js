// Shared drawing helpers for the Rukia / Renji sets. Presentation only; pure canvas, no DOM reads.
export { directCamera, animEl } from './denjiHybrid.js';
export { viewOf } from './heroKit.js';

export const TAU = Math.PI * 2;
export const clamp = v => Math.max(0, Math.min(1, v));
export const ease = p => 1 - (1 - clamp(p)) ** 3;
export const easeIn = (p, n = 2) => clamp(p) ** n;
export const P = (x, y) => ({ x, y });
export const add = (a, dx, dy) => P(a.x + dx, a.y + dy);
export const mix = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
export const size = r => Math.min(130, Math.max(r.w, 56));
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const dir = (a, b) => { const d = dist(a, b) || 1, u = P((b.x - a.x) / d, (b.y - a.y) / d); return { d, u, n: P(-u.y, u.x), ang: Math.atan2(u.y, u.x) }; };
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${clamp(a).toFixed(3)})`; };
export const line = (c, pts, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); };
export const ring = (c, x, y, r, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.stroke(); };

// Ice crystal: pointed prism with a facet line. Drawn additive.
export function crystal(c, x, y, len, ang, w, col, hi, a = 1) {
  if (len < 1) return;
  c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = a; c.globalCompositeOperation = 'lighter';
  c.fillStyle = rgba(col, 0.38); c.beginPath(); c.moveTo(0, -w / 2); c.lineTo(len * 0.72, -w * 0.38); c.lineTo(len, 0); c.lineTo(len * 0.72, w * 0.38); c.lineTo(0, w / 2); c.closePath(); c.fill();
  c.strokeStyle = hi; c.lineWidth = 1.4; c.stroke();
  c.globalAlpha = a * 0.55; c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.92, 0); c.stroke();
  c.restore();
}
export function snowflake(c, x, y, r, rot, color, a = 1, wd = 1.6) {
  c.save(); c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = wd; c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const th = rot + i * TAU / 6, ex = x + Math.cos(th) * r, ey = y + Math.sin(th) * r;
    c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
    for (const f of [0.55, 0.8]) for (const sd of [-1, 1]) { const bx = x + Math.cos(th) * r * f, by = y + Math.sin(th) * r * f; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(th + sd * 0.8) * r * 0.22, by + Math.sin(th + sd * 0.8) * r * 0.22); c.stroke(); }
  }
  c.restore();
}
// A segmented, bone-plated blade following any curve. at(f) -> {x,y}, f in 0..1. Segments are drawn from f0 to f1.
export function segBlade(c, at, f0, f1, n, w, { body, edge, glow, a = 1, head = true, tooth = true } = {}) {
  const span = (f1 - f0) / n;
  for (let i = 0; i < n; i++) {
    const A = at(f0 + i * span), B = at(f0 + (i + 1) * span), cx = (A.x + B.x) / 2, cy = (A.y + B.y) / 2, L = Math.hypot(B.x - A.x, B.y - A.y) * 0.88, ang = Math.atan2(B.y - A.y, B.x - A.x), tp = 1 - 0.5 * (i / n), ww = w * tp;
    c.save(); c.translate(cx, cy); c.rotate(ang); c.globalAlpha = a;
    c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(glow, 0.3); c.fillRect(-L / 2 - 2, -ww * 1.3, L + 4, ww * 2.6);
    c.globalCompositeOperation = 'source-over'; c.fillStyle = body; c.beginPath(); c.moveTo(-L / 2, -ww); c.lineTo(L / 2, -ww * 0.8); c.lineTo(L / 2, ww * 0.8); c.lineTo(-L / 2, ww); c.closePath(); c.fill();
    if (tooth) { c.fillStyle = edge; c.beginPath(); c.moveTo(-L * 0.1, -ww); c.lineTo(L * 0.2, -ww * 1.9 * (i % 2 ? 1 : 0.7)); c.lineTo(L * 0.35, -ww); c.closePath(); c.fill(); }
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(edge, 0.85); c.lineWidth = 1.4; c.strokeRect(-L / 2, -ww, L, ww * 2);
    c.restore();
  }
  if (head) { // jaw: two fangs at the tip
    const A = at(f1 - span), B = at(f1), ang = Math.atan2(B.y - A.y, B.x - A.x);
    c.save(); c.translate(B.x, B.y); c.rotate(ang); c.globalAlpha = a; c.globalCompositeOperation = 'source-over'; c.fillStyle = body;
    c.beginPath(); c.moveTo(-w * 0.6, -w); c.lineTo(w * 2.2, -w * 0.25); c.lineTo(w * 0.4, 0); c.lineTo(w * 2.2, w * 0.25); c.lineTo(-w * 0.6, w); c.closePath(); c.fill();
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(edge, 0.95); c.lineWidth = 1.6; c.stroke(); c.restore();
  }
}
// Jagged radial cracks (revealed with prog 0..1).
export function crackSet(k, at, len, count = 8) { return Array.from({ length: count }, (_, i) => { const th = i * TAU / count + k.rnd(-0.25, 0.25); let q = at; const pts = [at]; for (let j = 0; j < 5; j++) { q = add(q, Math.cos(th + k.rnd(-0.45, 0.45)) * len * (0.3 + j * 0.08), Math.sin(th + k.rnd(-0.45, 0.45)) * len * (0.3 + j * 0.08)); pts.push(q); } return pts; }); }
export function drawCracks(c, cracks, prog, dark, bright, a = 1) {
  for (const pts of cracks) {
    const m = Math.max(1, Math.floor(prog * (pts.length - 1))), part = pts.slice(0, m + 1);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.85 * a; line(c, part, dark, 4);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; line(c, part, bright, 1.6);
  }
}
