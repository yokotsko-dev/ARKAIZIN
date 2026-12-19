// Reze and Todoroki. Presentation only; each entry mirrors an engine rule.
export function planPair(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const home = (u, effect) => u.home?.[1] === effect && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const foes = u => units.filter(e => e.side !== u.side && e.arena === u.arena).map(e => e.uid);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], ...data });
  const who = actor?.characterId, kind = frame?.kind;

  if ((kind === 'attack' && target) || kind === 'core') {
    const aim = kind === 'core' ? { core: true } : { target: target.uid };
    const others = units.filter(u => u.side !== actor?.side && u.uid !== frame.target && lost(u.uid)).map(u => u.uid);
    if (who === 'reze') {
      add('bombSpark', actor, { ...aim, others: kind === 'attack' ? others : [] });
      if (kind === 'attack' && ko(target.uid)) add('chain', actor, { target: target.uid, others });
      if (kind === 'core' && home(actor, 'bombard')) add('barrage', actor, { core: true, others: foes(actor) });
    }
    if (who === 'todoroki') add('thermal', actor, { ...aim, shock: !!(target && (target.burn > 0 || target.noDefend)) });
  }
  if (kind === 'attack' && target?.defending && actor) {
    if (target.characterId === 'reze' && lost(actor.uid)) add('blastoff', target, { attacker: actor.uid });
    if (target.characterId === 'todoroki' && fx(actor.uid).some(f => f.kind === 'debuff' || f.text === 'Stunned')) add('iceBarrier', target, { attacker: actor.uid });
  }
  if (kind === 'defend' && who === 'reze') add('fuseGuard', actor, {});
  if (kind === 'defend' && who === 'todoroki') add('iceGuard', actor, {});
  if (kind === 'play' && who === 'todoroki' && home(actor, 'frostburn')) {
    const trapped = foes(actor).filter(id => fx(id).some(f => f.kind === 'debuff'));
    if (trapped.length) add('glacier', actor, { others: trapped });
  }
  // Half-Cold Half-Hot runs for the side whose turn is starting; fireTurn says which half.
  if (kind === 'end') for (const u of units) {
    if (u.side !== frame.side && u.perk === 'halfcold' && !ko(u.uid)) add(u.fireTurn ? 'hotTurn' : 'coldTurn', u, { others: u.fireTurn ? foes(u) : [] });
  }
  for (const u of units) if (['reze', 'todoroki'].includes(u.characterId) && lost(u.uid) && !ko(u.uid)) add(u.characterId === 'reze' ? 'rezeHurt' : 'todoHurt', u, {});
  return out;
}

const HIT = 230;
const INK = '#14080c', HOT = '#ff3d6e', AMBER = '#ffb02e', FLASH = '#fff6d8', ICE = '#a9e8ff', DEEP = '#2f86c9', FIRE = '#ff5a1f';
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(120, Math.max(r.w, 56));
const draw = (k, dur, delay, fn) => k.addShape({ dur, delay, draw(c, p) { c.globalAlpha = clamp((1 - p) * 3); c.lineCap = c.lineJoin = 'round'; fn(c, p); } });
function path(c, pts, stroke, width, fill) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
  if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

// ---------- Reze: pins, fuses, a held beat, jagged blasts ----------
function blast(k, x, y, s, delay) {
  const spikes = Array.from({ length: 22 }, (_, i) => [i / 22 * Math.PI * 2, i % 2 ? k.rnd(.25, .4) : k.rnd(.65, 1)]);
  const star = (c, m, color) => path(c, spikes.map(([a, r]) => [x + Math.cos(a) * r * s * m, y + Math.sin(a) * r * s * m]), INK, 2, color);
  draw(k, 300, delay, (c, p) => { const g = .4 + .6 * ease(p * 5); star(c, g, HOT); star(c, g * .7, AMBER); if (p < .35) star(c, g * .4, FLASH); });
  draw(k, 420, delay + 160, (c, p) => { for (const d of [-1, 0, 1]) path(c, [[x + d * s * .3, y], [x + d * s * .45 - 6, y - s * .4 * p], [x + d * s * .35 + 6, y - s * .85 * p]], 'rgba(70,55,65,.75)', 9 * (1 - p)); });
}
function fuse(k, pts, delay, dur = 200) {
  draw(k, dur + 90, delay, (c, p) => {
    const q = clamp(p * (dur + 90) / dur) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), f = q - i;
    const head = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
    path(c, pts.slice(0, i + 1).concat([head]), AMBER, 2);
    for (let n = 0; n < 6; n++) { const a = n + p * 25; path(c, [head, [head[0] + Math.cos(a) * (6 + n), head[1] + Math.sin(a) * (6 + n)]], n % 2 ? FLASH : HOT, 1.5); }
  });
}
const zig = (a, b) => Array.from({ length: 7 }, (_, i) => [a.x + (b.x - a.x) * i / 6, a.y + (b.y - a.y) * i / 6 + (i % 6 ? (i % 2 ? -11 : 11) : 0)]);
// The pin ring: flicked off and spinning.
const pin = (k, x, y, delay, fly, dur = 320) => draw(k, dur, delay, (c, p) => {
  c.translate(x + fly * p * 46, y - (fly ? Math.sin(p * Math.PI) * 34 : 0)); c.rotate(fly ? p * 9 : Math.sin(p * 14) * .35);
  path(c, Array.from({ length: 9 }, (_, i) => [Math.cos(i / 8 * 6.283) * 7, 8 + Math.sin(i / 8 * 6.283) * 7]), FLASH, 2.5);
  path(c, [[0, 1], [0, -8]], FLASH, 2.5);
});

// ---------- Todoroki: left side faceted and stepped, right side licking and continuous ----------
const crystal = (k, x, y, w, h, delay, lean = 0, dur = 480) => draw(k, dur, delay, (c, p) => {
  const H = h * Math.min(1, Math.ceil(clamp(p * 6) * 3) / 3); // grows in three hard steps
  path(c, [[x - w, y], [x - w * .7 + lean * .6, y - H * .75], [x + lean, y - H], [x + w * .8 + lean * .5, y - H * .65], [x + w, y]], FLASH, 1.5, 'rgba(120,205,245,.82)');
  path(c, [[x, y], [x + lean, y - H]], DEEP, 1.5);
});
const flame = (k, x, y, w, h, delay, dur = 420) => draw(k, dur, delay, (c, p) => {
  const H = h * Math.sin(Math.PI * clamp(p * .85 + .1)), sway = Math.sin(p * 16 + x) * w * .7;
  for (const [m, color] of [[1, FIRE], [.55, AMBER]]) {
    c.beginPath(); c.moveTo(x - w * m, y);
    c.bezierCurveTo(x - w * m * 1.4, y - H * m * .45, x + sway, y - H * m * .55, x + sway * .6, y - H * m);
    c.bezierCurveTo(x + w * m * .3, y - H * m * .55, x + w * m * 1.4, y - H * m * .35, x + w * m, y);
    c.fillStyle = color; c.fill();
  }
});
const steam = (k, x, y, s, delay) => draw(k, 520, delay, (c, p) => { for (const d of [-2, -1, 0, 1, 2]) path(c, [0, 1, 2, 3, 4].map(i => [x + d * s * .18 + Math.sin(i * 1.7 + d + p * 6) * 8, y - i * s * .3 * ease(p * 1.6)]), 'rgba(235,245,250,.8)', 7 * (1 - p) + 1); });
const foot = r => r.y + r.h * .46;

export const PAIR = {
  // Pin out, fuse runs, one blink of silence, then the blast and its branches.
  bombSpark(k, a, t, e, more) {
    const s = size(t);
    pin(k, a.x, a.y - a.h * .25, 0, -1);
    fuse(k, zig(a, t), 20, 150);
    draw(k, 60, 170, c => path(c, [[t.x - 5, t.y], [t.x, t.y - 5], [t.x + 5, t.y], [t.x, t.y + 5]], HOT, 0, FLASH));
    blast(k, t.x, t.y, s * .85, HIT);
    more.others.forEach((r, i) => { fuse(k, zig(t, r), HIT + 30, 110); blast(k, r.x, r.y, size(r) * .55, HIT + 150 + i * 50); });
  },
  // Bomb Devil Hybrid: the kill sets off a marching chain.
  chain(k, a, t, e, more) {
    const s = size(t);
    [t, ...more.others].forEach((r, i) => { blast(k, r.x - s * .25, r.y - s * .2, s * .65, 420 + i * 110); blast(k, r.x + s * .25, r.y + s * .2, s * .65, 480 + i * 110); });
  },
  // Finned bombs whistle down on every enemy in the lane.
  barrage(k, a, t, e, more) {
    more.others.forEach((r, i) => {
      const s = size(r);
      draw(k, 260, i * 80, (c, p) => {
        const x = r.x - (1 - p) * s * .7, y = r.y - (1 - p * p) * s * 2.2;
        c.translate(x, y); c.rotate(-.3);
        path(c, [[-7, -12], [7, -12], [8, 2], [0, 12], [-8, 2]], AMBER, 2, INK); path(c, [[-10, -20], [0, -12], [10, -20]], AMBER, 2.5);
      });
      blast(k, r.x, r.y, s * .65, 260 + i * 80);
    });
  },
  // Guard answered: she rockets back on exhaust, leaving a cone of fire in the attacker's face.
  blastoff(k, a, t, e, more) {
    const b = more.attacker; if (!b) return;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = [(b.x - a.x) / len, (b.y - a.y) / len], s = size(a);
    const at = (d, w) => [a.x + u[0] * d - u[1] * w, a.y + u[1] * d + u[0] * w];
    draw(k, 340, HIT - 40, (c, p) => { const d = len * ease(p * 2.4); path(c, [at(0, 6), at(d, s * .55), at(d * .8, s * .2), at(d * 1.08, 0), at(d * .8, -s * .2), at(d, -s * .55), at(0, -6)], INK, 2, HOT); path(c, [at(0, 3), at(d * .75, s * .2), at(d * .75, -s * .2), at(0, -3)], AMBER, 0, AMBER); });
    draw(k, 300, HIT - 40, (c, p) => { for (const w of [-1, 0, 1]) path(c, [at(-s * (.3 + p * 1.1), w * s * .3), at(-s * (.1 + p * .4), w * s * .3)], FLASH, 3); });
    blast(k, b.x, b.y, size(b) * .55, HIT + 90);
  },
  // A lit fuse runs round her card while the pin swings.
  fuseGuard(k, a) {
    const x = a.w * .54, y = a.h * .54;
    fuse(k, [[a.x, a.y - y], [a.x + x, a.y - y], [a.x + x, a.y + y], [a.x - x, a.y + y], [a.x - x, a.y - y], [a.x, a.y - y]], 0, 700);
    pin(k, a.x, a.y - a.h * .3, 0, 0, 800);
  },
  rezeHurt(k, a) {
    draw(k, 420, HIT, (c, p) => { for (const d of [-1, 1]) path(c, [[a.x + d * a.w * .1, a.y - d * 8], [a.x + d * a.w * .45, a.y - d * 24]], INK, 6 * (1 - p)); });
    fuse(k, [[a.x - a.w * .3, a.y + a.h * .4], [a.x, a.y + a.h * .32], [a.x + a.w * .3, a.y + a.h * .4]], HIT + 40, 180);
  },

  // Ice marches across the floor, fire follows the same road; a chilled foe cracks into steam.
  thermal(k, a, t, e) {
    const s = size(t);
    for (let i = 1; i <= 6; i++) { const q = i / 6, x = a.x + (t.x - a.x) * q, y = foot(a) + (foot(t) - foot(a)) * q; crystal(k, x, y, s * .08 + i, s * (.2 + i * .08), i * 30, (t.x - a.x) * .04); flame(k, x, y, s * .1, s * (.3 + i * .09), 150 + i * 30, 300); }
    [-1, 0].forEach(d => crystal(k, t.x + d * s * .35 - s * .1, foot(t), s * .16, s * 1.1, HIT - 30, -s * .15));
    [.12, .42].forEach(d => flame(k, t.x + d * s, foot(t), s * .22, s * 1.25, HIT + 60));
    if (e.shock) { steam(k, t.x, t.y + s * .3, s, HIT + 170); draw(k, 240, HIT + 160, c => path(c, [[t.x + 6, t.y - s * .8], [t.x - 9, t.y - s * .25], [t.x + 8, t.y], [t.x - 6, t.y + s * .6]], FLASH, 4)); }
  },
  // A wall takes the blow, then frost runs back and seals the attacker in a prism.
  iceBarrier(k, a, t, e, more) {
    const b = more.attacker; if (!b) return;
    const s = size(a), front = b.y < a.y ? a.y - a.h * .1 : foot(a);
    for (let i = -2; i <= 2; i++) crystal(k, a.x + i * s * .25, front, s * .17, s * (1.15 - Math.abs(i) * .18), HIT - 150 + Math.abs(i) * 25, i * 4, 620);
    for (let i = 1; i <= 4; i++) crystal(k, a.x + (b.x - a.x) * i / 5, front + (foot(b) - front) * i / 5, 7, s * .35, HIT + 40 + i * 35, 0, 360);
    draw(k, 520, HIT + 220, (c, p) => { const w = b.w * .6, h = b.h * .6 * ease(p * 5); path(c, [[b.x - w, foot(b)], [b.x - w * .85, foot(b) - h * 1.3], [b.x - w * .2, foot(b) - h * 1.85], [b.x + w * .5, foot(b) - h * 1.5], [b.x + w, foot(b)]], FLASH, 2, 'rgba(130,210,250,.45)'); path(c, [[b.x - w * .2, foot(b) - h * 1.85], [b.x, foot(b)]], ICE, 1.5); });
  },
  // Guard stance: frost on his right-hand side of the card, a low flame on the other.
  iceGuard(k, a) {
    [0, 1, 2].forEach(i => crystal(k, a.x - a.w * (.46 - i * .17), foot(a), a.w * .1, a.h * (.75 - i * .17), i * 70, -5, 750));
    [0, 1, 2].forEach(i => flame(k, a.x + a.w * (.46 - i * .17), foot(a), a.w * .09, a.h * (.55 - i * .12), i * 70, 700));
  },
  // Cold half of the turn: snow settles and a seam of ice closes over the wound.
  coldTurn(k, a) {
    for (let i = 0; i < 6; i++) draw(k, 620, i * 70, (c, p) => { const x = a.x + (i - 2.5) * a.w * .17, y = a.y - a.h * .65 + a.h * p; for (let n = 0; n < 3; n++) { const q = n * Math.PI / 3 + p * 2; path(c, [[x - Math.cos(q) * 6, y - Math.sin(q) * 6], [x + Math.cos(q) * 6, y + Math.sin(q) * 6]], ICE, 1.5); } });
    crystal(k, a.x, foot(a), a.w * .4, a.h * .3, 200, 0, 560);
  },
  // Hot half: a tide of flame rolls across every enemy in the arena.
  hotTurn(k, a, t, e, more) {
    flame(k, a.x + a.w * .25, foot(a), a.w * .25, a.h * .9, 0);
    [...more.others].sort((p, q) => p.x - q.x).forEach((r, i) => { for (const d of [-1, 0, 1]) flame(k, r.x + d * r.w * .28, foot(r), r.w * .18, r.h * (.85 - Math.abs(d) * .2), 160 + i * 110 + (d + 1) * 40); });
  },
  // Home arena: a tall wall closes around the trapped enemy, burning inside.
  glacier(k, a, t, e, more) {
    more.others.forEach(r => {
      for (let i = -2; i <= 2; i++) crystal(k, r.x + i * r.w * .34, foot(r), r.w * .2, r.h * (i % 2 ? 1.25 : .95), 280 + (i + 2) * 45, i * 3, 800);
      [-1, 1].forEach(d => flame(k, r.x + d * r.w * .18, foot(r), r.w * .14, r.h * .8, 560, 520));
    });
  },
  todoHurt(k, a) {
    for (let i = 0; i < 5; i++) draw(k, 340, HIT + i * 25, (c, p) => { const x = a.x - a.w * .25 - p * (14 + i * 6), y = a.y - a.h * .25 + i * 12 + p * p * 40; path(c, [[x, y - 6], [x + 5, y + 3], [x - 5, y + 4]], FLASH, 1, ICE); });
    flame(k, a.x + a.w * .38, foot(a), a.w * .14, a.h * .8, HIT, 380);
  },
};
