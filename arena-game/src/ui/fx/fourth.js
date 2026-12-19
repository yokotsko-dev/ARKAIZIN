// Batch 4: Sakura Haruno, Nezuko Kamado, Power, Sasha Braus (Denji upgraded to denjiHybrid.js).
// Presentation only; every entry mirrors an engine rule from abilities.js / styles.js / home.js.

export function planFourth(frame) {
  const units = (frame?.state?.players ?? []).flatMap((p, side) => p.board.map(u => ({ ...u, side })));
  const byUid = id => units.find(u => u.uid === id);
  const actor = byUid(frame?.actor), target = byUid(frame?.target), out = [];
  const fx = id => frame.fx?.[id] ?? [];
  const ko = id => fx(id).some(f => f.kind === 'ko');
  const has = (id, re) => fx(id).some(f => re.test(f.text));
  const num = (id, re) => { const f = fx(id).find(e => re.test(e.text)); return f ? Number(f.text.match(/\d+/)[0]) : 0; };
  const loss = id => num(id, /^-\d+ HP$/);
  const gain = id => num(id, /^\+\d+ HP$/);
  const lost = id => ko(id) || loss(id) > 0;
  const home = (u, effect) => u.home?.[1] === effect && frame.state.arenas?.[u.arena]?.anime === u.anime;
  const mates = u => units.filter(e => e.side === u.side && e.uid !== u.uid && e.arena === u.arena);
  const foes = u => units.filter(e => e.side !== u.side && e.arena === u.arena);
  const add = (id, u, data) => out.push({ id, actor: u.uid, others: [], ...data });
  const who = actor?.characterId, kind = frame?.kind;
  const attack = kind === 'attack' && actor && target;
  const aim = attack ? { target: target.uid } : { core: true };

  // ---------- Attacks & Core Strikes ----------
  if (attack || (kind === 'core' && actor)) {
    const splash = attack ? foes(actor).filter(u => u.uid !== target.uid && lost(u.uid)).map(u => u.uid) : [];
    if (who === 'sakura') add('chakraPunch', actor, { ...aim, smash: !!attack && !!target.defending });
    if (who === 'nezuko') add('explodingBlood', actor, { ...aim, heat: Math.floor((actor.maxHp - actor.hp) / 4) });
    if (who === 'power') add('bloodHammer', actor, { ...aim, lone: mates(actor).length === 0, recoil: has(actor.uid, /^-5 HP$/) });
    if (who === 'sasha') add('huntersShot', actor, { ...aim, snipe: !!attack && !!target.used });
  }

  // ---------- Kill Triggers ----------
  if (attack && ko(target.uid)) {
    if (who === 'nezuko' && home(actor, 'blast')) {
      const burned = foes(actor).filter(u => u.uid !== target.uid && lost(u.uid)).map(u => u.uid);
      if (burned.length) add('bloodDemonArt', actor, { target: target.uid, others: burned });
    }
    if (who === 'sasha') {
      const healed = units.filter(u => u.side === actor.side && gain(u.uid) > 0).sort((a, b) => gain(b.uid) - gain(a.uid))[0];
      add('huntReward', actor, { target: target.uid, ...(healed ? { to: healed.uid } : {}) });
    }
  }

  // ---------- Defend Stances ----------
  if (kind === 'defend' && actor) {
    if (who === 'sakura') add('sakuraGuard', actor, {});
    if (who === 'nezuko') add('nezukoGuard', actor, {});
    if (who === 'power') add('bloodGuard', actor, {});
    if (who === 'sasha') add('forageGuard', actor, {});
  }

  // ---------- Passive Defences & Hurt Reactions ----------
  if (attack && target.defending) {
    const d = { attacker: actor.uid };
    if (target.characterId === 'sakura') {
      const healed = mates(target).filter(u => gain(u.uid) > 0).map(u => u.uid);
      if (healed.length) add('triage', target, { ...d, others: healed });
    }
    if (target.characterId === 'nezuko' && !ko(target.uid)) {
      if (gain(target.uid) > 0 || (target.maxHp - target.hp >= 3 && loss(target.uid) < Math.ceil(actor.atk / 2))) {
        add('demonSlumber', target, d);
      }
    }
    if (target.characterId === 'power' && !ko(target.uid)) add('bloodCloneShield', target, d);
    if (target.characterId === 'sasha' && !ko(target.uid)) add('forageInstinct', target, d);
  }

  // ---------- Play & Move ----------
  if (kind === 'play' && actor) {
    if (who === 'sakura' && home(actor, 'mend')) {
      const healed = mates(actor).filter(u => gain(u.uid) > 0).map(u => u.uid);
      if (healed.length) add('hundredHealings', actor, { others: healed });
    }
    if (who === 'power' && home(actor, 'armor') && actor.hp >= 104) add('bloodArmorPlay', actor, {});
  }
  if (kind === 'move' && who === 'sasha' && home(actor, 'draw')) add('huntersPath', actor, {});

  // ---------- Turn-Start Passives ----------
  for (const u of units) {
    if (kind === 'end' && u.side !== frame.side && !ko(u.uid)) {
      if (u.perk === 'medic') {
        const healed = units.filter(x => {
          if (x.side !== u.side) return false;
          const passiveLeaf = frame.state.arenas?.[x.arena]?.anime === 'naruto' ? 5 : 0;
          return gain(x.uid) > passiveLeaf;
        });
        if (healed.length) {
          const top = healed.sort((a, b) => gain(b.uid) - gain(a.uid))[0];
          add('byakugouHeal', u, { to: top.uid });
        }
      }
      if (u.perk === 'regen' && gain(u.uid) > 0) add('demonRegen', u, {});
    }
  }
  return out;
}

const HIT = 230, TAU = Math.PI * 2;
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

// ---------- Sakura Haruno: Byakugou diamonds, tectonic cracks & emerald medical ribbons ----------
const JADE = '#52e6a5', MINT = '#d6fff0', BYAK = '#7b4dff', PETAL = '#ff9ec4', SLATE = '#2b2420', ROCK = '#a8967c';
function diamond(c, x, y, rx, ry, stroke, fill, width = 2) {
  path(c, [[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]], stroke, width, fill);
}
function sealRibbons(k, r, delay, dur = 560) {
  draw(k, dur, delay, (c, p) => {
    const g = ease(p * 3);
    diamond(c, r.x, r.y - r.h * 0.42, 7 * g, 11 * g, '#e8dbff', BYAK, 2);
    for (const d of [-1, 1]) {
      const x = r.x + d * r.w * 0.42;
      path(c, [[r.x + d * 8, r.y - r.h * 0.42], [x, r.y - r.h * 0.25], [x - d * 6, r.y + r.h * 0.1 * g], [x, r.y + r.h * 0.45 * g]], BYAK, 2.5);
    }
  });
}
function medRibbon(k, a, b, delay, dur = 460) {
  draw(k, dur, delay, (c, p) => {
    const head = ease(p * 1.8), mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 34;
    const pts = Array.from({ length: 17 }, (_, i) => {
      const t = (i / 16) * head, u = 1 - t;
      return [u * u * a.x + 2 * u * t * mx + t * t * b.x, u * u * a.y + 2 * u * t * my + t * t * b.y];
    });
    path(c, pts, JADE, 4.5);
    path(c, pts, MINT, 1.5);
    const [hx, hy] = pts[pts.length - 1];
    path(c, [[hx - 6, hy], [hx + 6, hy]], MINT, 2.5);
    path(c, [[hx, hy - 6], [hx, hy + 6]], MINT, 2.5);
  });
}
function blossomPetals(k, x, y, n = 8, delay = 0) {
  k.at(delay, () => {
    for (let i = 0; i < n; i++) {
      const a = k.rnd(0, TAU), sp = k.rnd(55, 165);
      k.addParticle({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 45, g: 80, drag: 1.8, life: k.rnd(420, 740), size: k.rnd(3.5, 6), rot: k.rnd(0, TAU), vr: k.rnd(-6, 6), shape: 'drop', color: i % 3 ? PETAL : JADE, shrink: true });
    }
  });
}

// ---------- Nezuko Kamado: rose-magenta jagged lotus flames, demon veins & bamboo box ----------
const MAGENTA = '#ff3b9a', ROSE = '#ffe4f2', BLOOD_DS = '#b80d48', BAMBOO = '#7ca850', BOX = '#241512';
function demonFlame(k, x, y, w, h, delay, dur = 440) {
  draw(k, dur, delay, (c, p) => {
    const g = Math.sin(Math.PI * clamp(p * 0.9 + 0.08));
    const sway = Math.sin(p * 22 + x * 0.1) * w * 0.35;
    const pts = (m) => [
      [x - w * m, y],
      [x - w * m * 1.15, y - h * m * 0.38 * g],
      [x - w * m * 0.5 + sway, y - h * m * 0.72 * g],
      [x + sway * 0.5, y - h * m * g],
      [x + w * m * 0.45 + sway, y - h * m * 0.65 * g],
      [x + w * m * 1.1, y - h * m * 0.35 * g],
      [x + w * m, y],
    ];
    path(c, pts(1), BLOOD_DS, 2, MAGENTA);
    path(c, pts(0.55), ROSE, 0, ROSE);
  });
}
function demonVeins(k, r, delay, dur = 500) {
  draw(k, dur, delay, (c, p) => {
    const g = ease(p * 3);
    for (const d of [-1, 1]) {
      path(c, [
        [r.x + d * r.w * 0.15, r.y - r.h * 0.35],
        [r.x + d * r.w * 0.36 * g, r.y - r.h * 0.12],
        [r.x + d * r.w * 0.25 * g, r.y + r.h * 0.16],
        [r.x + d * r.w * 0.44 * g, r.y + r.h * 0.38],
      ], MAGENTA, 2.5);
      path(c, [[r.x + d * r.w * 0.32 * g, r.y - r.h * 0.08], [r.x + d * r.w * 0.5 * g, r.y - r.h * 0.22]], ROSE, 1.4);
    }
  });
}

// ---------- Power: coagulated crimson blood weapons, horns & clone ----------
const BLOOD_DK = '#7d0818', BLOOD_RED = '#ff2442', HORN = '#f7e6d8';
function bloodHorns(k, r, delay, dur = 580) {
  draw(k, dur, delay, (c, p) => {
    const g = ease(p * 3.5);
    for (const d of [-1, 1]) {
      path(c, [
        [r.x + d * r.w * 0.14, r.y - r.h * 0.44],
        [r.x + d * r.w * (0.34 * g), r.y - r.h * (0.76 * g)],
        [r.x + d * r.w * 0.04, r.y - r.h * 0.46],
      ], BLOOD_DK, 1.8, HORN);
    }
  });
}

// ---------- Sasha Braus: wooden bow, fletched arrow & wind wake ----------
const SCOUT_GRN = '#4c9e64', WOOD = '#b87c42', FLETCH = '#f4f7f2', STEEL_AOT = '#dce6f2', RATION = '#ffd166';
function arrowShot(k, a, t, delay, dur = 180) {
  const ang = Math.atan2(t.y - a.y, t.x - a.x), ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  draw(k, dur + 220, delay, (c, p) => {
    const q = ease(clamp(p * ((dur + 220) / dur)));
    const tipX = a.x + (t.x - a.x) * q, tipY = a.y + (t.y - a.y) * q;
    const len = 34, tailX = tipX - ux * len, tailY = tipY - uy * len;
    path(c, [[a.x + (tipX - a.x) * 0.2, a.y + (tipY - a.y) * 0.2], [tailX, tailY]], 'rgba(244,247,242,0.55)', 2);
    path(c, [[tailX, tailY], [tipX, tipY]], WOOD, 3);
    path(c, [[tipX + ux * 7, tipY + uy * 7], [tipX - ux * 4 + nx * 4.5, tipY - uy * 4 + ny * 4.5], [tipX - ux * 4 - nx * 4.5, tipY - uy * 4 - ny * 4.5]], '#222', 1, STEEL_AOT);
    path(c, [[tailX - ux * 4, tailY - uy * 4], [tailX + ux * 5 + nx * 5, tailY + uy * 5 + ny * 5], [tailX + ux * 2, tailY + uy * 2]], SCOUT_GRN, 1, FLETCH);
    path(c, [[tailX - ux * 4, tailY - uy * 4], [tailX + ux * 5 - nx * 5, tailY + uy * 5 - ny * 5], [tailX + ux * 2, tailY + uy * 2]], SCOUT_GRN, 1, FLETCH);
  });
}

export const FOURTH = {
  // ========== 1) SAKURA HARUNO ==========
  chakraPunch(k, a, t, e) {
    const s = size(t), len = Math.hypot(t.x - a.x, t.y - a.y) || 1;
    const ux = (t.x - a.x) / len, uy = (t.y - a.y) / len, nx = -uy, ny = ux;
    // Focus chakra lines pulling inward to her striking hand
    draw(k, 190, 0, (c, p) => {
      const f = 1 - ease(p);
      diamond(c, a.x, a.y - a.h * 0.38, 6, 9, MINT, BYAK, 1.5);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * TAU + p * 2;
        path(c, [[a.x + Math.cos(ang) * s * 0.55 * f, a.y + Math.sin(ang) * s * 0.55 * f], [a.x + Math.cos(ang) * s * 0.14, a.y + Math.sin(ang) * s * 0.14]], i % 2 ? JADE : PETAL, 2.5);
      }
    });
    // Taut punch vector
    draw(k, 150, 90, (c, p) => {
      const q = ease(p * 1.4);
      for (const w of [-1, 0, 1]) {
        path(c, [[a.x + nx * w * 9, a.y + ny * w * 9], [a.x + (t.x - a.x) * q + nx * w * 4, a.y + (t.y - a.y) * q + ny * w * 4]], w ? JADE : MINT, w ? 2.5 : 5);
      }
    });
    // Ground-shattering tectonic cracks & rock heave on impact
    k.at(HIT, () => {
      const rays = Array.from({ length: 7 }, (_, i) => {
        const ang = (i / 7) * TAU + k.rnd(-0.22, 0.22);
        return [[t.x, t.y], [t.x + Math.cos(ang) * s * 0.45, t.y + Math.sin(ang) * s * 0.45], [t.x + Math.cos(ang + 0.18) * s * (e.smash ? 1.1 : 0.82), t.y + Math.sin(ang + 0.18) * s * (e.smash ? 1.1 : 0.82)]];
      });
      draw(k, 460, 0, (c, p) => {
        const g = ease(p * 4);
        rays.forEach(l => {
          const pts = [l[0], [l[0][0] + (l[1][0] - l[0][0]) * g, l[0][1] + (l[1][1] - l[0][1]) * g], [l[0][0] + (l[2][0] - l[0][0]) * g, l[0][1] + (l[2][1] - l[0][1]) * g]];
          path(c, pts, SLATE, 5);
          path(c, pts, e.smash ? PETAL : JADE, 2);
        });
        if (e.smash) diamond(c, t.x, t.y, s * 0.72 * g, s * 0.72 * g, MINT, null, 3);
      });
      for (let i = 0; i < (e.smash ? 18 : 11); i++) {
        k.addParticle({ x: t.x + k.rnd(-20, 20), y: t.y + 12, vx: k.rnd(-200, 200), vy: k.rnd(-310, -80), g: 820, drag: 0.7, life: k.rnd(340, 560), size: k.rnd(3.5, 7), rot: k.rnd(0, TAU), vr: 7, shape: 'shard', color: i % 3 ? ROCK : JADE, shrink: true });
      }
      blossomPetals(k, t.x, t.y, e.smash ? 10 : 5, 20);
    });
  },
  sakuraGuard(k, a) {
    const s = size(a);
    sealRibbons(k, a, 0, 720);
    draw(k, 700, 40, (c, p) => {
      for (const d of [-1, 1]) {
        const px = a.x + d * a.w * 0.34, py = a.y + Math.sin(p * 8 + d) * 4;
        path(c, [[px - 10, py], [px, py - 14], [px + 10, py], [px, py + 14]], JADE, 2.2, 'rgba(82,230,165,0.22)');
      }
    });
  },
  triage(k, a, t, e, more) {
    sealRibbons(k, a, HIT - 90, 520);
    more.others.forEach((r, i) => medRibbon(k, a, r, HIT + i * 65, 480));
    blossomPetals(k, a.x, a.y, 6, HIT);
  },
  byakugouHeal(k, a, t, e, more) {
    const to = more.to ?? a;
    sealRibbons(k, a, 0, 560);
    medRibbon(k, a, to, 120, 520);
    blossomPetals(k, to.x, to.y, 7, 260);
  },
  hundredHealings(k, a, t, e, more) {
    const s = size(a);
    sealRibbons(k, a, 40, 820);
    draw(k, 760, 120, (c, p) => {
      const g = ease(p * 2.5);
      diamond(c, a.x, a.y, s * 1.45 * g, s * 0.65 * g, JADE, 'rgba(82,230,165,0.14)', 2.5);
    });
    more.others.forEach((r, i) => { medRibbon(k, a, r, 180 + i * 70, 520); blossomPetals(k, r.x, r.y, 6, 300 + i * 70); });
  },

  // ========== 2) NEZUKO KAMADO ==========
  explodingBlood(k, a, t, e) {
    const s = size(t), count = 2 + Math.min(3, Math.floor((e.heat ?? 0) / 2));
    for (let i = 0; i < count; i++) {
      const bend = (i % 2 ? 1 : -1) * s * (0.55 + i * 0.25);
      draw(k, 230, i * 28, (c, p) => {
        const q = ease(p * 1.2), mx = (a.x + t.x) / 2 + bend, my = (a.y + t.y) / 2 - Math.abs(bend) * 0.45;
        const pts = Array.from({ length: 13 }, (_, n) => {
          const u = (n / 12) * q, v = 1 - u;
          return [v * v * a.x + 2 * v * u * mx + u * u * t.x, v * v * a.y + 2 * v * u * my + u * u * t.y];
        });
        path(c, pts, BLOOD_DS, 4.5);
        path(c, pts, MAGENTA, 2);
      });
    }
    k.at(HIT, () => {
      for (const d of [-1, 1]) demonFlame(k, t.x + d * s * 0.22, t.y + t.h * 0.36, s * 0.32, s * (0.95 + Math.min(0.4, (e.heat ?? 0) * 0.05)), 0, 460);
      demonFlame(k, t.x, t.y + t.h * 0.4, s * 0.42, s * 1.25, 40, 500);
      // Twin demonic claw slashes
      for (let i = -1; i <= 1; i += 2) {
        draw(k, 240, i > 0 ? 50 : 0, (c, p) => {
          const q = ease(p * 3);
          for (const o of [-8, 8]) {
            path(c, [[t.x - s * 0.55 * i, t.y - s * 0.45 + o], [t.x - s * 0.55 * i + s * 1.1 * i * q, t.y - s * 0.45 + s * 0.9 * q + o]], ROSE, 3.5 * (1 - p * 0.5));
          }
        });
      }
      for (let i = 0; i < 12; i++) {
        k.addParticle({ x: t.x + k.rnd(-16, 16), y: t.y, vx: k.rnd(-140, 140), vy: k.rnd(-240, -60), g: -90, drag: 1.5, life: k.rnd(360, 620), size: k.rnd(2.5, 5), rot: 0, vr: 0, shape: 'ember', color: i % 3 ? MAGENTA : ROSE, shrink: true });
      }
    });
  },
  nezukoGuard(k, a) {
    const w = a.w * 0.56, h = a.h * 0.54;
    draw(k, 740, 0, (c, p) => {
      const g = ease(p * 4);
      // Wooden box slats & bamboo seal
      path(c, [[a.x - w, a.y - h], [a.x + w, a.y - h], [a.x + w, a.y + h], [a.x - w, a.y + h]], '#593729', 3, 'rgba(36,21,18,0.55)');
      for (const y of [-h * 0.45, h * 0.45]) path(c, [[a.x - w, a.y + y], [a.x + w, a.y + y]], '#120a08', 2.5);
      path(c, [[a.x - w * 0.45 * g, a.y - h * 0.1], [a.x + w * 0.45 * g, a.y - h * 0.1]], BAMBOO, 7);
      // Glowing demon eyes peeking above the bamboo
      for (const d of [-1, 1]) path(c, [[a.x + d * 8, a.y - h * 0.34], [a.x + d * 20, a.y - h * 0.42], [a.x + d * 15, a.y - h * 0.28]], ROSE, 1.5, MAGENTA);
    });
  },
  demonSlumber(k, a) {
    demonVeins(k, a, HIT - 120, 560);
    draw(k, 480, HIT - 80, (c, p) => {
      for (let i = -2; i <= 2; i++) {
        const y = a.y + i * a.h * 0.16;
        path(c, [[a.x - a.w * 0.52, y], [a.x, y - 10 * Math.sin(p * 10 + i)], [a.x + a.w * 0.52, y]], 'rgba(255,153,204,0.65)', 3);
      }
    });
  },
  demonRegen(k, a) {
    demonVeins(k, a, 0, 580);
    demonFlame(k, a.x, a.y + a.h * 0.45, a.w * 0.38, a.h * 0.65, 80, 480);
  },
  bloodDemonArt(k, a, t, e, more) {
    more.others.forEach((r, i) => {
      const mx = (t.x + r.x) / 2, my = Math.min(t.y, r.y) - 36;
      draw(k, 320, 380 + i * 70, (c, p) => {
        const q = ease(p * 1.8), pts = Array.from({ length: 12 }, (_, n) => { const u = (n / 11) * q, v = 1 - u; return [v * v * t.x + 2 * v * u * mx + u * u * r.x, v * v * t.y + 2 * v * u * my + u * u * r.y]; });
        path(c, pts, BLOOD_DS, 5);
        path(c, pts, MAGENTA, 2);
      });
      demonFlame(k, r.x, r.y + r.h * 0.4, r.w * 0.48, r.h * 1.15, 520 + i * 70, 520);
    });
  },

  // ========== 3) POWER ==========
  bloodHammer(k, a, t, e) {
    const s = size(t), big = e.lone ? 1.28 : 0.92;
    bloodHorns(k, a, 0, 420);
    // Overhead giant coagulated Blood Mallet swinging down onto target
    draw(k, 380, 40, (c, p) => {
      const swing = -1.6 + 1.8 * ease(clamp(p * 1.9));
      c.translate(t.x, t.y - s * 0.15);
      c.rotate(swing);
      // Handle
      path(c, [[0, s * 0.35], [0, -s * 0.72 * big]], BLOOD_DK, 6);
      // Spiked blood mallet head
      path(c, [
        [-s * 0.45 * big, -s * 0.92 * big],
        [s * 0.45 * big, -s * 0.92 * big],
        [s * 0.56 * big, -s * 0.68 * big],
        [s * 0.35 * big, -s * 0.5 * big],
        [-s * 0.35 * big, -s * 0.5 * big],
        [-s * 0.56 * big, -s * 0.68 * big],
      ], BLOOD_DK, 2.5, BLOOD_RED);
    });
    k.at(HIT, () => {
      for (let i = 0; i < (e.lone ? 18 : 11); i++) {
        const ang = k.rnd(0, TAU), sp = k.rnd(120, 320);
        k.addParticle({ x: t.x, y: t.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 70, g: 760, drag: 0.9, life: k.rnd(320, 560), size: k.rnd(3.5, 7), rot: ang, vr: 6, shape: 'shard', color: i % 3 ? BLOOD_RED : BLOOD_DK, shrink: true });
      }
      draw(k, 260, 0, (c, p) => {
        for (let i = -2; i <= 2; i++) path(c, [[t.x + i * 9, t.y], [t.x + i * 24 * ease(p * 2), t.y - 32 + Math.abs(i) * 14]], BLOOD_RED, 3);
      });
    });
  },
  bloodGuard(k, a) {
    bloodHorns(k, a, 0, 740);
    draw(k, 720, 30, (c, p) => {
      const g = ease(p * 3.5);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * TAU;
        const bx = a.x + Math.cos(ang) * a.w * 0.45, by = a.y + Math.sin(ang) * a.h * 0.45;
        path(c, [[bx, by], [bx + Math.cos(ang) * 26 * g, by + Math.sin(ang) * 26 * g]], BLOOD_DK, 5);
        path(c, [[bx, by], [bx + Math.cos(ang) * 24 * g, by + Math.sin(ang) * 24 * g]], BLOOD_RED, 2);
      }
    });
  },
  bloodCloneShield(k, a, t, e, more) {
    const b = more.attacker, dirY = !b || b.y < a.y ? -1 : 1;
    const cx = a.x, cy = a.y + dirY * a.h * 0.36;
    bloodHorns(k, { x: cx, y: cy, w: a.w * 0.85, h: a.h * 0.85 }, HIT - 120, 280);
    draw(k, 320, HIT - 120, (c, p) => {
      const w = a.w * 0.44, h = a.h * 0.42;
      path(c, [[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy + h], [cx - w, cy + h]], BLOOD_DK, 2.5, 'rgba(255,36,66,0.55)');
    });
    k.at(HIT, () => {
      for (let i = 0; i < 12; i++) {
        const ang = k.rnd(0, TAU), sp = k.rnd(90, 260);
        k.addParticle({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40, g: 680, drag: 1, life: k.rnd(300, 520), size: k.rnd(4, 7.5), rot: ang, vr: 7, shape: 'shard', color: i % 2 ? BLOOD_RED : BLOOD_DK, shrink: true });
      }
    });
  },
  bloodArmorPlay(k, a) {
    bloodHorns(k, a, 60, 740);
    draw(k, 680, 40, (c, p) => {
      const g = ease(p * 3);
      for (const [gx, gy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const px = a.x + gx * a.w * 0.3, py = a.y + gy * a.h * 0.28;
        path(c, [[px - 14 * g, py - 10 * g], [px + 14 * g, py - 10 * g], [px + 10 * g, py + 14 * g], [px - 10 * g, py + 14 * g]], BLOOD_DK, 2, 'rgba(255,36,66,0.65)');
      }
    });
  },

  // ========== 5) SASHA BRAUS ==========
  huntersShot(k, a, t, e) {
    const s = size(t), ang = Math.atan2(t.y - a.y, t.x - a.x);
    // Wooden bow drawing back on Sasha's card + optional snipe reticle on target
    draw(k, 230, 0, (c, p) => {
      const pull = clamp(p * 1.4), pullBack = 14 * (p < 0.72 ? pull : 1 - (p - 0.72) * 3.5);
      c.translate(a.x, a.y);
      c.rotate(ang);
      c.strokeStyle = WOOD; c.lineWidth = 3.5;
      c.beginPath(); c.arc(0, 0, a.w * 0.42, -Math.PI * 0.42, Math.PI * 0.42); c.stroke();
      const bx = Math.cos(Math.PI * 0.42) * a.w * 0.42, by = Math.sin(Math.PI * 0.42) * a.w * 0.42;
      path(c, [[bx, -by], [bx - pullBack, 0], [bx, by]], FLETCH, 1.5);
    });
    if (e.snipe) {
      draw(k, 260, 20, (c, p) => {
        const r = s * (0.62 - 0.24 * ease(p * 3));
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          path(c, [[t.x + x * r, t.y + y * r * 0.4], [t.x + x * r, t.y + y * r], [t.x + x * r * 0.4, t.y + y * r]], RATION, 2.5);
        }
      });
    }
    arrowShot(k, a, t, 140, HIT - 110);
    k.at(HIT, () => {
      draw(k, 260, 0, (c, p) => {
        const q = ease(p * 3);
        for (const d of [-1, 1]) path(c, [[t.x, t.y], [t.x + Math.cos(ang + d * 0.55) * s * 0.55 * q, t.y + Math.sin(ang + d * 0.55) * s * 0.55 * q]], FLETCH, 2.5);
      });
      for (let i = 0; i < 8; i++) {
        const a2 = ang + k.rnd(-0.8, 0.8), sp = k.rnd(120, 280);
        k.addParticle({ x: t.x, y: t.y, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp, g: 180, drag: 2, life: k.rnd(220, 420), size: k.rnd(3, 6), rot: a2, vr: 0, shape: 'spark', color: i % 2 ? STEEL_AOT : SCOUT_GRN, shrink: true });
      }
    });
  },
  forageGuard(k, a) {
    draw(k, 720, 0, (c, p) => {
      const g = ease(p * 3.5);
      for (const d of [-1, 1]) {
        path(c, [[a.x - d * a.w * 0.55 * g, a.y + a.h * 0.45], [a.x + d * a.w * 0.55 * g, a.y - a.h * 0.45]], WOOD, 2.5);
        path(c, [[a.x + d * a.w * 0.55 * g, a.y - a.h * 0.45], [a.x + d * a.w * 0.42 * g, a.y - a.h * 0.45], [a.x + d * a.w * 0.55 * g, a.y - a.h * 0.32]], STEEL_AOT, 2, STEEL_AOT);
      }
      path(c, [[a.x - a.w * 0.45, a.y + a.h * 0.46], [a.x, a.y + a.h * 0.36], [a.x + a.w * 0.45, a.y + a.h * 0.46]], SCOUT_GRN, 3);
    });
  },
  forageInstinct(k, a) {
    draw(k, 420, HIT - 110, (c, p) => {
      const dip = Math.sin(Math.PI * p) * 18;
      path(c, [[a.x - a.w * 0.52, a.y + dip], [a.x + a.w * 0.52, a.y + dip - 8]], SCOUT_GRN, 3);
      // Supply card glint
      const cy = a.y - a.h * 0.35 - p * 22;
      path(c, [[a.x + 12, cy - 11], [a.x + 28, cy - 11], [a.x + 28, cy + 11], [a.x + 12, cy + 11]], RATION, 2, 'rgba(255,209,102,0.35)');
    });
    k.at(HIT, () => {
      for (let i = 0; i < 6; i++) {
        k.addParticle({ x: a.x + k.rnd(-16, 16), y: a.y + a.h * 0.4, vx: k.rnd(-90, 90), vy: k.rnd(-80, -20), g: 120, drag: 1.5, life: 360, size: 4, rot: 0, vr: 5, shape: 'drop', color: SCOUT_GRN, shrink: true });
      }
    });
  },
  huntReward(k, a, t, e, more) {
    const to = more.to ?? a;
    draw(k, 500, 420, (c, p) => {
      const q = ease(p * 1.5), mx = (t.x + to.x) / 2, my = Math.min(t.y, to.y) - 42;
      const x = (1 - q) * (1 - q) * t.x + 2 * (1 - q) * q * mx + q * q * to.x;
      const y = (1 - q) * (1 - q) * t.y + 2 * (1 - q) * q * my + q * q * to.y;
      path(c, [[t.x, t.y], [x, y]], RATION, 2.5);
      diamond(c, x, y, 7, 9, WOOD, RATION, 2);
    });
  },
  huntersPath(k, a) {
    draw(k, 440, 120, (c, p) => {
      for (let i = -1; i <= 1; i++) {
        path(c, [[a.x - a.w * 0.9 * (1 - p), a.y + i * 14], [a.x + a.w * 0.4 * p, a.y + i * 14]], SCOUT_GRN, 2.5);
      }
      const cy = a.y - a.h * 0.45 - p * 18;
      path(c, [[a.x - 8, cy - 12], [a.x + 8, cy - 12], [a.x + 8, cy + 12], [a.x - 8, cy + 12]], RATION, 2, 'rgba(255,209,102,0.3)');
    });
  },
};
