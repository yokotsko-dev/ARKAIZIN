import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, perkText, homeText } from '../src/data/sample.js';
import { attacks, defenses } from '../src/engine/styles.js';
import { PROPOSED as P } from '../src/engine/config.js';

// Build 23: eight early characters (Yuji, Mikasa, Nobara, Maki, Denji, Makima, Kikoru, Aki) reworked to follow the anime.
const by = id => characters.find(c => c.characterId === id);
const dummy = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 20, anime: 'x', element: 'Terra', rarity: 'SR', name: 'Dummy', used: false, defending: false, ...extra });
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 0, maxHp: c.hp, used: false, defending: false, ...extra }; };
const arena = id => arenas.find(a => a.id === id);
const NEUTRAL = [arena('hidden-leaf'), arena('natagumo'), arena('soul-society')];   // no JJK / AOT / CSM bonuses
const game = (mine, theirs, arenaList = NEUTRAL) => {
  const s = createMatch(arenaList, [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.players[0].board = mine; s.players[1].board = theirs; s.turnNo = 6;
  return s;
};
// Terra takes 15% less, so enemy dummies are Aqua-free "x" anime with element Inferno for exact numbers.
const foeU = (uid, extra = {}) => dummy(uid, { element: 'Inferno', ...extra });
const nextOwnTurn = s => apply(apply(s, { type: 'end' }), { type: 'end' });

test('the eight reworked characters are fully wired, and Makima is now SSR', () => {
  const ids = ['yuji', 'mikasa', 'nobara', 'maki', 'denji', 'makima', 'kikoru', 'aki'];
  for (const id of ids) {
    const c = by(id);
    assert.ok(perkText[c.perk], `${id} perk text`); assert.ok(attacks[c.atkStyle], `${id} attack`); assert.ok(defenses[c.defStyle], `${id} defense`);
    assert.equal(c.names.length, 4); assert.equal(c.why.length, 4); assert.ok(homeText(c.home).length > 10);
  }
  const m = by('makima');
  assert.equal(m.rarity, 'SSR'); assert.equal(m.element, 'Aqua'); assert.ok(m.hp >= 112 && m.atk >= 30);
});

test('Yuji: Divergent Fist lands twice; Black Flash on the 3rd strike; In the Zone; Sukuna saves him once', () => {
  let s = game([put('yuji', { atk: 30 })], [foeU(2, { hp: 300, maxHp: 300 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 270);                       // 30 now
  assert.equal(s.players[1].board[0].delayed, 10);                   // a third of his attack arrives later
  assert.equal(s.players[0].board[0].flow, 1);
  s = apply(s, { type: 'end' });                                      // enemy turn begins: the delayed impact lands
  assert.equal(s.players[1].board[0].hp, 260); assert.equal(s.players[1].board[0].delayed, 0);
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 1, target: 2 });                // 2nd strike: normal
  assert.equal(s.players[1].board[0].hp, 260 - 30 - 0);
  assert.equal(s.players[0].board[0].flow, 2);
  s = nextOwnTurn(s);
  const before = s.players[1].board[0].hp;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });                // BLACK FLASH: +100% attack
  assert.equal(before - s.players[1].board[0].hp, 60 + 0);
  const y = s.players[0].board[0];
  assert.equal(y.flow, 1); assert.equal(y.atk, 34); assert.equal(y.flashes, 1);   // In the Zone, +4 attack
  // Taking a hit builds Flow too
  let t = game([foeU(2, { atk: 10 })], [put('yuji')]); t.turn = 0;
  t.players[0].board[0].used = false;
  t = apply(t, { type: 'attack', uid: 2, target: 1 });
  assert.equal(t.players[1].board[0].flow, 1);
  // Vessel: takes 10 less, and a fatal blow is undone once
  const v = (hp) => { let g = game([foeU(2, { atk: 90 })], [put('yuji', { hp, defending: true })]); return apply(g, { type: 'attack', uid: 2, target: 1 }); };
  let g = v(30);
  assert.equal(g.players[1].board[0].hp, 20); assert.equal(g.players[1].board[0].sukunaSaved, true);
  g = v(95); assert.equal(g.players[1].board[0].hp, 95 - (Math.ceil(90 / 2) - 10));   // normal guard, not fatal
});

test('Yuji home (Shibuya): a kill adds Flow so the Black Flash chain keeps going', () => {
  let s = game([put('yuji', { atk: 90 })], [foeU(2, { hp: 10 })], [arena('shibuya'), ...NEUTRAL.slice(0, 2)]);
  assert.equal(s.arenas[0].anime, 'jjk');
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[0].board[0].flow, 2);                        // 1 from the strike, +1 from the kill: next strike is a Black Flash
});

test('Mikasa: rage from hurt comrades, nape cut ignores guard on weakened foes, Ackerman Awakening saves an ally once', () => {
  // Nape Cut
  let s = game([put('mikasa', { atk: 30 })], [foeU(2, { hp: 50, maxHp: 100, defending: true })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 50 - (30 + 8));              // wounded + below 60%: guard ignored
  s = game([put('mikasa', { atk: 30 })], [foeU(2, { hp: 100, defending: true })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 100 - 15);                   // healthy and guarding: halved
  // Rage: a hurt comrade fuels her next attack
  s = game([put('mikasa', { atk: 30 }), dummy(3, { hp: 80, anime: 'aot' })], [foeU(2, { atk: 10, hp: 200, maxHp: 200 })]);
  s.turn = 1; s.players[1].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 3 });
  assert.equal(s.players[0].board[0].rage, 1);
  s = apply(s, { type: 'end' });
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(200 - s.players[1].board[0].hp, 30 + 6); assert.equal(s.players[0].board[0].rage, 0);
  // Awakening
  s = game([put('mikasa', { atk: 30 }), dummy(3, { hp: 10, anime: 'aot' })], [foeU(2, { atk: 90 })]);
  s.turn = 1; s.players[1].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 3 });
  const ally = s.players[0].board.find(x => x.uid === 3), m = s.players[0].board.find(x => x.uid === 1);
  assert.ok(ally && ally.hp === 20); assert.equal(m.awakened, true); assert.equal(m.atk, 44);
  s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' });       // the next ally to fall is NOT saved
  s.players[0].board.find(x => x.uid === 3).hp = 5; s.turn = 1; s.players[1].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 3 });
  assert.equal(s.players[0].board.some(x => x.uid === 3), false);
});

test('Mikasa home (Shiganshina): her scarf heals and shields the most wounded ally each turn', () => {
  let s = game([put('mikasa', { arena: 0 }), dummy(3, { hp: 40, anime: 'aot' })], [foeU(2)], [arenas[1], arenas[0], arenas[2]]);
  s = apply(apply(s, { type: 'end' }), { type: 'end' });
  const a = s.players[0].board.find(x => x.uid === 3);
  assert.equal(a.hp, 50); assert.equal(a.sandUp, true);
});

test('Nobara: Nails stack, Resonance echoes through other nailed enemies, the 3rd Nail detonates Hairpin', () => {
  let s = game([put('nobara', { atk: 30 })], [foeU(2, { hp: 300, maxHp: 300 }), foeU(3, { hp: 100, arena: 1, nails: 2 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  let t = s.players[1].board.find(x => x.uid === 2), other = s.players[1].board.find(x => x.uid === 3);
  assert.equal(t.nails, 1); assert.equal(300 - t.hp, 30);
  assert.equal(other.hp, 100 - 10);                                   // 5 per Nail on the far enemy
  s = nextOwnTurn(s); s = apply(s, { type: 'attack', uid: 1, target: 2 });
  t = s.players[1].board.find(x => x.uid === 2);
  assert.equal(t.nails, 2);
  s = nextOwnTurn(s); const hp = s.players[1].board.find(x => x.uid === 2).hp;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  t = s.players[1].board.find(x => x.uid === 2);
  assert.equal(t.nails, 0);                                           // Hairpin spent them
  assert.ok(hp - t.hp >= 24 + 30);                                    // normal hit plus the 24 detonation
  // Resonance Curse: attacker takes 8 and gets a Nail
  s = game([foeU(2, { atk: 30 })], [put('nobara', { defending: true })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[0].board[0].nails, 1); assert.equal(s.players[0].board[0].hp, 92);
  // Home: when hurt in Shibuya her nails explode (8 per Nail, one Nail spent)
  s = game([foeU(2, { atk: 10 }), foeU(3, { hp: 100, arena: 1, nails: 2 })], [put('nobara', { hp: 90 })], [arena('shibuya'), ...NEUTRAL.slice(0, 2)]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  const e = s.players[0].board.find(x => x.uid === 3);
  assert.equal(e.hp, 100 - 16); assert.equal(e.nails, 1);
});

test('Maki: fights as a normal fighter until Heavenly Restriction awakens; then ignores defense and moves for free', () => {
  let s = game([put('maki', { atk: 30 })], [foeU(2, { defending: true })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board[0].hp, 100 - 20);                   // (30 + 10 vs a bigger foe) halved: guard still works before awakening
  // awakening by damage
  s = game([put('maki', { atk: 30, hp: 50 })], [foeU(2, { atk: 20 }), foeU(3, { atk: 1 })]);
  s.turn = 1; s.players[1].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  const m = s.players[0].board[0];
  assert.equal(m.awakened, true); assert.equal(m.atk, 46); assert.equal(m.maxHp, by('maki').hp + 10);
  s = apply(s, { type: 'end' });
  s.players[1].board.find(x => x.uid === 3).defending = true;
  const hpBefore = s.players[1].board.find(x => x.uid === 3).hp;
  const act = s.actions;
  s = apply(s, { type: 'move', uid: 1, arena: 1 });
  assert.equal(s.actions, act);                                       // free move
  s = game([put('maki', { awakened: true, atk: 40 })], [foeU(2, { defending: true, hp: 100 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.ok(100 - s.players[1].board[0].hp >= 40);                    // ignores defense
  // awakening by an ally falling
  s = game([put('maki'), dummy(3, { hp: 5, anime: 'jjk' })], [foeU(2, { atk: 50 })]);
  s.turn = 1; s.players[1].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 3 });
  assert.equal(s.players[0].board.find(x => x.uid === 1).awakened, true);
  // Heavenly Speed
  const hpAfter = (atk, awakened) => apply(game([foeU(2, { atk })], [put('maki', { defending: true, awakened })]), { type: 'attack', uid: 2, target: 1 }).players[1].board[0].hp;
  const full = by('maki').hp;
  assert.equal(hpAfter(28, false), full); assert.ok(hpAfter(31, false) < full);      // 28 attack or less cannot touch her
  assert.equal(hpAfter(35, true), full); assert.equal(hpAfter(50, true), full - (25 - 12));   // awakened: limit 35, bigger blows cut by 12
});

test('Denji: pulls the cord when hurt, bleeds unless he kills, drinks blood on kills and Pochita revives him once', () => {
  let s = game([foeU(2, { atk: 30 })], [put('denji', { hp: 60, atk: 30 })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });                // 60 - 30 = 30 -> below half of 95
  const d = s.players[1].board[0];
  assert.equal(d.cm, true); assert.equal(d.atk, 44); assert.equal(d.maxHp, by('denji').hp + 15);
  s = apply(s, { type: 'end' });                                      // his turn: the transformation bleeds
  assert.equal(s.players[1].board[0].hp, d.hp - 4);
  // a kill feeds him and skips the next bleed
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  s = game([put('denji', { atk: 90, hp: 30, cm: true })], [foeU(2, { hp: 10 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[0].board[0].hp, 60);                        // 30 + 30 from the kill assert.equal(s.players[0].board[0].fed, true);
  // Pochita's heart
  s = game([foeU(2, { atk: 200 })], [put('denji', { hp: 20 })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  const r = s.players[1].board[0];
  assert.ok(r && r.pochita && r.hp === 30 && r.cm);
  s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' });
  s.players[0].board.find(x => x.uid === 2).used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[1].board.length, 0);                         // the second fall is real
  // Chainsaw arms and the saw spin in Chainsaw Man form
  s = game([foeU(2, { atk: 40 }), foeU(3)], [put('denji', { cm: true, defending: true, hp: 100, maxHp: 120 })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[0].board.find(x => x.uid === 2).hp, 90);
  s = game([put('denji', { cm: true, atk: 50 })], [foeU(2, { hp: 200, maxHp: 200 }), foeU(3, { hp: 200, maxHp: 200 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.find(x => x.uid === 3).hp, 200 - 15);
});

test('Makima (SSR): dominates on arrival, shares wounds with the enemy side, is reborn once, raises dominated enemies as puppets', () => {
  const card = by('makima');
  let s = createMatch(NEUTRAL, [[card, ...characters.filter(c => c.characterId !== 'makima').slice(0, P.deckSize - 1)], characters.slice(0, P.deckSize)]);
  s.turnNo = 6; s.plays = 5; s.players[1].board = [foeU(2, { atk: 40 }), foeU(3, { atk: 10, hp: 100 })];
  s = apply(s, { type: 'play', cardId: card.id, arena: 0 });
  const a = s.players[1].board.find(x => x.uid === 2), b = s.players[1].board.find(x => x.uid === 3);
  assert.equal(a.dominated, true); assert.equal(a.noDefend, true);
  assert.equal(b.hp, 80);                                             // half of 40 dealt to its neighbour
  // Prime Minister's Contract
  s = game([foeU(2, { atk: 40 }), foeU(3, { hp: 60, arena: 1 })], [put('makima', { defending: true, hp: 116 })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[1].board[0].hp, 116 - 10);                   // 40 halved by her guard = 20: 10 to her, 10 to the weakest other enemy
  assert.equal(s.players[0].board.find(x => x.uid === 3).hp, 60 - 10);
  // Rebirth: sacrifices a puppet first, absorbs a third of its attack
  s = game([foeU(2, { atk: 300 })], [put('makima', { hp: 10 }), dummy(5, { hp: 30, token: true, atk: 18, characterId: 'puppet' }), dummy(6, { hp: 5, atk: 30, characterId: 'zz' })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  const mk = s.players[1].board.find(x => x.uid === 1);
  assert.ok(mk && mk.hp === 45 && mk.reborn && mk.atk === by('makima').atk + 6);
  assert.equal(s.players[1].board.some(x => x.uid === 5), false); assert.equal(s.players[1].board.some(x => x.uid === 6), true);
  // Puppets: a Dominated enemy that falls rises on her side
  s = game([put('makima'), put('maki', { uid: 7, atk: 60 })], [foeU(2, { hp: 10, dominated: true, atk: 40 })]);
  s = apply(s, { type: 'attack', uid: 7, target: 2 });
  const pup = s.players[0].board.find(x => x.characterId === 'puppet');
  assert.ok(pup && pup.atk === 20 && pup.hp === 24 && pup.token);
});

test('Makima Domination attack and Public Safety home', () => {
  let s = game([put('makima', { atk: 30 })], [foeU(2, { atk: 40, hp: 100 }), foeU(3, { atk: 10, hp: 100 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[1].board.find(x => x.uid === 2).dominated, true);
  assert.equal(s.players[1].board.find(x => x.uid === 3).hp, 100 - 20);
  // home
  const hq = arenas.find(a => a.id === 'public-safety');
  let h = createMatch([hq, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  h.turnNo = 6; h.plays = 6;
  const card = by('makima'); h.players[0].hand = [card];
  h.players[0].board = [put('denji', { uid: 5, atk: 30, hp: 50, arena: 1 }), dummy(6, { atk: 10, arena: 0 })];
  h = apply(h, { type: 'play', cardId: card.id, arena: 0 });
  assert.equal(h.players[0].board.find(x => x.uid === 5).atk, 35); assert.equal(h.players[0].board.find(x => x.uid === 5).hp, 65);
  assert.equal(h.players[0].board.find(x => x.uid === 6).atk, 13);
});

test('Kikoru: the suit stores absorbed blows, the axe releases them, flight charges the suit', () => {
  let s = game([foeU(2, { atk: 40 })], [put('kikoru', { defending: true, hp: 90 })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  let k = s.players[1].board[0];
  assert.equal(k.stored, 12); assert.equal(k.hp, 90 - (20 - 12));
  s = apply(s, { type: 'end' }); s.players[1].board[0].stored = 24;
  s.players[0].board = [];
  s.players[0].board = [foeU(2, { hp: 200, maxHp: 200 }), foeU(3, { hp: 200, maxHp: 200 })];
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(200 - s.players[0].board.find(x => x.uid === 2).hp, by('kikoru').atk + 24);
  assert.equal(200 - s.players[0].board.find(x => x.uid === 3).hp, 8 + 12);
  assert.equal(s.players[1].board[0].stored, 0);
  // flight dive
  s = game([put('kikoru')], [foeU(2, { arena: 1, hp: 100 }), foeU(3, { arena: 1, hp: 100, atk: 5 })]);
  s = apply(s, { type: 'move', uid: 1, arena: 1 });
  assert.equal(s.players[1].board.find(x => x.uid === 2).hp, 90); assert.equal(s.players[0].board[0].stored, 8);
});

test('Aki: Kon joins and bites, the Curse Devil nail costs lifespan and strikes later, Future Eye foresees one blow, Kon returns for lifespan', () => {
  const card = by('aki');
  let s = createMatch(arenas.slice(0, 3), [[card, ...characters.filter(c => c.characterId !== 'aki').slice(0, P.deckSize - 1)], characters.slice(0, P.deckSize)]);
  s.turnNo = 6; s.plays = 5; s.players[1].board = [foeU(2, { atk: 40, defending: true })];
  s = apply(s, { type: 'play', cardId: card.id, arena: 0 });
  assert.ok(s.players[0].board.some(x => x.characterId === 'kon' && x.hp === 20));
  assert.equal(s.players[1].board[0].hp, 88); assert.equal(s.players[1].board[0].defending, false);
  // Curse nail
  s = game([put('aki', { atk: 28 }), { ...dummy(5), characterId: 'kon', hp: 20, maxHp: 20, atk: 14, token: true }], [foeU(2, { hp: 120, maxHp: 120 })]);
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  const aki = s.players[0].board[0];
  assert.equal(aki.maxHp, by('aki').hp - 6);
  const t = s.players[1].board[0];
  assert.equal(t.cursed, 28);                                         // 100+ max HP: heavy curse
  assert.equal(120 - t.hp, 28 + 10);                                  // the hit and Kon's bite
  s = apply(s, { type: 'end' });
  assert.equal(s.players[1].board[0].hp, 120 - 38 - 28);
  // Future Devil's Eye
  s = game([foeU(2, { atk: 30 })], [put('aki', { defending: true })]);
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[1].board[0].hp, by('aki').hp); assert.equal(s.players[0].board[0].hp, 90);
  s = game([foeU(2, { atk: 30 }), foeU(3, { atk: 30 })], [put('aki', { defending: true })]);
  s = apply(apply(s, { type: 'attack', uid: 2, target: 1 }), { type: 'attack', uid: 3, target: 1 });
  assert.equal(s.players[1].board[0].hp, by('aki').hp - (15 - 12));
  // Kon is called again for lifespan
  s = game([foeU(2)], [put('aki')]);
  s = apply(s, { type: 'end' });
  assert.ok(s.players[1].board.some(x => x.characterId === 'kon')); assert.equal(s.players[1].board.find(x => x.uid === 1).maxHp, by('aki').hp - 8);
  // Home (Public Safety HQ): lifespan for a curse each turn
  const hq = arenas.find(a => a.id === 'public-safety');
  s = createMatch([hq, arenas[0], arenas[1]], [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  s.turnNo = 6; s.players[0].board = [foeU(2, { hp: 100 })]; s.players[1].board = [put('aki', { arena: 0 }), dummy(9, { characterId: 'kon', hp: 5, atk: 1 })];
  s = apply(s, { type: 'end' });
  assert.equal(s.players[1].board.find(x => x.uid === 1).maxHp, by('aki').hp - 4);
  assert.equal(s.players[0].board[0].cursed, 12);
});
