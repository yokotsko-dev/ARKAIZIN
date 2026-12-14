import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, createMatch } from '../src/engine/match.js';
import { aiTurn } from '../src/engine/ai.js';
import { describe } from '../src/engine/events.js';
import { characters, arenas } from '../src/data/sample.js';

test('describes a hit and a KO; AI reports its steps', () => {
  const s = createMatch(arenas.slice(0, 3), [characters, characters]);
  const unit = (uid, name, hp, extra = {}) => ({ uid, name, arena: 0, hp, maxHp: 100, atk: 20, element: 'Volt', ...extra });
  s.players[0].board = [unit(1, 'A', 100)]; s.players[1].board = [unit(2, 'B', 10)];
  const cmd = { type: 'attack', uid: 1, target: 2 }, f = describe(s, cmd, apply(s, cmd));
  assert.equal(f.fx[2][0].kind, 'ko'); assert.match(f.text, /B: KO/);
  assert.equal(f.kind, 'attack'); assert.equal(f.element, 'Volt');
  const def = describe(s, { type: 'defend', uid: 1 }, apply(s, { type: 'defend', uid: 1 }));
  assert.equal(def.fx[1][0].kind, 'buff');
  const steps = [];
  aiTurn(createMatch(arenas.slice(0, 3), [characters, characters]), (a, c) => steps.push(c.type));
  assert.ok(steps.includes('play')); assert.equal(steps.at(-1), 'end');
});
import { dtEffects } from '../src/ui/detail.js';
test('effects list explains buffs and debuffs', () => {
  const levi = characters.find(c => c.characterId === 'levi');
  const u = { ...levi, atk: levi.atk + 10, maxHp: levi.hp, arena: 1, stunned: true, uid: 1 };
  const e = dtEffects(u, arenas);
  assert.ok(e.some(x => x.name === 'Attack' && x.good) && e.some(x => x.name === 'Stunned' && !x.good));
  assert.ok(e.some(x => x.name.startsWith('Arena')));
});
