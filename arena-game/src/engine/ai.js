import { playCost } from './config.js';
import { apply, isOpen, coreUnlocked } from './match.js';

const tryApply = (s, cmd) => { try { return apply(s, cmd); } catch { return null; } };

const CONTROL_PERKS = new Set(['shadow', 'chill', 'void', 'tsukuyomi', 'wisteria', 'scream', 'plan', 'mend', 'kyoka', 'future', 'iq200', 'controldevil', 'foxdevil', 'sixpaths', 'hiddenshop', 'idlesoul']);
const GUARD_STYLES = new Set(['guardian', 'bulwark', 'harden', 'sandarmor', 'crystal', 'fullbring', 'barrier', 'icewall', 'umbrella', 'symbol', 'blackwhip', 'susanoo', 'illusionswap', 'futureeye', 'blitzparry', 'vessel', 'odmparry', 'heavenlyspeed', 'sawguard', 'pmcontract', 'suitcapacitor', 'foresight', 'rikaguard', 'reinforce', 'compassguard', 'fuseevade', 'commandstand', 'shadowneck', 'hexward', 'adaptation', 'flamewall', 'mageward', 'trembling', 'overtimeguard', 'whipcoil', 'luckyguard', 'bloodarmor', 'flashstep', 'frantic', 'ghostveil', 'heroshield', 'blutvene', 'ranksguard', 'unseen', 'tigerbond', 'kaiten', 'cinderveil', 'kunaiswap', 'spearcounter', 'veteranstand', 'shinratensei', 'bloodmist', 'soulshape', 'camouflage', 'izanagi', 'beasthide', 'fatherhand']);
const VALUE_PERKS = new Set(['symbolpeace', 'controldevil', 'medic', 'shrine', 'kyoka', 'mimicry', 'monarch', 'commander', 'vanguard']);

function pickCardOrder(hand, arenas, aiStyle, myAnimeCount) {
  return [...hand].sort((a, b) => {
    const score = c => {
      let v = playCost(c) * 10 + c.atk;
      if (aiStyle === 'aggressive' || aiStyle === 'boss') v = c.atk * 2 + (c.perk === 'cleave' || c.perk === 'getsuga' ? 25 : 0);
      else if (aiStyle === 'control') v = (c.element === 'Aqua' ? 25 : 0) + (CONTROL_PERKS.has(c.perk) ? 20 : 0) + (arenas.some(ar => ar.anime === c.anime) ? 12 : 0);
      else if (aiStyle === 'defensive') v = (c.element === 'Terra' ? 25 : 0) + (GUARD_STYLES.has(c.defStyle) ? 20 : 0) + c.hp * 0.25;
      if (c.home && arenas.some(ar => ar.anime === c.anime)) v += 10;
      if (VALUE_PERKS.has(c.perk)) v += 8;
      if (myAnimeCount(c.anime) === 0) v += 2;
      return v;
    };
    return score(b) - score(a);
  });
}

function pickPlayArena(s, me, card, aiStyle) {
  const power = (p, a) => s.players[p].board.filter(u => u.arena === a).length;
  const openSlots = [0, 1, 2].filter(a => power(me, a) < 4);
  if (!openSlots.length) return undefined;
  return openSlots.sort((a, b) => {
    const score = ar => {
      const mine = power(me, ar), foes = power(1 - me, ar);
      const home = s.arenas[ar].anime === card.anime ? 1 : 0;
      if (aiStyle === 'aggressive' || aiStyle === 'boss') {
        // Push into open lanes when Core is close, or match enemy resistance with home boost.
        return (foes === 0 ? 3 : 0) + home * 2 - mine;
      }
      if (aiStyle === 'control') {
        // Contest arenas where enemy has fighters and card gets home synergy.
        return foes * 3 + home * 2 - mine * 2;
      }
      if (aiStyle === 'defensive') {
        // Reinforce empty/threatened lanes so the player cannot open a path to the Core.
        return (mine === 0 && foes > 0 ? 6 : 0) + (foes - mine) * 2 + home;
      }
      return (foes - mine) + home * 0.5;
    };
    return score(b) - score(a);
  })[0];
}

function pickTarget(s, me, u, aiStyle) {
  const foes = s.players[1 - me].board.filter(x => x.arena === u.arena || u.perk === 'reach' || u.perk === 'sixpaths' || u.perk === 'barrage'
    || (u.perk === 'hiraishin' && x.kunai && s.players[me].board.filter(y => y.arena === x.arena).length < 4));
  if (!foes.length) return null;
  const guardian = foes.find(x => x.arena === u.arena && x.defending && x.defStyle === 'guardian');
  if (guardian) return guardian;
  const score = f => {
    let sc = 0;
    const immune = f.defending && f.defStyle === 'infinity' && u.atk < f.atk && !(u.perk === 'heavenly' && u.awakened);
    if (immune) sc -= 200;
    if (f.hp <= u.atk && !f.defending) sc += 90;
    if (VALUE_PERKS.has(f.perk)) sc += 22;
    if (f.nailed || f.noDefend || f.burn || f.poison) sc += 12;
    if (f.defending && (f.perk === 'counter' || f.defStyle === 'yata' || f.defStyle === 'steam')) sc -= 15;
    if (aiStyle === 'control') sc += (f.stunned ? -30 : 15) + f.atk * 0.5;
    else if (aiStyle === 'aggressive' || aiStyle === 'boss') sc += (f.hp <= u.atk ? 40 : 0) - f.hp * 0.4;
    else sc -= f.hp * 0.35;
    return sc;
  };
  return [...foes].sort((a, b) => score(b) - score(a))[0];
}

export function aiTurn(s, onStep = () => {}, style = s.aiStyle ?? 'balanced') {
  const step = (from, cmd) => { const to = tryApply(from, cmd); if (to) onStep(from, cmd, to); return to; };
  const me = s.turn;
  const countAnime = anime => s.players[me].board.filter(u => u.anime === anime).length;
  while (s.plays > 0 && s.players[me].hand.length) {
    let next = null;
    const ordered = pickCardOrder(s.players[me].hand, s.arenas, style, countAnime);
    for (const card of ordered) {
      if (playCost(card) > s.plays) continue;
      const arena = pickPlayArena(s, me, card, style);
      next = arena !== undefined && step(s, { type: 'play', cardId: card.id, arena });
      if (next) break;
    }
    if (!next) break;
    s = next;
  }
  for (const { uid } of [...s.players[me].board]) {
    if (s.winner !== null) return s;
    const u = s.players[me].board.find(x => x.uid === uid);
    if (!u || u.used) continue; // died earlier this turn or already acted
    const target = pickTarget(s, me, u, style);
    const open = [0, 1, 2].find(a => a !== u.arena && isOpen(s, me, a));
    const emptyDefense = [0, 1, 2].find(a => a !== u.arena
      && s.players[me].board.filter(x => x.arena === a).length === 0
      && s.players[1 - me].board.filter(x => x.arena === a).length > 0);

    const alliesHere = s.players[me].board.filter(x => x.arena === u.arena);
    const shouldDefend = style === 'defensive' && target && target.hp > u.atk && s.turnNo < 40 && !u.noDefend
      && ((u.perk === 'mend' && alliesHere.some(x => x.hp < x.maxHp - 10))
        || (GUARD_STYLES.has(u.defStyle) && alliesHere.length > 1 && u.hp < u.maxHp * 0.65));

    let cmd;
    if (coreUnlocked(s) && isOpen(s, me, u.arena)) {
      cmd = { type: 'core', uid };
    } else if (shouldDefend) {
      cmd = { type: 'defend', uid };
    } else if (style === 'defensive' && emptyDefense !== undefined && !target && s.players[me].hand.length) {
      cmd = { type: 'move', uid, arena: emptyDefense };
    } else if (target) {
      cmd = { type: 'attack', uid, target: target.uid };
    } else if (coreUnlocked(s) && open !== undefined) {
      cmd = { type: 'move', uid, arena: open };
    } else if (open !== undefined) {
      cmd = { type: 'move', uid, arena: open };
    } else {
      cmd = { type: 'defend', uid };
    }
    s = step(s, cmd) ?? (target ? step(s, { type: 'attack', uid, target: target.uid }) : null) ?? step(s, { type: 'defend', uid }) ?? s;
  }
  return s.winner !== null ? s : step(s, { type: 'end' });
}
