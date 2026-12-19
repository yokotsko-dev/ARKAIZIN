// Rudo Surebrec — 3R Watchman Gloves & Living Jinki Hybrid Choreography
// Combines:
//   A) High-Res Luminance-Keyed VFX Assets (/assets/fx/rudo-jinki.jpg, /assets/fx/rudo-gloves.jpg)
//   B) Frame-Based Cel Sprite Sheets (phase4Sprites.js: flying scrap gears & rebar spikes, stitched Watchman X-glyph)
//   C) Procedural Canvas 2D (taut chain trajectories, crumbling trash-to-dust shrapnel, Jinki Construct assembly)
//   D) GPU WebGL Post-FX & WAAPI Direction (ember-crimson shockwaves, ferocious rebellious lunge, scrap-burst recoil)

import { preloadTextures, drawKeyedTexture } from './hybridAssets.js';
import { getPhase4Sprites, drawSpriteFrame } from './phase4Sprites.js';

const TEX_JINKI = '/assets/fx/rudo-jinki.jpg';
const TEX_GLOVES = '/assets/fx/rudo-gloves.jpg';
preloadTextures([TEX_JINKI, TEX_GLOVES]);

const HIT = 235;
const INK = '#0a0605';
const EMBER = '#ff6328';
const RUST = '#8f472e';
const ASH = '#d4c3b4';
const GOLD = '#ffb647';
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

function scrapShards(k, x, y, count, { delay = 0, floorY } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < count; i++) {
      const a = k.rnd(0, Math.PI * 2);
      const sp = k.rnd(105, 310);
      k.addParticle({
        x: x + k.rnd(-16, 16),
        y: y + k.rnd(-14, 14),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 65,
        g: 560,
        drag: 1.3,
        life: k.rnd(300, 560),
        size: k.rnd(4, 9.5),
        rot: k.rnd(0, 6),
        vr: k.rnd(-12, 12),
        shape: i % 3 === 0 ? 'ember' : 'shard',
        color: i % 4 === 0 ? ASH : i % 2 ? EMBER : GOLD,
        floorY,
        bounce: 0.46,
        shrink: true,
      });
    }
  });
}

function celSeq(k, key, x, y, { scale = 0.85, angle = 0, flipX = false, delay = 0, dur = 320 } = {}) {
  const sp = getPhase4Sprites('rudo');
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

function keyedArt(k, url, x, y, { w = 220, h = 220, angle = 0, delay = 0, dur = 450, zoomFrom = 0.72, zoomTo = 1.12 } = {}) {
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

function directCamera(k, pt, { zoom = 1.042, dur = 840, delay = 0, shakeAmp = 8 } = {}) {
  const stage = k.stageEl;
  if (!stage?.getBoundingClientRect) return;
  const sr = stage.getBoundingClientRect();
  if (sr.width < 10 || sr.height < 10) return;
  const sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
  const panX = clamp((sx - pt.x) / sr.width, -0.5, 0.5) * 26;
  const panY = clamp((sy - pt.y) / sr.height, -0.5, 0.5) * 18;
  const run = () => animEl(k, stage, [
    { transform: 'translate3d(0,0,0) scale(1)' },
    { transform: `translate3d(${(panX * 0.4).toFixed(1)}px, ${(panY * 0.4).toFixed(1)}px, 0) scale(${(1 + (zoom - 1) * 0.45).toFixed(4)}) rotate(-0.5deg)`, offset: 0.2 },
    { transform: `translate3d(${(panX + shakeAmp).toFixed(1)}px, ${(panY - shakeAmp * 0.6).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(0.7deg)`, offset: 0.34 },
    { transform: `translate3d(${(panX - shakeAmp * 0.8).toFixed(1)}px, ${(panY + shakeAmp * 0.5).toFixed(1)}px, 0) scale(${zoom.toFixed(4)}) rotate(-0.4deg)`, offset: 0.44 },
    { transform: 'translate3d(0,0,0) scale(1)' },
  ], { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  if (delay) k.at(delay, run);
  else run();
}

// =========================================================================
// PLANNER: Mirrors Rudo's exact mechanics in engine/
// =========================================================================
export function planRudo(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const loss = id => num(id, /^-\d+ HP$/);
  const lost = id => ko(id) || loss(id) > 0;
  const foes = u => units.filter(e => e.side !== u.side && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });

  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // 1) 3R: Trash Weapon (Attack & Core Strike — detects splash hit on adjacent enemy when discard fuelled it)
  if ((attack || (kind === 'core' && actor)) && who === 'rudo') {
    const splash = attack ? foes(actor).filter(u => u.uid !== target.uid && lost(u.uid)).map(u => u.uid) : [];
    add('jinkiStrike', actor, { ...(attack ? { target: target.uid } : { core: true }), others: splash, fuelled: splash.length > 0 });
  }

  // 2) Watchman Gloves Guard Stance (Defend)
  if (kind === 'defend' && who === 'rudo') {
    add('glovesGuardStance', actor, {});
  }

  // 3) Watchman Gloves Scrap Reflect (Guard Hit: reflects 12 debris damage if discard had material)
  if (attack && target.characterId === 'rudo' && target.defending && !ko(target.uid)) {
    const reflected = lost(actor.uid);
    add('glovesDeflect', target, { attacker: actor.uid, reflected });
  }

  // 4) Giver's Touch (Play: animates 1 fallen card into a Jinki Construct token)
  if (kind === 'play' && who === 'rudo') {
    const construct = units.find(u => u.side === actor.side && u.characterId === 'jinki' && u.arena === actor.arena);
    if (construct) add('giversTouch', actor, { to: construct.uid });
  }

  return out;
}

// =========================================================================
// CHOREOGRAPHY
// =========================================================================
export const RUDO = {
  // 1) ATTACK: Watchman Glove Flare -> Chain-Scrap Launch -> Explosive Jinki Impact & Crumble-to-Dust Splash
  jinkiStrike(k, a, t, e, more) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const boost = e.fuelled ? 1.15 : 1;

    if (hasLayer(e, 'direction')) {
      directCamera(k, t, { zoom: e.fuelled ? 1.048 : 1.036, dur: 880, shakeAmp: e.fuelled ? 9 : 7 });
      const card = k.cardEl?.(e.actor);
      const tCard = !e.core ? k.cardEl?.(e.target) : null;
      const dx = (t.x - a.x) * 0.36, dy = (t.y - a.y) * 0.36;
      animEl(k, card, [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(-ux * 14).toFixed(1)}px, 7px, 0) scale(0.92, 1.08) rotate(${(-ux * 9).toFixed(1)}deg)`, offset: 0.18 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.12, 0.9) rotate(${(ux * 10).toFixed(1)}deg)`, offset: 0.36 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 680, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      if (tCard) {
        k.at(HIT - 15, () => animEl(k, tCard, [
          { transform: 'translate3d(0,0,0) scale(1)' },
          { transform: `translate3d(${(ux * 14).toFixed(1)}px, ${(uy * 12).toFixed(1)}px, 0) rotate(${(ux * 11).toFixed(1)}deg) scale(0.9, 1.06)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0) scale(1)' },
        ], { duration: 420, easing: 'ease-out' }));
      }
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 840, strength: 0.78, color: [0.14, 0.03, 0.01] });
      k.gl.glPulse(a.x, a.y, { dur: 250, radius: 0.16, thickness: 0.025, chroma: 0.014, intensity: 0.85, kind: 0, color: [1.0, 0.42, 0.12] });
      k.at(HIT - 12, () => k.gl.glImpactFlash({ dur: 105, strength: 0.92, color: [1.0, 0.82, 0.56] }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, { dur: 500, radius: 0.27 * boost, thickness: 0.034, chroma: 0.02, intensity: 1.15, kind: 2, color: [1.0, 0.38, 0.12] }));
    }

    if (hasLayer(e, 'cel')) {
      celSeq(k, 'watchman', a.x, a.y, { scale: 0.7, dur: 240 });
      keyedArt(k, TEX_JINKI, t.x, t.y, { w: 235 * boost, h: 235 * boost, angle: ang * 0.25, delay: HIT - 45, dur: 450, zoomFrom: 0.72, zoomTo: 1.16 });
      k.at(HIT - 15, () => celSeq(k, 'scrap', t.x, t.y, { scale: (s / 110) * boost, dur: 380 }));
      (more.others ?? []).forEach((r, i) => k.at(HIT + 80 + i * 65, () => {
        celSeq(k, 'scrap', r.x, r.y, { scale: size(r) / 115, dur: 300 });
      }));
    }

    if (hasLayer(e, 'procedural')) {
      // Twin chaotic spiked chains whipsawing from Rudo to target
      draw(k, 230, 55, (c, p) => {
        const q = ease(p * 1.65);
        for (const sign of [-1, 1]) {
          const pts = Array.from({ length: 12 }, (_, i) => {
            const t0 = (i / 11) * q;
            const sway = Math.sin(t0 * Math.PI * 3 + p * 8) * 18 * sign;
            return [a.x + (t.x - a.x) * t0 - uy * sway, a.y + (t.y - a.y) * t0 + ux * sway];
          });
          path(c, pts, INK, 7.5);
          path(c, pts, EMBER, 3.8);
          path(c, pts, GOLD, 1.4);
        }
      });
      scrapShards(k, t.x, t.y, e.fuelled ? 22 : 16, { delay: HIT, floorY: t.y + t.h * 0.52 });
      (more.others ?? []).forEach((r, i) => {
        draw(k, 250, HIT + 70 + i * 65, (c, p) => {
          const q = ease(p * 1.8);
          path(c, [[t.x, t.y], [t.x + (r.x - t.x) * q, t.y + (r.y - t.y) * q]], EMBER, 4.5);
        });
        scrapShards(k, r.x, r.y, 12, { delay: HIT + 100 + i * 65, floorY: r.y + r.h * 0.5 });
      });
    }
  },

  // 2) DEFENSE STANCE: Watchman Barrier & Hovering Stitched Talisman Scrap Shield
  glovesGuardStance(k, a, t, e) {
    if (hasLayer(e, 'direction')) {
      const card = k.cardEl?.(e.actor);
      animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.06, 0.94) translateY(3px)', offset: 0.3 },
        { transform: 'scale(1)' },
      ], { duration: 480 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 480, radius: 0.17, thickness: 0.024, chroma: 0.013, intensity: 0.85, kind: 0, color: [1.0, 0.45, 0.14] });
    }
    if (hasLayer(e, 'cel')) {
      keyedArt(k, TEX_GLOVES, a.x, a.y, { w: 210, h: 210, delay: 0, dur: 540, zoomFrom: 0.72, zoomTo: 1.04 });
      celSeq(k, 'watchman', a.x, a.y, { scale: 0.72, delay: 30, dur: 500 });
    }
    if (hasLayer(e, 'procedural')) {
      scrapShards(k, a.x, a.y, 10, { delay: 50, floorY: a.y + a.h * 0.5 });
    }
  },

  // 3) GUARD HIT & DEBRIS REFLECT (WATCHMAN GLOVES): Absorbs blow on spinning scrap ring -> launches counter shrapnel back
  glovesDeflect(k, a, t, e, more) {
    const from = more.attacker ?? { x: a.x, y: a.y - a.h * 1.35 };
    if (hasLayer(e, 'direction')) {
      directCamera(k, e.reflected ? from : a, { zoom: 1.036, dur: 740, delay: HIT - 80, shakeAmp: 7 });
      const card = k.cardEl?.(e.actor);
      k.at(HIT - 40, () => animEl(k, card, [
        { transform: 'scale(1)' },
        { transform: 'scale(0.95, 1.05)', offset: 0.25 },
        { transform: 'scale(1.06)', offset: 0.55 },
        { transform: 'scale(1)' },
      ], { duration: 420 }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT - 30, () => k.gl.glPulse(a.x, a.y, { dur: 420, radius: 0.22, thickness: 0.028, chroma: 0.016, intensity: 0.95, kind: 0, color: [1.0, 0.45, 0.14] }));
      if (e.reflected) {
        k.at(HIT + 115, () => k.gl.glPulse(from.x, from.y, { dur: 380, radius: 0.2, thickness: 0.026, chroma: 0.016, intensity: 0.95, kind: 1, color: [1.0, 0.35, 0.12] }));
      }
    }
    if (hasLayer(e, 'cel')) {
      k.at(HIT - 110, () => keyedArt(k, TEX_GLOVES, a.x, a.y, { w: 220, h: 220, dur: 520, zoomFrom: 0.72, zoomTo: 1.08 }));
      if (e.reflected) {
        k.at(HIT + 90, () => celSeq(k, 'scrap', from.x, from.y, { scale: 0.85, dur: 340 }));
      }
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 200, HIT - 120, (c, p) => {
        const q = ease(p * 1.6);
        path(c, [[from.x, from.y], [from.x + (a.x - from.x) * q, from.y + (a.y - from.y) * q]], ASH, 4);
      });
      scrapShards(k, a.x, a.y, 14, { delay: HIT - 15, floorY: a.y + a.h * 0.5 });
      if (e.reflected) {
        // Reflected sharp debris volley spears back into attacker
        draw(k, 220, HIT + 55, (c, p) => {
          const q = ease(p * 1.8);
          for (const ox of [-14, 0, 14]) {
            path(c, [[a.x + ox, a.y], [a.x + (from.x - a.x) * q + ox * 0.4, a.y + (from.y - a.y) * q]], RUST, 5);
            path(c, [[a.x + ox, a.y], [a.x + (from.x - a.x) * q + ox * 0.4, a.y + (from.y - a.y) * q]], EMBER, 2.2);
          }
        });
        scrapShards(k, from.x, from.y, 14, { delay: HIT + 120, floorY: from.y + from.h * 0.5 });
      }
    }
  },

  // 4) PLAY SPECIAL (GIVER'S TOUCH): Animates discarded trash into a living Jinki Construct
  giversTouch(k, a, t, e, more) {
    const dest = more.to ?? { x: a.x + a.w * 0.9, y: a.y };
    if (hasLayer(e, 'direction')) {
      directCamera(k, dest, { zoom: 1.034, dur: 740, shakeAmp: 5.5 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 460, radius: 0.18, thickness: 0.024, chroma: 0.014, intensity: 0.85, kind: 2, color: [1.0, 0.52, 0.16] });
      k.at(180, () => k.gl.glPulse(dest.x, dest.y, { dur: 420, radius: 0.2, thickness: 0.026, chroma: 0.016, intensity: 0.95, kind: 0, color: [1.0, 0.45, 0.14] }));
    }
    if (hasLayer(e, 'cel')) {
      celSeq(k, 'watchman', a.x, a.y, { scale: 0.72, dur: 380 });
      k.at(130, () => celSeq(k, 'scrap', dest.x, dest.y, { scale: 0.86, dur: 420 }));
    }
    if (hasLayer(e, 'procedural')) {
      draw(k, 320, 40, (c, p) => {
        const q = ease(p * 1.7);
        const mx = (a.x + dest.x) / 2, my = Math.min(a.y, dest.y) - 42;
        const pts = Array.from({ length: 14 }, (_, i) => {
          const u = (i / 13) * q, v = 1 - u;
          return [v * v * a.x + 2 * v * u * mx + u * u * dest.x, v * v * a.y + 2 * v * u * my + u * u * dest.y];
        });
        path(c, pts, INK, 7);
        path(c, pts, EMBER, 3.6);
      });
      scrapShards(k, dest.x, dest.y, 16, { delay: 170, floorY: dest.y + (dest.h ?? 100) * 0.5 });
    }
  },
};
