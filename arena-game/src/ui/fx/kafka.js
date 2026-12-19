// Kafka Hibino: Fortitude 9.8 Blow (attack), Kaiju Carapace (stance + guarded hit), Full Release (transformation).
// Identity: mass and violence. Pressure builds, a black armoured fist crosses the card in three frames, the world cracks.
// Human vs kaiju: the human phase is pale gold heartbeat; the kaiju phase is black plate, bone edge, ember seams.
// Original effect design only (no character artwork). Mirrors real rules: kaijupunch, kaijuhide, anatomy wound release.

import { directCamera, animEl } from './denjiHybrid.js';

const TAU = Math.PI * 2;
const BLACK = '#0a0710', BONE = '#efe8dc', HEAT = '#ff5a1f', HEAT_HI = '#ffc27a', GOLD = '#ffe9b0';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const easeIn = (p, n = 2) => clamp(p) ** n;
const P = (x, y) => ({ x, y });
const add = (a, dx, dy) => P(a.x + dx, a.y + dy);
const mix = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const size = r => Math.min(130, Math.max(r.w, 56));
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${clamp(a).toFixed(3)})`; };
const line = (c, pts, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); };
const ring = (c, x, y, r, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.stroke(); };

export function planKafka(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const kind = frame?.kind, attack = kind === 'attack' && actor && target;
  if ((attack || (kind === 'core' && actor)) && actor.characterId === 'kafka') {
    out.push({ id: 'kaijuPunch', actor: actor.uid, others: [], ...(attack ? { target: target.uid, shatter: !!target.defending && actor.hp >= 75, shock: (frame.core?.[target.side] ?? 0) >= 8, ko: ko(target.uid) } : { core: true }) });
  }
  if (kind === 'defend' && actor?.characterId === 'kafka') out.push({ id: 'carapaceStance', actor: actor.uid, others: [] });
  if (attack && target.characterId === 'kafka' && target.defending) out.push({ id: 'carapace', actor: target.uid, attacker: actor.uid, others: [], regen: has(target.uid, /^\+8 HP$/), backlash: lost(actor.uid), broke: ko(target.uid) });
  for (const u of units) if (u.characterId === 'kafka' && has(u.uid, /^\+15 ATK$/)) out.push({ id: 'kaijuRelease', actor: u.uid, others: [] });
  return out;
}

// Armoured fist: black mass, bone knuckle plates, ember seam.
function fist(c, x, y, ang, r, a = 1) {
  c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha = a; c.globalCompositeOperation = 'source-over';
  c.fillStyle = BLACK; c.beginPath(); c.moveTo(-r * 0.6, -r * 0.55); c.lineTo(-r * 2.1, -r * 0.32); c.lineTo(-r * 2.1, r * 0.32); c.lineTo(-r * 0.6, r * 0.55); c.closePath(); c.fill();
  c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 0.82, 0, 0, TAU); c.fill();
  c.fillStyle = BONE; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(r * 0.8, (i - 1.5) * r * 0.4, r * 0.17, r * 0.21, 0, 0, TAU); c.fill(); }
  c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(HEAT, 0.8); c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 0.82, 0, 0, TAU); c.stroke();
  c.strokeStyle = rgba(HEAT_HI, 0.6); c.lineWidth = 1.4; c.beginPath(); c.moveTo(-r * 0.4, -r * 0.4); c.lineTo(r * 0.1, 0); c.lineTo(-r * 0.3, r * 0.4); c.stroke();
  c.restore();
}
function hex(c, x, y, r) { c.beginPath(); for (let i = 0; i < 6; i++) { const th = i * TAU / 6 + TAU / 12; i ? c.lineTo(x + Math.cos(th) * r, y + Math.sin(th) * r) : c.moveTo(x + Math.cos(th) * r, y + Math.sin(th) * r); } c.closePath(); }
// Carapace: hex plates dropping over a card rect, staggered by `order(x,y)` in 0..1, with ember seams.
function plates(c, r, ms, order, alpha = 1, seam = 0.6) {
  const hr = Math.max(9, r.w / 5), dx = hr * 1.73, dy = hr * 1.5;
  c.save(); c.beginPath(); c.rect(r.x - r.w / 2 - 4, r.y - r.h / 2 - 4, r.w + 8, r.h + 8); c.clip();
  for (let row = -1; row * dy < r.h + hr; row++) for (let col = -1; col * dx < r.w + hr; col++) {
    const px = r.x - r.w / 2 + col * dx + (row & 1 ? dx / 2 : 0), py = r.y - r.h / 2 + row * dy, f = ease((ms - order(px, py) * 180) / 90); if (f <= 0) continue;
    const sc = 1 + (1 - f) * 0.7;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.96 * alpha * f; c.fillStyle = BLACK; hex(c, px, py, hr * 0.95 * sc); c.fill();
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = alpha * f; c.strokeStyle = rgba(BONE, 0.45); c.lineWidth = 1.4; c.stroke();
    c.globalAlpha = alpha * f * seam * (0.5 + 0.5 * Math.sin(ms * 0.01 + px)); c.strokeStyle = rgba(HEAT, 0.7); c.lineWidth = 3; hex(c, px, py, hr * 1.02 * sc); c.stroke();
  }
  c.restore();
}
function crackSet(k, at, len, count = 10) { return Array.from({ length: count }, (_, i) => { const th = i * TAU / count + k.rnd(-0.25, 0.25); let q = at; const pts = [at]; for (let j = 0; j < 6; j++) { q = add(q, Math.cos(th + k.rnd(-0.45, 0.45)) * len * (0.3 + j * 0.08), Math.sin(th + k.rnd(-0.45, 0.45)) * len * (0.3 + j * 0.08)); pts.push(q); } return pts; }); }
function drawCracks(c, cracks, prog, heat) {
  for (const pts of cracks) {
    const m = Math.max(1, Math.floor(prog * (pts.length - 1))), part = pts.slice(0, m + 1);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.92; line(c, part, BLACK, 5);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = heat; line(c, part, HEAT_HI, 1.8);
  }
}

export const KAFKA = {
  // Act 1 pressure: gravity rings and a Fortitude gauge fill to 9.8. Act 2 the fist crosses in three frames.
  // Act 3 hit-stop, cracks, shock rings (guard shatters if broken). Act 4 shock travels on into the Core.
  kaijuPunch(k, a, t, e) {
    const s = size(a), st = e.core ? 90 : size(t), F = s * 0.6, HIT = 230, gl = k.gl;
    const d = Math.hypot(t.x - a.x, t.y - a.y) || 1, u = P((t.x - a.x) / d, (t.y - a.y) / d), n = P(-u.y, u.x), ang = Math.atan2(u.y, u.x);
    const cracks = crackSet(k, t, st * 0.75), core = k.core && !e.core ? k.core : null;
    k.addShape({ dur: 1100, draw(c, p) {
      const ms = p * 1100; c.lineCap = 'round';
      if (ms < 170) { // pressure
        c.globalCompositeOperation = 'lighter'; const f = 1 - easeIn((ms - 120) / 50);
        for (let i = 0; i < 3; i++) { const q = ((ms / 120) + i / 3) % 1; c.globalAlpha = 0.6 * f * (1 - q); ring(c, a.x, a.y, s * (1.7 - 1.2 * q), BONE, 2); }
        c.globalAlpha = f; c.strokeStyle = BONE; c.lineWidth = 4; c.beginPath(); c.arc(a.x, a.y, s * 0.78, -Math.PI / 2, -Math.PI / 2 + TAU * 0.98 * ease(ms / 120)); c.stroke();
        c.strokeStyle = HEAT; c.lineWidth = 2; c.beginPath(); c.arc(a.x, a.y, s * 0.86, -Math.PI / 2, -Math.PI / 2 + TAU * 0.98 * ease(ms / 120)); c.stroke();
      }
      const f = easeIn((ms - 130) / (HIT - 130), 3);
      if (ms > 130 && ms < HIT + 150) { // the fist and its smear
        const pos = mix(a, t, Math.min(1, f)), fade = ms < HIT ? 1 : 1 - clamp((ms - HIT - 90) / 60);
        c.globalCompositeOperation = 'lighter';
        for (let i = -3; i <= 3; i++) { const o = i * F * 0.28, L = F * (1.6 + Math.abs(i) * 0.2), q = add(pos, n.x * o, n.y * o); c.globalAlpha = 0.55 * fade * clamp(f * 2); line(c, [add(q, -u.x * L, -u.y * L), q], i % 2 ? BONE : HEAT_HI, 2.2); }
        for (let g = 3; g >= 1; g--) fist(c, ...(() => { const q = mix(a, t, Math.max(0, f - g * 0.12)); return [q.x, q.y]; })(), ang, F, 0.22 * fade);
        const hit = ms >= HIT, sh = hit ? Math.sin(ms * 2.4) * 2.2 : 0;
        fist(c, pos.x + n.x * sh, pos.y + n.y * sh, ang, F * (hit ? 1.12 : 1), fade);
      }
      if (ms >= HIT) {
        const q = ms - HIT; drawCracks(c, cracks, ease(q / 150), Math.exp(-q / 380));
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 1 - clamp(q / 320); ring(c, t.x, t.y, st * 2.6 * ease(q / 300), BONE, 6 * (1 - clamp(q / 320)) + 1);
        c.globalAlpha = 0.8 * (1 - clamp((q - 60) / 300)); ring(c, t.x, t.y, st * 1.9 * ease((q - 60) / 300), HEAT, 4);
        if (e.shatter && q < 360) { c.globalAlpha = 1 - q / 360; c.strokeStyle = BONE; c.lineWidth = 2.4; for (let i = 0; i < 3; i++) { hex(c, t.x, t.y, st * (0.5 + i * 0.4) * (1 + ease(q / 240) * 0.6)); c.stroke(); } }
        if (e.shock && core) { // the shock runs on into the Core
          const r = (ms - HIT - 90) / 180;
          if (r > 0 && r < 1.6) { const head = mix(t, core, Math.min(1, ease(r))), tail = mix(t, core, Math.max(0, ease(r) - 0.35)); c.globalAlpha = r > 1 ? 0 : 1; line(c, [tail, head], BONE, 6); line(c, [tail, head], HEAT, 14); }
          if (r > 1) { const w = clamp((r - 1) / 0.6); c.globalAlpha = 1 - w; ring(c, core.x, core.y, core.h * (0.5 + 2.6 * w), BONE, 5); for (let i = 0; i < 6; i++) { const th = i * TAU / 6; line(c, [add(core, Math.cos(th) * 18, Math.sin(th) * 6), add(core, Math.cos(th) * (30 + 90 * w), Math.sin(th) * (10 + 30 * w))], HEAT_HI, 3); } }
        }
      }
    } });
    k.at(HIT, () => {
      for (let i = 0; i < 22; i++) { const th = k.rnd(0, TAU), sp = k.rnd(220, 560); k.addParticle({ x: t.x, y: t.y, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp - 60, g: 600, drag: 1.6, life: k.rnd(300, 640), size: k.rnd(4, 11), rot: k.rnd(0, TAU), vr: k.rnd(-12, 12), shape: i % 3 ? 'shard' : 'ember', color: i % 3 ? BONE : HEAT_HI, shrink: true }); }
      gl?.glImpactFlash({ dur: 100, strength: 0.75 });
      gl?.glPulse(t.x, t.y, { dur: 560, radius: 0.22, thickness: 0.045, chroma: 0.02, intensity: 1.15, kind: 1 });
    });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${-u.x * 9}px,${-u.y * 9}px) scale(1.07,0.9)`, offset: 0.3 }, { transform: `translate(${u.x * 24}px,${u.y * 24}px) scale(1.1,0.95)`, offset: 0.55 }, { transform: 'translate(0,0) scale(1)' }], { duration: 520, easing: 'ease-out' });
    if (!e.core) animEl(k, k.cardEl?.(e.target), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${u.x * 20}px,${u.y * 20}px) scale(0.92,1.06)`, offset: 0.2 }, { transform: 'translate(0,0) scale(1)' }], { duration: 520, delay: HIT, easing: 'ease-out' });
    directCamera(k, t, { zoom: 1.06, dur: 820, delay: HIT - 30, shakeAmp: 11 });
    gl?.glVignette({ dur: 900, delay: HIT - 30, strength: 0.65, color: [0.16, 0.03, 0.0] });
  },

  // Stance: plates sweep across the card from the edges inward, seams glow, weight settles into the ground.
  carapaceStance(k, a, t, e) {
    const s = size(a), DUR = 1100, gl = k.gl;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 320);
      c.lineCap = 'round';
      plates(c, a, ms, (x, y) => Math.min(1, Math.hypot(x - a.x, y - a.y) / (a.w * 0.9)) * -1 + 1, fade, 0.7);
      c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { const q = ((ms * 0.0022) + i / 2) % 1; c.globalAlpha = 0.6 * (1 - q) * fade; ring(c, a.x, a.y + a.h * 0.5, s * (0.4 + q * 1.1), HEAT, 2.4); }
    } });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'scale(1)' }, { transform: 'translate(0,3px) scale(1.05,0.95)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 480, delay: 120, easing: 'ease-out' });
    gl?.glPulse(a.x, a.y + a.h * 0.4, { dur: 520, radius: 0.12, thickness: 0.026, chroma: 0.006, intensity: 0.6, kind: 0 });
  },

  // Guarded hit: plates slam on from the attacker's side, the blow cracks them, ember sinew knits them shut,
  // and a bone-white pressure wave throws the attacker back.
  carapace(k, a, t, e, more) {
    const s = size(a), gl = k.gl, from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, DUR = 1050;
    const d0 = Math.hypot(a.x - from.x, a.y - from.y) || 1, u = P((a.x - from.x) / d0, (a.y - from.y) / d0), n = P(-u.y, u.x);
    const hitPt = add(a, -u.x * a.w * 0.4, -u.y * a.h * 0.4), W = size(from), cracks = crackSet(k, hitPt, s * 0.5, 7);
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = e.broke ? clamp((780 - ms) / 120) : clamp((DUR - ms) / 280); c.lineCap = 'round';
      plates(c, a, ms, (x, y) => clamp(((x - a.x) * -u.x + (y - a.y) * -u.y) / (a.w) + 0.5), fade, 0.5);
      if (ms >= HIT) {
        const q = ms - HIT; c.globalAlpha = fade; drawCracks(c, cracks, ease(q / 120), 0.9);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 70); c.fillStyle = BONE; c.beginPath(); c.arc(hitPt.x, hitPt.y, s * 0.4 * ease(q / 60), 0, TAU); c.fill();
        if (e.regen && q > 120 && q < 560) { const g = ease((q - 120) / 300) * (1 - easeIn((q - 400) / 160)); c.globalAlpha = g; for (const pts of cracks) line(c, pts.slice(0, 4), HEAT, 3.4); } // sinew knitting the seams
        if (e.backlash && q > 40 && q < 400) { // pressure wave
          const w = ease((q - 40) / 300), cen = mix(hitPt, from, w * 0.9); c.globalAlpha = 1 - w; c.strokeStyle = BONE; c.lineWidth = 6 * (1 - w) + 1; c.beginPath(); c.arc(cen.x, cen.y, s * 0.9, Math.atan2(u.y, u.x) - 1.05 + Math.PI * 0, Math.atan2(u.y, u.x) + 1.05); c.stroke();
          if (q > 260) { c.globalAlpha = 1 - clamp((q - 260) / 140); ring(c, from.x, from.y, W * 0.7 * ease((q - 260) / 140), HEAT, 4); }
        }
      }
    } });
    k.at(HIT, () => {
      for (let i = 0; i < 16; i++) { const th = Math.atan2(-u.y, -u.x) + k.rnd(-1.2, 1.2), sp = k.rnd(180, 480); k.addParticle({ x: hitPt.x, y: hitPt.y, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp, g: 500, drag: 1.8, life: k.rnd(260, 520), size: k.rnd(3, 9), rot: k.rnd(0, TAU), vr: k.rnd(-10, 10), shape: i % 3 ? 'shard' : 'ember', color: i % 3 ? BONE : HEAT_HI, shrink: true }); }
      gl?.glPulse(hitPt.x, hitPt.y, { dur: 440, radius: 0.14, thickness: 0.03, chroma: 0.012, intensity: 0.9, kind: 0 });
    });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${u.x * 4}px,${u.y * 4}px) scale(1.03,0.97)`, offset: 0.2 }, { transform: 'translate(0,0) scale(1)' }], { duration: 380, delay: HIT, easing: 'ease-out' });
    if (e.backlash) animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${-u.x * 18}px,${-u.y * 18}px)`, offset: 0.3 }, { transform: 'translate(0,0)' }], { duration: 440, delay: HIT + 260, easing: 'ease-out' });
    directCamera(k, a, { zoom: 1.025, dur: 500, delay: HIT - 20, shakeAmp: 4 });
  },

  // Full Release. Human: pale heartbeat rings. Infection: black veins with ember cores crawl across the card.
  // Burst: horn-blades erupt, black mass swells, roar rings. Aftermath: heat haze rising off black plate.
  kaijuRelease(k, a, t, e) {
    const s = size(a), DUR = 1700, gl = k.gl, HIT = 230, vein = crackSet(k, a, s * 0.55, 12);
    const spikes = Array.from({ length: 14 }, (_, i) => ({ th: i * TAU / 14 + k.rnd(-0.1, 0.1), len: k.rnd(0.7, 1.35) }));
    k.addShape({ dur: DUR, delay: HIT, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms < 520) { c.globalCompositeOperation = 'lighter'; for (const b of [0, 170, 340]) { const q = (ms - b) / 260; if (q > 0 && q < 1) { c.globalAlpha = 0.9 * (1 - q); ring(c, a.x, a.y, s * 0.2 + s * 0.8 * ease(q), GOLD, 3.5 - q * 2); } } }
      if (ms > 280 && ms < 980) drawCracks(c, vein, ease((ms - 280) / 500), 0.9 * (1 - clamp((ms - 800) / 180)));
      if (ms > 760) {
        const q = ms - 760, g = ease(q / 140), out = 1 - easeIn((q - 520) / 420, 1.4);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.9 * out; c.fillStyle = BLACK; c.beginPath(); c.ellipse(a.x, a.y, a.w * 0.62 * (0.7 + 0.5 * g), a.h * 0.6 * (0.7 + 0.5 * g), 0, 0, TAU); c.fill();
        c.globalAlpha = out;
        for (const sp of spikes) { const L = s * sp.len * 0.8 * g, bx = a.x + Math.cos(sp.th) * s * 0.55, by = a.y + Math.sin(sp.th) * s * 0.55; c.fillStyle = BONE; c.beginPath(); c.moveTo(bx - Math.sin(sp.th) * 6, by + Math.cos(sp.th) * 6); c.lineTo(bx + Math.cos(sp.th) * L, by + Math.sin(sp.th) * L); c.lineTo(bx + Math.sin(sp.th) * 6, by - Math.cos(sp.th) * 6); c.closePath(); c.fill(); }
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) { const w = (q - i * 90) / 380; if (w > 0 && w < 1) { c.globalAlpha = 1 - w; ring(c, a.x, a.y, s * 2.8 * ease(w), i ? HEAT : BONE, 7 * (1 - w) + 1); } }
        c.globalAlpha = 0.5 * out; for (let i = 0; i < 6; i++) { const x = a.x + (i - 2.5) * a.w * 0.2, h = a.h * (0.6 + 0.5 * Math.sin(ms * 0.01 + i * 2)); const g2 = c.createLinearGradient(x, a.y + a.h * 0.5, x, a.y + a.h * 0.5 - h); g2.addColorStop(0, rgba(HEAT, 0.7)); g2.addColorStop(1, rgba(HEAT, 0)); c.fillStyle = g2; c.fillRect(x - 5, a.y + a.h * 0.5 - h, 10, h); } // heat haze
      }
    } });
    k.at(HIT + 760, () => {
      for (let i = 0; i < 24; i++) { const th = k.rnd(0, TAU), sp = k.rnd(260, 620); k.addParticle({ x: a.x, y: a.y, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp, g: 300, drag: 2, life: k.rnd(380, 760), size: k.rnd(4, 11), rot: k.rnd(0, TAU), vr: k.rnd(-10, 10), shape: i % 3 ? 'shard' : 'ember', color: i % 3 ? BONE : HEAT_HI, shrink: true }); }
      gl?.glImpactFlash({ dur: 140, strength: 0.9 });
      gl?.glPulse(a.x, a.y, { dur: 760, radius: 0.28, thickness: 0.05, chroma: 0.024, intensity: 1.3, kind: 1 });
    });
    animEl(k, k.cardEl?.(e.actor), [{ filter: 'none', transform: 'translate(0,0)' }, { filter: 'brightness(0.8) saturate(0.4)', transform: 'translate(-1px,0)', offset: 0.18 }, { filter: 'brightness(0.65) saturate(0.2)', transform: 'translate(1px,0)', offset: 0.3 }, { filter: 'brightness(1.5) contrast(1.3)', transform: 'scale(1.12)', offset: 0.5 }, { filter: 'none', transform: 'scale(1)' }], { duration: 1500, delay: HIT, easing: 'ease-out' });
    directCamera(k, a, { zoom: 1.075, dur: 900, delay: HIT + 700, shakeAmp: 12 });
    gl?.glVignette({ dur: 1700, delay: HIT, strength: 0.7, color: [0.14, 0.02, 0.0] });
  },
};
