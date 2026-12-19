import test from 'node:test';
import assert from 'node:assert/strict';
import { planFourth } from '../src/ui/fx/fourth.js';
import { planDenji } from '../src/ui/fx/denjiHybrid.js';
import { describe } from '../src/engine/events.js';

const U = (uid, characterId, o = {}) => ({
  uid,
  characterId,
  name: characterId,
  anime: { sakura: 'naruto', nezuko: 'ds', denji: 'csm', power: 'csm', sasha: 'aot' }[characterId] ?? 'other',
  arena: 0,
  hp: 90,
  maxHp: 90,
  atk: 30,
  ...o,
});

function plan(cmd, a, b, change, extraArenas = null) {
  const arenas = extraArenas ?? [{ name: 'A', anime: a[0]?.anime ?? b[0]?.anime ?? 'other' }, { name: 'B', anime: 'other' }, { name: 'C', anime: 'other' }];
  const before = { turn: cmd.side ?? 0, arenas, players: [{ core: 100, board: a }, { core: 100, board: b }] };
  const after = structuredClone(before);
  change(after, after.players[0].board, after.players[1].board);
  const frame = describe(before, cmd, after);
  return [...planFourth(frame), ...planDenji(frame)];
}

test('Sakura: Chakra Punch marks smash only vs defending targets, and Triage/Byakugou heal allies', () => {
  const p1 = plan({ type: 'attack', uid: 1, target: 2 }, [U(1, 'sakura')], [U(2, 'x', { defending: true })], (_s, _a, b) => { b[0].hp = 70; });
  assert.equal(p1[0].id, 'chakraPunch');
  assert.equal(p1[0].smash, true);

  const p2 = plan({ type: 'attack', uid: 1, target: 2 }, [U(1, 'sakura')], [U(2, 'x', { defending: false })], (_s, _a, b) => { b[0].hp = 70; });
  assert.equal(p2[0].smash, false);

  const tri = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'sakura', { defending: true }), U(3, 'ally', { hp: 60 })], [U(2, 'x')], (_s, a) => {
    a[0].hp = 75; a[1].hp = 70;
  }).map(e => e.id);
  assert.deepEqual(tri, ['triage']);

  const medic = plan({ type: 'end', side: 1 }, [U(1, 'sakura', { perk: 'medic' }), U(3, 'ally', { hp: 60 })], [U(2, 'x')], (s, a) => {
    s.turn = 0; a[1].hp = 75;
  }).map(e => e.id);
  assert.deepEqual(medic, ['byakugouHeal']);
});

test('Nezuko: Exploding Blood scales with missing HP; Slumber requires guard; Blood Demon Art requires home kill', () => {
  const atk = plan({ type: 'attack', uid: 1, target: 2 }, [U(1, 'nezuko', { hp: 55, maxHp: 95 })], [U(2, 'x')], (_s, _a, b) => { b[0].hp = 50; });
  assert.equal(atk[0].id, 'explodingBlood');
  assert.equal(atk[0].heat, 10);

  const noGuard = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'nezuko', { hp: 50, defending: false })], [U(2, 'x')], (_s, a) => { a[0].hp = 60; });
  assert.deepEqual(noGuard.map(e => e.id), []);

  const slumber = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'nezuko', { hp: 50, defending: true })], [U(2, 'x')], (_s, a) => { a[0].hp = 55; });
  assert.deepEqual(slumber.map(e => e.id), ['demonSlumber']);

  const homeKill = plan(
    { type: 'attack', uid: 1, target: 2 },
    [U(1, 'nezuko', { home: ['kill', 'blast', 8] })],
    [U(2, 'x', { hp: 20 }), U(3, 'y', { hp: 50 })],
    (_s, _a, b) => { b.splice(0, 1); b[0].hp = 42; }
  ).map(e => e.id);
  assert.deepEqual(homeKill, ['explodingBlood', 'bloodDemonArt']);
});

test('Denji: pullCord triggers on +14 ATK transform; sawCounter needs Chainsaw Man + guard; bloodDrink needs kill heal', () => {
  const cord = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'denji', { hp: 55, cm: false })], [U(2, 'x')], (_s, a) => {
    a[0].cm = true; a[0].atk += 14; a[0].maxHp += 15; a[0].hp = 50;
  }).map(e => e.id);
  assert.deepEqual(cord, ['pullCord']);

  const counterNoCm = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'denji', { defending: true, cm: false })], [U(2, 'x')], (_s, a, b) => {
    a[0].hp = 75; b[0].hp = 80;
  }).map(e => e.id);
  assert.deepEqual(counterNoCm, ['sawBlock']);

  const pochita = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'denji', { hp: 20, cm: true, pochita: false })], [U(2, 'x', { atk: 35 })], (_s, a) => {
    a[0].hp = 30;
  }).map(e => e.id);
  assert.deepEqual(pochita, ['pullCord']);

  const counterCm = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'denji', { defending: true, cm: true })], [U(2, 'x')], (_s, a, b) => {
    a[0].hp = 75; b[0].hp = 80;
  }).map(e => e.id);
  assert.deepEqual(counterCm, ['sawCounter']);

  const killHeal = plan({ type: 'attack', uid: 1, target: 2 }, [U(1, 'denji', { hp: 50 })], [U(2, 'x', { hp: 20 })], (_s, a, b) => {
    b.splice(0, 1); a[0].hp = 80;
  }).map(e => e.id);
  assert.deepEqual(killHeal, ['chainsawSlash', 'bloodDrink']);
});

test('Power: bloodHammer detects lone bonus; bloodCloneShield requires guard; bloodArmorPlay needs home +20 HP', () => {
  const alone = plan({ type: 'attack', uid: 1, target: 2 }, [U(1, 'power')], [U(2, 'x')], (_s, a, b) => { a[0].hp = 85; b[0].hp = 40; });
  assert.equal(alone[0].id, 'bloodHammer');
  assert.equal(alone[0].lone, true);

  const withAlly = plan({ type: 'attack', uid: 1, target: 2 }, [U(1, 'power'), U(3, 'ally')], [U(2, 'x')], (_s, a, b) => { a[0].hp = 85; b[0].hp = 60; });
  assert.equal(withAlly[0].lone, false);

  const cloneShield = plan({ type: 'attack', uid: 2, target: 1, side: 1 }, [U(1, 'power', { defending: true })], [U(2, 'x')], (_s, a) => { a[0].hp = 70; });
  assert.deepEqual(cloneShield.map(e => e.id), ['bloodCloneShield']);

  const playHome = plan(
    { type: 'play', cardId: 'p' },
    [],
    [U(2, 'x')],
    (_s, a) => { a.push(U(1, 'power', { hp: 104, maxHp: 104, home: ['play', 'armor', 20] })); },
    [{ name: 'Public Safety HQ', anime: 'csm' }, { name: 'B', anime: 'other' }, { name: 'C', anime: 'other' }]
  ).map(e => e.id);
  assert.deepEqual(playHome, ['bloodArmorPlay']);
});

test('Sasha: huntersShot marks snipe on acted target; huntReward + huntersPath respond to kill/home move', () => {
  const snipe = plan({ type: 'attack', uid: 1, target: 2 }, [U(1, 'sasha')], [U(2, 'x', { used: true })], (_s, _a, b) => { b[0].hp = 50; });
  assert.equal(snipe[0].id, 'huntersShot');
  assert.equal(snipe[0].snipe, true);

  const reward = plan(
    { type: 'attack', uid: 1, target: 2 },
    [U(1, 'sasha'), U(3, 'ally', { hp: 50 })],
    [U(2, 'x', { hp: 20 })],
    (_s, a, b) => { b.splice(0, 1); a[1].hp = 60; }
  );
  assert.deepEqual(reward.map(e => e.id), ['huntersShot', 'huntReward']);
  assert.equal(reward[1].to, 3);

  const homeMove = plan(
    { type: 'move', uid: 1, arena: 0 },
    [U(1, 'sasha', { arena: 1, home: ['move', 'draw', 1] })],
    [U(2, 'x')],
    (_s, a) => { a[0].arena = 0; }
  ).map(e => e.id);
  assert.deepEqual(homeMove, ['huntersPath']);
});
