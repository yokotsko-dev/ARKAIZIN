// Pure rules: (state, command) -> new state. No UI, network or randomness here,
// so the same file can run offline and on the online server.
import { CONFIRMED as C, PROPOSED as P, ELEMENT as E } from './config.js';
import { playCost } from './config.js';
import { hooks } from './abilities.js';
import { fire } from './home.js';
import { attacks, defenses } from './styles.js';

export function createMatch(arenas, decks, first = 0) {
  if (arenas.length !== C.arenas) throw new Error('A match needs 3 arenas');
  return { arenas, turn: first, first, turnNo: 0, actions: C.actionsPerTurn, plays: P.cardPlaysPerTurn, winner: null, nextUid: 1,
    players: decks.map((d, i) => {
      if (new Set(d.map(c => c.characterId)).size !== d.length) throw new Error('One version per character');
      const n = Math.min(d.length, i !== first ? (P.secondStartHand ?? P.startHand) : P.startHand);
      return { core: P.coreHp, hand: d.slice(0, n), deck: d.slice(n), board: [], discard: [], ...(Array.isArray(d[0]?.__riftDecks) ? { decks: d[0].__riftDecks, activeDeck: 0, switchedTurn: -1 } : {}) };
    }) };
}
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const count = (p, a) => p.board.filter(u => u.arena === a).length;
const checkArena = a => need(Number.isInteger(a) && a >= 0 && a < C.arenas, 'No such arena');
export const isOpen = (s, attacker, a) => count(s.players[1 - attacker], a) === 0;

export function summonUnit(s, owner, arena, template) {
  if (count(owner, arena) >= C.slotsPerArena) return null;
  const u = { ...template, uid: s.nextUid++, arena, maxHp: template.hp, used: true, defending: false };
  owner.board.push(u);
  return u;
}

export function apply(state, cmd) {
  const s = structuredClone(state);
  need(!s.winner && s.winner !== 0, 'Match is over');
  const me = s.players[s.turn], foe = s.players[1 - s.turn];
  if (cmd.type === 'switchDeck') {
    need(Array.isArray(me.decks) && me.decks.length === 2, 'This match has no tag decks');
    need(me.switchedTurn !== s.turnNo, 'Already switched decks this turn');
    const free = !!me.riftRelics?.includes('borrowed-core') && me.core < 80 && me.borrowedCoreTurn !== s.turnNo;
    need(s.actions > 0 || free, 'No Actions left');
    const next = 1 - me.activeDeck;
    me.decks[me.activeDeck] = { hand: me.hand, deck: me.deck, discard: me.discard };
    const zone = me.decks[next];
    need(zone && Array.isArray(zone.hand), 'Destination deck is unavailable');
    me.hand = zone.hand; me.deck = zone.deck; me.discard = zone.discard;
    me.activeDeck = next; me.switchedTurn = s.turnNo; if(free) me.borrowedCoreTurn=s.turnNo; else s.actions--;
    if(me.riftRelics?.includes('twin-resonance')) { const strongest=[...me.board].sort((a,b)=>b.atk-a.atk)[0]; if(strongest&&me.twinResonanceTurn!==s.turnNo){strongest.atk+=6;me.twinResonanceTurn=s.turnNo;} }
    return s;
  }
  const atkBefore = new Map();
  for (const p of s.players) for (const x of p.board) if (x.element === 'Aqua') atkBefore.set(x.uid, x.atk);
  const beforeDiscard = [s.players[0].discard.length, s.players[1].discard.length];

  // Source tracking: remembers WHICH character caused each buff/debuff (u.fx), so the sheet can say "from Itachi".
  const TRACK = ['atk', 'maxHp', 'stunned', 'noDefend', 'rooted', 'burn', 'poison', 'dazed', 'nailed', 'sandUp'];
  const snap = () => new Map(s.players.flatMap(p => p.board).map(x => [x.uid, TRACK.map(k => x[k])]));
  let base = snap();
  const stack = [];
  const flush = () => {
    const src = stack.at(-1) ?? null, now = snap();
    for (const x of s.players.flatMap(p => p.board)) {
      const old = base.get(x.uid), cur = now.get(x.uid);
      if (!old) continue; // newly summoned: nothing to compare against
      TRACK.forEach((k, i) => {
        const o = old[i], v = cur[i];
        if (k === 'atk' || k === 'maxHp') {
          if (!src || v === o) return;
          const list = ((x.fx ??= {})[k] ??= []), e = list.find(y => y.uid === src.uid);
          if (e) e.n += v - o; else list.push({ uid: src.uid, name: src.name, n: v - o });
          x.fx[k] = list.filter(y => y.n !== 0);
        } else if (src && v && (typeof v === 'number' ? v > (o ?? 0) : !o)) {
          (x.fx ??= {})[k] = { uid: src.uid, name: src.name };
        }
      });
    }
    base = snap();
  };
  const through = (src, fn) => { flush(); stack.push(src); try { return fn(); } finally { flush(); stack.pop(); } };
  const tidy = () => {
    for (const x of s.players.flatMap(p => p.board)) {
      if (!x.fx) continue;
      for (const k of TRACK.slice(2)) if (!x[k]) delete x.fx[k];
      if (x.element === 'Aqua' && x.fx.atk) x.fx.atk = x.fx.atk.filter(e => e.n > 0); // Aqua's attack loss is undone
      if (x.fx.atk && !x.fx.atk.length) delete x.fx.atk;
      if (x.fx.maxHp && !x.fx.maxHp.length) delete x.fx.maxHp;
      if (!Object.keys(x.fx).length) delete x.fx;
    }
  };

  function hit(owner, unit, amount) {
    if (!owner.board.includes(unit)) return; // already gone
    unit.hp -= amount;
    if (amount > 0) unit.struck = true;
    if (unit.hp > 0 && amount > 0) through(unit, () => hooks[unit.perk]?.wound?.({ unit }));
    if (amount > 0) for (const x of [...owner.board]) if (x !== unit && x.arena === unit.arena && x.hp > 0) through(x, () => hooks[x.perk]?.allyHurt?.({ u: x, ally: unit }));
    if (unit.hp <= 0 && hooks[unit.perk]?.die?.({ s, owner, unit })) return; // saved from falling
    if (unit.hp <= 0) {
      const savior = owner.board.find(x => x !== unit && x.arena === unit.arena && hooks[x.perk]?.allyDie?.({ s, owner, ally: x, unit }));
      if (savior) return;
      owner.board.splice(owner.board.indexOf(unit), 1);
      owner.discard.push(unit);
      if(owner.riftRelics?.includes('echo-draft') && !unit.isEcho && owner.echoTurn!==s.turnNo && count(owner,unit.arena)<C.slotsPerArena){
        owner.echoTurn=s.turnNo; owner.board.push({uid:s.nextUid++,name:'Echo',characterId:`echo-${unit.uid}`,anime:unit.anime,element:unit.element,arena:unit.arena,hp:1,maxHp:1,atk:0,used:true,defending:false,isEcho:true});
      }
      const other = s.players[1 - s.players.indexOf(owner)];
      through(unit, () => hooks[unit.perk]?.onDie?.({ s, owner, foe: other, unit, hit }));
    }
  }

  const finish = () => {
    // Aqua (Tidebound): immune to stun and every debuff. Cleared right after whatever tried to apply it.
    for (const p of s.players) for (const x of p.board) if (x.element === 'Aqua') {
      x.nails = 0; x.stunned = false; x.noDefend = false; x.rooted = 0; x.dazed = false; x.nailed = false; x.burn = 0; x.poison = 0; x.decay = 0;
      if (atkBefore.has(x.uid) && x.atk < atkBefore.get(x.uid)) x.atk = atkBefore.get(x.uid);
    }
    for (const p of [0, 1]) {
      const kills = s.players[p].discard.length - beforeDiscard[p];
      if (kills > 0) for (const x of [...s.players[1 - p].board]) {
        through(x, () => hooks[x.perk]?.foeDie?.({ s, owner: s.players[1 - p], u: x, count: kills, summon: (ar, tpl) => summonUnit(s, s.players[1 - p], ar, tpl) }));
      }
    }
    flush(); tidy();
    return s;
  };

  // Hidden traps: a fighter entering an arena trapped by the other side springs it.
  const spring = unit => {
    const i = s.traps?.findIndex(x => x.owner !== s.turn && x.arena === unit.arena) ?? -1;
    if (i < 0 || !me.board.includes(unit)) return;
    s.traps.splice(i, 1); unit.rooted = 2; hit(me, unit, 18);
  };

  if (cmd.type === 'end') {
    for (const x of me.board) { x.noDefend = false; x.crossfired = false; x.blitzed = false; x.voltMoves = 0; if (x.rooted > 0) x.rooted--; through(x, () => hooks[x.perk]?.rest?.({ u: x })); }
    s.turn = 1 - s.turn; s.turnNo++; s.actions = C.actionsPerTurn; s.plays = P.cardPlaysPerTurn + (s.turnNo === 1 ? P.secondBonusStars : 0); // second player's first turn
    const mine = s.players[s.turn];
    for (const u of [...mine.board]) if (u.burn > 0) { u.burn--; hit(mine, u, 5); } // Amaterasu / Fire
    for (const u of [...mine.board]) if (u.spear > 0) { // Thunder Spear: explodes on the target and splashes its neighbors
      const n = u.spear, ar = u.arena; u.spear = 0; hit(mine, u, n);
      for (const x of [...mine.board]) if (x !== u && x.arena === ar) hit(mine, x, Math.ceil(n / 2));
    }
    for (const u of [...mine.board]) if (u.delayed > 0) { const n = u.delayed; u.delayed = 0; hit(mine, u, n); } // Divergent Fist: the second impact
    for (const u of [...mine.board]) if (u.cursed > 0) { const n = u.cursed; u.cursed = 0; hit(mine, u, n); } // Curse Devil's nail
    // Decay: damage grows with the stacks, then one more fighter in the arena catches it.
    const rotting = mine.board.filter(x => x.decay > 0);
    for (const u of rotting) {
      const next = mine.board.find(x => x !== u && x.arena === u.arena && !x.decay && x.element !== 'Aqua');
      const n = u.decay--; if (next) next.decay = 1; hit(mine, u, 5 * n);
    }
    for (const u of [...mine.board]) if (u.poison > 0) { const n = u.poison--; hit(mine, u, 3 * n); } // wisteria poison
    for (const u of s.players[s.turn].board) { u.used = !!u.stunned; u.stunned = false; u.defending = false; through(u, () => { hooks[u.perk]?.turn?.({ s, u, me: s.players[s.turn], foe: s.players[1 - s.turn], hit }); fire(s, s.players[s.turn], u, 'turn', hit); }); u.hp = Math.min(u.maxHp, u.hp + bonus(s, u, 'heal')); }
    // Kamui: a swallowed fighter comes back once its owner has missed a whole turn.
    s.void = (s.void ?? []).filter(v => {
      if (v.owner === s.turn) return true;
      const p = s.players[v.owner], a = [v.unit.arena, 0, 1, 2].find(i => count(p, i) < C.slotsPerArena);
      if (a === undefined) return true;
      p.board.push({ ...v.unit, arena: a, defending: false }); return false;
    });
    return finish();
  }
  if (cmd.type === 'play') {
    checkArena(cmd.arena);
    const i = me.hand.findIndex(c => c.id === cmd.cardId);
    need(i >= 0, 'Card is not in hand');
    const price = playCost(me.hand[i]);
    need(s.plays >= price, s.plays === 0 ? 'No card plays left' : `Not enough card plays: this card costs ${price}, you have ${s.plays}`);
    need(count(me, cmd.arena) < C.slotsPerArena, 'Arena is full');
    need(!me.board.some(u => u.characterId === me.hand[i].characterId), 'Character already on the field');
    const [card] = me.hand.splice(i, 1);
    me.board.push({ ...card, uid: s.nextUid++, arena: cmd.arena, maxHp: card.hp, used: true, defending: false });
    if (me.deck.length) me.hand.push(me.deck.shift());
    const placed = me.board.at(-1);
    if(me.riftRelics?.includes('first-blood')&&!me.firstBloodUsed){placed.atk+=5;me.firstBloodUsed=true;}
    s.plays -= price;
    through(placed, () => { hooks[placed.perk]?.play?.({ s, me, foe, u: placed, hit }); fire(s, me, placed, 'play', hit); });
    spring(placed);
    return finish();
  }
  const u = me.board.find(x => x.uid === cmd.uid);
  need(u, 'Not your character');
  const voltFree = cmd.type === 'move' && u.element === 'Volt' && (u.voltMoves ?? 0) < E.Volt.freeMovesPerTurn;
  const free = cmd.type === 'move' && (u.perk === 'swift' || voltFree || (u.perk === 'heavenly' && u.awakened));
  need(s.actions > 0 || free, 'No Actions left');
  need(!u.used, 'This character already acted');
  need(!(u.rooted > 0) || !['move', 'core'].includes(cmd.type), 'Bound: cannot move or attack the Core');
  if (cmd.type === 'move') {
    checkArena(cmd.arena);
    need(cmd.arena !== u.arena, 'Already there');
    need(count(me, cmd.arena) < C.slotsPerArena, 'Arena is full');
    const fromArena = u.arena;
    u.arena = cmd.arena;
    u.moved = true;
    if (voltFree) u.voltMoves = (u.voltMoves ?? 0) + 1;
    through(u, () => { hooks[u.perk]?.move?.({ s, me, foe, u, fromArena, hit }); fire(s, me, u, 'move', hit); });
    spring(u);
  } else if (cmd.type === 'defend') {
    need(!u.noDefend, 'Frozen: cannot defend this turn');
    u.defending = true;
    through(u, () => { hooks[u.perk]?.defend?.({ s, me, foe, u, hit }); fire(s, me, u, 'defend', hit); });
    if (u.perk === 'mend') for (const x of me.board) if (x.arena === u.arena) x.hp = Math.min(x.maxHp, x.hp + 15);
  } else if (cmd.type === 'attack') {
    const t = foe.board.find(x => x.uid === cmd.target);
    const h = hooks[u.perk] ?? {};
    need(t && (t.arena === u.arena || (typeof h.anyArena === 'function' ? h.anyArena({ u, t, me, foe, s }) : h.anyArena)), 'Target must be in the same arena');
    if (t.arena !== u.arena && h.teleport) u.arena = t.arena; // Flying Thunder God: he appears beside the marked target first
    const guardian = foe.board.find(x => x.arena === t.arena && x.defending && x.defStyle === 'guardian');
    need(!guardian || guardian === t, 'A guardian must be attacked first');
    const style = attacks[u.atkStyle];
    const pierce = (typeof h.pierce === 'function' ? h.pierce({ u, t, foe }) : !!h.pierce)
      || !!style?.pierce?.({ u, t, me, foe, s });
    const raw = u.atk + (style?.bonus?.({ u, t, me, foe, s }) ?? 0) + (t.nailed ? 5 : 0) + (h.attack?.(u, t) ?? 0) + bonus(s, u, 'atk') + (u.perk === 'finisher' && t.hp < t.maxHp ? 10 : 0);
    const sand = !t.defending && t.sandUp && !pierce;
    const guard = (t.defending || sand) && !pierce ? (t.perk === 'armor' && t.defending ? 4 : 2) : 1;
    if (sand) t.sandUp = false;
    const wall = foe.board.some(x => x !== t && x.arena === t.arena && x.defending && x.defStyle === 'bulwark') ? 5 : 0;
    let dealt = Math.max(0, Math.ceil(raw / guard) - bonus(s, t, 'guard') - wall);
    if (t.defending && !pierce) dealt = through(t, () => defenses[t.defStyle]?.take?.({ u, t, dealt, owner: foe, attackers: me, hit, s })) ?? dealt;
    if (t.element === 'Terra') dealt = Math.round(dealt * E.Terra.damageTaken);
    const second = u.perk === 'cleave' && foe.board.find(x => x !== t && x.arena === u.arena);
    hit(foe, t, dealt);
    if (second) hit(foe, second, Math.ceil(dealt / 2));
    through(u, () => { style?.after?.({ u, t, me, foe, hit, s }); h.after?.({ s, u, t, me, foe, hit }); });
    for (const ally of [...me.board]) {
      if (ally !== u && ally.arena === u.arena && !ally.crossfired && t.hp > 0) {
        through(ally, () => hooks[ally.perk]?.allyAttack?.({ s, ally, u, t, foe, hit }));
      }
    }
    if (t.perk === 'counter' && t.defending && t.hp > 0) hit(me, u, 15);
    if(me.riftRelics?.includes('overdrive-cleave')){me.riftAttackTurn??={turn:s.turnNo,count:0};if(me.riftAttackTurn.turn!==s.turnNo)me.riftAttackTurn={turn:s.turnNo,count:0};me.riftAttackTurn.count++;if(me.riftAttackTurn.count===2){for(const ar of [u.arena-1,u.arena+1])if(ar>=0&&ar<C.arenas){for(const adjacent of [...foe.board].filter(x=>x.arena===ar))hit(foe,adjacent,Math.ceil(dealt/2));}}}
    through(u, () => fire(s, me, u, 'attack', hit));
    if (t.hp <= 0) through(u, () => fire(s, me, u, 'kill', hit)); else through(t, () => fire(s, foe, t, 'hurt', hit));
  } else if (cmd.type === 'core') {
    need(coreUnlocked(s), 'Core is locked until your 3rd turn');
    need(isOpen(s, s.turn, u.arena), 'Arena is blocked');
    let coreDmg = u.atk + bonus(s, u, 'core') + (hooks[u.perk]?.core ?? 0);
    if (u.element === 'Inferno') coreDmg = Math.ceil(coreDmg * E.Inferno.coreMult);
    if (foe.board.some(x => x.perk === 'symbolpeace')) coreDmg = Math.max(1, coreDmg - 10);
    foe.core = Math.max(0, foe.core - coreDmg);
    if (foe.core === 0) s.winner = s.turn;
    through(u, () => fire(s, me, u, 'core', hit));
  } else need(false, 'Unknown command');
  if (u.refreshAction) { u.refreshAction = false; u.used = false; } else if (!voltFree) u.used = true;
  if (!free) s.actions--;
  return finish();
}
// Dry run of an attack on `cmd.target` (the state is never changed): how much the target would lose, using the real rules,
// so every bonus, defense and follow-up hit on that target is included. Returns null if the attack is not allowed.
export function previewAttack(state, cmd) {
  try {
    const foeIdx = 1 - state.turn;
    const before = state.players[foeIdx].board.find(x => x.uid === cmd.target);
    if (!before) return null;
    const next = apply(state, { ...cmd, type: 'attack' });
    const f = next.players[foeIdx];
    const after = f.board.find(x => x.uid === cmd.target) ?? f.discard.find(x => x.uid === cmd.target);
    const hpAfter = after ? Math.max(0, after.hp) : 0;
    const gone = next.void?.find(v => v.unit.uid === cmd.target);
    if (gone) return { damage: Math.max(0, before.hp - gone.unit.hp), hpBefore: before.hp, hpAfter: gone.unit.hp, killed: false, won: false };
    const killed = !f.board.some(x => x.uid === cmd.target) || hpAfter === 0;
    return { damage: Math.max(0, before.hp - hpAfter), hpBefore: before.hp, hpAfter, killed, won: next.winner === state.turn };
  } catch { return null; }
}
// Same idea for hitting the enemy Core.
export function previewCore(state, cmd) {
  try {
    const foe = state.players[1 - state.turn];
    const next = apply(state, { ...cmd, type: 'core' });
    return { damage: foe.core - next.players[1 - state.turn].core, won: next.winner === state.turn };
  } catch { return null; }
}
export const coreUnlocked = s => Math.floor(s.turnNo / 2) + 1 >= P.coreUnlockTurn;
function bonus(s, unit, kind) {
  const a = s.arenas[unit.arena];
  const arenaBonus = a.anime === unit.anime ? a.effect?.[kind] ?? 0 : 0;
  const riftBonus = kind === 'atk' && s.players.some(p => p.riftRelics?.includes('arena-reader') && p.board.includes(unit)) && unit.home?.[0] === unit.arena ? 2 : 0;
  return arenaBonus + riftBonus;
}
