// Shared helpers for the Igris / Cha Hae-In hybrid animation sets.
// Presentation only. Everything degrades to a no-op in headless Node (no document / no canvas).

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = p => 1 - (1 - clamp(p)) ** 3;
export const easeIn = p => clamp(p) ** 2;
export const easeInOut = p => { p = clamp(p); return p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; };
export const sizeOf = r => Math.min(124, Math.max(r.w, 60));
export const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;
export const angleOf = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Logical canvas size inside a vfx shape (the vfx context is scaled by devicePixelRatio).
export function viewOf(c) {
  try { const t = c.getTransform(); return { w: c.canvas.width / (t.a || 1), h: c.canvas.height / (t.d || 1) }; } catch { return { w: 1600, h: 900 }; }
}

// Bake a horizontal sprite sheet onto an offscreen canvas. fw/fh are logical sizes; px is the bake resolution.
export function bake(fw, fh, frames, px, paint) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = fw * px * frames; canvas.height = fh * px;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.createLinearGradient !== 'function') return null;
  for (let f = 0; f < frames; f++) {
    ctx.save();
    ctx.translate(f * fw * px, 0); ctx.scale(px, px);
    ctx.beginPath(); ctx.rect(0, 0, fw, fh); ctx.clip();
    paint(ctx, f, frames);
    ctx.restore();
  }
  return { canvas, fw, fh, frames, px };
}

// Draw one frame. (ax, ay) is the pivot inside the frame in logical px (default: centre) and is placed at (x, y).
export function drawFrame(c, sheet, idx, x, y, { scale = 1, sx, sy, angle = 0, flipX = false, flipY = false, alpha = 1, ax, ay } = {}) {
  if (!sheet || !c?.drawImage) return;
  const f = ((Math.floor(idx) % sheet.frames) + sheet.frames) % sheet.frames;
  const w = sheet.fw, h = sheet.fh, px = sheet.px;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.scale((flipX ? -1 : 1) * (sx ?? scale), (flipY ? -1 : 1) * (sy ?? scale));
  c.drawImage(sheet.canvas, f * w * px, 0, w * px, h * px, -(ax ?? sheet.ax ?? w / 2), -(ay ?? sheet.ay ?? h / 2), w, h);
  c.restore();
}

// WAAPI card / stage choreography, tracked by the playback controller.
export function animEl(k, el, keyframes, options) {
  if (!el?.animate) return;
  try { const anim = el.animate(keyframes, options); k.trackAnim?.(anim); } catch {}
}

export function directCamera(k, focus, { zoom = 1.03, dur = 760, delay = 0, shake = 5, tilt = 0.5 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const px = clamp((sr.left + sr.width / 2 - focus.x) / sr.width, -0.5, 0.5) * 26;
  const py = clamp((sr.top + sr.height / 2 - focus.y) / sr.height, -0.5, 0.5) * 18;
  const go = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
    { transform: `translate3d(${(px * 0.4).toFixed(1)}px,${(py * 0.4).toFixed(1)}px,0) scale(${(1 + (zoom - 1) * 0.4).toFixed(4)}) rotate(${(-tilt * 0.6).toFixed(2)}deg)`, offset: 0.2 },
    { transform: `translate3d(${(px + shake).toFixed(1)}px,${(py - shake * 0.6).toFixed(1)}px,0) scale(${zoom.toFixed(4)}) rotate(${tilt.toFixed(2)}deg)`, offset: 0.32 },
    { transform: `translate3d(${(px - shake * 0.8).toFixed(1)}px,${(py + shake * 0.5).toFixed(1)}px,0) scale(${zoom.toFixed(4)}) rotate(${(-tilt * 0.7).toFixed(2)}deg)`, offset: 0.4 },
    { transform: `translate3d(${(px * 0.5).toFixed(1)}px,${(py * 0.5).toFixed(1)}px,0) scale(${(1 + (zoom - 1) * 0.45).toFixed(4)}) rotate(0.1deg)`, offset: 0.66 },
    { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, go); else go();
}

// Full-view tint (source-over), used for the "stillness" beat before a strike.
export function dim(k, { delay = 0, dur = 500, alpha = 0.3, color = '4,2,7', peak = 0.35 } = {}) {
  k.addShape({ dur, delay, draw(c, p) {
    const { w, h } = viewOf(c);
    const a = p < peak ? p / peak : 1 - (p - peak) / (1 - peak);
    c.globalAlpha = alpha * clamp(a);
    c.fillStyle = `rgb(${color})`;
    c.fillRect(0, 0, w, h);
  } });
}
