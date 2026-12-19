// Cel sprite sheets for the Cleaners pair: Enjin's Umbreaker (umbrella) and Riyo's The Ripper (giant shears).
// Baked once on offscreen canvases at 2x pixel density so they stay crisp on hi-DPI screens.
// Returns null where no DOM exists (Node tests); choreography then falls back to procedural layers.

const TAU = Math.PI * 2;
const PX = 2;

const INK = '#07090f';
const NAVY = ['#10152c', '#1d2650', '#2c397a'];
const BRASS = ['#8c6a22', '#d1ad5a', '#fff0b8'];
const WIND = ['#2f9f6a', '#7ee0a8', '#e6fff0'];
const STEEL = ['#323c55', '#8b9ab4', '#d8e2f2', '#ffffff'];
const VOLT = ['#c9a400', '#ffe94a', '#fffbc4'];

const cache = {};

function mk(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function bake(fw, fh, frames, draw) {
  const canvas = mk(fw * PX * frames, fh * PX);
  const c = canvas?.getContext?.('2d');
  if (!c || typeof c.createLinearGradient !== 'function') return null;
  for (let f = 0; f < frames; f++) {
    c.save();
    c.scale(PX, PX);
    c.translate(f * fw, 0);
    c.beginPath(); c.rect(0, 0, fw, fh); c.clip();
    c.lineJoin = c.lineCap = 'round';
    draw(c, f, frames, fw, fh);
    c.restore();
  }
  return { canvas, fw, fh, frames, px: PX };
}

// Draw one frame, centred on (x, y). `scale` is in game pixels per sprite pixel.
export function drawSheet(ctx, sheet, frame, x, y, { scale = 1, angle = 0, flipX = false, flipY = false, alpha = 1, ox = 0, oy = 0 } = {}) {
  if (!sheet || !ctx?.drawImage) return;
  const i = ((Math.floor(frame) % sheet.frames) + sheet.frames) % sheet.frames;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  if (flipX || flipY) ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.drawImage(sheet.canvas, i * sheet.fw * sheet.px, 0, sheet.fw * sheet.px, sheet.fh * sheet.px,
    (-sheet.fw / 2 + ox) * scale, (-sheet.fh / 2 + oy) * scale, sheet.fw * scale, sheet.fh * scale);
  ctx.restore();
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = v => Math.max(0, Math.min(1, v));

function poly(c, pts, fill, stroke, w = 2) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); }
}

// ---------------------------------------------------------------------------------------------
// ENJIN — Umbreaker
// ---------------------------------------------------------------------------------------------

// Side view, tip up. o: 0 = furled spear, 1 = fully open canopy. flutter wobbles the hem.
function drawUmbrella(c, o, flutter = 0) {
  const hx = 110, hy = 62, L = 108;
  const phi = 0.075 + o * 0.98;
  const sinP = Math.sin(phi), cosP = Math.cos(phi);
  const furl = 1 - clamp(o * 3);

  // Shaft + crook handle (drawn first; a furled canopy covers most of it)
  const shaftEnd = hy + 176;
  c.strokeStyle = INK; c.lineWidth = 9;
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, shaftEnd); c.arc(hx - 16, shaftEnd, 16, 0, Math.PI, false); c.stroke();
  c.strokeStyle = '#2a2f44'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, shaftEnd); c.arc(hx - 16, shaftEnd, 16, 0, Math.PI, false); c.stroke();
  c.strokeStyle = '#6f7ba0'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(hx - 1.6, hy + 8); c.lineTo(hx - 1.6, shaftEnd); c.stroke();
  // brass collar + cap on the crook
  poly(c, [[hx - 5, shaftEnd - 30], [hx + 5, shaftEnd - 30], [hx + 5, shaftEnd - 22], [hx - 5, shaftEnd - 22]], BRASS[1], INK, 1.6);
  c.fillStyle = BRASS[1]; c.strokeStyle = INK; c.lineWidth = 1.6;
  c.beginPath(); c.arc(hx - 32, shaftEnd, 5, 0, TAU); c.fill(); c.stroke();

  // Canopy geometry
  const ribs = [-2, -1, 0, 1, 2].map(k => {
    const psi = (k / 4) * Math.PI, z = Math.cos(psi);
    const reach = L * sinP + furl * 5;
    return {
      x: hx + reach * Math.sin(psi),
      y: hy + L * cosP + furl * 46 + z * 11 * sinP + Math.sin(k * 1.9 + flutter) * flutter * 2.2,
      z,
    };
  });
  const hub = { x: hx, y: hy };
  const gore = (a, b, i) => {
    const sx = (a.x + b.x) / 2, sy = (a.y + b.y) / 2;
    const bulgeA = [lerp(hub.x, a.x, 0.55) + (a.x - hx) * 0.1 * o, lerp(hub.y, a.y, 0.55) - 30 * o];
    const bulgeB = [lerp(hub.x, b.x, 0.55) + (b.x - hx) * 0.1 * o, lerp(hub.y, b.y, 0.55) - 30 * o];
    const scallop = [sx, sy - 11 * o + flutter * 1.4];
    const p = new Path2D();
    p.moveTo(hub.x, hub.y);
    p.quadraticCurveTo(bulgeA[0], bulgeA[1], a.x, a.y);
    p.quadraticCurveTo(scallop[0], scallop[1], b.x, b.y);
    p.quadraticCurveTo(bulgeB[0], bulgeB[1], hub.x, hub.y);
    p.closePath();
    return { p, a, b, i, scallop };
  };
  const gores = [];
  for (let i = 0; i < 4; i++) gores.push(gore(ribs[i], ribs[i + 1], i));

  // fabric
  const all = new Path2D();
  for (const g of gores) all.addPath(g.p);
  c.lineWidth = 7; c.strokeStyle = INK; c.stroke(all);
  gores.forEach((g, i) => { c.fillStyle = i % 2 ? NAVY[1] : NAVY[0]; c.fill(g.p); });
  c.save();
  c.clip(all);
  const sh = c.createLinearGradient(hx - L, hy, hx + L, hy + L * 0.6);
  sh.addColorStop(0, 'rgba(120,150,255,0.55)'); sh.addColorStop(0.35, 'rgba(120,150,255,0.08)'); sh.addColorStop(1, 'rgba(0,0,10,0.62)');
  c.fillStyle = sh; c.fillRect(0, 0, 2 * hx, 2 * hy + 2 * L);
  // wind-green sheen stripe down the lit gore
  gores.forEach(g => {
    c.strokeStyle = `rgba(126,224,168,${0.26 + 0.1 * o})`; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(lerp(hub.x, g.scallop[0], 0.2), lerp(hub.y, g.scallop[1], 0.2)); c.lineTo(g.scallop[0], g.scallop[1] - 3); c.stroke();
  });
  // furl spiral on the closed spear
  if (furl > 0.05) {
    c.strokeStyle = `rgba(0,0,10,${0.6 * furl})`; c.lineWidth = 2.2;
    for (let i = 0; i < 9; i++) {
      const y = hy + 16 + i * 15;
      c.beginPath(); c.moveTo(hx - 12, y); c.lineTo(hx + 12, y + 11); c.stroke();
    }
    c.strokeStyle = `rgba(160,185,255,${0.4 * furl})`; c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      const y = hy + 13 + i * 15;
      c.beginPath(); c.moveTo(hx - 12, y); c.lineTo(hx + 12, y + 11); c.stroke();
    }
  }
  c.restore();

  // hem trim (pale piping on the scalloped edge)
  c.strokeStyle = '#ece3c6'; c.lineWidth = 2.2;
  for (const g of gores) {
    c.beginPath(); c.moveTo(g.a.x, g.a.y); c.quadraticCurveTo(g.scallop[0], g.scallop[1], g.b.x, g.b.y); c.stroke();
  }
  // ribs
  for (const r of ribs) {
    c.strokeStyle = INK; c.lineWidth = 4.4; c.beginPath(); c.moveTo(hx, hy); c.lineTo(r.x, r.y); c.stroke();
    c.strokeStyle = BRASS[1]; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(r.x, r.y); c.stroke();
    c.fillStyle = BRASS[2]; c.strokeStyle = INK; c.lineWidth = 1.4;
    c.beginPath(); c.arc(r.x, r.y, 3.2, 0, TAU); c.fill(); c.stroke();
  }

  // long steel ferrule — the "breaker"
  poly(c, [[hx - 5, hy + 2], [hx + 5, hy + 2], [hx + 1.6, hy - 46], [hx, hy - 54], [hx - 1.6, hy - 46]], STEEL[2], INK, 2);
  c.strokeStyle = STEEL[3]; c.lineWidth = 1.4; c.beginPath(); c.moveTo(hx - 1.5, hy - 2); c.lineTo(hx - 0.6, hy - 44); c.stroke();
  c.fillStyle = BRASS[1]; c.strokeStyle = INK; c.lineWidth = 1.8;
  c.beginPath(); c.arc(hx, hy + 2, 7, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = BRASS[2]; c.beginPath(); c.arc(hx - 2, hy, 2.4, 0, TAU); c.fill();
}

function bakeUmbrella() {
  // furled -> flick open -> overshoot -> settle, with hem flutter at the end
  const seq = [[0, 0], [0.1, 0], [0.32, 0], [0.62, 0.4], [0.9, 1.4], [1, 2.2], [0.94, -1.8], [1, 1.1]];
  return bake(220, 290, seq.length, (c, f) => drawUmbrella(c, seq[f][0], seq[f][1]));
}

// Top view: the canopy as a spinning disc with rib-tip ferrules.
function bakeCanopyTop() {
  return bake(250, 250, 8, (c, f) => {
    const cx = 125, cy = 125, R = 106, N = 8, rot = f * (Math.PI / N / 8) * 2 / 1;
    c.translate(cx, cy);
    // wind halo
    const halo = c.createRadialGradient(0, 0, R * 0.8, 0, 0, R + 16);
    halo.addColorStop(0, 'rgba(126,224,168,0)'); halo.addColorStop(0.7, 'rgba(126,224,168,0.28)'); halo.addColorStop(1, 'rgba(126,224,168,0)');
    c.fillStyle = halo; c.beginPath(); c.arc(0, 0, R + 16, 0, TAU); c.fill();
    c.rotate(rot);
    const gp = i => {
      const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU, am = (a0 + a1) / 2;
      const p = new Path2D();
      p.moveTo(0, 0);
      p.lineTo(Math.cos(a0) * R, Math.sin(a0) * R);
      p.quadraticCurveTo(Math.cos(am) * R * 0.84, Math.sin(am) * R * 0.84, Math.cos(a1) * R, Math.sin(a1) * R);
      p.closePath();
      return p;
    };
    const all = new Path2D();
    for (let i = 0; i < N; i++) all.addPath(gp(i));
    c.strokeStyle = INK; c.lineWidth = 7; c.stroke(all);
    for (let i = 0; i < N; i++) { c.fillStyle = i % 2 ? NAVY[1] : NAVY[0]; c.fill(gp(i)); }
    c.save(); c.clip(all);
    const g = c.createRadialGradient(-30, -34, 4, 0, 0, R);
    g.addColorStop(0, 'rgba(160,190,255,0.5)'); g.addColorStop(0.5, 'rgba(60,80,170,0.08)'); g.addColorStop(1, 'rgba(0,0,12,0.55)');
    c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2);
    c.restore();
    // rib spikes + ribs
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      c.strokeStyle = INK; c.lineWidth = 4.4; c.beginPath(); c.moveTo(ca * 16, sa * 16); c.lineTo(ca * R, sa * R); c.stroke();
      c.strokeStyle = BRASS[1]; c.lineWidth = 2; c.beginPath(); c.moveTo(ca * 16, sa * 16); c.lineTo(ca * R, sa * R); c.stroke();
      const nx = -sa, ny = ca;
      poly(c, [[ca * (R - 4) + nx * 4, sa * (R - 4) + ny * 4], [ca * (R + 15), sa * (R + 15)], [ca * (R - 4) - nx * 4, sa * (R - 4) - ny * 4]], STEEL[2], INK, 1.6);
    }
    // centre cap
    c.fillStyle = BRASS[1]; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = BRASS[2]; c.beginPath(); c.arc(-3, -3, 5, 0, TAU); c.fill();
    c.fillStyle = STEEL[2]; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill(); c.stroke();
    // motion arcs (rotate against the spin so blur reads as speed)
    c.rotate(-rot * 2.6);
    for (let i = 0; i < 4; i++) {
      const r = R * (0.5 + i * 0.16), a0 = i * 1.55 + f * 0.7;
      c.strokeStyle = `rgba(230,255,240,${0.55 - i * 0.08})`; c.lineWidth = 2.6 - i * 0.4;
      c.beginPath(); c.arc(0, 0, r, a0, a0 + 0.8); c.stroke();
    }
  });
}

// Crescent gust, travelling right. Draws growth then fade so the 8 frames read as a sweep.
function bakeGust() {
  return bake(280, 210, 8, (c, f, n) => {
    const p = f / (n - 1);
    const r = lerp(44, 92, Math.sqrt(p)), cx = lerp(70, 168, p), cy = 105;
    const a = 1.2;
    const up = [cx + Math.cos(-a) * r, cy + Math.sin(-a) * r], dn = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    const alpha = clamp(1.35 - p * 1.15);
    c.globalAlpha = alpha;
    // trailing streaks
    for (let i = 0; i < 6; i++) {
      const y = lerp(up[1], dn[1], (i + 0.5) / 6), x = cx + Math.cos(Math.asin((y - cy) / r)) * r;
      c.strokeStyle = i % 2 ? WIND[1] : WIND[2]; c.lineWidth = 2.6 - Math.abs(i - 2.5) * 0.3;
      c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x - lerp(60, 130, (i % 3) / 2) , y + (i % 2 ? 3 : -3)); c.stroke();
    }
    for (const [k, col, w] of [[1.12, WIND[0], 5], [1, WIND[1], 3], [0.9, WIND[2], 2]]) {
      c.beginPath();
      c.moveTo(cx + (up[0] - cx) * k, cy + (up[1] - cy) * k);
      c.arc(cx, cy, r * k, -a, a, false);
      c.quadraticCurveTo(cx + r * (0.58 + (1 - k) * 0.6), cy, cx + (up[0] - cx) * k, cy + (up[1] - cy) * k);
      c.closePath();
      if (k === 1.12) { c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); }
      c.fillStyle = col; c.globalAlpha = alpha * (k === 1.12 ? 0.9 : k === 1 ? 0.9 : 1); c.fill();
    }
  });
}

// Ferrule puncture: negative flash, then radial cracks and flying slivers.
function bakeTip() {
  return bake(250, 250, 6, (c, f, n) => {
    const p = f / (n - 1), cx = 125, cy = 125;
    if (f === 0) {
      c.fillStyle = WIND[2];
      c.beginPath();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = i % 2 ? 22 : 74; i ? c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      return;
    }
    const R = 40 + 82 * Math.sqrt(p);
    const rng = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + rng(i, 1) * 0.3, len = R * (0.55 + rng(i, 2) * 0.45);
      const pts = [[cx, cy]]; let x = cx, y = cy, ang = a;
      for (let s = 1; s <= 4; s++) { ang += (rng(i * 7 + s, 3) - 0.5) * 0.7; x += Math.cos(ang) * len / 4; y += Math.sin(ang) * len / 4; pts.push([x, y]); }
      c.strokeStyle = INK; c.lineWidth = 6 - p * 3; c.beginPath(); pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
      c.strokeStyle = i % 3 ? WIND[2] : WIND[1]; c.lineWidth = 2.6 - p * 1.4; c.beginPath(); pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
    }
    c.globalAlpha = clamp(1.3 - p * 1.2);
    for (let i = 0; i < 9; i++) {
      const a = rng(i, 5) * TAU, d = R * (0.7 + rng(i, 6) * 0.45), sz = 5 + rng(i, 7) * 7;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      poly(c, [[x + Math.cos(a) * sz, y + Math.sin(a) * sz], [x + Math.cos(a + 2.4) * sz * 0.6, y + Math.sin(a + 2.4) * sz * 0.6], [x + Math.cos(a - 2.4) * sz * 0.6, y + Math.sin(a - 2.4) * sz * 0.6]], i % 2 ? STEEL[2] : WIND[1], INK, 1.4);
    }
    // the needle point
    if (f < 3) poly(c, [[cx - 4, cy + 30], [cx + 4, cy + 30], [cx, cy - 44]], STEEL[2], INK, 2);
    c.globalAlpha = clamp(1.4 - p * 1.6);
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 36 * (1 - p * 0.4));
    g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(126,224,168,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 40, 0, TAU); c.fill();
  });
}

// ---------------------------------------------------------------------------------------------
// RIYO — The Ripper (giant shears)
// ---------------------------------------------------------------------------------------------

// Pivot at (110, 120). Blades point +x. alpha = opening angle between blades (rad).
function drawShears(c, alpha, { glow = 0, ox = 110, oy = 120 } = {}) {
  const half = (s) => {
    c.save();
    c.translate(ox, oy);
    c.rotate(s * alpha / 2);
    c.scale(1, -s); // local +y is always the cutting (inner) side
    // handle: grip bow
    const bx = -76, br = 27;
    c.strokeStyle = INK; c.lineWidth = 13; c.beginPath(); c.ellipse(bx, 0, br, br * 0.86, 0, 0, TAU); c.stroke();
    c.strokeStyle = '#161923'; c.lineWidth = 8.4; c.beginPath(); c.ellipse(bx, 0, br, br * 0.86, 0, 0, TAU); c.stroke();
    c.strokeStyle = VOLT[1]; c.lineWidth = 3.6; c.setLineDash([8, 7]); c.beginPath(); c.ellipse(bx, 0, br, br * 0.86, 0, 0.3, TAU + 0.3); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(bx, 0, br - 3, br * 0.86 - 3, 0, 3.6, 4.7); c.stroke();
    // neck from bow to blade
    poly(c, [[bx + br - 2, -6], [-8, -11], [-8, 9], [bx + br - 2, 7]], '#232838', INK, 2.4);
    // blade
    const blade = [[-8, -11], [40, -12], [104, -11], [150, -4], [162, 3], [100, 8], [40, 10], [-8, 10]];
    c.beginPath();
    c.moveTo(-8, -11); c.lineTo(40, -12); c.lineTo(104, -11); c.lineTo(150, -4); c.lineTo(162, 3);
    c.quadraticCurveTo(100, 10, 40, 10); c.lineTo(-8, 10); c.closePath();
    c.strokeStyle = INK; c.lineWidth = 5.4; c.stroke();
    const bg = c.createLinearGradient(0, -12, 0, 10);
    bg.addColorStop(0, STEEL[0]); bg.addColorStop(0.45, STEEL[1]); bg.addColorStop(1, STEEL[2]);
    c.fillStyle = bg; c.fill();
    // serrated spine — the "ripper"
    for (let i = 0; i < 8; i++) {
      const x = 34 + i * 14;
      poly(c, [[x, -11.2], [x + 11, -11.2], [x + 11, -19 + i * 0.6]], STEEL[1], INK, 1.6);
    }
    // fuller groove + cutting-edge glint
    c.strokeStyle = 'rgba(20,28,50,0.55)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(4, -4); c.lineTo(112, -4.5); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(6, -7.5); c.lineTo(122, -8); c.stroke();
    c.strokeStyle = VOLT[2]; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(-4, 9); c.quadraticCurveTo(100, 9.5, 160, 3); c.stroke();
    if (glow > 0) {
      c.globalAlpha = glow; c.strokeStyle = '#fff'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-4, 9); c.quadraticCurveTo(100, 9.5, 160, 3); c.stroke();
      c.globalAlpha = 1;
    }
    c.restore();
  };
  half(-1); half(1);
  // pivot screw
  c.fillStyle = VOLT[1]; c.strokeStyle = INK; c.lineWidth = 2.6;
  c.beginPath(); c.arc(ox, oy, 11, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = VOLT[2]; c.beginPath(); c.arc(ox - 3, oy - 3, 4, 0, TAU); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(ox - 6, oy + 4); c.lineTo(ox + 6, oy - 4); c.stroke();
}

// Wide open -> SNAP -> flare. Frame 6+ are the closed shears with the cutting flare.
function bakeShears() {
  const open = [1.54, 1.46, 1.2, 0.84, 0.46, 0.16, -0.03, 0, 0, 0];
  const glow = [0, 0, 0, 0, 0.15, 0.4, 0.9, 1, 0.7, 0.35];
  return bake(300, 240, open.length, (c, f) => {
    drawShears(c, open[f], { glow: glow[f] });
    if (f >= 6) {
      const k = [0, 0, 0, 0, 0, 0, 0.8, 1, 0.8, 0.5][f];
      c.save(); c.translate(110, 120);
      const g = c.createLinearGradient(0, 0, 175, 0);
      g.addColorStop(0, `rgba(255,255,255,${0.95 * k})`); g.addColorStop(0.5, `rgba(255,233,74,${0.5 * k})`); g.addColorStop(1, 'rgba(255,233,74,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, -3); c.lineTo(190, 0); c.lineTo(0, 3); c.closePath(); c.fill();
      c.restore();
    }
  });
}

// Shears whirling like a pinwheel around the pivot (acrobatics).
function bakeShearSpin() {
  return bake(340, 340, 8, (c, f) => {
    for (const [lag, a] of [[-0.42, 0.18], [-0.21, 0.34], [0, 1]]) {
      c.save(); c.translate(170, 170); c.rotate(f * (TAU / 8) + lag); c.globalAlpha = a;
      drawShears(c, 1.12, { ox: 0, oy: 0 });
      c.restore();
    }
  });
}

// Electric starburst for the snip contact: forked bolts around a white core.
function bakeVoltBurst() {
  return bake(260, 260, 6, (c, f, n) => {
    const p = f / (n - 1), cx = 130, cy = 130;
    const rng = (i, s) => { const x = Math.sin(i * 91.17 + s * 47.13) * 43758.5453; return x - Math.floor(x); };
    const R = 36 + 90 * Math.sqrt(p);
    c.globalAlpha = clamp(1.25 - p * 1.1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rng(i, 0) * 0.5, pts = [[cx, cy]]; let x = cx, y = cy, ang = a;
      const seg = 5, len = R * (0.6 + rng(i, 1) * 0.5);
      for (let s = 1; s <= seg; s++) { ang += (rng(i * 9 + s, 2) - 0.5) * 1.5; x += Math.cos(ang) * len / seg; y += Math.sin(ang) * len / seg; pts.push([x, y]); }
      c.strokeStyle = INK; c.lineWidth = 6 - p * 2; c.beginPath(); pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
      c.strokeStyle = VOLT[1]; c.lineWidth = 3.4 - p; c.beginPath(); pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
    }
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 52 * (1.1 - p * 0.5));
    g.addColorStop(0, '#fff'); g.addColorStop(0.4, 'rgba(255,233,74,0.7)'); g.addColorStop(1, 'rgba(255,233,74,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 56, 0, TAU); c.fill();
  });
}

export function getEnjinSprites() {
  if (cache.enjin !== undefined) return cache.enjin;
  const umbrella = bakeUmbrella();
  cache.enjin = umbrella ? { umbrella, canopy: bakeCanopyTop(), gust: bakeGust(), tip: bakeTip() } : null;
  return cache.enjin;
}

export function getRiyoSprites() {
  if (cache.riyo !== undefined) return cache.riyo;
  const shears = bakeShears();
  cache.riyo = shears ? { shears, spin: bakeShearSpin(), burst: bakeVoltBurst() } : null;
  return cache.riyo;
}
