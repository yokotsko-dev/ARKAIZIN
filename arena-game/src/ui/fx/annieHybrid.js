// Annie Leonhart — Martial Arts Counter & Titan Crystal Hardening Hybrid Choreography
// Combines:
//   A) High-Res Luminance-Keyed VFX Assets (/assets/fx/annie-kick.jpg, /assets/fx/annie-crystal.jpg)
//   B) Frame-Based Cel Sprite Sheets (phase4Sprites.js: hardened roundhouse arc smear, diamond prism burst)
//   C) Procedural Canvas 2D (crystal splinters, martial-arts footwork arcs, Female Titan scream pull-waves)
//   D) GPU WebGL Post-FX & WAAPI Direction (crystal azure/gold shockwaves, roundhouse pivot lunge, hit crush recoil)

import { preloadTextures, drawKeyedTexture } from './hybridAssets.js';
import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const TEX_KICK = '/assets/fx/annie-kick.jpg';
const TEX_CRYSTAL = '/assets/fx/annie-crystal.jpg';
preloadTextures([TEX_KICK, TEX_CRYSTAL]);

const HIT = 225;
const INK = '#0a0c14';
const CRYSTAL = '#58d8ff';
const CRYSTAL_HI = '#e8fbff';
const GOLD = '#ffd452';
const TITAN_RED = '#ff4f5e';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(124, Math.max(r.w, 60));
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

function crystalShards(k, x, y, count, { delay = 0, floorY } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(0, Math.PI * 2);
      const sp = k.rnd(110, 290);
      k.addParticle({
        x: x + k.rnd(-14, 14),
        y: y + k.rnd(-14, 14),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 55,
        g: 520,
        drag: 1.4,
        life: k.rnd(280, 520),
        size: k.rnd(4, 9),
        rot: k.rnd(0, 6),
        vr: k.rnd(-10, 10),
        shape: 'shard',
        color: i % 3 === 0 ? GOLD : i % 2 ? CRYSTAL : CRYSTAL_HI,
        floorY,
        bounce: 0.45,
        shrink: true,
      });
    }
  });
}

function celSeq(k, key, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 300, moveTo = null } = {}) {
  const sp = getPhase4Sprites('annie');
  const sheet = sp?.[key];
  if (!sheet) return;
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      const q = ease(p);
      const cx = moveTo ? x + (moveTo.x - x) * q : x;
      const cy = moveTo ? y + (moveTo.y - y) * q : y;
      const idx = Math.min(sheet.frames - 1, Math.floor(p * sheet.frames));
      drawSpriteFrame(c, sheet, idx, cx, cy, { scale, angle, flipX });
      c.restore();
    },
  });
}

function keyedArt(k, url, x, y, { w = 210, h = 210, angle = 0, delay = 0, dur = 420, zoomFrom = 0.68, zoomTo = 1.12, scaleX = 1 } = {}) {
  k.addShape({
    dur,
    delay,
    draw(c, p) {
      const q = ease(p);
      const sc = zoomFrom + (zoomTo - zoomFrom) * q;
      const alpha = p < 0.14 ? p / 0.14 : p > 0.72 ? (1 - p) / 0.28 : 1;
      drawKeyedTexture(c, url, x, y, { w: w * sc, h: h * sc, angle, alpha: clamp(alpha), scaleX });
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

function directCamera(k, pt, { zoom = 1.042, dur = 840, delay = 0, shakeAmp = 7.5 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 26;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 18;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.5).toFixed(4)})`, offset: 0.2 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.6).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.34 },
    { transform: `translate3d(${(panX - shakeAmp * 0.7).toFixed(1)}px, ${(panY + shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`, offset: 0.44 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Annie's exact mechanics in engine/
// =========================================================================
export function planAnnie(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const loss = id => num(id, /^-\d+ HP$/);
  const gain = id => num(id, /^\+\d+ HP$/);
  const lost = id => ko(id) || loss(id) > 0;
  const home = (u, eff) => u.home?.[1] === eff && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) Martial Arts Counter-Kick (Attack & Core Strike — empowered when actor.struck === true; Hardening Ability adds armor in home arena)
  if ((attack || (kind === 'core' && actor)) && who === 'annie') {
    const counterEmpowered = Boolean(attack && actor.struck);
    const hardenedBoost = Boolean(attack && home(actor, 'armor') && gain(actor.uid) > 0);
    add('counterKick', actor, { ...(attack ? { target: target.uid } : { core: true }), counterEmpowered, hardenedBoost });
  }

  // 2) Martial Guard Stance (Defend)
  if (kind === 'defend' && who === 'annie') {
    add('crystalStance', actor, {});
  }

  // 3) Crystal Hardening Cocoon (Guard Hit: 0 damage + freezes Annie inside Crystal)
  if (attack && target.characterId === 'annie' && target.defending && !lost(target.uid) && (target.stunned || has(target.uid, /^Stunned$/))) {
    add('crystalCocoon', target, { attacker: actor.uid });
  }

  // 4) Female Titan's Scream (Play: pulls weakest enemy from another arena into Annie's arena)
  if (kind === 'play' && who === 'annie') {
    const pulled = units.filter(e => e.side !== actor.side && has(e.uid, /^to /)).map(e => e.uid);
    add('titanScream', actor, { others: pulled });
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const ANNIE = {
  // 1) ATTACK: Pivot Guard Windup -> Hardened Roundhouse Kick Crescent -> Crystalline Impact Fracture
  counterKick(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const amp = e.counterEmpowered ? 1.2 : 1;

    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: e.counterEmpowered ? 1.048 : 1.036, dur: 840, shakeAmp: e.counterEmpowered ? 9.5 : 7 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      const dx = (t.x - a.x) * 0.36, dy = (t.y - a.y) * 0.36;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
        { transform: `translate3d(${(-ux * 14).toFixed(1)}px, 6px, 0) scale(0.92, 1.06) rotate(${(-ux * 12).toFixed(1)}deg)`, offset: 0.17 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.12, 0.92) rotate(${(ux * 18).toFixed(1)}deg)`, offset: 0.34 },
        { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
      ], { duration: 660, easing: 'cubic-bezier(0.2, 0.92, 0.28, 1)' });
      if (tCard) {
        k.at(HIT - 15, () => animEl(k, tCard, [
          { transform: 'translate3d(0,0,0) scale(1)' },
          { transform: `translate3d(${(ux * 15).toFixed(1)}px, ${(uy * 12).toFixed(1)}px, 0) rotate(${(ux * 12).toFixed(1)}deg) scale(0.9, 1.06)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0) scale(1)' },
        ], { duration: 420, easing: 'ease-out' }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 820, strength: e.counterEmpowered ? 0.8 : 0.65, color: [0.02, 0.08, 0.16] });
      k.gl.glPulse(a.x, a.y, { dur: 240, radius: 0.15, thickness: 0.024, chroma: 0.012, intensity: 0.85, kind: 1, color: [0.35, 0.82, 1.0] });
      k.at(HIT - 12, () => k.gl.glImpactFlash({ dur: 100, strength: e.counterEmpowered ? 0.96 : 0.82, color: [0.85, 0.96, 1.0] }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, {
        dur: 490,
        radius: 0.26 * amp,
        thickness: 0.032,
        chroma: 0.018,
        intensity: 1.12,
        kind: 1,
        color: e.counterEmpowered ? [1.0, 0.84, 0.3] : [0.32, 0.84, 1.0],
      }));
    }

    if (hasLayer(e, 'cel')) {
      keyedArt(k, TEX_KICK, t.x, t.y, { w: 230 * amp, h: 230 * amp, angle: ang - 0.55, delay: HIT - 45, dur: 430, zoomFrom: 0.72, zoomTo: 1.16 });
      celSeq(k, 'kick', a.x, a.y, { scale: 0.72 * amp, angle: ang, delay: 40, dur: 230, moveTo: t });
      k.at(HIT - 20, () => {
        celSeq(k, 'kick', t.x, t.y, { scale: (s / 108) * amp, angle: ang + 1.2, flipX: true, dur: 280 });
      });
    }

    if (hasLayer(e, 'procedural')) {
      // Sweeping Muay-Thai roundhouse crescent arc connecting Annie to target
      draw(k, 230, 65, (c, p) => {
        const q = ease(p * 1.7);
        const mx = (a.x + t.x) / 2 - uy * 48, my = (a.y + t.y) / 2 + ux * 48;
        const pts = Array.from({ length: 14 }, (_, i) => {
          const u = (i / 13) * q, v = 1 - u;
          return [v * v * a.x + 2 * v * u * mx + u * u * t.x, v * v * a.y + 2 * v * u * my + u * u * t.y];
        });
        path(c, pts, INK, 10);
        path(c, pts, CRYSTAL, 5.5);
        path(c, pts, e.counterEmpowered ? GOLD : CRYSTAL_HI, 2.2);
      });
      crystalShards(k, t.x, t.y, e.counterEmpowered ? 22 : 14, { delay: HIT, floorY: t.y + t.h * 0.5 });
      if (e.hardenedBoost) {
        crystalShards(k, a.x, a.y, 10, { delay: HIT + 60, floorY: a.y + a.h * 0.5 });
      }
    }
  },

  // 2) DEFENSE STANCE: Martial Muay-Thai High Guard + Crystal Knuckle Facets
  crystalStance(k, a, t, e) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.06, 0.94) rotate(-3deg)', offset: 0.28 },
        { transform: 'scale(1)' },
      ], { duration: 460, easing: 'ease-out' });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 460, radius: 0.16, thickness: 0.024, chroma: 0.012, intensity: 0.82, kind: 0, color: [0.35, 0.85, 1.0] });
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'crystal', a.x, a.y, { scale: 0.68, dur: 520 });
    }
    if (hasLayer(e, 'procedural')) {
      // Paired diamond crystal gauntlets flashing cleanly across card flanks
      draw(k, 560, 0, (c, p) => {
        const g = ease(p * 3);
        for (const d of [-1, 1]) {
          const cx = a.x + d * a.w * 0.44, cy = a.y;
          path(c, [[cx, cy - s * 0.34 * g], [cx + d * 12, cy], [cx, cy + s * 0.34 * g], [cx - d * 6, cy]], INK, 3.2, CRYSTAL);
          path(c, [[cx, cy - s * 0.2 * g], [cx + d * 5, cy], [cx, cy + s * 0.2 * g]], CRYSTAL_HI, 1.6);
        }
      });
      crystalShards(k, a.x, a.y, 8, { delay: 40, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) PASSIVE GUARD (CRYSTAL HARDENING): Diamond Titan Crystal Chrysalis deflects hit completely
  crystalCocoon(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.4 };
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.036, dur: 760, delay: HIT - 90, shakeAmp: 5 });
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.96)', offset: 0.3 },
        { transform: 'scale(1.03)', offset: 0.6 },
        { transform: 'scale(1)' },
      ], { duration: 640 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 30, () => {
        k.gl.glImpactFlash({ dur: 90, strength: 0.72, color: [0.8, 0.96, 1.0] });
        k.gl.glPulse(a.x, a.y, { dur: 520, radius: 0.24, thickness: 0.03, chroma: 0.018, intensity: 1.0, kind: 0, color: [0.35, 0.88, 1.0] });
      });
    }
    if (hasLayer(e, 'cel')) {
      keyedArt(k, TEX_CRYSTAL, a.x, a.y, { w: 215, h: 215, delay: HIT - 110, dur: 660, zoomFrom: 0.65, zoomTo: 1.04 });
      celSeq(k, 'crystal', a.x, a.y, { scale: 0.88, delay: HIT - 100, dur: 580 });
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 200, HIT - 130, (c, p) => {
        const q = ease(p * 1.6);
        path(c, [[from.x, from.y], [from.x + (a.x - from.x) * q, from.y + (a.y - from.y) * q]], GOLD, 4);
      });
      crystalShards(k, a.x, a.y, 18, { delay: HIT - 20, floorY: a.y + a.h * 0.5 });
    }
  },

  // 4) PLAY SPECIAL (FEMALE TITAN'S SCREAM): Crimson-gold Titan spire & sonic waves pulling enemy across arenas
  titanScream(k, a, t, e, more) {
    const s = size(a);
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.042, dur: 820, shakeAmp: 6.5 });
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.12) translateY(-6px)', offset: 0.3 },
        { transform: 'scale(1)' },
      ], { duration: 640 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 760, strength: 0.72, color: [0.16, 0.04, 0.02] });
      k.at(120, () => k.gl.glPulse(a.x, a.y, { dur: 540, radius: 0.28, thickness: 0.032, chroma: 0.02, intensity: 1.08, kind: 2, color: [1.0, 0.76, 0.22] }));
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'crystal', a.x, a.y, { scale: 0.78, delay: 90, dur: 460 });
    }
    if (hasLayer(e, 'procedural')) {
      // Gold Titan lightning bolt strikes Annie + outward crimson-gold sonic scream arcs pulling foes in
      draw(k, 380, 0, (c, p) => {
        const bolt = [[a.x - 10, a.y - a.h * 1.4], [a.x + 14, a.y - a.h * 0.7], [a.x - 8, a.y - a.h * 0.3], [a.x, a.y]];
        path(c, bolt, INK, 8);
        path(c, bolt, GOLD, 4.5);
        for (const r of [0.5, 0.85, 1.2]) {
          const rad = s * r * (0.4 + p * 0.9);
          c.strokeStyle = TITAN_RED; c.lineWidth = Math.max(1.2, 3.5 * (1 - p));
          c.beginPath(); c.arc(a.x, a.y, rad, 0, Math.PI * 2); c.stroke();
        }
      });
      (more.others ?? []).forEach((f, i) => {
        draw(k, 400, 120 + i * 60, (c, p) => {
          const q = ease(p * 1.6);
          path(c, [[f.x, f.y], [f.x + (a.x - f.x) * (1 - q * 0.4), f.y + (a.y - f.y) * (1 - q * 0.4)]], GOLD, 3.5);
        });
      });
    }
  },
};
