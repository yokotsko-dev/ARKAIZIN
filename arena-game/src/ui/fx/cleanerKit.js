// Shared helpers for the Cleaners pair (Enjin, Riyo). Presentation only.
// Layers follow the Admin Studio contract: cel (sprites), procedural (canvas), gpu (WebGL), direction (card/camera).

export const TAU = Math.PI * 2;
export const clamp = v => Math.max(0, Math.min(1, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = p => 1 - (1 - clamp(p)) ** 3;
export const easeIn = p => clamp(p) ** 2;
export const easeInOut = p => { const t = clamp(p); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
export const size = r => Math.min(124, Math.max(r.w, 60));
export const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;

// A canvas shape with a plain wrapper (no automatic fade; each drawer owns its alpha).
export function shape(k, dur, delay, fn) {
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      c.lineCap = c.lineJoin = 'round';
      fn(c, p);
    },
  });
}

export function strokePts(c, pts, color, width) {
  c.strokeStyle = color; c.lineWidth = width;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

export const bez = (a, c, b, t) => {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
};
export const bezTan = (a, c, b, t) => ({ x: 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x), y: 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y) });

// WAAPI helper; animations are registered with the playback controller so Studio speed/pause/cancel apply.
export function animEl(k, el, keyframes, options) {
  if (!el?.animate) return;
  try {
    const anim = el.animate(keyframes, options);
    k.trackAnim?.(anim);
  } catch { /* presentation only */ }
}

export function directCamera(k, focus, { zoom = 1.03, dur = 760, delay = 0, shake = 5, roll = 0.5 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = Math.max(-0.5, Math.min(0.5, (sx - focus.x) / sr.width)) * 26;
  const panY = Math.max(-0.5, Math.min(0.5, (sy - focus.y) / sr.height)) * 18;
  const T = (x, y, s, r) => `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)}) rotate(${r.toFixed(2)}deg)`;
  const go = () => animEl(k, stage, [
    { transform: T(0, 0, 1, 0) },
    { transform: T(panX * 0.4, panY * 0.4, 1 + (zoom - 1) * 0.45, -roll * 0.6), offset: 0.22 },
    { transform: T(panX + shake, panY - shake * 0.6, zoom, roll), offset: 0.34 },
    { transform: T(panX - shake * 0.8, panY + shake * 0.5, zoom, -roll * 0.7), offset: 0.42 },
    { transform: T(panX * 0.6, panY * 0.6, 1 + (zoom - 1) * 0.5, roll * 0.25), offset: 0.64 },
    { transform: T(0, 0, 1, 0) },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, go); else go();
}

// Straight streaks racing along a direction (wind, speed lines). Each line is its own tapered stroke.
export function streaks(k, x, y, ang, { n = 7, spread = 60, travel = 180, len = 70, delay = 0, dur = 260, color = '#e6fff0', width = 2.4, jitter = 1 } = {}) {
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  for (let i = 0; i < n; i++) {
    const off = (n === 1 ? 0 : (i / (n - 1) - 0.5)) * spread + k.rnd(-6, 6) * jitter;
    const l = len * k.rnd(0.6, 1.3), sp = travel * k.rnd(0.8, 1.2), d0 = k.rnd(0, 50);
    shape(k, dur, delay + d0, (c, p) => {
      const head = ease(p) * sp, tail = Math.max(0, head - l * (1 - p * 0.5));
      c.globalAlpha = clamp((1 - p) * 2.2) * 0.9;
      strokePts(c, [[x + nx * off + ux * tail, y + ny * off + uy * tail], [x + nx * off + ux * head, y + ny * off + uy * head]], color, width * (1 - p * 0.5));
    });
  }
}

// Tumbling scraps from the refuse pit, blown outward.
export function scraps(k, x, y, n, { dirX = 0, dirY = 0, spread = TAU, delay = 0, speed = [140, 420], colors = ['#e9dfba', '#7ee0a8', '#9aa6c8', '#f3ead0'], g = 160, size = [3, 7] } = {}) {
  k.at(delay, () => {
    const base = Math.atan2(dirY, dirX), directed = dirX || dirY;
    for (let i = 0; i < n; i++) {
      const ang = directed ? base + k.rnd(-spread / 2, spread / 2) : k.rnd(0, TAU), sp = k.rnd(speed[0], speed[1]);
      k.addParticle({
        x: x + k.rnd(-10, 10), y: y + k.rnd(-10, 10),
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40,
        g, drag: 1.5, life: k.rnd(380, 760), size: k.rnd(size[0], size[1]),
        rot: ang, vr: k.rnd(-12, 12), shape: i % 5 === 0 ? 'drop' : 'shard',
        color: colors[i % colors.length], shrink: true,
      });
    }
  });
}

// Hex guard pane that cracks and breaks apart. Used when a guard is shattered or cut.
export function hexShatter(k, r, { delay = 0, dur = 520, color = '#cffff0', edge = '#3ad39a', cut = null } = {}) {
  const R = Math.min(70, Math.max(r.w, 60) * 0.62);
  const v = i => [Math.cos((i / 6) * TAU + Math.PI / 6) * R, Math.sin((i / 6) * TAU + Math.PI / 6) * R * 0.92];
  shape(k, dur, delay, (c, p) => {
    c.save(); c.translate(r.x, r.y);
    const brk = clamp((p - 0.28) / 0.72);
    c.globalAlpha = clamp((1 - p) * 1.8);
    for (let i = 0; i < 6; i++) {
      const [x0, y0] = v(i), [x1, y1] = v((i + 1) % 6);
      const mx = (x0 + x1) / 3, my = (y0 + y1) / 3, d = ease(brk) * 46, a = Math.atan2(my, mx);
      c.save();
      c.translate(Math.cos(a) * d, Math.sin(a) * d + brk * brk * 26);
      c.rotate((i % 2 ? 1 : -1) * brk * 0.9);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(x0, y0); c.lineTo(x1, y1); c.closePath();
      c.fillStyle = `rgba(160,255,225,${0.16 * (1 - brk)})`; c.fill();
      c.strokeStyle = edge; c.lineWidth = 3.2; c.stroke();
      c.strokeStyle = color; c.lineWidth = 1.4; c.stroke();
      c.restore();
    }
    if (cut) strokePts(c, [[-cut.x * R * 1.4, -cut.y * R * 1.4], [cut.x * R * 1.4, cut.y * R * 1.4]], '#fff', 2.2 * (1 - brk));
    c.restore();
  });
}
