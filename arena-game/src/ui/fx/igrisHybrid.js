// Igris — "The Red Knight". Cinematic hybrid choreography.
//
// Visual identity: obsidian armour, blood-crimson rim light, bone-white edge. Weight, discipline, ceremony.
// Everything is DARK INK with a lit rim (source-over) — the opposite of an additive glow — and it is staged in
// three beats: a slow, heavy wind-up; a held breath where the world dims; then one decisive snap whose CUT
// REGISTERS LATE on the target (the line opens a beat after the blade has already passed).
// Layers: cel (baked sheets) · procedural (Canvas 2D) · gpu (WebGL ring/vignette) · direction (WAAPI camera + cards).
//
// Presentation only: reads describe() frames; never touches rules, damage, targeting or turn logic.

import { getIgrisSprites, IG } from './igrisSprites.js';
import { TAU, clamp, ease, easeIn, easeInOut, lerp, sizeOf as size, hasLayer, angleOf, drawFrame, animEl, directCamera, dim } from './heroKit.js';

const HIT = 260;
const { INK, IRON, IRON_HI, CRIM, CRIM_HI, CRIM_DK, BONE, EMBER } = IG;
const foot = r => ({ x: r.x, y: r.y + r.h * 0.38 });
const P = (x, y) => ({ x, y });

// ===========================================================================
// PLANNER — mirrors Igris's real rules from describe() frames
// ===========================================================================
export function planIgris(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const loss = id => { const f = fx(id).find(e => /^-\d+ HP$/.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const lost = id => ko(id) || loss(id) > 0;
  const foesHere = u => units.filter(e => e.side !== u.side && e.arena === u.arena);
  const alone = u => units.filter(e => e.side === u.side && e.arena === u.arena).length === 1;
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], layers: frame.studioLayers ?? 'all', ...data });
  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  // Blood-Red Blade: +12 in a 1v1 duel, otherwise sweeps every other enemy here for 7.
  if ((attack || (kind === 'core' && actor)) && who === 'igris') {
    const here = attack ? foesHere(actor) : [];
    add('crimsonBlade', actor, {
      ...(attack ? { target: target.uid } : { core: true }),
      duel: attack && here.length === 1,
      ko: attack && ko(target.uid),
      others: attack ? here.filter(u => u.uid !== target.uid && lost(u.uid)).map(u => u.uid) : [],
    });
  }
  // Knight's Honor stance.
  if (kind === 'defend' && who === 'igris') add('knightGuard', actor, { alone: alone(actor) });
  // Knight's Honor when struck: blocks, binds stronger attackers (1 turn) and reflects 10.
  if (attack && target.characterId === 'igris' && target.defending && !ko(target.uid)) {
    add('honorParry', target, { attacker: actor.uid, alone: alone(target), bound: has(actor.uid, /^Bound!$/), reflect: lost(actor.uid), hurt: lost(target.uid) });
  }
  // Shadow Commander: an ally here attacks a surviving target -> Igris strikes it for 10 more (once per ally per turn).
  if (attack && who !== 'igris' && !ko(target.uid) && !actor.crossfired && loss(target.uid) >= 10) {
    const knight = units.find(u => u.characterId === 'igris' && u.side === actor.side && u.arena === actor.arena && u.uid !== actor.uid);
    if (knight) add('shadowCommand', knight, { target: target.uid, to: actor.uid });
  }
  // Entrance (and the Jeju challenge that drags the strongest distant enemy into his arena).
  if (kind === 'play' && who === 'igris') {
    const pulled = units.find(u => u.side !== actor.side && fx(u.uid).some(f => f.kind === 'move' && f.text !== 'Enters'));
    add('knightEntrance', actor, { ...(pulled ? { target: pulled.uid } : {}), pulled: !!pulled });
  }
  return out;
}

// ===========================================================================
// DRAW HELPERS
// ===========================================================================
const shape = (k, dur, delay, fn) => k.addShape({ dur, delay, draw(c, p) { c.save(); c.lineCap = c.lineJoin = 'round'; fn(c, p); c.restore(); } });

// Sheet playback as a shape. frameFn maps progress -> frame index (allows hit-stop holds).
function cel(k, key, x, y, { delay = 0, dur = 300, scale = 1, sy, angle = 0, flipY = false, frameFn, alpha = 1, fadeFrom = 0.78 } = {}) {
  const S = getIgrisSprites(), sheet = S?.[key];
  if (!sheet) return;
  shape(k, dur, delay, (c, p) => {
    const idx = frameFn ? frameFn(p) : Math.min(sheet.frames - 1, Math.floor(p * sheet.frames));
    c.globalAlpha = alpha * (p > fadeFrom ? 1 - (p - fadeFrom) / (1 - fadeFrom) : 1);
    drawFrame(c, sheet, idx, x, y, { scale, sy, angle, flipY });
  });
}
const holdFrames = (hold0, hold1, hi) => p => (p < hold0 ? p / hold0 * hi : p < hold1 ? hi : hi + (p - hold1) / (1 - hold1) * 4.99);

// Flat ring on the arena floor (perspective-squashed): dark inner pool + lit rim.
function shock(k, x, y, R, { delay = 0, dur = 520, w = 3.2, rim = CRIM_HI, flat = 0.46, pool = true } = {}) {
  shape(k, dur, delay, (c, p) => {
    const r = R * (0.15 + 0.85 * ease(p)), a = (1 - p) ** 1.3;
    c.globalAlpha = a;
    if (pool) { c.fillStyle = 'rgba(5,3,8,0.5)'; c.beginPath(); c.ellipse(x, y, r, r * flat, 0, 0, TAU); c.fill(); }
    c.lineWidth = w * (1.2 - p * 0.6) + 1.6; c.strokeStyle = INK; c.beginPath(); c.ellipse(x, y, r, r * flat, 0, 0, TAU); c.stroke();
    c.lineWidth = w * (1 - p * 0.7); c.strokeStyle = rim; c.beginPath(); c.ellipse(x, y, r, r * flat, 0, 0, TAU); c.stroke();
    c.lineWidth = 1; c.strokeStyle = BONE; c.globalAlpha = a * 0.7; c.beginPath(); c.ellipse(x, y, r * 0.985, r * 0.985 * flat, 0, 0, TAU); c.stroke();
  });
}
// Pool of ink that stains the floor and slowly dries.
function stain(k, x, y, R, { delay = 0, dur = 900 } = {}) {
  shape(k, dur, delay, (c, p) => {
    const r = R * (0.5 + 0.5 * ease(p * 2.5)), g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(4,2,7,0.78)'); g.addColorStop(0.7, 'rgba(4,2,7,0.5)'); g.addColorStop(1, 'rgba(4,2,7,0)');
    c.globalAlpha = p < 0.2 ? p / 0.2 : (1 - p) ** 1.2; c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 0.46, 0, 0, TAU); c.fill();
  });
}
function embers(k, x, y, n, { delay = 0, spread = 40, rise = 170, ash = true } = {}) {
  k.at(delay, () => {
    for (let i = 0; i < n; i++) k.addParticle({ x: x + k.rnd(-spread, spread), y: y + k.rnd(-spread * 0.4, spread * 0.4), vx: k.rnd(-40, 40), vy: -k.rnd(rise * 0.4, rise), g: -20, drag: 1.5, life: k.rnd(520, 980), size: k.rnd(1.6, 3.8), rot: 0, vr: 0, shape: 'ember', color: i % 3 ? CRIM_HI : EMBER, shrink: true });
    if (ash) for (let i = 0; i < n * 0.8; i++) k.addParticle({ x: x + k.rnd(-spread, spread), y: y + k.rnd(-spread * 0.4, spread * 0.4), vx: k.rnd(-60, 60), vy: -k.rnd(30, rise * 0.7), g: 40, drag: 1.3, life: k.rnd(600, 1100), size: k.rnd(3, 7), rot: 0, vr: 0, shape: 'dust', color: i % 2 ? '#1a121f' : '#0b0710', shrink: false });
  });
}
function shards(k, x, y, n, ang, { delay = 0, spd = [140, 380], floorY } = {}) {
  k.at(delay, () => { for (let i = 0; i < n; i++) { const a = ang + k.rnd(-1.5, 1.5), sp = k.rnd(spd[0], spd[1]); k.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, g: 620, drag: 1.2, life: k.rnd(360, 700), size: k.rnd(3, 7), rot: a, vr: k.rnd(-9, 9), shape: 'shard', color: i % 3 ? IRON : CRIM, shrink: true, floorY, bounce: 0.3 }); } });
}
function iron(k, x, y, n, { delay = 0, ang = 0, spread = TAU } = {}) {
  k.at(delay, () => { for (let i = 0; i < n; i++) { const a = ang + k.rnd(-spread / 2, spread / 2), sp = k.rnd(220, 520); k.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 520, drag: 2.2, life: k.rnd(160, 340), size: k.rnd(4, 9), rot: a, vr: 0, shape: 'spark', color: i % 3 ? '#ffe9c9' : BONE, shrink: true }); } });
}

// The cut that registers late: a hairline across the card that then opens, spilling crimson light.
function cutLine(k, t, ang, len, { delay = 0, dur = 640, open = 8 } = {}) {
  const hw = t.w * 0.5, hh = t.h * 0.5, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, L = len / 2;
  shape(k, dur, delay, (c, p) => {
    c.save(); c.beginPath(); c.rect(t.x - hw, t.y - hh, hw * 2, hh * 2); c.clip();
    const o = open * ease((p - 0.08) / 0.5) * (p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1), a = p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1;
    c.globalAlpha = a;
    if (o > 0.4) {
      c.beginPath(); c.moveTo(t.x - ux * L + nx * o, t.y - uy * L + ny * o); c.lineTo(t.x + ux * L + nx * o, t.y + uy * L + ny * o);
      c.lineTo(t.x + ux * L - nx * o, t.y + uy * L - ny * o); c.lineTo(t.x - ux * L - nx * o, t.y - uy * L - ny * o); c.closePath();
      const g = c.createLinearGradient(t.x + nx * o, t.y + ny * o, t.x - nx * o, t.y - ny * o);
      g.addColorStop(0, INK); g.addColorStop(0.5, '#ff6f84'); g.addColorStop(1, INK);
      c.fillStyle = g; c.shadowColor = CRIM; c.shadowBlur = 16; c.fill(); c.shadowBlur = 0;
    }
    c.strokeStyle = BONE; c.lineWidth = 1.3;
    for (const d of [1, -1]) { c.beginPath(); c.moveTo(t.x - ux * L + nx * o * d, t.y - uy * L + ny * o * d); c.lineTo(t.x + ux * L + nx * o * d, t.y + uy * L + ny * o * d); c.stroke(); }
    c.restore();
  });
}
// A single bone-white frame of the blade's passage (the "cut frame" beat).
function passLine(k, t, ang, len, { delay = 0, dur = 140 } = {}) {
  const ux = Math.cos(ang), uy = Math.sin(ang), L = len / 2;
  shape(k, dur, delay, (c, p) => {
    c.globalAlpha = p < 0.2 ? 1 : (1 - p) / 0.8; const reach = ease(p * 5);
    c.strokeStyle = CRIM_HI; c.shadowColor = CRIM; c.shadowBlur = 14; c.lineWidth = 5 * (1 - p * 0.6);
    c.beginPath(); c.moveTo(t.x - ux * L * reach, t.y - uy * L * reach); c.lineTo(t.x + ux * L * reach, t.y + uy * L * reach); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = BONE; c.lineWidth = 2; c.stroke();
  });
}
// Black iron chain between two points; extends, goes taut, then slackens.
function chain(k, from, to, { delay = 0, dur = 520, sag = 14, link = 11, reach = 0.5 } = {}) {
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  shape(k, dur, delay, (c, p) => {
    const ext = ease(p / reach), n = Math.max(3, Math.floor(len / link * ext)), slack = (p < reach ? 1 - ext * 0.8 : 0.2 + (p - reach) * 1.2) * sag;
    c.globalAlpha = p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1;
    for (let i = 0; i <= n; i++) {
      const u = i / Math.max(1, n) * ext, x = from.x + dx * u, y = from.y + dy * u + Math.sin(u * Math.PI) * slack;
      const ang = Math.atan2(dy, dx) + (i % 2 ? Math.PI / 2 : 0);
      c.save(); c.translate(x, y); c.rotate(ang);
      c.lineWidth = 3.2; c.strokeStyle = INK; c.beginPath(); c.ellipse(0, 0, link * 0.62, link * 0.34, 0, 0, TAU); c.stroke();
      c.lineWidth = 1.5; c.strokeStyle = i % 2 ? IRON_HI : CRIM_HI; c.beginPath(); c.ellipse(0, 0, link * 0.62, link * 0.34, 0, 0, TAU); c.stroke();
      c.restore();
    }
  });
}
const ghost = (c, r, { color = CRIM_HI, lean = 0, alpha = 1, fill = 'rgba(8,5,12,0.55)' } = {}) => {
  const w = r.w * 0.5, h = r.h * 0.5;
  c.globalAlpha = alpha; c.beginPath(); c.moveTo(r.x - w + lean, r.y - h); c.lineTo(r.x + w + lean, r.y - h); c.lineTo(r.x + w - lean, r.y + h); c.lineTo(r.x - w - lean, r.y + h); c.closePath();
  c.fillStyle = fill; c.fill(); c.lineWidth = 1.8; c.strokeStyle = color; c.stroke();
};
const pulse = (k, x, y, o) => k.gl?.glPulse(x, y, { chroma: 0.008, kind: 0, ...o });

// ===========================================================================
// SEQUENCES
// ===========================================================================
export const IGRIS = {
  // ATTACK — Blood-Red Blade. Rise, breathe, snap, and let the cut arrive late.
  crimsonBlade(k, a, t, e, more) {
    const s = size(t), ang = angleOf(a, t), ux = Math.cos(ang), uy = Math.sin(ang), dist = Math.hypot(t.x - a.x, t.y - a.y) || 1;
    const sgn = Math.sin(ang + 2.45) < Math.sin(ang - 2.45) ? 1 : -1, big = e.duel || e.ko;
    const raised = ang + sgn * 2.45, end = ang - sgn * 0.18, cutAng = ang + Math.PI / 2 - 0.4 * sgn;
    const bladeLen = clamp(dist * 1.25, 190, 340), bladeScale = bladeLen / 409;
    const S = getIgrisSprites();

    if (hasLayer(e, 'direction')) {
      directCamera(k, P((a.x + t.x) / 2, (a.y + t.y) / 2), { zoom: big ? 1.045 : 1.032, dur: 980, shake: big ? 7 : 5, tilt: 0.5 * sgn });
      const ac = k.cardEl?.(e.actor), tc = !e.core ? k.cardEl?.(e.target) : null, dx = (t.x - a.x) * 0.3, dy = (t.y - a.y) * 0.3;
      animEl(k, ac, [
        { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
        { transform: `translate3d(${(-ux * 11).toFixed(1)}px,${(-uy * 11 + 3).toFixed(1)}px,0) scale(0.965) rotate(${(-sgn * 2).toFixed(1)}deg)`, offset: 0.2 },
        { transform: `translate3d(${(-ux * 13).toFixed(1)}px,${(-uy * 13 + 4).toFixed(1)}px,0) scale(0.955) rotate(${(-sgn * 2.4).toFixed(1)}deg)`, offset: 0.26 },
        { transform: `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(1.09,0.96) rotate(${(sgn * 4).toFixed(1)}deg)`, offset: 0.34 },
        { transform: `translate3d(${(dx * 1.06).toFixed(1)}px,${(dy * 1.06).toFixed(1)}px,0) scale(1.07) rotate(${(sgn * 2).toFixed(1)}deg)`, offset: 0.44 },
        { transform: `translate3d(${(dx * 0.9).toFixed(1)}px,${(dy * 0.9).toFixed(1)}px,0) scale(1.04)`, offset: 0.7 },
        { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)' },
      ], { duration: 980, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
      if (tc) k.at(HIT - 8, () => animEl(k, tc, [
        { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
        { transform: `translate3d(${(ux * 18).toFixed(1)}px,${(uy * 15).toFixed(1)}px,0) rotate(${(ux * 7).toFixed(1)}deg) scale(0.9,1.08)`, offset: 0.14 },
        { transform: `translate3d(${(ux * 7).toFixed(1)}px,${(uy * 6).toFixed(1)}px,0) rotate(${(ux * 2).toFixed(1)}deg) scale(1.02)`, offset: 0.34 },
        { transform: `translate3d(${(ux * 12).toFixed(1)}px,${(uy * 10).toFixed(1)}px,0) rotate(${(ux * 4).toFixed(1)}deg) scale(0.97)`, offset: 0.5 },
        { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' },
      ], { duration: 640, easing: 'ease-out' }));
    }

    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 1000, strength: big ? 0.9 : 0.74, color: [0.1, 0.0, 0.03] });
      pulse(k, a.x, a.y, { dur: 330, radius: 0.1, thickness: 0.018, intensity: 0.8, color: [0.5, 0.03, 0.1], edge: [1, 0.4, 0.5] });
      k.at(HIT, () => {
        pulse(k, t.x, t.y, { dur: 620, radius: big ? 0.3 : 0.23, thickness: 0.034, intensity: 1, color: [0.02, 0, 0.03], edge: [1, 0.18, 0.3] });
        if (big) pulse(k, t.x, t.y, { dur: 760, radius: 0.4, thickness: 0.02, intensity: 0.7, color: [0.55, 0.02, 0.1], edge: [0.03, 0, 0.05], delay: 110 });
      });
    }

    if (hasLayer(e, 'procedural')) {
      dim(k, { dur: 560, alpha: big ? 0.42 : 0.32, peak: 0.5 });
      stain(k, foot(a).x, foot(a).y, s * 1.5, { dur: 900 });
      if (e.duel) { // formal duel: a blade-pointed ring closes around both fighters, then breaks on the cut
        const m = P((a.x + t.x) / 2, (a.y + t.y) / 2), R0 = dist * 0.5 + s * 0.55;
        shape(k, 700, 0, (c, p) => {
          const draw = ease(p / 0.3), broke = p > 0.4 ? ease((p - 0.4) / 0.6) : 0, r = R0 * (1 + broke * 0.55);
          c.globalAlpha = p > 0.4 ? 1 - broke : 1;
          for (let i = 0; i < 8; i++) {
            const a0 = i / 8 * TAU + broke * 0.5, a1 = a0 + TAU / 8 * 0.72 * draw;
            c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.ellipse(m.x, m.y, r, r * 0.62, 0, a0, a1); c.stroke();
            c.strokeStyle = CRIM_HI; c.lineWidth = 2.2; c.shadowColor = CRIM; c.shadowBlur = 10; c.beginPath(); c.ellipse(m.x, m.y, r, r * 0.62, 0, a0, a1); c.stroke(); c.shadowBlur = 0;
          }
          for (let i = 0; i < 4; i++) { const th = i / 4 * TAU + Math.PI / 4, x = m.x + Math.cos(th) * r, y = m.y + Math.sin(th) * r * 0.62; c.fillStyle = BONE; c.beginPath(); c.moveTo(x - Math.cos(th) * 14 * draw, y - Math.sin(th) * 9 * draw); c.lineTo(x + Math.sin(th) * 5, y - Math.cos(th) * 3); c.lineTo(x - Math.sin(th) * 5, y + Math.cos(th) * 3); c.closePath(); c.fill(); }
        });
      }
      k.at(HIT - 14, () => passLine(k, t, cutAng, s * (big ? 3.4 : 2.7)));
      k.at(HIT + 70, () => cutLine(k, t, cutAng, s * 3, { open: big ? 10 : 7.5 }));
      k.at(HIT + 4, () => { shock(k, foot(t).x, foot(t).y, s * (big ? 2.1 : 1.6)); stain(k, foot(t).x, foot(t).y, s * 1.2, { dur: 1000 }); });
      embers(k, t.x, t.y, big ? 26 : 16, { delay: HIT + 20, spread: s * 0.4 });
      shards(k, t.x, t.y, big ? 12 : 7, ang, { delay: HIT, floorY: foot(t).y + 18 });
      iron(k, t.x, t.y, 8, { delay: HIT, ang: ang + Math.PI });
      if (e.ko) { k.at(HIT + 120, () => { passLine(k, t, cutAng + 1.05 * sgn, s * 3.4, { dur: 160 }); cutLine(k, t, cutAng + 1.05 * sgn, s * 3, { delay: 60, open: 9 }); }); embers(k, t.x, t.y, 22, { delay: HIT + 170, spread: s * 0.5 }); }
      more.others.forEach((r, i) => {
        const d = HIT + 190 + i * 80, oa = angleOf(t, r);
        k.at(d - 60, () => shape(k, 220, 0, (c, p) => { c.globalAlpha = 1 - p; c.strokeStyle = CRIM_HI; c.lineWidth = 2.4 * (1 - p); c.shadowColor = CRIM; c.shadowBlur = 10; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(lerp(t.x, r.x, ease(p * 2.2)), lerp(t.y, r.y, ease(p * 2.2))); c.stroke(); }));
        k.at(d, () => { passLine(k, r, oa + Math.PI / 2 - 0.4, size(r) * 2.4, { dur: 120 }); cutLine(k, r, oa + Math.PI / 2 - 0.4, size(r) * 2.6, { delay: 60, open: 6, dur: 520 }); shock(k, foot(r).x, foot(r).y, size(r) * 1.2, { dur: 420 }); });
        embers(k, r.x, r.y, 10, { delay: d + 30, spread: size(r) * 0.35 });
      });
    }

    if (hasLayer(e, 'cel') && S) {
      const sg = foot(a), sc = s * 2.7 / 250;
      cel(k, 'sigil', sg.x, sg.y, { dur: 780, scale: sc, sy: sc * 0.46, frameFn: p => Math.min(5, p * 780 / 38), fadeFrom: 0.7 });
      const bladeAt = (p) => { const rise = easeInOut(p / 0.46), swing = easeIn((p - 0.54) / 0.1); return p < 0.54 ? lerp(raised + sgn * 0.55, raised, rise) + Math.sin(p * 90) * 0.012 * (p > 0.3 ? 1 : 0) : lerp(raised, end, ease(swing)); };
      const pv = P(a.x - uy * sgn * s * 0.28, a.y + ux * sgn * s * 0.28);
      shape(k, 700, 0, (c, p) => {
        const sw = p >= 0.54 && p < 0.7;
        if (sw) for (let i = 4; i >= 1; i--) { c.globalAlpha = 0.16 * (5 - i); drawFrame(c, S.blade, 0, pv.x, pv.y, { scale: bladeScale, angle: bladeAt(Math.max(0.54, p - i * 0.018)) }); }
        c.globalAlpha = p > 0.82 ? 1 - (p - 0.82) / 0.18 : (p < 0.08 ? p / 0.08 : 1);
        drawFrame(c, S.blade, 0, pv.x, pv.y, { scale: bladeScale, angle: bladeAt(p) });
      });
      const cs = s * (big ? 2.7 : 2.3) / 308, apex = P(t.x - ux * s * 0.1, t.y - uy * s * 0.1);
      cel(k, 'cleave', apex.x, apex.y, { delay: HIT, dur: 330, scale: cs, angle: ang, frameFn: holdFrames(0.14, 0.3, 3), fadeFrom: 0.82 });
      cel(k, 'fissure', t.x + ux * s * 0.2, foot(t).y + 4, { delay: HIT + 30, dur: 820, scale: s * 3.2 / 360, angle: ux >= 0 ? 0.08 : -0.08, flipY: sgn < 0, fadeFrom: 0.55 });
      if (e.ko) cel(k, 'cleave', apex.x, apex.y, { delay: HIT + 130, dur: 330, scale: cs * 1.18, angle: ang + 0.62 * sgn, flipY: true, frameFn: holdFrames(0.14, 0.28, 3), fadeFrom: 0.8 });
      more.others.forEach((r, i) => { const d = HIT + 190 + i * 80; cel(k, 'cleave', r.x, r.y, { delay: d, dur: 300, scale: size(r) * 1.8 / 308, angle: angleOf(t, r), frameFn: holdFrames(0.12, 0.24, 3), fadeFrom: 0.8 }); cel(k, 'fissure', r.x, foot(r).y + 4, { delay: d + 40, dur: 620, scale: size(r) * 2.4 / 360, fadeFrom: 0.5 }); });
    }
  },

  // DEFENCE — Knight's Honor stance. The blade is planted; a heraldic shield assembles; the line holds.
  knightGuard(k, a, t, e) {
    const s = size(a), S = getIgrisSprites(), g = foot(a), tipY = g.y + s * 0.18, bl = s * (e.alone ? 2.35 : 2.05), scale = bl / 409;
    if (hasLayer(e, 'direction')) {
      const ac = k.cardEl?.(e.actor);
      animEl(k, ac, [{ transform: 'translate3d(0,0,0) scale(1)' }, { transform: 'translate3d(0,-5px,0) scale(1.02)', offset: 0.14 }, { transform: 'translate3d(0,5px,0) scale(0.985,1.02)', offset: 0.24 }, { transform: 'translate3d(0,-1px,0) scale(1.03)', offset: 0.4 }, { transform: 'translate3d(0,0,0) scale(1)' }], { duration: 760, easing: 'ease-out' });
      directCamera(k, a, { zoom: 1.018, dur: 720, delay: 150, shake: 3, tilt: 0.2 });
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 900, strength: 0.55, color: [0.1, 0.0, 0.03], delay: 100 });
      k.at(170, () => pulse(k, a.x, g.y, { dur: 560, radius: e.alone ? 0.26 : 0.2, thickness: 0.03, intensity: 1, color: [0.02, 0, 0.03], edge: [1, 0.2, 0.32] }));
    }
    if (hasLayer(e, 'procedural')) {
      k.at(170, () => { shock(k, g.x, g.y, s * (e.alone ? 2.4 : 1.9)); stain(k, g.x, g.y, s * 1.3, { dur: 1000 }); iron(k, g.x, g.y - 6, 8, { ang: -Math.PI / 2, spread: 2.4 }); });
      embers(k, a.x, a.y, e.alone ? 18 : 11, { delay: 330, spread: s * 0.45, rise: 130 });
      // armour plates seat themselves one after another
      [[-1, -0.3], [1, -0.3], [-1, 0.35], [1, 0.35]].forEach(([dx, dy], i) => {
        shape(k, 560, 150 + i * 55, (c, p) => {
          const seat = ease(p / 0.3), off = (1 - seat) * s * 1.1, x = a.x + dx * (s * 0.6 + off), y = a.y + dy * s * 0.7;
          c.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : Math.min(1, p * 5);
          c.beginPath(); c.moveTo(x - dx * 4, y - 17); c.lineTo(x + dx * 11, y - 11); c.lineTo(x + dx * 11, y + 11); c.lineTo(x - dx * 4, y + 17); c.closePath();
          c.fillStyle = INK; c.fill(); c.lineWidth = 1.8; c.strokeStyle = CRIM_HI; c.shadowColor = CRIM; c.shadowBlur = p > 0.28 && p < 0.42 ? 16 : 5; c.stroke();
        });
      });
    }
    if (hasLayer(e, 'cel') && S) {
      cel(k, 'sigil', g.x, g.y, { dur: 940, scale: s * (e.alone ? 3.3 : 2.7) / 250, sy: s * (e.alone ? 3.3 : 2.7) / 250 * 0.46, frameFn: p => Math.min(5, p * 940 / 40), fadeFrom: 0.72, delay: 60 });
      shape(k, 940, 0, (c, p) => { // the blade falls point-first and bites
        const drop = easeIn(p / 0.17), settle = p > 0.17 ? Math.sin((p - 0.17) * 40) * 3 * Math.max(0, 1 - (p - 0.17) / 0.12) : 0;
        const y = lerp(tipY - bl - s * 2.6, tipY - bl, drop) + settle, x = g.x + s * 0.62;
        c.globalAlpha = p > 0.8 ? 1 - (p - 0.8) / 0.2 : Math.min(1, p * 14);
        drawFrame(c, S.blade, 0, x, y, { scale, angle: Math.PI / 2 });
      });
      shape(k, 980, 190, (c, p) => { // the heraldic shield swings up and holds with a heartbeat rim
        const grow = ease(p / 0.2), beat = [0.28, 0.5].reduce((m, b) => Math.max(m, Math.exp(-(((p - b) / 0.05) ** 2))), 0);
        const sc = s * (e.alone ? 2.5 : 2.2) / 260 * (0.55 + 0.45 * grow + beat * 0.06);
        c.globalAlpha = (p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1) * Math.min(1, p * 8) * 0.94;
        drawFrame(c, S.shield, 0, a.x, a.y - s * 0.04, { scale: sc });
        if (beat > 0.05) { c.globalAlpha = beat * 0.7; c.shadowColor = CRIM_HI; c.shadowBlur = 26; drawFrame(c, S.shield, 0, a.x, a.y - s * 0.04, { scale: sc * 1.02 }); }
      });
    }
  },

  // DEFENCE — struck while on guard. Iron clash, a bound attacker, a reflected cut.
  honorParry(k, a, t, e, more) {
    const s = size(a), S = getIgrisSprites(), at = more.attacker ?? P(a.x, a.y - s * 2), ang = angleOf(a, at), ux = Math.cos(ang), uy = Math.sin(ang);
    const hitP = P(a.x + ux * s * 0.52, a.y + uy * s * 0.52), cross = ang + Math.PI / 2;
    if (hasLayer(e, 'direction')) {
      directCamera(k, a, { zoom: 1.026, dur: 700, delay: HIT - 40, shake: e.hurt ? 5 : 3, tilt: 0.35 });
      const ac = k.cardEl?.(e.actor);
      k.at(HIT - 8, () => animEl(k, ac, [{ transform: 'translate3d(0,0,0) scale(1)' }, { transform: `translate3d(${(-ux * (e.hurt ? 9 : 4)).toFixed(1)}px,${(-uy * (e.hurt ? 9 : 4)).toFixed(1)}px,0) scale(1.03)`, offset: 0.16 }, { transform: 'translate3d(0,0,0) scale(1)' }], { duration: 420, easing: 'ease-out' }));
      const atc = k.cardEl?.(e.attacker);
      if (e.reflect || e.bound) k.at(HIT + 40, () => animEl(k, atc, [{ transform: 'translate3d(0,0,0) rotate(0deg)' }, { transform: `translate3d(${(-ux * 14).toFixed(1)}px,${(-uy * 12).toFixed(1)}px,0) rotate(${(-ux * 6).toFixed(1)}deg) scale(0.93,1.06)`, offset: 0.2 }, { transform: 'translate3d(0,0,0) rotate(0deg)' }], { duration: 520, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 640, strength: 0.5, color: [0.1, 0.0, 0.03], delay: HIT - 80 });
      k.at(HIT, () => pulse(k, hitP.x, hitP.y, { dur: 480, radius: 0.18, thickness: 0.026, intensity: 1, color: [0.02, 0, 0.03], edge: [1, 0.55, 0.45], chroma: 0.012 }));
    }
    if (hasLayer(e, 'procedural')) {
      k.at(HIT, () => { // the clash: a bone-white X and a ring of black iron
        for (const d of [1, -1]) passLine(k, hitP, cross + d * 0.62, s * 1.9, { dur: 150 });
        shape(k, 260, 0, (c, p) => { c.globalAlpha = 1 - p; const r = s * (0.2 + 0.7 * ease(p)); c.strokeStyle = INK; c.lineWidth = 8 * (1 - p) + 1; c.beginPath(); c.arc(hitP.x, hitP.y, r, 0, TAU); c.stroke(); c.strokeStyle = BONE; c.lineWidth = 2 * (1 - p) + 0.5; c.beginPath(); c.arc(hitP.x, hitP.y, r, 0, TAU); c.stroke(); });
        shock(k, foot(a).x, foot(a).y, s * 1.5, { dur: 420 });
      });
      iron(k, hitP.x, hitP.y, 16, { delay: HIT, ang: ang + Math.PI, spread: 2.6 });
      if (e.hurt) embers(k, a.x, a.y, 8, { delay: HIT + 30, spread: s * 0.35 });
      if (e.bound) { // honour binds the stronger challenger
        chain(k, P(a.x, a.y), P(at.x, at.y), { delay: HIT + 60, dur: 640, sag: 8, reach: 0.38 });
        shape(k, 700, HIT + 200, (c, p) => { const r = size(at) * (1.1 - 0.35 * ease(p / 0.3)); c.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1; c.lineWidth = 4; c.strokeStyle = INK; c.beginPath(); c.ellipse(at.x, foot(at).y, r, r * 0.46, 0, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = CRIM_HI; c.shadowColor = CRIM; c.shadowBlur = 10; c.beginPath(); c.ellipse(at.x, foot(at).y, r, r * 0.46, 0, 0, TAU); c.stroke(); });
      }
      if (e.reflect) { k.at(HIT + 180, () => { passLine(k, at, angleOf(a, at) + Math.PI / 2 - 0.4, size(at) * 2.6, { dur: 130 }); cutLine(k, at, angleOf(a, at) + Math.PI / 2 - 0.4, size(at) * 2.8, { delay: 60, open: 6.5, dur: 560 }); }); embers(k, at.x, at.y, 12, { delay: HIT + 220, spread: size(at) * 0.35 }); }
    }
    if (hasLayer(e, 'cel') && S) {
      shape(k, 640, HIT - 150, (c, p) => { // the greatsword rises across the line of the blow
        const up = ease(p / 0.26); c.globalAlpha = p > 0.7 ? 1 - (p - 0.7) / 0.3 : Math.min(1, p * 10);
        drawFrame(c, S.blade, 0, a.x - ux * s * 0.35 - Math.cos(cross) * s * 0.55 * (1 - up), a.y - uy * s * 0.35 - Math.sin(cross) * s * 0.55 * (1 - up), { scale: s * 2.1 / 409, angle: cross + 0.1 + (1 - up) * 1.0, alpha: 1 });
      });
      if (e.reflect) cel(k, 'cleave', at.x, at.y, { delay: HIT + 180, dur: 300, scale: size(at) * 1.9 / 308, angle: angleOf(a, at) + Math.PI, frameFn: holdFrames(0.12, 0.24, 3), fadeFrom: 0.8 });
      if (e.bound) cel(k, 'sigil', at.x, foot(at).y, { delay: HIT + 160, dur: 700, scale: size(at) * 2.3 / 250, sy: size(at) * 2.3 / 250 * 0.46, frameFn: p => Math.min(5, p * 700 / 40), fadeFrom: 0.7 });
    }
  },

  // PERK — Shadow Commander. A word of command; the verdict drops straight down on the target.
  shadowCommand(k, a, t, e, more) {
    const s = size(a), S = getIgrisSprites(), ally = more.to ?? a, ts = size(t), g = foot(t);
    if (hasLayer(e, 'direction')) {
      const tc = k.cardEl?.(e.target);
      k.at(HIT + 250, () => animEl(k, tc, [{ transform: 'translate3d(0,0,0) scale(1)' }, { transform: 'translate3d(0,8px,0) scale(0.93,1.07)', offset: 0.18 }, { transform: 'translate3d(0,-2px,0) scale(1.02)', offset: 0.5 }, { transform: 'translate3d(0,0,0) scale(1)' }], { duration: 480, easing: 'ease-out' }));
    }
    if (hasLayer(e, 'gpu') && k.gl) k.at(HIT + 250, () => pulse(k, t.x, t.y, { dur: 480, radius: 0.16, thickness: 0.026, intensity: 0.95, color: [0.02, 0, 0.03], edge: [1, 0.2, 0.32] }));
    if (hasLayer(e, 'procedural')) {
      // the order: a hairline of crimson from the knight to the striking ally, with a small crest mark landing on it
      shape(k, 460, 60, (c, p) => {
        const reach = ease(p / 0.45); c.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
        c.strokeStyle = CRIM_HI; c.lineWidth = 2; c.shadowColor = CRIM; c.shadowBlur = 10; c.setLineDash([9, 6]); c.lineDashOffset = -p * 90;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(lerp(a.x, ally.x, reach), lerp(a.y, ally.y, reach)); c.stroke(); c.setLineDash([]);
        if (reach > 0.95) { const q = P(ally.x, ally.y - ally.h * 0.62), pop = ease((p - 0.4) / 0.2); c.fillStyle = INK; c.strokeStyle = CRIM_HI; c.lineWidth = 1.8; c.beginPath(); c.moveTo(q.x, q.y - 9 * pop); c.lineTo(q.x + 7 * pop, q.y); c.lineTo(q.x, q.y + 9 * pop); c.lineTo(q.x - 7 * pop, q.y); c.closePath(); c.fill(); c.stroke(); }
      });
      // the knight's spectral double streaks to the target in stepped afterimages
      const sx = a.x, sy = a.y;
      shape(k, 360, HIT + 20, (c, p) => { for (let i = 0; i < 5; i++) { const u = clamp(ease(p * 1.5) - i * 0.07); if (u <= 0.01 || p > 0.92) continue; ghost(c, { x: lerp(sx, t.x, u), y: lerp(sy, t.y - ts * 1.2, u), w: a.w, h: a.h }, { alpha: 0.7 - i * 0.12 }); } });
      shock(k, g.x, g.y, ts * 1.5, { delay: HIT + 250, dur: 460 });
      k.at(HIT + 240, () => { passLine(k, t, Math.PI / 2 + 0.12, ts * 3.2, { dur: 130 }); cutLine(k, t, Math.PI / 2 + 0.12, ts * 3, { delay: 50, open: 6, dur: 560 }); });
      embers(k, t.x, t.y, 12, { delay: HIT + 270, spread: ts * 0.35 });
      iron(k, t.x, t.y, 6, { delay: HIT + 250, ang: -Math.PI / 2 });
    }
    if (hasLayer(e, 'cel') && S) {
      cel(k, 'helm', a.x, a.y - s * 0.92, { delay: 90, dur: 560, scale: s * 0.74 / 190, frameFn: p => Math.min(3, p * 560 / 80), fadeFrom: 0.55 });
      shape(k, 460, HIT + 80, (c, p) => { // verdict: the blade drops vertically onto the target
        const fall = easeIn(p / 0.3), bl = ts * 2.7, x = t.x + ts * 0.06, tipY = t.y + ts * 0.34, y = lerp(tipY - bl - ts * 2.2, tipY - bl, fall);
        c.globalAlpha = p > 0.62 ? 1 - (p - 0.62) / 0.38 : Math.min(1, p * 12);
        for (let i = 3; i >= 1 && p < 0.4; i--) { c.globalAlpha *= 0.28; drawFrame(c, S.blade, 0, x, y - i * 16, { scale: bl / 409, angle: Math.PI / 2 }); c.globalAlpha /= 0.28; }
        drawFrame(c, S.blade, 0, x, y, { scale: bl / 409, angle: Math.PI / 2 });
      });
      cel(k, 'fissure', t.x, g.y + 6, { delay: HIT + 250, dur: 620, scale: ts * 2.4 / 360, fadeFrom: 0.5 });
    }
  },

  // ENTRANCE — the knight kneels into the seal and plants his blade; the Jeju challenge drags a rival into the ring.
  knightEntrance(k, a, t, e, more) {
    const s = size(a), S = getIgrisSprites(), g = foot(a), bl = s * 2.15, rival = e.pulled ? t : null;
    if (hasLayer(e, 'gpu') && k.gl) {
      k.gl.glVignette({ dur: 1100, strength: 0.7, color: [0.1, 0.0, 0.03] });
      k.at(200, () => pulse(k, g.x, g.y, { dur: 620, radius: 0.24, thickness: 0.03, intensity: 1, color: [0.02, 0, 0.03], edge: [1, 0.2, 0.32] }));
    }
    if (hasLayer(e, 'procedural')) {
      dim(k, { dur: 800, alpha: 0.3, peak: 0.4 });
      k.at(200, () => { shock(k, g.x, g.y, s * 2.3); stain(k, g.x, g.y, s * 1.5, { dur: 1100 }); iron(k, g.x, g.y - 8, 10, { ang: -Math.PI / 2, spread: 2.6 }); });
      embers(k, a.x, a.y - s * 0.2, 22, { delay: 420, spread: s * 0.5, rise: 200 });
      if (e.pulled && rival) {
        chain(k, P(a.x, a.y), P(t.x, t.y), { delay: 420, dur: 760, sag: 16, reach: 0.4 });
        k.at(760, () => { shock(k, foot(t).x, foot(t).y, size(t) * 1.7, { dur: 520 }); passLine(k, t, Math.PI / 2 - 0.35, size(t) * 2.6, { dur: 130 }); cutLine(k, t, Math.PI / 2 - 0.35, size(t) * 2.8, { delay: 60, open: 6, dur: 560 }); });
        embers(k, t.x, t.y, 12, { delay: 800, spread: size(t) * 0.35 });
        // the challenged rival is dragged across the floor and into the duel
        const tc = k.cardEl?.(e.target); const side = (e.target % 2 ? 1 : -1);
        if (hasLayer(e, 'direction')) animEl(k, tc, [{ transform: `translate3d(${side * s * 1.2}px,${-s * 0.5}px,0) scale(0.9)`, opacity: 0.4 }, { transform: 'translate3d(0,0,0) scale(1.04)', opacity: 1, offset: 0.6 }, { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 }], { duration: 520, delay: 520, fill: 'backwards', easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      }
    }
    if (hasLayer(e, 'cel') && S) {
      cel(k, 'sigil', g.x, g.y, { dur: 1100, scale: s * 3 / 250, sy: s * 3 / 250 * 0.46, frameFn: p => Math.min(5, p * 1100 / 55), fadeFrom: 0.72 });
      shape(k, 1000, 170, (c, p) => {
        const drop = easeIn(p / 0.15), y = lerp(g.y + s * 0.2 - bl - s * 2.6, g.y + s * 0.2 - bl, drop);
        c.globalAlpha = p > 0.8 ? 1 - (p - 0.8) / 0.2 : Math.min(1, p * 14);
        drawFrame(c, S.blade, 0, g.x - s * 0.7, y, { scale: bl / 409, angle: Math.PI / 2 });
      });
      cel(k, 'helm', a.x, a.y - s * 0.95, { delay: 340, dur: 640, scale: s * 0.8 / 190, frameFn: p => Math.min(3, p * 640 / 90), fadeFrom: 0.5 });
      if (e.pulled && rival) cel(k, 'sigil', t.x, foot(t).y, { delay: 700, dur: 760, scale: size(t) * 2.5 / 250, sy: size(t) * 2.5 / 250 * 0.46, frameFn: p => Math.min(5, p * 760 / 42), fadeFrom: 0.7 });
    }
  },
};
