// Online rooms. The SERVER owns the match: players only send commands, the server
// checks them with the same rules engine, and sends each player their own view.
// No HTTP in this file, so it can be tested directly.
import { randomBytes } from 'node:crypto';
import { createMatch, apply } from '../src/engine/match.js';
import { buildDeck } from '../src/engine/deck.js';
import { createDraft, currentPair, isDraftDone, pickDraftCard } from '../src/engine/draft.js';
import { owns } from '../src/engine/gacha.js';
import { PROPOSED } from '../src/engine/config.js';
import { characters, arenas } from '../src/data/sample.js';

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L
const TYPES = new Set(['play', 'move', 'attack', 'defend', 'core', 'end']);
const FIELDS = { uid: 'number', target: 'number', arena: 'number', cardId: 'string' };
const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };

// What one player may see: they are always players[0] and the opponent's hand and deck are hidden.
export function viewFor(s, seat) {
  const v = structuredClone(s);
  if (seat === 1) {
    v.players.reverse(); v.turn = 1 - v.turn; v.first = 1 - v.first;
    if (v.winner !== null) v.winner = 1 - v.winner;
  }
  if (seat === 1) for (const t of [...(v.traps ?? []), ...(v.void ?? [])]) t.owner = 1 - t.owner;
  const foe = v.players[1];
  foe.hand = foe.hand.map(() => ({ hidden: true }));
  foe.deck = foe.deck.map(() => ({ hidden: true }));
  return v;
}

function draftViewFor(d, seat) {
  if (!d) return null;
  const last = d.log.at(-1);
  return {
    round: d.round,
    size: d.size,
    yourTurn: d.turn === seat,
    done: isDraftDone(d),
    pair: currentPair(d),
    yourDeck: d.decks[seat],
    opponentDeck: d.decks[1 - seat],
    lastPick: last ? { round: last.round, byYou: last.picker === seat, chosen: last.chosen, other: last.other } : null,
  };
}

export function createRooms({ now = Date.now, rng = Math.random, graceMs = 90_000, turnMs = 90_000, onlineMs = 10_000, idleMs = 3_600_000, verifyOwnership = false, resolveSave = null, onFinish = () => {}, flip = () => (rng() < 0.5 ? 0 : 1) } = {}) {
  const rooms = new Map(), byToken = new Map();
  const token = () => randomBytes(16).toString('hex');
  const newCode = () => { for (;;) {
    const c = Array.from({ length: 5 }, () => CODE_LETTERS[Math.floor(rng() * CODE_LETTERS.length)]).join('');
    if (!rooms.has(c)) return c; } };
  const seatOf = t => { const room = rooms.get(byToken.get(t)?.code); if (!room) fail('Unknown or expired room'); return [room, byToken.get(t).seat]; };
  const touch = (room, seat) => { room.seen[seat] = now(); };
  const connected = (room, seat) => room.seen[seat] !== null && now() - room.seen[seat] < onlineMs;

  function finish(room, winner, reason) {
    room.phase = 'over'; room.reason = reason; room.endedAt = now();
    if (room.state) room.state = { ...room.state, winner };
    if (!room.rewardsGranted) { room.rewardsGranted = true; try { onFinish({ accountTokens: room.accountTokens ?? [], winner, reason, at: room.endedAt, decks: room.setup.map(x => (x?.cards ?? []).map(c => c.characterId)) }); } catch { /* match result must remain final even if account reward fails */ } }
    room.log.push({ seat: null, cmd: { type: 'over', reason }, state: room.state });
  }
  // Called often: forfeits a player away past graceMs, or auto-ends an idle turn past turnMs.
  function sweep() {
    for (const [code, room] of rooms) {
      if (room.phase === 'battle' || room.phase === 'setup' || room.phase === 'draft') for (const seat of [0, 1]) {
        if (room.seen[seat] !== null && now() - room.seen[seat] > graceMs) {
          if (room.phase === 'battle') finish(room, 1 - seat, 'disconnect'); else room.phase = 'over', room.reason = 'disconnect', room.endedAt = now();
          break;
        }
      }
      if (room.phase === 'battle' && turnMs > 0 && room.turnStartedAt !== null && now() - room.turnStartedAt >= turnMs) {
        const seat = room.state.turn;
        const next = apply(room.state, { type: 'end' });
        room.state = next;
        room.turnStartedAt = now();
        room.log.push({ seat, cmd: { type: 'end', timeout: true }, state: next });
      }
      if (now() - Math.max(...room.seen.map(x => x ?? 0), room.endedAt ?? 0, room.createdAt) > idleMs) {
        for (const t of room.tokens) byToken.delete(t);
        rooms.delete(code);
      }
    }
  }
  const join = (room, seat, player = null) => {
    const t = token(); room.tokens[seat] = t; room.players[seat] = player; byToken.set(t, { code: room.code, seat }); touch(room, seat); return t;
  };

  return {
    create(opts = {}) {
      sweep();
      const mode = opts?.mode === 'draft' ? 'draft' : 'standard';
      const room = { code: newCode(), mode, phase: 'lobby', draft: null, tokens: [], accountTokens: [], players: [null, null], seen: [null, null], setup: [null, null], rematch: [false, false], state: null, log: [], reason: null, turnStartedAt: null, createdAt: now() };
      rooms.set(room.code, room);
      room.accountTokens[0] = opts.authToken ?? null;
      return { code: room.code, mode: room.mode, token: join(room, 0, opts.player ?? null) };
    },
    join(code, player = null, authToken = null) {
      sweep();
      const room = rooms.get(String(code ?? '').trim().toUpperCase());
      if (!room) fail('No room with that code');
      if (room.phase !== 'lobby') fail('That room is already full or finished');
      if (room.mode === 'draft') {
        room.draft = createDraft(characters, rng, PROPOSED.deckSize);
        room.phase = 'draft';
      } else {
        room.phase = 'setup';
      }
      room.accountTokens[1] = authToken;
      return { code: room.code, token: join(room, 1, player) };
    },
    draftPick(t, index) {
      sweep(); const [room, seat] = seatOf(t); touch(room, seat);
      if (room.phase !== 'draft' || !room.draft) fail('Room is not in the draft stage');
      if (room.draft.turn !== seat) fail('Not your turn to pick');
      try { room.draft = pickDraftCard(room.draft, index); } catch (e) { fail(e.message); }
      if (isDraftDone(room.draft)) room.phase = 'setup';
      return this.state(t, -1);
    },
    // Each player sends a deck (list of character ids in standard mode) and one arena. The match starts when both are in.
    setup(t, { deck, arena, authToken }) {
      sweep(); const [room, seat] = seatOf(t); touch(room, seat);
      if (room.phase !== 'setup') fail('Room is not in the setup stage');
      let cards;
      if (room.mode === 'draft') {
        cards = room.draft?.decks?.[seat];
        if (!cards || cards.length !== PROPOSED.deckSize) fail('Draft is not complete yet');
      } else {
        if (!Array.isArray(deck) || deck.length !== PROPOSED.deckSize) fail(`A deck needs ${PROPOSED.deckSize} different characters`);
        cards = deck.map(id => characters.find(c => c.characterId === id) ?? fail('Unknown character in deck'));
        if (new Set(deck).size !== deck.length) fail('A deck cannot repeat a character');
        if (verifyOwnership) {
          const save = authToken ? (resolveSave?.(authToken) ?? fail('Invalid account session')) : { owned: [] };
          for (const c of cards) if (!owns(save, c)) fail(`You do not own ${c.name} (sign in with an account that owns it)`);
        }
      }
      const a = arenas.find(x => x.id === arena) ?? fail('Unknown arena');
      if (room.setup[1 - seat]?.arena.id === a.id) fail('The other player already chose that arena');
      room.setup[seat] = { cards, arena: a };
      if (room.setup[0] && room.setup[1]) {
        const rest = arenas.filter(x => x !== room.setup[0].arena && x !== room.setup[1].arena);
        const third = rest[Math.floor(rng() * rest.length)];
        room.state = createMatch([room.setup[0].arena, room.setup[1].arena, third], room.setup.map(x => buildDeck(x.cards, rng)), flip());
        room.phase = 'battle';
        room.turnStartedAt = now();
        room.rematch = [false, false];
        room.log.push({ seat: null, cmd: { type: 'start' }, state: room.state });
      }
      return this.state(t, -1);
    },
    command(t, cmd, since) {
      sweep(); const [room, seat] = seatOf(t); touch(room, seat);
      if (room.phase !== 'battle') fail(room.phase === 'over' ? 'The match is over' : 'The match has not started');
      if (room.state.turn !== seat) fail('Not your turn');
      if (!cmd || !TYPES.has(cmd.type)) fail('Unknown command');
      const clean = { type: cmd.type };
      for (const [k, kind] of Object.entries(FIELDS)) if (cmd[k] !== undefined) {
        if (typeof cmd[k] !== kind || (kind === 'number' && !Number.isInteger(cmd[k]))) fail('Bad command');
        clean[k] = cmd[k];
      }
      let next;
      try { next = apply(room.state, clean); } catch (e) { fail(e.message); } // illegal move: the match is untouched
      room.state = next;
      if (clean.type === 'end') room.turnStartedAt = now();
      room.log.push({ seat, cmd: clean, state: next });
      if (next.winner !== null) finish(room, next.winner, 'core');
      return this.state(t, Number.isInteger(since) ? since : room.log.length - 2);
    },
    concede(t) {
      const [room, seat] = seatOf(t); touch(room, seat);
      if (room.phase === 'battle') finish(room, 1 - seat, 'concede');
      else if (room.phase !== 'over') { room.phase = 'over'; room.reason = 'concede'; room.endedAt = now(); }
      return this.state(t, -1);
    },
    rematch(t) {
      sweep(); const [room, seat] = seatOf(t); touch(room, seat);
      if (room.phase !== 'over') fail('Match is not over yet');
      if (room.reason === 'disconnect' && !connected(room, 1 - seat)) fail('Opponent disconnected');
      room.rematch[seat] = true;
      if (room.rematch[0] && room.rematch[1]) {
        if (room.mode === 'draft') {
          room.draft = createDraft(characters, rng, PROPOSED.deckSize);
          room.phase = 'draft';
        } else {
          room.phase = 'setup';
        }
        room.setup = [null, null];
        room.rewardsGranted = false;
        room.state = null;
        room.reason = null;
        room.endedAt = null;
        room.turnStartedAt = null;
        room.rematch = [false, false];
        room.log = [];
      }
      return this.state(t, -1);
    },
    // since = last version the client has (-1: nothing). Returns the steps it missed and the latest view.
    state(t, since = -1) {
      sweep(); const [room, seat] = seatOf(t); touch(room, seat);
      const version = room.log.length - 1, foe = 1 - seat;
      const foeOnline = room.phase === 'lobby' ? false : connected(room, foe);
      const frames = since >= 0 && since < version && version - since <= 40
        ? room.log.slice(since + 1).map(e => ({ cmd: e.cmd, mine: e.seat === seat, view: viewFor(e.state, seat) })) : [];
      return {
        code: room.code, mode: room.mode, phase: room.phase, seat, version, reason: room.reason,
        opponentOnline: foeOnline,
        youPlayer: room.players[seat], opponentPlayer: room.players[foe],
        turnLeftMs: room.phase === 'battle' && turnMs > 0 && room.turnStartedAt !== null ? Math.max(0, turnMs - (now() - room.turnStartedAt)) : null,
        graceLeftMs: (room.phase === 'battle' || room.phase === 'setup' || room.phase === 'draft') && !foeOnline && room.seen[foe] !== null ? Math.max(0, graceMs - (now() - room.seen[foe])) : null,
        rematch: { you: !!room.rematch[seat], opponent: !!room.rematch[foe] },
        you: { ready: !!room.setup[seat], arena: room.setup[seat]?.arena.id ?? null },
        opponent: { ready: !!room.setup[foe], arena: room.setup[foe]?.arena.id ?? null },
        draft: draftViewFor(room.draft, seat),
        frames, view: room.state ? viewFor(room.state, seat) : null,
      };
    },
    sweep,
  };
}
