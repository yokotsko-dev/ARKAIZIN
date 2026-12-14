import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas } from '../src/data/sample.js';
import { dtEffects } from '../src/ui/detail.js';
const card = id => characters.find(c => c.characterId === id);
// Puts ready-to-act units straight on the board (arena 0) so one command can be tested alone.
function setup(mine, theirs) {
  const s = createMatch(arenas.slice(0, 3), [characters, characters]);
  let uid = 100;
  const put = (p, id) => { const c = card(id); const u = { ...c, uid: uid++, arena: 0, maxHp: c.hp, used: false, defending: false }; s.players[p].board.push(u); return u; };
  const a = mine.map(id => put(0, id)), b = theirs.map(id => put(1, id));
  return { s, a, b };
}
// document is not available in node, so detail.js only needs the data helpers here.
globalThis.document ??= { createElement: () => ({}) };

test('debuffs remember which enemy caused them', () => {
  const { s, a, b } = setup(['itachi'], ['yuji']);
  const r = apply(s, { type: 'attack', uid: a[0].uid, target: b[0].uid });
  const t = r.players[1].board[0];
  assert.equal(t.fx.dazed.name, 'Itachi Uchiha');          // Tsukuyomi
  assert.equal(t.fx.burn.name, 'Itachi Uchiha');           // Amaterasu
  assert.ok(t.fx.atk.every(e => e.name === 'Itachi Uchiha' && e.n < 0));
  const text = dtEffects(t, r.arenas).map(e => e.text).join(' | ');
  assert.match(text, /attack from Itachi Uchiha/);
  assert.match(text, /\(from Itachi Uchiha\)/);
});

test('a defender is the source of what it does to the attacker', () => {
  const { s, a, b } = setup(['yuji'], ['rukia']);
  let r = apply(s, { type: 'end' });                     // enemy turn: Rukia defends (Ice wall stuns the attacker)
  r = apply(r, { type: 'defend', uid: b[0].uid });
  r = apply(r, { type: 'end' });
  r = apply(r, { type: 'attack', uid: a[0].uid, target: b[0].uid });
  const attacker = r.players[0].board[0];
  assert.equal(attacker.stunned, true);
  assert.equal(attacker.fx.stunned.name, 'Rukia Kuchiki');
});

test('sources disappear when the effect ends', () => {
  const { s, a, b } = setup(['megumi'], ['yuji']);
  let r = apply(s, { type: 'attack', uid: a[0].uid, target: b[0].uid });
  assert.equal(r.players[1].board[0].fx.stunned.name, 'Megumi Fushiguro');   // Shadow stun is recorded first
  r = apply(r, { type: 'end' });                           // victim starts its turn: stun wears off
  const t = r.players[1].board[0];
  assert.equal(t.stunned, false);
  assert.equal(t.fx?.stunned, undefined);
});
