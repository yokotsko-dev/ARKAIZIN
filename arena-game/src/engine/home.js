import { addClones } from './abilities.js';
// Home-arena ability: unit.home = [trigger, effect, amount]. Works only in the unit's own anime arena.
export function fire(s, owner, unit, trigger, hit) {
  const [when, effect, n] = unit.home ?? [];
  if (when !== trigger || unit.hp <= 0 || s.arenas[unit.arena].anime !== unit.anime) return;
  const foe = s.players[1 - s.players.indexOf(owner)];
  const here = p => p.board.filter(x => x.arena === unit.arena);
  const heal = x => { x.hp = Math.min(x.maxHp, x.hp + n); };
  const otherArena = (p, from) => [0, 1, 2].find(a => a !== from && p.board.filter(x => x.arena === a).length < 4);
  ({ heal: () => heal(unit), mend: () => here(owner).forEach(heal),
    power: () => { unit.atk += n; }, rally: () => here(owner).forEach(x => { x.atk += n; }),
    blast: () => here(foe).forEach(x => hit(foe, x, n)), weaken: () => here(foe).forEach(x => { x.atk = Math.max(5, x.atk - n); }),
    armor: () => { unit.maxHp += n; unit.hp += n; },
    swap: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; const to = t && (t.arena + 1) % 3;
      if (t && foe.board.filter(x => x.arena === to).length < 4) t.arena = to; },
    transform: () => { unit.atk += n; unit.maxHp += n; unit.hp += n; },
    hollow: () => { if (unit.hp * 2 < unit.maxHp) { unit.atk += n; heal(unit); } },
    stun: () => { const t = here(foe).sort((a, b) => a.hp - b.hp)[0]; if (t) t.stunned = true; },
    leech: () => { const t = here(foe).sort((a, b) => a.hp - b.hp)[0]; if (t) { hit(foe, t, n); heal(unit); } },
    clone: () => { here(owner).forEach(x => { if (x !== unit) x.atk += n; }); heal(unit); },
    ward: () => { unit.defending = true; },
    mimic: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; if (t && t.atk > unit.atk) unit.atk += Math.min(n, t.atk - unit.atk); },
    draw: () => { if (owner.deck.length && owner.hand.length < 7) owner.hand.push(owner.deck.shift()); },
    // Creative home effects for the 4 added anime
    moon: () => { unit.moon = (unit.moon ?? 0) + 1; if (unit.moon === n) here(foe).sort((a, b) => b.atk - a.atk).slice(0, 2).forEach(x => { x.stunned = true; }); },
    reclone: () => addClones(s, owner, unit, n),
    shadow: () => {
      if (here(owner).length < 4) owner.board.push({ id: 'shadow.soldier', characterId: 'shadow', name: 'Shadow Soldier', anime: 'sl', element: 'Aqua', rarity: 'R', hp: 25, maxHp: 25, atk: 18, uid: s.nextUid++, arena: unit.arena, used: true, defending: false, token: true });
    },
    beru: () => {
      if (!unit.beru && here(owner).length < 4) {
        unit.beru = true;
        owner.board.push({ id: 'shadow.beru', characterId: 'beru', name: 'Beru (Shadow)', anime: 'sl', element: 'Inferno', rarity: 'SR', hp: 40, maxHp: 40, atk: 24, uid: s.nextUid++, arena: unit.arena, used: true, defending: false, token: true });
      } else if (!unit.beruAction) { unit.beruAction = true; s.actions += n; }
    },
    duel: () => {
      const t = foe.board.filter(x => x.arena !== unit.arena).sort((a, b) => b.atk - a.atk)[0];
      if (t && here(foe).length < 4) t.arena = unit.arena;
    },
    redeploy: () => {
      const to = otherArena(owner, unit.arena);
      if (to !== undefined) unit.arena = to;
    },
    star: () => { if (s.plays < 6) s.plays += n; },
    recycle: () => {
      const fallen = [...owner.discard].filter(c => !c.token).sort((a, b) => b.atk - a.atk)[0];
      if (fallen && owner.hand.length < 7) {
        owner.discard.splice(owner.discard.indexOf(fallen), 1);
        owner.hand.push({ ...fallen, hp: fallen.maxHp, used: false, defending: false });
      }
    },
    rescue: () => {
      const ally = owner.board.filter(x => x.arena !== unit.arena).sort((a, b) => a.hp - b.hp)[0];
      if (ally && here(owner).length < 4) { ally.arena = unit.arena; ally.hp = Math.min(ally.maxHp, ally.hp + n); }
    },
    sever: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; if (t) t.atk = Math.max(5, Math.ceil(t.atk / 2)); },
    suppress: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; if (t) t.rooted = Math.max(t.rooted ?? 0, n); },
    shockwave: () => { foe.core = Math.max(0, foe.core - n); if (foe.core === 0) s.winner = s.players.indexOf(owner); },
    snipe: () => { const t = [...foe.board].sort((a, b) => a.hp - b.hp)[0]; if (t) hit(foe, t, n); },
    airstrike: () => here(foe).forEach(x => hit(foe, x, n)),
    salvo: () => { for (const ar of [0, 1, 2]) { const t = foe.board.filter(x => x.arena === ar).sort((a, b) => a.hp - b.hp)[0]; if (t) hit(foe, t, n); } },
    overdrive: () => { if (!unit.overdriven) { unit.overdriven = true; s.actions += n; } },
    detonate: () => { here(foe).forEach(x => hit(foe, x, n)); foe.core = Math.max(0, foe.core - 10); if (foe.core === 0) s.winner = s.players.indexOf(owner); },
    frostburn: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.burn = Math.max(t.burn ?? 0, 2); t.noDefend = true; } },
    pillar: () => { owner.board.forEach(x => { x.hp = Math.min(x.maxHp, x.hp + n); x.atk += 3; }); },
    carry: () => {
      const ally = owner.board.filter(x => x !== unit && x.arena !== unit.arena).sort((a, b) => b.atk - a.atk)[0];
      if (ally && here(owner).length < 4) ally.arena = unit.arena;
    },
    konbite: () => { const t = foe.board.filter(x => x.arena !== unit.arena).sort((a, b) => a.hp - b.hp)[0]; if (t) hit(foe, t, n); },
    blitz: () => { if (!unit.blitzed) { unit.blitzed = true; unit.refreshAction = true; s.actions += n; } },
    sharingan: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; if (t) { if (t.atk > unit.atk) unit.atk += Math.min(n, t.atk - unit.atk); t.noDefend = true; } },
    hypnosis: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; if (t) { t.stunned = true; t.atk = Math.max(5, t.atk - 5); } },
    boarfury: () => { if (unit.hp < unit.maxHp) unit.atk += n; },
    rika: () => {
      if (here(owner).length < 4) owner.board.push({ id: 'rika.curse', characterId: 'rika', name: 'Rika (Queen of Curses)', anime: 'jjk', element: 'Terra', rarity: 'SR', hp: 36, maxHp: 36, atk: 22, uid: s.nextUid++, arena: unit.arena, used: true, defending: false, token: true });
      else owner.board.forEach(x => { x.hp = Math.min(x.maxHp, x.hp + 15); });
    },
    goliath: () => { unit.maxHp += n; unit.hp += n; unit.atk += 4; },
    neurotoxin: () => { const t = here(foe).sort((a, b) => b.hp - a.hp)[0]; if (t) { t.poison = Math.min(4, (t.poison ?? 0) + n); t.noDefend = true; } },
    compass: () => { heal(unit); here(foe).forEach(x => hit(foe, x, n)); },
    discharge: () => { here(foe).forEach(x => hit(foe, x, n)); },
    bombard: () => { here(foe).forEach(x => hit(foe, x, n)); },
    sasageyo: () => { owner.board.forEach(x => { x.atk += n; }); const ally = owner.board.filter(x => x !== unit).sort((a, b) => a.hp - b.hp)[0]; if (ally) ally.sandUp = true; },
    shadowbind: () => { here(foe).sort((a, b) => b.atk - a.atk).slice(0, 2).forEach(x => { x.rooted = Math.max(x.rooted ?? 0, n); x.atk = Math.max(5, x.atk - 4); }); },
    signalboost: () => { heal(unit); unit.atk += n; },
    waterflow: () => {
      const t = here(foe).sort((a, b) => b.atk - a.atk)[0];
      if (t) { t.defending = false; t.sandUp = false; hit(foe, t, n); }
      const ally = here(owner).filter(x => x !== unit).sort((a, b) => a.hp - b.hp)[0];
      if (ally) ally.sandUp = true;
    },
    dispel: () => { here(foe).forEach(x => {
      x.defending = false; x.sandUp = false;
      const buffs = (x.fx?.atk ?? []).filter(e => e.n > 0).reduce((a, e) => a + e.n, 0);
      const cut = Math.min(n, buffs);
      if (cut > 0) x.atk = Math.max(5, x.atk - cut);
    }); },
    // Build 23 rework
    flow: () => { unit.flow = Math.min(3, (unit.flow ?? 0) + n); },
    scarf: () => { const x = here(owner).sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0]; if (x) { heal(x); x.sandUp = true; } },
    hairpin: () => { for (const x of [...foe.board]) if (x.nails > 0) { hit(foe, x, n * x.nails); x.nails = Math.max(0, x.nails - 1); } },
    massacre: () => { heal(unit); here(foe).forEach(x => { x.atk = Math.max(5, x.atk - 3); }); },
    revup: () => { unit.atk += n; unit.hp = Math.min(unit.maxHp, unit.hp + 8); },
    chief: () => owner.board.forEach(x => { if (x.anime === 'csm') { x.atk += n; x.hp = Math.min(x.maxHp, x.hp + 15); } else if (x.arena === unit.arena) x.atk += 3; }),
    pact: () => { const t = here(foe).sort((a, b) => b.atk - a.atk)[0]; if (t && unit.maxHp > 40) { unit.maxHp = Math.max(40, unit.maxHp - n); unit.hp = Math.min(unit.hp, unit.maxHp); t.cursed = Math.max(t.cursed ?? 0, 12); } },
    lightblessing: () => { owner.board.forEach(x => { x.hp = Math.min(x.maxHp, x.hp + n); }); here(owner).forEach(x => { if (x !== unit) x.sandUp = true; }); },
  })[effect]();
}
