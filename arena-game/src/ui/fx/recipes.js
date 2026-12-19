// Phase 4: character recipes (Tanjiro, Levi, Gojo). Presentation only: reads describe() frames.
// A recipe is chosen by characterId and only when the frame proves the ability ran.

import { planDenji, DENJI } from './denjiHybrid.js';
import { planIgris, IGRIS } from './igrisHybrid.js';
import { planCha, CHA } from './chaHybrid.js';
import { planZenitsu, ZENITSU } from './zenitsuHybrid.js';
import { planSukuna, SUKUNA } from './sukunaHybrid.js';
import { planKenpachi, KENPACHI } from './kenpachiHybrid.js';
import { planGaara, GAARA } from './gaaraHybrid.js';
import { planAnnie, ANNIE } from './annieHybrid.js';
import { planShinobu, SHINOBU } from './shinobuHybrid.js';
import { planRudo, RUDO } from './rudoHybrid.js';
import { planYoo, YOO } from './yooHybrid.js';
import { planFourth, FOURTH } from './fourth.js';
import { planThird, THIRD } from './third.js';
import { planTrio, TRIO } from './trio.js';
import { planSquad, SQUAD } from './squad.js';
import { planPair, PAIR } from './pair.js';
import { planDuo, DUO } from './duo.js';
import { GOJO } from './gojo.js';
import { planItachi, ITACHI } from './itachi.js';

import { planZanka, ZANKA } from './zanka.js';
import { planKafka, KAFKA } from './kafka.js';
import { planRukia, RUKIA } from './rukia.js';
import { planRenji, RENJI } from './renji.js';
import { planAizen, AIZEN } from './aizen.js';
import { planInosuke, INOSUKE } from './inosuke.js';


import { planEnjin, ENJIN } from './enjin.js';
import { planRiyo, RIYO } from './riyo.js';
import { planMina, MINA } from './minaHybrid.js';
import { planKikoru, KIKORU } from './kikoruHybrid.js';
const TAU = Math.PI * 2;
const HIT = 230; // same impact moment as Phase 3

// Which recipes apply to this frame. Pure.
export function planRecipes(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = uid => units.find(u => u.uid === uid);
  const actor = byUid(frame?.actor), target = byUid(frame?.target);
  const fx = uid => frame.fx?.[uid] ?? [];
  const lostHp = uid => fx(uid).some(f => /^-\d+ HP$/.test(f.text) || f.kind === 'ko');
  const gainedAtk = uid => fx(uid).some(f => /^\+\d+ ATK$/.test(f.text));
  const out = [];
  const add = (id, data) => out.push({ id, actor: frame.actor, ...data });
  const who = actor?.characterId;
  const hits = units.filter(u => u.side !== actor?.side && lostHp(u.uid)).map(u => u.uid);

  if (frame?.kind === 'attack' && actor && target) {
    const others = hits.filter(id => id !== target.uid);
    if (who === 'tanjiro') add('keenNose', { target: target.uid, opening: fx(target.uid).some(f => f.kind === 'ko') });
    if (who === 'levi') add('spinningSlash', { target: target.uid, others }); // others = Humanity's Strongest cleave
    if (who === 'gojo') add('hollowPurple', { target: target.uid, others });
  }
  if (frame?.kind === 'core' && ['tanjiro', 'levi', 'gojo'].includes(who)) add({ tanjiro: 'keenNose', levi: 'spinningSlash', gojo: 'hollowPurple' }[who], { core: true, others: [] });

  // Passive defences only run when the guarding target is attacked.
  if (frame?.kind === 'attack' && actor && target?.defending) {
    const owner = { actor: target.uid, attacker: actor.uid };
    if (target.characterId === 'gojo' && actor.atk < target.atk && !lostHp(target.uid)) add('infinity', owner);
    if (target.characterId === 'levi' && fx(target.uid).some(f => f.kind === 'move')) add('odmEvasion', owner);
    if (target.characterId === 'tanjiro') {
      const turned = units.find(u => u.side === actor.side && u.uid !== actor.uid && u.arena === actor.arena && lostHp(u.uid));
      if (turned) add('flowingDance', { ...owner, to: turned.uid });
    }
  }
  if (frame?.kind === 'defend') {
    if (who === 'tanjiro') add(gainedAtk(actor.uid) ? 'hinokami' : 'waterGuard', {});
    if (who === 'levi') add('odmGuard', {});
    if (who === 'gojo') add('infinity', {});
  }
  if (frame?.kind === 'move' && who === 'levi') add('blitz', { others: hits });
  if (frame?.kind === 'play' && who === 'gojo') add('unlimitedVoid', { others: units.filter(u => u.side !== actor.side && u.arena === actor.arena).map(u => u.uid) });
  return out.concat(planDuo(frame), planPair(frame), planSquad(frame), planTrio(frame), planThird(frame), planFourth(frame), planDenji(frame), planZenitsu(frame), planSukuna(frame), planKenpachi(frame), planGaara(frame), planAnnie(frame), planShinobu(frame), planRudo(frame), planYoo(frame), planItachi(frame), planIgris(frame), planCha(frame), planEnjin(frame), planRiyo(frame), planMina(frame), planKikoru(frame), planZanka(frame), planKafka(frame), planRukia(frame), planRenji(frame), planAizen(frame), planInosuke(frame));
}

// Each character owns a shape language that reads without color:
// Tanjiro = continuous curves, Levi = straight cuts and pauses, Gojo = bent space.
const WATER = ['#3fa9f5', '#eafaff'], FIRE = ['#ff5a1f', '#ffe08a'], STEEL = ['#8fa3b8', '#ffffff'];

const clamp = v => Math.max(0, Math.min(1, v));
const P = (x, y) => ({ x, y });
const add = (a, dx, dy) => P(a.x + dx, a.y + dy);
const mix = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const size = r => Math.min(130, Math.max(r.w, 56));

function line(c, pts, color, width) {
  c.strokeStyle = color; c.lineWidth = width; c.beginPath();
  pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
  c.stroke();
}

// ---------- Tanjiro ----------
// A ribbon that flows along a cubic curve: three strands, a head and a long tail.
function stream(k, [a, b, c2, d], [col, hi], { dur = 420, delay = 0, width = 11, flame = false } = {}) {
  const at = t => { const u = 1 - t, f = (p, q, r, s) => u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s; return P(f(a.x, b.x, c2.x, d.x), f(a.y, b.y, c2.y, d.y)); };
  k.addShape({ dur, delay, draw(c, p) {
    const head = clamp(p / 0.55), tail = clamp((p - 0.3) / 0.7);
    c.lineCap = c.lineJoin = 'round';
    for (const [off, w, color] of [[-1, 0.35, col], [0, 1, col], [0, 0.25, hi], [1, 0.2, hi]]) {
      for (let i = 0; i < 20; i++) {
        const q = [i, i + 1].map(n => {
          const t = tail + (head - tail) * n / 20;
          // water swells smoothly; flame has a ragged, flickering edge
          const wave = flame ? (n % 2 ? 1 : -1) * width * 0.45 : Math.sin(t * 9 - p * 8) * width * 0.35;
          return add(at(t), wave * off * 0.4, off * width * 0.8 + wave);
        });
        c.globalAlpha = (i + 1) / 20 * (1 - p * 0.6);
        line(c, q, color, width * w * (i + 1) / 20 + 0.5);
      }
    }
  } });
}

// ---------- Levi ----------
// A needle-thin blade cut: appears almost instantly, hangs, then vanishes.
function cut(k, o, ang, len, delay = 0, width = 5, dur = 260) {
  const d = P(Math.cos(ang), Math.sin(ang)), n = P(-d.y, d.x), a = add(o, -d.x * len / 2, -d.y * len / 2);
  k.addShape({ dur, delay, draw(c, p) {
    const tip = add(a, d.x * len * clamp(p * 5), d.y * len * clamp(p * 5)), m = mix(a, tip, 0.65);
    c.globalAlpha = p < 0.6 ? 1 : (1 - p) / 0.4; c.fillStyle = STEEL[1];
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(m.x + n.x * width, m.y + n.y * width); c.lineTo(tip.x, tip.y); c.lineTo(m.x - n.x, m.y - n.y); c.fill();
    line(c, [a, tip], STEEL[0], 1);
  } });
}
// Card-shaped afterimage, skewed in the direction of travel.
function ghost(k, o, r, lean, delay) {
  const w = r.w * 0.35, h = r.h * 0.4;
  k.addShape({ dur: 200, delay, draw(c, p) {
    c.globalAlpha = 0.55 * (1 - p);
    line(c, [P(o.x - w + lean, o.y - h), P(o.x + w + lean, o.y - h), P(o.x + w - lean, o.y + h), P(o.x - w - lean, o.y + h), P(o.x - w + lean, o.y - h)], STEEL[1], 1.5);
  } });
}
function sparks(k, o, ang, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = ang + (i % 2 ? Math.PI : 0) + k.rnd(-0.25, 0.25), v = k.rnd(220, 420);
    k.addParticle({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 300, drag: 4, life: k.rnd(140, 280), size: k.rnd(3, 8), rot: a, vr: 0, shape: 'spark', color: '#ffe7b0', shrink: true });
  }
}

const RECIPES = {
  // Keen Nose: one unbroken S-curve into a precise cut, with water arriving after the blade.
  keenNose(k, a, t, e) {
    const s = size(t);
    stream(k, [a, add(a, s * 1.6, -s * 0.4), add(t, -s * 1.6, s * 0.6), t], WATER, { dur: 440 });
    k.at(HIT, () => {
      const from = add(t, -s * 0.9, s * 0.6), to = add(t, s * 0.9, -s * 0.6);
      k.slash(t.x, t.y, s * 1.8, Math.atan2(-0.6, 0.9), { c: WATER[0], h: WATER[1] }, { dur: 180, width: 5 });
      stream(k, [from, add(t, -s * 0.2, s * 0.7), add(t, s * 0.2, -s * 0.7), to], WATER, { delay: 90, width: 13, dur: 460 });
      if (e.opening) stream(k, [t, add(t, s, s), add(a, s, -s), a], STEEL, { delay: 200, width: 3 }); // Thread of Opening
    });
  },
  // Flowing Dance: the blow is caught in a weaving current and led onto another enemy.
  flowingDance(k, a, t, e, more) {
    const s = size(a), to = more.to ?? more.attacker ?? a;
    k.at(HIT - 130, () => {
      stream(k, [add(a, -s, 0), add(a, -s * 0.3, -s * 1.4), add(a, s * 0.3, s * 1.4), add(a, s, 0)], WATER, { dur: 400 });
      stream(k, [add(a, s, 0), add(a, s * 1.8, -s), add(to, -s, -s), to], WATER, { delay: 180, dur: 460 });
    });
  },
  waterGuard(k, a) {
    const s = size(a);
    [-1, 1].forEach(d => stream(k, [add(a, -s * d, s * 0.7 * d), add(a, -s * 0.2 * d, -s * d), add(a, s * 0.2 * d, s * d), add(a, s * d, -s * 0.7 * d)], WATER, { dur: 600, width: 7 }));
  },
  // Hinokami Kagura: two ragged tongues of flame dancing upward.
  hinokami(k, a) {
    const s = size(a);
    [-1, 1].forEach((d, i) => stream(k, [add(a, d * s * 0.7, s * 0.8), add(a, -d * s * 1.3, s * 0.2), add(a, d * s * 1.3, -s * 0.6), add(a, -d * s * 0.2, -s * 1.4)], FIRE, { dur: 700, delay: i * 110, width: 12, flame: true }));
  },
  // Spinning Slash: two hard direction changes, a beat of stillness, then the cuts.
  spinningSlash(k, a, t, e, more) {
    const s = size(t), side = a.x < t.x ? -1 : 1;
    const path = [a, mix(a, t, 0.35), add(t, side * s, s * 0.5), t];
    path[1] = add(path[1], -side * s, 0);
    for (let i = 1; i < 4; i++) k.at((i - 1) * 40, () => { k.trail(path[i - 1], path[i], { c: STEEL[0], h: STEEL[1], g: '143,163,184' }, { dur: 70, width: 2 }); ghost(k, mix(path[i - 1], path[i], 0.5), a, side * 9, 0); });
    k.at(HIT, () => {
      [0.3, 2.5, -1.2, 1.1, -0.4].forEach((ang, i) => k.at(i * 45, () => { cut(k, t, ang, s * 1.7, 0, 5, 300); sparks(k, t, ang, 6); }));
      more.others.forEach((r, i) => k.at(250 + i * 60, () => { cut(k, mix(t, r, 0.5), Math.atan2(r.y - t.y, r.x - t.x), Math.hypot(r.x - t.x, r.y - t.y) + s, 0, 3); cut(k, r, -0.9, s * 1.4, 60); sparks(k, r, -0.9); }));
    });
  },
  odmGuard(k, a) {
    const s = size(a);
    [0.95, -0.95].forEach((ang, i) => cut(k, a, ang - Math.PI / 2, s * 1.6, i * 70, 4, 520));
  },
  // ODM Evasion: the afterimages step aside and the blow cuts only those.
  odmEvasion(k, a) {
    const s = size(a);
    k.at(HIT - 110, () => [0, 1, 2].forEach(i => ghost(k, add(a, (i - 1) * s * 0.8, -i * 8), a, -10, i * 50)));
    k.at(HIT, () => cut(k, add(a, -s * 0.8, 0), 0.8, s * 1.2));
  },
  // Vertical Maneuver Blitz: a dive from above, then one crossing pair per enemy.
  blitz(k, a, t, e, more) {
    const s = size(a);
    k.at(150, () => { [-12, 0, 12].forEach((x, i) => cut(k, add(a, x, -s), Math.PI / 2, s * 2.4, i * 25, 3)); ghost(k, add(a, 0, -s * 1.2), a, 0, 0); });
    k.at(330, () => more.others.forEach((r, i) => k.at(i * 80, () => { cut(k, r, 0.7, size(r) * 1.7); cut(k, r, -0.7, size(r) * 1.7, 55); sparks(k, r, 0.7); })));
  },

};

export function runRecipe(k, entry, rect) {
  const a = rect(entry.actor), t = entry.core ? k.core : rect(entry.target) ?? a;
  if (!a || !t) return false;
  const more = {
    others: (entry.others ?? []).map(rect).filter(Boolean),
    extra: (entry.extra ?? []).map(rect).filter(Boolean),
    to: entry.to && rect(entry.to),
    attacker: entry.attacker && rect(entry.attacker),
  };
  (RECIPES[entry.id] ?? GOJO[entry.id] ?? ITACHI[entry.id] ?? DUO[entry.id] ?? PAIR[entry.id] ?? SQUAD[entry.id] ?? TRIO[entry.id] ?? THIRD[entry.id] ?? FOURTH[entry.id] ?? DENJI[entry.id] ?? ZENITSU[entry.id] ?? SUKUNA[entry.id] ?? KENPACHI[entry.id] ?? GAARA[entry.id] ?? ANNIE[entry.id] ?? SHINOBU[entry.id] ?? RUDO[entry.id] ?? YOO[entry.id] ?? IGRIS[entry.id] ?? CHA[entry.id] ?? ZANKA[entry.id] ?? KAFKA[entry.id] ?? RUKIA[entry.id] ?? RENJI[entry.id] ?? AIZEN[entry.id] ?? INOSUKE[entry.id] ?? ENJIN[entry.id] ?? RIYO[entry.id] ?? MINA[entry.id] ?? KIKORU[entry.id])(k, a, t, entry, more);
  return true;
}
