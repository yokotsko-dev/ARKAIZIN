// Enjin — Umbreaker Jinki. Cinematic hybrid choreography (cel sprites + procedural canvas + WebGL + card/camera direction).
// Identity: the umbrella is never a plain weapon. It is a furled spear, a flick-open drill, a spinning breaker disc,
// a rain-shedding canopy shield, and a crook that hooks allies out of danger. Wind and refuse-pit scraps answer every move.
// Presentation only. Mirrors Enjin's real rules (styles.js umbreaker/umbrella, abilities.js cleaners, home.js rescue).

import { attacks } from '../../engine/styles.js';
import { hooks } from '../../engine/abilities.js';
import { getEnjinSprites, drawSheet } from './cleanerSprites.js';
import { TAU, clamp, lerp, ease, easeIn, easeInOut, size, hasLayer, shape, strokePts, bez, bezTan, animEl, directCamera, streaks, scraps, hexShatter } from './cleanerKit.js';

const HIT = 250;
const WIND = '#7ee0a8', WIND_HI = '#e6fff0', WIND_DK = '#1f7a52', INK = '#07090f';
const UMB_HUB = 83, UMB_W = 190; // sprite-space anchor offset (hub) and open-canopy width

// Does this attacker ignore Defend? (engine pierce, from attack style or perk hook)
export function pierces(u, t) {
  try {
    const h = hooks[u?.perk] ?? {};
    return (typeof h.pierce === 'function' ? !!h.pierce({ u, t }) : !!h.pierce) || !!attacks[u?.atkStyle]?.pierce?.({ u, t });
  } catch { return false; }
}

const DEBUFFS = ['burn', 'poison', 'rooted', 'noDefend', 'dazed', 'nailed'];
const hasDebuff = u => DEBUFFS.some(k => u[k]);

// =========================================================================================
// PLANNER
// =========================================================================================
export function planEnjin(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const home = (u, effect) => u.home?.[1] === effect && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], extra: [], layers: frame.studioLayers ?? 'all', ...data });
  // describe() carries actorCharId as a stable identity even when a preview/game frame
  // has a transient actor lookup gap (for example during deploy/transition frames).
  const who = actor?.characterId ?? frame?.actorCharId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // Umbreaker Smash: shatters guard/shield, cleanses allies here, hits one more enemy for 6.
  if (who === 'enjin' && (attack || (kind === 'core' && actor))) {
    if (attack) {
      const splash = units.filter(u => u.side !== actor.side && u.arena === target.arena && u.uid !== target.uid && lost(u.uid)).map(u => u.uid);
      const wash = units.filter(u => u.side === actor.side && u.arena === actor.arena && hasDebuff(u)).map(u => u.uid);
      add('umbreakerSmash', actor, { target: target.uid, broke: !!(target.defending || target.sandUp), others: splash, extra: wash });
    } else add('umbreakerSmash', actor, { core: true });
  }

  // Cleaner's Canopy: defend stance. In The Pit the crook also hooks the most wounded ally out of another arena.
  if (who === 'enjin' && kind === 'defend') {
    const saved = home(actor, 'rescue') ? units.find(u => u.side === actor.side && u.uid !== actor.uid && fx(u.uid).some(f => f.kind === 'move' && /^to /.test(f.text))) : null;
    if (saved) add('umbreakerShelter', actor, { to: saved.uid });
    else add('canopyGuard', actor, {});
  }

  // Umbrella block: a guarded Enjin takes half, heals 6 and wipes allies' debuffs (skipped when the blow pierces or kills).
  if (attack && target.characterId === 'enjin' && target.defending && !pierces(actor, target) && !ko(target.uid)) {
    const wash = units.filter(u => u.side === target.side && u.arena === target.arena && hasDebuff(u)).map(u => u.uid);
    add('canopyBlock', target, { attacker: actor.uid, extra: wash });
  }

  // Cleaner Leader: arrives with the umbrella raised and shelters his whole lane.
  if (who === 'enjin' && kind === 'play') {
    const squad = units.filter(u => u.side === actor.side && u.arena === actor.arena && u.uid !== actor.uid).map(u => u.uid);
    add('cleanerLeader', actor, { others: squad });
  }
  return out;
}

// =========================================================================================
// CEL + PROCEDURAL HELPERS
// =========================================================================================
function cel(k, key, dur, delay, fn) {
  const sheet = getEnjinSprites()?.[key];
  if (!sheet) return;
  k.addShape({
    dur, delay,
    draw(c, p) {
      const o = fn(p);
      if (!o || (o.alpha ?? 1) <= 0) return;
      c.globalCompositeOperation = o.blend ?? 'source-over';
      drawSheet(c, sheet, o.frame ?? 0, o.x, o.y, o);
    },
  });
}

// Swirling wind ring: three tapered arcs chasing each other around a point.
function windRing(k, x, y, r, { delay = 0, dur = 420, turns = 1.2, color = WIND_HI, squash = 0.7, width = 3.4 } = {}) {
  shape(k, dur, delay, (c, p) => {
    const q = ease(p), fade = clamp((1 - p) * 2);
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * TAU + q * turns * TAU, span = 1.5 * (1 - p * 0.4), rr = r * (0.7 + 0.45 * q);
      for (let s = 0; s < 10; s++) {
        const t0 = a0 + (s / 10) * span, t1 = a0 + ((s + 1) / 10) * span;
        c.globalAlpha = fade * (s / 10) * 0.95;
        strokePts(c, [[x + Math.cos(t0) * rr, y + Math.sin(t0) * rr * squash], [x + Math.cos(t1) * rr, y + Math.sin(t1) * rr * squash]], i ? color : WIND, width * (0.4 + s / 14));
      }
    }
  });
}

// Debuffs lifted off an ally: dark smoke is peeled upward and whisked away, clean sparkles stay behind.
function wash(k, r, delay = 0) {
  const s = size(r);
  for (let i = 0; i < 6; i++) {
    const ox = k.rnd(-0.35, 0.35) * s, d = delay + i * 38 + k.rnd(0, 30), rise = k.rnd(60, 110);
    shape(k, 520, d, (c, p) => {
      const q = ease(p), x = r.x + ox + Math.sin(p * 9 + i) * 10 * q, y = r.y + s * 0.1 - rise * q, rad = (9 + 9 * q) * (1 - p * 0.5);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = clamp((1 - p) * 1.6) * 0.82;
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, '#3b2352'); g.addColorStop(1, 'rgba(30,14,48,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
    });
  }
  shape(k, 560, delay, (c, p) => {
    c.globalAlpha = clamp((1 - p) * 1.8);
    for (let i = 0; i < 2; i++) {
      const pts = [];
      for (let j = 0; j <= 14; j++) { const t = j / 14; pts.push([r.x + Math.sin(t * 7 + i * 3 + p * 6) * s * 0.16 * (1 - t * 0.4), r.y + s * 0.38 - t * s * 0.95 * ease(p * 1.3)]); }
      strokePts(c, pts, i ? WIND_HI : WIND, 2.6 - i * 0.8);
    }
  });
  for (let i = 0; i < 6; i++) {
    k.at(delay + 120 + i * 45, () => k.addParticle({ x: r.x + k.rnd(-0.4, 0.4) * s, y: r.y + k.rnd(-0.2, 0.3) * s, vx: k.rnd(-14, 14), vy: k.rnd(-70, -30), g: -20, drag: 1.2, life: k.rnd(380, 620), size: k.rnd(3, 5.5), rot: 0, vr: 0, shape: 'plus', color: i % 2 ? WIND_HI : WIND, shrink: true }));
  }
}

// Rain that beads on the canopy and sheds off its hem.
function rain(k, cx, topY, hemY, halfW, { delay = 0, dur = 640, rate = 34 } = {}) {
  for (let t = 0; t < dur; t += rate) {
    k.at(delay + t, () => {
      const x = cx + k.rnd(-1.15, 1.15) * halfW;
      k.addParticle({ x, y: topY - 40, vx: -20, vy: 560, g: 0, drag: 0, life: 85, size: k.rnd(3.5, 6), rot: Math.PI / 2 - 0.09, vr: 0, shape: 'spark', color: '#bff3ff' });
      if (Math.abs(x - cx) > halfW * 0.5) k.addParticle({ x: cx + Math.sign(x - cx) * halfW * 0.95, y: hemY, vx: Math.sign(x - cx) * k.rnd(20, 60), vy: k.rnd(30, 90), g: 900, drag: 0.3, life: 420, size: k.rnd(2.2, 3.6), rot: 0, vr: 0, shape: 'drop', color: '#d6f7ff', shrink: true });
    });
  }
}

function umbrellaOpenFrames(p) { return Math.min(5, Math.floor(clamp(p) * 6)); }

// =========================================================================================
// CHOREOGRAPHY
// =========================================================================================
export const ENJIN = {
  // 1) UMBREAKER SMASH — twirl, arcing spear-throw from above, flick-open drill, spinning breaker disc, gust sweep.
  umbreakerSmash(k, a, t, e, more) {
    const s = size(t), dx = t.x - a.x, dy = t.y - a.y, dist = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const side = dx >= 0 ? -1 : 1; // arc bows over the top, then drops in at an angle the defender doesn't expect
    const ctl = { x: (a.x + t.x) / 2 - uy * dist * 0.35 * side, y: Math.min(a.y, t.y) - Math.max(55, dist * 0.55) };
    const sc = Math.max(0.5, Math.min(0.8, s / 170));
    const tipLead = 62 * sc;
    const end = { x: t.x - ux * 6, y: t.y - s * 0.12 - tipLead * 0.3 };
    const endHub = { x: end.x, y: end.y - tipLead * 0.7 };
    const start = { x: a.x, y: a.y - a.h * 0.3 };

    if (hasLayer(e, 'direction')) {
      directCamera(k, { x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 }, { zoom: 1.03, dur: 900, shake: 5, roll: 0.45 });
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
        { transform: `translate3d(${(-ux * 9).toFixed(1)}px, -8px, 0) rotate(${(-8 * side).toFixed(1)}deg) scale(0.97, 1.05)`, offset: 0.16 },
        { transform: `translate3d(${(ux * 5).toFixed(1)}px, -12px, 0) rotate(${(11 * side).toFixed(1)}deg) scale(1.04)`, offset: 0.34 },
        { transform: `translate3d(${(ux * 12).toFixed(1)}px, ${(uy * 6).toFixed(1)}px, 0) rotate(${(4 * side).toFixed(1)}deg) scale(1.02)`, offset: 0.5 },
        { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
      ], { duration: 780, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      if (!e.core) k.at(HIT - 10, () => animEl(k, k.cardEl?.(e.target), [
        { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
        { transform: `translate3d(${(ux * 10).toFixed(1)}px, ${(uy * 8 + 5).toFixed(1)}px, 0) rotate(${(ux * 10).toFixed(1)}deg) scale(0.93, 1.06)`, offset: 0.2 },
        { transform: `translate3d(${(-ux * 5).toFixed(1)}px, ${(-uy * 4).toFixed(1)}px, 0) rotate(${(-ux * 5).toFixed(1)}deg) scale(1.02)`, offset: 0.55 },
        { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
      ], { duration: 460, easing: 'ease-out' }));
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 300, radius: 0.13, thickness: 0.02, chroma: 0.01, intensity: 0.7, kind: 0, tint: 1 });
      k.at(HIT - 12, () => k.gl.glImpactFlash({ dur: 70, strength: 0.3 }));
      k.at(HIT, () => k.gl.glPulse(t.x, t.y, { dur: 560, radius: 0.24, thickness: 0.034, chroma: 0.016, intensity: 1.0, kind: 1, tint: 1 }));
      k.gl.glVignette({ dur: 820, strength: 0.42, color: [0.02, 0.2, 0.1] });
    }

    if (hasLayer(e, 'cel')) {
      // Furled spear: twirls at his side, then arcs over the top, flicking open as it drops in.
      cel(k, 'umbrella', HIT + 60, 0, p => {
        const fly = clamp((p * (HIT + 60) - 95) / (HIT - 95));
        const u = easeInOut(fly);
        const pos = fly <= 0 ? { x: start.x + Math.sin(p * 40) * 3, y: start.y } : bez(start, ctl, endHub, u);
        let angle;
        if (fly <= 0) angle = -0.15 + (p * (HIT + 60) / 95) * TAU * 1.5;
        else { const tg = bezTan(start, ctl, endHub, Math.min(0.98, u)); angle = Math.atan2(tg.y, tg.x) + Math.PI / 2; }
        const frame = fly < 0.55 ? 0 : umbrellaOpenFrames((fly - 0.5) / 0.4);
        const alpha = p > 0.88 ? (1 - p) / 0.12 : 1;
        return { x: pos.x, y: pos.y, frame, scale: sc * (1 + 0.18 * u), angle, oy: UMB_HUB, alpha };
      });
      // Breaker disc: canopy turns flat and grinds across the target.
      k.at(HIT - 30, () => cel(k, 'canopy', 420, 0, p => ({
        x: t.x + ux * 14 * ease(p), y: t.y - s * 0.04, frame: Math.floor(p * 420 * 0.05), scale: (s * 1.3) / 236 * (0.7 + 0.3 * ease(p * 3)),
        alpha: p < 0.1 ? p / 0.1 : p > 0.7 ? (1 - p) / 0.3 : 1,
      })));
      k.at(HIT - 12, () => {
        cel(k, 'tip', 320, 0, p => ({ x: t.x, y: t.y, frame: Math.min(5, Math.floor(p * 6)), scale: (s / 118) * 0.95, angle: ang + Math.PI / 2 }));
        cel(k, 'gust', 340, 40, p => ({ x: t.x + ux * 10, y: t.y, frame: Math.min(7, Math.floor(p * 8)), scale: (s / 118) * 1.05, angle: ang - 0.5  }));
        cel(k, 'gust', 340, 100, p => ({ x: t.x - ux * 10, y: t.y + 6, frame: Math.min(7, Math.floor(p * 8)), scale: (s / 118) * 0.9, angle: ang + 2.6, flipX: true  }));
      });
      // The gust carries on and slices the next enemy (Umbreaker's extra 6).
      more.others.forEach((r, i) => k.at(HIT + 90 + i * 80, () => {
        const rg = Math.atan2(r.y - t.y, r.x - t.x);
        cel(k, 'gust', 300, 0, p => ({ x: lerp(t.x, r.x, easeIn(p)), y: lerp(t.y, r.y, easeIn(p)), frame: Math.min(7, Math.floor(p * 5)), scale: (size(r) / 118) * 0.9, angle: rg  }));
        cel(k, 'tip', 300, 200, p => ({ x: r.x, y: r.y, frame: Math.min(5, Math.floor(p * 6)), scale: (size(r) / 118) * 0.75, angle: rg + 1.2 }));
      }));
    }

    if (hasLayer(e, 'procedural')) {
      // Anticipation: wind spirals up around Enjin while the umbrella twirls.
      windRing(k, a.x, a.y - a.h * 0.1, size(a) * 0.62, { dur: 360, turns: 1.6 });
      streaks(k, a.x, a.y, ang, { n: 5, spread: 50, travel: dist * 0.7, len: 60, delay: 120, dur: 240 });
      // Contact: rib-tip scrape sparks, shield pane breaks, wind blast with refuse scraps.
      k.at(HIT, () => {
        windRing(k, t.x, t.y, s * 0.95, { dur: 460, turns: 0.9, squash: 0.62 });
        streaks(k, t.x, t.y, ang, { n: 6, spread: s * 1.3, travel: 100, len: 46, delay: 0, dur: 260, color: WIND });
      });
      scraps(k, t.x, t.y, 20, { delay: HIT, dirX: ux, dirY: uy, spread: 2.6 });
      k.at(HIT - 20, () => {
        for (let i = 0; i < 10; i++) k.addParticle({ x: t.x, y: t.y, vx: Math.cos(ang + k.rnd(-1.2, 1.2)) * k.rnd(160, 420), vy: Math.sin(ang + k.rnd(-1.2, 1.2)) * k.rnd(160, 420) - 50, g: 520, drag: 1.8, life: k.rnd(220, 420), size: k.rnd(4, 8), rot: ang, vr: 0, shape: 'spark', color: i % 3 ? '#fffbe0' : WIND, shrink: true });
      });
      if (e.broke) hexShatter(k, t, { delay: HIT - 30, dur: 560 });
      more.others.forEach((r, i) => { scraps(k, r.x, r.y, 10, { delay: HIT + 200 + i * 80, dirX: r.x - t.x, dirY: r.y - t.y, spread: 2 }); });
      more.extra.forEach((r, i) => wash(k, r, HIT + 40 + i * 70));
    }
  },

  // 2) CLEANER'S CANOPY — the umbrella flicks open over him, rain beads and sheds, a wind halo seals the guard.
  canopyGuard(k, a, t, e) {
    const s = size(a), sc = (s * 1.6) / UMB_W, hub = { x: a.x, y: a.y - s * 0.62 };
    if (hasLayer(e, 'direction')) animEl(k, k.cardEl?.(e.actor), [
      { transform: 'translate3d(0,0,0) scale(1)' },
      { transform: 'translate3d(0,-7px,0) scale(1.05, 0.97)', offset: 0.22 },
      { transform: 'translate3d(0,2px,0) scale(0.99, 1.02)', offset: 0.5 },
      { transform: 'translate3d(0,0,0) scale(1)' },
    ], { duration: 520, easing: 'ease-out' });
    if (hasLayer(e, 'gpu') && k.gl) k.gl.glPulse(a.x, a.y, { dur: 520, radius: 0.15, thickness: 0.024, chroma: 0.01, intensity: 0.85, kind: 0, tint: 1 });
    if (hasLayer(e, 'cel')) {
      cel(k, 'umbrella', 1100, 0, p => {
        const ms = p * 1100;
        let frame, y = hub.y;
        if (ms < 260) { frame = umbrellaOpenFrames(ms / 260); y = lerp(a.y - s * 0.25, hub.y, ease(ms / 260)); }
        else if (ms < 800) frame = 5 + (Math.floor((ms - 260) / 90) % 3 === 1 ? 1 : 0) + (Math.floor((ms - 260) / 90) % 3 === 2 ? 2 : 0);
        else frame = Math.max(2, 5 - Math.floor((ms - 800) / 80));
        return { x: hub.x, y: y + Math.sin(ms / 70) * 1.2, frame, scale: sc * (ms > 800 ? lerp(1, 0.85, (ms - 800) / 300) : 1), oy: UMB_HUB, alpha: ms > 880 ? clamp(1 - (ms - 880) / 220) : 1 };
      });
    }
    if (hasLayer(e, 'procedural')) {
      windRing(k, a.x, a.y + s * 0.1, s * 0.78, { dur: 560, turns: 1.1 });
      rain(k, hub.x, hub.y - 20, hub.y + s * 0.34, s * 0.78, { delay: 200, dur: 640 });
      shape(k, 900, 120, (c, p) => {
        const g = c.createRadialGradient(a.x, a.y, s * 0.2, a.x, a.y, s * 0.95);
        const al = Math.sin(Math.PI * clamp(p)) * 0.3;
        g.addColorStop(0, `rgba(126,224,168,${al * 0.2})`); g.addColorStop(0.8, `rgba(126,224,168,${al})`); g.addColorStop(1, 'rgba(126,224,168,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(a.x, a.y + s * 0.06, s * 0.95, s * 0.8, 0, 0, TAU); c.fill();
      });
      scraps(k, a.x, a.y + s * 0.3, 7, { delay: 150, dirX: 0, dirY: -1, spread: 2.4, speed: [60, 200], g: 80 });
    }
  },

  // 3) UMBRELLA BLOCK — the canopy snaps up to meet the blow, rings ripple through the fabric, the attacker is shoved back.
  canopyBlock(k, a, t, e, more) {
    const b = more.attacker ?? { x: a.x, y: a.y - 90, w: 80, h: 100 };
    const s = size(a), ang = Math.atan2(b.y - a.y, b.x - a.x), ux = Math.cos(ang), uy = Math.sin(ang);
    const sc = (s * 1.25) / UMB_W, hub = { x: a.x + ux * s * 0.3, y: a.y + uy * s * 0.3 };
    const contact = { x: a.x + ux * s * 0.66, y: a.y + uy * s * 0.66 };
    if (hasLayer(e, 'direction')) {
      k.at(HIT - 10, () => {
        animEl(k, k.cardEl?.(e.actor), [
          { transform: 'translate3d(0,0,0) scale(1)' },
          { transform: `translate3d(${(-ux * 5).toFixed(1)}px, ${(-uy * 5).toFixed(1)}px, 0) scale(0.97)`, offset: 0.2 },
          { transform: 'translate3d(0,0,0) scale(1)' },
        ], { duration: 360, easing: 'ease-out' });
        animEl(k, k.cardEl?.(e.attacker), [
          { transform: 'translate3d(0,0,0) rotate(0deg)' },
          { transform: `translate3d(${(ux * 15).toFixed(1)}px, ${(uy * 15).toFixed(1)}px, 0) rotate(${(ux * 7).toFixed(1)}deg)`, offset: 0.25 },
          { transform: 'translate3d(0,0,0) rotate(0deg)' },
        ], { duration: 480, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(HIT, () => {
        k.gl.glImpactFlash({ dur: 80, strength: 0.4 });
        k.gl.glPulse(contact.x, contact.y, { dur: 520, radius: 0.2, thickness: 0.03, chroma: 0.014, intensity: 0.95, kind: 0, tint: 1 });
      });
    }
    if (hasLayer(e, 'cel')) {
      cel(k, 'umbrella', 640, HIT - 90, p => {
        const ms = p * 640;
        const frame = ms < 90 ? 2 + Math.floor(ms / 30) : ms < 400 ? 5 + (Math.floor(ms / 50) % 2 ? 1 : 0) : Math.max(2, 5 - Math.floor((ms - 400) / 60));
        return { x: hub.x, y: hub.y, frame, scale: sc, angle: ang + Math.PI / 2, oy: UMB_HUB, alpha: ms > 480 ? clamp(1 - (ms - 480) / 160) : clamp(ms / 40) };
      });
      k.at(HIT, () => cel(k, 'gust', 320, 0, p => ({ x: contact.x - ux * 10, y: contact.y - uy * 10, frame: Math.min(7, Math.floor(p * 8)), scale: (s / 118) * 0.9, angle: ang  })));
    }
    if (hasLayer(e, 'procedural')) {
      k.at(HIT, () => {
        for (let i = 0; i < 3; i++) shape(k, 440, i * 70, (c, p) => {
          c.globalAlpha = clamp((1 - p) * 1.6) * 0.9;
          c.strokeStyle = i ? WIND_HI : WIND; c.lineWidth = 4 * (1 - p) + 0.8;
          c.beginPath(); c.ellipse(contact.x, contact.y, s * (0.1 + 0.34 * ease(p)), s * (0.3 + 0.6 * ease(p)), ang, 0, TAU); c.stroke();
        });
        for (let i = 0; i < 14; i++) {
          const dir = (i % 2 ? 1 : -1) * k.rnd(0.5, 1.4) + ang + Math.PI / 2 * (i % 2 ? 0 : 0);
          k.addParticle({ x: contact.x, y: contact.y, vx: Math.cos(dir) * k.rnd(90, 330) * (i % 2 ? 1 : -1) + ux * 60, vy: Math.sin(dir) * k.rnd(90, 330) * (i % 2 ? 1 : -1) + uy * 60 - 30, g: 700, drag: 1.4, life: k.rnd(260, 520), size: k.rnd(2.4, 4.4), rot: 0, vr: 0, shape: 'drop', color: i % 3 ? '#d6f7ff' : '#fff', shrink: true });
        }
        for (let i = 0; i < 6; i++) k.at(60 + i * 40, () => k.addParticle({ x: a.x + k.rnd(-0.3, 0.3) * s, y: a.y + k.rnd(-0.1, 0.3) * s, vx: 0, vy: -k.rnd(50, 100), g: -30, drag: 1, life: 520, size: k.rnd(4, 6.5), rot: 0, vr: 0, shape: 'plus', color: '#9dffc4', shrink: true }));
      });
      streaks(k, contact.x, contact.y, ang, { n: 7, spread: s * 1.4, travel: 170, len: 70, delay: HIT, dur: 280 });
      scraps(k, contact.x, contact.y, 10, { delay: HIT, dirX: ux, dirY: uy, spread: 2.0 });
      more.extra.forEach((r, i) => wash(k, r, HIT + 90 + i * 70));
    }
  },

  // 4) CLEANER LEADER — he drops in with the umbrella raised; one great canopy shelters the lane and rain rinses the debuffs off.
  cleanerLeader(k, a, t, e, more) {
    const squad = [a, ...more.others];
    const xs = squad.map(r => r.x), minX = Math.min(...xs) - 50, maxX = Math.max(...xs) + 50;
    const cx = (minX + maxX) / 2, span = Math.max(150, maxX - minX), top = Math.min(...squad.map(r => r.y)) - size(a) * 0.72;
    const sc = Math.min(1.7, span / UMB_W * 1.1);
    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,-34px,0) scale(1.14)', opacity: 0.6 },
        { transform: 'translate3d(0,5px,0) scale(0.96, 1.04)', opacity: 1, offset: 0.4 },
        { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
      ], { duration: 520, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
      directCamera(k, { x: cx, y: a.y }, { zoom: 1.024, dur: 1000, shake: 3, roll: 0.25 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.at(260, () => k.gl.glPulse(a.x, a.y, { dur: 620, radius: 0.28, thickness: 0.032, chroma: 0.014, intensity: 1, kind: 1, tint: 1 }));
      k.gl.glVignette({ dur: 1100, strength: 0.4, color: [0.02, 0.18, 0.1] });
    }
    if (hasLayer(e, 'cel')) {
      cel(k, 'umbrella', 1500, 120, p => {
        const ms = p * 1500;
        const frame = ms < 300 ? umbrellaOpenFrames(ms / 300) : 5 + (Math.floor((ms - 300) / 110) % 3 === 1 ? 1 : 0) + (Math.floor((ms - 300) / 110) % 3 === 2 ? 2 : 0);
        return { x: cx, y: lerp(top - 40, top, ease(ms / 300)), frame, scale: sc, oy: UMB_HUB, alpha: ms > 1180 ? clamp(1 - (ms - 1180) / 320) : clamp(ms / 120) };
      });
    }
    if (hasLayer(e, 'procedural')) {
      k.at(200, () => {
        squad.forEach((r, i) => windRing(k, r.x, r.y + size(r) * 0.12, size(r) * 0.62, { delay: i * 60, dur: 500, turns: 1 }));
        scraps(k, a.x, a.y + a.h * 0.35, 12, { dirX: 0, dirY: -1, spread: 2.8, speed: [80, 280], g: 120 });
      });
      rain(k, cx, top, top + 44 * sc, span * 0.5, { delay: 380, dur: 900, rate: 26 });
      shape(k, 1100, 300, (c, p) => {
        const al = Math.sin(Math.PI * clamp(p)) * 0.26;
        const g = c.createLinearGradient(0, top, 0, a.y + size(a) * 0.6);
        g.addColorStop(0, `rgba(126,224,168,${al})`); g.addColorStop(1, 'rgba(126,224,168,0)');
        c.fillStyle = g; c.fillRect(minX, top, maxX - minX, a.y + size(a) * 0.6 - top);
      });
      more.others.forEach((r, i) => wash(k, r, 520 + i * 90));
    }
  },

  // 5) UMBREAKER SHELTER — canopy opens, then the crook handle hooks the most wounded ally and reels them to safety.
  umbreakerShelter(k, a, t, e, more) {
    const s = size(a), to = more.to ?? { x: a.x + 120, y: a.y - 80, w: 90, h: 110 };
    const ang = Math.atan2(to.y - a.y, to.x - a.x), hubY = a.y - s * 0.62;
    const THROW = 320, REEL = 620;
    if (hasLayer(e, 'direction')) {
      animEl(k, k.cardEl?.(e.actor), [
        { transform: 'translate3d(0,0,0) scale(1)' },
        { transform: `translate3d(${(Math.cos(ang) * 8).toFixed(1)}px, -6px, 0) rotate(${(Math.cos(ang) * 4).toFixed(1)}deg) scale(1.05)`, offset: 0.3 },
        { transform: 'translate3d(0,0,0) scale(1)' },
      ], { duration: 900, easing: 'ease-out' });
      k.at(THROW + 120, () => animEl(k, k.cardEl?.(e.to), [
        { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
        { transform: `translate3d(${((a.x - to.x) * 0.32).toFixed(1)}px, ${((a.y - to.y) * 0.32).toFixed(1)}px, 0) scale(0.92)`, opacity: 0.85, offset: 0.7 },
        { transform: `translate3d(${((a.x - to.x) * 0.4).toFixed(1)}px, ${((a.y - to.y) * 0.4).toFixed(1)}px, 0) scale(0.9)`, opacity: 0.7 },
      ], { duration: 520, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'none' }));
      directCamera(k, { x: (a.x + to.x) / 2, y: (a.y + to.y) / 2 }, { zoom: 1.026, dur: 1100, shake: 2.5, roll: 0.3 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glPulse(a.x, a.y, { dur: 500, radius: 0.16, thickness: 0.024, chroma: 0.01, intensity: 0.85, kind: 0, tint: 1 });
      k.at(THROW + 140, () => k.gl.glPulse(to.x, to.y, { dur: 520, radius: 0.18, thickness: 0.026, chroma: 0.012, intensity: 0.9, kind: 1, tint: 1 }));
    }
    if (hasLayer(e, 'cel')) {
      cel(k, 'umbrella', 1000, 0, p => {
        const ms = p * 1000;
        const frame = ms < 240 ? umbrellaOpenFrames(ms / 240) : 5 + (Math.floor((ms - 240) / 100) % 3 === 1 ? 1 : 0) + (Math.floor((ms - 240) / 100) % 3 === 2 ? 2 : 0);
        return { x: a.x, y: hubY, frame, scale: (s * 1.55) / UMB_W, oy: UMB_HUB, alpha: ms > 800 ? clamp(1 - (ms - 800) / 200) : 1 };
      });
      k.at(THROW + 130, () => cel(k, 'gust', 360, 0, p => ({ x: to.x, y: to.y, frame: Math.min(7, Math.floor(p * 8)), scale: (size(to) / 118), angle: ang + Math.PI  })));
    }
    if (hasLayer(e, 'procedural')) {
      windRing(k, a.x, a.y, s * 0.8, { dur: 520 });
      // A wind-rope shoots out and the brass crook clamps the ally.
      const from = { x: a.x, y: hubY + s * 0.5 };
      shape(k, REEL + 200, 160, (c, p) => {
        const throwP = ease(clamp(p * (REEL + 200) / THROW)), reel = easeIn(clamp((p * (REEL + 200) - THROW) / (REEL - THROW + 200)));
        const hook = { x: lerp(from.x, to.x, throwP), y: lerp(from.y, to.y, throwP) - Math.sin(throwP * Math.PI) * 26 };
        const tail = { x: lerp(from.x, hook.x, reel * 0.9), y: lerp(from.y, hook.y, reel * 0.9) };
        const al = clamp((1 - p) * 2.4);
        c.globalAlpha = al;
        for (let i = 0; i < 3; i++) {
          const pts = [];
          for (let j = 0; j <= 18; j++) { const u = j / 18, w = Math.sin(u * 14 + p * 24 + i * 2) * 7 * (1 - reel); pts.push([lerp(tail.x, hook.x, u) - Math.sin(ang) * w, lerp(tail.y, hook.y, u) + Math.cos(ang) * w]); }
          strokePts(c, pts, i === 1 ? WIND_HI : WIND, 3.2 - i * 0.8);
        }
        // crook
        c.save(); c.translate(hook.x, hook.y); c.rotate(ang + 0.3);
        c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(-24, 0); c.lineTo(10, 0); c.arc(10, 14, 14, -Math.PI / 2, Math.PI * 0.9, false); c.stroke();
        c.strokeStyle = '#d1ad5a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-24, 0); c.lineTo(10, 0); c.arc(10, 14, 14, -Math.PI / 2, Math.PI * 0.9, false); c.stroke();
        c.strokeStyle = '#fff0b8'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-20, -1.2); c.lineTo(8, -1.2); c.stroke();
        c.restore();
      });
      // Landing: heal motes rise from the arrival point beside Enjin.
      for (let i = 0; i < 9; i++) k.at(THROW + REEL * 0.75 + i * 45, () => k.addParticle({ x: lerp(a.x, to.x, 0.18) + k.rnd(-26, 26), y: lerp(a.y, to.y, 0.18) + k.rnd(-10, 26), vx: 0, vy: -k.rnd(50, 110), g: -30, drag: 1, life: 560, size: k.rnd(4, 7), rot: 0, vr: 0, shape: 'plus', color: '#9dffc4', shrink: true }));
      streaks(k, to.x, to.y, ang + Math.PI, { n: 6, spread: 70, travel: 130, len: 60, delay: THROW + 100, dur: 260 });
      scraps(k, to.x, to.y, 8, { delay: THROW + 140, dirX: Math.cos(ang + Math.PI), dirY: Math.sin(ang + Math.PI), spread: 1.6 });
    }
  },
};
