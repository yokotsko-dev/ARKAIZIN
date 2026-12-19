// Igris — baked cel assets. Obsidian armour, blood-crimson rim light, bone-white edge highlights.
// Everything is drawn as dark ink with a lit rim (source-over), never as a soft additive glow.
// Baked once at 2x onto offscreen canvases; returns null in headless Node.

import { TAU, bake, clamp, ease, rng } from './heroKit.js';

export const IG = {
  INK: '#07050a', INK2: '#130d18', IRON: '#2b2431', IRON_HI: '#4a4054',
  CRIM: '#d3162f', CRIM_HI: '#ff4a63', CRIM_DK: '#620a19', EMBER: '#ff8a6a', BONE: '#f6e9df',
};
const { INK, INK2, IRON, IRON_HI, CRIM, CRIM_HI, CRIM_DK, BONE } = IG;
const PX = 2;
let cache;

// Heavy crescent sweep: a dark ink body with a lit outer rim, bulging along +x. Pivot = apex.
function bakeCleave() {
  const fw = 270, fh = 380, cx = -30, cy = 190, R = 215, frames = 8;
  const sheet = bake(fw, fh, frames, PX, (c, f, n) => {
    const q = f / (n - 1);
    const head = -0.8 + 1.6 * ease(Math.min(1, q * 1.5));
    const span = q < 0.55 ? 0.22 + 1.0 * Math.min(1, q * 2.1) : 1.22 * (1 - (q - 0.55) / 0.45 * 0.88);
    const tail = Math.max(-0.84, head - span);
    const alpha = q < 0.6 ? 1 : 1 - (q - 0.6) / 0.4;
    if (alpha <= 0.01) return;
    c.globalAlpha = alpha;
    const N = 56, W = 66, pts = [];
    let mx = 0;
    const prof = u => Math.pow(u, 0.5) * Math.pow(1 - u, 0.3);
    for (let i = 0; i <= N; i++) mx = Math.max(mx, prof(i / N));
    for (let i = 0; i <= N; i++) {
      const u = i / N, th = tail + (head - tail) * u, w = W * prof(u) / mx;
      pts.push({ th, w, u });
    }
    const at = (th, r) => [cx + Math.cos(th) * r, cy + Math.sin(th) * r];
    const body = () => {
      c.beginPath();
      pts.forEach((p, i) => { const [x, y] = at(p.th, R + p.w * 0.58); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; const [x, y] = at(p.th, R - p.w * 0.42); c.lineTo(x, y); }
      c.closePath();
    };
    // wide dull afterglow under the blade path
    c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(210,22,47,0.16)'; c.lineWidth = W * 1.5; c.shadowColor = CRIM; c.shadowBlur = 20;
    c.beginPath(); pts.forEach((p, i) => { const [x, y] = at(p.th, R + 4); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.restore();
    // ink body
    body(); c.fillStyle = INK; c.fill();
    c.save(); body(); c.clip();
    const g = c.createRadialGradient(cx, cy, R - 46, cx, cy, R + 30);
    g.addColorStop(0, 'rgba(98,10,25,0)'); g.addColorStop(0.55, 'rgba(98,10,25,0.55)'); g.addColorStop(1, 'rgba(255,74,99,0.95)');
    c.fillStyle = g; c.fillRect(0, 0, fw, fh);
    // dry-brush streaks inside the body
    const r = rng(7 + f);
    c.strokeStyle = 'rgba(255,230,220,0.28)'; c.lineWidth = 0.8;
    for (let i = 0; i < 9; i++) { const rr = R - 18 + i * 4.5; c.beginPath(); const a0 = tail + (head - tail) * r() * 0.5, a1 = a0 + (head - tail) * (0.25 + r() * 0.4); c.arc(cx, cy, rr, a0, Math.min(head, a1)); c.stroke(); }
    c.restore();
    // lit outer rim
    c.save(); c.lineCap = c.lineJoin = 'round'; c.shadowColor = CRIM; c.shadowBlur = 14;
    c.strokeStyle = CRIM_HI; c.lineWidth = 3;
    c.beginPath(); pts.forEach((p, i) => { const [x, y] = at(p.th, R + p.w * 0.58); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = BONE; c.lineWidth = 1.2;
    c.beginPath(); pts.filter(p => p.u > 0.45).forEach((p, i) => { const [x, y] = at(p.th, R + p.w * 0.58 - 0.5); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
    c.restore();
    // trailing embers
    c.fillStyle = CRIM_HI;
    for (let i = 0; i < 16; i++) { const th = tail + (head - tail) * r(), rr = R + 14 + r() * 34; const [x, y] = at(th, rr); c.globalAlpha = alpha * (0.4 + r() * 0.6); c.beginPath(); c.arc(x, y, 0.8 + r() * 1.6, 0, TAU); c.fill(); }
  });
  if (sheet) { sheet.ax = cx + R + 24; sheet.ay = cy; }
  return sheet;
}

// The greatsword: black blade with crimson-lit edges, runed fuller, notched crossguard. Hilt at left (pivot = pommel).
function bakeBlade() {
  const fw = 430, fh = 84, y0 = 42;
  const sheet = bake(fw, fh, 1, PX, c => {
    c.lineJoin = 'round'; c.lineCap = 'round';
    // grip
    c.fillStyle = INK; c.beginPath(); c.rect(26, y0 - 7, 52, 14); c.fill();
    c.strokeStyle = CRIM; c.lineWidth = 1.4; c.globalAlpha = 0.85;
    for (let x = 30; x < 76; x += 7) { c.beginPath(); c.moveTo(x, y0 - 7); c.lineTo(x + 5, y0 + 7); c.stroke(); }
    c.globalAlpha = 1;
    // pommel
    const pg = c.createRadialGradient(15, y0 - 3, 1, 15, y0, 12); pg.addColorStop(0, IRON_HI); pg.addColorStop(1, INK);
    c.fillStyle = pg; c.beginPath(); c.arc(15, y0, 11, 0, TAU); c.fill(); c.strokeStyle = CRIM_HI; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = CRIM_HI; c.shadowColor = CRIM; c.shadowBlur = 8; c.beginPath(); c.arc(15, y0, 3, 0, TAU); c.fill(); c.shadowBlur = 0;
    // blade
    const bx0 = 94, tip = 424;
    const edge = (x, k) => y0 + k * (16 - 11.5 * ((x - bx0) / (tip - bx0)) ** 1.15);
    c.beginPath();
    for (let x = bx0; x <= tip - 14; x += 6) c.lineTo(x, edge(x, -1));
    c.lineTo(tip, y0);
    for (let x = tip - 14; x >= bx0; x -= 6) c.lineTo(x, edge(x, 1));
    c.closePath();
    const bg = c.createLinearGradient(0, y0 - 16, 0, y0 + 16);
    bg.addColorStop(0, CRIM_HI); bg.addColorStop(0.16, '#4a1220'); bg.addColorStop(0.5, '#0d0910'); bg.addColorStop(0.84, '#4a1220'); bg.addColorStop(1, CRIM_HI);
    c.fillStyle = bg; c.fill();
    c.save(); c.shadowColor = CRIM; c.shadowBlur = 10; c.strokeStyle = CRIM_HI; c.lineWidth = 1.5; c.stroke(); c.restore();
    // spine highlight + fuller + rune ticks
    c.strokeStyle = 'rgba(246,233,223,0.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(bx0 + 6, y0 - 1.5); c.lineTo(tip - 30, y0 - 0.6); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx0 + 10, y0 + 2); c.lineTo(tip - 70, y0 + 1); c.stroke();
    c.fillStyle = CRIM_HI; for (let x = bx0 + 24; x < tip - 90; x += 26) c.fillRect(x, y0 + 0.5, 8, 1.6);
    // crossguard (swept wings with notches)
    c.beginPath();
    c.moveTo(78, y0 - 8); c.lineTo(88, y0 - 14); c.quadraticCurveTo(86, y0 - 30, 102, y0 - 38); c.lineTo(94, y0 - 22); c.lineTo(100, y0 - 8);
    c.lineTo(100, y0 + 8); c.lineTo(94, y0 + 22); c.lineTo(102, y0 + 38); c.quadraticCurveTo(86, y0 + 30, 88, y0 + 14); c.lineTo(78, y0 + 8); c.closePath();
    const gg = c.createLinearGradient(80, 0, 102, 0); gg.addColorStop(0, INK); gg.addColorStop(1, IRON);
    c.fillStyle = gg; c.fill(); c.strokeStyle = CRIM_HI; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = CRIM; c.beginPath(); c.moveTo(96, y0 - 5); c.lineTo(103, y0); c.lineTo(96, y0 + 5); c.closePath(); c.fill();
    // tip glint
    c.fillStyle = BONE; c.beginPath(); c.arc(tip - 3, y0, 1.6, 0, TAU); c.fill();
  });
  if (sheet) { sheet.ax = 15; sheet.ay = y0; sheet.len = 424 - 15; }
  return sheet;
}

// Knight's seal: draws itself in over 6 frames (ring, ticks, inward blades, inner ring, sword glyph, full burn).
function bakeSigil() {
  const fw = 250, fh = 250, cx = 125, cy = 125, frames = 6;
  return bake(fw, fh, frames, PX, (c, f, n) => {
    const p = f / (n - 1);
    c.lineCap = c.lineJoin = 'round';
    const pool = c.createRadialGradient(cx, cy, 10, cx, cy, 118);
    pool.addColorStop(0, `rgba(5,3,8,${0.8 * Math.min(1, p * 2.4)})`); pool.addColorStop(0.75, `rgba(5,3,8,${0.55 * Math.min(1, p * 2.4)})`); pool.addColorStop(1, 'rgba(5,3,8,0)');
    c.fillStyle = pool; c.beginPath(); c.arc(cx, cy, 118, 0, TAU); c.fill();
    c.shadowColor = CRIM; c.shadowBlur = 8;
    c.strokeStyle = CRIM_HI; c.lineWidth = 2.4;
    c.beginPath(); c.arc(cx, cy, 108, -Math.PI / 2, -Math.PI / 2 + TAU * ease(Math.min(1, p * 2.6))); c.stroke();
    c.lineWidth = 1; c.strokeStyle = BONE; c.globalAlpha = 0.8;
    c.beginPath(); c.arc(cx, cy, 100, -Math.PI / 2, -Math.PI / 2 + TAU * ease(Math.min(1, p * 2.6))); c.stroke(); c.globalAlpha = 1;
    if (p >= 0.2) {
      const k = Math.floor(48 * clamp((p - 0.2) / 0.3));
      c.strokeStyle = CRIM_HI; c.lineWidth = 1.5;
      for (let i = 0; i < k; i++) { const a = i / 48 * TAU; const r1 = i % 4 ? 110 : 113, r2 = 118; c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke(); }
    }
    if (p >= 0.4) {
      const g = ease((p - 0.4) / 0.25);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
        const r0 = 96, r1 = 96 - 36 * g;
        c.beginPath(); c.moveTo(cx + ca * r0 + nx * 6, cy + sa * r0 + ny * 6); c.lineTo(cx + ca * r1, cy + sa * r1); c.lineTo(cx + ca * r0 - nx * 6, cy + sa * r0 - ny * 6); c.closePath();
        c.fillStyle = CRIM_DK; c.fill(); c.strokeStyle = CRIM_HI; c.lineWidth = 1.3; c.stroke();
      }
    }
    if (p >= 0.6) {
      c.lineWidth = 1.6; c.strokeStyle = CRIM_HI;
      c.beginPath(); c.arc(cx, cy, 56, 0, TAU * ease((p - 0.6) / 0.25)); c.stroke();
    }
    if (p >= 0.8) {
      c.shadowBlur = 12; c.strokeStyle = BONE; c.fillStyle = BONE; c.lineWidth = 2.6;
      c.beginPath(); c.moveTo(cx, cy - 42); c.lineTo(cx, cy + 30); c.stroke();
      c.beginPath(); c.moveTo(cx - 17, cy - 8); c.lineTo(cx + 17, cy - 8); c.stroke();
      c.beginPath(); c.moveTo(cx, cy - 52); c.lineTo(cx - 4.5, cy - 40); c.lineTo(cx + 4.5, cy - 40); c.closePath(); c.fill();
      c.beginPath(); c.arc(cx, cy + 36, 4, 0, TAU); c.fill();
      c.fillStyle = CRIM_HI;
      for (const [dx, dy] of [[0, -74], [74, 0], [0, 74], [-74, 0]]) { c.beginPath(); c.moveTo(cx + dx, cy + dy - 6); c.lineTo(cx + dx + 5, cy + dy); c.lineTo(cx + dx, cy + dy + 6); c.lineTo(cx + dx - 5, cy + dy); c.closePath(); c.fill(); }
    }
    if (p >= 1) { c.shadowBlur = 18; c.strokeStyle = 'rgba(255,74,99,0.7)'; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, 108, 0, TAU); c.stroke(); }
  });
}

// Ground fissure that opens left to right: ink crack, crimson light bleeding out, bone-white hot core.
function bakeFissure() {
  const fw = 360, fh = 120, frames = 6;
  const r = rng(31);
  const main = []; for (let x = 8; x <= 352; x += 16) main.push([x, 60 + (r() - 0.5) * 22]);
  const branches = [[3, -1], [6, 1], [9, -1], [13, 1], [16, -1]].map(([i, d]) => { const [bx, by] = main[i]; const pts = [[bx, by]]; for (let j = 1; j <= 3; j++) pts.push([bx + j * 11 + r() * 6, by + d * j * (9 + r() * 6)]); return { i, pts }; });
  return bake(fw, fh, frames, PX, (c, f, n) => {
    const p = ease((f + 1) / n), last = Math.max(2, Math.floor(main.length * p));
    c.lineCap = c.lineJoin = 'round';
    const run = (pts, w, col, blur) => { c.strokeStyle = col; c.shadowColor = CRIM; c.shadowBlur = blur; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
    const seg = main.slice(0, last);
    run(seg, 8, INK, 0); run(seg, 3.2, CRIM_HI, 14); run(seg, 1.1, BONE, 0);
    for (const b of branches) if (b.i < last - 1) { run(b.pts, 4, INK, 0); run(b.pts, 1.6, CRIM_HI, 8); }
  });
}

// Kite shield with the knight's crossed-sword emblem.
function bakeShield() {
  const fw = 210, fh = 260;
  return bake(fw, fh, 1, PX, c => {
    c.lineJoin = c.lineCap = 'round';
    const shape = () => { c.beginPath(); c.moveTo(105, 12); c.bezierCurveTo(146, 12, 178, 22, 194, 38); c.bezierCurveTo(196, 108, 176, 180, 105, 248); c.bezierCurveTo(34, 180, 14, 108, 16, 38); c.bezierCurveTo(32, 22, 64, 12, 105, 12); c.closePath(); };
    shape();
    const g = c.createLinearGradient(20, 10, 190, 250); g.addColorStop(0, IRON); g.addColorStop(0.45, INK2); g.addColorStop(1, INK);
    c.fillStyle = g; c.fill();
    c.save(); c.shadowColor = CRIM; c.shadowBlur = 12; c.strokeStyle = CRIM_HI; c.lineWidth = 4; c.stroke(); c.restore();
    c.save(); c.translate(105, 130); c.scale(0.9, 0.9); c.translate(-105, -130); shape(); c.strokeStyle = 'rgba(246,233,223,0.55)'; c.lineWidth = 1.2; c.stroke(); c.restore();
    // sheen
    c.save(); shape(); c.clip(); const sh = c.createLinearGradient(0, 0, 210, 120); sh.addColorStop(0.2, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,230,230,0.14)'); sh.addColorStop(0.8, 'rgba(255,255,255,0)'); c.fillStyle = sh; c.fillRect(0, 0, 210, 260); c.restore();
    // emblem: upright greatsword, swept guard, flanking chevrons
    c.shadowColor = CRIM; c.shadowBlur = 8;
    c.fillStyle = BONE; c.beginPath(); c.moveTo(105, 46); c.lineTo(111, 62); c.lineTo(111, 176); c.lineTo(105, 188); c.lineTo(99, 176); c.lineTo(99, 62); c.closePath(); c.fill();
    c.fillStyle = CRIM_HI; c.fillRect(103.4, 66, 3.2, 104);
    c.strokeStyle = CRIM_HI; c.lineWidth = 5; c.beginPath(); c.moveTo(70, 100); c.quadraticCurveTo(105, 112, 140, 100); c.stroke();
    c.beginPath(); c.moveTo(70, 100); c.lineTo(64, 90); c.moveTo(140, 100); c.lineTo(146, 90); c.stroke();
    c.lineWidth = 3; c.strokeStyle = CRIM;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(105 + d * 62, 150); c.lineTo(105 + d * 44, 172); c.lineTo(105 + d * 62, 194); c.stroke(); }
    c.fillStyle = INK; c.strokeStyle = CRIM_HI; c.lineWidth = 1.4;
    for (const [x, y] of [[34, 50], [176, 50], [105, 28], [40, 120], [170, 120]]) { c.beginPath(); c.arc(x, y, 3.4, 0, TAU); c.fill(); c.stroke(); }
  });
}

// Great helm, front view, crowned crest; eyes burn up across the 4 frames.
function bakeHelm() {
  const fw = 170, fh = 200, frames = 4;
  return bake(fw, fh, frames, PX, (c, f, n) => {
    const heat = f / (n - 1);
    c.lineJoin = c.lineCap = 'round';
    // crest spikes
    c.fillStyle = INK; c.strokeStyle = CRIM_HI; c.lineWidth = 1.6;
    for (const [x, h, w] of [[85, 6, 9], [64, 18, 8], [106, 18, 8], [46, 34, 7], [124, 34, 7]]) { c.beginPath(); c.moveTo(x - w, 50); c.lineTo(x, h); c.lineTo(x + w, 50); c.closePath(); c.fill(); c.stroke(); }
    // shell
    c.beginPath(); c.moveTo(85, 38); c.lineTo(112, 48); c.lineTo(130, 70); c.lineTo(134, 120); c.lineTo(120, 160); c.lineTo(85, 192); c.lineTo(50, 160); c.lineTo(36, 120); c.lineTo(40, 70); c.lineTo(58, 48); c.closePath();
    const g = c.createLinearGradient(36, 0, 134, 0); g.addColorStop(0, IRON); g.addColorStop(0.5, INK2); g.addColorStop(1, '#0a070d');
    c.fillStyle = g; c.fill(); c.strokeStyle = CRIM_HI; c.lineWidth = 2.2; c.shadowColor = CRIM; c.shadowBlur = 8; c.stroke(); c.shadowBlur = 0;
    // highlight edge + nasal ridge
    c.strokeStyle = 'rgba(246,233,223,0.55)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(44, 74); c.lineTo(42, 118); c.lineTo(54, 152); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.85)'; c.lineWidth = 6; c.beginPath(); c.moveTo(85, 58); c.lineTo(85, 168); c.stroke();
    c.strokeStyle = CRIM_DK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(85, 58); c.lineTo(85, 168); c.stroke();
    // visor slit
    c.fillStyle = '#000'; c.fillRect(46, 88, 78, 14);
    // eyes
    c.shadowColor = CRIM_HI; c.shadowBlur = 8 + heat * 18;
    c.fillStyle = `rgba(255,${Math.round(74 + heat * 120)},${Math.round(99 + heat * 80)},${0.35 + 0.65 * heat})`;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(85 + d * 8, 92); c.lineTo(85 + d * 34, 90); c.lineTo(85 + d * 38, 96); c.lineTo(85 + d * 10, 99); c.closePath(); c.fill(); }
    c.shadowBlur = 0;
    // cheek vents
    c.strokeStyle = CRIM; c.lineWidth = 1.4;
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(85 + d * 20, 122 + i * 8); c.lineTo(85 + d * 38, 122 + i * 8 - d * 0); c.stroke(); }
  });
}

export function getIgrisSprites() {
  if (cache !== undefined) return cache;
  const cleave = bakeCleave();
  if (!cleave) return (cache = null);
  cache = { cleave, blade: bakeBlade(), sigil: bakeSigil(), fissure: bakeFissure(), shield: bakeShield(), helm: bakeHelm() };
  return cache;
}
