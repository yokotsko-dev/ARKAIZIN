// Shared offscreen asset loader + black-background luminance-to-alpha keying for Hybrid VFX artwork.
// Caches keyed offscreen canvases on first load and safely no-ops in non-DOM test runtimes.

const texCache = new Map();

function keyDarkBackgroundToCanvas(img) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (!w || !h || typeof document === 'undefined') return null;

  // Downscale large generated art to crisp 512px max dimension for fast 60fps drawImage blitting
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));

  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, cw, ch);
  try {
    const imgData = ctx.getImageData(0, 0, cw, ch);
    const d = imgData.data;
    const edge = Math.max(8, Math.round(Math.min(cw, ch) * 0.08));

    for (let y = 0; y < ch; y++) {
      const ey = y < edge ? y / edge : y >= ch - edge ? (ch - 1 - y) / edge : 1;
      for (let x = 0; x < cw; x++) {
        const ex = x < edge ? x / edge : x >= cw - edge ? (cw - 1 - x) / edge : 1;
        const borderFade = Math.min(ex, ey);
        const idx = (y * cw + x) * 4;
        const r = d[idx], g = d[idx + 1], b = d[idx + 2], a = d[idx + 3];
        if (a === 0) continue;

        const lum = Math.max(r, g, b);
        if (lum <= 16 || borderFade <= 0) {
          d[idx + 3] = 0;
          continue;
        }
        const keyAlpha = lum >= 72 ? 1 : (lum - 16) / 56;
        const finalAlpha = keyAlpha * borderFade;
        d[idx + 3] = Math.round(a * finalAlpha);
        // Un-premultiply dark bleed slightly so semi-transparent glow stays crisp
        if (finalAlpha > 0.08 && finalAlpha < 0.98) {
          const boost = Math.min(1.6, 1 / Math.max(0.45, finalAlpha));
          d[idx] = Math.min(255, Math.round(r * boost));
          d[idx + 1] = Math.min(255, Math.round(g * boost));
          d[idx + 2] = Math.min(255, Math.round(b * boost));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    return img;
  }
  return c;
}

export function getKeyedTexture(url) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  let entry = texCache.get(url);
  if (!entry) {
    entry = { ready: false, canvas: null };
    texCache.set(url, entry);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      entry.canvas = keyDarkBackgroundToCanvas(img);
      entry.ready = Boolean(entry.canvas);
    };
    img.onerror = () => { entry.ready = false; };
    img.src = url;
  }
  return entry.ready ? entry.canvas : null;
}

export function preloadTextures(urls) {
  urls.forEach(u => getKeyedTexture(u));
}

export function drawKeyedTexture(ctx, url, x, y, {
  w = 160,
  h = 160,
  angle = 0,
  alpha = 1,
  scaleX = 1,
  scaleY = 1,
  blend = 'source-over',
} = {}) {
  const tex = getKeyedTexture(url);
  if (!tex || !ctx?.drawImage) return false;
  ctx.save();
  ctx.globalCompositeOperation = blend;
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  ctx.drawImage(tex, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}
