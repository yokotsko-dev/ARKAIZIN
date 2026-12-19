// Rukia Kuchiki: ice swordsmanship. Elegant, precise, cold.
//   hakuren       attack  : sword-draw, ice-ribbon dash, precise crossing slash, freezing burst. Chill (-ATK) adds the
//                           Hakka no Togame frost lotus; No Guard! adds an ice shell; a heavy/KO blow becomes the
//                           Sode no Shirayuki finale (multi-slash, frost pillar, temperature drop).
//   shirayukiStance defend: controlled blade stance, frost gathers inward, ground frost spreads.
//   frostWall     guarded hit: crystal wall erupts between the two, the attacker is frozen in place when Stunned.
//   rukiaHit      hit + KO: frost recoil; a KO freezes the card solid, then it shatters into ice.
// Original effect design only (no character artwork). Presentation only; reads the frame, never writes state.

import { TAU, clamp, ease, easeIn, P, add, mix, size, dist, dir, rgba, line, ring, crystal, snowflake, directCamera, animEl } from './bleachKit.js';

const ICE = '#8fe3ff', HI = '#f2fdff', DEEP = '#3b8fe0', MIST = '#cfeeff';

export function planRukia(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const dmg = id => fx(id).reduce((n, f) => { const m = /^-(\d+) HP$/.exec(f.text); return n + (m ? +m[1] : 0); }, 0);
  const kind = frame?.kind, attack = kind === 'attack' && actor && target;
  if ((attack || (kind === 'core' && actor)) && actor.characterId === 'rukia') {
    out.push({ id: 'hakuren', actor: actor.uid, others: [], ...(attack
      ? { target: target.uid, chill: has(target.uid, /^-\d+ ATK$/), noGuard: has(target.uid, /^No Guard!$/), ko: ko(target.uid), grand: ko(target.uid) || dmg(target.uid) >= 30, owns: [target.uid] }
      : { core: true, grand: false }) });
  }
  if (kind === 'defend' && actor?.characterId === 'rukia') out.push({ id: 'shirayukiStance', actor: actor.uid, others: [] });
  if (attack && target.characterId === 'rukia') {
    if (target.defending) out.push({ id: 'frostWall', actor: target.uid, attacker: actor.uid, others: [], stunned: has(actor.uid, /^Stunned$/), owns: [actor.uid] });
    else if (dmg(target.uid) > 0 || ko(target.uid)) out.push({ id: 'rukiaHit', actor: target.uid, attacker: actor.uid, others: [], ko: ko(target.uid), koAt: 680 });
  }
  return out;
}

// Curved slash through a point; f in 0..1 -> position.
const slashPath = (c0, th, R, bend) => f => { const x = (f - 0.5) * 2 * R, y = Math.sin(f * Math.PI) * bend; return P(c0.x + x * Math.cos(th) - y * Math.sin(th), c0.y + x * Math.sin(th) + y * Math.cos(th)); };
function drawSlash(c, at, prog, a = 1) {
  const m = 14, pts = []; for (let i = 0; i <= m; i++) pts.push(at(Math.min(1, prog) * i / m));
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  c.globalAlpha = 0.35 * a; line(c, pts, ICE, 16); c.globalAlpha = 0.7 * a; line(c, pts, MIST, 7); c.globalAlpha = a; line(c, pts, HI, 2.6);
}
function frostFloor(c, x, y, r, a) {
  c.save(); c.translate(x, y); c.scale(1, 0.38); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(HI, 0.55 * a)); g.addColorStop(0.6, rgba(ICE, 0.28 * a)); g.addColorStop(1, rgba(ICE, 0));
  c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore();
}
function iceBlock(c, r, f, a, cracked = 0) { // translucent faceted ice over a card rect
  const x0 = r.x - r.w / 2 - 3, y0 = r.y - r.h / 2 - 3, w = r.w + 6, h = r.h + 6;
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
  const g = c.createLinearGradient(x0, y0, x0 + w, y0 + h); g.addColorStop(0, rgba(HI, 0.5 * f)); g.addColorStop(0.5, rgba(ICE, 0.3 * f)); g.addColorStop(1, rgba(DEEP, 0.38 * f));
  c.fillStyle = g; c.beginPath(); c.moveTo(x0 + w * 0.08, y0); c.lineTo(x0 + w * 0.92, y0); c.lineTo(x0 + w, y0 + h * 0.1); c.lineTo(x0 + w, y0 + h * 0.9); c.lineTo(x0 + w * 0.9, y0 + h); c.lineTo(x0 + w * 0.1, y0 + h); c.lineTo(x0, y0 + h * 0.9); c.lineTo(x0, y0 + h * 0.1); c.closePath(); c.fill();
  c.strokeStyle = rgba(HI, 0.9 * f); c.lineWidth = 2; c.stroke();
  c.strokeStyle = rgba(HI, 0.5 * f); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x0 + w * 0.15, y0 + h * 0.2); c.lineTo(x0 + w * 0.45, y0 + h * 0.08); c.moveTo(x0 + w * 0.6, y0 + h * 0.9); c.lineTo(x0 + w * 0.88, y0 + h * 0.62); c.stroke();
  if (cracked > 0) { c.strokeStyle = rgba('#ffffff', 0.95); c.lineWidth = 1.8; c.beginPath(); c.moveTo(r.x - w * 0.1, r.y - h * 0.45); c.lineTo(r.x + w * 0.05 * cracked, r.y - h * 0.1); c.lineTo(r.x - w * 0.12 * cracked, r.y + h * 0.15); c.lineTo(r.x + w * 0.1, r.y + h * 0.45); c.stroke(); }
  c.restore();
}
function frostBurst(k, p, n, spread = 1) {
  for (let i = 0; i < n; i++) { const th = k.rnd(0, TAU), sp = k.rnd(120, 420) * spread; k.addParticle({ x: p.x, y: p.y, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp - 40, g: 260, drag: 1.7, life: k.rnd(380, 820), size: k.rnd(3, 9), rot: k.rnd(0, TAU), vr: k.rnd(-10, 10), shape: i % 4 ? 'shard' : 'spark', color: i % 3 ? HI : ICE, shrink: true }); }
}

export const RUKIA = {
  hakuren(k, a, t, e) {
    const s = size(a), st = e.core ? 90 : size(t), HIT = 230, DUR = e.grand ? 1500 : 1200, gl = k.gl, grand = !!e.grand;
    const { d, u, n, ang } = dir(a, t);
    const slashes = (grand ? [ang + 0.7, ang - 0.7, ang + Math.PI / 2] : [ang + 0.75, ang - 0.75]).map((th, i) => ({ at: slashPath(t, th, st * 1.25, (i % 2 ? -1 : 1) * st * 0.3), t0: HIT + i * (grand ? 90 : 70) }));
    const crys = Array.from({ length: grand ? 16 : 10 }, (_, i) => ({ th: i * TAU / (grand ? 16 : 10) + k.rnd(-0.18, 0.18), len: st * k.rnd(0.55, grand ? 1.5 : 1.05), w: k.rnd(8, 15), dl: k.rnd(0, 90) }));
    const wob = k.rnd(0, TAU);
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms < 140) { // draw: a pale blade sweeps out of its sheath, frost gathers at the hilt
        const f = ease(ms / 110), fade = 1 - easeIn((ms - 110) / 30), th = ang + Math.PI - 1.1 + 1.5 * f;
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = fade; line(c, [add(a, Math.cos(th) * s * 0.2, Math.sin(th) * s * 0.2), add(a, Math.cos(th) * s * 0.95, Math.sin(th) * s * 0.95)], HI, 3);
        c.globalAlpha = 0.4 * fade; line(c, [add(a, Math.cos(th) * s * 0.2, Math.sin(th) * s * 0.2), add(a, Math.cos(th) * s * 0.95, Math.sin(th) * s * 0.95)], ICE, 11);
        ring(c, a.x, a.y, s * (1.1 - 0.5 * f), ICE, 2);
      }
      if (ms > 110 && ms < 480) { // ice ribbon: a white ribbon of frost drawn behind the dash
        const f = ease((ms - 110) / 120), head = mix(a, t, f), fade = ms < HIT ? 1 : 1 - clamp((ms - HIT) / 240), m = 22;
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < m; i++) {
          const q0 = i / m, q1 = (i + 1) / m, P0 = mix(a, head, q0), P1 = mix(a, head, q1), o0 = Math.sin(q0 * 7 + wob + ms * 0.02) * s * 0.18 * q0, o1 = Math.sin(q1 * 7 + wob + ms * 0.02) * s * 0.18 * q1;
          c.globalAlpha = fade * q1 * 0.85; line(c, [add(P0, n.x * o0, n.y * o0), add(P1, n.x * o1, n.y * o1)], i % 2 ? HI : MIST, 2 + q1 * 9);
        }
        c.globalAlpha = fade * 0.5; line(c, [a, head], ICE, 16);
        for (let i = 0; i < 5; i++) { const q = ((ms * 0.004) + i / 5) % 1, pp = mix(a, head, q); snowflake(c, pp.x + n.x * s * (i - 2) * 0.13, pp.y + n.y * s * (i - 2) * 0.13, 5 + 4 * q, ms * 0.01 + i, HI, fade * (1 - q)); }
      }
      for (const sl of slashes) { // precise slash arcs
        const q = ms - sl.t0; if (q < 0) continue;
        const prog = ease(q / 70), fade = 1 - clamp((q - 160) / 200); if (fade > 0) drawSlash(c, sl.at, prog, fade);
      }
      if (ms >= HIT) {
        const q = ms - HIT, fade = 1 - clamp((q - 520) / 360);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 50); c.fillStyle = HI; c.beginPath(); c.arc(t.x, t.y, st * 0.5 * ease(q / 50), 0, TAU); c.fill();
        frostFloor(c, t.x, t.y + st * 0.42, st * 1.7 * ease(q / 260), fade);
        c.globalAlpha = fade; for (const cr of crys) crystal(c, t.x, t.y, cr.len * ease((q - cr.dl) / 220), cr.th, cr.w, ICE, HI, fade);
        c.globalAlpha = 1 - clamp(q / 340); ring(c, t.x, t.y, st * 2.2 * ease(q / 320), HI, 5 * (1 - clamp(q / 340)) + 1);
        c.globalAlpha = 0.7 * (1 - clamp((q - 60) / 340)); ring(c, t.x, t.y, st * 1.5 * ease((q - 60) / 320), ICE, 3);
        if (e.chill) { // Hakka no Togame: a frost lotus blooms under the target; its power drains away as falling chevrons
          const g = ease((q - 40) / 240), fl = fade * g; c.save(); c.translate(t.x, t.y + st * 0.45); c.scale(1, 0.42);
          snowflake(c, 0, 0, st * 1.35 * g, q * 0.002, HI, fl, 3); ring(c, 0, 0, st * 1.0 * g, ICE, 2.5); c.restore();
          for (let i = 0; i < 3; i++) { const qq = clamp((q - 160 - i * 90) / 420); if (qq <= 0 || qq >= 1) continue; const cy = t.y - st * 0.6 + st * 0.9 * qq; c.globalAlpha = (1 - qq) * 0.9; c.strokeStyle = ICE; c.lineWidth = 3; c.beginPath(); c.moveTo(t.x - 10, cy - 5); c.lineTo(t.x, cy + 5); c.lineTo(t.x + 10, cy - 5); c.stroke(); }
        }
        if (e.noGuard && !e.core) iceBlock(c, t, ease((q - 30) / 160) * (1 - clamp((q - 560) / 300)), 1, clamp((q - 200) / 200)); // cannot guard: shelled in ice
        if (grand) { // Sode no Shirayuki: temperature drop, frost column, spreading white ring
          const g = ease((q - 30) / 260), col = st * 0.9 * g, fl = 1 - clamp((q - 300) / 560);
          const gr = c.createLinearGradient(0, t.y - 420, 0, t.y + st * 0.5); gr.addColorStop(0, rgba(HI, 0)); gr.addColorStop(0.7, rgba(MIST, 0.5 * fl)); gr.addColorStop(1, rgba(HI, 0.85 * fl));
          c.globalAlpha = 1; c.fillStyle = gr; c.fillRect(t.x - col / 2, t.y - 420, col, 420 + st * 0.5);
          c.globalAlpha = 0.65 * fl; ring(c, t.x, t.y + st * 0.4, st * 5 * ease((q - 40) / 520), HI, 4);
          for (let i = 0; i < 9; i++) { const qq = ((q * 0.0007) + i / 9) % 1, x = t.x + Math.sin(i * 7.3) * st * 2.2, y = t.y - 200 + qq * 320; snowflake(c, x, y, 5 + (i % 3) * 3, qq * 5 + i, HI, fl * 0.8); }
        }
      }
    } });
    k.at(HIT, () => { frostBurst(k, t, grand ? 34 : 20); gl?.glImpactFlash({ dur: 90, strength: grand ? 0.8 : 0.55 }); gl?.glPulse(t.x, t.y, { dur: 560, radius: 0.2, thickness: 0.035, chroma: 0.012, intensity: 1, kind: 1 }); });
    if (grand) { k.at(HIT + 90, () => frostBurst(k, add(t, 14, -10), 14, 0.8)); k.at(HIT + 180, () => frostBurst(k, add(t, -14, 10), 14, 0.8)); gl?.glVignette({ dur: 1100, delay: HIT - 20, strength: 0.7, color: [0.05, 0.18, 0.32] }); }
    const L = Math.min(d * 0.55, 95);
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${-u.x * 9}px,${-u.y * 9}px) scale(0.96,1.04)`, offset: 0.14 }, { transform: `translate(${u.x * L}px,${u.y * L}px) scale(1.06,0.96)`, offset: 0.29 }, { transform: `translate(${u.x * L * 0.92}px,${u.y * L * 0.92}px) scale(1.03)`, offset: 0.5 }, { transform: 'translate(0,0) scale(1)' }], { duration: 820, easing: 'ease-out' });
    if (!e.core) animEl(k, k.cardEl?.(e.target), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * 12}px,${u.y * 12}px) scale(0.96,1.03)`, offset: 0.2 }, { transform: 'translate(0,0)' }], { duration: 480, delay: HIT, easing: 'ease-out' });
    directCamera(k, t, { zoom: grand ? 1.06 : 1.035, dur: grand ? 1000 : 700, delay: HIT - 30, shakeAmp: grand ? 7 : 4 });
    for (let i = 0; i < 8; i++) k.at(400 + i * 50, () => k.addParticle({ x: a.x + k.rnd(-s * 0.4, s * 0.4), y: a.y - s * 0.2, vx: k.rnd(-20, 20), vy: k.rnd(10, 40), g: 0, drag: 0.5, life: 700, size: k.rnd(2, 4), rot: 0, vr: 0, shape: 'spark', color: HI, shrink: true })); // finishing pose, frost settling
  },

  shirayukiStance(k, a, t, e) {
    const s = size(a), DUR = 1150, gl = k.gl, sp = Array.from({ length: 18 }, (_, i) => ({ th: i * TAU / 18 + k.rnd(0, 0.3), off: k.rnd(0, 1), r: k.rnd(2, 4.5) }));
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 320); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
      frostFloor(c, a.x, a.y + a.h * 0.46, s * 1.35 * ease(ms / 360), fade);
      const f = ease(ms / 260), th = -Math.PI / 2 - 0.35, bl = s * 1.15 * f, base = add(a, s * 0.34, s * 0.35), tip = add(base, Math.cos(th) * bl, Math.sin(th) * bl); // blade held upright in guard
      c.globalAlpha = 0.4 * fade; line(c, [base, tip], ICE, 12); c.globalAlpha = fade; line(c, [base, tip], HI, 3);
      for (const q of sp) { const r = ((q.off + ms / 700) % 1), rr = s * (1.5 - 1.1 * r); c.globalAlpha = fade * Math.sin(r * Math.PI); c.fillStyle = HI; c.beginPath(); c.arc(a.x + Math.cos(q.th + r * 2) * rr, a.y + Math.sin(q.th + r * 2) * rr * 0.9, q.r, 0, TAU); c.fill(); }
      c.globalAlpha = 0.8 * fade * ease(ms / 300); ring(c, a.x, a.y, s * 0.82, ICE, 2.4); snowflake(c, a.x, a.y - s * 0.95, 9, ms * 0.003, HI, fade * ease(ms / 300));
    } });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'scale(1)' }, { transform: 'translate(0,2px) scale(1.04,0.97)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 520, delay: 80, easing: 'ease-out' });
    gl?.glPulse(a.x, a.y + a.h * 0.4, { dur: 520, radius: 0.12, thickness: 0.024, chroma: 0.004, intensity: 0.55, kind: 0 });
  },

  frostWall(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, DUR = 1150, gl = k.gl, F = size(from);
    const { u, n, ang } = dir(a, from), mid = mix(a, from, 0.42);
    const wall = Array.from({ length: 9 }, (_, i) => { const o = (i - 4) * s * 0.26; return { x: mid.x + n.x * o, y: mid.y + n.y * o, len: s * (0.7 + 0.5 * (1 - Math.abs(i - 4) / 4)) * k.rnd(0.85, 1.1), dl: Math.abs(i - 4) * 20 + k.rnd(0, 20), w: k.rnd(11, 18) }; });
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 320); c.lineCap = 'round';
      for (const w of wall) crystal(c, w.x, w.y + 8, w.len * ease((ms - 30 - w.dl) / 170), ang + k.rnd(-0.02, 0.02) * 0 + Math.PI, w.w, ICE, HI, fade);
      if (ms >= HIT) {
        const q = ms - HIT; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 60); c.fillStyle = HI; c.beginPath(); c.arc(mid.x, mid.y, s * 0.5 * ease(q / 60), 0, TAU); c.fill();
        c.globalAlpha = 1 - clamp(q / 300); ring(c, mid.x, mid.y, s * 1.3 * ease(q / 280), HI, 4);
        if (e.stunned) iceBlock(c, from, ease((q - 40) / 200) * (1 - clamp((q - 600) / 280)), 1, clamp((q - 260) / 200)); // attacker frozen: loses its next turn
        if (e.stunned) { c.globalAlpha = fade; for (let i = 0; i < 4; i++) crystal(c, from.x + (i - 1.5) * F * 0.3, from.y + F * 0.5, F * 0.55 * ease((q - 80) / 200), -Math.PI / 2 + (i - 1.5) * 0.25, 10, ICE, HI, fade); }
      }
    } });
    k.at(HIT, () => { frostBurst(k, mid, 18); if (e.stunned) frostBurst(k, from, 14, 0.8); gl?.glImpactFlash({ dur: 80, strength: 0.4 }); gl?.glPulse(mid.x, mid.y, { dur: 480, radius: 0.16, thickness: 0.03, chroma: 0.008, intensity: 0.85, kind: 1 }); });
    animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${-u.x * 16}px,${-u.y * 16}px) scale(0.95,1.05)`, offset: 0.2 }, { transform: 'translate(0,0)' }], { duration: 520, delay: HIT, easing: 'ease-out' });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * -5}px,${u.y * -5}px) scale(1.02)`, offset: 0.25 }, { transform: 'translate(0,0)' }], { duration: 420, delay: HIT, easing: 'ease-out' });
    directCamera(k, mid, { zoom: 1.03, dur: 600, delay: HIT - 20, shakeAmp: 4 });
  },

  rukiaHit(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, gl = k.gl, KO = e.koAt ?? 680, DUR = e.ko ? KO + 900 : 900;
    const { u } = dir(from, a);
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms >= HIT && ms < HIT + 520) { // frost patch blooms where the blow landed
        const q = ms - HIT, f = 1 - clamp((q - 200) / 320); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f;
        for (let i = 0; i < 7; i++) { const th = i * TAU / 7 + 0.3; crystal(c, a.x - u.x * s * 0.25, a.y - u.y * s * 0.25, s * 0.45 * ease(q / 160) * (0.7 + (i % 3) * 0.2), th, 7, ICE, HI, f); }
        c.globalAlpha = f * 0.8; ring(c, a.x, a.y, s * 0.9 * ease(q / 220), HI, 3);
      }
      if (e.ko) {
        const fz = ease((ms - (HIT + 90)) / (KO - HIT - 90)), q = ms - KO;
        if (ms > HIT + 90 && q < 0) iceBlock(c, a, fz, 1, 0);
        if (q >= 0 && q < 90) iceBlock(c, a, 1, 1 - q / 90, ease(q / 40)); // ice cracks, then the card shatters
        if (q >= 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 70); c.fillStyle = HI; c.beginPath(); c.arc(a.x, a.y, s * 0.6 * ease(q / 60), 0, TAU); c.fill(); c.globalAlpha = 1 - clamp(q / 420); ring(c, a.x, a.y, s * 1.8 * ease(q / 400), ICE, 4); frostFloor(c, a.x, a.y + a.h * 0.45, s * 1.6, 1 - clamp(q / 700)); }
        if (q >= 0) for (let i = 0; i < 6; i++) { const qq = clamp((q - i * 40) / 700); if (qq > 0 && qq < 1) snowflake(c, a.x + Math.sin(i * 2.1) * s * 0.8, a.y - s * 0.5 + qq * s * 1.1, 6 + i % 3 * 2, qq * 5 + i, HI, 1 - qq); }
      }
    } });
    k.at(HIT, () => frostBurst(k, a, e.ko ? 16 : 11, 0.8));
    if (e.ko) k.at(KO, () => { frostBurst(k, a, 36, 1.2); gl?.glImpactFlash({ dur: 90, strength: 0.5 }); gl?.glPulse(a.x, a.y, { dur: 600, radius: 0.2, thickness: 0.035, chroma: 0.012, intensity: 1, kind: 1 }); });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${u.x * 20}px,${u.y * 20}px) rotate(${u.x * 4}deg) scale(0.94,1.05)`, offset: 0.18 }, { transform: `translate(${u.x * 8}px,${u.y * 8}px) rotate(${u.x * 1.5}deg)`, offset: 0.5 }, { transform: 'translate(0,0) rotate(0)' }], { duration: 640, delay: HIT, easing: 'ease-out' });
  },
};
