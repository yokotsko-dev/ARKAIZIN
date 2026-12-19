// Frame-based Cel Sprite Sheet Generator for Denji's Hybrid Animation Pipeline.
// Pre-bakes multi-frame sprite sheets onto offscreen canvases (zero external asset fetches, crisp vector-to-cel inkwork).
// Gracefully returns null in non-DOM test environments.

const TAU = Math.PI * 2;
const INK = '#0a0507';
const CRIMSON = '#d4162c';
const CRIMSON_HI = '#ff5468';
const CRIMSON_DK = '#6e0714';
const STEEL = '#d9e2ec';
const STEEL_DK = '#748294';
const SPARK = '#ffd166';
const WHITE = '#fffaf0';

let cache = null;

function mkCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// 1) Mechanical Chainsaw Guide Bar & Rotating Chain Teeth (8 frames, 192x72 each)
function bakeSawSheet() {
  const fw = 192, fh = 72, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  if (!sheet) return null;
  const ctx = sheet.getContext('2d');
  if (!ctx || typeof ctx.createLinearGradient !== 'function') return null;

  for (let f = 0; f < frames; f++) {
    const ox = f * fw;
    ctx.save();
    ctx.translate(ox + 26, fh / 2);

    // Sawtooth chain perimeter (advances with frame f)
    const barL = 136, barH = 13;
    const phase = f / frames;
    const teethCount = 14;
    ctx.fillStyle = STEEL;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < teethCount; i++) {
      const t = ((i + phase) / teethCount);
      // Top chain run
      const tx = 18 + t * (barL - 12);
      ctx.beginPath();
      ctx.moveTo(tx - 4, -barH);
      ctx.lineTo(tx + 1, -barH - 9);
      ctx.lineTo(tx + 7, -barH);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Bottom chain run (moving opposite direction)
      const bx = 18 + (1 - t) * (barL - 12);
      ctx.beginPath();
      ctx.moveTo(bx + 4, barH);
      ctx.lineTo(bx - 1, barH + 9);
      ctx.lineTo(bx - 7, barH);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // Nose sprocket teeth
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + ((i + phase) / 4) * Math.PI;
      const sx = barL + 4 + Math.cos(a) * barH;
      const sy = Math.sin(a) * barH;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a - 0.35) * 9, sy + Math.sin(a - 0.35) * 9);
      ctx.lineTo(sx + Math.cos(a + 0.5) * 6, sy + Math.sin(a + 0.5) * 6);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Steel guide bar body
    const grad = ctx.createLinearGradient(0, -barH, 0, barH);
    grad.addColorStop(0, STEEL);
    grad.addColorStop(0.5, '#f4f8fc');
    grad.addColorStop(1, STEEL_DK);
    ctx.fillStyle = grad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(12, -barH);
    ctx.lineTo(barL + 4, -barH);
    ctx.arc(barL + 4, 0, barH, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(12, barH);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Guide groove + blood stains along bar
    ctx.strokeStyle = STEEL_DK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(barL, 0);
    ctx.stroke();

    ctx.fillStyle = 'rgba(212, 22, 44, 0.72)';
    ctx.beginPath();
    ctx.moveTo(58, -barH + 2);
    ctx.lineTo(94, -barH + 2);
    ctx.lineTo(82, -2);
    ctx.lineTo(64, -4);
    ctx.closePath();
    ctx.fill();

    // Mechanical housing cowling (crimson + dark vents + ink)
    ctx.fillStyle = CRIMSON;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-20, -16);
    ctx.lineTo(24, -18);
    ctx.lineTo(34, -8);
    ctx.lineTo(34, 8);
    ctx.lineTo(22, 18);
    ctx.lineTo(-18, 15);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Highlight bevel on cowling
    ctx.fillStyle = CRIMSON_HI;
    ctx.beginPath();
    ctx.moveTo(-14, -13);
    ctx.lineTo(20, -15);
    ctx.lineTo(26, -8);
    ctx.lineTo(-14, -8);
    ctx.closePath();
    ctx.fill();

    // Exhaust louvers + rivets
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let v = -8; v <= 6; v += 7) {
      ctx.beginPath();
      ctx.moveTo(-10, v);
      ctx.lineTo(12, v);
      ctx.stroke();
    }
    ctx.fillStyle = STEEL;
    ctx.beginPath(); ctx.arc(24, -10, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(24, 10, 2.2, 0, TAU); ctx.fill();

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// 2) Sakuga Jagged Cross-Slash Smear Frames (8 frames, 220x220 each)
function bakeSmearSheet() {
  const fw = 220, fh = 220, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  if (!sheet) return null;
  const ctx = sheet.getContext('2d');
  if (!ctx || typeof ctx.createLinearGradient !== 'function') return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    const ox = f * fw + fw / 2, oy = fh / 2;
    ctx.save();
    ctx.translate(ox, oy);

    const sweep = Math.min(1, p * 1.45);
    const fade = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
    ctx.globalAlpha = fade;

    // Asymmetric jagged crescent arc with torn sawtooth edge
    const r = 82;
    const a0 = -Math.PI * 0.72;
    const a1 = a0 + Math.PI * 1.25 * sweep;
    const steps = 22;

    const outer = [], inner = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = a0 + (a1 - a0) * t;
      const jag = (i % 2 ? 12 : -4) * Math.sin(Math.PI * t);
      const thick = Math.sin(Math.PI * t) * (32 * (1 - p * 0.35));
      outer.push([Math.cos(a) * (r + jag), Math.sin(a) * (r + jag)]);
      inner.unshift([Math.cos(a) * Math.max(12, r - thick), Math.sin(a) * Math.max(12, r - thick)]);
    }

    ctx.fillStyle = CRIMSON;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    outer.concat(inner).forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hot white-gold cutting edge
    ctx.strokeStyle = p < 0.4 ? WHITE : SPARK;
    ctx.lineWidth = 4.5 * (1 - p * 0.5);
    ctx.beginPath();
    outer.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();

    // Trailing dry-brush ink streaks
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const ka = a0 + (a1 - a0) * (0.25 + k * 0.25);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ka) * (r - 18), Math.sin(ka) * (r - 18));
      ctx.lineTo(Math.cos(ka - 0.18) * (r + 18), Math.sin(ka - 0.18) * (r + 18));
      ctx.stroke();
    }

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// 3) Arterial Blood Fountain & Tendril Cel Sheet (8 frames, 180x180 each)
function bakeBloodSheet() {
  const fw = 180, fh = 180, frames = 8;
  const sheet = mkCanvas(fw * frames, fh);
  if (!sheet) return null;
  const ctx = sheet.getContext('2d');
  if (!ctx || typeof ctx.createLinearGradient !== 'function') return null;

  const jets = [
    { ang: -0.9, len: 76, w: 12 },
    { ang: -0.35, len: 86, w: 15 },
    { ang: 0.25, len: 68, w: 11 },
    { ang: 1.05, len: 58, w: 10 },
    { ang: -2.2, len: 62, w: 11 },
    { ang: 2.55, len: 54, w: 9 },
  ];

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    const ox = f * fw + fw / 2, oy = fh / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.globalAlpha = p < 0.7 ? 1 : Math.max(0, (1 - p) / 0.3);

    for (const j of jets) {
      const reach = j.len * (0.22 + 0.78 * (1 - (1 - p) ** 3));
      const root = j.len * Math.max(0, (p - 0.35) * 0.9);
      const ux = Math.cos(j.ang), uy = Math.sin(j.ang);
      const nx = -uy, ny = ux;
      const w0 = j.w * (1 - p * 0.65);

      ctx.fillStyle = CRIMSON;
      ctx.strokeStyle = CRIMSON_DK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ux * root + nx * w0 * 0.5, uy * root + ny * w0 * 0.5);
      ctx.quadraticCurveTo(ux * (root + reach) * 0.55 + nx * w0, uy * (root + reach) * 0.55 + ny * w0, ux * reach, uy * reach);
      ctx.quadraticCurveTo(ux * (root + reach) * 0.55 - nx * w0, uy * (root + reach) * 0.55 - ny * w0, ux * root - nx * w0 * 0.5, uy * root - ny * w0 * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Detached tip droplet in later frames
      if (p > 0.3) {
        const dx = ux * (reach + 10 + p * 14), dy = uy * (reach + 10 + p * 14) + p * p * 16;
        ctx.fillStyle = CRIMSON_HI;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 3.2 * (1 - p * 0.4), 5.5 * (1 - p * 0.4), j.ang + Math.PI / 2, 0, TAU);
        ctx.fill();
      }
    }

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

// 4) Manga Black-and-White Impact Frames (6 frames, 240x240 each)
function bakeImpactSheet() {
  const fw = 240, fh = 240, frames = 6;
  const sheet = mkCanvas(fw * frames, fh);
  if (!sheet) return null;
  const ctx = sheet.getContext('2d');
  if (!ctx || typeof ctx.createLinearGradient !== 'function') return null;

  for (let f = 0; f < frames; f++) {
    const p = f / (frames - 1);
    const ox = f * fw + fw / 2, oy = fh / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.globalAlpha = 1 - p * 0.72;

    const rays = 20;
    const even = f % 2 === 0;
    ctx.fillStyle = even ? INK : WHITE;
    ctx.strokeStyle = even ? WHITE : INK;
    ctx.lineWidth = 2;

    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + f * 0.14;
      const rIn = 18 + p * 26;
      const rOut = (i % 2 ? 112 : 84) * (0.7 + p * 0.45);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.09) * rIn, Math.sin(a - 0.09) * rIn);
      ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      ctx.lineTo(Math.cos(a + 0.09) * rIn, Math.sin(a + 0.09) * rIn);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Center jagged star core
    ctx.fillStyle = even ? WHITE : CRIMSON;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + f * 0.2;
      const rr = (i % 2 ? 40 : 14) * (1 - p * 0.4);
      i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
  return { canvas: sheet, fw, fh, frames };
}

export function getDenjiSprites() {
  if (cache) return cache;
  const saw = bakeSawSheet();
  if (!saw) return null;
  cache = {
    saw,
    smear: bakeSmearSheet(),
    blood: bakeBloodSheet(),
    impact: bakeImpactSheet(),
  };
  return cache;
}

export function drawSpriteFrame(ctx, sheet, frameIdx, x, y, { scale = 1, angle = 0, flipX = false, alpha = 1 } = {}) {
  if (!sheet || !ctx || !ctx.drawImage) return;
  const idx = ((Math.floor(frameIdx) % sheet.frames) + sheet.frames) % sheet.frames;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);
  const dw = sheet.fw * scale, dh = sheet.fh * scale;
  ctx.drawImage(sheet.canvas, idx * sheet.fw, 0, sheet.fw, sheet.fh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}
