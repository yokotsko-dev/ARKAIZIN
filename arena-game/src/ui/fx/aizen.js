// Sosuke Aizen: composed, deceptive, overwhelming. Nothing is rushed until it is already over.
//   aizenStrike  attack : calm draw, a ghost feint that dissolves like glass, a blink with afterimages, then precise
//                         horizontal / vertical / diagonal cuts and a spiritual-pressure burst. Bound! (Kurohitsugi) lowers a
//                         black coffin of slabs onto the target; a heavy or KO blow is the full Kyoka Suigetsu finale.
//   aizenStance  defend : thin blade held low, pressure ring, a swaying afterimage (the stance is already a lie).
//   kyokaSwap    guarded hit: the blow lands on a glass ghost that shatters; the damage is thrown onto another enemy
//                         (illusion swap) or halved with a pressure ring that pushes the attacker back.
//   aizenHit     hit + KO: sword-cut recoil with a broken pressure ring; KO = the image cracks like glass and falls away.
// Original effect design only (no character artwork). Presentation only; reads the frame, never writes state.

import { TAU, clamp, ease, easeIn, P, add, mix, size, dir, rgba, line, ring, directCamera, animEl } from './bleachKit.js';

const VIO = '#9a6bff', VIO_HI = '#e6dcff', DEEP = '#0b0616', SILVER = '#f4f1ff', GLASS = '#cdbdff';

export function planAizen(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const dmg = id => fx(id).reduce((n, f) => { const m = /^-(\d+) HP$/.exec(f.text); return n + (m ? +m[1] : 0); }, 0);
  const kind = frame?.kind, attack = kind === 'attack' && actor && target;
  if ((attack || (kind === 'core' && actor)) && actor.characterId === 'aizen') {
    out.push({ id: 'aizenStrike', actor: actor.uid, others: [], ...(attack
      ? { target: target.uid, bound: has(target.uid, /^Bound!$/), ko: ko(target.uid), grand: ko(target.uid) || dmg(target.uid) >= 35, owns: [target.uid] }
      : { core: true, grand: false }) });
  }
  if (kind === 'defend' && actor?.characterId === 'aizen') out.push({ id: 'aizenStance', actor: actor.uid, others: [] });
  if (attack && target.characterId === 'aizen') {
    if (target.defending) {
      const dupe = units.find(u => u.side === actor.side && u.uid !== actor.uid && dmg(u.uid) > 0);
      out.push({ id: 'kyokaSwap', actor: target.uid, attacker: actor.uid, others: [], ...(dupe ? { to: dupe.uid, owns: [dupe.uid] } : {}), halved: !dupe });
    } else if (dmg(target.uid) > 0 || ko(target.uid)) out.push({ id: 'aizenHit', actor: target.uid, attacker: actor.uid, others: [], ko: ko(target.uid), koAt: 680 });
  }
  return out;
}

const ghost = (c, r, ox, oy, a, col = VIO) => { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.22; c.fillStyle = col; c.fillRect(r.x - r.w / 2 + ox, r.y - r.h / 2 + oy, r.w, r.h); c.globalAlpha = a * 0.8; c.strokeStyle = VIO_HI; c.lineWidth = 1.6; c.strokeRect(r.x - r.w / 2 + ox, r.y - r.h / 2 + oy, r.w, r.h); };
function cut(c, p0, th, R, prog, a = 1, w = 1) { // one precise straight cut through p0
  const f = ease(prog), A = add(p0, -Math.cos(th) * R, -Math.sin(th) * R), B = add(p0, Math.cos(th) * R * (2 * f - 1), Math.sin(th) * R * (2 * f - 1));
  c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.globalAlpha = 0.35 * a; line(c, [A, B], VIO, 14 * w); c.globalAlpha = 0.8 * a; line(c, [A, B], VIO_HI, 5 * w); c.globalAlpha = a; line(c, [A, B], '#ffffff', 1.8 * w);
}
function glass(k, p, n, spread = 1) { for (let i = 0; i < n; i++) { const th = k.rnd(0, TAU), sp = k.rnd(80, 340) * spread; k.addParticle({ x: p.x, y: p.y, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp - 30, g: 300, drag: 1.5, life: k.rnd(450, 900), size: k.rnd(4, 11), rot: k.rnd(0, TAU), vr: k.rnd(-8, 8), shape: 'shard', color: i % 3 ? GLASS : '#ffffff', shrink: true }); } }
function slab(c, cx, cy, w, h, f, ms) { // black coffin slab with violet runes
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.97 * f; c.fillStyle = DEEP; c.fillRect(cx - w / 2, cy - h / 2, w, h);
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = f; c.strokeStyle = rgba(VIO, 0.95); c.lineWidth = 2; c.strokeRect(cx - w / 2, cy - h / 2, w, h);
  c.globalAlpha = f * (0.5 + 0.4 * Math.sin(ms * 0.02)); c.strokeStyle = VIO_HI; c.lineWidth = 1.2; for (let i = 1; i < 4; i++) { const yy = cy - h / 2 + h * i / 4; c.beginPath(); c.moveTo(cx - w * 0.3, yy); c.lineTo(cx + w * 0.3, yy); c.stroke(); }
}

export const AIZEN = {
  aizenStrike(k, a, t, e) {
    const s = size(a), st = e.core ? 90 : size(t), HIT = 240, gl = k.gl, grand = !!e.grand, bound = !!e.bound, DUR = bound ? 1950 : grand ? 1750 : 1450;
    const { d, u, n, ang } = dir(a, t), F = add(t, n.x * st * 1.7, n.y * st * 1.7); // the feint points the wrong way
    const hits = [0.04, Math.PI / 2 - 0.05, 0.62, ...(grand ? [-0.62, 1.2] : [])].map((th, i) => ({ th, t0: HIT + i * 80 }));
    const last = HIT + (hits.length - 1) * 80;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms < 160) { // calm draw: thin silver blade, faint pressure
        const f = ease(ms / 150), th = ang - 0.5 - 0.3 * f; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9 * (1 - easeIn((ms - 130) / 30));
        line(c, [add(a, Math.cos(th) * s * 0.25, Math.sin(th) * s * 0.25), add(a, Math.cos(th) * s * (0.25 + 0.85 * f), Math.sin(th) * s * (0.25 + 0.85 * f))], SILVER, 2.4);
        c.globalAlpha = 0.35; ring(c, a.x, a.y, s * (0.6 + 0.7 * f), VIO, 1.6);
      }
      if (ms > 80 && ms < 330) { // false image slides toward the wrong spot and dissolves into ripples
        const f = ease((ms - 80) / 160), pos = mix(a, F, f), fade = 1 - clamp((ms - 220) / 110);
        ghost(c, { x: pos.x, y: pos.y, w: a.w, h: a.h }, 0, 0, fade * 0.9);
        c.globalAlpha = fade * 0.55; c.setLineDash([6, 6]); line(c, [a, pos], VIO_HI, 2); c.setLineDash([]);
        if (ms > 240) { c.globalAlpha = 0.8 * (1 - clamp((ms - 240) / 90)); ring(c, F.x, F.y, s * 0.8 * ease((ms - 240) / 90), GLASS, 2.4); }
      }
      if (ms > 150 && ms < 520) { // blink: three afterimages left on the path, then real arrival
        const fade = 1 - clamp((ms - 240) / 280);
        for (let i = 1; i <= 3; i++) { const q = mix(a, t, 0.25 * i); ghost(c, { x: q.x, y: q.y, w: a.w, h: a.h }, 0, 0, fade * (1 - i * 0.2) * (ms > 150 + i * 14 ? 1 : 0)); }
      }
      for (const h of hits) { const q = ms - h.t0; if (q < 0) continue; const fade = 1 - clamp((q - 120) / 240); if (fade > 0) cut(c, t, h.th, st * 1.5, q / 55, fade, grand ? 1.2 : 1); }
      if (ms >= HIT) {
        const q = ms - HIT; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 45); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(t.x, t.y, st * 0.35 * ease(q / 40), 0, TAU); c.fill();
        const r0 = ms - last; if (r0 > 0) { // spiritual-pressure burst after the final cut
          c.globalAlpha = 1 - clamp(r0 / 420); ring(c, t.x, t.y, st * (grand ? 4.2 : 2.6) * ease(r0 / 380), VIO, 7 * (1 - clamp(r0 / 420)) + 1);
          c.globalAlpha = 0.8 * (1 - clamp((r0 - 50) / 400)); ring(c, t.x, t.y, st * (grand ? 3 : 1.8) * ease((r0 - 50) / 360), VIO_HI, 3);
          for (let i = 0; i < 12; i++) { const th = i * TAU / 12; c.globalAlpha = 0.7 * (1 - clamp(r0 / 360)); line(c, [add(t, Math.cos(th) * st * 0.7, Math.sin(th) * st * 0.7), add(t, Math.cos(th) * st * (0.9 + 1.4 * ease(r0 / 300)), Math.sin(th) * st * (0.9 + 1.4 * ease(r0 / 300)))], VIO_HI, 2); }
        }
        if (grand && r0 > 0) { const g = ease(r0 / 300), fl = 1 - clamp((r0 - 250) / 600), gr = c.createLinearGradient(0, t.y - 460, 0, t.y + st); gr.addColorStop(0, rgba(VIO, 0)); gr.addColorStop(0.6, rgba(VIO_HI, 0.5 * fl)); gr.addColorStop(1, rgba('#ffffff', 0.8 * fl)); c.globalAlpha = 1; c.fillStyle = gr; c.fillRect(t.x - st * 0.45 * g, t.y - 460, st * 0.9 * g, 460 + st); }
      }
      if (bound) { // Kurohitsugi: four black slabs close in, hold, crush
        const q = ms - (last + 140), close = ease(q / 200), crush = ease((q - 330) / 90), out = 1 - clamp((q - 440) / 280);
        if (q > -80 && out > 0) {
          const dist0 = st * 2.4, dd = dist0 - (dist0 - st * 0.62) * close + st * 0.1 * crush * -1;
          slab(c, t.x, t.y - dd, st * 1.3, st * 0.7, clamp((q + 80) / 80) * out, ms); slab(c, t.x, t.y + dd, st * 1.3, st * 0.7, clamp((q + 80) / 80) * out, ms);
          slab(c, t.x - dd, t.y, st * 0.7, st * 1.3, clamp((q + 80) / 80) * out, ms); slab(c, t.x + dd, t.y, st * 0.7, st * 1.3, clamp((q + 80) / 80) * out, ms);
          if (q > 330) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-(q - 330) / 60); c.fillStyle = VIO_HI; c.beginPath(); c.arc(t.x, t.y, st * 1.3 * ease((q - 330) / 50), 0, TAU); c.fill(); }
        }
      }
    } });
    k.at(HIT, () => { gl?.glImpactFlash({ dur: 80, strength: 0.6 }); });
    k.at(last + 20, () => { glass(k, t, grand ? 26 : 16); gl?.glImpactFlash({ dur: 100, strength: grand ? 0.85 : 0.6 }); gl?.glPulse(t.x, t.y, { dur: 620, radius: grand ? 0.32 : 0.2, thickness: 0.04, chroma: 0.018, intensity: 1.1, kind: 1 }); });
    k.at(300, () => glass(k, F, 8, 0.6));
    if (bound) k.at(last + 140 + 330, () => { glass(k, t, 24, 1.2); gl?.glImpactFlash({ dur: 110, strength: 0.9 }); gl?.glPulse(t.x, t.y, { dur: 700, radius: 0.3, thickness: 0.05, chroma: 0.02, intensity: 1.2, kind: 1 }); directCamera(k, t, { zoom: 1.06, dur: 800, delay: 0, shakeAmp: 10 }); });
    if (grand) gl?.glVignette({ dur: 1300, delay: last - 40, strength: 0.7, color: [0.12, 0.04, 0.3] });
    const L = Math.min(d * 0.55, 105);
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${-u.x * 4}px,${-u.y * 4}px)`, offset: 0.12 }, { transform: `translate(${-u.x * 4}px,${-u.y * 4}px)`, offset: 0.17 }, { transform: `translate(${u.x * L}px,${u.y * L}px)`, offset: 0.2 }, { transform: `translate(${u.x * L}px,${u.y * L}px)`, offset: 0.7 }, { transform: 'translate(0,0)' }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.2,1)' }); // stays still, then blinks; held pose, calm return
    if (!e.core) animEl(k, k.cardEl?.(e.target), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * 10}px,${u.y * 10}px) scale(0.97,1.03)`, offset: 0.18 }, { transform: 'translate(0,0)' }], { duration: 560, delay: last, easing: 'ease-out' });
    directCamera(k, t, { zoom: grand ? 1.06 : 1.03, dur: grand ? 1000 : 700, delay: last - 30, shakeAmp: grand ? 8 : 4 });
  },

  aizenStance(k, a, t, e) {
    const s = size(a), DUR = 1150, gl = k.gl;
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 320), f = ease(ms / 300); c.lineCap = 'round'; c.globalCompositeOperation = 'lighter';
      const sway = Math.sin(ms * 0.006) * s * 0.12; ghost(c, a, sway + s * 0.1, 0, fade * 0.8); ghost(c, a, -sway - s * 0.1, 0, fade * 0.5); // the afterimage that sways: which one is real?
      const base = add(a, s * 0.3, s * 0.45), tip = add(base, s * 0.12 * f, -s * 1.1 * f); c.globalAlpha = 0.9 * fade; line(c, [base, tip], SILVER, 2.6); c.globalAlpha = 0.3 * fade; line(c, [base, tip], VIO, 10);
      for (let i = 0; i < 2; i++) { const q = ((ms * 0.0013) + i / 2) % 1; c.globalAlpha = 0.6 * (1 - q) * fade; ring(c, a.x, a.y, s * (0.55 + q * 1.0), VIO, 1.8); }
    } });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'scale(1)' }, { transform: 'translate(0,-2px) scale(1.015)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 700, delay: 80, easing: 'ease-in-out' });
    gl?.glPulse(a.x, a.y, { dur: 600, radius: 0.12, thickness: 0.02, chroma: 0.004, intensity: 0.45, kind: 0 });
  },

  kyokaSwap(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, DUR = 1200, gl = k.gl, swap = more.to, F = size(from);
    const { u } = dir(a, from), decoy = add(a, -u.x * s * 0.55, -u.y * s * 0.55), hitPt = mix(decoy, from, 0.15);
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR, fade = clamp((DUR - ms) / 300); c.lineCap = 'round';
      if (ms < HIT + 60) ghost(c, { x: decoy.x, y: decoy.y, w: a.w, h: a.h }, 0, 0, ease(ms / 120)); // glass ghost takes the blow
      if (ms >= HIT) {
        const q = ms - HIT; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.exp(-q / 50); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(hitPt.x, hitPt.y, s * 0.4 * ease(q / 40), 0, TAU); c.fill();
        c.globalAlpha = (1 - clamp(q / 260)); for (let i = 0; i < 6; i++) { const th = i * TAU / 6 + 0.3; line(c, [add(decoy, Math.cos(th) * s * 0.2, Math.sin(th) * s * 0.2), add(decoy, Math.cos(th) * s * (0.3 + 0.7 * ease(q / 200)), Math.sin(th) * s * (0.3 + 0.7 * ease(q / 200)))], GLASS, 1.8); } // crack lines
        if (swap) { // the damage is thrown onto another enemy
          const r = clamp((q - 60) / 200), head = mix(decoy, swap, ease(r)), tail = mix(decoy, swap, Math.max(0, ease(r) - 0.3)), fl = 1 - clamp((q - 360) / 260);
          c.globalAlpha = fl; line(c, [tail, head], VIO_HI, 4); c.globalAlpha = 0.5 * fl; line(c, [tail, head], VIO, 14);
          if (r >= 1) { c.globalAlpha = fl; ring(c, swap.x, swap.y, size(swap) * 0.9 * ease((q - 260) / 220), VIO_HI, 4); ghost(c, swap, 0, 0, fl * 0.7); }
        } else { c.globalAlpha = 1 - clamp((q - 80) / 360); ring(c, a.x, a.y, s * (0.7 + 1.8 * ease((q - 80) / 340)), VIO, 5); ring(c, from.x, from.y, F * 0.8 * ease((q - 200) / 240), VIO_HI, 3); }
      }
    } });
    k.at(HIT + 30, () => { glass(k, decoy, 18, 0.9); if (swap) k.at(260, () => glass(k, swap, 10, 0.8)); gl?.glImpactFlash({ dur: 70, strength: 0.4 }); gl?.glPulse(decoy.x, decoy.y, { dur: 480, radius: 0.15, thickness: 0.03, chroma: 0.014, intensity: 0.9, kind: 1 }); });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0)' }, { transform: `translate(${u.x * 12}px,${u.y * 12}px)`, offset: 0.1 }, { transform: 'translate(0,0)' }], { duration: 420, delay: HIT - 40, easing: 'ease-out' }); // steps aside, untouched
    animEl(k, k.cardEl?.(e.attacker), [{ transform: 'translate(0,0)' }, { transform: `translate(${-u.x * 14}px,${-u.y * 14}px) scale(0.96,1.04)`, offset: 0.25 }, { transform: 'translate(0,0)' }], { duration: 480, delay: HIT + 80, easing: 'ease-out' });
    directCamera(k, a, { zoom: 1.025, dur: 600, delay: HIT - 20, shakeAmp: 3 });
  },

  aizenHit(k, a, t, e, more) {
    const s = size(a), from = more.attacker ?? add(a, 0, -a.h * 2), HIT = 230, gl = k.gl, KO = e.koAt ?? 680, DUR = e.ko ? KO + 1100 : 900;
    const { u } = dir(from, a), th0 = Math.atan2(u.y, u.x) + 0.9, cr = Array.from({ length: 9 }, (_, i) => { const th = i * TAU / 9 + k.rnd(-0.2, 0.2); return [P(a.x, a.y), add(a, Math.cos(th) * s * 0.35, Math.sin(th) * s * 0.35), add(a, Math.cos(th + 0.25) * s * 0.7, Math.sin(th + 0.25) * s * 0.7)]; });
    k.addShape({ dur: DUR, draw(c, p) {
      const ms = p * DUR; c.lineCap = 'round';
      if (ms >= HIT && ms < HIT + 480) { // sword cut across the card; the pressure ring breaks into disordered arcs
        const q = ms - HIT; cut(c, a, th0, s * 0.95, q / 50, 1 - clamp((q - 120) / 280));
        const f = 1 - clamp(q / 480); c.globalCompositeOperation = 'lighter'; c.strokeStyle = VIO; c.lineWidth = 3; c.globalAlpha = f;
        for (let i = 0; i < 5; i++) { const st0 = i * TAU / 5 + q * 0.004 * (i % 2 ? 1 : -1), off = Math.sin(q * 0.05 + i) * 5 * f; c.beginPath(); c.arc(a.x, a.y, s * (0.9 + 0.5 * ease(q / 300)) + off, st0, st0 + 0.7); c.stroke(); }
      }
      if (e.ko && ms >= HIT + 100) { // KO: the image cracks like glass, then falls away in calm, slow shards
        const q = ms - HIT - 100, cp = ease(q / (KO - HIT - 100));
        if (ms < KO) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9; c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; for (const pts of cr) { const m = Math.max(1, Math.floor(cp * 2)); c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (let i = 1; i <= m; i++) c.lineTo(pts[i].x, pts[i].y); c.stroke(); } c.globalAlpha = 0.25 * cp; c.fillStyle = GLASS; c.fillRect(a.x - a.w / 2, a.y - a.h / 2, a.w, a.h); }
        const r0 = ms - KO; if (r0 >= 0) { c.globalAlpha = Math.exp(-r0 / 80); c.fillStyle = VIO_HI; c.beginPath(); c.arc(a.x, a.y, s * 0.6 * ease(r0 / 60), 0, TAU); c.fill(); c.globalAlpha = 0.8 * (1 - clamp(r0 / 600)); ring(c, a.x, a.y, s * 1.5 * ease(r0 / 500), VIO, 3); for (let i = 0; i < 8; i++) { const qq = clamp((r0 - i * 50) / 900); if (qq > 0 && qq < 1) { c.globalAlpha = (1 - qq) * 0.8; c.fillStyle = i % 2 ? VIO_HI : VIO; c.beginPath(); c.ellipse(a.x + Math.sin(i * 2.4) * s * 0.6 + qq * 20, a.y - s * 0.3 + qq * s * 0.9, 4, 2, qq * 6, 0, TAU); c.fill(); } } }
      }
    } });
    k.at(HIT, () => glass(k, a, e.ko ? 12 : 8, 0.7));
    if (e.ko) k.at(KO, () => { glass(k, a, 30, 0.9); gl?.glImpactFlash({ dur: 90, strength: 0.5 }); gl?.glPulse(a.x, a.y, { dur: 700, radius: 0.22, thickness: 0.04, chroma: 0.016, intensity: 1, kind: 1 }); });
    animEl(k, k.cardEl?.(e.actor), [{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${u.x * 16}px,${u.y * 16}px) rotate(${u.x * 3}deg)`, offset: 0.2 }, { transform: 'translate(0,0) rotate(0)' }], { duration: 560, delay: HIT, easing: 'ease-out' });
  },
};
