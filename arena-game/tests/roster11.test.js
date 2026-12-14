import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, apply } from '../src/engine/match.js';
import { characters, arenas, homeText } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { poolOf } from '../src/engine/banners.js';
import { PROPOSED as P } from '../src/engine/config.js';

const unit = (uid, extra = {}) => ({ uid, arena: 0, hp: 100, maxHp: 100, atk: 30, anime: 'x', rarity: 'SR', ...extra });
const by = id => characters.find(c => c.characterId === id);
const decks = () => [characters.slice(0, P.deckSize), characters.slice(0, P.deckSize)];
const setup = (extra = {}) => {
  const e = by('endeavor');
  const s = createMatch([arenas[0], arenas[1], arenas[2]], decks());
  s.players[0].board = [{ ...e, uid: 1, arena: 0, maxHp: e.hp, used: false, defending: false, ...extra }];
  return s;
};

test('Endeavor (11th roster batch): SSR Inferno My Hero Academia hero, wired into data and banners', () => {
  const e = by('endeavor');
  assert.ok(e);
  assert.equal(e.anime, 'mha'); assert.equal(e.rarity, 'SSR'); assert.equal(e.element, 'Inferno');
  assert.ok(e.hp >= 96 && e.atk <= 42);
  assert.ok(bannerList.some(b => b.cardIds.includes('endeavor')));
  assert.equal(poolOf(allBanner, characters).length, characters.length);
  assert.equal(e.names.length, 4); assert.equal(e.why.length, 4);
  assert.match(homeText(e.home), /enemies here take 5/);
});

test('Flashfire Fist: Heat adds +3 attack per stack; the 4th attack is Prominence Burn (arena blast + burn, 12 recoil, Heat resets)', () => {
  let s = setup();
  s.players[1].board = [unit(2, { hp: 500, maxHp: 500, atk: 5 }), unit(3, { hp: 500, maxHp: 500, atk: 5 })];
  const hpOf = (st, uid) => st.players[1].board.find(x => x.uid === uid).hp;
  let prev = hpOf(s, 2), dmg = [];
  for (let i = 0; i < 3; i++) {
    s.players[0].board[0].used = false; s.actions = 9;
    s = apply(s, { type: 'attack', uid: 1, target: 2 });
    dmg.push(prev - hpOf(s, 2)); prev = hpOf(s, 2);
  }
  assert.equal(s.players[0].board[0].heat, 3);
  assert.equal(dmg[1] - dmg[0], 3); assert.equal(dmg[2] - dmg[1], 3);
  const other = hpOf(s, 3), myHp = s.players[0].board[0].hp;
  s.players[0].board[0].used = false; s.actions = 9;
  s = apply(s, { type: 'attack', uid: 1, target: 2 });
  assert.equal(s.players[0].board[0].heat, 0);
  assert.equal(hpOf(s, 3), other - 10, 'splash 10 on the other enemy');
  assert.equal(s.players[1].board.find(x => x.uid === 3).burn, 2);
  assert.equal(s.players[1].board.find(x => x.uid === 2).burn, 2);
  assert.equal(myHp - s.players[0].board[0].hp, 12 + 5 * 0, 'overheat recoil'); // home blast also does not hit himself
});

test('Hellflame Wall: defending cuts damage and sets the attacker on fire', () => {
  let s = setup({ hp: 108 });
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 40, used: false })];
  s.players[0].board[0].defending = true;
  s = apply(s, { type: 'attack', uid: 2, target: 1 });
  assert.equal(s.players[1].board[0].burn, 1);
  assert.ok(108 - s.players[0].board[0].hp <= 12);
});

test('Hellflame: each turn burning enemies here take 4 extra and heal him 4 each', () => {
  let s = setup({ hp: 80 });
  s.players[1].board = [unit(2, { hp: 100, burn: 3 }), unit(3, { hp: 100, burn: 0 }), unit(4, { hp: 100, burn: 2, arena: 1 })];
  s = apply(s, { type: 'end' }); s = apply(s, { type: 'end' });
  const foe = uid => s.players[1].board.find(x => x.uid === uid);
  assert.equal(s.players[0].board[0].hp, 84); // only one burning enemy in his arena
  assert.ok(foe(3).hp === 100 && foe(4).hp > 90);
  assert.ok(foe(2).hp < 100 - 4);
});

test('Atonement: once, Endeavor takes a fatal blow meant for Todoroki (-25 HP, Shoto survives at 20)', () => {
  const todo = by('todoroki');
  let s = setup({ hp: 108 });
  s.players[0].board.push({ ...todo, uid: 5, arena: 0, maxHp: todo.hp, hp: 10, used: false, defending: false });
  s = apply(s, { type: 'end' });
  s.players[1].board = [unit(2, { atk: 60, used: false })];
  s = apply(s, { type: 'attack', uid: 2, target: 5 });
  const shoto = s.players[0].board.find(x => x.uid === 5), e = s.players[0].board.find(x => x.uid === 1);
  assert.ok(shoto, 'Shoto survived'); assert.equal(shoto.hp, 20);
  assert.equal(e.hp, 108 - 25); assert.equal(e.vowed, true);
  // Only once.
  shoto.hp = 5; s.players[1].board[0].used = false;
  s = apply(s, { type: 'attack', uid: 2, target: 5 });
  assert.ok(!s.players[0].board.some(x => x.uid === 5));
});
