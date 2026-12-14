import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText, perkText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { defenses } from '../src/engine/styles.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 1, hp: 100, maxHp: 100, atk: 30, anime: 'x', rarity: 'SR', used: false, defending: false, ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const put = (id, extra = {}, uid = 1) => { const c = by(id); return { ...c, uid, arena: 1, maxHp: c.hp, used: false, defending: false, ...extra }; };
const setup = (...units) => { const s = createMatch([arenas[0], arenas[1], arenas[2]], decks()); s.players[0].board = units; return s; };

test('Stark (R, Terra, Frieren) and Nanami (SR, Aqua, JJK) are fully wired into data and banners', () => {
  const stark = by('stark'), nanami = by('nanami');
  assert.equal(stark.rarity, 'R'); assert.equal(stark.anime, 'frieren'); assert.equal(stark.element, 'Terra');
  assert.equal(nanami.rarity, 'SR'); assert.equal(nanami.anime, 'jjk'); assert.equal(nanami.element, 'Aqua');
  for (const c of [stark, nanami]) {
    assert.equal(c.names.length, 4); assert.equal(c.why.length, 4);
   
    assert.ok(c.atkStyle && c.defStyle && c.perk && perkText[c.perk]);
  }
  assert.ok(bannerList.some(b => b.cardIds.includes('nanami')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.match(homeText(stark.home), /gain 4 attack/);
  assert.match(homeText(nanami.home), /lose 4 attack/);
  assert.equal(new Set(characters.map(c => c.characterId)).size, characters.length, 'no duplicate ids');
});

test('Eisen’s Axe: +10 against defenders (before the guard halves it) and it shatters shields', () => {
  const hitFor = extra => {
    let s = setup(put('stark'));
    s.players[1].board = [unit(2, { hp: 900, maxHp: 900, atk: 5, ...extra })];
    s = apply(s, { type: 'attack', uid: 1, target: 2 });
    return [900 - s.players[1].board[0].hp, s.players[1].board[0]];
  };
  const a = by('stark').atk;
  assert.equal(hitFor({})[0], a);
  assert.equal(hitFor({ defending: true })[0], Math.ceil((a + 10) / 2));
  assert.equal(hitFor({ sandUp: true })[1].sandUp, false, 'shield shattered');
});

test('Party’s Vanguard: +20 HP and a shield for Frieren/Fern when played beside them; Trembling Courage gives +10 attack once', () => {
  const play = board => {
    let s = setup(...board);
    s.players[0].hand = [by('stark')]; s.plays = 6;
    return apply(s, { type: 'play', cardId: 'stark.base', arena: 1 });
  };
  const withF = play([put('frieren', {}, 4)]);
  const st = withF.players[0].board.find(x => x.characterId === 'stark');
  const hp0 = by('stark').hp;
  assert.equal(st.hp, hp0 + 20); assert.equal(st.maxHp, hp0 + 20);
  assert.equal(withF.players[0].board.find(x => x.characterId === 'frieren').sandUp, true);
  const alone = play([]).players[0].board[0];
  assert.equal(alone.hp, hp0); assert.equal(alone.maxHp, hp0);
  // Courage: first time below half HP.
  let s = setup(put('stark', { hp: 60, maxHp: 118 }));
  const base = s.players[0].board[0].atk;
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 30 })];
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[0].board[0].atk, base + 10); assert.equal(s.players[0].board[0].braved, true);
  s.players[1].board[0].used = false; s.actions = 9;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[0].board[0].atk, base + 10, 'only once');
});

test('Trembling guard takes 6 less, 14 less below half HP', () => {
  const t = hp => defenses.trembling.take({ t: { hp, maxHp: 100 }, dealt: 30 });
  assert.equal(t(80), 24); assert.equal(t(40), 16);
});

test('Ratio Technique: +10 against enemies at 70% HP or more', () => {
  const dmg = hp => {
    let s = setup(put('nanami'));
    s.players[1].board = [unit(2, { hp, maxHp: 100, atk: 5 })];
    s = apply(s, { type: 'attack', uid: 1, target: 2 });
    return hp - s.players[1].board[0].hp;
  };
  assert.equal(dmg(100), 37); assert.equal(dmg(70), 37); assert.equal(dmg(69), 27);
});

test('Overtime: after three of his own turns he deals +12 and heals 6 each turn; overtime guard takes 12 less', () => {
  let s = setup(put('nanami', { hp: 60 }));
  s.players[1].board = [unit(2, { hp: 50, maxHp: 100, atk: 5, used: true })];
  const night = () => { s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' }); };
  night(); night();
  assert.equal(s.players[0].board[0].hours, 2); assert.equal(s.players[0].board[0].hp, 60, 'no healing before overtime');
  night();
  const n = s.players[0].board[0];
  assert.equal(n.hours, 3); assert.equal(n.hp, 66);
  s.players[1].board[0].used = true;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(50 - s.players[1].board[0].hp, 27 + 12);
  const g = hours => defenses.overtimeguard.take({ t: { hours }, dealt: 30 });
  assert.equal(g(0), 24); assert.equal(g(3), 18);
});
