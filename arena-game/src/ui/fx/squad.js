// Yuji, Megumi, Mikasa, Reiner. Presentation only; each entry mirrors an engine rule.
export function planSquad(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const loss = id => num(id, /^-\d+ HP$/);
  const lost = id => ko(id) || loss(id) > 0;
  const home = (u, effect) => u.home?.[1] === effect && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const mates = u => units.filter(e => e.side === u.side && e.uid !== u.uid && e.arena === u.arena);
  const foes = u => units.filter(e => e.side !== u.side && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], ...data });
  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;

  if (attack || (kind === 'core' && actor)) {
    const aim = attack ? { target: target.uid } : { core: true };
    if (who === 'yuji') add((actor.flow ?? 0) >= 2 ? 'blackFlash' : 'fist', actor, { ...aim, double: actor.atkStyle === 'divergent' });
    if (who === 'megumi') add('dogs', actor, { ...aim, pack: mates(actor).length });
    if (who === 'mikasa') add('odmCut', actor, { ...aim, rage: actor.rage ?? 0, exposed: !!attack && target.hp * 10 < target.maxHp * 6 });
    if (who === 'reiner') add('charge', actor, { ...aim, breaks: !!target?.defending });
  }
  if (attack) {
    if (who === 'yuji' && ko(target.uid) && home(actor, 'flow')) add('flowChain', actor, { target: target.uid });
    if (who === 'megumi' && fx(target.uid).some(f => f.text === 'Stunned')) add('bind', actor, { target: target.uid });
    const d = { attacker: actor.uid };
    if (target.defending) {
      const c = target.characterId;
      if (c === 'yuji') {
        // Sukuna's save: the blow was strong enough to kill, yet exactly 20 HP remain.
        const left = target.hp - loss(target.uid) + num(target.uid, /^\+\d+ HP$/);
        add('vessel', target, { ...d, saved: !target.sukunaSaved && !target.sandUp && !ko(target.uid) && left === 20 && actor.atk - 10 >= target.hp });
      }
      if (c === 'megumi' && !lost(target.uid)) add('sink', target, d);
      if (c === 'mikasa' && lost(actor.uid)) add('parry', target, d);
      if (c === 'reiner' && !ko(target.uid) && loss(target.uid) <= 15) add('harden', target, d);
    }
    if (target.characterId === 'reiner' && !ko(target.uid) && home(target, 'armor')) add('titan', target, {});
  }
  if (kind === 'defend' && actor) {
    const id = { yuji: 'yujiGuard', megumi: 'nueGuard', mikasa: 'wireGuard', reiner: 'titanGuard' }[who];
    const ward = who === 'reiner' && actor.perk === 'armor' ? mates(actor).sort((a, b) => a.hp - b.hp)[0] : null;
    if (id) add(id, actor, { others: ward ? [ward.uid] : [] });
  }
  if (kind === 'play' && who === 'megumi' && home(actor, 'weaken')) {
    const weak = foes(actor).filter(e => fx(e.uid).some(f => f.kind === 'debuff')).map(e => e.uid);
    if (weak.length) add('garden', actor, { others: weak });
  }
  if (kind === 'end') for (const u of units) {
    if (u.side === frame.side) continue;
    if (u.delayed > 0) add('echo', u, {}); // Divergent Fist's second impact
    if (u.characterId === 'mikasa' && !ko(u.uid) && home(u, 'scarf')) {
      const x = [u, ...mates(u)].sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0];
      add('scarf', u, { target: x.uid });
    }
  }
  return out;
}

const HIT = 230, TAU = Math.PI * 2;
const BLACK = '#07040a', RED = '#ff2d45', CYAN = '#6fe8ff', INK = '#101a2b', INKEDGE = '#6f9bd8', WHITE = '#f4f8ff', STEEL = '#b7c4d3', SCARF = '#c1121f', PLATE = '#d9b27c', SEAM = '#8a3b1f';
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

// ---------- Yuji: knuckle dents, rush lines, black lightning ----------
function dents(k, t, s, delay, heavy) {
  for (let i = 0; i < 4; i++) draw(k, 260, delay + i * 16, (c, p) => {
    const x = t.x + (i - 1.5) * s * .2, y = t.y + Math.abs(i - 1.5) * s * .07, r = s * .09 * (1 + ease(p));
    path(c, Array.from({ length: 7 }, (_, n) => [x + Math.cos(n / 6 * TAU) * r, y + Math.sin(n / 6 * TAU) * r]), BLACK, 2, heavy ? RED : CYAN);
  });
  draw(k, 280, delay, (c, p) => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .2, d = s * (.45 + ease(p) * .5); path(c, [[t.x + Math.cos(a) * d, t.y + Math.sin(a) * d], [t.x + Math.cos(a) * d * 1.45, t.y + Math.sin(a) * d * 1.45]], WHITE, 4 * (1 - p)); } });
}
function bolt(k, a, b, delay, width = 7) {
  const j = Array.from({ length: 8 }, (_, i) => (i % 7 ? k.rnd(-18, 18) : 0));
  const pts = j.map((o, i) => [a.x + (b.x - a.x) * i / 7 + o, a.y + (b.y - a.y) * i / 7 - o]);
  draw(k, 300, delay, (c, p) => { if (Math.floor(p * 9) % 3 === 2) return; path(c, pts, RED, width + 5); path(c, pts, BLACK, width); });
}
// Jagged cursed energy licking up from the feet.
const aura = (k, r, color, delay, dur = 650) => draw(k, dur, delay, (c, p) => {
  for (const d of [-1, 1]) path(c, Array.from({ length: 9 }, (_, i) => [r.x + d * (r.w * .52 + (i % 2) * 9 * Math.sin(p * 20 + i)), r.y + r.h * .5 - i / 8 * r.h * 1.15 * ease(p * 2.5)]), color, 3);
});

// ---------- Megumi: flat shadow puppets ----------
const DOG = [[-.6, .25], [-.5, -.15], [-.1, -.2], [.15, -.3], [.22, -.62], [.34, -.36], [.45, -.6], [.5, -.28], [.72, -.14], [.48, -.05], [.66, .06], [.3, .08], [.42, .36], [.12, .14], [-.25, .14], [-.45, .42]];
const puppet = (k, a, t, s, flip, light, delay) => draw(k, 330, delay, (c, p) => {
  const q = ease(p * 1.5), x = a.x + (t.x - a.x) * q, y = a.y + (t.y - a.y) * q - Math.sin(q * Math.PI) * s * .7;
  path(c, DOG.map(([u, v]) => [x + u * s * flip, y + v * s]), light ? INK : INKEDGE, 2, light ? WHITE : BLACK);
  path(c, [[x + .34 * s * flip, y - .24 * s], [x + .46 * s * flip, y - .2 * s]], RED, 3);
});
const ripples = (k, x, y, w, delay, dur = 600) => draw(k, dur, delay, (c, p) => {
  path(c, Array.from({ length: 20 }, (_, i) => [x + Math.cos(i / 20 * TAU) * w * ease(p * 3), y + Math.sin(i / 20 * TAU) * w * .24 * ease(p * 3)]), INKEDGE, 1.5, BLACK);
  for (let n = 1; n < 4; n++) path(c, [[x - w * p * n * .4, y + n * 3], [x - w * p * n * .4 + w * .3, y + n * 3]], INKEDGE, 1.5);
});

// ---------- Mikasa: cables, gas, one decisive cut ----------
function cable(k, from, to, delay, dur = 300) {
  draw(k, dur, delay, (c, p) => { const q = ease(p * 3), x = from.x + (to.x - from.x) * q, y = from.y + (to.y - from.y) * q; path(c, [[from.x, from.y], [x, y]], STEEL, 1.5); path(c, [[x - 6, y - 2], [x, y + 6], [x + 6, y - 2]], WHITE, 2.5); });
}
const gas = (k, x, y, dx, delay) => draw(k, 360, delay, (c, p) => { for (let i = 1; i <= 5; i++) { const q = x + dx * i * p * .25, w = 3 + i * 2.5 * p; path(c, [[q - w, y + i * 3], [q, y + i * 3 - w], [q + w, y + i * 3], [q, y + i * 3 + w * .6]], null, 0, 'rgba(225,235,245,.55)'); } });
const scarfRibbon = (k, a, b, delay, dur) => draw(k, dur, delay, (c, p) => {
  const L = [], R = [];
  for (let i = 0; i <= 20; i++) { const u = i / 20 * ease(p * 1.8), x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u + Math.sin(u * 11 - p * 9) * 14; L.push([x, y - 7]); R.unshift([x, y + 7]); }
  path(c, L.concat(R), '#7a0b14', 1.5, SCARF);
});

// ---------- Reiner: plates, rubble, weight ----------
const plate = (k, r, gx, gy, delay, dur = 600) => draw(k, dur, delay, (c, p) => {
  const w = r.w / 3, h = r.h / 4, q = 1 - ease(p * 4), x = r.x + gx * w + gx * q * 55, y = r.y + gy * h + gy * q * 45;
  path(c, [[x - w * .46, y - h * .4], [x + w * .34, y - h * .46], [x + w * .46, y + h * .3], [x - w * .3, y + h * .46], [x - w * .46, y - h * .4]], SEAM, 2.5, PLATE);
});
const armorUp = (k, r, delay, dur) => [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].forEach(([x, y], i) => plate(k, r, x, y, delay + i * 25, dur));
function rubble(k, x, y, n) {
  for (let i = 0; i < n; i++) k.addParticle({ x, y, vx: k.rnd(-220, 220), vy: k.rnd(-330, -80), g: 900, drag: .5, life: k.rnd(300, 520), size: k.rnd(3, 7), rot: k.rnd(0, TAU), vr: 8, shape: 'shard', color: '#a88660' });
}

export const SQUAD = {
  // A rush to point-blank, four knuckles, then (Divergent) a ghost of the same hit.
  fist(k, a, t, e) {
    const s = size(t);
    draw(k, 210, 0, (c, p) => { for (let i = -2; i <= 2; i++) { const q = ease(p * 1.2), o = i * s * .14; path(c, [[a.x + (t.x - a.x) * q * .6 + o, a.y + (t.y - a.y) * q * .6], [a.x + (t.x - a.x) * q + o * .4, a.y + (t.y - a.y) * q]], i % 2 ? CYAN : WHITE, 3); } });
    dents(k, t, s, HIT);
    if (e.double) dents(k, { x: t.x + 9, y: t.y - 9 }, s * 1.15, HIT + 170);
  },
  // Black Flash: the frame goes dark, then black lightning edged in red.
  blackFlash(k, a, t) {
    const s = size(t);
    aura(k, a, BLACK, 0, 260);
    draw(k, 130, HIT - 50, c => { c.fillStyle = 'rgba(245,245,250,.85)'; c.fillRect(t.x - s * .8, t.y - s * .9, s * 1.6, s * 1.8); });
    bolt(k, a, t, HIT - 40, 4);
    for (let i = 0; i < 5; i++) { const q = i / 5 * TAU - 1; bolt(k, t, { x: t.x + Math.cos(q) * s * 1.3, y: t.y + Math.sin(q) * s * 1.3 }, HIT + i * 18); }
    dents(k, t, s * 1.25, HIT + 40, true);
  },
  flowChain(k, a, t) { [0, 1, 2].forEach(i => bolt(k, t, a, 520 + i * 90, 3)); aura(k, a, RED, 760); },
  echo(k, a) { dents(k, a, size(a), 0); dents(k, a, size(a) * 1.3, 120, true); },
  yujiGuard(k, a) { aura(k, a, CYAN, 0); aura(k, { ...a, w: a.w * .72 }, BLACK, 90); },
  // Sukuna's marks surface; on the fatal blow, four eyes open.
  vessel(k, a, t, e) {
    const s = size(a);
    draw(k, 520, HIT - 60, c => { for (const d of [-1, 1]) for (let i = 0; i < 3; i++) path(c, [[a.x + d * a.w * .5, a.y - s * .3 + i * s * .2], [a.x + d * a.w * .24, a.y - s * .22 + i * s * .2], [a.x + d * a.w * .14, a.y - s * .3 + i * s * .2]], BLACK, 5); });
    if (e.saved) { draw(k, 900, HIT + 120, (c, p) => { const h = s * .07 * ease(p * 5); for (const [x, y, w] of [[-.2, -.3, .14], [.2, -.3, .14], [-.17, -.12, .09], [.17, -.12, .09]]) path(c, poly({ x: a.x + x * s, y: a.y + y * s }, [[-w, 0], [0, -h / s], [w, -.03], [0, h / s]], s), BLACK, 2, RED); }); aura(k, a, RED, HIT + 120, 900); }
  },

  // Divine Dogs: white and black leap from either side and their jaws meet.
  dogs(k, a, t, e) {
    const s = size(t) * .85;
    ripples(k, a.x, a.y + a.h * .45, a.w * .6, 0);
    puppet(k, { x: a.x - s, y: a.y }, t, s, 1, true, 20);
    puppet(k, { x: a.x + s, y: a.y }, t, s, -1, false, 60);
    for (let n = 0; n < Math.min(2, e.pack); n++) puppet(k, a, t, s * .6, n ? -1 : 1, !n, 110 + n * 40);
    draw(k, 260, HIT + 60, (c, p) => { for (const d of [-1, 1]) { const y = t.y + d * s * .55 * (1 - ease(p * 3)); path(c, Array.from({ length: 7 }, (_, i) => [t.x + (i - 3) * s * .17, y + d * (i % 2 ? 0 : s * .24)]), WHITE, 3.5); } });
  },
  // Shadow Binding: a serpent winds up the card and lifts its head.
  bind(k, a, t) {
    ripples(k, t.x, t.y + t.h * .46, t.w * .7, HIT, 800);
    draw(k, 800, HIT + 60, (c, p) => {
      const pts = Array.from({ length: 40 }, (_, i) => { const u = i / 39 * ease(p * 2); return [t.x + Math.sin(u * TAU * 2.5) * t.w * .56, t.y + t.h * (.46 - u) + Math.cos(u * TAU * 2.5) * 7]; });
      path(c, pts, INKEDGE, 10); path(c, pts, BLACK, 7);
      const [x, y] = pts[39]; path(c, [[x - 10, y], [x, y - 9], [x + 12, y], [x, y + 5]], INKEDGE, 1.5, BLACK); path(c, [[x + 12, y], [x + 21, y - 3]], RED, 1.5);
    });
  },
  // Shadow Sink: he drops into the floor and the blow passes over an empty spot.
  sink(k, a, t, e, more) {
    ripples(k, a.x, a.y + a.h * .45, a.w * .85, HIT - 120, 700);
    draw(k, 520, HIT - 100, (c, p) => { const h = a.h * Math.sin(Math.PI * p); path(c, [[a.x - a.w * .5, a.y + a.h * .5], [a.x - a.w * .46, a.y + a.h * .5 - h], [a.x, a.y + a.h * .5 - h * .82], [a.x + a.w * .46, a.y + a.h * .5 - h], [a.x + a.w * .5, a.y + a.h * .5]], INKEDGE, 2, BLACK); });
    if (more.attacker) cable(k, more.attacker, { x: a.x, y: a.y + a.h * .4 }, HIT - 60, 240);
  },
  // Guard: Nue folds its wings across him.
  nueGuard(k, a) {
    const s = size(a);
    draw(k, 750, 0, (c, p) => { const o = ease(p * 3); for (const d of [-1, 1]) path(c, poly(a, [[0, -.15], [d * .45 * o, -.75], [d * .8 * o, -.55], [d * .62 * o, -.38], [d * .72 * o, -.12], [d * .48 * o, -.05], [d * .5 * o, .25], [d * .12, .12]], s), INKEDGE, 2, BLACK); path(c, poly(a, [[-.14, -.42], [0, -.58], [.14, -.42], [0, -.2]], s), INK, 1.5, WHITE); });
  },
  garden(k, a, t, e, more) {
    ripples(k, a.x, a.y + a.h * .45, a.w * 2.2, 0, 900);
    more.others.forEach((r, i) => { ripples(k, r.x, r.y + r.h * .45, r.w * .75, 200 + i * 80, 800); puppet(k, { x: r.x, y: r.y + r.h }, { x: r.x, y: r.y - r.h * .2 }, size(r) * .75, i % 2 ? -1 : 1, false, 320 + i * 80); });
  },

  // Anchors bite, gas vents, and a single cut splits the frame.
  odmCut(k, a, t, e) {
    const s = size(t), high = { x: t.x + (a.x < t.x ? s : -s), y: t.y - s * 1.3 };
    cable(k, a, high, 0); gas(k, a.x, a.y, a.x < t.x ? -s : s, 40);
    draw(k, 160, 80, (c, p) => path(c, [[a.x, a.y], [a.x + (high.x - a.x) * p, a.y + (high.y - a.y) * p]], WHITE, 6 * (1 - p)));
    const color = e.rage ? SCARF : STEEL;
    draw(k, 340, HIT, (c, p) => {
      const q = ease(p * 6), w = s * (.14 + e.rage * .04) * (1 - p);
      const from = [t.x + s * .9, t.y - s], to = [t.x + s * .9 - s * 1.8 * q, t.y - s + s * 2 * q];
      path(c, [from, [t.x + w, t.y + w], to, [t.x - w, t.y - w]], color, 2, WHITE);
      if (p > .25) path(c, [[t.x - s * .75, t.y + s * .72], [t.x + s * .75, t.y - s * .95]], color, 2);
    });
    if (e.exposed) draw(k, 300, HIT - 120, (c, p) => { const d = s * (.5 - .32 * ease(p * 2)); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) path(c, [[t.x + x * d, t.y - s * .35 + y * d * .3], [t.x + x * d, t.y - s * .35 + y * d], [t.x + x * d * .3, t.y - s * .35 + y * d]], RED, 2.5); });
  },
  parry(k, a, t, e, more) {
    const b = more.attacker; if (!b) return;
    const s = size(a), y = a.y + (b.y < a.y ? -1 : 1) * a.h * .4;
    draw(k, 260, HIT - 40, c => { path(c, [[a.x - s * .7, y + 9], [a.x + s * .7, y - 9]], WHITE, 6); for (let i = -3; i <= 3; i++) path(c, [[a.x + i * 6, y], [a.x + i * 19, y - 20 - (i % 2) * 8]], '#ffd97a', 2); });
    gas(k, a.x, y, -s, HIT); cable(k, a, b, HIT + 70);
    draw(k, 240, HIT + 150, (c, p) => { const q = ease(p * 4), z = size(b); path(c, [[b.x - z * .7, b.y + z * .3], [b.x - z * .7 + z * 1.4 * q, b.y + z * .3 - z * .6 * q]], WHITE, 7 * (1 - p)); });
  },
  wireGuard(k, a) {
    for (const d of [-1, 1]) cable(k, { x: a.x - d * a.w * .5, y: a.y + a.h * .5 }, { x: a.x + d * a.w * .7, y: a.y - a.h * .65 }, 0, 700);
    scarfRibbon(k, { x: a.x - a.w * .55, y: a.y - a.h * .2 }, { x: a.x + a.w * .9, y: a.y - a.h * .3 }, 80, 650);
  },
  // Eren's Scarf: the red cloth crosses to the ally and wraps them.
  scarf(k, a, t) {
    scarfRibbon(k, { x: a.x, y: a.y - a.h * .2 }, t, 0, 700);
    [0, 1].forEach(i => scarfRibbon(k, { x: t.x - t.w * .55, y: t.y - i * 14 }, { x: t.x + t.w * .55, y: t.y + 10 - i * 14 }, 350 + i * 90, 600));
  },

  // Shoulder-first: an armored slab ploughs across and the ground splits behind it.
  charge(k, a, t, e) {
    const s = size(a), len = Math.hypot(t.x - a.x, t.y - a.y) || 1, u = [(t.x - a.x) / len, (t.y - a.y) / len];
    const at = (d, w) => [a.x + u[0] * d - u[1] * w, a.y + u[1] * d + u[0] * w];
    draw(k, 420, 40, (c, p) => { const d = len * clamp(p * 2.2) ** 2; for (const w of [-1, 1]) path(c, Array.from({ length: 8 }, (_, i) => at(d * i / 7, w * s * .3 + (i % 2) * 8)), SEAM, 4); if (p < .5) path(c, [at(d - 20, -s * .55), at(d + 14, -s * .35), at(d + 24, 0), at(d + 14, s * .35), at(d - 20, s * .55), at(d - 4, 0)], SEAM, 3, PLATE); });
    k.at(HIT, () => { rubble(k, t.x, t.y, e.breaks ? 26 : 14); draw(k, 300, 0, (c, p) => { for (const [x, h] of [[-.5, .5], [-.2, .85], [.15, .65], [.45, .4]]) path(c, poly({ x: t.x, y: t.y + t.h * .45 }, [[x - .14, 0], [x, -h * ease(p * 5)], [x + .14, 0]], s), SEAM, 2, '#a88660'); }); });
  },
  // Armored Hide: plates lock on, take the blow, and one chips.
  harden(k, a) {
    armorUp(k, a, HIT - 130, 560);
    k.at(HIT + 20, () => { rubble(k, a.x, a.y, 8); draw(k, 260, 0, c => path(c, [[a.x - 16, a.y - 22], [a.x + 2, a.y - 6], [a.x - 8, a.y + 6], [a.x + 14, a.y + 24]], BLACK, 3)); });
  },
  // Guard: he plates up, and sends one plate to the weakest ally.
  titanGuard(k, a, t, e, more) {
    armorUp(k, a, 0, 750);
    more.others.forEach(r => { draw(k, 280, 250, (c, p) => { const x = a.x + (r.x - a.x) * p, y = a.y + (r.y - a.y) * p - Math.sin(p * Math.PI) * 50; path(c, poly({ x, y }, [[-.2, -.2], [.18, -.24], [.22, .16], [-.16, .22]], size(r)), SEAM, 2.5, PLATE); }); [-1, 0, 1].forEach(g => plate(k, r, g, 1, 520, 500)); });
  },
  // Titan Hardening at home: lightning from above, then a jawed visor over the card.
  titan(k, a) {
    const s = size(a);
    bolt(k, { x: a.x, y: a.y - s * 3 }, a, HIT + 200, 8);
    draw(k, 700, HIT + 320, (c, p) => { const g = ease(p * 4); path(c, poly(a, [[-.55, -.75], [0, -.95], [.55, -.75], [.5, -.3], [.18, -.38], [0, -.22], [-.18, -.38], [-.5, -.3]], s * g), SEAM, 3, PLATE); for (const d of [-1, 1]) path(c, poly(a, [[d * .1, -.55], [d * .36, -.62]], s * g), '#ffe27a', 5); for (let i = -3; i <= 3; i++) path(c, poly(a, [[i * .1, -.16], [i * .1, .04]], s * g), WHITE, 3); });
  },
};
