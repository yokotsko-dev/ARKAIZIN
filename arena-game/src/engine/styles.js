import { clonesBeside, layTrap } from './abilities.js';
// Per-character attack and defense styles. One of each per character.
export const attacks = {
  divergent: { text: 'Divergent Fist: the impact lands twice. A delayed second impact (a third of his attack) hits at the start of the target’s next turn', after: ({ u, t }) => { if (t.hp > 0) t.delayed = Math.min(30, (t.delayed ?? 0) + Math.ceil(u.atk / 3)); } },
  hounds: { text: '+5 for each ally beside him', bonus: ({ u, me }) => 5 * me.board.filter(x => x !== u && x.arena === u.arena).length },
  nail: { text: 'Marks the target: later attacks on it deal +5', after: ({ t }) => { t.nailed = true; } },
  giant: { text: '+10 against enemies with more max HP', bonus: ({ u, t }) => (t.maxHp > u.maxHp ? 10 : 0) },
  swap: { text: 'Throws a surviving target into the next arena', after: ({ t, foe }) => {
    const to = (t.arena + 1) % 3;
    if (t.hp > 0 && foe.board.filter(x => x.arena === to).length < 4) t.arena = to; } },
};
Object.assign(attacks, {
  protector: { text: '+10 while an ally here is wounded', bonus: ({ u, me }) => (me.board.some(x => x !== u && x.arena === u.arena && x.hp < x.maxHp) ? 10 : 0) },
  momentum: { text: '+15 on the first attack after moving', bonus: ({ u }) => (u.moved ? 15 : 0), after: ({ u }) => { u.moved = false; } },
  breaker: { text: 'Breaks the target’s defense for later attackers', after: ({ t }) => { t.defending = false; } },
  berserk: { text: 'Loses 10 HP, then gains 5 attack', after: ({ u, me, hit }) => { u.atk += 5; hit(me, u, 10); } },
  orders: { text: 'Allies here gain 3 attack', after: ({ u, me }) => { for (const x of me.board) if (x !== u && x.arena === u.arena) x.atk += 3; } },
  overflow: { text: 'Excess damage from a kill hits another enemy there', after: ({ t, foe, hit }) => {
    const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x && t.hp < 0) hit(foe, x, -t.hp); } },
  rikka: { text: 'Her fairies heal the most wounded ally here for 8', after: ({ u, me }) => {
    const x = me.board.filter(a => a.arena === u.arena).sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0];
    if (x) x.hp = Math.min(x.maxHp, x.hp + 8); } },
  frost: { text: 'Target cannot defend on its next turn', after: ({ t }) => { t.noDefend = true; } },
  lash: { text: '+10 against another arena', bonus: ({ u, t }) => (u.arena !== t.arena ? 10 : 0) },
});
export const defenses = {
  parry: { text: 'Takes 15 less damage', take: ({ dealt }) => Math.max(0, dealt - 15) },
  slip: { text: 'After a hit, escapes to the next arena if there is room', take: ({ t, owner, dealt }) => {
    const to = (t.arena + 1) % 3; if (owner.board.filter(x => x.arena === to).length < 4) t.arena = to; return dealt; } },
  harden: { text: 'Never takes more than 15 from one attack', take: ({ dealt }) => Math.min(dealt, 15) },
  fury: { text: 'Gains 5 attack when hit', take: ({ t, dealt }) => { t.atk += 5; return dealt; } },
  steam: { text: 'Scalding Colossal steam burns the attacker for 10', take: ({ u, dealt, attackers, hit }) => { hit(attackers, u, 10); return dealt; } },
  bladeblock: { text: 'Blocks damage equal to a third of own attack', take: ({ t, dealt }) => Math.max(0, dealt - Math.ceil(t.atk / 3)) },
  barrier: { text: 'No damage while at full HP', take: ({ t, dealt }) => (t.hp === t.maxHp ? 0 : dealt) },
  icewall: { text: 'Attacker skips its next turn', take: ({ u, dealt }) => { u.stunned = true; return dealt; } },
  grit: { text: 'Halves damage again below half HP', take: ({ t, dealt }) => (t.hp * 2 < t.maxHp ? Math.ceil(dealt / 2) : dealt) },
  endure: { text: 'Cannot fall below 1 HP from that hit', take: ({ t, dealt }) => Math.min(dealt, t.hp - 1) },
  vanish: { text: 'Avoids the first hit completely', take: ({ t }) => { t.defending = false; return 0; } },
  curse: { text: 'Attacker loses 5 attack', take: ({ u, dealt }) => { u.atk = Math.max(5, u.atk - 5); return dealt; } },
  evade: { text: 'No damage from attackers with 25 attack or less', take: ({ u, dealt }) => (u.atk <= 25 ? 0 : dealt) },
  guardian: { text: 'Enemies here must attack him first' },
};
Object.assign(attacks, {
  charged: { text: 'Rasengan: +8 per Shadow Clone beside him. With 2 clones it becomes Rasenshuriken: every other enemy there takes 10', bonus: ({ u, me }) => 8 * clonesBeside(me, u).length,
    after: ({ u, t, me, foe, hit }) => { if (clonesBeside(me, u).length >= 2) for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, 10); } },
  smash: { text: '+10 against a defending enemy', bonus: ({ t }) => (t.defending ? 10 : 0) },
  scent: { text: '+10 against the weakest enemy there', bonus: ({ t, foe }) => (foe?.board.every(x => x.arena !== t.arena || x.hp >= t.hp) ? 10 : 0) },
  bloodburn: { text: '+1 for every 4 HP missing', bonus: ({ u }) => Math.floor((u.maxHp - u.hp) / 4) },
  rev: { text: '+4 for each enemy in the target’s arena', bonus: ({ t, foe }) => 4 * (foe?.board.filter(x => x.arena === t.arena).length ?? 0) },
  lone: { text: '+15 when no ally is beside her', bonus: ({ u, me }) => (me.board.some(x => x !== u && x.arena === u.arena) ? 0 : 15) },
});
Object.assign(defenses, {
  substitution: { text: 'A clone beside him vanishes and takes the whole hit. With no clone, takes half damage', take: ({ t, owner, dealt }) => {
    const c = clonesBeside(owner, t)[0]; if (!c) return Math.ceil(dealt / 2); owner.board.splice(owner.board.indexOf(c), 1); return 0; } },
  triage: { text: 'Heals the allies here by 10 when hit', take: ({ t, owner, dealt }) => {
    for (const x of owner.board) if (x !== t && x.arena === t.arena) x.hp = Math.min(x.maxHp, x.hp + 10); return dealt; } },
  redirect: { text: 'Turns 10 damage onto another enemy there', take: ({ u, attackers, hit, dealt }) => {
    const x = attackers.board.find(e => e !== u && e.arena === u.arena); if (!x) return dealt;
    hit(attackers, x, 10); return Math.max(0, dealt - 10); } },
  slumber: { text: 'Recovers a third of missing HP before the hit', take: ({ t, dealt }) => { t.hp += Math.floor((t.maxHp - t.hp) / 3); return dealt; } },
  revive: { text: 'Once, survives a fatal hit with 30 HP', take: ({ t, dealt }) => {
    if (dealt >= t.hp && !t.revived) { t.revived = true; t.hp = dealt + 30; } return dealt; } },
  bloodclone: { text: 'A blood clone takes 12 of the hit, but costs her 5 HP of blood', take: ({ t, dealt }) => { t.hp = Math.max(1, t.hp - 5); return Math.max(0, dealt - 12); } },
});
Object.assign(attacks, {
  snipe: { text: '+12 against an enemy that has acted', bonus: ({ t }) => (t.used ? 12 : 0) },
  crush: { text: 'Target loses 10 max HP', after: ({ t }) => { t.maxHp -= 10; t.hp = Math.min(t.hp, t.maxHp); } },
  copy: { text: 'Adds a third of the target’s attack', bonus: ({ t }) => Math.floor(t.atk / 3) },
});
Object.assign(defenses, {
  forage: { text: 'Draws a card when hit', take: ({ owner, dealt }) => { if (owner.deck.length && owner.hand.length < 7) owner.hand.push(owner.deck.shift()); return dealt; } },
  fullbring: { text: 'Hardened skin takes 10 less damage and absorbs 3 attack from the blow', take: ({ t, dealt }) => { t.atk += 3; return Math.max(0, dealt - 10); } },
  kamui: { text: 'Phases half the hit away and warps the attacker to another arena', take: ({ u, dealt, attackers }) => {
    const to = [0, 1, 2].find(a => a !== u.arena && attackers.board.filter(x => x.arena === a).length < 4);
    if (to !== undefined) u.arena = to; return Math.ceil(dealt / 2); } },
});
// Second roster batch. Each style belongs to one character; the reason is in src/data/reasons.js.
Object.assign(attacks, {
  purple: { text: 'Hollow Purple: every other enemy in the target’s arena takes 10', after: ({ t, foe, hit }) => { for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, 10); } },
  amaterasu: { text: 'Black flames: the target burns for 5 at the start of its next 3 turns', after: ({ t }) => { if (t.hp > 0) t.burn = 3; } },
  puppet: { text: 'The target is controlled and strikes another enemy there for half its attack', after: ({ t, foe, hit }) => {
    const x = foe.board.find(e => e !== t && e.arena === t.arena); if (t.hp > 0 && x) hit(foe, x, Math.ceil(t.atk / 2)); } },
  tiger: { text: '+15 against an enemy at full HP', bonus: ({ t }) => (t.hp === t.maxHp ? 15 : 0) },
  sixfold: { text: 'Six lightning cuts add 12 damage', bonus: () => 12 },
});
Object.assign(defenses, {
  infinity: { text: 'Attackers with less attack than him deal no damage', take: ({ u, t, dealt }) => (u.atk < t.atk ? 0 : dealt) },
  yata: { text: 'Reflects half of the blow back at the attacker', take: ({ u, dealt, attackers, hit }) => { const back = Math.floor(dealt / 2); hit(attackers, u, back); return dealt - back; } },
  contract: { text: 'Half of the damage is transferred to an ally here', take: ({ t, owner, hit, dealt }) => {
    const x = owner.board.find(a => a !== t && a.arena === t.arena); if (!x) return dealt;
    hit(owner, x, Math.floor(dealt / 2)); return Math.ceil(dealt / 2); } },
  bulwark: { text: 'While he guards, allies here take 5 less damage' },
  flee: { text: 'Takes no damage but runs to another arena (if there is room)', take: ({ t, owner, dealt }) => {
    const to = [0, 1, 2].find(a => a !== t.arena && owner.board.filter(x => x.arena === a).length < 4);
    if (to === undefined) return dealt; t.arena = to; return 0; } },
});
// Third roster batch.
Object.assign(attacks, {
  cleaver: { text: 'Cleave: +1 damage for every 7 HP the target has left', bonus: ({ t }) => Math.floor(t.hp / 7) },
  nozarashi: { text: '+10 against an enemy with more attack than his', bonus: ({ u, t }) => (t.atk > u.atk ? 10 : 0) },
  sandcoffin: { text: 'Sand Coffin: the target cannot move or hit the Core on its next turn', after: ({ t }) => { if (t.hp > 0) t.rooted = 1; } },
  counterkick: { text: '+12 on her first attack after she took damage', bonus: ({ u }) => (u.struck ? 12 : 0), after: ({ u }) => { u.struck = false; } },
  dragonfly: { text: '+5 for every poison stack on the target', bonus: ({ t }) => 5 * (t.poison ?? 0) },
});
Object.assign(defenses, {
  dismantle: { text: 'Slashes cut the blow apart: damage above 10 is halved', take: ({ dealt }) => (dealt <= 10 ? dealt : 10 + Math.ceil((dealt - 10) / 2)) },
  reiatsu: { text: 'An attacker with less attack than him takes 10', take: ({ u, t, dealt, attackers, hit }) => { if (u.atk < t.atk) hit(attackers, u, 10); return dealt; } },
  sandarmor: { text: 'Sand armor absorbs a third of every blow', take: ({ dealt }) => Math.ceil(dealt * 2 / 3) },
  crystal: { text: 'Takes no damage but is frozen in crystal and skips her next turn', take: ({ t }) => { t.stunned = true; return 0; } },
  nimble: { text: 'Takes half damage again from attackers with more max HP than her', take: ({ u, t, dealt }) => (u.maxHp > t.maxHp ? Math.ceil(dealt / 2) : dealt) },
});
// Fourth roster batch: Solo Leveling, Gachiakuta, Kaiju No. 8, My Hero Academia.
Object.assign(attacks, {
  arise: { text: 'Shadow Army: +7 damage for each other Solo Leveling ally or Shadow on your board', bonus: ({ u, me }) => 7 * (me?.board.filter(x => x !== u && (x.anime === 'sl' || x.characterId === 'shadow' || x.characterId === 'beru')).length ?? 0) },
  crimsonblade: { text: '+12 in a 1v1 duel; otherwise sweeps every other enemy here for 7', bonus: ({ u, foe }) => (foe?.board.filter(x => x.arena === u.arena).length === 1 ? 12 : 0), after: ({ u, t, foe, hit }) => { const here = foe.board.filter(x => x.arena === u.arena); if (here.length > 0 && here.some(x => x !== t)) for (const x of here) if (x !== t) hit(foe, x, 7); } },
  sworddance: { text: 'Shatters the target’s guard (cannot defend next turn) and splashes 8 to another enemy here', after: ({ t, foe, hit }) => { if (t.hp > 0) { t.defending = false; t.noDefend = true; } const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 8); } },
  guildshield: { text: 'Automatically enters Defend stance after attacking beside an ally', after: ({ u, me }) => { if (me?.board.some(x => x !== u && x.arena === u.arena)) u.defending = true; } },
  jinkistrike: { text: 'Consumes 1 card from your Discard (turns to dust) for +15 damage and 8 splash to another enemy', bonus: ({ me }) => (me?.discard?.some(c => !c.token) ? 15 : 0), after: ({ t, me, foe, hit }) => { const idx = me?.discard?.findIndex(c => !c.token) ?? -1; if (idx >= 0) { me.discard.splice(idx, 1); const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 8); } } },
  umbreaker: { text: 'Shatters guard/shield, cleanses debuffs from allies here, and hits another enemy for 6', after: ({ u, t, me, foe, hit }) => { t.defending = false; t.sandUp = false; for (const a of me.board) if (a.arena === u.arena) { a.burn = 0; a.poison = 0; a.rooted = 0; a.noDefend = false; } const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 6); } },
  ripper: { text: 'Ignores Defense against wounded enemies, and deals +10 below 60 HP', pierce: ({ t }) => t?.hp < t?.maxHp, bonus: ({ t }) => (t.hp < 60 ? 10 : 0) },
  assistaff: { text: '+8 vs debuffed enemies; binds the target if debuffed or stronger than Zanka', bonus: ({ t }) => ((t.nailed || t.burn || t.poison || t.rooted || t.dazed || t.noDefend) ? 8 : 0), after: ({ u, t }) => { if (t.hp > 0 && (t.nailed || t.burn || t.poison || t.rooted || t.dazed || t.noDefend || t.atk > u.atk)) t.rooted = Math.max(t.rooted ?? 0, 1); } },
  kaijupunch: { text: 'At 75+ HP, shatters the target’s guard and sends an 8-damage shockwave to the enemy Core', after: ({ u, t, foe, s }) => { if (u.hp >= 75) { t.defending = false; foe.core = Math.max(0, foe.core - 8); if (foe.core === 0) s.winner = s.turn; } } },
  longcannon: { text: '+10 at full HP or firing across arenas, and pierces through to another enemy there for 8', bonus: ({ u, t }) => ((u.hp === u.maxHp || u.arena !== t.arena) ? 10 : 0), after: ({ t, foe, hit }) => { const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 8); } },
  axecleave: { text: 'Shatters guard; +10 against unguarded enemies and cleaves another enemy here for 8', bonus: ({ t }) => (!t.defending ? 10 : 0), after: ({ t, foe, hit }) => { t.defending = false; const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 8); } },
  burstfire: { text: 'Inflicts 1 turn of Burn (5 damage) and sprays 6 damage onto another enemy here', after: ({ t, foe, hit }) => { if (t.hp > 0) t.burn = Math.max(t.burn ?? 0, 1); const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 6); } },
  delaware: { text: 'Shatters guard; consumes Fa Jin for +18 with no recoil, else +14 damage with 5 recoil (above 12 HP)', bonus: ({ u }) => (u.fajin ? 18 : 14), after: ({ u, t, me, hit }) => { t.defending = false; if (u.fajin) { u.fajin = false; } else if (u.hp > 12) hit(me, u, 5); } },
  howitzer: { text: 'Blasts every other enemy here for 8, inflicts 1 turn of Burn, and takes 4 recoil', after: ({ u, t, me, foe, hit }) => { if (t.hp > 0) t.burn = Math.max(t.burn ?? 0, 1); for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, 8); if (u.hp > 4) hit(me, u, 4); } },
  flashfreeze: { text: 'Inflicts Burn (2) and Freezes (no defend); +12 thermal shock if already burning or frozen', bonus: ({ t }) => ((t.burn > 0 || t.noDefend) ? 12 : 0), after: ({ t }) => { if (t.hp > 0) { t.burn = Math.max(t.burn ?? 0, 2); t.noDefend = true; } } },
  unitedstates: { text: '+15 against enemies with 30+ attack and shatters Defend across the enemy arena', bonus: ({ t }) => (t.atk >= 30 ? 15 : 0), after: ({ t, foe }) => { for (const x of foe.board) if (x.arena === t.arena) x.defending = false; } },
  zerogravity: { text: 'Floats a surviving enemy to the next arena and drops debris on remaining enemies here for 6', after: ({ t, foe, hit }) => { const orig = t.arena; if (t.hp > 0) { const to = (orig + 1) % 3; if (foe.board.filter(x => x.arena === to).length < 4) t.arena = to; } for (const x of foe.board.filter(e => e !== t && e.arena === orig)) hit(foe, x, 6); } },
  // Fifth roster batch.
  curseblade: { text: 'Curse Devil: +12 vs 100+ max HP targets and lowers their max HP by 10 (costs Aki 5 HP above 15 HP)', bonus: ({ t }) => (t.maxHp >= 100 ? 12 : 0), after: ({ u, t, me, hit }) => { if (t.maxHp >= 100) { t.maxHp = Math.max(20, t.maxHp - 10); t.hp = Math.min(t.hp, t.maxHp); } if (u.hp > 15) hit(me, u, 5); } },
  dualblades: { text: 'Twin-Blade Blitz: strikes a second time for 12 if he moved this turn or target is not defending', after: ({ u, t, foe, hit }) => { if (t.hp > 0 && (u.moved || !t.defending)) hit(foe, t, 12); u.moved = false; } },
  kirin: { text: 'Chidori Spear: ignores defense and deals +10 if target is defending or alone in its arena', pierce: () => true, bonus: ({ t, foe }) => (t.defending || foe?.board.filter(x => x.arena === t.arena).length === 1 ? 10 : 0) },
  hado90: { text: 'Kurohitsugi: +10 at 100+ HP targets and binds them for 1 turn (cannot move or hit Core)', bonus: ({ t }) => (t.hp >= 100 ? 10 : 0), after: ({ t }) => { if (t.hp > 0) t.rooted = Math.max(t.rooted ?? 0, 1); } },
  crazycutting: { text: '+8 when fighting alone in his arena, and slashes another enemy there for 6', bonus: ({ u, me }) => (me.board.some(x => x !== u && x.arena === u.arena) ? 0 : 8), after: ({ t, foe, hit }) => { const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 6); } },
  // Sixth roster batch.
  copykatana: { text: '+10 vs 30+ ATK enemies and blocks their defense next turn (Cursed Speech)', bonus: ({ t }) => (t.atk >= 30 ? 10 : 0), after: ({ t }) => { if (t.hp > 0) t.noDefend = true; } },
  powersmash: { text: '+12 vs targets with less max HP and shatters their guard', bonus: ({ u, t }) => (t.maxHp < u.maxHp ? 12 : 0), after: ({ t }) => { t.defending = false; t.sandUp = false; } },
  mancira: { text: 'Inflicts 1 Poison stack (max 4) and +8 when below max HP', bonus: ({ u }) => (u.hp < u.maxHp ? 8 : 0), after: ({ t }) => { if (t.hp > 0) t.poison = Math.min(4, (t.poison ?? 0) + 1); } },
  airtype: { text: 'Compass Lock: pierces defense and deals +12 against enemies with 30+ attack', pierce: ({ t }) => t?.atk >= 30, bonus: ({ t }) => (t.atk >= 30 ? 12 : 0) },
  indiscriminate: { text: '1.3M Volts: +10 damage and splashes 7 to all other enemies here, then short-circuits (skips next turn)', bonus: () => 10, after: ({ u, t, foe, hit }) => { for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, 7); u.stunned = true; } },
  // Seventh roster batch.
  bombspark: { text: '+10 vs 80+ HP targets and blasts every other enemy there for 10', bonus: ({ t }) => (t.hp >= 80 ? 10 : 0), after: ({ t, foe, hit }) => { for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, 10); } },
  cavalrycharge: { text: '+4 per ally on your board and grants allies here +3 attack', bonus: ({ u, me }) => 4 * me.board.filter(x => x !== u).length, after: ({ u, me }) => { for (const x of me.board) if (x !== u && x.arena === u.arena) x.atk += 3; } },
  shadowstitch: { text: '+10 vs debuffed foes; binds target (1 turn) and prevents it from defending', bonus: ({ t }) => ((t.nailed || t.burn || t.poison || t.rooted || t.dazed || t.noDefend) ? 10 : 0), after: ({ t }) => { if (t.hp > 0) { t.rooted = Math.max(t.rooted ?? 0, 1); t.noDefend = true; } } },
  // Eighth roster batch.
  bayonetburst: { text: '+12 vs 100+ HP targets and shatters their guard and shield', bonus: ({ t }) => (t.hp >= 100 ? 12 : 0), after: ({ t }) => { t.defending = false; t.sandUp = false; } },
  waterslash: {
    text: 'Constant Flux: gains +6 ATK per attack (up to +24) and splashes all enemies here for 10 from 2+ stacks',
    bonus: ({ u }) => (u.flux ?? 0) * 6,
    after: ({ u, t, foe, hit }) => {
      u.flux = Math.min(4, (u.flux ?? 0) + 1);
      if (u.flux >= 2) for (const x of foe.board.filter(e => e !== t && e.arena === t.arena)) hit(foe, x, 10);
    },
  },
  rulerlight: { text: 'Grants allies in his arena +4 attack and +6 HP', after: ({ u, me }) => { for (const x of me.board) if (x !== u && x.arena === u.arena) { x.atk += 4; x.hp = Math.min(x.maxHp, x.hp + 6); } } },
});
Object.assign(defenses, {
  shadowstep: { text: 'Swaps arenas with an ally in another arena and avoids the hit once (else halves damage)', take: ({ t, owner, dealt }) => { const ally = owner.board.find(x => x !== t && x.arena !== t.arena); if (ally) { const a = t.arena; t.arena = ally.arena; ally.arena = a; if (!t.exchanged) { t.exchanged = true; return 0; } } return Math.ceil(dealt / 2); } },
  knighthonor: { text: 'Takes 10 less when alone; binds stronger attackers (1 turn) and reflects 10', take: ({ u, t, owner, dealt, attackers, hit }) => { if (u.atk > t.atk) { u.rooted = Math.max(u.rooted ?? 0, 1); hit(attackers, u, 10); } return owner.board.filter(x => x.arena === t.arena).length === 1 ? Math.max(0, dealt - 10) : dealt; } },
  dancer: { text: 'Takes 10 less damage and leaves the attacker off-balance (cannot defend next turn)', take: ({ u, dealt }) => { u.noDefend = true; return Math.max(0, dealt - 10); } },
  heavyplate: { text: 'Takes 10 less damage and heals himself and the weakest ally here by 8 if he survives', take: ({ t, owner, dealt }) => { const after = Math.max(0, dealt - 10); if (t.hp - after > 0) { t.hp = Math.min(t.maxHp, t.hp + 8); const ally = owner.board.filter(x => x !== t && x.arena === t.arena).sort((a, b) => a.hp - b.hp)[0]; if (ally) ally.hp = Math.min(ally.maxHp, ally.hp + 8); } return after; } },
  glovesguard: { text: 'Takes 12 less damage and reflects 12 debris damage if your Discard pile is not empty', take: ({ u, owner, dealt, attackers, hit }) => { if (owner.discard?.some(c => !c.token)) hit(attackers, u, 12); return Math.max(0, dealt - 12); } },
  umbrella: { text: 'Halves damage again, heals 6, and cleanses debuffs on himself and allies here', take: ({ t, owner, dealt }) => { t.hp = Math.min(t.maxHp, t.hp + 6); for (const x of owner.board) if (x.arena === t.arena) { x.burn = 0; x.poison = 0; x.rooted = 0; x.noDefend = false; x.dazed = false; x.nailed = false; } return Math.ceil(dealt / 2); } },
  scissors: { text: 'Takes 8 less damage, strips the attacker’s guard (no defend), and cuts wounded attackers for 10', take: ({ u, dealt, attackers, hit }) => { u.noDefend = true; if (u.hp < u.maxHp) hit(attackers, u, 10); return Math.max(0, dealt - 8); } },
  staffparry: { text: 'Takes 9 less vs R/SR, prevents attacker from defending next turn, and counters for 6', take: ({ u, dealt, attackers, hit }) => { u.noDefend = true; hit(attackers, u, 6); return u.rarity !== 'SSR' ? Math.max(0, dealt - 9) : dealt; } },
  kaijuhide: { text: 'Reduces damage by 12, regenerates 8 HP if he survives, and knocks attacker back for 6', take: ({ u, t, dealt, attackers, hit }) => { const after = Math.max(0, dealt - 12); if (t.hp - after > 0) t.hp = Math.min(t.maxHp, t.hp + 8); hit(attackers, u, 6); return after; } },
  spotter: { text: 'While an ally shares her arena, takes 10 less damage and Bakko mauls the attacker for 8', take: ({ u, t, owner, dealt, attackers, hit }) => { if (owner.board.some(x => x !== t && x.arena === t.arena)) { hit(attackers, u, 8); return Math.max(0, dealt - 10); } return dealt; } },
  suitshield: { text: 'Takes 12 less damage above half HP and shocks the attacker (cannot defend next turn)', take: ({ u, t, dealt }) => { u.noDefend = true; return t.hp * 2 > t.maxHp ? Math.max(0, dealt - 12) : dealt; } },
  flakvest: { text: 'Takes 7 less damage and blinds the attacker with a flare (cannot defend next turn)', take: ({ u, dealt }) => { u.noDefend = true; return Math.max(0, dealt - 7); } },
  blackwhip: { text: 'Takes 8 less damage, binds the attacker (1 turn), and charges Fa Jin', take: ({ u, t, dealt }) => { u.rooted = Math.max(u.rooted ?? 0, 1); t.fajin = true; return Math.max(0, dealt - 8); } },
  stungrenade: { text: 'Takes 10 less damage, blinds the attacker (cannot defend next turn), and blasts back for 8', take: ({ u, dealt, attackers, hit }) => { u.noDefend = true; hit(attackers, u, 8); return Math.max(0, dealt - 10); } },
  icebarrier: { text: 'Takes 10 less damage, freezes the attacker (no defend), and encases it in ice (Bound 1 turn)', take: ({ u, dealt }) => { u.noDefend = true; u.rooted = Math.max(u.rooted ?? 0, 1); return Math.max(0, dealt - 10); } },
  symbol: { text: 'Takes 12 less damage, heals allies here by 8, and reflects 8 against 30+ ATK attackers', take: ({ u, t, owner, dealt, attackers, hit }) => { for (const x of owner.board) if (x !== t && x.arena === t.arena) x.hp = Math.min(x.maxHp, x.hp + 8); if (u.atk >= 30) hit(attackers, u, 8); return Math.max(0, dealt - 12); } },
  floatdodge: { text: 'Takes 10 less below 60 HP, and slams heavy attackers (100+ max HP) for 10 and no defend', take: ({ u, t, dealt, attackers, hit }) => { if (u.maxHp >= 100) { u.noDefend = true; hit(attackers, u, 10); } return t.hp < 60 ? Math.max(0, dealt - 10) : dealt; } },
  // Fifth roster batch.
  futureeye: { text: 'Future Sight: takes 12 less damage and reflects 8; dodges completely if attacker is debuffed', take: ({ u, dealt, attackers, hit }) => { if (u.burn || u.poison || u.rooted || u.noDefend || u.dazed || u.nailed) return 0; hit(attackers, u, 8); return Math.max(0, dealt - 12); } },
  blitzparry: { text: 'Takes 10 less damage and counters same-arena attackers for 12', take: ({ u, t, dealt, attackers, hit }) => { if (u.arena === t.arena) hit(attackers, u, 12); return Math.max(0, dealt - 10); } },
  susanoo: { text: 'Susanoo: takes 14 less damage and scorches the attacker with 2 turns of Burn', take: ({ u, dealt }) => { if (u.hp > 0) u.burn = Math.max(u.burn ?? 0, 2); return Math.max(0, dealt - 14); } },
  illusionswap: { text: 'Kyoka Suigetsu: redirects the hit onto another enemy in the attacker’s arena (or halves damage)', take: ({ u, dealt, attackers, hit }) => { const dupe = attackers.board.find(x => x !== u && x.arena === u.arena); if (dupe) { hit(attackers, dupe, dealt); return 0; } return Math.ceil(dealt / 2); } },
  flexjoints: { text: 'Takes 8 less damage and leaps to another open arena if left below half HP', take: ({ t, owner, dealt }) => { const after = Math.max(0, dealt - 8); const rem = t.hp - after; if (rem > 0 && rem * 2 < t.maxHp) { const to = [0, 1, 2].find(a => a !== t.arena && owner.board.filter(x => x.arena === a).length < 4); if (to !== undefined) t.arena = to; } return after; } },
  // Sixth roster batch.
  rikaguard: { text: 'Rika Manifest: takes 12 less damage and heals the most wounded ally here by 12', take: ({ t, owner, dealt }) => { const ally = owner.board.filter(x => x !== t && x.arena === t.arena).sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0]; if (ally) ally.hp = Math.min(ally.maxHp, ally.hp + 12); return Math.max(0, dealt - 12); } },
  reinforce: { text: 'Reinforcement: takes 14 less damage and slams the attacker back for 8', take: ({ u, dealt, attackers, hit }) => { hit(attackers, u, 8); return Math.max(0, dealt - 14); } },
  clawparry: { text: 'Takes 8 less damage, poisons attacker (1 stack), and gains +4 attack', take: ({ u, t, dealt }) => { if (u.hp > 0) u.poison = Math.min(4, (u.poison ?? 0) + 1); t.atk += 4; return Math.max(0, dealt - 8); } },
  compassguard: { text: 'Takes 10 less damage and counters 30+ ATK attackers for 10', take: ({ u, dealt, attackers, hit }) => { if (u.atk >= 30) hit(attackers, u, 10); return Math.max(0, dealt - 10); } },
  humanbattery: { text: 'Takes 6 less damage and shocks attacker (cannot defend next turn)', take: ({ u, dealt }) => { u.noDefend = true; return Math.max(0, dealt - 6); } },
  // Seventh roster batch.
  fuseevade: { text: 'Takes 12 less damage, burns attacker (2 turns), and blasts back for 10', take: ({ u, dealt, attackers, hit }) => { if (u.hp > 0) u.burn = Math.max(u.burn ?? 0, 2); hit(attackers, u, 10); return Math.max(0, dealt - 12); } },
  commandstand: { text: 'Takes 12 less damage and heals allies here by 8', take: ({ t, owner, dealt }) => { for (const x of owner.board) if (x !== t && x.arena === t.arena) x.hp = Math.min(x.maxHp, x.hp + 8); return Math.max(0, dealt - 12); } },
  shadowneck: { text: 'Takes 10 less damage, binds attacker (1 turn), and reduces its attack by 5', take: ({ u, dealt }) => { u.rooted = Math.max(u.rooted ?? 0, 1); u.atk = Math.max(5, u.atk - 5); return Math.max(0, dealt - 10); } },
  // Eighth roster batch.
  futuresight: { text: 'RT-0001: avoids attacks from marked/debuffed foes, else takes 12 less and counters for 10', take: ({ u, dealt, attackers, hit }) => { if (u.nailed || u.noDefend || u.burn || u.poison || u.rooted) return 0; hit(attackers, u, 10); return Math.max(0, dealt - 12); } },
  deadcalm: {
    text: '11th Form: erases the first incoming hit completely (0 dmg) and stuns the attacker; takes 10 less after',
    take: ({ u, t, dealt }) => {
      if (!t.calmUsed) { t.calmUsed = true; u.stunned = true; return 0; }
      return Math.max(0, dealt - 10);
    },
  },
  brilliantlight: { text: 'Takes 14 less damage, shields the weakest ally here, and blasts attacker for 8', take: ({ u, t, owner, dealt, attackers, hit }) => { const ally = owner.board.filter(x => x !== t && x.arena === t.arena).sort((a, b) => a.hp - b.hp)[0]; if (ally) ally.sandUp = true; hit(attackers, u, 8); return Math.max(0, dealt - 14); } },
});
// Ninth roster batch.
Object.assign(attacks, {
  spellcycle: {
    text: 'Rotates three spells: Zoltraak pierces defense, Judradjim adds 8 and paralyzes (skips its next turn), Vollzanbel burns for 2 turns, strips guard and scorches 6 max HP',
    pierce: ({ u }) => (u.spell ?? 0) === 0,
    bonus: ({ u }) => ((u.spell ?? 0) === 1 ? 8 : 0),
    after: ({ u, t }) => {
      const spell = u.spell ?? 0;
      if (t.hp > 0) {
        if (spell === 1) t.stunned = true;
        if (spell === 2) { t.burn = Math.max(t.burn ?? 0, 2); t.defending = false; t.sandUp = false; t.maxHp = Math.max(20, t.maxHp - 6); t.hp = Math.min(t.hp, t.maxHp); }
      }
      u.spell = (spell + 1) % 3;
    },
  },
});
Object.assign(defenses, {
  hexward: {
    text: 'Layered hexagonal barrier: the first two hits on her each round are halved again',
    take: ({ t, dealt, s }) => {
      if (t.wardTurn !== s.turnNo) { t.wardTurn = s.turnNo; t.layers = 2; }
      if (t.layers > 0) { t.layers--; return Math.ceil(dealt / 2); }
      return dealt;
    },
  },
});
// Tenth roster batch.
Object.assign(attacks, {
  cellrupture: {
    text: 'Blood Infusion: poisons a surviving target (+1 stack, max 4); a target he kills rises as a Newborn Demon on his side (20 HP, 18 ATK, max 2)',
    after: ({ u, t, me, s }) => {
      if (t.hp > 0) { t.poison = Math.min(4, (t.poison ?? 0) + 1); return; }
      if (me.board.filter(x => x.characterId === 'newborn').length >= 2) return;
      const ar = [t.arena, u.arena, 0, 1, 2].find(a => me.board.filter(x => x.arena === a).length < 4);
      if (ar !== undefined) me.board.push({ id: 'muzan.newborn', characterId: 'newborn', name: 'Newborn Demon', anime: 'ds', element: 'Volt', rarity: 'R', hp: 20, maxHp: 20, atk: 18, uid: s.nextUid++, arena: ar, used: true, defending: false, token: true });
    },
  },
});
Object.assign(defenses, {
  adaptation: {
    text: 'Adaptive Flesh: every hit teaches his body, so each hit he takes while defending hurts 3 less than the last (max 15 less). Inferno attackers (sunlight) still deal +10',
    take: ({ u, t, dealt }) => {
      const n = t.adapt ?? 0; t.adapt = Math.min(5, n + 1);
      return Math.max(0, dealt + (u.element === 'Inferno' ? 10 : 0) - 3 * n);
    },
  },
});
// Eleventh roster batch.
Object.assign(attacks, {
  prominence: {
    text: 'Flashfire Fist builds Heat: +3 attack per Heat (max 3). With 3 Heat the attack becomes Prominence Burn: every enemy in the target’s arena takes 10 and burns for 2 turns, but his body overheats (he takes 12) and Heat resets',
    bonus: ({ u }) => 3 * Math.min(3, u.heat ?? 0),
    after: ({ u, t, me, foe, hit }) => {
      if ((u.heat ?? 0) >= 3) {
        for (const x of foe.board.filter(e => e.arena === t.arena)) { hit(foe, x, 10); x.burn = Math.max(x.burn ?? 0, 2); }
        u.heat = 0; hit(me, u, 12);
      } else u.heat = (u.heat ?? 0) + 1;
    },
  },
});
Object.assign(defenses, {
  flamewall: {
    text: 'Flame wall: takes 8 less damage and sets the attacker on fire (1-turn Burn)',
    take: ({ u, dealt }) => { u.burn = Math.max(u.burn ?? 0, 1); return Math.max(0, dealt - 8); },
  },
});
// Twelfth roster batch.
Object.assign(attacks, {
  leafcombo: {
    text: 'Consecutive Normal Hits: +5 attack for each earlier hit on the same target in a row (max +15); the chain breaks when he switches target or the target falls',
    bonus: ({ u, t }) => (u.comboOn === t.uid ? 5 * Math.min(3, u.combo ?? 0) : 0),
    after: ({ u, t }) => {
      if (t.hp <= 0) { u.combo = 0; u.comboOn = null; return; }
      if (u.comboOn === t.uid) u.combo = (u.combo ?? 0) + 1; else { u.comboOn = t.uid; u.combo = 1; }
    },
  },
  rapidzoltraak: {
    text: 'Rapid-fire Zoltraak: a quick second shot for half her attack at the target (or another enemy here if it fell); her shots ignore defense while Frieren is on your board',
    pierce: ({ me }) => me.board.some(x => x.characterId === 'frieren'),
    after: ({ u, t, foe, hit }) => {
      const x = t.hp > 0 ? t : foe.board.find(e => e !== t && e.arena === u.arena);
      if (x) hit(foe, x, Math.ceil(u.atk / 2));
    },
  },
});
Object.assign(defenses, {
  weights: {
    text: 'Takes 6 less damage. The first time he is hit while defending he drops his training weights: +8 attack for good',
    take: ({ t, dealt }) => { if (!t.weightsOff) { t.weightsOff = true; t.atk += 8; } return Math.max(0, dealt - 6); },
  },
  mageward: {
    text: 'Concentrated barrier: absorbs the first 14 damage of each round, then only 4',
    take: ({ t, dealt, s }) => {
      if (t.wardRound !== s.turnNo) { t.wardRound = s.turnNo; t.wardLeft = 14; }
      const soak = Math.min(dealt, t.wardLeft); t.wardLeft -= soak;
      return Math.max(0, dealt - soak - (dealt > soak ? 4 : 0));
    },
  },
});
// Thirteenth roster batch.
Object.assign(attacks, {
  eisenaxe: {
    text: 'Eisen’s Axe: +10 against a defending target (before its guard halves it) and the swing shatters any shield on it',
    bonus: ({ t }) => (t.defending ? 10 : 0),
    after: ({ t }) => { t.sandUp = false; },
  },
  ratio: {
    text: 'Ratio Technique: strikes the 7:3 weak point, +10 against enemies at 70% HP or more',
    bonus: ({ t }) => (t.hp * 10 >= t.maxHp * 7 ? 10 : 0),
  },
});
Object.assign(attacks, {
  swayinglove: {
    text: 'Swaying Love: her ribbon blade sweeps the whole arena. The target takes the full hit; every other enemy here takes a fifth of her attack and is tangled (-3 attack)',
    after: ({ u, t, foe, hit }) => {
      for (const x of [...foe.board.filter(e => e !== t && e.arena === t.arena)]) { hit(foe, x, Math.ceil(u.atk / 5)); x.atk = Math.max(5, x.atk - 3); }
    },
  },
});
Object.assign(defenses, {
  whipcoil: {
    text: 'Ribbon Blade Guard: takes 6 less damage and the blade coils around the attacker: it cannot move or hit the Core until the end of its next turn',
    take: ({ u, dealt }) => { u.rooted = Math.max(u.rooted ?? 0, 2); return Math.max(0, dealt - 6); },
  },
  trembling: {
    text: 'Trembling guard: takes 6 less damage, but 14 less once he is below half HP',
    take: ({ t, dealt }) => Math.max(0, dealt - (t.hp * 2 < t.maxHp ? 14 : 6)),
  },
  overtimeguard: {
    text: 'Overtime guard: takes 6 less damage, 12 less once he is working overtime',
    take: ({ t, dealt }) => Math.max(0, dealt - ((t.hours ?? 0) >= 3 ? 12 : 6)),
  },
});
// Fourteenth roster batch.
Object.assign(attacks, {
  pachinko: {
    text: 'Pachinko Strike: +3 damage for each stored Spin (max +9)',
    bonus: ({ u }) => 3 * Math.min(3, u.spins ?? 0),
  },
});
Object.assign(defenses, {
  luckyguard: {
    text: 'Lucky Guard: takes 8 less damage; during a Jackpot every hit is halved again',
    take: ({ t, dealt }) => { const d = Math.max(0, dealt - 8); return (t.jackpot ?? 0) > 0 ? Math.ceil(d / 2) : d; },
  },
});
// Sixteenth roster batch: Choso (JJK SR) and Byakuya Kuchiki (Bleach SR).
Object.assign(attacks, {
  piercingblood: {
    text: 'Piercing Blood: +6 damage, and it ignores defense against enemies at 60% HP or less',
    bonus: () => 6,
    pierce: ({ t }) => t.hp * 10 <= t.maxHp * 6,
  },
  senbonzakura: {
    text: 'Senbonzakura: the target takes the full hit and a storm of petals cuts every other enemy in the arena for 6',
    after: ({ u, t, foe, hit }) => { for (const x of [...foe.board]) if (x !== t && x.arena === u.arena) hit(foe, x, 6); },
  },
});
Object.assign(defenses, {
  bloodarmor: {
    text: 'Blood Armor: takes 7 less damage, the blood spikes cut the attacker for 4, and the next hit on Eso, Kechizu and Yuji beside him is halved',
    take: ({ u, t, dealt, attackers, hit, owner }) => {
      hit(attackers, u, 4);
      for (const x of owner.board) if (x !== t && x.arena === t.arena && ['eso', 'kechizu', 'yuji'].includes(x.characterId)) x.sandUp = true;
      return Math.max(0, dealt - 7);
    },
  },
  flashstep: {
    text: 'Flash Step guard: takes 8 less damage and the petals shred the attacker: it loses 4 attack',
    take: ({ u, dealt }) => { u.atk = Math.max(5, u.atk - 4); return Math.max(0, dealt - 8); },
  },
});
// Seventeenth roster batch: Kobeni (Chainsaw Man R) and Himeno (Chainsaw Man SR).
Object.assign(attacks, {
  panicswing: { text: 'Panicked Swing: +10 damage while she is below max HP', bonus: ({ u }) => (u.hp < u.maxHp ? 10 : 0) },
  ghostarm: {
    text: 'Ghost Devil’s Arm: full hit on the target, and the invisible arm hits the weakest enemy in another arena for 8',
    after: ({ u, foe, hit }) => { const x = foe.board.filter(e => e.arena !== u.arena).sort((a, b) => a.hp - b.hp)[0]; if (x) hit(foe, x, 8); },
  },
});
Object.assign(defenses, {
  frantic: {
    text: 'Frantic Dodge: the first hit each round misses completely, later hits are cut by 6',
    take: ({ t, dealt, s }) => { if (t.dodgeRound !== s.turnNo) { t.dodgeRound = s.turnNo; return 0; } return Math.max(0, dealt - 6); },
  },
  ghostveil: {
    text: 'Ghost Veil: takes 6 less damage and the ghost’s touch mends her for 6',
    take: ({ t, dealt }) => { t.hp = Math.min(t.maxHp, t.hp + 6); return Math.max(0, dealt - 6); },
  },
});
// Eighteenth roster batch: Himmel (Frieren SSR).
Object.assign(attacks, {
  heroblade: {
    text: 'Hero’s Sword Slash: +8 damage when the target is the strongest enemy in its arena',
    bonus: ({ t, foe }) => (foe.board.filter(e => e.arena === t.arena).every(e => e.atk <= t.atk) ? 8 : 0),
  },
});
Object.assign(defenses, {
  heroshield: {
    text: 'Hero’s Guard: takes 8 less damage and every ally beside him is shielded (next hit halved)',
    take: ({ t, dealt, owner }) => { for (const x of owner.board) if (x !== t && x.arena === t.arena) x.sandUp = true; return Math.max(0, dealt - 8); },
  },
});
// Nineteenth roster batch: Uryu Ishida (Bleach R), Jean Kirstein (AOT R), Toji Fushiguro (JJK SSR), Baek Yoonho (Solo Leveling SR).
Object.assign(attacks, {
  heiligpfeil: {
    text: 'Heilig Pfeil: +3 damage, and the sacred arrow ignores the guard of a defending target',
    bonus: () => 3,
    pierce: ({ t }) => !!t.defending,
  },
  odmslash: {
    text: 'ODM Gear Slash: after the hit he swings round for a second cut on the same target worth a third of his attack',
    after: ({ u, t, foe, hit }) => { if (t.hp > 0) hit(foe, t, Math.ceil(u.atk / 3)); },
  },
});
Object.assign(defenses, {
  blutvene: {
    text: 'Blut Vene Anima: takes 5 less damage and the reishi burn makes the attacker lose 3 attack',
    take: ({ u, dealt }) => { u.atk = Math.max(5, u.atk - 3); return Math.max(0, dealt - 5); },
  },
  ranksguard: {
    text: 'Cadet Formation: takes 3 less damage for each ally beside him (max 9 less)',
    take: ({ t, dealt, owner }) => Math.max(0, dealt - 3 * Math.min(3, owner.board.filter(x => x !== t && x.arena === t.arena).length)),
  },
});
// Redesign of Toji and Baek (owner feedback: "not special").
Object.assign(attacks, {
  armory: {
    text: 'Stomach Armory: he pulls a new weapon from the Worm Curse each attack, in order. Inverted Spear of Heaven ignores defense and cancels the shield; Playful Cloud adds 6 and its tail sweeps another enemy here for 8; Chain of a Thousand Miles binds the target (cannot move or hit the Core) and cuts its attack by 5',
    pierce: ({ u }) => (u.weapon ?? 0) === 0,
    bonus: ({ u }) => ((u.weapon ?? 0) === 1 ? 6 : 0),
    after: ({ u, t, foe, hit }) => {
      const w = u.weapon ?? 0;
      if (w === 0) t.sandUp = false;
      if (w === 1) { const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 8); }
      if (w === 2 && t.hp > 0) { t.rooted = Math.max(t.rooted ?? 0, 2); t.atk = Math.max(5, t.atk - 5); }
      u.weapon = (w + 1) % 3;
    },
  },
  packhunt: {
    text: 'Pack Hunt: +6 damage, and while the White Tiger stands in his arena it pounces on the same target for 10 more',
    bonus: () => 6,
    after: ({ u, t, me, foe, hit }) => {
      if (t.hp > 0 && me.board.some(x => x.characterId === 'tigerspirit' && x.arena === u.arena)) hit(foe, t, 10);
    },
  },
});
Object.assign(defenses, {
  unseen: {
    text: 'Unseen by Curses: the first hit each round from a fighter with more attack than him misses completely (he is gone before the technique lands); every other hit is cut by 6 and he answers with a counter for 8',
    take: ({ u, t, dealt, attackers, hit, s }) => {
      if (u.atk > t.atk && t.dodgeRound !== s.turnNo) { t.dodgeRound = s.turnNo; return 0; }
      hit(attackers, u, 8);
      return Math.max(0, dealt - 6);
    },
  },
  tigerbond: {
    text: 'Tiger Bond: takes 5 less damage, and while the White Tiger stands beside him it takes half of the blow instead',
    take: ({ t, dealt, owner, hit }) => {
      const d = Math.max(0, dealt - 5);
      const tiger = owner.board.find(x => x.characterId === 'tigerspirit' && x.arena === t.arena);
      if (!tiger || !d) return d;
      const share = Math.ceil(d / 2); hit(owner, tiger, share);
      return d - share;
    },
  },
});
// Twentieth roster batch: Hinata Hyuga (Naruto R) and Dabi (MHA SR).
Object.assign(attacks, {
  palms: {
    text: 'Gentle Fist: after the hit, three more palm strikes of a fifth of her attack each land on the same target and ignore its guard, and the closed tenketsu cost it 3 attack',
    after: ({ u, t, foe, hit }) => {
      for (let i = 0; i < 3; i++) if (t.hp > 0) hit(foe, t, Math.ceil(u.atk / 5));
      if (t.hp > 0) t.atk = Math.max(5, t.atk - 3);
    },
  },
  blueflame: {
    text: 'Blue Flames: +8 damage against a target that is already burning, then the target burns for 2 turns. The flames scorch Dabi himself for 4',
    bonus: ({ t }) => ((t.burn ?? 0) > 0 ? 8 : 0),
    after: ({ u, t, me, hit }) => { if (t.hp > 0) t.burn = Math.max(t.burn ?? 0, 2); hit(me, u, 4); },
  },
});
Object.assign(defenses, {
  kaiten: {
    text: 'Eight Trigrams Revolving Heaven: the first hit each round is turned aside completely and half of its force hits the attacker; later hits are cut by 4',
    take: ({ u, t, dealt, attackers, hit, s }) => {
      if (t.dodgeRound !== s.turnNo) { t.dodgeRound = s.turnNo; hit(attackers, u, Math.ceil(dealt / 2)); return 0; }
      return Math.max(0, dealt - 4);
    },
  },
  cinderveil: {
    text: 'Cinder Veil: takes 5 less damage and the attacker catches fire for 2 turns',
    take: ({ u, dealt }) => { u.burn = Math.max(u.burn ?? 0, 2); return Math.max(0, dealt - 5); },
  },
});
// Twenty-first roster batch: Minato Namikaze (Naruto SSR), Hange Zoe (AOT SR) and Eisen (Frieren R).
Object.assign(attacks, {
  tripronged: {
    text: 'Tri-Pronged Kunai: every hit leaves a Flying Thunder God kunai in the target, and it stays on that enemy wherever it goes. +6 damage against a target that already carries one (the Rasengan lands from behind)',
    bonus: ({ t }) => (t.kunai ? 6 : 0),
    after: ({ t }) => { t.kunai = true; },
  },
  thunderspear: {
    text: 'Thunder Spear: a normal hit, and if the target survives a Thunder Spear sticks to it. At the start of its owner’s next turn it explodes: 60% of her attack to the target and half of that to every other fighter in its arena',
    after: ({ u, t }) => { if (t.hp > 0) t.spear = (t.spear ?? 0) + Math.ceil(u.atk * 0.6); },
  },
  heavychop: {
    text: 'Dwarf’s Heavy Chop: +7 damage against a defending target, which also loses its guard',
    bonus: ({ t }) => (t.defending ? 7 : 0),
    after: ({ t }) => { t.defending = false; },
  },
});
Object.assign(defenses, {
  kunaiswap: {
    text: 'Marked Kunai Swap: the first hit each round misses completely if an enemy carrying his kunai stands in another arena with room for him: he swaps places with the kunai and appears there. Every other hit is cut by 8',
    take: ({ t, dealt, owner, attackers, s }) => {
      if (t.dodgeRound !== s.turnNo) {
        const to = attackers.board.filter(x => x.kunai && x.arena !== t.arena).map(x => x.arena)
          .find(a => owner.board.filter(y => y.arena === a).length < 4);
        if (to !== undefined) { t.dodgeRound = s.turnNo; t.arena = to; return 0; }
      }
      return Math.max(0, dealt - 8);
    },
  },
  spearcounter: {
    text: 'Thunder Spear Trap: takes 6 less damage and a Thunder Spear sticks to the attacker (10 damage at the start of its next turn, half of that to its neighbors)',
    take: ({ u, dealt }) => { u.spear = (u.spear ?? 0) + 10; return Math.max(0, dealt - 6); },
  },
  veteranstand: {
    text: 'Veteran’s Stand: takes 7 less damage, or 12 less while Stark stands beside him',
    take: ({ t, dealt, owner }) => Math.max(0, dealt - (owner.board.some(x => x.characterId === 'stark' && x.arena === t.arena) ? 12 : 7)),
  },
});
Object.assign(attacks, {
  tengai: { text: 'Calls a meteor onto the target’s arena. It lands at the start of his next turn: 14 to every enemy there (22 with Perfect Susanoo)', after: ({ u, t }) => { if (u.meteor == null) u.meteor = t.arena; } },
  cero: { text: 'Cero Oscuras: +12 against enemies with more current HP than him', bonus: ({ u, t }) => (t.hp > u.hp ? 12 : 0) },
});
Object.assign(defenses, {
  gunbai: { text: 'Preta Path: absorbs half the hit and steals 5 attack from the attacker (up to 2 times)', take: ({ u, t, dealt }) => {
    const taken = Math.ceil(dealt / 2);
    if ((t.stolen ?? 0) < 2) { t.stolen = (t.stolen ?? 0) + 1; u.atk = Math.max(5, u.atk - 5); t.atk += 5; } return taken; } },
  hierro: { text: 'Hierro: no single hit deals more than 20', take: ({ dealt }) => Math.min(20, dealt) },
});
// Rework of eight early characters (Build 23).
Object.assign(attacks, {
  napecut: { text: 'Nape Cut: +8 against a wounded enemy; below 60% HP its nape is exposed and the cut ignores its guard', bonus: ({ t }) => (t.hp < t.maxHp ? 8 : 0), pierce: ({ t }) => t.hp * 10 < t.maxHp * 6 },
  nailhammer: { text: 'Straw Doll Technique: drives a Nail into the target (max 3). Each Nail adds 4 damage to every later hit on it', bonus: ({ t }) => 4 * (t.nails ?? 0), after: ({ t }) => { if (t.hp > 0) { t.nails = Math.min(3, (t.nails ?? 0) + 1); t.nailed = true; } } },
  playfulcloud: { text: 'Playful Cloud: +10 against enemies with more max HP. Once Heavenly Restriction awakens, the polearm sweeps another enemy here for 10', bonus: ({ u, t }) => (t.maxHp > u.maxHp ? 10 : 0), after: ({ u, t, foe, hit }) => { if (!u.awakened) return; const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, 10); } },
  revving: { text: 'Chainsaw Revving: +4 for each enemy in the target’s arena. In Chainsaw Man form the blades saw through every other enemy there for 30% of his attack', bonus: ({ t, foe }) => 4 * (foe?.board.filter(x => x.arena === t.arena).length ?? 0), after: ({ u, t, foe, hit }) => { if (u.cm) for (const x of [...foe.board].filter(e => e !== t && e.arena === t.arena)) hit(foe, x, Math.ceil(u.atk * 0.3)); } },
  obey: { text: 'Control Devil: the target is Dominated: it strikes another enemy beside it for half its attack and cannot defend. If it falls later, Makima raises it as a puppet', after: ({ t, foe, hit }) => { if (t.hp <= 0) return; t.dominated = true; t.noDefend = true; const x = foe.board.find(e => e !== t && e.arena === t.arena); if (x) hit(foe, x, Math.ceil(t.atk / 2)); } },
  numbersaxe: { text: 'Numbers Weapon 4: releases all the energy her suit stored as extra damage, shatters the target’s guard and cleaves another enemy here for 8 plus half the released energy', bonus: ({ u }) => u.stored ?? 0, after: ({ u, t, foe, hit }) => { const e = u.stored ?? 0; u.stored = 0; t.defending = false; const x = foe.board.find(o => o !== t && o.arena === t.arena); if (x) hit(foe, x, 8 + Math.floor(e / 2)); } },
  cursenail: { text: 'Curse Devil’s Nail: Aki pays 6 max HP of lifespan (never below 40). The target is Cursed: it takes 16 (28 if it has 100+ max HP) at the start of its next turn', after: ({ u, t }) => { if (t.hp <= 0 || u.maxHp <= 40) return; u.maxHp -= 6; u.hp = Math.min(u.hp, u.maxHp); t.cursed = Math.max(t.cursed ?? 0, t.maxHp >= 100 ? 28 : 16); } },
});
Object.assign(defenses, {
  vessel: { text: 'Sukuna’s Vessel: takes 10 less damage. Once, a fatal blow is undone by Sukuna’s reverse technique: he survives with 20 HP', take: ({ t, dealt }) => { const d = Math.max(0, dealt - 10); if (d >= t.hp && !t.sukunaSaved) { t.sukunaSaved = true; t.hp = d + 20; } return d; } },
  odmparry: { text: 'ODM Parry: takes 14 less damage and her counter-slash cuts the attacker for 8', take: ({ u, dealt, attackers, hit }) => { hit(attackers, u, 8); return Math.max(0, dealt - 14); } },
  strawdoll: { text: 'Resonance Curse: the attacker feels the blow: it takes 8 and gets a Nail of its own', take: ({ u, dealt, attackers, hit }) => { u.nails = Math.min(3, (u.nails ?? 0) + 1); u.nailed = true; hit(attackers, u, 8); return dealt; } },
  heavenlyspeed: { text: 'Heavenly Speed: attackers with 28 attack or less cannot touch her. Once awakened the limit is 35 and stronger blows are cut by 12', take: ({ u, t, dealt }) => (u.atk <= (t.awakened ? 35 : 28) ? 0 : (t.awakened ? Math.max(0, dealt - 12) : dealt)) },
  sawguard: { text: 'Chainsaw Arms: blocks 8 damage. In Chainsaw Man form the spinning blades also cut the attacker for 10', take: ({ u, t, dealt, attackers, hit }) => { if (t.cm) hit(attackers, u, 10); return Math.max(0, dealt - 8); } },
  pmcontract: { text: 'Prime Minister’s Contract: half of the damage is dealt instead to the weakest other enemy of the attacker’s side, anywhere', take: ({ u, dealt, attackers, hit }) => { const x = attackers.board.filter(e => e !== u).sort((a, b) => a.hp - b.hp)[0]; if (!x) return dealt; const moved = Math.floor(dealt / 2); hit(attackers, x, moved); return dealt - moved; } },
  suitcapacitor: { text: '94% Combat Suit: absorbs up to 12 damage from every blow and stores it (max 24) for her next axe swing', take: ({ t, dealt }) => { const ab = Math.min(12, dealt); t.stored = Math.min(24, (t.stored ?? 0) + ab); return dealt - ab; } },
  foresight: { text: 'Future Devil’s Eye: the first blow each round is seen coming: no damage, and Aki counters for 10. Later blows take 12 less', take: ({ u, t, dealt, attackers, hit }) => { if (!t.foresaw) { t.foresaw = true; hit(attackers, u, 10); return 0; } return Math.max(0, dealt - 12); } },
});
// Pain, Urahara, Mahito, Toga.
Object.assign(attacks, {
  banshotenin: { text: 'Bansho Ten’in: strikes any arena; a surviving target is dragged into his arena if there is room', after: ({ u, t, foe }) => { if (t.hp > 0 && t.arena !== u.arena && foe.board.filter(x => x.arena === u.arena).length < 4) t.arena = u.arena; } },
  benihime: { text: 'Nake, Benihime: +8 against a bound enemy, and binds the target (no moving or Core attacks on its next turn)', bonus: ({ t }) => (t.rooted > 0 ? 8 : 0), after: ({ t }) => { if (t.hp > 0) t.rooted = Math.max(t.rooted ?? 0, 1); } },
  idletouch: { text: 'Idle Transfiguration: the target loses 10 max HP for good. The third touch on the same enemy twists its body for 30 more', after: ({ t, foe, hit }) => {
    if (t.hp <= 0) return; t.maxHp = Math.max(1, t.maxHp - 10); t.hp = Math.min(t.hp, t.maxHp); t.souls = (t.souls ?? 0) + 1;
    if (t.souls >= 3) { t.souls = 0; hit(foe, t, 30); } } },
  bloodneedle: { text: 'Blood Needle: drinks the target’s blood; at the start of her next turn she transforms into it', after: ({ u, t }) => { if (!t.token) u.blood = { name: t.name, atk: t.atk, style: t.atkStyle }; } },
});
Object.assign(defenses, {
  shinratensei: { text: 'Shinra Tensei: takes half damage and blows the attacker into another arena', take: ({ u, dealt, attackers }) => {
    const to = [1, 2].map(n => (u.arena + n) % 3).find(a => attackers.board.filter(x => x.arena === a).length < 4);
    if (to !== undefined) u.arena = to; return Math.ceil(dealt / 2); } },
  bloodmist: { text: 'Blood Mist Shield: takes 14 less and leaves a trap in his arena', take: ({ t, dealt, s }) => { layTrap(s, t, t.arena); return Math.max(0, dealt - 14); } },
  soulshape: { text: 'Soul Reshaping: takes 10 less and heals 8. Yuji can touch his soul: his hits land in full', take: ({ u, t, dealt }) => {
    if (u.characterId === 'yuji') return dealt; t.hp = Math.min(t.maxHp, t.hp + 8); return Math.max(0, dealt - 10); } },
  camouflage: { text: 'Camouflage: once a round the attacker is fooled and strikes its own weakest ally (with no ally: half damage)', take: ({ u, t, dealt, attackers, hit }) => {
    if (t.fooled) return dealt; t.fooled = true;
    const x = attackers.board.filter(e => e !== u).sort((a, b) => a.hp - b.hp)[0];
    if (!x) return Math.ceil(dealt / 2); hit(attackers, x, dealt); return 0; } },
});
// Obito, Zeke, Shigaraki.
Object.assign(attacks, {
  kamuivortex: { text: 'Kamui: every second attack swallows a surviving target into another dimension: it misses its next turn, then returns', after: ({ u, t, foe, s }) => {
    u.kamui = (u.kamui ?? 0) + 1;
    if (t.hp <= 0 || !foe.board.includes(t) || (!u.unmasked && u.kamui % 2 !== 0)) return;
    foe.board.splice(foe.board.indexOf(t), 1); (s.void ??= []).push({ owner: s.players.indexOf(foe), unit: t }); } },
  rockbarrage: { text: 'Rock Barrage: also hits one enemy in each other arena for 6', after: ({ t, foe, hit }) => {
    for (const a of [0, 1, 2]) { if (a === t.arena) continue; const x = foe.board.filter(e => e.arena === a).sort((p, q) => p.hp - q.hp)[0]; if (x) hit(foe, x, 6); } } },
  decaytouch: { text: 'Decay: adds a Decay stack (max 3). Each turn a stack deals 5, and the rot spreads to one more enemy in that arena', after: ({ t }) => { if (t.hp > 0) t.decay = Math.min(3, (t.decay ?? 0) + 1); } },
});
Object.assign(defenses, {
  izanagi: { text: 'Izanagi: once per match, a fatal blow becomes an illusion: he returns to full HP but loses 6 attack', take: ({ t, dealt }) => {
    if (dealt < t.hp || t.izanagi) return dealt; t.izanagi = true; t.hp = t.maxHp; t.atk = Math.max(5, t.atk - 6); return 0; } },
  beasthide: { text: 'Beast Hide: never takes more than 18 from one attack. Levi cuts through it', take: ({ u, dealt }) => (u.characterId === 'levi' ? dealt : Math.min(18, dealt)) },
  fatherhand: { text: 'Father’s Hand: takes 8 less and the attacker starts to Decay', take: ({ u, dealt }) => { u.decay = Math.min(3, (u.decay ?? 0) + 1); return Math.max(0, dealt - 8); } },
});
