import test from 'node:test';
import assert from 'node:assert/strict';
import { bannerList, allBanner, DAY_MS } from '../src/data/banners.js';
import { characters } from '../src/data/sample.js';
import { bannerAt, schedule, bannerHistory, isActive, poolOf, effectiveRates, resolveRarity } from '../src/engine/banners.js';
import { pull, ssrRateForPull } from '../src/engine/gacha.js';
const save = (o = {}) => ({ cleared: 0, tickets: 50, owned: [], shards: 0, pity: 0, ...o });

test('every banner card id is a real character and no banner is empty', () => {
  const ids = new Set(characters.map(c => c.characterId));
  for (const b of bannerList) { assert.ok(b.cardIds.length >= 3, b.id); b.cardIds.forEach(id => assert.ok(ids.has(id), `${b.id}:${id}`)); }
});
test('a banner lasts exactly 24 hours and the next one starts when it ends', () => {
  const t = 10 * DAY_MS + 12345, a = bannerAt(bannerList, t), b = bannerAt(bannerList, a.endsAt);
  assert.equal(a.endsAt - a.startsAt, DAY_MS); assert.equal(b.startsAt, a.endsAt); assert.notEqual(a.id, b.id);
  assert.ok(isActive(a, t)); assert.ok(!isActive(a, a.endsAt)); assert.ok(isActive(a, a.startsAt));
});
test('schedule rotates through every banner', () => {
  const seen = new Set(schedule(bannerList, 0, bannerList.length).map(b => b.id));
  assert.equal(seen.size, bannerList.length);
});
test('bannerHistory returns past, active, and upcoming banners cleanly', () => {
  const hist = bannerHistory(bannerList, 5 * DAY_MS + 1000, 3, 4);
  assert.equal(hist.length, 8);
  assert.equal(hist.filter(b => b.status === 'past').length, 3);
  assert.equal(hist.filter(b => b.status === 'active').length, 1);
  assert.equal(hist.filter(b => b.status === 'upcoming').length, 4);
  assert.equal(hist[3].status, 'active');
  assert.equal(hist[3].id, bannerAt(bannerList, 5 * DAY_MS + 1000).id);
});
test('effective rates always add up to 100 and only use rarities in the pool', () => {
  for (const b of bannerList) { const p = poolOf(b, characters), r = effectiveRates(p);
    assert.equal(r.SSR + r.SR + r.R, 100, b.id);
    for (const k of ['SSR', 'SR', 'R']) if (r[k] > 0) assert.ok(p.some(c => c.rarity === k), `${b.id} ${k}`); }
});
test('a pool without R sends R rolls to SR (no crash)', () => {
  const p = poolOf(bannerList.find(b => b.id === 'leaf'), characters);
  assert.equal(resolveRarity('R', p), 'SR');
  const r = pull(save(), p, 10, () => 0.9);
  assert.equal(r.results.length, 10); r.results.forEach(x => assert.ok(p.includes(x.card)));
});
test('every banner survives 200 ten-pulls with random numbers', () => {
  for (const b of bannerList) { const p = poolOf(b, characters);
    for (let i = 0; i < 200; i++) { const r = pull(save(), p, 10); r.results.forEach(x => assert.ok(p.includes(x.card))); } }
});
test('pulling from an expired banner is refused and costs nothing', () => {
  const b = bannerAt(bannerList, 5 * DAY_MS), p = poolOf(b, characters), s = save();
  assert.throws(() => pull(s, p, 1, Math.random, b, b.endsAt), /expired/);
  assert.equal(s.tickets, 50);
  assert.doesNotThrow(() => pull(s, p, 1, Math.random, b, b.startsAt + 1));
});
test('SSR chance is 1% through pull 90, then rises by 0.7 points, with a guarantee at 120', () => {
  assert.equal(ssrRateForPull(1), 0.01);
  assert.equal(ssrRateForPull(90), 0.01);
  assert.equal(ssrRateForPull(91), 0.017);
  assert.equal(ssrRateForPull(92), 0.024);
  assert.equal(ssrRateForPull(100), 0.08);
  assert.ok(Math.abs(ssrRateForPull(110) - 0.15) < 1e-12);
  assert.ok(Math.abs(ssrRateForPull(119) - 0.213) < 1e-12);
  assert.equal(ssrRateForPull(120), 1);
});
test('SSR hard pity triggers on pull 120 and resets the pity counter', () => {
  const p = poolOf(bannerList.find(b => b.id === 'paradis'), characters);
  const r = pull(save({ pity: 119 }), p, 1, () => 0.99);
  assert.equal(r.results[0].card.rarity, 'SSR'); assert.equal(r.save.pity, 0);
});
test('all-characters permanent banner includes all 63 fighters and converts duplicates to shards', () => {
  const pool = poolOf(allBanner, characters);
  assert.equal(pool.length, characters.length);
  assert.ok(isActive(allBanner, Date.now()));
  const first = pull(save({ tickets: 50 }), pool, 10, () => 0.9, allBanner, Date.now());
  assert.equal(first.save.tickets, 40);
  assert.equal(first.results.length, 10);
  assert.equal(first.save.owned.length, 2);
  assert.ok(first.save.shards > 0);
  const second = pull(first.save, pool, 10, () => 0.9, allBanner, Date.now());
  assert.ok(second.results.every(r => r.duplicate));
  assert.ok(second.save.shards > first.save.shards);
});
