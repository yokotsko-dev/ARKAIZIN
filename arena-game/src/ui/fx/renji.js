// Renji Abarai: heavy, aggressive swordsmanship with a segmented, serpentine blade (Zabimaru).
//   zabimaruLash   attack : power-prep pose, red-afterimage lunge, a jointed segmented blade that whips out in a serpentine
//                           curve, wide sweep, heavy overhead finisher. Another arena = fully extended blade (Hihio style);
//                           a heavy/KO blow adds a second crossing blade and a snapping jaw head (Soo style finale).
//   zabimaruStance defend : heavy blade planted across the body, segments coiled around the card, counter-ready glints.
//   zabimaruParry  guarded hit: block flash, redirect arc, a short counter-lash at the attacker.
//   renjiHit       hit + KO: heavy recoil with debris; a KO breaks the blade into falling segments and slumps the card.
// Original effect design only (no character artwork). Presentation only; reads the frame, never writes state.

import { TAU, clamp, ease, easeIn, P, add, mix, size, dist, dir, rgba, line, ring, segBlade, crackSet, drawCracks, directCamera, animEl } from './bleachKit.js';

const STEEL = '#2a2328', RED = '#ff3b2f', RED_HI = '#ffb199', EMBER = '#ff7a2a', BONE = '#f1e6d6';

export function planRenji(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const dmg = id => fx(id).reduce((n, f) => { const m = /^-(\d+) HP$/.exec(f.text); return n + (m ? +m[1] : 0); }, 0);
  const kind = frame?.kind, attack = kind === 'attack' && actor && target;
  if ((attack || (kind === 'core' && actor)) && actor.characterId === 'renji') {
    out.push({ id: 'zabimaruLash', actor: actor.uid, others: [], ...(attack
      ? { target: target.uid, cross: target.arena !== actor.arena, ko: ko(target.uid), grand: ko(target.uid) || dmg(target.uid) >= 35 }
      : { core: true, cross: true, grand: false }) });
  }
  if (kind === 'defend' && actor?.characterId === 'renji') out.push({ id: 'zabimaruStance', actor: actor.uid, others: [] });
  if (attack && target.characterId === 'renji') {
    if (target.defending) out.push({ id: 'zabimaruParry', actor: target.uid, attacker: actor.uid, others: [], backlash: dmg(actor.uid) > 0 || ko(actor.uid) });
    else if (dmg(target.uid) > 0 || ko(target.uid)) out.push({ id: 'renjiHit', actor: target.uid, attacker: actor.uid, others: [], ko: ko(target.uid), koAt: 680 });
  }
  return out;
}

// Serpentine curve from a to t: a travelling sine wave whose amplitude peaks mid-blade; reach 0..1 is how far it has extended.
const serpent = (a, t, reach, amp, phase, waves = 2.2) => {
  const { d, n } = dir(a, t);
  return f => { const q = f * reach, o = Math.sin(q * TAU * waves - phase) * amp * Math.sin(Math.min(1, q) * Math.PI) ** 0.7; return P(a.x + (t.x - a.x) * q + n.x * o, a.y + (t.y - a.y) * q + n.y * o); };
};
// Wide sweep: the blade swings around a pivot through [th0, th1], leading segments trailing behind it.
const sweepAt = (c0, R, th0, th1, prog) => f => { const th = th0 + (th1 - th0) * prog - (1 - f) * 0.9 * Math.sign(th1 - th0), r = R * (0.25 + 0.75 * f); return P(c0.x + Math.cos(th) * r, c0.y + Math.sin(th) * r); };
const BLADE = (a = 1) => ({ body: STEEL, edge: RED_HI, glow: RED, a });
function embers(k, p, n, sp = 1) {
  for (let i = 0; i < n; i++) { const th = k.rnd(0, TAU), v = k.rnd(160, 520) * sp; k.addParticle({ x: p.x, y: p.y, vx: Math.cos(th) * v, vy: Math.sin(th) * v - 80, g: 520, drag: 1.4, life: k.rnd(340, 760), size: k.rnd(3, 9), rot: k.rnd(0, TAU), vr: k.rnd(-12, 12), shape: i % 3 ? 'ember' : 'shard', color: i % 3 ? (i % 2 ? RED : EMBER) : BONE, shrink: true }); }
}

export const RENJI = {
  zabimaruLash(k, a, t, e) {
    const s = size(a), st = e.core ? 90 : size(t), HIT = 230, DUR = e.grand ? 1650 : 1400, gl = k.gl, grand = !!e.grand, cross = !!e.cross;
    const { d, u, n, ang } = dir(a, t), cracks = crackSet(k, t, st * (grand ? 1.1 : 0.8), grand ? 10 : 7);
    const amp = s * (cross ? 0.75 : 0.5), segs = cross ? 15 : 11, w = s * 0.085, sgn = Math.sign(k.rnd(-1, 1)) || 1;
    const sweepC = add(t, -u.x * st * 0.2, -u.y * st * 0.2), sw0 = ang - sgn * 1.25, sw1 = ang + sgn * 1.25;
    const ghosts = [];
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms < 170) { // power prep: the blade is hauled up behind the shoulder, heat gathers low
        const f = ease(ms / 150), fade = 1 - easeIn((ms - 140) / 30), th = ang + Math.PI + sgn * (1.9 - 0.4 * f), L = s * 1.1;
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade; line(c, [add(a, Math.cos(th) * s * 0.2, Math.sin(th) * s * 0.2), add(a, Math.cos(th) * L, Math.sin(th) * L)], STEEL, 9);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = fade; line(c, [add(a, Math.cos(th) * s * 0.2, Math.sin(th) * s * 0.2), add(a, Math.cos(th) * L, Math.sin(th) * L)], RED, 2.4);
        c.globalAlpha = 0.6 * fade; ring(c, a.x, a.y + a.h * 0.45, s * (1.1 - 0.6 * f), EMBER, 3);
      }
      if (ms > 140 && ms < 520) { // lunge with red afterimages of the card
        const f = ease((ms - 140) / 90), pos = add(a, u.x * Math.min(d * 0.5, 100) * f, u.y * Math.min(d * 0.5, 100) * f), fade = 1 - clamp((ms - 230) / 280);
        ghosts.push({ x: pos.x, y: pos.y }); if (ghosts.length > 40) ghosts.shift();
        c.globalCompositeOperation = 'lighter'; ghosts.forEach((g, i) => { c.globalAlpha = 0.5 * fade * (i / ghosts.length); c.strokeStyle = i % 2 ? RED : EMBER; c.lineWidth = 3; c.strokeRect(g.x - a.w / 2, g.y - a.h / 2, a.w, a.h); });
        for (let i = 0; i < 4; i++) { const o = (i - 1.5) * a.h * 0.22; c.globalAlpha = 0.6 * fade; line(c, [add(a, n.x * o, n.y * o), add(pos, n.x * o, n.y * o)], RED, 2.5); }
      }
      // the segmented blade
      const ext = ease((ms - 150) / 110), settle = ms < HIT ? 0 : 1, phase = ms * 0.022;
      if (ms > 150 && ms < HIT + 330) { // extend toward the target, snake along the way, lock on at impact
        const reach = Math.min(1, ext) * (ms < HIT + 160 ? 1 : 1 - ease((ms - HIT - 160) / 170)), shake = ms >= HIT && ms < HIT + 90 ? Math.sin(ms * 1.9) * 2.5 : 0;
        const at = serpent(add(a, u.x * s * 0.35, u.y * s * 0.35), add(t, n.x * shake, n.y * shake), reach, amp * (1 - 0.8 * settle * ease((ms - HIT) / 120)), phase, cross ? 2.8 : 2.1);
        if (reach > 0.03) {
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.18; for (let i = 0; i < 12; i++) { const A = at(i / 12), B = at((i + 1) / 12); line(c, [A, B], RED, 14); }
          segBlade(c, at, 0, 1, segs, w, BLADE());
        }
      }
      if (ms >= HIT + 120 && ms < HIT + 520) { // wide sweep: the jointed blade swings across the target
        const q = (ms - HIT - 120) / 260, pr = ease(q), fade = 1 - clamp((ms - HIT - 380) / 140);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.3 * fade; ring(c, sweepC.x, sweepC.y, st * 1.55, RED, 6);
        if (fade > 0) segBlade(c, sweepAt(sweepC, st * 1.8, sw0, sw1, pr), 0.08, 1, 9, w * 1.1, BLADE(fade));
      }
      if (grand && ms >= HIT + 60 && ms < HIT + 560) { // second blade crosses from the opposite side with a snapping jaw
        const q = ease((ms - HIT - 60) / 160), fade = 1 - clamp((ms - HIT - 380) / 180), from = add(t, -n.x * st * 2.1 * sgn, -n.y * st * 2.1 * sgn);
        segBlade(c, serpent(from, add(t, n.x * st * 0.1, n.y * st * 0.1), q, amp * 0.6, phase + 1.7, 2), 0, 1, 10, w * 1.2, BLADE(fade));
      }
      if (ms >= HIT + 300 && ms < HIT + 640) { // heavy finishing strike: the blade comes straight down, overhead
        const q = ease((ms - HIT - 300) / 90), fade = 1 - clamp((ms - HIT - 420) / 220), top = add(t, 0, -st * 2.3), bot = add(t, 0, st * 0.15);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.4 * fade; line(c, [top, mix(top, bot, q)], RED, 26); c.globalAlpha = 0.9 * fade; line(c, [top, mix(top, bot, q)], RED_HI, 5);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade; line(c, [add(top, 0, st * 0.3), mix(top, bot, q)], STEEL, 10);
      }
      if (ms >= HIT) {
        const q = ms - HIT; drawCracks(c, cracks, ease((q - (grand ? 300 : 0)) / 160), STEEL, RED_HI, Math.exp(-q / 700));
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 55); c.fillStyle = RED_HI; c.beginPath(); c.arc(t.x, t.y, st * 0.6 * ease(q / 60), 0, TAU); c.fill();
        c.globalAlpha = 1 - clamp(q / 360); ring(c, t.x, t.y, st * 2.3 * ease(q / 330), RED, 6 * (1 - clamp(q / 360)) + 1);
        c.globalAlpha = 0.8 * (1 - clamp((q - 300) / 380)); ring(c, t.x, t.y + st * 0.4, st * 2.9 * ease((q - 300) / 380), EMBER, 4); // heavy ground shock
        if (grand && q > 300) { c.globalAlpha = 0.9 * (1 - clamp((q - 300) / 400)); ring(c, t.x, t.y, st * 3.4 * ease((q - 300) / 380), RED_HI, 5); }
      }
    } });
    k.at(HIT, () => { embers(k, t, grand ? 30 : 20); gl?.glImpactFlash({ dur: 100, strength: grand ? 0.85 : 0.65 }); gl?.glPulse(t.x, t.y, { dur: 560, radius: 0.22, thickness: 0.045, chroma: 0.02, intensity: 1.1, kind: 1 }); });
    k.at(HIT + 340, () => { embers(k, add(t, 0, st * 0.2), grand ? 34 : 24, 1.15); gl?.glImpactFlash({ dur: 90, strength: 0.7 }); gl?.glPulse(t.x, t.y + st * 0.3, { dur: 600, radius: 0.24, thickness: 0.05, chroma: 0.02, intensity: 1.2, kind: 1 }); });
    if (grand) gl?.glVignette({ dur: 1200, delay: HIT - 30, strength: 0.7, color: [0.25, 0.02, 0.0] });
    const L = Math.min(d * 0.5, 100);
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${-u.x * 8}px,${-u.y * 8 + 5}px) scale(1.07,0.92)`, offset: 0.12 }, { transform: `translate(${u.x * L}px,${u.y * L}px) scale(1.08,0.95)`, offset: 0.25 }, { transform: `translate(${u.x * L * 0.9}px,${u.y * L * 0.9 + 3}px) scale(1.04,0.97)`, offset: 0.55 }, { transform: 'translate(0,0) scale(1)' }], { duration: 900, easing: 'ease-out' });
    if (!e.core) {
      animEl(k, k.cardEl?.(e.target), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${u.x * 22}px,${u.y * 22}px) scale(0.92,1.07)`, offset: 0.2 }, { transform: 'translate(0,0) scale(1)' }], { duration: 520, delay: HIT, easing: 'ease-out' });
      animEl(k, k.cardEl?.(e.target), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${-u.x * 8}px,${14}px) scale(1.05,0.9)`, offset: 0.3 }, { transform: 'translate(0,0) scale(1)' }], { duration: 480, delay: HIT + 340, easing: 'ease-out' });
    }
    directCamera(k, t, { zoom: grand ? 1.07 : 1.045, dur: grand ? 1100 : 850, delay: HIT - 30, shakeAmp: grand ? 12 : 8 });
  },

  zabimaruStance(k, a, t, e) {
    const s = size(a), DUR = 1150, gl = k.gl;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 320), f = ease(ms / 260); c.lineCap = 'round';
      const R = s * 0.85, coil = th => P(a.x + Math.cos(th) * R, a.y + Math.sin(th) * R * 0.9); // segments coil around the card
      segBlade(c, g => coil(-0.6 + ms * 0.0035 + g * TAU * 0.92 * f), 0, 1, 14, s * 0.07, BLADE(fade * 0.95));
      const th = -0.5, base = add(a, -s * 0.38, s * 0.4), tip = add(base, Math.cos(th) * s * 1.35 * f, Math.sin(th) * s * 1.35 * f - s * 0.45 * f); // heavy blade planted across the body
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade; line(c, [base, tip], STEEL, 13); c.globalCompositeOperation = 'lighter'; line(c, [base, tip], RED, 2.6);
      c.globalAlpha = 0.6 * fade * (0.5 + 0.5 * Math.sin(ms * 0.02)); ring(c, a.x, a.y + a.h * 0.46, s * 0.9, EMBER, 3); // counter-ready pulse
      for (let i = 0; i < 4; i++) { const q = ((ms * 0.0025) + i / 4) % 1; c.globalAlpha = fade * (1 - q) * 0.8; line(c, [add(a, s * (0.5 + q * 0.3), -s * (0.1 + 0.1 * i)), add(a, s * (0.8 + q * 0.3), -s * (0.1 + 0.1 * i))], RED_HI, 2); }
    } });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'scale(1)' }, { transform: 'translate(0,5px) scale(1.07,0.93)', offset: 0.28 }, { transform: 'translate(0,3px) scale(1.04,0.96)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 650, delay: 60, easing: 'ease-out' });
    gl?.glPulse(a.x, a.y + a.h * 0.4, { dur: 560, radius: 0.13, thickness: 0.03, chroma: 0.006, intensity: 0.65, kind: 0 });
  },

  zabimaruParry(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, DUR = 1100, gl = k.gl, F = size(from);
    const { u, n, ang } = dir(a, from), hitPt = mix(a, from, 0.3);
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 300); c.lineCap = 'round';
      const sw = ease(ms / 140), th = ang + 1.2 - 2.4 * sw; // heavy blade swings across to meet the blow
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade; line(c, [add(a, u.x * s * 0.2, u.y * s * 0.2), add(a, Math.cos(th) * s * 1.2, Math.sin(th) * s * 1.2)], STEEL, 13);
      c.globalCompositeOperation = 'lighter'; line(c, [add(a, u.x * s * 0.2, u.y * s * 0.2), add(a, Math.cos(th) * s * 1.2, Math.sin(th) * s * 1.2)], RED, 2.6);
      if (ms >= HIT) {
        const q = ms - HIT; c.globalAlpha = Math.exp(-q / 60); c.fillStyle = RED_HI; c.beginPath(); c.arc(hitPt.x, hitPt.y, s * 0.5 * ease(q / 60), 0, TAU); c.fill();
        c.globalAlpha = (1 - clamp(q / 300)); for (let i = 0; i < 7; i++) { const sp = (i - 3) * 0.33 + ang; line(c, [add(hitPt, Math.cos(sp) * s * 0.2, Math.sin(sp) * s * 0.2), add(hitPt, Math.cos(sp) * s * (0.5 + 0.6 * ease(q / 160)), Math.sin(sp) * s * (0.5 + 0.6 * ease(q / 160)))], i % 2 ? RED_HI : EMBER, 2.4); }
        const r = clamp((q - 120) / 160), fd = 1 - clamp((q - 380) / 220); // redirect: counter-lash at the attacker
        if (r > 0 && fd > 0) segBlade(c, serpent(add(a, u.x * s * 0.4, u.y * s * 0.4), from, r, s * 0.3, q * 0.03, 2), 0, 1, 9, s * 0.07, BLADE(fd));
        if (e.backlash && q > 260) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - clamp((q - 260) / 300); ring(c, from.x, from.y, F * 0.9 * ease((q - 260) / 240), RED, 5); }
      }
    } });
    k.at(HIT, () => { embers(k, hitPt, 16, 0.8); gl?.glImpactFlash({ dur: 80, strength: 0.45 }); gl?.glPulse(hitPt.x, hitPt.y, { dur: 440, radius: 0.15, thickness: 0.03, chroma: 0.01, intensity: 0.9, kind: 1 }); });
    if (e.backlash) k.at(HIT + 260, () => embers(k, from, 12, 0.8));
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${-u.x * 10}px,${-u.y * 10}px) scale(1.04,0.96)`, offset: 0.25 }, { transform: 'translate(0,0) scale(1)' }], { duration: 480, delay: HIT, easing: 'ease-out' });
    animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * -18}px,${u.y * -18}px) scale(0.95,1.05)`, offset: 0.25 }, { transform: 'translate(0,0)' }], { duration: 520, delay: HIT + 160, easing: 'ease-out' });
    directCamera(k, hitPt, { zoom: 1.035, dur: 600, delay: HIT - 20, shakeAmp: 6 });
  },

  renjiHit(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, gl = k.gl, KO = e.koAt ?? 680, DUR = e.ko ? KO + 950 : 900;
    const { u, n } = dir(from, a), crumbs = Array.from({ length: 7 }, (_, i) => ({ x: a.x + (i - 3) * s * 0.16, v: k.rnd(-60, 60), rot: k.rnd(-2, 2), dl: i * 30 }));
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms >= HIT && ms < HIT + 420) { // heavy shove: dust and red sparks at the contact point
        const q = ms - HIT, f = 1 - clamp(q / 420); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f * 0.9; ring(c, a.x, a.y + a.h * 0.45, s * 1.2 * ease(q / 280), EMBER, 4);
        for (let i = 0; i < 6; i++) { const th = Math.atan2(u.y, u.x) + (i - 2.5) * 0.28; line(c, [add(a, Math.cos(th) * s * 0.3, Math.sin(th) * s * 0.3), add(a, Math.cos(th) * s * (0.5 + 0.9 * ease(q / 180)), Math.sin(th) * s * (0.5 + 0.9 * ease(q / 180)))], i % 2 ? RED_HI : RED, 3); }
      }
      if (e.ko && ms >= KO - 40) { // KO: the blade breaks; its segments tumble to the ground
        const q = ms - KO; c.globalCompositeOperation = 'source-over';
        for (const g of crumbs) { const qq = Math.max(0, q - g.dl) / 1000, x = g.x + g.v * qq, y = a.y - s * 0.2 + 420 * qq * qq + 40 * qq; if (qq <= 0 || y > a.y + a.h * 0.5) { if (qq > 0) { c.save(); c.translate(x, a.y + a.h * 0.5); c.rotate(g.rot); c.globalAlpha = 1 - clamp((q - 700) / 250); c.fillStyle = STEEL; c.fillRect(-s * 0.1, -s * 0.04, s * 0.2, s * 0.08); c.strokeStyle = rgba(RED, 0.9); c.lineWidth = 1.4; c.strokeRect(-s * 0.1, -s * 0.04, s * 0.2, s * 0.08); c.restore(); } continue; }
          c.save(); c.translate(x, y); c.rotate(g.rot + qq * 6); c.globalAlpha = 1; c.fillStyle = STEEL; c.fillRect(-s * 0.1, -s * 0.04, s * 0.2, s * 0.08); c.strokeStyle = rgba(RED_HI, 0.9); c.lineWidth = 1.4; c.strokeRect(-s * 0.1, -s * 0.04, s * 0.2, s * 0.08); c.restore(); }
        if (q >= 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 70); c.fillStyle = RED_HI; c.beginPath(); c.arc(a.x, a.y, s * 0.7 * ease(q / 60), 0, TAU); c.fill(); c.globalAlpha = 1 - clamp(q / 520); ring(c, a.x, a.y + a.h * 0.4, s * 2.2 * ease(q / 450), RED, 5); ring(c, a.x, a.y, s * 1.2 * ease(q / 300), EMBER, 3); }
      }
    } });
    k.at(HIT, () => embers(k, a, e.ko ? 16 : 12, 0.9));
    if (e.ko) k.at(KO, () => { embers(k, a, 34, 1.15); gl?.glImpactFlash({ dur: 100, strength: 0.6 }); gl?.glPulse(a.x, a.y + a.h * 0.3, { dur: 620, radius: 0.22, thickness: 0.045, chroma: 0.016, intensity: 1.1, kind: 1 }); });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${u.x * 30}px,${u.y * 30}px) rotate(${u.x * 7}deg) scale(0.92,1.07)`, offset: 0.16 }, { transform: `translate(${u.x * 14}px,${u.y * 14 + 6}px) rotate(${u.x * 3}deg) scale(1.04,0.95)`, offset: 0.45 }, { transform: 'translate(0,0) rotate(0)' }], { duration: 700, delay: HIT, easing: 'ease-out' });
    if (e.ko) animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${u.x * 10}px,16px) rotate(${(u.x >= 0 ? 1 : -1) * 9}deg)` }], { duration: 260, delay: KO - 60, easing: 'ease-in' });
  },
};
