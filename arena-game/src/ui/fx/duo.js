// Sung Jinwoo and Nobara Kugisaki. Presentation only. Each entry mirrors the engine rule that fired.
const HIT = 230, TAU = Math.PI * 2;
const DARK = '#0b0316', VIOLET = '#9b4dff', PALE = '#eadcff', IRON = '#c9d1da', CURSE = '#ff5a4d', STRAW = '#d9b566';

export function planDuo(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const lost = id => ko(id) || fx(id).some(f => /^-\d+ HP$/.test(f.text));
  const moved = id => fx(id).some(f => f.kind === 'move');
  const home = u => frame.state.arenas?.[u.arena]?.anime === u.anime;
  const add = (id, a, data) => out.push({ id, actor: a.uid, others: [], ...data });
  const attack = frame?.kind === 'attack' && actor && target;

  if (attack && actor.characterId === 'jinwoo') {
    const army = units.filter(u => u.side === actor.side && u.uid !== actor.uid && (u.anime === 'sl' || ['shadow', 'beru'].includes(u.characterId)));
    add('shadowArmy', actor, { target: target.uid, others: army.map(u => u.uid) });
  }
  if (attack && target.characterId === 'jinwoo' && target.defending && moved(target.uid)) {
    const ally = units.find(u => u.side === target.side && u.uid !== target.uid && moved(u.uid));
    if (ally) add('exchange', target, { to: ally.uid, attacker: actor.uid, half: lost(target.uid) });
  }
  // Summons are read from the engine's own "Name: Enters" log, so none is ever implied.
  const soldiers = (frame?.text?.match(/Shadow Soldier: Enters/g) ?? []).length;
  const beru = /Beru \(Shadow\): Enters/.test(frame?.text ?? '');
  for (const j of units.filter(u => u.characterId === 'jinwoo' && !ko(u.uid))) {
    const fallen = units.filter(u => u.side !== j.side && ko(u.uid)).map(u => u.uid);
    if (!fallen.length) continue;
    const healed = fx(j.uid).some(f => /^\+\d+ HP$/.test(f.text));
    if (soldiers || healed) add('arise', j, { others: fallen, count: Math.min(2, soldiers), healed });
    if (attack && actor.uid === j.uid && ko(target.uid) && j.home?.[1] === 'beru' && home(j)) {
      if (beru && !j.beru) add('beru', j, { target: target.uid });
      else if (!beru && !j.beruAction) add('command', j, {});
    }
  }
  if (attack && actor.characterId === 'nobara') {
    const nails = Math.min(3, (target.nails ?? 0) + 1);
    add('nail', actor, { target: target.uid, nails, shatter: target.element === 'Aqua' });
    const linked = units.filter(u => u.side !== actor.side && u.uid !== target.uid && u.nails > 0 && lost(u.uid)).map(u => u.uid);
    const hairpin = nails === 3 && !ko(target.uid) && target.element !== 'Aqua';
    if (linked.length || hairpin) add('resonance', actor, { target: target.uid, others: linked, hairpin });
  }
  if (attack && target.characterId === 'nobara') {
    const doll = target.defending && lost(actor.uid);
    if (doll) add('curse', target, { attacker: actor.uid });
    if (!ko(target.uid) && target.home?.[1] === 'hairpin' && home(target)) {
      const marked = units.filter(u => u.side === actor.side && (u.nails > 0 || (doll && u.uid === actor.uid)) && lost(u.uid));
      if (marked.length) add('backlash', target, { others: marked.map(u => u.uid) });
    }
  }
  return out;
}

// Jinwoo: everything comes out of the floor. Nobara: craft tools, stitched string and cracks.
const clamp = v => Math.max(0, Math.min(1, v));
const ease = p => 1 - (1 - clamp(p)) ** 3;
const size = r => Math.min(120, Math.max(r.w, 56));
const draw = (k, dur, delay, fn) => k.addShape({ dur, delay, draw(c, p) { c.globalAlpha = clamp((1 - p) * 3); c.lineCap = c.lineJoin = 'round'; fn(c, p); } });
function path(c, pts, stroke, width, fill) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill(); }
  if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

// ---------- shadow ----------
// A pair of slanted eyes that snap open.
const eyes = (k, x, y, w, delay, dur = 420) => draw(k, dur, delay, (c, p) => {
  const h = w * .22 * ease(p * 6);
  for (const d of [-1, 1]) path(c, [[x + d * w * .2, y], [x + d * w, y - h], [x + d * w * .7, y + h * .6]], VIOLET, 2, PALE);
});
// Flame-edged tongue of shadow standing on (x, y).
const spike = (k, x, y, w, h, delay, lean = 0, dur = 420) => draw(k, dur, delay, (c, p) => {
  const H = h * ease(p * 4), f = i => Math.sin(p * 30 + i * 2) * w * .18;
  path(c, [[x - w, y], [x - w * .45 + f(1), y - H * .35], [x - w * .6 + lean * .5, y - H * .55], [x + lean + f(2), y - H], [x + w * .2 + lean * .4, y - H * .6], [x + w * .65 + f(3), y - H * .4], [x + w, y]], VIOLET, 2, DARK);
});
// The floor shadow crawling from a to b, thick at the root.
const crawl = (k, a, b, w, delay, dur = 480) => draw(k, dur, delay, (c, p) => {
  const n = Math.max(2, Math.ceil(12 * ease(p * 2.6))), L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const t = i / 12, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, o = Math.sin(t * 8 + p * 9) * 7 * Math.sin(t * Math.PI), v = w * (1 - t * .75);
    L.push([x + o - v, y]); R.unshift([x + o + v, y + v * .4]);
  }
  path(c, L.concat(R), VIOLET, 1, DARK);
});
// The card itself turns liquid: columns drain downward (or climb back when rising).
const melt = (k, r, delay, rising) => draw(k, 330, delay, (c, p) => {
  const q = rising ? 1 - ease(p) : ease(p), w = r.w / 7;
  for (let i = 0; i < 7; i++) {
    const top = r.y - r.h / 2 + r.h * clamp(q * (1.2 + (i * 3 % 7) / 8));
    path(c, [[r.x - r.w / 2 + i * w, r.y + r.h / 2], [r.x - r.w / 2 + i * w, top + 6], [r.x - r.w / 2 + (i + .5) * w, top], [r.x - r.w / 2 + (i + 1) * w, top + 6], [r.x - r.w / 2 + (i + 1) * w, r.y + r.h / 2]], VIOLET, 1, DARK);
  }
});

// ---------- craft ----------
function nailShape(c, x, y, ang, len) {
  const u = Math.cos(ang), v = Math.sin(ang), at = (d, w) => [x - u * d - v * w, y - v * d + u * w];
  path(c, [at(0, 0), at(len * .25, 3), at(len, 2.5), at(len, 8), at(len + 4, 8), at(len + 4, -8), at(len, -8), at(len, -2.5), at(len * .25, -3)], IRON, 0, IRON);
}
function hammer(k, x, y, s, delay) {
  draw(k, 240, delay, (c, p) => {
    c.translate(x + s * .5, y + s * .1); c.rotate(1.5 - 1.9 * clamp(p * 2.6) ** 3);
    c.fillStyle = STRAW; c.fillRect(-3, -s * .65, 6, s * .65);
    c.fillStyle = IRON; c.fillRect(-s * .24, -s * .8, s * .48, s * .2);
  });
}
const doll = (k, x, y, s, delay, dur = 520) => draw(k, dur, delay, c => {
  for (let d = -2; d <= 2; d++) { path(c, [[x + d * 2, y - s * .2], [x + d * s * .09, y + s * .5]], STRAW, 1.6); path(c, [[x - s * .42, y - s * .08 + d * s * .04], [x + s * .42, y - s * .08 - d * s * .04]], STRAW, 1.6); }
  path(c, [[x, y - s * .55], [x + s * .15, y - s * .37], [x, y - s * .2], [x - s * .15, y - s * .37]], CURSE, 1.5, STRAW);
  path(c, [[x - s * .13, y], [x + s * .13, y]], CURSE, 3);
});
// Impact-frame cracks, drawn as ink with a red core.
function cracks(k, x, y, s, n, delay) {
  const lines = Array.from({ length: 3 + n * 2 }, (_, i) => {
    const a = i / (3 + n * 2) * TAU + k.rnd(-.3, .3);
    return [0, .35, .65, 1].map(t => { const j = t ? k.rnd(-.35, .35) : 0; return [x + Math.cos(a + j) * t * s * (.35 + n * .12), y + Math.sin(a + j) * t * s * (.35 + n * .12)]; });
  });
  draw(k, 460, delay, (c, p) => lines.forEach(l => { const m = l.slice(0, 1 + Math.ceil(3 * ease(p * 5))); path(c, m, DARK, 4); path(c, m, CURSE, 1.4); }));
}
// Red stitched string: snaps taut, then rings like a plucked wire.
const string = (k, a, b, delay, dur = 480) => draw(k, dur, delay, (c, p) => {
  const t1 = ease(p * 4), len = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  const pts = Array.from({ length: 25 }, (_, i) => { const t = i / 24 * t1, o = Math.sin(i / 24 * Math.PI * 3) * 16 * (1 - p) * Math.cos(p * 40); return [a.x + (b.x - a.x) * t + nx * o, a.y + (b.y - a.y) * t + ny * o]; });
  path(c, pts, CURSE, 1.8);
  for (let i = 3; i < 24; i += 3) path(c, [[pts[i][0] - nx * 4, pts[i][1] - ny * 4], [pts[i][0] + nx * 4, pts[i][1] + ny * 4]], STRAW, 1.2);
});
// Hairpin: three nails spin up, stop, and burst outward as long thorns.
function bloom(k, r, delay) {
  const s = size(r), angs = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6];
  draw(k, 260, delay, (c, p) => angs.forEach(a => { const q = a + (1 - ease(p)) * 7; nailShape(c, r.x + Math.cos(q) * 8, r.y + Math.sin(q) * 8, q + Math.PI, s * .35); }));
  draw(k, 340, delay + 270, (c, p) => {
    for (let i = 0; i < 9; i++) { const a = angs[i % 3] + (Math.floor(i / 3) - 1) * .4, d = s * (i < 3 ? 1.15 : .7) * ease(p * 3); path(c, [[r.x + Math.cos(a - .5) * 9, r.y + Math.sin(a - .5) * 9], [r.x + Math.cos(a) * d, r.y + Math.sin(a) * d], [r.x + Math.cos(a + .5) * 9, r.y + Math.sin(a + .5) * 9]], CURSE, 2, DARK); }
  });
}

export const DUO = {
  // His shadow runs to the enemy, one root per ally, and closes on it like a jaw of blades.
  shadowArmy(k, a, t, e, more) {
    const s = size(t), foot = r => ({ x: r.x, y: r.y + r.h * .45 }), end = foot(t);
    const roots = [a, ...more.others].slice(0, 5);
    roots.forEach((r, i) => { crawl(k, foot(r), end, s * .2, i * 25); if (i) eyes(k, r.x, r.y - r.h * .15, r.w * .28, i * 45, 300); });
    const n = 3 + roots.length;
    for (let i = 0; i < n; i++) {
      const d = i / (n - 1) * 2 - 1;
      spike(k, t.x + d * s * .65, end.y, s * .13, s * (.75 + Math.abs(d) * .65), HIT - 40 + i * 18, -d * s * (.5 + roots.length * .05));
    }
    eyes(k, t.x, t.y - s * .75, s * (.22 + roots.length * .04), HIT, 340);
  },
  // Both cards liquefy, race past each other along the floor and climb out swapped.
  exchange(k, a, t, e, more) {
    const b = more.to; if (!b) return;
    for (const [from, to] of [[a, b], [b, a]]) { melt(k, from, 0); crawl(k, from, to, from.w * .16, 100, 420); melt(k, to, 300, true); }
    if (more.attacker) {
      const m = more.attacker;
      draw(k, 260, HIT - 60, (c, p) => { const q = ease(p * 2) * (e.half ? .8 : 1.25); path(c, [[m.x, m.y], [m.x + (a.x - m.x) * q, m.y + (a.y - m.y) * q]], PALE, e.half ? 4 : 1.5); });
      if (e.half) for (const d of [-1, 0, 1]) spike(k, a.x + d * a.w * .25, a.y + a.h * .4, a.w * .15, a.h * .8, HIT - 40);
    }
  },
  // The corpse's shadow: eyes first, then a figure that rises in two jerks, and the word.
  arise(k, a, t, e, more) {
    k.at(700, () => more.others.forEach((r, i) => {
      const s = size(r), y = r.y + r.h * .45;
      if (i < e.count) {
        eyes(k, r.x, y - 6, s * .25, 0, 300);
        for (const d of [-2, -1, 1, 2]) spike(k, r.x + d * s * .24, y, s * .1, s * (1.3 - Math.abs(d) * .3), 180 + Math.abs(d) * 50, d * 5, 650);
        draw(k, 720, 220, (c, p) => {
          const h = s * (p < .25 ? .35 : p < .45 ? .75 : 1.25);
          path(c, [[-.4, 0], [-.45, -.55], [-.16, -.7], [-.13, -.92], [0, -1], [.13, -.92], [.16, -.7], [.45, -.55], [.4, 0]].map(([u, v]) => [r.x + u * s, y + v * h]), VIOLET, 2, DARK);
          if (p > .45) for (const d of [-1, 1]) path(c, [[r.x + d * s * .03, y - h * .84], [r.x + d * s * .1, y - h * .87]], PALE, 3);
        });
        draw(k, 620, 380, (c, p) => { c.font = `900 ${Math.round(s * .3)}px serif`; c.textAlign = 'center'; c.strokeStyle = VIOLET; c.lineWidth = 4; c.strokeText('ARISE', r.x, r.y - s * .8 - p * 14); c.fillStyle = PALE; c.fillText('ARISE', r.x, r.y - s * .8 - p * 14); });
      }
      if (e.healed) crawl(k, r, a, s * .1, 300);
    }));
  },
  // Beru: huge eyes, wings snapping open, mandibles clamping, three claw rakes.
  beru(k, a, t) {
    const s = size(t), y = t.y;
    k.at(620, () => {
      eyes(k, t.x, y - s * .25, s * .6, 0, 900);
      draw(k, 700, 260, (c, p) => { const o = ease(p * 4), buzz = Math.sin(p * 90) * .06; for (const d of [-1, 1]) for (const [len, ang] of [[1.7, -.6], [1.3, -.05]]) { const q = ang * o + buzz; path(c, [[t.x, y], [t.x + d * Math.cos(q - .18) * s * len * o * .7, y + Math.sin(q - .18) * s * len], [t.x + d * Math.cos(q) * s * len * o, y + Math.sin(q) * s * len], [t.x + d * s * .4 * o, y + s * .15]], VIOLET, 1.5, 'rgba(60,20,110,.55)'); } });
      draw(k, 480, 420, (c, p) => { const open = 1 - clamp((p - .25) * 6); for (const d of [-1, 1]) { const x = t.x + d * s * (.15 + .5 * open); path(c, [[x, y - s * .1], [x + d * s * .4, y + s * .25], [x + d * s * .15, y + s * .75], [t.x + d * s * .06 + d * s * .5 * open, y + s * .6], [x + d * s * .12, y + s * .45], [x, y + s * .32], [x + d * s * .1, y + s * .2]], PALE, 1.5, DARK); } });
      for (let i = -1; i <= 1; i++) draw(k, 260, 800 + i * 40, (c, p) => path(c, [[t.x - s + i * 18, y - s * .7], [t.x - s + i * 18 + s * 2 * ease(p * 3), y - s * .7 + s * 1.5 * ease(p * 3)]], PALE, 4));
      crawl(k, a, t, s * .12, 250, 600);
    });
  },
  // The extra Action: his eyes open and his shadow surges ahead of him.
  command(k, a) {
    k.at(700, () => { eyes(k, a.x, a.y - a.h * .2, a.w * .45, 0, 520); for (let i = -2; i <= 2; i++) spike(k, a.x + i * a.w * .2, a.y + a.h * .5, a.w * .08, a.h * (.7 - Math.abs(i) * .15), 80, a.w * .5); });
  },
  // Hammer drives a nail into the doll; the same instant it lands in the target.
  nail(k, a, t, e) {
    const s = size(a), z = size(t);
    doll(k, a.x, a.y, s * .8, 0, 420);
    draw(k, 420, 0, (c, p) => nailShape(c, a.x, a.y - 2 - 16 * (1 - clamp((p - .3) * 6)), Math.PI / 2, 22));
    hammer(k, a.x, a.y - s * .35, s, 40);
    draw(k, 90, HIT - 90, (c, p) => nailShape(c, a.x + (t.x - a.x) * p, a.y + (t.y - a.y) * p, Math.atan2(t.y - a.y, t.x - a.x), 30));
    if (e.shatter) draw(k, 300, HIT, (c, p) => { for (const d of [-1, 1]) nailShape(c, t.x + d * 40 * p, t.y + 50 * p * p, p * 9 * d, 15); });
    else {
      cracks(k, t.x, t.y, z, e.nails, HIT);
      draw(k, 420, HIT, c => { for (let i = 0; i < e.nails; i++) nailShape(c, t.x + (i - (e.nails - 1) / 2) * 16, t.y, Math.PI / 2 + (i - (e.nails - 1) / 2) * .35, 26); });
    }
  },
  // The one who struck her becomes the doll.
  curse(k, a, t, e, more) {
    const b = more.attacker; if (!b) return;
    const s = size(b);
    doll(k, a.x, a.y, size(a) * .75, HIT - 100);
    string(k, a, b, HIT);
    doll(k, b.x, b.y, s * 1.2, HIT + 90, 450);
    hammer(k, b.x, b.y - s * .45, s, HIT + 190);
    draw(k, 280, HIT + 260, c => nailShape(c, b.x, b.y, Math.PI / 2, 30));
    cracks(k, b.x, b.y, s, 1, HIT + 280);
  },
  // Each nailed enemy is a wire to pluck; a third nail blooms into thorns.
  resonance(k, a, t, e, more) {
    more.others.forEach((r, i) => { string(k, t, r, HIT + 90 + i * 60); cracks(k, r.x, r.y, size(r), 1, HIT + 240 + i * 60); });
    if (e.hairpin) bloom(k, t, HIT + 200);
  },
  // One thread sewn through every marked enemy, a held beat, then all of them bloom together.
  backlash(k, a, t, e, more) {
    const s = size(a);
    doll(k, a.x, a.y, s, HIT, 700);
    [a, ...more.others].slice(0, -1).forEach((from, i) => string(k, from, more.others[i], HIT + 60 + i * 70, 640 - i * 40));
    hammer(k, a.x, a.y - s * .45, s * 1.2, HIT + 300);
    more.others.forEach(r => { bloom(k, r, HIT + 280); cracks(k, r.x, r.y, size(r), 2, HIT + 560); });
  },
};

// Persistent markers: one small nail per planted Nail (rebuilt after every redraw).
export function syncNails(root, state) {
  for (const u of (state?.players ?? []).flatMap(p => p.board)) {
    const card = root?.querySelector(`.unit-cell[data-uid="${u.uid}"] .card`);
    card?.querySelector('.vfx-nails')?.remove();
    if (!card || !(u.nails > 0)) continue;
    const el = document.createElement('span');
    el.className = 'vfx-nails';
    el.title = `${u.nails} Nails`;
    el.textContent = '📌'.repeat(Math.min(3, u.nails));
    card.append(el);
  }
}
