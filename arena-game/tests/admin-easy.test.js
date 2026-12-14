import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/db.js';
import { characters } from '../src/data/sample.js';
import { discountedPrice } from '../src/engine/gacha.js';

const T0 = Date.UTC(2026, 5, 10);
const meta = (id, over = {}) => ({ limitedEligible: true, limitedExclusive: false, shardShopEligible: true, onSale: false, releaseStatus: 'released', releaseAt: null, ...over });
const setup = () => {
  const db = createStore(':memory:');
  const admin = db.googleLogin({ sub: 'a', email: 'yokotsko@gmail.com', name: 'Admin' });
  const player = db.googleLogin({ sub: 'p', email: 'p@example.com', name: 'P' });
  return { db, admin, player };
};
const pick = (r, n) => characters.filter(c => c.rarity === r).slice(0, n);

test('discountedPrice rounds up to whole shards', () => {
  assert.deepEqual(['R', 'SR', 'SSR'].map(r => discountedPrice(r, 25)), [90, 338, 2250]);
  assert.equal(discountedPrice('R', 90), 12);
});

test('per-character sale: only flagged characters get the admin percent, price is whole shards', () => {
  const { db, admin, player } = setup();
  try {
    const [sr1, sr2] = pick('SR', 2);
    for (let i = 0; i < 200; i++) db.recordPvPMatch(player.token, true, [], T0);
    db.saveGachaConfig(admin.token, { characterMeta: { [sr1.characterId]: meta(sr1.characterId, { onSale: true }) }, shopSale: { percent: 30, startsAt: null, endsAt: null } });
    const cfg = db.publicGachaConfig(T0);
    assert.deepEqual(cfg.saleIds, [sr1.characterId]);
    assert.equal(cfg.shopSale.percent, 30);
    const r = db.buyShard(player.token, sr1.characterId, T0);
    assert.equal(r.discounted, true); assert.equal(r.price, discountedPrice('SR', 30)); assert.equal(r.price, 315);
    const full = db.buyShard(player.token, sr2.characterId, T0);
    assert.equal(full.discounted, false); assert.equal(full.price, 450);
  } finally { db.close(); }
});

test('sale respects its end time and rejects bad percents', () => {
  const { db, admin, player } = setup();
  try {
    const [r1] = pick('R', 1);
    for (let i = 0; i < 20; i++) db.recordPvPMatch(player.token, true, [], T0);
    assert.throws(() => db.saveGachaConfig(admin.token, { shopSale: { percent: 0 } }), /Sale discount/);
    assert.throws(() => db.saveGachaConfig(admin.token, { shopSale: { percent: 95 } }), /Sale discount/);
    assert.throws(() => db.saveGachaConfig(admin.token, { shopSale: { percent: 20, startsAt: 10, endsAt: 5 } }), /Sale discount/);
    db.saveGachaConfig(admin.token, { characterMeta: { [r1.characterId]: meta(r1.characterId, { onSale: true }) }, shopSale: { percent: 50, startsAt: null, endsAt: T0 - 1000 } });
    assert.equal(db.publicGachaConfig(T0).shopSale, null);
    assert.deepEqual(db.publicGachaConfig(T0).saleIds, []);
    assert.equal(db.buyShard(player.token, r1.characterId, T0).price, 120);
  } finally { db.close(); }
});

test('hidden characters are invisible to players: not in public config, standard pool or shop', () => {
  const { db, admin, player } = setup();
  try {
    const ssr = pick('SSR', 1)[0], sr = pick('SR', 1)[0], r = pick('R', 1)[0];
    db.saveStandardPool(admin.token, [ssr.characterId, sr.characterId, r.characterId]);
    db.saveGachaConfig(admin.token, { characterMeta: { [ssr.characterId]: meta(ssr.characterId, { releaseStatus: 'unreleased' }) } });
    let cfg = db.publicGachaConfig(T0);
    assert.ok(cfg.hiddenIds.includes(ssr.characterId));
    assert.ok(!cfg.standardIds.includes(ssr.characterId));
    assert.ok(cfg.standardIds.includes(sr.characterId));
    for (let i = 0; i < 200; i++) db.recordPvPMatch(player.token, true, [], T0);
    assert.throws(() => db.buyShard(player.token, ssr.characterId, T0), /not released/);
    // scheduled reveal flips it automatically
    db.saveGachaConfig(admin.token, { characterMeta: { [ssr.characterId]: meta(ssr.characterId, { releaseStatus: 'upcoming', releaseAt: T0 + 1000 }) } });
    assert.ok(db.publicGachaConfig(T0).hiddenIds.includes(ssr.characterId));
    assert.ok(!db.publicGachaConfig(T0 + 2000).hiddenIds.includes(ssr.characterId));
    assert.ok(db.publicGachaConfig(T0 + 2000).standardIds.includes(ssr.characterId));
  } finally { db.close(); }
});

test('a banner that has not started yet is not sent to players, and appears at its start time', () => {
  const { db, admin } = setup();
  try {
    const ssr = pick('SSR', 2), sr = pick('SR', 6), r = pick('R', 4), ids = [...ssr, ...sr, ...r].map(c => c.characterId);
    const metas = Object.fromEntries(ssr.map(c => [c.characterId, meta(c.characterId, { limitedExclusive: true })]));
    const start = T0 + DAYS(2), banner = { id: 'featured-x', title: 'Soon', description: '', startsAt: start, endsAt: start + DAYS(5), published: true, characterIds: ids };
    db.saveGachaConfig(admin.token, { characterMeta: metas, featuredBanners: [banner] });
    assert.equal(db.publicGachaConfig(T0).featuredBanners.length, 0);
    assert.equal(db.publicGachaConfig(start + 1).featuredBanners.length, 1);
    assert.equal(db.adminConfig(admin.token).config.featuredBanners.length, 1);
  } finally { db.close(); }
});
const DAYS = n => n * 86400000;

test('removing a character from Standard is not blocked by an elemental banner that already ended', () => {
  const { db, admin } = setup();
  try {
    const std = characters.filter(c => c.element === 'Volt');
    const want = { SSR: 3, SR: 5, R: 4 }, chosen = ['SSR', 'SR', 'R'].flatMap(r => std.filter(c => c.rarity === r).slice(0, want[r]));
    db.saveStandardPool(admin.token, characters.map(c => c.characterId));
    const real = Date.now, old = { id: 'elemental-volt-1', title: 'Old', element: 'Volt', startsAt: Date.now() + 1000, endsAt: Date.now() + 1000 + 86400000, published: true, characterIds: chosen.map(c => c.characterId) };
    db.saveGachaConfig(admin.token, { elementalBanners: [old] });
    // fast-forward the server clock past the banner's end
    Date.now = () => real() + 3 * 86400000;
    try { db.saveGachaConfig(admin.token, { standardIds: characters.map(c => c.characterId).filter(id => id !== chosen[0].characterId) }); }
    finally { Date.now = real; }
  } finally { db.close(); }
});
