// Pure: compares two states and says what one command did, for the battle animation.
export function describe(before, cmd, after) {
  const side = before.turn, who = side === 0 ? 'You' : 'Enemy';
  const units = s => new Map(s.players.flatMap(p => p.board).map(u => [u.uid, u]));
  const old = units(before), now = units(after), fx = {}, parts = [], transforms = [];
  const add = (u, text, kind) => { (fx[u.uid] ??= []).push({ text, kind }); parts.push(`${u.name}: ${text}`); };
  const transformKeys = ['awakened', 'chainsaw', 'bankai', 'jackpot', 'gateOpen', 'unleashed', 'braved', 'vowed', 'shattered'];
  for (const [uid, u] of old) {
    const n = now.get(uid);
    if (!n) { if (after.void?.some(v => v.unit.uid === uid)) add(u, 'Into Kamui!', 'debuff'); else add(u, 'KO', 'ko'); continue; }
    if (n.maxHp > u.maxHp || n.atk - u.atk >= 8 || transformKeys.some(k => n[k] && !u[k])) transforms.push(uid);
    if (n.hp !== u.hp) add(u, `${n.hp > u.hp ? '+' : ''}${n.hp - u.hp} HP`, n.hp > u.hp ? 'heal' : 'hurt');
    if (n.atk !== u.atk) add(u, `${n.atk > u.atk ? '+' : ''}${n.atk - u.atk} ATK`, n.atk > u.atk ? 'heal' : 'hurt');
    if (n.stunned && !u.stunned) add(u, 'Stunned', 'hurt');
    if ((n.burn ?? 0) > (u.burn ?? 0)) add(u, 'Burn!', 'debuff');
    if ((n.poison ?? 0) > (u.poison ?? 0)) add(u, 'Poison!', 'debuff');
    if ((n.rooted ?? 0) > (u.rooted ?? 0)) add(u, 'Bound!', 'debuff');
    if (n.noDefend && !u.noDefend) add(u, 'No Guard!', 'debuff');
    if (n.defending && !u.defending) add(u, 'Guard!', 'buff');
    if (n.sandUp && !u.sandUp) add(u, 'Shield!', 'buff');
    if (n.arena !== u.arena) add(u, `to ${after.arenas[n.arena].name}`, 'move');
  }
  for (const [uid, u] of now) if (!old.has(uid)) add(u, 'Enters', 'move');
  const core = [0, 1].map(i => before.players[i].core - after.players[i].core);
  core.forEach((n, i) => { if (n > 0) parts.push(`${i === 0 ? 'Your' : 'Enemy'} Core -${n}`); });
  const actor = cmd.type === 'play' ? [...now.values()].find(u => !old.has(u.uid)) : old.get(cmd.uid);
  const verb = { play: 'plays', move: 'moves', defend: 'defends with', attack: 'attacks with', core: 'hits the Core with', end: 'ends the turn' }[cmd.type];
  const skill = cmd.type === 'attack' ? actor?.names?.[0] : cmd.type === 'defend' ? actor?.names?.[1] : null;
  const title = cmd.timeout ? `${who} ran out of time (turn ended)` : `${who} ${verb}${actor ? ` ${actor.name}` : ''}${skill ? ` (${skill})` : ''}`;
  // Plays and moves are shown after they happen; hits are shown on the old board so a KO stays visible.
  return { state: ['play', 'move'].includes(cmd.type) ? after : before, side, kind: cmd.type, element: actor?.element, actor: actor?.uid, actorCharId: actor?.characterId, target: cmd.target, core, fx, transforms,
    text: parts.length ? `${title}. ${parts.join(', ')}` : title, quiet: cmd.type === 'end' && !cmd.timeout && !parts.length };
}