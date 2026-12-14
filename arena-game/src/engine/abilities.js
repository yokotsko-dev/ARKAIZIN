// One entry per character ability. match.js calls these hooks.
const heal = (u, n) => { u.hp = Math.min(u.maxHp, u.hp + n); };
const spinReels = u => {
  if ((u.jackpot ?? 0) > 0) return;
  u.spins = (u.spins ?? 0) + 1;
  if (u.spins >= 4) { u.spins = 0; u.jackpot = 2; u.atk += 10; }
};
const strongestHere = (foe, u) => foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0];
const awakenMaki = u => { u.awakened = true; u.atk += 16; u.maxHp += 10; heal(u, 25); };
const chainsawForm = (u, gain = 15) => { u.cm = true; u.atk += 14; u.maxHp += gain; u.hp += gain; };
const summonKon = (s, me, u) => {
  if (me.board.filter(x => x.arena === u.arena).length >= 4) return false;
  me.board.push({ id: 'aki.kon', characterId: 'kon', name: 'Kon (Fox Devil)', anime: 'csm', element: 'Aqua', rarity: 'R', hp: 20, maxHp: 20, atk: 14, uid: s.nextUid++, arena: u.arena, used: true, defending: false, token: true });
  return true;
};
export const clonesBeside = (owner, u) => (owner?.board ?? []).filter(x => x.arena === u.arena && x.characterId?.startsWith('clone'));
export const addClones = (s, owner, u, n) => {
  for (let i = 0; i < n && clonesBeside(owner, u).length < 2 && owner.board.filter(x => x.arena === u.arena).length < 4; i++)
    owner.board.push({ id: 'clone.jutsu', characterId: `clone${s.nextUid}`, name: 'Shadow Clone', anime: u.anime, element: u.element, rarity: 'R', hp: 18, maxHp: 18, atk: 12, uid: s.nextUid++, arena: u.arena, used: true, defending: false, token: true });
};
export const hooks = {
  armor: { defend: ({ me, u }) => { const ally = me.board.filter(x => x !== u && x.arena === u.arena).sort((a, b) => a.hp - b.hp)[0]; if (ally) ally.sandUp = true; } },
  counter: { attack: (u, t) => (t.defending ? 10 : 0), after: ({ u, t }) => { if (t.hp <= 0) u.atk += 5; } },
  // Nobara: every hit drives a Nail into the target (max 3). Resonance echoes through every other nailed enemy; the 3rd nail triggers Hairpin.
  resonance: { after: ({ t, foe, hit }) => {
    for (const x of [...foe.board]) if (x !== t && x.nails > 0) hit(foe, x, 5 * x.nails);
    if (t.hp > 0 && t.nails >= 3) { t.nails = 0; t.nailed = false; hit(foe, t, 24); } } },
  // Maki: fights as a trained fighter until the Zen'in clan breaks her; Heavenly Restriction awakens when she is nearly dead or a comrade falls.
  heavenly: { pierce: ({ u }) => !!u.awakened,
    wound: ({ unit }) => { if (!unit.awakened && unit.hp * 2 < unit.maxHp) awakenMaki(unit); },
    allyDie: ({ ally, unit }) => { if (!ally.awakened && !unit.token) awakenMaki(ally); return false; },
    after: ({ u, t }) => { if (u.awakened && t.hp <= 0) { u.atk += 3; heal(u, 10); } } },
  shadow: { after: ({ t }) => { t.stunned = true; } },
  rage: {
    wound: ({ unit }) => { if (!unit.titan && unit.hp * 2 < unit.maxHp) { unit.titan = true; unit.maxHp += 40; unit.hp += 40; unit.atk += 10; } },
    turn: ({ u }) => { if (u.titan) heal(u, 8); },
    after: ({ u, t, foe, hit }) => { if (u.titan) for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, 12); } },
  plan: { play: ({ me, foe, u }) => { if (me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift()); const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.atk = Math.max(5, t.atk - 5); t.noDefend = true; } } },
  getsuga: { core: 15,
    turn: ({ u }) => { if (!u.masked && u.hp * 2 < u.maxHp) { u.masked = true; u.atk += 15; heal(u, 25); } },
    after: ({ u, t, foe, hit }) => { for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, u.masked ? 16 : 8); } },
  chill: { after: ({ t }) => { t.atk = Math.max(5, t.atk - 10); } },
  reach: { anyArena: true },
  clones: {
    play: ({ s, me, u }) => addClones(s, me, u, 2),
    turn: ({ u }) => { u.nature = (u.nature ?? 0) + 1; if (u.nature === 2) { u.sage = true; u.atk += 8; } },
    wound: ({ unit }) => { if (!unit.kurama && unit.hp * 2 < unit.maxHp) { unit.kurama = true; unit.atk += 12; unit.hp = Math.min(unit.maxHp, unit.hp + 35); } },
    anyArena: ({ u }) => !!u.sage },
  medic: { turn: ({ me }) => { const x = [...me.board].sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0]; if (x) { heal(x, 15); x.burn = 0; x.poison = 0; x.noDefend = false; } } },
  opening: { after: ({ s, t }) => { if (t.hp <= 0) s.actions++; } },
  regen: { turn: ({ u }) => heal(u, 10) },
  chainsaw: { after: ({ u, t }) => { if (t.hp <= 0) heal(u, 30); } },
  hunter: { after: ({ t, me }) => { if (t.hp <= 0) { if (me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift()); const ally = [...me.board].sort((a, b) => a.hp - b.hp)[0]; if (ally) heal(ally, 10); } } },
  bodyguard: { play: ({ me, u }) => { const ally = me.board.filter(x => x !== u && x.arena === u.arena).sort((a, b) => a.hp - b.hp)[0]; if (ally) { u.hp += 20; u.maxHp += 20; ally.sandUp = true; heal(ally, 10); } } },
  mentor: { turn: ({ me }) => { const x = [...me.board].sort((a, b) => a.atk - b.atk)[0]; if (x) x.atk += 3; } },
  void: {
    play: ({ foe, u }) => { foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk).slice(0, 2).forEach(x => { x.stunned = true; x.noDefend = true; }); },
    turn: ({ s, u, foe, hit }) => { u.sixEyes = (u.sixEyes ?? 0) + 1; if (u.sixEyes < 3) return; u.sixEyes = 0;
      for (const x of foe.board.filter(e => e.arena === u.arena)) hit(foe, x, 18);
      foe.core = Math.max(0, foe.core - 10); if (foe.core === 0) s.winner = s.turn; } },
  tsukuyomi: { after: ({ t }) => { if (!t.dazed) { t.dazed = true; t.atk = Math.max(5, Math.ceil(t.atk / 2)); } } },
  rebirth: { die: ({ owner, unit }) => {
    const ally = owner.board.filter(x => x !== unit).sort((a, b) => a.hp - b.hp)[0];
    if (unit.reborn || !ally) return false;
    owner.board.splice(owner.board.indexOf(ally), 1); owner.discard.push(ally);
    unit.reborn = true; unit.hp = Math.min(unit.maxHp, 40); return true; } },
  resolve: { die: ({ owner, unit }) => { if (unit.resolved) return false; unit.resolved = true; unit.hp = 1; unit.atk += 12; for (const a of owner.board) if (a !== unit && a.arena === unit.arena) a.atk += 6; return true; } },
  sleeper: { play: ({ u }) => { u.stunned = true; u.atk += 15; } },
  shrine: { turn: ({ u, foe, hit }) => { for (const x of foe.board.filter(e => e.arena === u.arena)) hit(foe, x, 3); } },
  eyepatch: { play: ({ u }) => { u.atk -= 10; }, wound: ({ unit }) => { if (!unit.unleashed) { unit.unleashed = true; unit.atk += 20; } } },
  sandshield: { play: ({ me, u }) => { u.sandUp = true; const ally = me.board.filter(x => x !== u && x.arena === u.arena).sort((a, b) => a.hp - b.hp)[0]; if (ally) ally.sandUp = true; }, rest: ({ u }) => { u.sandUp = true; } },
  scream: { play: ({ foe, u }) => {
    const x = foe.board.filter(e => e.arena !== u.arena).sort((a, b) => a.hp - b.hp)[0];
    if (x && foe.board.filter(e => e.arena === u.arena).length < 4) x.arena = u.arena; } },
  wisteria: { after: ({ t }) => { if (t.hp > 0) t.poison = Math.min(4, (t.poison ?? 0) + 1); } },
  blood: { attack: () => 10, after: ({ u, me, hit }) => hit(me, u, 5) },
  // Fourth batch: Solo Leveling, Gachiakuta, Kaiju No. 8, My Hero Academia.
  monarch: { foeDie: ({ s, owner, u, count, summon }) => { heal(u, 8 * count); const fallen = s.players[1 - s.players.indexOf(owner)].discard.slice(-count); const atk = Math.max(...fallen.map(x => x.atk)); if (owner.board.filter(x => x.characterId === 'shadow').length < 2) for (const ar of [u.arena, 0, 1, 2]) if (summon(ar, { id: 'shadow.soldier', characterId: 'shadow', name: 'Shadow Soldier', anime: 'sl', element: 'Aqua', rarity: 'R', hp: 22, atk, token: true })) break; } },
  commander: { allyAttack: ({ ally, t, foe, hit }) => { ally.crossfired = true; hit(foe, t, 10); } },
  manascent: {
    play: ({ foe, u }) => { const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.nailed = true; t.defending = false; } },
    move: ({ foe, u }) => { const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.nailed = true; t.defending = false; } },
    pierce: ({ t }) => !!(t?.nailed || t?.burn || t?.poison || t?.rooted || t?.dazed),
  },
  viceguild: { allyDie: ({ ally, unit }) => { if (ally.savedAlly) return false; ally.savedAlly = true; ally.hp = Math.max(1, ally.hp - 12); unit.hp = Math.min(unit.maxHp, 20); return true; } },
  reclaim: { play: ({ s, me, u }) => {
    const idx = me.discard?.findIndex(c => !c.token) ?? -1;
    if (idx >= 0 && me.board.filter(x => x.arena === u.arena).length < 4) {
      me.discard.splice(idx, 1);
      me.board.push({ id: 'jinki.construct', characterId: 'jinki', name: 'Jinki Construct', anime: 'gachiakuta', element: 'Terra', rarity: 'R', hp: 30, maxHp: 30, atk: 20, uid: s.nextUid++, arena: u.arena, used: true, defending: false, token: true });
    } else if (me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift());
  } },
  cleaners: { play: ({ me, u }) => { for (const x of me.board) if (x.arena === u.arena) { x.burn = 0; x.poison = 0; x.rooted = 0; x.noDefend = false; x.dazed = false; x.nailed = false; x.sandUp = true; } } },
  ambush: { play: ({ me, foe, u, hit }) => { const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => a.hp - b.hp)[0]; if (!t) return; t.noDefend = true; hit(foe, t, 12); if (t.hp <= 0 && me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift()); } },
  raider: { turn: ({ u, me, foe, hit }) => { const foes = foe.board.filter(x => x.arena === u.arena), allies = me.board.filter(x => x.arena === u.arena); if (foes.length > allies.length) { const t = foes.sort((a, b) => a.hp - b.hp)[0]; if (t) { t.noDefend = true; hit(foe, t, 6); } } } },
  anatomy: { pierce: ({ t }) => t?.maxHp >= 110,
    wound: ({ unit }) => { if (!unit.released && unit.hp * 2 < unit.maxHp) { unit.released = true; unit.atk += 15; unit.hp = Math.min(unit.maxHp, unit.hp + 30); } },
    after: ({ s, u, t, foe }) => { if (t.hp > 0 && t.maxHp >= 110) { t.maxHp = Math.max(20, t.maxHp - 12); t.hp = Math.min(t.hp, t.maxHp); }
      if (u.released) { foe.core = Math.max(0, foe.core - 8); if (foe.core === 0) s.winner = s.turn; } } },
  barrage: { anyArena: true, after: ({ s, t, foe }) => { if (t.hp <= 0) { foe.core = Math.max(0, foe.core - 12); if (foe.core === 0) s.winner = s.turn; } } },
  prodigy: {
    play: ({ me, foe }) => { if (me.core >= foe.core && me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift()); },
    move: ({ foe, u, hit }) => { const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.noDefend = true; hit(foe, t, 12); } },
  },
  rookie: { allyAttack: ({ ally, u, t, foe, hit }) => { if (u.atk > ally.atk) { ally.crossfired = true; hit(foe, t, 8); } } },
  ofa: { play: ({ u }) => { u.fajin = true; u.sandUp = true; }, move: ({ u }) => { u.fajin = true; u.sandUp = true; } },
  explosion: { after: ({ s, u, t, foe, hit }) => { if (u.cluster) { u.cluster = false; for (const x of foe.board.filter(e => e.arena === t.arena)) hit(foe, x, 8); foe.core = Math.max(0, foe.core - 6); if (foe.core === 0) s.winner = s.turn; } else u.cluster = true; } },
  halfcold: { turn: ({ u, foe, hit }) => { const foes = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk); if (u.fireTurn) { u.fireTurn = false; if (foes[0]) foes[0].burn = Math.max(foes[0].burn ?? 0, 2); for (const x of foes) hit(foe, x, 4); } else { u.fireTurn = true; heal(u, 8); if (foes[0]) foes[0].noDefend = true; } } },
  symbolpeace: { play: ({ me }) => { for (const x of me.board) heal(x, 10); } },
  weightless: { move: ({ me, foe, u, hit }) => { for (const x of foe.board.filter(e => e.arena === u.arena)) hit(foe, x, 6); for (const x of me.board) if (x !== u && x.arena === u.arena) heal(x, 6); } },
  // Fifth batch: Aki Hayakawa, Soshiro Hoshina, Sasuke Uchiha, Sosuke Aizen, Inosuke Hashibira.
  future: { play: ({ foe, u, hit }) => { const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.defending = false; t.sandUp = false; hit(foe, t, 14); } } },
  twinblade: { after: ({ t, foe, hit }) => { if (t.hp > 0 && t.hp * 2 < t.maxHp) hit(foe, t, 10); } },
  chidori: { move: ({ foe, u, hit }) => { const foes = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk); for (const f of foes) { f.defending = false; f.sandUp = false; } if (foes[0]) hit(foe, foes[0], 8); } },
  kyoka: { turn: ({ u, foe }) => { heal(u, 6); for (const x of foe.board) if (x.arena === u.arena) x.atk = Math.max(5, x.atk - 4); } },
  boarrush: { play: ({ foe, u }) => { for (const x of foe.board) if (x.arena === u.arena) { x.defending = false; x.sandUp = false; } } },
  // Sixth batch: Yuta Okkotsu, Thomas Andre, Jabber Wonger, Akaza, Denki Kaminari.
  mimicry: {
    turn: ({ u, me, foe }) => { for (const x of me.board) if (x.arena === u.arena) heal(x, 8); if (foe.board.some(x => x.arena === u.arena && x.atk > u.atk)) u.atk += 5; },
    after: ({ u, t }) => { if (t.atkStyle && t.atkStyle !== u.atkStyle) { u.atkStyle = t.atkStyle; u.atk += 3; } },
    die: ({ unit }) => { if (unit.rikaUsed) return false; unit.rikaUsed = true; unit.hp = 35; unit.atk += 12; return true; } },
  capture: {
    play: ({ foe, u }) => { const t = foe.board.filter(x => x.arena !== u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t && foe.board.filter(x => x.arena === u.arena).length < 4) { t.arena = u.arena; t.defending = false; } },
    move: ({ foe, u }) => { const t = foe.board.filter(x => x.arena !== u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t && foe.board.filter(x => x.arena === u.arena).length < 4) { t.arena = u.arena; t.defending = false; } },
  },
  thrill: { wound: ({ unit }) => { unit.atk += 6; } },
  uppermoon3: { turn: ({ u, foe, hit }) => { heal(u, 10); const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) hit(foe, t, 6); } },
  electrification: { play: ({ foe, u, hit }) => { for (const x of foe.board.filter(e => e.arena === u.arena)) hit(foe, x, 6); } },
  // Seventh batch: Reze (CSM SSR), Erwin Smith, Shikamaru Nara.
  bombhybrid: { after: ({ s, t, foe, hit }) => { if (t.hp <= 0) { for (const x of foe.board.filter(e => e.arena === t.arena)) hit(foe, x, 12); foe.core = Math.max(0, foe.core - 8); if (foe.core === 0) s.winner = s.turn; } } },
  vanguard: { onDie: ({ owner }) => { for (const x of owner.board) { x.atk += 8; x.maxHp += 10; x.hp += 10; } } },
  iq200: { turn: ({ u, me, foe }) => { const foes = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk); if (foes[0]) foes[0].rooted = Math.max(foes[0].rooted ?? 0, 1); if (foes.length > me.board.filter(x => x.arena === u.arena).length && me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift()); } },
  // Eighth batch: Gen Narumi (Kaiju No. 8 SSR), Giyu Tomioka (Demon Slayer), Go Gunhee (Solo Leveling).
  firstcaptain: {
    play: ({ foe, u, hit }) => { const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.nailed = true; t.defending = false; t.sandUp = false; hit(foe, t, 10); } },
    move: ({ foe, u, hit }) => { const t = foe.board.filter(x => x.arena === u.arena).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.nailed = true; t.defending = false; t.sandUp = false; hit(foe, t, 10); } },
  },
  waterhashira: {
    defend: ({ u, me }) => {
      u.calmUsed = false;
      heal(u, 8);
      u.flux = Math.min(4, (u.flux ?? 0) + 1);
      for (const x of me.board) if (x.arena === u.arena) { x.burn = 0; x.poison = 0; x.rooted = 0; x.noDefend = false; x.nailed = false; }
    },
  },
  // Ninth batch: Frieren (Frieren: Beyond Journey's End).
  manasuppression: {
    turn: ({ u }) => { u.mana = Math.min(3, (u.mana ?? 0) + 1); },
    attack: u => 5 * (u.mana ?? 0),
    after: ({ u }) => { u.mana = 0; },
  },
  // Tenth batch: Muzan Kibutsuji (Demon Slayer SSR).
  bodyfragments: {
    // First time he would fall he bursts into pieces: he survives at 25 HP and a Flesh Fragment spawns in every other arena.
    die: ({ s, owner, unit }) => {
      if (unit.shattered) return false;
      unit.shattered = true; unit.hp = 25;
      for (const ar of [0, 1, 2]) {
        if (ar === unit.arena || owner.board.filter(x => x.arena === ar).length >= 4) continue;
        owner.board.push({ id: 'muzan.fragment', characterId: 'fragment', name: 'Flesh Fragment', anime: 'ds', element: 'Terra', rarity: 'R', hp: 14, maxHp: 14, atk: 16, uid: s.nextUid++, arena: ar, used: true, defending: false, token: true });
      }
      return true;
    },
    // Fragments still alive at the start of his turn flow back into him: +15 HP each.
    turn: ({ u, me }) => {
      const frags = me.board.filter(x => x.characterId === 'fragment');
      for (const f of frags) me.board.splice(me.board.indexOf(f), 1);
      if (frags.length) heal(u, 15 * frags.length);
    },
  },
  // Eleventh batch: Endeavor (My Hero Academia SSR).
  hellflame: {
    turn: ({ u, foe, hit }) => {
      for (const x of foe.board.filter(e => e.arena === u.arena && e.burn > 0)) { hit(foe, x, 4); heal(u, 4); }
    },
    allyDie: ({ owner, ally, unit }) => {
      if (ally.vowed || unit.characterId !== 'todoroki') return false;
      ally.vowed = true; ally.hp = Math.max(1, ally.hp - 25); unit.hp = Math.min(unit.maxHp, 20); return true;
    },
  },
  // Twelfth batch: Rock Lee (Naruto R), Fern (Frieren SR).
  eightgates: {
    turn: ({ u }) => { if ((u.trained ?? 0) < 4) { u.trained = (u.trained ?? 0) + 1; u.atk += 2; } },
    wound: ({ unit }) => { if (!unit.gateOpen && unit.hp * 3 < unit.maxHp) { unit.gateOpen = true; unit.atk += 10; } },
  },
  apprentice: {
    play: ({ me }) => { if (me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift()); },
    turn: ({ u, me }) => { const f = me.board.find(x => x.characterId === 'frieren' && x.arena === u.arena); if (f) f.mana = Math.min(3, (f.mana ?? 0) + 1); },
  },
  // Thirteenth batch: Stark (Frieren R), Kento Nanami (JJK SR).
  partyfront: {
    play: ({ me, u }) => {
      const party = me.board.filter(x => x !== u && x.arena === u.arena && (x.characterId === 'frieren' || x.characterId === 'fern'));
      if (!party.length) return;
      u.hp += 20; u.maxHp += 20;
      for (const x of party) x.sandUp = true;
    },
    wound: ({ unit }) => { if (!unit.braved && unit.hp * 2 < unit.maxHp) { unit.braved = true; unit.atk += 10; } },
  },
  overtime: {
    turn: ({ u }) => { u.hours = Math.min(3, (u.hours ?? 0) + 1); if (u.hours >= 3) heal(u, 6); },
    attack: u => ((u.hours ?? 0) >= 3 ? 12 : 0),
  },
  lovepangs: {
    // Her heart races whenever a comrade beside her is hurt; her next attack releases all of it.
    allyHurt: ({ u }) => { u.love = Math.min(4, (u.love ?? 0) + 1); },
    attack: u => 4 * (u.love ?? 0),
    after: ({ u, me }) => {
      const n = 4 * (u.love ?? 0); u.love = 0;
      if (n) for (const x of me.board.filter(a => a.arena === u.arena)) heal(x, n);
    },
  },
  // Fourteenth batch: Kinji Hakari (JJK SR). The reels: every attack and every hit taken is a Spin; 4 Spins = Jackpot.
  jackpot: {
    after: ({ u }) => spinReels(u),
    wound: ({ unit }) => spinReels(unit),
    turn: ({ u }) => { if ((u.jackpot ?? 0) > 0) { heal(u, 12); if (--u.jackpot === 0) u.atk -= 10; } },
    die: ({ unit }) => { if ((unit.jackpot ?? 0) > 0) { unit.hp = 1; return true; } return false; },
  },
  // Sixteenth batch: Choso (JJK SR) and Byakuya Kuchiki (Bleach SR).
  eldestbrother: {
    // Eldest of the Death Painting Wombs: his little brothers fight beside him; losing family makes him terrifying.
    play: ({ s, me, u }) => {
      for (const [id, name, hp, atk] of [['eso', 'Eso', 16, 13], ['kechizu', 'Kechizu', 16, 13]]) {
        if (me.board.filter(x => x.arena === u.arena).length >= 4) break;
        me.board.push({ id: `${id}.womb`, characterId: id, name: `${name} (Death Painting Womb)`, anime: 'jjk', element: 'Aqua', rarity: 'R', hp, maxHp: hp, atk, uid: s.nextUid++, arena: u.arena, used: true, defending: false, token: true });
      }
    },
    allyDie: ({ ally, unit }) => {
      if (!['eso', 'kechizu', 'yuji'].includes(unit.characterId) || (ally.grief ?? 0) >= 3) return false;
      ally.grief = (ally.grief ?? 0) + 1; ally.atk += 8; heal(ally, 12);
      return false;
    },
  },
  bankai: {
    play: ({ me, u }) => {
      const sister = me.board.find(x => x !== u && x.arena === u.arena && x.characterId === 'rukia');
      if (sister) { sister.sandUp = true; u.atk += 4; }
    },
    turn: ({ u, foe }) => {
      if (u.bankai || u.hp * 2 >= u.maxHp) return;
      u.bankai = true; u.atk += 10;
      for (const x of foe.board.filter(e => e.arena === u.arena)) x.atk = Math.max(5, x.atk - 4);
    },
  },
  // Seventeenth batch: Kobeni (CSM R) and Himeno (CSM SR).
  survivor: {
    die: ({ owner, unit }) => {
      if (unit.fled) return false;
      const to = [0, 1, 2].find(a => a !== unit.arena && owner.board.filter(x => x.arena === a).length < 4);
      if (to === undefined) return false;
      unit.fled = true; unit.hp = 12; unit.arena = to; unit.defending = false;
      return true;
    },
  },
  ghostcontract: {
    onDie: ({ s, owner, unit }) => {
      if (owner.board.filter(x => x.arena === unit.arena).length < 4) owner.board.push({ id: 'ghost.devil', characterId: 'ghostdevil', name: 'Ghost Devil', anime: 'csm', element: 'Aqua', rarity: 'SR', hp: 40, maxHp: 40, atk: 30, uid: s.nextUid++, arena: unit.arena, used: true, defending: false, token: true });
      for (const x of owner.board) heal(x, 15);
    },
  },
  // Eighteenth batch: Himmel (Frieren SSR). The hero inspires the party; when he falls his statue keeps standing.
  heroparty: {
    play: ({ me, u }) => {
      for (const x of me.board) if (x !== u && x.arena === u.arena) x.atk += ['frieren', 'fern', 'stark'].includes(x.characterId) ? 8 : 4;
    },
    onDie: ({ s, owner, unit }) => {
      if (owner.board.filter(x => x.arena === unit.arena).length < 4) owner.board.push({ id: 'himmel.statue', characterId: 'statue', name: 'Statue of Himmel', anime: 'frieren', element: 'Terra', rarity: 'R', hp: 35, maxHp: 35, atk: 14, uid: s.nextUid++, arena: unit.arena, used: true, defending: false, token: true });
      for (const x of owner.board) if (x.arena === unit.arena) x.atk += 6;
    },
  },
  // Nineteenth batch: Uryu Ishida (Bleach R), Jean Kirstein (AOT R), Toji Fushiguro (JJK SSR), Baek Yoonho (Solo Leveling SR).
  lastquincy: {
    play: ({ me, u }) => {
      for (const x of me.board) if (x !== u && x.arena === u.arena && x.anime === 'bleach') { x.atk += 3; if (x.characterId === 'ichigo') x.sandUp = true; }
    },
    wound: ({ unit }) => { if (!unit.unleashed && unit.hp * 2 < unit.maxHp) { unit.unleashed = true; unit.atk += 6; } },
  },
  leader: {
    turn: ({ u, me }) => {
      const squad = me.board.filter(x => x !== u && x.arena === u.arena);
      if ((u.lead ?? 0) >= 3 || squad.length < 2) return;
      u.lead = (u.lead ?? 0) + 1;
      for (const x of me.board) if (x.arena === u.arena) x.atk += 2;
    },
  },
  sorcererkiller: {
    // Unseen by curses: he arrives as an ambusher, his first attack is a surprise.
    play: ({ u }) => { u.ambush = true; },
    attack: (u, t) => (t.anime === 'jjk' ? 10 : 0) + (u.ambush ? 12 : 0),
    after: ({ u, t }) => { u.ambush = false; if (t.hp <= 0) u.atk += 4; },
  },
  // Twentieth batch: Hinata Hyuga (Naruto R) and Dabi (MHA SR).
  byakugan: {
    play: ({ me, foe, u }) => {
      for (const x of foe.board.filter(e => e.arena === u.arena)) { x.defending = false; x.sandUp = false; }
      const naruto = me.board.find(x => x !== u && x.arena === u.arena && x.characterId === 'naruto');
      if (naruto) { naruto.sandUp = true; u.atk += 4; }
    },
    turn: ({ u, foe }) => {
      const t = foe.board.filter(e => e.arena === u.arena).sort((a, b) => b.atk - a.atk)[0];
      if (t) { t.nailed = true; t.defending = false; t.sandUp = false; }
    },
  },
  cremation: {
    attack: (u, t) => (t.characterId === 'endeavor' ? 12 : 0),
    after: ({ u, t, foe }) => {
      if (t.hp > 0) return;
      for (const x of foe.board.filter(e => e !== t && e.arena === u.arena)) x.burn = Math.max(x.burn ?? 0, 2);
    },
  },
  whitetiger: {
    // The White Tiger spirit fights beside him; when it falls he roars.
    play: ({ s, me, u }) => {
      if (me.board.filter(x => x.arena === u.arena).length >= 4) return;
      me.board.push({ id: 'baek.tiger', characterId: 'tigerspirit', name: 'White Tiger', anime: 'sl', element: 'Terra', rarity: 'R', hp: 34, maxHp: 34, atk: 18, uid: s.nextUid++, arena: u.arena, used: true, defending: false, token: true });
    },
    allyDie: ({ ally, unit }) => {
      if (unit.characterId !== 'tigerspirit' || ally.roared) return false;
      ally.roared = true; ally.atk += 10; heal(ally, 15);
      return false;
    },
  },
  chairman: { turn: ({ me }) => { const ally = [...me.board].sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0]; if (ally) { heal(ally, 12); ally.sandUp = true; } } },
  // Twenty-first batch: Minato Namikaze (Naruto SSR), Hange Zoe (AOT SR), Eisen (Frieren R).
  hiraishin: {
    // Flying Thunder God: kunai on the strongest enemy of every other arena; he can strike any kunai-marked enemy anywhere.
    play: ({ foe, u }) => {
      for (const ar of [0, 1, 2]) {
        if (ar === u.arena) continue;
        const t = foe.board.filter(x => x.arena === ar).sort((a, b) => b.atk - a.atk)[0];
        if (t) t.kunai = true;
      }
    },
    anyArena: ({ u, t, me }) => t.arena === u.arena || (!!t.kunai && me.board.filter(x => x.arena === t.arena).length < 4),
    teleport: true,
    // Reaper Death Seal: when he falls he seals the strongest enemy in his arena away for good; Naruto receives the other half of the power.
    onDie: ({ owner, foe, unit }) => {
      const t = foe.board.filter(x => x.arena === unit.arena).sort((a, b) => b.atk - a.atk)[0];
      if (t) { foe.board.splice(foe.board.indexOf(t), 1); foe.discard.push(t); }
      const naruto = owner.board.find(x => x.characterId === 'naruto');
      if (naruto) naruto.atk += 10;
    },
  },
  researcher: {
    // Studies every enemy she hits (exposes it); studied enemies take +6 from her. When she falls, her wired Thunder Spears blow up every studied enemy.
    attack: (u, t) => ((u.studied ?? []).includes(t.uid) ? 6 : 0),
    after: ({ u, t }) => {
      u.studied ??= [];
      if (u.studied.includes(t.uid)) return;
      u.studied.push(t.uid);
      if (t.hp > 0) t.nailed = true;
    },
    onDie: ({ foe, unit, hit }) => {
      for (const x of [...foe.board]) if ((unit.studied ?? []).includes(x.uid)) hit(foe, x, 15);
    },
  },
  warriormaster: {
    play: ({ me, u }) => {
      const stark = me.board.find(x => x !== u && x.arena === u.arena && x.characterId === 'stark');
      if (stark) { stark.atk += 6; stark.sandUp = true; } else u.sandUp = true;
    },
  },
};
Object.assign(hooks, {
  perfectsusanoo: { play: ({ u }) => { u.sandUp = true; },
    wound: ({ unit }) => { if (!unit.susanoo && unit.hp * 2 < unit.maxHp) { unit.susanoo = true; unit.maxHp += 30; unit.hp += 30; unit.atk += 10; } },
    after: ({ u, t, foe, hit }) => { const x = foe.board.filter(e => e !== t && e.arena !== u.arena).sort((a, b) => a.hp - b.hp)[0]; if (x) hit(foe, x, 5); },
    turn: ({ u, foe, hit }) => { if (u.meteor == null) return; for (const x of foe.board.filter(e => e.arena === u.meteor)) hit(foe, x, u.susanoo ? 22 : 14); u.meteor = null; } },
  segunda: { turn: ({ u }) => { if (!u.segunda && u.hp * 2 < u.maxHp) { u.segunda = true; u.atk += 14; } heal(u, 6); } },
});
// Rework of eight early characters (Build 23): every ability now follows the anime or manga.
Object.assign(hooks, {
  // Yuji Itadori: Black Flash. Hits taken and attacks thrown build Flow; at 2 Flow the next strike is a Black Flash (+100%), then he stays In the Zone.
  blackflash: {
    attack: u => ((u.flow ?? 0) >= 2 ? u.atk : 0),
    after: ({ u }) => {
      if ((u.flow ?? 0) >= 2) { u.flow = 1; u.flashes = (u.flashes ?? 0) + 1; if (u.flashes <= 3) u.atk += 4; }
      else u.flow = (u.flow ?? 0) + 1;
    },
    wound: ({ unit }) => { unit.flow = Math.min(3, (unit.flow ?? 0) + 1); },
  },
  // Mikasa Ackerman: her rage grows when comrades are hurt; once, an Ackerman Awakening saves a falling ally.
  ackerman: {
    play: ({ me, u }) => { const eren = me.board.find(x => x.characterId === 'eren'); if (eren) { eren.sandUp = true; u.atk += 6; } },
    allyHurt: ({ u, ally }) => { u.rage = Math.min(3, (u.rage ?? 0) + (ally.characterId === 'eren' ? 2 : 1)); },
    attack: u => 6 * (u.rage ?? 0),
    after: ({ u }) => { u.rage = 0; },
    allyDie: ({ ally, unit }) => {
      if (ally.awakened || unit.token) return false;
      ally.awakened = true; unit.hp = Math.min(unit.maxHp, unit.characterId === 'eren' ? 35 : 20);
      ally.atk += 14; heal(ally, 25); ally.rage = 3; return true;
    },
  },
  // Denji: pulls the cord when badly hurt, bleeds while transformed unless he drinks blood, and Pochita's heart restarts him once.
  chainsawcord: {
    wound: ({ unit }) => { if (!unit.cm && unit.hp * 2 < unit.maxHp) chainsawForm(unit); },
    die: ({ unit }) => { if (unit.pochita) return false; unit.pochita = true; if (!unit.cm) chainsawForm(unit); unit.hp = 30; return true; },
    after: ({ u, t }) => { if (t.hp <= 0) { heal(u, 30); u.fed = true; } },
    turn: ({ u, me, hit }) => { if (u.fed) { u.fed = false; return; } if (u.cm && u.hp > 6) hit(me, u, 4); },
  },
  // Makima (SSR): dominates on arrival, her Prime Minister contract is in her defense, she is reborn at the cost of an ally, and dominated enemies who fall become her puppets.
  controldevil: {
    play: ({ foe, u, hit }) => {
      const t = strongestHere(foe, u); if (!t) return;
      t.dominated = true; t.noDefend = true;
      const x = foe.board.find(e => e !== t && e.arena === t.arena);
      if (x) hit(foe, x, Math.ceil(t.atk / 2)); else t.stunned = true;
    },
    die: ({ owner, unit }) => {
      if (unit.reborn) return false;
      const ally = owner.board.filter(x => x !== unit).sort((a, b) => (b.token ? 1 : 0) - (a.token ? 1 : 0) || a.hp - b.hp)[0];
      if (!ally) return false;
      owner.board.splice(owner.board.indexOf(ally), 1); owner.discard.push(ally);
      unit.reborn = true; unit.hp = Math.min(unit.maxHp, 45); unit.atk += Math.floor(ally.atk / 3); return true;
    },
    foeDie: ({ s, owner, u, count, summon }) => {
      const fallen = s.players[1 - s.players.indexOf(owner)].discard.slice(-count).filter(f => f.dominated);
      for (const f of fallen) {
        if (owner.board.filter(x => x.characterId === 'puppet').length >= 2) break;
        const tpl = { id: 'makima.puppet', characterId: 'puppet', name: `${f.name} (Puppet)`, anime: 'csm', element: 'Aqua', rarity: 'R', hp: 24, atk: Math.max(10, Math.ceil(f.atk / 2)), token: true };
        for (const ar of [f.arena, u.arena, 0, 1, 2]) if (summon(ar, tpl)) break;
      }
    },
  },
  // Kikoru Shinomiya: every move charges her suit and dives onto the strongest enemy; her pedigree can draw a card.
  aerialaxe: {
    play: ({ me, foe }) => { if (me.core >= foe.core && me.deck.length && me.hand.length < 7) me.hand.push(me.deck.shift()); },
    move: ({ foe, u, hit }) => { u.stored = Math.min(24, (u.stored ?? 0) + 8); const t = strongestHere(foe, u); if (t) { t.noDefend = true; hit(foe, t, 10); } },
  },
  // Aki Hayakawa: Kon the Fox Devil fights beside him (re-summoned for lifespan), bites whatever he strikes, and the Future Devil's eye resets each turn.
  foxdevil: {
    play: ({ s, me, foe, u, hit }) => {
      summonKon(s, me, u);
      const t = strongestHere(foe, u); if (t) { t.defending = false; t.sandUp = false; hit(foe, t, 12); }
    },
    turn: ({ s, me, u }) => {
      u.foresaw = false;
      if (!me.board.some(x => x.characterId === 'kon') && u.maxHp > 45 && summonKon(s, me, u)) { u.maxHp -= 8; u.hp = Math.min(u.hp, u.maxHp); }
    },
    after: ({ u, t, me, foe, hit }) => {
      if (t.hp > 0 && me.board.some(x => x.characterId === 'kon' && x.arena === u.arena)) { t.defending = false; t.sandUp = false; hit(foe, t, 10); }
    },
  },
});

// Pain, Urahara, Mahito, Toga.
// A trap belongs to one side; each side can have one per arena. match.js springs it.
export const layTrap = (s, unit, arena) => {
  const owner = s.players.findIndex(p => p.board.some(x => x.uid === unit.uid));
  s.traps ??= [];
  if (owner >= 0 && !s.traps.some(x => x.owner === owner && x.arena === arena)) s.traps.push({ owner, arena });
};
const transform = u => { const b = u.blood; if (!b) return; u.blood = null; u.disguise = b.name; u.atk = Math.max(u.atk, b.atk); if (b.style) u.atkStyle = b.style; };
Object.assign(hooks, {
  sixpaths: {
    anyArena: ({ u, t, foe }) => t.arena === u.arena || foe.board.filter(x => x.arena === u.arena).length < 4,
    play: ({ foe, u, hit }) => {
      for (const x of foe.board.filter(e => e.arena === u.arena)) {
        const to = [1, 2].map(n => (u.arena + n) % 3).find(a => foe.board.filter(e => e.arena === a).length < 4);
        if (to !== undefined) x.arena = to;
        hit(foe, x, 10);
      }
    },
    onDie: ({ owner, unit }) => {
      for (const f of owner.discard.filter(x => x !== unit && !x.token).slice(-2)) {
        if (owner.hand.length >= 7) break;
        owner.discard.splice(owner.discard.indexOf(f), 1);
        owner.hand.push({ ...f, hp: f.maxHp, used: false, defending: false, stunned: false, burn: 0, poison: 0, rooted: 0, noDefend: false });
      }
    },
  },
  hiddenshop: {
    play: ({ s, u }) => { for (const a of [0, 1, 2]) if (a !== u.arena) layTrap(s, u, a); },
    move: ({ s, u, fromArena }) => layTrap(s, u, fromArena),
  },
  idlesoul: {
    after: ({ s, u, t, me }) => {
      if (t.hp > 0 || t.token || me.board.filter(x => x.characterId?.startsWith('twisted')).length >= 2 || me.board.filter(x => x.arena === u.arena).length >= 4) return;
      me.board.push({ id: 'mahito.twisted', characterId: `twisted${s.nextUid}`, name: 'Transfigured Human', anime: 'jjk', element: 'Aqua', rarity: 'R', hp: 22, maxHp: 22, atk: 14, uid: s.nextUid++, arena: u.arena, used: true, defending: false, token: true });
    },
    wound: ({ unit }) => { if (!unit.spiritBody && unit.hp * 2 < unit.maxHp) { unit.spiritBody = true; unit.atk += 12; heal(unit, 30); } },
  },
  bloodshift: {
    play: ({ foe, u }) => { const t = strongestHere(foe, u); if (t) { u.blood = { name: t.name, atk: t.atk, style: t.atkStyle }; transform(u); } },
    turn: ({ u }) => { u.fooled = false; transform(u); },
  },
});

// Obito, Zeke, Shigaraki.
Object.assign(hooks, {
  maskedman: { wound: ({ unit }) => { if (!unit.unmasked && unit.hp * 2 < unit.maxHp) { unit.unmasked = true; unit.atk += 10; } } },
  beastscream: {
    turn: ({ s, me, u }) => {
      if (u.screamed || u.hp * 2 >= u.maxHp) return;
      u.screamed = true;
      for (let i = 0; i < 2 && me.board.filter(x => x.arena === u.arena).length < 4; i++)
        me.board.push({ id: 'zeke.titan', characterId: `titan${s.nextUid}`, name: 'Pure Titan', anime: 'aot', element: 'Terra', rarity: 'R', hp: 30, maxHp: 30, atk: 14, uid: s.nextUid++, arena: u.arena, used: false, defending: false, token: true });
    } },
  catastrophe: { move: ({ s, u, fromArena }) => {
    if (u.crumbled) return; u.crumbled = true;
    const a = s.arenas[fromArena];
    s.arenas[fromArena] = { ...a, name: `${a.name} (Ruins)`, anime: 'ruins', effect: {}, text: 'Reduced to dust: no bonuses and no home abilities' };
  } },
});
