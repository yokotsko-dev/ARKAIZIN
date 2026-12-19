// Aoi Todo, Eren Yeager, Armin Arlert. Presentation only; each entry mirrors an engine rule.
export function planThird(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const lost = id => ko(id) || has(id, /^-\d+ HP$/);
  const home = (u, effect) => u.home?.[1] === effect && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const mates = u => units.filter(e => e.side === u.side && e.uid !== u.uid && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], ...data });
  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;
  if (attack || (kind === 'core' && actor)) {
    const aim = attack ? { target: target.uid } : { core: true };
    const splash = attack ? units.filter(u => u.side !== actor.side && u.uid !== target.uid && lost(u.uid)).map(u => u.uid) : [];
    if (who === 'todo') add('boogie', actor, { ...aim, thrown: !!attack && has(target.uid, /^to /i) || (!!attack && fx(target.uid).some(f => f.kind === 'move')) });
    if (who === 'eren') add('rampage', actor, { ...aim, others: splash, berserk: has(actor.uid, /^-10 HP$/) && has(actor.uid, /^\+5 ATK$/), titan: !!actor.titan });
    if (who === 'armin') add('strategy', actor, { ...aim, others: mates(actor).filter(u => has(u.uid, /^\+3 ATK$/)).map(u => u.uid) });
  }
  if (attack && target.defending) {
    const d = { attacker: actor.uid };
    if (target.characterId === 'eren' && has(target.uid, /^\+5 ATK$/)) add('furyHit', target, d);
    if (target.characterId === 'armin' && has(actor.uid, /^-10 HP$/)) add('steamVent', target, d);
  }
  if (attack && target.characterId === 'eren' && !ko(target.uid) && home(target, 'transform') && has(target.uid, /^\+5 ATK$/)) add('surge', target, {});
  if (kind === 'defend' && actor) {
    const id = { todo: 'todoGuard', eren: 'erenGuard', armin: 'arminGuard' }[who];
    if (id) add(id, actor, {});
  }
  if (kind === 'move' && who === 'todo') {
    const thrown = units.filter(u => u.side !== actor.side && fx(u.uid).some(f => f.kind === 'move')).map(u => u.uid);
    add('clapMove', actor, { others: home(actor, 'swap') ? thrown : [] });
  }
  if (kind === 'play' && who === 'armin') {
    const marked = units.filter(u => u.side !== actor.side && u.arena === actor.arena && has(u.uid, /^-5 ATK$/)).map(u => u.uid);
    if (marked.length) add('plan', actor, { others: marked });
  }
  for (const u of units) {
    // Wound-triggered Attack Titan: the engine's own +40 HP / +10 ATK event.
    if (u.characterId === 'eren' && !u.titan && has(u.uid, /^\+40 HP$/) && has(u.uid, /^\+10 ATK$/)) add('titanForm', u, {});
    if (kind === 'end' && u.side !== frame.side && u.characterId === 'eren' && u.titan && has(u.uid, /^\+8 HP$/)) add('steamHeal', u, {});
  }
  return out;
}

const HIT = 230, TAU = Math.PI * 2;
const CLAP = '#ffd24a', BONE = '#f3ead8', MUSCLE = '#b3202c', DARK = '#1a0509', STEAM = 'rgba(240,244,248,.8)', BLUE = '#5db4ff', INKB = '#0f2038', PAPER = '#e8f1ff';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(120, Math.max(r.w, 56));
const draw = (k, dur, delay, fn) => k.addShape({ dur, delay, draw(c, p) { c.globalAlpha = clamp((1 - p) * 3); c.lineCap = c.lineJoin = 'round'; fn(c, p); } });
function path(c, pts, stroke, width, fill) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
  if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
const poly = (r, pts, s) => pts.map(([x, y]) => [r.x + x * s, r.y + y * s]);

// ---------- Todo: the clap ----------
// Two chevrons slam together; a flat shock bar flies out sideways. No rings.
function clap(k, x, y, s, delay) {
  draw(k, 300, delay, (c, p) => { const g = ease(p * 4), d = s * (.7 - .5 * g); for (const m of [-1, 1]) path(c, [[x + m * d, y - s * .35], [x + m * (d - s * .22), y], [x + m * d, y + s * .35]], CLAP, 6); if (p > .22) { path(c, [[x - s * 1.2 * p, y], [x + s * 1.2 * p, y]], '#fff', 3); for (let i = -2; i <= 2; i++) path(c, [[x + i * 7, y - s * .45], [x + i * 13, y - s * .8 - Math.abs(i) * 6]], CLAP, 3); } });
}
// A card-sized rectangle that cuts out and reappears, with scan-bars.
const cutout = (k, r, delay, rising) => draw(k, 320, delay, (c, p) => { const q = rising ? 1 - ease(p) : ease(p), n = 7, h = r.h / n; for (let i = 0; i < n; i++) { const off = (i % 2 ? 1 : -1) * r.w * .5 * q; c.globalAlpha *= 1 - q * .6; path(c, [[r.x - r.w / 2 + off, r.y - r.h / 2 + i * h + 1], [r.x + r.w / 2 + off, r.y - r.h / 2 + i * h + 1], [r.x + r.w / 2 + off, r.y - r.h / 2 + (i + 1) * h - 1], [r.x - r.w / 2 + off, r.y - r.h / 2 + (i + 1) * h - 1]], CLAP, 2, 'rgba(255,210,74,.2)'); } });
// Heavy bold bars pushing out of both sides: pure mass.
const mass = (k, r, delay, dur) => draw(k, dur, delay, (c, p) => { for (const d of [-1, 1]) for (let i = -2; i <= 2; i++) { const L = r.w * (.5 + .45 * ease(p * 3)) * (1 - Math.abs(i) * .12); path(c, [[r.x + d * r.w * .5, r.y + i * r.h * .17], [r.x + d * (r.w * .5 + L), r.y + i * r.h * .17 + i * 5]], CLAP, 7 - Math.abs(i)); } });

// ---------- Eren: jaws, raw fibres, steam ----------
const TEETH = 9;
function maw(k, t, s, delay, dur = 360) {
  draw(k, dur, delay, (c, p) => {
    const g = ease(p * 3), gap = s * .6 * (1 - g);
    for (const d of [-1, 1]) {
      const y = t.y + d * (s * .15 + gap);
      path(c, [[t.x - s * .75, y + d * s * .6], [t.x - s * .75, y]].concat(Array.from({ length: TEETH * 2 + 1 }, (_, i) => [t.x - s * .75 + i * s * 1.5 / (TEETH * 2), y - d * (i % 2 ? s * .2 : 0)])).concat([[t.x + s * .75, y + d * s * .6]]), DARK, 2, BONE);
    }
  });
}
const rake = (k, t, s, delay, ang) => draw(k, 240, delay, (c, p) => { const q = ease(p * 4); for (let i = -1; i <= 1; i++) { const o = i * s * .2; path(c, [[t.x - Math.cos(ang) * s + o, t.y - Math.sin(ang) * s - o * .4], [t.x - Math.cos(ang) * s + o + Math.cos(ang) * s * 2 * q, t.y - Math.sin(ang) * s - o * .4 + Math.sin(ang) * s * 2 * q]], MUSCLE, 5 - Math.abs(i)); } });
// Fibres: jagged red lines creeping across the card edge, pulsing.
const fibres = (k, r, delay, dur, n = 8) => draw(k, dur, delay, (c, p) => { for (let i = 0; i < n; i++) { const side = i % 4, f = (i * .37 + .1) % 1, x = r.x + (side % 2 ? (side === 1 ? .5 : -.5) * r.w : (f - .5) * r.w), y = r.y + (side % 2 ? (f - .5) * r.h : (side === 0 ? -.5 : .5) * r.h), len = r.h * .35 * ease(p * 3) * (1 + Math.sin(p * 20 + i) * .2); path(c, [[x, y], [x + (r.x - x) * .12 * len / r.h * 3 + Math.sin(i) * 6, y + (r.y - y) * .12 * len / r.h * 3], [x + (r.x - x) * .24 * len / r.h * 3 - Math.cos(i) * 6, y + (r.y - y) * .24 * len / r.h * 3]], MUSCLE, 2.5); } });
const vent = (k, x, y, s, delay, dir = -1, dur = 620) => draw(k, dur, delay, (c, p) => { for (let i = 0; i < 6; i++) { const q = clamp(p * 1.4 - i * .06), r = s * (.1 + q * .22); c.globalAlpha *= .75; path(c, Array.from({ length: 7 }, (_, n) => [x + Math.cos(n / 6 * TAU) * r + Math.sin(i * 3) * s * .1, y + dir * q * s * 1.1 * (1 + i * .15) + Math.sin(n / 6 * TAU) * r]), null, 0, STEAM); } });

// ---------- Armin: blueprint ----------
const dashed = (c, a, b, color, width, phase = 0) => { c.setLineDash?.([8, 6]); c.lineDashOffset = -phase; path(c, [[a.x, a.y], [b.x, b.y]], color, width); c.setLineDash?.([]); };
function arrow(k, a, b, delay, dur = 340, color = PAPER) {
  draw(k, dur, delay, (c, p) => { const q = ease(p * 2.2), x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q, ang = Math.atan2(b.y - a.y, b.x - a.x); dashed(c, a, { x, y }, color, 2.5, p * 40); path(c, [[x - Math.cos(ang - .45) * 12, y - Math.sin(ang - .45) * 12], [x, y], [x - Math.cos(ang + .45) * 12, y - Math.sin(ang + .45) * 12]], color, 3); });
}
const markX = (k, r, delay, color = PAPER) => draw(k, 420, delay, (c, p) => { const d = size(r) * (.42 - .12 * ease(p * 3)), g = ease(p * 5); path(c, [[r.x - d, r.y - d], [r.x - d + 2 * d * g, r.y - d + 2 * d * g]], color, 4); path(c, [[r.x + d, r.y - d], [r.x + d - 2 * d * g, r.y - d + 2 * d * g]], color, 4); });

export const THIRD = {
  // Boogie Woogie: a clap at the attacker, a clap on the target; a thrown target is pulled out sideways.
  boogie(k, a, t, e) {
    const s = size(a);
    clap(k, a.x, a.y - a.h * .1, s * .6, 0);
    draw(k, 150, 90, c => { path(c, [[a.x, a.y], [t.x, t.y]], '#fff', 8); path(c, [[a.x, a.y], [t.x, t.y]], CLAP, 3); });
    k.at(HIT, () => { clap(k, t.x, t.y, size(t) * .7, 0); mass(k, t, 60, 300); if (e.thrown) { cutout(k, t, 120, false); for (let i = -3; i <= 3; i++) draw(k, 300, 140, (c, p) => path(c, [[t.x, t.y + i * t.h * .13], [t.x + t.w * 1.6 * ease(p * 2), t.y + i * t.h * .13]], CLAP, 3)); } });
  },
  clapMove(k, a, t, e, more) {
    clap(k, a.x, a.y, size(a) * .6, 0); cutout(k, a, 60, true);
    more.others.forEach((r, i) => { clap(k, r.x, r.y, size(r) * .6, 200 + i * 60); cutout(k, r, 260 + i * 60, false); });
  },
  todoGuard(k, a) { mass(k, a, 0, 750); clap(k, a.x, a.y, size(a) * .55, 120); },

  // Attack Titan: raking claws and a bite; berserk bleeds, Titan form cracks the ground to the others.
  rampage(k, a, t, e, more) {
    const s = size(t);
    fibres(k, a, 0, 360, 6);
    rake(k, t, s, HIT - 50, -.7); rake(k, t, s, HIT + 10, .7); rake(k, t, s, HIT + 70, -.2);
    maw(k, t, s, HIT + 150);
    if (e.berserk) draw(k, 420, HIT + 100, c => { for (let i = -2; i <= 2; i++) path(c, [[a.x + i * a.w * .12, a.y + a.h * .3], [a.x + i * a.w * .16, a.y + a.h * .5 + 14 + Math.abs(i) * 4]], MUSCLE, 4); });
    if (e.titan || more.others.length) more.others.forEach((r, i) => draw(k, 380, HIT + 280 + i * 60, (c, p) => { const q = ease(p * 3); path(c, [[t.x, t.y + t.h * .45], [t.x + (r.x - t.x) * q * .5, r.y + r.h * .45 - 8], [t.x + (r.x - t.x) * q, r.y + r.h * .45]], MUSCLE, 5); maw(k, r, size(r) * .6, 0, 1); }));
  },
  // Rumbling Rage: the card shakes red fibres out and steam vents from its shoulders.
  furyHit(k, a) { fibres(k, a, HIT - 60, 700, 12); vent(k, a.x - a.w * .4, a.y - a.h * .4, size(a), HIT, -1); vent(k, a.x + a.w * .4, a.y - a.h * .4, size(a), HIT + 60, -1); },
  erenGuard(k, a) { fibres(k, a, 0, 700, 12); vent(k, a.x, a.y - a.h * .5, size(a), 80, -1, 700); },
  // The wound transformation: a bolt, a blast of steam from the edges, a spined outline growing behind the card.
  titanForm(k, a) {
    const s = size(a);
    draw(k, 260, 0, (c, p) => { if (Math.floor(p * 10) % 3 === 2) return; const pts = Array.from({ length: 8 }, (_, i) => [a.x + (i % 2 ? 14 : -14) * (i % 7 ? 1 : 0), a.y - s * 3 + i * (s * 3 + a.h * .5) / 7]); path(c, pts, '#fff', 9); path(c, pts, CLAP, 4); });
    for (const [x, y, dir] of [[-.5, -.5, -1], [.5, -.5, -1], [-.5, .4, 1], [.5, .4, 1]]) vent(k, a.x + x * a.w, a.y + y * a.h, s * 1.2, 220, dir, 760);
    draw(k, 900, 260, (c, p) => { const g = ease(p * 3); path(c, poly(a, [[-.6, .55], [-.7, -.2], [-.45, -.65], [-.2, -1.0], [0, -.8], [.2, -1.0], [.45, -.65], [.7, -.2], [.6, .55]], s * (1 + .5 * g)), MUSCLE, 3); for (let i = -2; i <= 2; i++) path(c, poly(a, [[i * .16, -.7 + Math.abs(i) * .12], [i * .16, -.55 + Math.abs(i) * .12]], s * (1 + .5 * g)), BONE, 3); });
    fibres(k, a, 260, 800, 12);
  },
  surge(k, a) { fibres(k, a, HIT, 500, 8); vent(k, a.x, a.y - a.h * .5, size(a) * .8, HIT + 40, -1, 500); },
  steamHeal(k, a) { vent(k, a.x - a.w * .25, a.y + a.h * .3, size(a), 0, -1); vent(k, a.x + a.w * .25, a.y + a.h * .3, size(a), 100, -1); },

  // Orders: arrows are drawn across the table from Armin to every ally, then to the mark.
  strategy(k, a, t, e, more) {
    const s = size(a);
    more.others.forEach((r, i) => arrow(k, a, r, i * 60, 320));
    arrow(k, a, t, 90, 360, '#fff');
    k.at(HIT, () => { markX(k, t, 0); draw(k, 380, 40, (c, p) => { for (const d of [-1, 1]) path(c, [[t.x + d * t.w * .6, t.y - t.h * .5], [t.x + d * t.w * .6, t.y - t.h * .5 + t.h * ease(p * 3)]], PAPER, 2); path(c, [[t.x - t.w * .6, t.y - t.h * .5], [t.x + t.w * .6, t.y - t.h * .5]], PAPER, 2); }); });
    more.others.forEach((r, i) => draw(k, 360, HIT + 120 + i * 50, (c, p) => path(c, poly({ x: r.x, y: r.y - r.h * .5 }, [[-.15, 0], [0, -.18 * ease(p * 3)], [.15, 0]], size(r)), PAPER, 3)));
  },
  // Plan: a route is traced to the strongest enemy and it is crossed out.
  plan(k, a, t, e, more) {
    more.others.forEach((r, i) => { arrow(k, a, r, i * 70, 380); markX(k, r, 340 + i * 70); });
  },
  // Colossal Steam: vents open on both sides; the blow is met by scalding white lines.
  steamVent(k, a, t, e, more) {
    const s = size(a);
    vent(k, a.x - a.w * .45, a.y + a.h * .3, s, HIT - 100, -1, 700); vent(k, a.x + a.w * .45, a.y + a.h * .3, s, HIT - 60, -1, 700);
    const b = more.attacker; if (!b) return;
    draw(k, 380, HIT + 40, (c, p) => { const q = ease(p * 2); for (let i = -2; i <= 2; i++) path(c, [[a.x + i * 8, a.y], [a.x + (b.x - a.x) * q + i * 14, a.y + (b.y - a.y) * q]], '#fff', 3); });
    vent(k, b.x, b.y + b.h * .4, size(b), HIT + 200, -1, 500);
  },
  arminGuard(k, a) {
    for (let i = -2; i <= 2; i++) draw(k, 750, i * 40 + 40, (c, p) => { c.globalAlpha *= .5; path(c, Array.from({ length: 12 }, (_, n) => [a.x + i * a.w * .22 + Math.sin(n * .8 + p * 8 + i) * 8, a.y + a.h * .5 - n / 11 * a.h * 1.1 * ease(p * 2.2)]), STEAM, 12); });
    markX(k, { x: a.x, y: a.y - a.h * .6, w: 30, h: 30 }, 250, PAPER);
  },
};
