// Yoo Jinho — Disciplined Hunter Swordplay, Heavy Plate & Loyal Shield Hybrid Choreography
// Combines:
//   A) High-Res Luminance-Keyed VFX Assets (/assets/fx/yoo-slash.jpg, /assets/fx/yoo-shield.jpg)
//   B) Frame-Based Cel Sprite Sheets (phase4Sprites.js: tempered heater shield, steel-and-gold slash arc)
//   C) Procedural Canvas 2D (steel sparks, determination shield-bash stance lock, potion-green ally mend ribbons)
//   D) GPU WebGL Post-FX & WAAPI Direction (grounded steel-gold shockwaves, steadfast brace, interposing rescue dash)

import { preloadTextures, drawKeyedTexture } from './hybridAssets.js';
import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const TEX_SLASH = '/assets/fx/yoo-slash.jpg';
const TEX_SHIELD = '/assets/fx/yoo-shield.jpg';
preloadTextures([TEX_SLASH, TEX_SHIELD]);

const HIT = 225;
const INK = '#0a0d14';
const GOLD = '#e5b85c';
const STEEL = '#cbd7e6';
const POTION = '#5de89f';
const WHITE = '#fffcf0';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(122, Math.max(r.w, 58));
const hasLayer = (e, name) => !e.layers || e.layers === 'all' || e.layers === name;

const draw = (k, dur, delay, fn) => k.addShape({
  dur,
  delay,
  draw(c, p) {
    c.globalAlpha = clamp((1 - p) * 3.0);
    c.lineCap = c.lineJoin = 'round';
    fn(c, p);
  },
});

function path(c, pts, stroke, width, fill) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
  if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

function steelSparks(k, x, y, count, { delay = 0, floorY, emerald = false } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(0, Math.PI * 2);
      const sp = k.rnd(95, 260);
      k.addParticle({
        x: x + k.rnd(-12, 12),
        y: y + k.rnd(-12, 12),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 45,
        g: 480,
        drag: 1.5,
        life: k.rnd(240, 480),
        size: k.rnd(3.5, 8),
        rot: a,
        vr: k.rnd(-10, 10),
        shape: emerald && i % 3 === 0 ? 'ember' : 'bolt',
        color: emerald && i % 3 === 0 ? POTION : i % 2 ? GOLD : WHITE,
        floorY,
        bounce: 0.42,
        shrink: true,
      });
    }
  });
}

function healRibbon(k, from, to, delay, dur = 420) {
  draw(k, dur, delay, (c, p) => {
    const q = ease(p * 1.8);
    const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 34;
    const pts = Array.from({ length: 14 }, (_, i) => {
      const t = (i / 13) * q, u = 1 - t;
      return [u * u * from.x + 2 * u * t * mx + t * t * to.x, u * u * from.y + 2 * u * t * my + t * t * to.y];
    });
    path(c, pts, '#1f6e49', 6);
    path(c, pts, POTION, 3);
  });
}

function celSeq(k, key, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 320 } = {}) {
  const sp = getPhase4Sprites('yoo');
  const sheet = sp?.[key];
  if (!sheet) return;
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      const idx = Math.min(sheet.frames - 1, Math.floor(p * sheet.frames));
      drawSpriteFrame(c, sheet, idx, x, y, { scale, angle, flipX });
      c.restore();
    },
  });
}

function keyedArt(k, url, x, y, { w = 215, h = 215, angle = 0, delay = 0, dur = 440, zoomFrom = 0.72, zoomTo = 1.1 } = {}) {
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      const q = ease(p);
      const sc = zoomFrom + (zoomTo - zoomFrom) * q;
      const alpha = p < 0.14 ? p / 0.14 : p > 0.72 ? (1 - p) / 0.28 : 1;
      drawKeyedTexture(c, url, x, y, { w: w * sc, h: h * sc, angle, alpha: clamp(alpha) });
    },
  });
}

function animEl(k, el, frames, opts) {
  if (!el?.animate) return;
  try {
    const anim = el.animate(frames, opts);
    k.trackAnim?.(anim);
  } catch {}
}

function directCamera(k, pt, { zoom = 1.032, dur = 760, delay = 0, shakeAmp = 5.5 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 24;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 16;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.45).toFixed(4)})`, offset: 0.2 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.34 },
    { transform: `translate3d(${(panX - shakeAmp * 0.6).toFixed(1)}px, ${(panY + shakeAmp * 0.4).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.44 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Yoo Jinho's exact mechanics in engine/
// =========================================================================
export function planYoo(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const gain = id => num(id, /^\+\d+ HP$/);
  const mates = u => units.filter(e => e.side === u.side && e.uid !== u.uid && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) Vice Guildmaster Shield (Attack & Core Strike — raises shield automatically when fighting beside an ally)
  if ((attack || (kind === 'core' && actor)) && who === 'yoo') {
    const autoGuard = has(actor.uid, /^Guard!$/);
    add('guildSlash', actor, { ...(attack ? { target: target.uid } : { core: true }), autoGuard });
  }

  // 2) Heavy Plate Guard Stance (Defend)
  if (kind === 'defend' && who === 'yoo') {
    add('heavyPlateStance', actor, {});
  }

  // 3) Heavy Plate Mitigation & Guild Potion Mend (Guard Hit)
  if (attack && target.characterId === 'yoo' && target.defending && !ko(target.uid)) {
    const healedAlly = mates(target).find(m => gain(m.uid) > 0);
    add('heavyPlateBlock', target, { attacker: actor.uid, ...(healedAlly ? { to: healedAlly.uid } : {}) });
  }

  // 4) Loyal Shield Rescue (viceguild passive: steps in front of an ally's fatal blow, survives ally & drops Yoo 12 HP)
  if (attack && actor.side !== target.side) {
    const protector = units.find(u =>
      u.side === target.side &&
      u.uid !== target.uid &&
      u.arena === target.arena &&
      u.characterId === 'yoo' &&
      !u.savedAlly &&
      !ko(target.uid) &&
      target.hp <= 20 &&
      has(u.uid, /^-\d+ HP$/)
    );
    if (protector) {
      add('loyalShield', protector, { to: target.uid, attacker: actor.uid });
    }
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const YOO = {
  // 1) ATTACK: Steadfast Step -> Sword Slash & Shield-Bash -> Immediate Guard Lock beside Ally
  guildSlash(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);

    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: 1.032, dur: 760, shakeAmp: 5.5 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      const dx = (t.x - a.x) * 0.34, dy = (t.y - a.y) * 0.34;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-ux * 10).toFixed(1)}px, 5px, 0) scale(0.95, 1.04)`, offset: 0.18 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.08, 0.94) rotate(${(ux * 7).toFixed(1)}deg)`, offset: 0.35 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 640, easing: 'ease-out' });
      if (tCard) {
        k.at(HIT - 10, () => animEl(k, tCard, [
          { transform: 'translate3d(0,0,0)' },
          { transform: `translate3d(${(ux * 9).toFixed(1)}px, ${(uy * 8).toFixed(1)}px, 0) scale(0.94)`, offset: 0.22 },
          { transform: 'translate3d(0,0,0)' },
        ], { duration: 360 }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 720, strength: 0.56, color: [0.06, 0.05, 0.02] });
      k.at(HIT - 10, () => k.gl.glPulse(t.x, t.y, { dur: 420, radius: 0.22, thickness: 0.026, chroma: 0.014, intensity: 0.92, kind: 0, color: [0.92, 0.72, 0.28] }));
    }

    if (hasLayer(e, 'cel')) {
      keyedArt(k, TEX_SLASH, t.x, t.y, { w: 220, h: 220, angle: ang + 0.45, delay: HIT - 45, dur: 420, zoomFrom: 0.72, zoomTo: 1.1 });
      celSeq(k, 'sword', t.x, t.y, { scale: s / 110, angle: ang, delay: HIT - 25, dur: 280 });
      if (e.autoGuard) {
        k.at(HIT + 110, () => celSeq(k, 'shield', a.x, a.y, { scale: 0.64, dur: 380 }));
      }
    }

    if (hasLayer(e, 'procedural')) {
      draw(k, 210, 60, (c, p) => {
        const q = ease(p * 1.7);
        path(c, [[a.x, a.y], [a.x + (t.x - a.x) * q, a.y + (t.y - a.y) * q]], STEEL, 5);
        path(c, [[a.x, a.y], [a.x + (t.x - a.x) * q, a.y + (t.y - a.y) * q]], GOLD, 2.2);
      });
      steelSparks(k, t.x, t.y, 14, { delay: HIT, floorY: t.y + t.h * 0.5 });
      if (e.autoGuard) steelSparks(k, a.x, a.y, 8, { delay: HIT + 120, floorY: a.y + a.h * 0.5 });
    }
  },

  // 2) DEFENSE STANCE: Raises Heavy Armor Heater Shield
  heavyPlateStance(k, a, t, e) {
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.06, 0.94) translateY(3px)', offset: 0.3 },
        { transform: 'scale(1)' },
      ], { duration: 460 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 460, radius: 0.16, thickness: 0.022, chroma: 0.012, intensity: 0.78, kind: 0, color: [0.85, 0.68, 0.3] });
    }
    if (hasLayer(e, 'cel')) {
      keyedArt(k, TEX_SHIELD, a.x, a.y, { w: 200, h: 200, delay: 0, dur: 520, zoomFrom: 0.72, zoomTo: 1.04 });
      celSeq(k, 'shield', a.x, a.y, { scale: 0.66, delay: 30, dur: 460 });
    }
    if (hasLayer(e, 'procedural')) {
      steelSparks(k, a.x, a.y, 10, { delay: 50, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) GUARD HIT (HEAVY PLATE): Heavy Plate tanks the blow & shares Raid Potion Mist with Ally (+8 HP)
  heavyPlateBlock(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.35 };
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.028, dur: 620, delay: HIT - 80, shakeAmp: 5.5 });
      const card = k.cardEl?.(e.actor);
      k.at(HIT - 30, () => animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.94, 1.05)', offset: 0.28 },
        { transform: 'scale(1)' },
      ], { duration: 380 }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 20, () => k.gl.glPulse(a.x, a.y, { dur: 440, radius: 0.21, thickness: 0.026, chroma: 0.015, intensity: 0.88, kind: 0, color: [0.85, 0.72, 0.32] }));
    }
    if (hasLayer(e, 'cel')) {
      k.at(HIT - 105, () => keyedArt(k, TEX_SHIELD, a.x, a.y, { w: 215, h: 215, dur: 540, zoomFrom: 0.74, zoomTo: 1.06 }));
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 200, HIT - 120, (c, p) => {
        const q = ease(p * 1.6);
        path(c, [[from.x, from.y], [from.x + (a.x - from.x) * q, from.y + (a.y - from.y) * q]], STEEL, 4);
      });
      steelSparks(k, a.x, a.y, 16, { delay: HIT - 15, floorY: a.y + a.h * 0.5, emerald: true });
      if (more.to) healRibbon(k, a, more.to, HIT + 60, 440);
    }
  },

  // 4) PASSIVE SAVE (LOYAL SHIELD): Yoo throws himself in front of a fatal blow to keep an ally standing
  loyalShield(k, a, t, e, more) {
    const ally = more.to; if (!ally) return;
    if (hasLayer(e, 'direction')) {
      directCamera(k, ally, { zoom: 1.038, dur: 820, delay: HIT - 80, shakeAmp: 7 });
      const card = k.cardEl?.(e.actor);
      const dx = (ally.x - a.x) * 0.65, dy = (ally.y - a.y) * 0.65;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.08, 0.94)`, offset: 0.3 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.02)`, offset: 0.6 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 680, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 30, () => {
        k.gl.glImpactFlash({ dur: 90, strength: 0.72, color: [1.0, 0.92, 0.68] });
        k.gl.glPulse(ally.x, ally.y, { dur: 480, radius: 0.24, thickness: 0.028, chroma: 0.016, intensity: 1.0, kind: 0, color: [0.95, 0.76, 0.3] });
      });
    }
    if (hasLayer(e, 'cel')) {
      k.at(HIT - 95, () => keyedArt(k, TEX_SHIELD, ally.x, ally.y, { w: 220, h: 220, dur: 580, zoomFrom: 0.72, zoomTo: 1.08 }));
      k.at(HIT - 60, () => celSeq(k, 'shield', ally.x, ally.y, { scale: 0.74, dur: 480 }));
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 250, HIT - 120, (c, p) => {
        const q = ease(p * 1.8);
        path(c, [[a.x, a.y], [a.x + (ally.x - a.x) * q, a.y + (ally.y - a.y) * q]], GOLD, 6);
        path(c, [[a.x, a.y], [a.x + (ally.x - a.x) * q, a.y + (ally.y - a.y) * q]], WHITE, 2.5);
      });
      steelSparks(k, ally.x, ally.y, 18, { delay: HIT, floorY: ally.y + ally.h * 0.5, emerald: true });
    }
  },
};
