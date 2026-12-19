// Ichigo, Orihime, Maki. Presentation only; each entry mirrors an engine rule.
export function planTrio(frame) {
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
  const aim = attack ? { target: target.uid } : { core: true };

  if (attack || (kind === 'core' && actor)) {
    const splash = attack ? units.filter(u => u.side !== actor.side && u.uid !== target.uid && lost(u.uid)).map(u => u.uid) : [];
    if (who === 'ichigo') add('getsuga', actor, { ...aim, others: splash, masked: !!actor.masked, overflow: !!attack && ko(target.uid) && splash.length > 0 });
    if (who === 'orihime') add('rikka', actor, { ...aim, others: mates(actor).filter(u => has(u.uid, /^\+\d+ HP$/)).map(u => u.uid) });
    if (who === 'maki') add('cloud', actor, { ...aim, others: splash, awakened: !!actor.awakened, big: !!attack && target.maxHp > actor.maxHp });
  }
  if (attack && who === 'maki' && ko(target.uid) && home(actor, 'massacre')) add('massacre', actor, { others: units.filter(u => u.side !== actor.side && u.arena === actor.arena && u.uid !== target.uid).map(u => u.uid) });
  if (attack && target.defending) {
    const d = { attacker: actor.uid };
    if (target.characterId === 'ichigo' && !ko(target.uid)) add('bladeBlock', target, d);
    if (target.characterId === 'orihime' && !lost(target.uid) && target.hp === target.maxHp) add('santen', target, d);
    if (target.characterId === 'maki') {
      const limit = target.awakened ? 35 : 28;
      if (actor.atk <= limit && !lost(target.uid)) add('blur', target, { ...d, cut: false });
      else if (target.awakened && lost(target.uid) && !ko(target.uid)) add('blur', target, { ...d, cut: true });
    }
  }
  if (attack && target.characterId === 'ichigo' && !ko(target.uid) && home(target, 'hollow') && has(target.uid, /^\+\d+ ATK$/)) add('mask', target, { strong: true });
  if (kind === 'defend' && actor) {
    if (who === 'ichigo') add('ichigoGuard', actor, {});
    if (who === 'maki') add('makiGuard', actor, {});
    if (who === 'orihime') add('mendGuard', actor, { others: mates(actor).map(u => u.uid) }); // Soten Kisshun heals allies here
  }
  for (const u of units) {
    if (u.characterId === 'maki' && !u.awakened && has(u.uid, /^\+16 ATK$/)) add('awaken', u, {});
    if (kind === 'end' && u.side !== frame.side) {
      if (u.characterId === 'ichigo' && u.perk === 'getsuga' && !u.masked && has(u.uid, /^\+15 ATK$/)) add('mask', u, { strong: false });
      if (u.characterId === 'orihime' && home(u, 'mend')) {
        const healed = [u, ...mates(u)].filter(x => has(x.uid, /^\+\d+ HP$/)).map(x => x.uid);
        if (healed.length) add('sanctuary', u, { others: healed });
      }
    }
  }
  return out;
}

const HIT = 230, TAU = Math.PI * 2;
const BLK = '#0a0a12', RAT = '#ff3b2f', WHT = '#ffffff', GOLD = '#ffc94d', PETAL = '#ffe9a8', ORG = '#ff9a3c', STEEL = '#c5ccd6', GREEN = '#43e08f', DKRED = '#8c0f1d';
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

// ---------- Ichigo: weight and pressure ----------
// Crescent wave: a fat black blade of energy with a red rim, travelling a -> b.
function crescent(k, a, b, s, delay, dur = 280, trail = true) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x), u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]];
  draw(k, dur, delay, (c, p) => {
    const q = ease(p * 1.1), x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q, w = s * .75, d = s * .42;
    const edge = m => Array.from({ length: 11 }, (_, i) => { const t = i / 10 * 2 - 1; return [x + n[0] * t * w + u[0] * (d * (1 - t * t) * m - d * .2), y + n[1] * t * w + u[1] * (d * (1 - t * t) * m - d * .2)]; });
    if (trail) path(c, [[a.x, a.y], [x, y]], 'rgba(255,59,47,.35)', s * .12);
    path(c, edge(1).concat(edge(.45).reverse()), RAT, 3, BLK);
  });
}
// Pillars of spiritual pressure: tall pale lines that rise and thin.
const pressure = (k, r, delay, dur = 520, color = WHT) => draw(k, dur, delay, (c, p) => { for (let i = -5; i <= 5; i++) { const x = r.x + i * r.w * .1, top = r.y + r.h * .55 - r.h * (.6 + (i * 7 % 5) * .15) * ease(p * 3); path(c, [[x, r.y + r.h * .55], [x, top]], color, 2.5 * (1 - p) + .5); } });
const MASK = [[-.34, -.5], [0, -.62], [.34, -.5], [.4, -.05], [.2, .32], [0, .4], [-.2, .32], [-.4, -.05]];
const mask = (k, r, delay, dur, strong) => draw(k, dur, delay, (c, p) => {
  const s = size(r) * (1.1 + .1 * ease(p * 2));
  path(c, poly(r, MASK, s), BLK, 2.5, WHT);
  path(c, poly(r, [[-.3, -.28], [-.12, -.2], [-.2, -.36]], s), null, 0, BLK); path(c, poly(r, [[.3, -.28], [.12, -.2], [.2, -.36]], s), null, 0, BLK);
  path(c, poly(r, [[-.16, .1], [.16, .1]], s), RAT, 3); path(c, poly(r, [[-.28, -.5], [-.1, -.1]], s), RAT, 3); path(c, poly(r, [[.28, -.5], [.1, -.1]], s), RAT, 3);
  if (p > .6) path(c, poly(r, [[-.05, -.58], [.06, -.3], [-.02, -.1], [.08, .2]], s), BLK, 2);
  if (strong) pressure(k, r, 0, 1, RAT);
});

// ---------- Orihime: triangles and petals ----------
const tri = (r, s, rot = 0) => [0, 1, 2].map(i => [r.x + Math.cos(rot - Math.PI / 2 + i * TAU / 3) * s, r.y + Math.sin(rot - Math.PI / 2 + i * TAU / 3) * s]);
// Santen Kesshun: three points light up, join into a triangular pane that the blow slides off.
function pane(k, r, delay, dur) {
  draw(k, dur, delay, (c, p) => {
    const T = tri(r, size(r) * .75), q = ease(p * 4);
    T.forEach(([x, y], i) => { path(c, [[x, y], [T[(i + 1) % 3][0], T[(i + 1) % 3][1]]].map(([a, b], j) => (j ? [x + (a - x) * q, y + (b - y) * q] : [a, b])), GOLD, 3); c.fillStyle = WHT; c.fillRect(x - 3, y - 3, 6, 6); });
    if (q === 1) path(c, T, null, 0, 'rgba(255,201,77,.22)');
    c.globalAlpha *= .8; path(c, tri(r, size(r) * .4, p * 2), PETAL, 1.5);
  });
}
// Six-petal flower: opens petal by petal.
const flower = (k, x, y, s, delay, dur = 520, color = PETAL) => draw(k, dur, delay, (c, p) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + p * .8, g = ease(p * 3 - i * .12); path(c, [[x, y], [x + Math.cos(a - .28) * s * g * .7, y + Math.sin(a - .28) * s * g * .7], [x + Math.cos(a) * s * g, y + Math.sin(a) * s * g], [x + Math.cos(a + .28) * s * g * .7, y + Math.sin(a + .28) * s * g * .7]], ORG, 1.2, color); } });
const fairy = (k, a, b, delay, lift, dur = 380) => draw(k, dur, delay, (c, p) => {
  for (let n = 5; n >= 0; n--) { const q = ease(p * 1.05 - n * .03), x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q - Math.sin(q * Math.PI) * lift; path(c, [[x, y - 5 + n], [x + 5 - n * .6, y], [x, y + 5 - n], [x - 5 + n * .6, y]], null, 0, n ? 'rgba(255,201,77,.5)' : WHT); }
});
const petals = (k, r, delay, dur = 800) => draw(k, dur, delay, (c, p) => { for (let i = 0; i < 9; i++) { const x = r.x + (i - 4) * r.w * .12 + Math.sin(p * 6 + i) * 8, y = r.y - r.h * .6 + (r.h * 1.1) * clamp(p * 1.2 - i * .04); path(c, [[x, y], [x + 4, y + 5], [x, y + 11], [x - 4, y + 5]], null, 0, i % 2 ? PETAL : ORG); } });

// ---------- Maki: reach, rotation, strips ----------
// A long pole rotating about a pivot; the speed leaves a pale fan.
const pole = (k, r, delay, dur, turns, len, color = STEEL) => draw(k, dur, delay, (c, p) => {
  const base = turns * TAU * ease(p * 1.3), s = len;
  for (let n = 4; n >= 0; n--) { const a = base - n * .22; c.globalAlpha *= n ? .3 : 1; path(c, [[r.x - Math.cos(a) * s, r.y - Math.sin(a) * s], [r.x + Math.cos(a) * s, r.y + Math.sin(a) * s]], n ? 'rgba(220,230,240,.5)' : color, n ? 6 : 4); }
  path(c, [[r.x + Math.cos(base) * s, r.y + Math.sin(base) * s], [r.x + Math.cos(base) * (s + 14), r.y + Math.sin(base) * (s + 14)]], WHT, 5);
});
// The card sliced into horizontal strips that shove sideways.
const strips = (k, r, delay, dur, color, dir = 1) => draw(k, dur, delay, (c, p) => { const n = 6, h = r.h / n, q = Math.sin(Math.PI * clamp(p * 1.6)); for (let i = 0; i < n; i++) { const x = r.x + dir * (i % 2 ? 1 : -1) * r.w * .35 * q; path(c, [[x - r.w * .5, r.y - r.h / 2 + i * h + 1], [x + r.w * .5, r.y - r.h / 2 + i * h + 1], [x + r.w * .5, r.y - r.h / 2 + (i + 1) * h - 1], [x - r.w * .5, r.y - r.h / 2 + (i + 1) * h - 1]], color, 1.5, 'rgba(235,240,245,.18)'); } });
const scars = (k, r, delay, dur, color) => draw(k, dur, delay, (c, p) => { for (let i = 0; i < 6; i++) { const y = r.y - r.h * .45 + i * r.h * .17, g = ease(p * 4 - i * .25); path(c, [[r.x - r.w * .5, y + 8], [r.x - r.w * .5 + r.w * g, y - 8 * g]], color, 3); } });
const rake = (k, r, delay) => draw(k, 380, delay, (c, p) => { for (let i = -1; i <= 1; i++) { const g = ease(p * 4 - (i + 1) * .2), x = r.x + i * r.w * .22; path(c, [[x - r.w * .3, r.y - r.h * .5], [x - r.w * .3 + r.w * .6 * g, r.y - r.h * .5 + r.h * g]], DKRED, 6 - Math.abs(i) * 2); } });

export const TRIO = {
  // One enormous crescent: it passes through the target and carries on to the rest.
  getsuga(k, a, t, e, more) {
    const s = size(t) * (e.masked ? 1.5 : 1.15);
    pressure(k, a, 0, 360, e.masked ? RAT : WHT);
    draw(k, 150, 60, c => path(c, [[a.x - a.w * .5, a.y + a.h * .1], [a.x + a.w * .5, a.y - a.h * .5]], WHT, 7));
    crescent(k, a, t, s, 130, HIT - 80);
    k.at(HIT, () => {
      draw(k, 200, 0, c => { path(c, [[t.x - s * .7, t.y + s * .5], [t.x + s * .7, t.y - s * .5]], WHT, 10); path(c, [[t.x - s * .7, t.y + s * .5], [t.x + s * .7, t.y - s * .5]], BLK, 4); });
      if (e.core) return;
      more.others.forEach((r, i) => crescent(k, t, r, size(r) * (e.overflow ? 1.1 : .8), 60 + i * 70, 240, false));
    });
  },
  // Zangetsu planted: the huge cleaver drops edge-down in front of him and rings.
  bladeBlock(k, a, t, e, more) {
    const s = size(a), above = !more.attacker || more.attacker.y < a.y;
    draw(k, 640, HIT - 140, (c, p) => {
      const g = ease(p * 6), y = a.y + (above ? -a.h * .5 : a.h * .5), h = a.h * 1.5 * g;
      path(c, [[a.x - s * .13, y - h], [a.x + s * .13, y - h], [a.x + s * .1, y + h * .15], [a.x, y + h * .3], [a.x - s * .1, y + h * .15]], BLK, 2, STEEL);
      path(c, [[a.x - s * .42, y - h * .25], [a.x + s * .42, y - h * .25]], BLK, 6); path(c, [[a.x, y - h * 1.1], [a.x + Math.sin(p * 30) * 8, y - h * 1.4], [a.x + 10, y - h * 1.7]], BLK, 5);
    });
    draw(k, 260, HIT + 20, c => { for (let i = -3; i <= 3; i++) path(c, [[a.x + i * 5, a.y - a.h * .1], [a.x + i * 17, a.y - a.h * .1 - 22 - (i % 2) * 10]], GOLD, 2); });
  },
  ichigoGuard(k, a) { pressure(k, a, 0, 650, STEEL); draw(k, 650, 40, (c, p) => path(c, poly(a, [[-.08, -.6], [.08, -.6], [.07, .45], [0, .55], [-.07, .45]], size(a) * 1.3), BLK, 2, STEEL)); },
  mask(k, a, t, e) { mask(k, a, 0, 780, e.strong); },

  // Rikka: two fairies dart in as lights and a six-petal flower strikes; one carries the heal back.
  rikka(k, a, t, e, more) {
    const s = size(t);
    [-1, 1].forEach((d, i) => fairy(k, { x: a.x, y: a.y - a.h * .3 }, t, i * 40, d * s * .6, HIT + 20));
    flower(k, t.x, t.y, s * .55, HIT, 420);
    more.others.forEach(r => { fairy(k, t, r, HIT + 140, s * .5, 420); flower(k, r.x, r.y, size(r) * .4, HIT + 450, 500, 'rgba(160,255,200,.9)'); });
  },
  // Santen Kesshun: the pane forms; the blow is turned away along its edge.
  santen(k, a, t, e, more) {
    pane(k, a, HIT - 140, 700);
    const b = more.attacker; if (!b) return;
    draw(k, 260, HIT - 40, (c, p) => { const q = ease(p * 2) * .8, m = [b.x + (a.x - b.x) * q, b.y + (a.y - b.y) * q], r = ease(p); path(c, [[b.x, b.y], m], WHT, 3); path(c, [m, [m[0] + 50 * r, m[1] - 40 * r]], GOLD, 3); });
  },
  mendGuard(k, a, t, e, more) {
    pane(k, a, 0, 750); petals(k, a, 100);
    more.others.forEach((r, i) => petals(k, r, 250 + i * 80, 700));
  },
  sanctuary(k, a, t, e, more) {
    flower(k, a.x, a.y + a.h * .45, a.w * 1.3, 0, 900);
    more.others.forEach((r, i) => { flower(k, r.x, r.y + r.h * .1, size(r) * .5, 220 + i * 80, 600); petals(k, r, 260 + i * 80, 700); });
  },

  // Playful Cloud: the pole spins up, then a single thrust. Awakened, it sweeps the next enemy too.
  cloud(k, a, t, e, more) {
    const s = size(t), len = size(a) * 1.15;
    pole(k, a, 0, 260, 1.5, len);
    k.at(HIT - 60, () => {
      draw(k, 200, 0, (c, p) => { const q = ease(p * 3), x0 = a.x + (t.x - a.x) * (q - .4), y0 = a.y + (t.y - a.y) * (q - .4), x1 = a.x + (t.x - a.x) * q * 1.12, y1 = a.y + (t.y - a.y) * q * 1.12; path(c, [[x0, y0], [x1, y1]], e.awakened ? GREEN : STEEL, 6); path(c, [[x1, y1], [x1 + (t.x - a.x) * .05, y1 + (t.y - a.y) * .05]], WHT, 9); });
      if (e.big) draw(k, 240, 120, (c, p) => path(c, poly({ x: t.x, y: t.y - t.h * .55 }, [[-.3, 0], [0, -.2 * ease(p * 4)], [.3, 0]], s), GOLD, 3));
      more.others.forEach((r, i) => pole(k, { x: t.x + (r.x - t.x) * .5, y: t.y + (r.y - t.y) * .5 }, 150 + i * 60, 260, .6, Math.hypot(r.x - t.x, r.y - t.y) * .6 + s * .4, GREEN));
    });
  },
  // Heavenly Speed: nothing is there; the card tears into strips and an afterimage sweeps past.
  blur(k, a, t, e, more) {
    strips(k, a, HIT - 90, 360, e.cut ? GREEN : STEEL, more.attacker && more.attacker.x < a.x ? 1 : -1);
    draw(k, 240, HIT - 40, c => { for (let i = -2; i <= 2; i++) path(c, [[a.x - a.w * .9, a.y + i * a.h * .16], [a.x + a.w * .9, a.y + i * a.h * .16 - 6]], 'rgba(235,245,255,.7)', 2); });
    if (e.cut && more.attacker) draw(k, 260, HIT + 100, (c, p) => { const b = more.attacker, q = ease(p * 3); path(c, [[a.x, a.y], [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q]], GREEN, 5); });
  },
  makiGuard(k, a) { pole(k, a, 0, 760, 5, size(a) * 1.05); },
  // Heavenly Restriction: scars race across the card and the room darkens around her.
  awaken(k, a) {
    scars(k, a, 0, 700, GREEN);
    draw(k, 520, 150, (c, p) => { for (const d of [-1, 1]) path(c, [[a.x + d * a.w * .5, a.y + a.h * .5], [a.x + d * a.w * (.62 + .3 * p), a.y + a.h * .5 - a.h * 1.1 * ease(p * 2)]], BLK, 6); });
    for (let i = 0; i < 5; i++) draw(k, 380, 220 + i * 30, c => path(c, [[a.x + (i - 2) * a.w * .2, a.y + a.h * .5], [a.x + (i - 2) * a.w * .26, a.y + a.h * .5 + 12]], GREEN, 3));
  },
  massacre(k, a, t, e, more) { [t, ...more.others].forEach((r, i) => rake(k, r, 640 + i * 90)); draw(k, 700, 700, c => { for (let i = -2; i <= 2; i++) path(c, [[a.x + i * 10, a.y + a.h * .4], [a.x + i * 10, a.y - a.h * .4]], GREEN, 2); }); },
};
