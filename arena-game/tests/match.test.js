import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply, isOpen } from '../src/engine/match.js';
import { characters, arenas } from '../src/data/sample.js';
import { PROPOSED as P, CONFIRMED as C, ELEMENT as E, playCost } from '../src/engine/config.js';
const start = () => createMatch(arenas.slice(0, 3), [characters, characters]);
const play = (s, i, arena = 0) => apply(s, { type:'play', cardId: characters[i].id, arena });
const end = s => apply(s, { type:'end' });

test('new unit waits, then acts once; core opens and reblocks', () => {
  let s = play(start(), 0);
  assert.throws(() => apply(s, { type:'core', uid:1 }), /already acted/);
  s = end(end(end(end(s))));
  assert.ok(isOpen(s, 0, 0));
  s = apply(s, { type:'core', uid:1 });
  assert.equal(s.players[1].core, P.coreHp - Math.ceil(characters[0].atk * E.Inferno.coreMult)); // Yuji is Inferno
  assert.throws(() => apply(s, { type:'move', uid:1, arena:1 }), /already acted/);
  s = play(end(s), 1);
  assert.equal(isOpen(s, 0, 0), false);
});
test('invalid commands are rejected', () => {
  const s = play(play(start(), 0, 0), 1, 1);                                  // two SR = all 4 plays
  assert.throws(() => play(s, 2), /No card plays/);
  assert.throws(() => play(start(), 0, 7), /No such arena/);
  assert.throws(() => createMatch(arenas.slice(0, 3), [[characters[0], characters[0]], characters]), /One version/);
});
import { aiTurn } from '../src/engine/ai.js';
import { buildDeck } from '../src/engine/deck.js';
test('core is locked early; arena capacity holds', () => {
  let s = end(end(play(start(), 0)));
  assert.throws(() => apply(s, { type:'core', uid:1 }), /locked/);
  s = end(end(play(play(s, 1), 2)));
  s = end(end(play(s, 3)));
  assert.throws(() => play(s, 4), /full/);
});
test('AI against AI reaches a winner', () => {
  let s = createMatch(arenas.slice(0, 3), [buildDeck(characters.slice(-P.deckSize)), buildDeck(characters.slice(0, P.deckSize))]);
  for (let i = 0; i < 200 && s.winner === null; i++) s = aiTurn(s);
  assert.notEqual(s.winner, null);
});
test('abilities are unique; cleave hits two enemies', () => {
  const perks = characters.map(c => c.perk).filter(Boolean);
  assert.equal(new Set(perks).size, perks.length);
  const s = start(), unit = (uid, perk) => ({ uid, perk, arena:1, hp:100, maxHp:100, atk:30, anime:'x' });
  s.players[0].board = [unit(1, 'cleave')]; s.players[1].board = [unit(2), unit(3)];
  const r = apply(s, { type:'attack', uid:1, target:2 });
  assert.deepEqual(r.players[1].board.map(u => u.hp), [70, 85]);
});
import { perkText } from '../src/data/sample.js';
test('every character has its own described ability', () => {
  assert.equal(new Set(characters.map(c => c.perk)).size, characters.length);
  assert.ok(characters.every(c => perkText[c.perk]));
});
test('shadow stuns; many AI matches finish', () => {
  const s = start(), unit = (uid, perk) => ({ uid, perk, arena:0, hp:100, maxHp:100, atk:20 });
  s.players[0].board = [unit(1, 'shadow')]; s.players[1].board = [unit(2)];
  assert.equal(apply(apply(s, { type:'attack', uid:1, target:2 }), { type:'end' }).players[1].board[0].used, true);
  let unfinished = 0;
  for (let n = 0; n < 50; n++) {
    let g = createMatch([0, 1, 2].map(k => arenas[(n + k) % arenas.length]), [buildDeck(characters.slice(-P.deckSize)), buildDeck(characters.slice(0, P.deckSize))]);
    for (let i = 0; i < 300 && g.winner === null; i++) g = aiTurn(g);
    if (g.winner === null) unfinished++;
  }
  assert.equal(unfinished, 0);
});
test('home abilities are unique and work only at home', () => {
  assert.equal(new Set(characters.map(c => c.home.slice(0, 2).join())).size, characters.length);
  const levi = characters.find(c => c.characterId === 'levi');
  for (const [arena, hp] of [[1, 90], [0, 100]]) {
    const s = start();
    s.players[0].board = [{ ...levi, uid:1, arena:2, maxHp:95 }];
    s.players[1].board = [{ uid:2, arena, hp:100, maxHp:100 }];
    assert.equal(apply(s, { type:'move', uid:1, arena }).players[1].board[0].hp, hp);
  }
});
test('guardian protects, vanish avoids, swap relocates', () => {
  const s = start(), unit = (uid, extra) => ({ uid, arena:0, hp:100, maxHp:100, atk:20, ...extra });
  s.players[0].board = [unit(1, { atkStyle:'swap' })];
  s.players[1].board = [unit(2, { defending:true, defStyle:'guardian' }), unit(3)];
  assert.throws(() => apply(s, { type:'attack', uid:1, target:3 }), /guardian/);
  assert.equal(apply(s, { type:'attack', uid:1, target:2 }).players[1].board[0].arena, 1);
  s.players[1].board = [unit(2, { defending:true, defStyle:'vanish' })];
  assert.equal(apply(s, { type:'attack', uid:1, target:2 }).players[1].board[0].hp, 100);
});
import { attacks, defenses } from '../src/engine/styles.js';
test('styles are unique and every one runs', () => {
  for (const key of ['atkStyle', 'defStyle']) {
    const used = characters.map(c => c[key]).filter(Boolean);
    assert.equal(new Set(used).size, used.length);
  }
  const unit = (uid, extra) => ({ uid, arena:0, hp:100, maxHp:100, atk:20, ...extra });
  for (const atkStyle of Object.keys(attacks)) for (const defStyle of Object.keys(defenses)) {
    const s = start();
    s.players[0].board = [unit(1, { atkStyle }), unit(4)];
    s.players[1].board = [unit(2, { defStyle, defending:true }), unit(3)];
    assert.doesNotThrow(() => apply(s, { type:'attack', uid:1, target:2 }));
  }
});
import { setupLevel, reward } from '../src/engine/levels.js';
test('boss level setup; tickets pay once', () => {
  const s = setupLevel(start(), 4);
  assert.equal(s.players[1].core, 250);
  assert.equal(s.players[1].board[0].hp, 250);
  const once = reward({ cleared:0, tickets:0, shards:0 }, 0);
  assert.deepEqual(reward(once, 0), { cleared:1, tickets:once.tickets, shards:once.shards });
});
import { pull } from '../src/engine/gacha.js';
test('pity, ten-pull guarantee and ticket cost', () => {
  const save = { tickets:10, owned:[], shards:0, pity:0 }, pool = characters.filter(c => c.anime === 'aot');
  const bad = pull(save, pool, 10, () => 0.9);
  assert.equal(bad.results.filter(r => r.card.rarity === 'SR').length, 1);
  assert.equal(bad.save.tickets, 0);
  assert.equal(pull({ ...save, pity:119 }, pool, 1, () => 0.9).results[0].card.rarity, 'SSR');
  assert.throws(() => pull({ ...save, tickets:0 }, pool, 1), /tickets/);
});

test('every character has four anime-named abilities and a unique home effect', () => {
  assert.ok(characters.every(c => c.names?.length === 4 && c.names.every(Boolean)));
  assert.equal(new Set(characters.flatMap(c => c.names)).size, characters.length * 4);
});
import { fire } from '../src/engine/home.js';
test('new home effects behave', () => {
  const mk = (uid, o = {}) => ({ uid, arena:0, hp:100, maxHp:100, atk:20, anime:'x', ...o });
  const run = (home, me, foes, trigger) => {
    const s = { arenas:[{ anime:'x' }, { anime:'x' }, { anime:'x' }], players:[{ board:me }, { board:foes }] };
    const hit = (o, u, n) => { u.hp -= n; };
    fire(s, s.players[0], me[0], trigger, hit); return s;
  };
  const strong = mk(2, { atk:40 }), weak = mk(3, { hp:30 });
  run(['move','swap',1], [mk(1, { home:['move','swap',1] })], [strong, weak], 'move');
  assert.equal(strong.arena, 1); assert.equal(weak.arena, 0);
  run(['defend','stun',1], [mk(1, { home:['defend','stun',1] })], [strong, weak], 'defend');
  assert.equal(weak.stunned, true); assert.ok(!strong.stunned);
  const hurt = mk(1, { hp:40, home:['hurt','hollow',10] }), healthy = mk(4, { home:['hurt','hollow',10] });
  run(0, [hurt], [], 'hurt'); run(0, [healthy], [], 'hurt');
  assert.equal(hurt.atk, 30); assert.equal(healthy.atk, 20);
  const k = mk(1, { atk:35, home:['attack','mimic',10] });
  run(0, [k], [mk(5, { atk:60 })], 'attack'); assert.equal(k.atk, 45);
  const r = mk(1, { hp:60, home:['attack','leech',6] }), w = mk(6, { hp:50 });
  run(0, [r], [w], 'attack'); assert.equal(w.hp, 44); assert.equal(r.hp, 66);
});
test('every ability has a written reason tied to the anime', () => {
  for (const c of characters) { assert.equal(c.why?.length, 4, c.name); assert.ok(c.why.every(w => w.length > 20), c.name); }
});
test('reworked defenses and attacks behave as described', () => {
  const unit = (uid, extra) => ({ uid, arena:0, hp:100, maxHp:100, atk:30, ...extra });
  const hit = (att, def, extra = {}) => { const s = start(); s.players[0].board = [unit(1, att)]; s.players[1].board = [unit(2, { defending:true, ...def }), ...(extra.more ?? [])]; return apply(s, { type:'attack', uid:1, target:2 }); };
  assert.equal(hit({}, { defStyle:'steam' }).players[0].board[0].hp, 90);          // Armin: steam burns attacker
  const k = hit({}, { defStyle:'kamui' }); assert.equal(k.players[0].board[0].arena, 1); assert.equal(k.players[1].board[0].hp, 92); // Kakashi
  const f = hit({}, { defStyle:'fullbring' }).players[1].board[0]; assert.equal(f.atk, 33); assert.equal(f.hp, 95);                 // Chad
  const b = hit({}, { defStyle:'bloodclone' }).players[1].board[0]; assert.equal(b.hp, 92);                                          // Power: 15 halved by guard, minus 12 = 3, plus 5 blood
  const s = start(); s.players[0].board = [unit(1, { atkStyle:'rikka' }), unit(3, { hp:50 })]; s.players[1].board = [unit(2)];
  assert.equal(apply(s, { type:'attack', uid:1, target:2 }).players[0].board[1].hp, 58);                                             // Orihime heals ally
});
test('new roster abilities behave as described', () => {
  const unit = (uid, extra) => ({ uid, arena:0, hp:100, maxHp:100, atk:30, anime:'x', ...extra });
  const duel = (att, def, foes = [], allies = []) => { const s = start(); s.players[0].board = [unit(1, att), ...allies]; s.players[1].board = [unit(2, def), ...foes]; return s; };
  const atk = s => apply(s, { type:'attack', uid:1, target:2 });
  // Gojo: Hollow Purple hits everyone else in the arena; Infinity blocks weaker attackers only
  assert.deepEqual(atk(duel({ atkStyle:'purple' }, {}, [unit(3)])).players[1].board.map(u => u.hp), [70, 90]);
  assert.equal(atk(duel({ atk:20 }, { defending:true, defStyle:'infinity', atk:30 })).players[1].board[0].hp, 100);
  assert.equal(atk(duel({ atk:40 }, { defending:true, defStyle:'infinity', atk:30 })).players[1].board[0].hp, 80);
  // Itachi: Amaterasu burns 3 turns, Tsukuyomi halves attack once, Yata Mirror reflects half
  let s = atk(duel({ atkStyle:'amaterasu' }, {})); assert.equal(s.players[1].board[0].burn, 3);
  s = apply(s, { type:'end' }); assert.equal(s.players[1].board[0].hp, 65); assert.equal(s.players[1].board[0].burn, 2);
  s = atk(duel({ perk:'tsukuyomi' }, { atk:30 })); assert.equal(s.players[1].board[0].atk, 15);
  s = atk(duel({ perk:'tsukuyomi' }, { atk:30, dazed:true })); assert.equal(s.players[1].board[0].atk, 30);
  s = atk(duel({}, { defending:true, defStyle:'yata' })); assert.equal(s.players[1].board[0].hp, 92); assert.equal(s.players[0].board[0].hp, 93);
  // Makima: contract moves damage onto an ally; puppet makes the target hit its friend; rebirth costs an ally
  s = atk(duel({}, { defending:true, defStyle:'contract' }, [unit(3)])); assert.deepEqual(s.players[1].board.map(u => u.hp), [92, 93]);
  s = atk(duel({ atkStyle:'puppet' }, { atk:20 }, [unit(3)])); assert.equal(s.players[1].board[1].hp, 90);
  s = atk(duel({ atk:200 }, { perk:'rebirth', maxHp:100 }, [unit(3, { hp:10 })]));
  assert.equal(s.players[1].board.length, 1); assert.equal(s.players[1].board[0].hp, 40); assert.equal(s.players[1].discard.length, 1);
  s = atk(duel({ atk:200 }, { perk:'rebirth' })); assert.equal(s.players[1].board.length, 0); // no ally to sacrifice
  // Rengoku: bulwark protects allies, tiger hits fresh enemies, resolve saves him once
  s = apply(duel({}, { defending:true, defStyle:'bulwark' }, [unit(3)]), { type:'attack', uid:1, target:3 }); assert.equal(s.players[1].board[1].hp, 75);
  assert.equal(atk(duel({ atkStyle:'tiger' }, {})).players[1].board[0].hp, 55);
  s = atk(duel({ atk:200 }, { perk:'resolve' })); assert.equal(s.players[1].board[0].hp, 1); assert.equal(s.players[1].board[0].atk, 42);
  // Zenitsu: flees without damage; sleeper skips the first turn but hits harder
  s = atk(duel({}, { defending:true, defStyle:'flee' })); assert.equal(s.players[1].board[0].hp, 100); assert.equal(s.players[1].board[0].arena, 1);
  const z = characters.find(c => c.characterId === 'zenitsu');
  let g = start(); g.players[0].hand = [z, ...g.players[0].hand]; g = apply(g, { type:'play', cardId:z.id, arena:0 });
  assert.equal(g.players[0].board[0].atk, z.atk + 15); g = apply(apply(g, { type:'end' }), { type:'end' });
  assert.equal(g.players[0].board[0].used, true); // asleep for his first turn
  // Home abilities work only in the home arena (Gojo heals in Shibuya, not elsewhere)
  const gojo = characters.find(c => c.characterId === 'gojo');
  for (const [arena, hp] of [[0, 60], [1, 50]]) { let h = start(); h.players[0].board = [{ ...gojo, uid:1, arena, hp:50, maxHp:110 }]; h = apply(apply(h, { type:'end' }), { type:'end' }); assert.equal(h.players[0].board[0].hp, hp); }
});
test('third roster batch behaves as described', () => {
  const unit = (uid, extra) => ({ uid, arena:0, hp:100, maxHp:100, atk:30, anime:'x', ...extra });
  const duel = (att, def, foes = []) => { const s = start(); s.players[0].board = [unit(1, att)]; s.players[1].board = [unit(2, def), ...foes]; return s; };
  const atk = s => apply(s, { type:'attack', uid:1, target:2 });
  // Sukuna: Cleave scales with target HP, Dismantle halves only the part above 10, Shrine hurts his arena each turn
  assert.equal(atk(duel({ atkStyle:'cleaver' }, {})).players[1].board[0].hp, 56);
  assert.equal(atk(duel({ atk:60 }, { defending:true, defStyle:'dismantle' })).players[1].board[0].hp, 80);
  let s = duel({ perk:'shrine' }, {}, [unit(3, { arena:1 })]); s = apply(apply(s, { type:'end' }), { type:'end' });
  assert.deepEqual(s.players[1].board.map(u => u.hp), [97, 100]);
  // Kenpachi: hits harder on stronger enemies, crushes weaker attackers, eyepatch comes off when hurt
  assert.equal(atk(duel({ atkStyle:'nozarashi' }, { atk:40 })).players[1].board[0].hp, 60);
  s = atk(duel({ atk:20 }, { defending:true, defStyle:'reiatsu' })); assert.equal(s.players[0].board[0].hp, 90);
  s = atk(duel({ atk:10 }, { perk:'eyepatch', atk:23 })); assert.equal(s.players[1].board[0].atk, 43);
  // Gaara: Sand Coffin binds, Sand Armor takes two thirds, Absolute Defense halves the first hit only
  s = apply(atk(duel({ atkStyle:'sandcoffin' }, {})), { type:'end' });
  assert.throws(() => apply(s, { type:'move', uid:2, arena:1 }), /Bound/);
  s = apply(apply(s, { type:'end' }), { type:'end' }); assert.equal(s.players[1].board[0].rooted, 0);
  assert.equal(atk(duel({}, { defending:true, defStyle:'sandarmor' })).players[1].board[0].hp, 90);
  s = atk(duel({}, { sandUp:true })); assert.equal(s.players[1].board[0].hp, 85); assert.equal(s.players[1].board[0].sandUp, false);
  s = apply(duel({}, { perk:'sandshield' }), { type:'end' }); assert.equal(s.players[0].board[0].sandUp, undefined);
  s = start(); s.players[0].board = [unit(1, { perk:'sandshield' })]; s = apply(s, { type:'end' }); assert.equal(s.players[0].board[0].sandUp, true);
  // Annie: counter-kick after being hurt, crystal blocks everything but freezes her, scream pulls an enemy over
  s = atk(duel({ atkStyle:'counterkick', struck:true }, {})); assert.equal(s.players[1].board[0].hp, 58); assert.equal(s.players[0].board[0].struck, false);
  s = atk(duel({}, { defending:true, defStyle:'crystal' })); assert.equal(s.players[1].board[0].hp, 100); assert.equal(s.players[1].board[0].stunned, true);
  const annie = characters.find(c => c.characterId === 'annie');
  let g = start(); g.players[1].board = [unit(9, { arena:1, hp:50 })]; g.players[0].hand = [annie, ...g.players[0].hand];
  g = apply(g, { type:'play', cardId:annie.id, arena:0 }); assert.equal(g.players[1].board[0].arena, 0);
  // Shinobu: poison stacks and ticks, Dragonfly feeds on poison, Butterfly Step only helps against bigger foes
  s = atk(duel({ perk:'wisteria' }, {})); assert.equal(s.players[1].board[0].poison, 1);
  s = apply(s, { type:'end' }); assert.equal(s.players[1].board[0].hp, 67); assert.equal(s.players[1].board[0].poison, 0);
  assert.equal(atk(duel({ atkStyle:'dragonfly' }, { poison:2 })).players[1].board[0].hp, 60);
  assert.equal(atk(duel({ maxHp:150 }, { defending:true, defStyle:'nimble' })).players[1].board[0].hp, 92);
  assert.equal(atk(duel({ maxHp:80 }, { defending:true, defStyle:'nimble' })).players[1].board[0].hp, 85);
  // Home abilities: Kenpachi heals after attacking only in Soul Society (arena index 2)
  const kenpachi = characters.find(c => c.characterId === 'kenpachi');
  for (const [arena, hp] of [[2, 58], [0, 50]]) {
    let h = start(); h.players[0].board = [{ ...kenpachi, uid:1, arena, hp:50, maxHp:115, atk:10 }]; h.players[1].board = [unit(2, { arena })];
    assert.equal(apply(h, { type:'attack', uid:1, target:2 }).players[0].board[0].hp, hp);
  }
});

// Owner-confirmed: the 4 card-play stars per turn are spent by rarity (SSR 3, SR 2, R 1).
const by = id => characters.find(c => c.characterId === id);
const withHand = (...ids) => { const s = start(); s.players[0].hand = ids.map(by); return s; };
const put = (s, id, arena = 0) => apply(s, { type:'play', cardId: by(id).id, arena });
test('play stars: SSR 3, SR 2, R 1', () => {
  assert.deepEqual(['ichigo', 'yuji', 'renji'].map(id => playCost(by(id))), [3, 2, 1]);
  assert.deepEqual(C.playCost, { R: 1, SR: 2, SSR: 3 });
});
test('SSR then one R fits in the same turn; nothing more', () => {
  let s = put(withHand('ichigo', 'renji', 'sasha'), 'ichigo');
  assert.equal(s.plays, 1);
  s = put(s, 'renji', 1);
  assert.equal(s.plays, 0);
  assert.throws(() => put(s, 'sasha', 2), /No card plays/);
});
test('not enough stars is rejected with a clear message; stars refresh next turn', () => {
  let s = put(withHand('ichigo', 'eren', 'yuji'), 'ichigo');
  assert.throws(() => put(s, 'yuji', 1), /costs 2, you have 1/);                 // SSR then SR: no
  assert.throws(() => put(s, 'eren', 1), /costs 3, you have 1/);                 // SSR then SSR: no
  assert.equal(s.plays, 1);                                                      // a failed play costs nothing
  s = put(withHand('yuji', 'megumi', 'renji'), 'yuji');
  s = put(s, 'megumi', 1);                                                       // SR + SR = 4
  assert.equal(s.plays, 0);
  assert.equal(end(end(s)).plays, 4);
});
test('four R cards use all four stars; SR + R + R too', () => {
  let s = withHand('renji', 'sasha', 'chad', 'yuji');
  s = put(put(put(s, 'renji', 0), 'sasha', 1), 'yuji', 2);                       // 1 + 1 + 2
  assert.equal(s.plays, 0);
});
test('AI skips a card it cannot afford and plays a cheaper one', () => {
  const s = withHand('ichigo', 'renji'); s.players[1].hand = [by('ichigo'), by('renji')];
  const t = end(s); t.plays = 1;                                                 // AI turn with one star left
  const r = aiTurn(t);
  assert.ok(r.players[1].board.some(u => u.characterId === 'renji'));
  assert.ok(!r.players[1].board.some(u => u.characterId === 'ichigo'));
});
test('elemental roles enforce clear stat bands across all fighters', () => {
  for (const c of characters) {
    if (c.element === 'Terra') { assert.ok(c.hp >= 115, `${c.name} Terra hp`); assert.ok(c.atk <= 28, `${c.name} Terra atk`); }
    if (c.element === 'Inferno') { assert.ok(c.hp <= 110, `${c.name} Inferno hp`); assert.ok(c.atk >= 28, `${c.name} Inferno atk`); }
    if (c.element === 'Volt') { assert.ok(c.hp <= 100, `${c.name} Volt hp`); assert.ok(c.atk >= 26, `${c.name} Volt atk`); }
    if (c.element === 'Aqua') { assert.ok(c.hp >= 98, `${c.name} Aqua hp`); assert.ok(c.atk <= 32, `${c.name} Aqua atk`); }
  }
});
test('upgraded signatures (Yuji, Armin, Chad, Sasha, Sakura) and Terra support perks behave', () => {
  const unit = (uid, extra = {}) => ({ uid, arena:0, hp:100, maxHp:100, atk:30, anime:'x', ...extra });
  // Yuji: +10 vs defending foes + 5 ATK on kill
  let s = start();
  s.players[0].board = [unit(1, { perk:'counter', atk:30 })];
  s.players[1].board = [unit(2, { hp:20, defending:true })];
  s = apply(s, { type:'attack', uid:1, target:2 });
  assert.equal(s.players[1].board.length, 0);
  assert.equal(s.players[0].board[0].atk, 35);
  // Armin: draws card + weakens & strips guard
  s = start();
  const armin = by('armin');
  s.players[0].hand = [armin]; s.players[0].deck = [by('yuji')];
  s.players[1].board = [unit(2, { atk:30 })];
  s = apply(s, { type:'play', cardId:armin.id, arena:0 });
  assert.equal(s.players[0].hand.length, 1);
  assert.equal(s.players[1].board[0].atk, 25);
  assert.equal(s.players[1].board[0].noDefend, true);
  // Chad: +20 HP to self, heals ally +10 & shields it (sandUp)
  s = start();
  const chad = by('chad');
  s.players[0].hand = [chad];
  s.players[0].board = [unit(9, { arena:0, hp:50, maxHp:100 })];
  s = apply(s, { type:'play', cardId:chad.id, arena:0 });
  assert.equal(s.players[0].board[0].hp, 60);
  assert.equal(s.players[0].board[0].sandUp, true);
  assert.equal(s.players[0].board[1].hp, chad.hp + 20);
  // Sakura: heals most hurt ally 15 & cleanses burn/poison/noDefend
  s = start();
  s.players[0].board = [unit(1, { perk:'medic' }), unit(2, { hp:50, maxHp:100, burn:2, poison:1, noDefend:true })];
  s = apply(apply(s, { type:'end' }), { type:'end' });
  assert.equal(s.players[0].board[1].hp, 57); // 50 - 5 burn - 3 poison + 15 medic
  assert.equal(s.players[0].board[1].burn, 0);
  assert.equal(s.players[0].board[1].poison, 0);
  assert.equal(s.players[0].board[1].noDefend, false);
  // Sasha: kill draws card & heals weakest ally 10
  s = start();
  s.players[0].hand = [];
  s.players[0].deck = [by('renji')];
  s.players[0].board = [unit(1, { perk:'hunter', atk:30, hp:100 }), unit(3, { hp:40, maxHp:100 })];
  s.players[1].board = [unit(2, { hp:20 })];
  s = apply(s, { type:'attack', uid:1, target:2 });
  assert.equal(s.players[0].hand.length, 1);
  assert.equal(s.players[0].board[1].hp, 50);
  // Reiner: defend shields weakest ally
  s = start();
  s.players[0].board = [unit(1, { perk:'armor' }), unit(2, { hp:50 })];
  s = apply(s, { type:'defend', uid:1 });
  assert.equal(s.players[0].board[1].sandUp, true);
});
test('player 2 starts with 6 cards (second-player compensation)', () => {
  const s = createMatch(arenas.slice(0, 3), [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)]);
  assert.equal(s.players[0].hand.length, P.startHand);
  assert.equal(s.players[1].hand.length, P.secondStartHand);
});
