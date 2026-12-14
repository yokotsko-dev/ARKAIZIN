import test from 'node:test';
import assert from 'node:assert/strict';
import { createRooms, viewFor } from '../server/rooms.js';
import { aiTurn } from '../src/engine/ai.js';
import { characters, arenas } from '../src/data/sample.js';
import { PROPOSED as P } from '../src/engine/config.js';

const ids = (from = 0) => characters.slice(from, from + P.deckSize).map(c => c.characterId);
function ready(opts = {}) {
  const clock = { t: 1000 }, rooms = createRooms({ now: () => clock.t, flip: () => 0, ...opts });
  const a = rooms.create(), b = rooms.join(a.code.toLowerCase());
  rooms.setup(a.token, { deck: ids(0), arena: arenas[0].id });
  rooms.setup(b.token, { deck: ids(3), arena: arenas[1].id });
  return { rooms, a: a.token, b: b.token, clock, code: a.code };
}

test('rooms: codes are unique, joining is by code, a third player is refused', () => {
  const rooms = createRooms();
  const a = rooms.create();
  assert.match(a.code, /^[A-Z2-9]{5}$/);
  assert.throws(() => rooms.join('ZZZZZ'), /No room/);
  rooms.join(a.code);
  assert.throws(() => rooms.join(a.code), /full/);
  assert.equal(new Set(Array.from({ length: 50 }, () => rooms.create().code)).size, 50);
});
test('rooms: deck and arena are checked on the server', () => {
  const rooms = createRooms(), a = rooms.create(); rooms.join(a.code);
  assert.throws(() => rooms.setup(a.token, { deck: ids().slice(1), arena: 'shibuya' }), /needs/);
  assert.throws(() => rooms.setup(a.token, { deck: [...ids().slice(1), ids()[1]], arena: 'shibuya' }), /repeat/);
  assert.throws(() => rooms.setup(a.token, { deck: [...ids().slice(1), 'nobody'], arena: 'shibuya' }), /Unknown character/);
  assert.throws(() => rooms.setup(a.token, { deck: ids(), arena: 'moon' }), /Unknown arena/);
  assert.throws(() => rooms.setup('bad-token', { deck: ids(), arena: 'shibuya' }), /expired/);
});
test('rooms: both pick different arenas, the server adds a random third and starts', () => {
  const rooms = createRooms(), a = rooms.create(), b = rooms.join(a.code);
  rooms.setup(a.token, { deck: ids(), arena: 'shibuya' });
  assert.throws(() => rooms.setup(b.token, { deck: ids(), arena: 'shibuya' }), /already chose/);
  assert.equal(rooms.state(a.token).phase, 'setup');
  const s = rooms.setup(b.token, { deck: ids(), arena: 'shiganshina' });
  assert.equal(s.phase, 'battle');
  assert.deepEqual(s.view.arenas.map(x => x.id).slice(0, 2), ['shibuya', 'shiganshina']);
  assert.equal(new Set(s.view.arenas.map(x => x.id)).size, 3);
});
test('rooms: each player sees themselves as players[0] and never sees the other hand or deck', () => {
  const { rooms, a, b } = ready();
  const va = rooms.state(a).view, vb = rooms.state(b).view;
  assert.equal(va.turn, 0); assert.equal(vb.turn, 1); // host moves first
  assert.ok(va.players[0].hand.every(c => c.characterId) && va.players[1].hand.every(c => c.hidden && !c.characterId));
  assert.ok(va.players[1].deck.every(c => c.hidden));
  assert.ok(va.players[0].hand.every(c => ids(0).includes(c.characterId)));
  assert.ok(vb.players[0].hand.every(c => ids(3).includes(c.characterId)));
  assert.equal(va.players[1].hand.length, P.secondStartHand);
  assert.ok(vb.players[0].hand.every(c => c.characterId));
});
test('rooms: only the player whose turn it is can act, and bad commands change nothing', () => {
  const { rooms, a, b } = ready();
  const card = rooms.state(a).view.players[0].hand[0].id, v0 = rooms.state(a).version;
  assert.throws(() => rooms.command(b, { type: 'end' }), /Not your turn/);
  assert.throws(() => rooms.command(a, { type: 'play', cardId: 'not-a-card', arena: 0 }), /not in hand/);
  assert.throws(() => rooms.command(a, { type: 'play', cardId: card, arena: 9 }), /No such arena/);
  assert.throws(() => rooms.command(a, { type: 'hack', hp: 9999 }), /Unknown command/);
  assert.throws(() => rooms.command(a, { type: 'play', cardId: card, arena: '0' }), /Bad command/);
  assert.equal(rooms.state(a).version, v0);
  const r = rooms.command(a, { type: 'play', cardId: card, arena: 0 });
  assert.equal(r.frames.length, 1); assert.equal(r.frames[0].mine, true);
  assert.equal(r.view.players[0].board.length, 1);
  // the other player sees it as an enemy unit and receives the step as a frame
  const f = rooms.state(b, v0).frames;
  assert.equal(f.length, 1); assert.equal(f[0].mine, false); assert.equal(f[0].view.players[1].board.length, 1);
});
test('rooms: reconnecting with the same token restores the match', () => {
  const { rooms, a, b, clock } = ready();
  rooms.command(a, { type: 'end' });
  clock.t += 30_000; // b went away for 30s, inside the grace time
  const back = rooms.state(b, -1);
  assert.equal(back.phase, 'battle'); assert.equal(back.view.turn, 0); assert.equal(back.frames.length, 0);
});
test('rooms: a player gone longer than the grace time forfeits; conceding also ends it', () => {
  const { rooms, a, b, clock, code } = ready({ graceMs: 60_000 });
  clock.t += 30_000; rooms.state(a); // a stays, b is silent
  assert.equal(rooms.state(a).opponentOnline, false);
  clock.t += 40_000;
  const s = rooms.state(a);
  assert.equal(s.phase, 'over'); assert.equal(s.reason, 'disconnect'); assert.equal(s.view.winner, 0);
  assert.equal(rooms.state(b).view.winner, 1); // b, when back, sees they lost
  assert.throws(() => rooms.command(a, { type: 'end' }), /over/);
  const g = ready(); assert.equal(g.rooms.concede(g.a).view.winner, 1);
});
test('rooms: two AIs playing through the server finish a whole match with matching views', () => {
  const { rooms, a, b } = ready();
  const tok = [a, b], seen = [0, 0];
  for (let guard = 0; guard < 400; guard++) {
    const seat = rooms.state(a).view.turn === 0 ? 0 : 1, t = tok[seat];
    const view = rooms.state(t).view, cmds = [];
    if (view.winner !== null) break;
    aiTurn(view, (_f, cmd) => cmds.push(cmd));
    for (const c of cmds) { const r = rooms.command(t, c); seen[seat] = r.version; if (r.phase === 'over') break; }
    if (rooms.state(t).phase === 'over') break;
  }
  const A = rooms.state(a), B = rooms.state(b);
  assert.equal(A.phase, 'over'); assert.equal(A.reason, 'core');
  assert.equal(A.view.winner, 1 - B.view.winner);
  assert.deepEqual(A.view.players[0].core, B.view.players[1].core);
  assert.deepEqual(A.view.players[1].core, B.view.players[0].core);
  assert.equal(A.version, B.version);
});
test('viewFor flips seat 1 and hides cards without changing the real state', () => {
  const { rooms, a } = ready(); const v = rooms.state(a).view;
  const s = structuredClone(v); const flipped = viewFor(s, 1);
  assert.equal(flipped.turn, 1); assert.equal(s.turn, 0);
});
test('rooms: 90s turn timer auto-ends idle turn and reports countdown', () => {
  const { rooms, a, b, clock } = ready({ turnMs: 90_000, graceMs: 120_000 });
  assert.equal(rooms.state(a).turnLeftMs, 90_000);
  clock.t += 45_000;
  assert.equal(rooms.state(a).turnLeftMs, 45_000);
  assert.equal(rooms.state(a).view.turn, 0);
  clock.t += 46_000; // past 90s while a stays polling/connected (or b polls)
  const sb = rooms.state(b, 0);
  assert.equal(sb.view.turn, 0); // seat 1 is now active -> viewFor flips turn to 0 for b
  assert.ok(sb.frames.some(f => f.cmd.type === 'end' && f.cmd.timeout));
});
test('rooms: disconnect graceLeftMs counts down and rematch resets room to setup', () => {
  const { rooms, a, b, clock } = ready({ graceMs: 90_000, onlineMs: 10_000 });
  clock.t += 20_000;
  const sa = rooms.state(a);
  assert.equal(sa.opponentOnline, false);
  assert.equal(sa.graceLeftMs, 70_000);
  rooms.concede(a);
  const r1 = rooms.rematch(a);
  assert.equal(r1.phase, 'over'); assert.deepEqual(r1.rematch, { you: true, opponent: false });
  const r2 = rooms.rematch(b);
  assert.equal(r2.phase, 'setup'); assert.equal(r2.you.ready, false); assert.equal(r2.opponent.ready, false);
  rooms.setup(a, { deck: ids(0), arena: arenas[2].id });
  const started = rooms.setup(b, { deck: ids(3), arena: arenas[3].id });
  assert.equal(started.phase, 'battle');
});

test('rooms: online twin-pick draft alternates 2-card picks between two players, battles, and rematches to draft', () => {
  const rooms = createRooms({ verifyOwnership: true, resolveSave: () => ({ owned: [] }) });
  const host = rooms.create({ mode: 'draft' });
  assert.equal(host.mode, 'draft');
  assert.equal(rooms.state(host.token).phase, 'lobby');
  const guest = rooms.join(host.code);

  const s0 = rooms.state(host.token), s1 = rooms.state(guest.token);
  assert.equal(s0.mode, 'draft');
  assert.equal(s0.phase, 'draft');
  assert.equal(s0.draft.yourTurn, true);
  assert.equal(s1.draft.yourTurn, false);
  assert.equal(s0.draft.pair.length, 2);

  // Wrong player cannot pick out of turn
  assert.throws(() => rooms.draftPick(guest.token, 0), /Not your turn/);
  // Cannot jump to setup before draft completes
  assert.throws(() => rooms.setup(host.token, { arena: arenas[0].id }), /not in the setup stage/);

  // Alternate all 15 picks: seat 0 picks index 0, seat 1 picks index 1
  for (let round = 0; round < P.deckSize; round++) {
    const picker = round % 2 === 0 ? host.token : guest.token;
    const other = round % 2 === 0 ? guest.token : host.token;
    const pickIdx = round % 2;
    const before = rooms.state(picker).draft.pair;
    const after = rooms.draftPick(picker, pickIdx);
    const otherView = rooms.state(other);
    assert.equal(after.draft.lastPick.byYou, true);
    assert.equal(after.draft.lastPick.chosen.characterId, before[pickIdx].characterId);
    assert.equal(after.draft.lastPick.other.characterId, before[1 - pickIdx].characterId);
    assert.equal(otherView.draft.lastPick.byYou, false);
    assert.equal(after.draft.yourDeck.at(-1).characterId, before[pickIdx].characterId);
    assert.equal(otherView.draft.yourDeck.at(-1).characterId, before[1 - pickIdx].characterId);
  }

  // After 15 rounds, room moves to setup with 15 disjoint drafted cards each (no collection ownership needed)
  const readyA = rooms.state(host.token), readyB = rooms.state(guest.token);
  assert.equal(readyA.phase, 'setup');
  assert.equal(readyA.draft.yourDeck.length, P.deckSize);
  assert.equal(readyB.draft.yourDeck.length, P.deckSize);
  const allDrafted = [...readyA.draft.yourDeck, ...readyB.draft.yourDeck].map(c => c.characterId);
  assert.equal(new Set(allDrafted).size, P.deckSize * 2);

  rooms.setup(host.token, { arena: arenas[0].id });
  const started = rooms.setup(guest.token, { arena: arenas[1].id });
  assert.equal(started.phase, 'battle');

  // Concede + rematch resets a draft room back into a fresh draft
  rooms.concede(host.token);
  rooms.rematch(host.token);
  const rematched = rooms.rematch(guest.token);
  assert.equal(rematched.phase, 'draft');
  assert.equal(rematched.draft.round, 0);
  assert.deepEqual(rematched.draft.yourDeck, []);
});

test('rooms: authenticated player identity is returned to each seat without exposing private account data', () => {
  const rooms = createRooms();
  const host = { playerId: 'ARK-000001', playerName: 'Hero One', picture: 'https://example.com/a.png' };
  const guest = { playerId: 'ARK-000002', playerName: 'Hero Two', picture: null };
  const a = rooms.create({ player: host });
  const b = rooms.join(a.code, guest);
  const sa = rooms.state(a.token), sb = rooms.state(b.token);
  assert.deepEqual(sa.youPlayer, host);
  assert.deepEqual(sa.opponentPlayer, guest);
  assert.deepEqual(sb.youPlayer, guest);
  assert.deepEqual(sb.opponentPlayer, host);
  assert.equal(JSON.stringify(sa).includes('@'), false);
});
