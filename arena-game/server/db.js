// Server-side accounts, saves, gacha pulls, and PvE progression backed by Node's built-in SQLite.
import { DatabaseSync } from 'node:sqlite';
import { Worker } from 'node:worker_threads';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';
import { characters } from '../src/data/sample.js';
import { bannerList, allBanner } from '../src/data/banners.js';
import { PROPOSED } from '../src/engine/config.js';
import { bannerAt, poolOf } from '../src/engine/banners.js';
import { pull, pullGate, buyWithShards, owns, shardCost, flashDealPrice, discountedPrice, defaultGatePassRewards, MASTERY_WINS_TARGET, GATE_PASS_XP_PER_TIER, GATE_PASS_MAX_XP } from '../src/engine/gacha.js';
import { saveDeckSlot, selectDeckSlot } from '../src/engine/deck.js';
import { levels, reward, replayReward } from '../src/engine/levels.js';
import { recordPvEMissionProgress, recordDailyWin, claimMission as claimDailyMission } from '../src/engine/missions.js';
import { recordGoalEvent, claimGoal as claimConfiguredGoal } from '../src/engine/goals.js';

const fail = msg => { throw Object.assign(new Error(msg), { user: true }); };


// Preserve the existing synchronous store contract while executing SQL on Turso.
// All remote I/O runs in a worker; the game server's existing db.prepare().get/all/run
// call sites therefore need no invasive async rewrite.
class TursoDatabaseSync {
  constructor(url, authToken) {
    if (!url || !authToken) throw new Error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required.');
    this.shared = new SharedArrayBuffer(8 + 32 * 1024 * 1024);
    this.header = new Int32Array(this.shared, 0, 2);
    this.bytes = new Uint8Array(this.shared, 8);
    this.worker = new Worker(new URL('./turso-sync-worker.js', import.meta.url), {
      workerData: { url, authToken, shared: this.shared },
    });
    this.waitForResponse('Connecting to Turso');
  }

  waitForResponse(label) {
    const status = Atomics.load(this.header, 0);
    if (status === 0) {
      const wait = Atomics.wait(this.header, 0, 0, 60000);
      if (wait === 'timed-out') throw new Error(`${label} timed out after 60 seconds.`);
    }
    const length = Atomics.load(this.header, 1);
    const payload = JSON.parse(new TextDecoder().decode(this.bytes.subarray(0, length)));
    Atomics.store(this.header, 0, 0);
    Atomics.store(this.header, 1, 0);
    if (payload.error) throw new Error(`Turso: ${payload.error}`);
    return payload.result ?? payload;
  }

  request(message) {
    Atomics.store(this.header, 0, 0);
    Atomics.store(this.header, 1, 0);
    this.worker.postMessage(message);
    return this.waitForResponse('Turso query');
  }

  prepare(sql) {
    return {
      get: (...args) => this.request({ op: 'get', sql, args }),
      all: (...args) => this.request({ op: 'all', sql, args }),
      run: (...args) => this.request({ op: 'run', sql, args }),
    };
  }

  exec(sql) { return this.request({ op: 'exec', sql }); }
  close() { this.worker.terminate(); }
}

// ADMIN_EMAIL may hold several Google emails separated by commas (e.g. "me@gmail.com,friend@gmail.com").
const ADMIN_EMAILS = String(process.env.ADMIN_EMAIL || 'yokotsko@gmail.com').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
const ADMIN_EMAIL = ADMIN_EMAILS[0];
const characterMetaFor = (config, id) => ({ limitedEligible:true, limitedExclusive:false, shardShopEligible:true, onSale:false, releaseStatus:'released', releaseAt:null, ...(config.characterMeta?.[id] ?? {}) });
const saleActive = (config, at) => { const s=config.shopSale; return Boolean(s && Number.isFinite(s.percent) && (!Number.isFinite(s.startsAt) || s.startsAt<=at) && (!Number.isFinite(s.endsAt) || s.endsAt>at)); };
const characterReleased = (config, id, at) => { const m=characterMetaFor(config,id); return m.releaseStatus==='released' || (m.releaseStatus==='upcoming' && Number.isFinite(m.releaseAt) && m.releaseAt<=at); };

export function createStore(dbPath = 'data/game.sqlite') {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = process.env.TURSO_DATABASE_URL
    ? new TursoDatabaseSync(process.env.TURSO_DATABASE_URL, process.env.TURSO_AUTH_TOKEN)
    : new DatabaseSync(dbPath);
  // Build 51 used username/password tables. Account data is intentionally reset for
  // this Google-only auth migration; offline browser saves remain separate in localStorage.
  const existingTables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(row => row.name));
  if (existingTables.has('users') && !existingTables.has('google_users')) {
    db.exec('DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS saves; DROP TABLE IF EXISTS users;');
  }
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS google_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      google_sub TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      display_name TEXT NOT NULL,
      player_name TEXT,
      picture TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS google_sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES google_users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS friends (
      user_low INTEGER NOT NULL REFERENCES google_users(id) ON DELETE CASCADE,
      user_high INTEGER NOT NULL REFERENCES google_users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_low, user_high),
      CHECK (user_low < user_high)
    );
    CREATE TABLE IF NOT EXISTS friend_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES google_users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES google_users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      UNIQUE (sender_id, receiver_id),
      CHECK (sender_id <> receiver_id)
    );
    CREATE TABLE IF NOT EXISTS game_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL REFERENCES google_users(id) ON DELETE CASCADE,
      receiver_id INTEGER NOT NULL REFERENCES google_users(id) ON DELETE CASCADE,
      room_code TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'standard',
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
    );
    CREATE INDEX IF NOT EXISTS game_invites_receiver_status ON game_invites(receiver_id, status, created_at);
    CREATE TABLE IF NOT EXISTS saves (
      user_id INTEGER PRIMARY KEY REFERENCES google_users(id) ON DELETE CASCADE,
      cleared INTEGER NOT NULL DEFAULT 0,
      tickets INTEGER NOT NULL DEFAULT 100,
      gold_keys INTEGER NOT NULL DEFAULT 40,
      arena_coins INTEGER NOT NULL DEFAULT 0,
      gate_seals INTEGER NOT NULL DEFAULT 0,
      shards INTEGER NOT NULL DEFAULT 0,
      pity INTEGER NOT NULL DEFAULT 0,
      standard_pity INTEGER NOT NULL DEFAULT 0,
      shared_pity INTEGER NOT NULL DEFAULT 0,
      total_pulls INTEGER NOT NULL DEFAULT 0,
      owned_json TEXT NOT NULL DEFAULT '[]',
      deck_json TEXT,
      decks_json TEXT,
      missions_json TEXT NOT NULL DEFAULT '{}',
      pull_log_json TEXT NOT NULL DEFAULT '[]',
      progression_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE TABLE IF NOT EXISTS game_settings (setting_key TEXT PRIMARY KEY, setting_json TEXT NOT NULL);
    INSERT OR IGNORE INTO game_settings (setting_key, setting_json) VALUES ('gacha_admin', '{"standardIds":[],"featuredBanners":[],"elementalBanners":[],"wishlist":[],"rates":{"ssr":1,"sr":12,"r":87,"softPityStart":90,"softPityStep":0.7,"hardPity":120,"featuredTargetRate":50}}');
  `);
  const gachaDefaults = { standardIds:[], featuredBanners:[], elementalBanners:[], weeklyDeals:[], goals:[], characterMeta:{}, rates:{ ssr:1, sr:12, r:87, softPityStart:90, softPityStep:0.7, hardPity:120, featuredTargetRate:50 } };
  const gachaRow = db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get();
  const oldGacha = JSON.parse(gachaRow?.setting_json || '{}');
  const mergedGacha = { ...gachaDefaults, ...oldGacha, rates:{ ...gachaDefaults.rates, ...(oldGacha.rates ?? {}) } };
  db.prepare("UPDATE game_settings SET setting_json = ? WHERE setting_key = 'gacha_admin'").run(JSON.stringify(mergedGacha));
  const userCols = db.prepare('PRAGMA table_info(google_users)').all();
  if (!userCols.some(c => c.name === 'player_name')) db.exec('ALTER TABLE google_users ADD COLUMN player_name TEXT');
  db.exec("UPDATE google_users SET player_name = display_name WHERE player_name IS NULL OR player_name = ''");

  const cols = db.prepare('PRAGMA table_info(saves)').all();
  const addSaveColumn = (name, sql) => { if (!cols.some(c => c.name === name)) db.exec(sql); };
  addSaveColumn('gold_keys', 'ALTER TABLE saves ADD COLUMN gold_keys INTEGER NOT NULL DEFAULT 0');
  addSaveColumn('arena_coins', 'ALTER TABLE saves ADD COLUMN arena_coins INTEGER NOT NULL DEFAULT 0');
  addSaveColumn('gate_seals', 'ALTER TABLE saves ADD COLUMN gate_seals INTEGER NOT NULL DEFAULT 0');
  addSaveColumn('standard_pity', 'ALTER TABLE saves ADD COLUMN standard_pity INTEGER NOT NULL DEFAULT 0');
  addSaveColumn('shared_pity', 'ALTER TABLE saves ADD COLUMN shared_pity INTEGER NOT NULL DEFAULT 0');
  addSaveColumn('total_pulls', 'ALTER TABLE saves ADD COLUMN total_pulls INTEGER NOT NULL DEFAULT 0');
  db.exec('UPDATE saves SET shared_pity = pity WHERE shared_pity = 0 AND pity > 0');
  if (!cols.some(c => c.name === 'missions_json')) {
    db.exec("ALTER TABLE saves ADD COLUMN missions_json TEXT NOT NULL DEFAULT '{}'");
  }
  if (!cols.some(c => c.name === 'decks_json')) {
    db.exec('ALTER TABLE saves ADD COLUMN decks_json TEXT');
  }
  if (!cols.some(c => c.name === 'pull_log_json')) {
    db.exec("ALTER TABLE saves ADD COLUMN pull_log_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!cols.some(c => c.name === 'progression_json')) db.exec("ALTER TABLE saves ADD COLUMN progression_json TEXT NOT NULL DEFAULT '{}'");

  const rowToSave = r => ({
    cleared: r.cleared,
    tickets: r.tickets,
    goldKeys: r.gold_keys ?? 0,
    arenaCoins: r.arena_coins ?? 0,
    gateSeals: r.gate_seals ?? 0,
    shards: r.shards,
    pity: r.shared_pity ?? r.pity,
    sharedPity: r.shared_pity ?? r.pity,
    standardPity: r.standard_pity ?? 0,
    totalPulls: r.total_pulls ?? 0,
    owned: JSON.parse(r.owned_json || '[]'),
    missions: JSON.parse(r.missions_json || '{}'),
    pullLog: JSON.parse(r.pull_log_json || '[]'),
    ...JSON.parse(r.progression_json || '{}'),
    ...(r.deck_json ? { deck: JSON.parse(r.deck_json) } : {}),
    ...(r.decks_json ? { decks: JSON.parse(r.decks_json) } : {}),
  });

  const getSaveRow = db.prepare('SELECT cleared, tickets, gold_keys, arena_coins, gate_seals, shards, pity, standard_pity, shared_pity, total_pulls, owned_json, deck_json, decks_json, missions_json, pull_log_json, progression_json FROM saves WHERE user_id = ?');
  const writeSave = db.prepare(`
    UPDATE saves SET cleared = ?, tickets = ?, gold_keys = ?, arena_coins = ?, gate_seals = ?, shards = ?, pity = ?, standard_pity = ?, shared_pity = ?, total_pulls = ?, owned_json = ?, deck_json = ?, decks_json = ?, missions_json = ?, pull_log_json = ?, progression_json = ? WHERE user_id = ?
  `);

  function requireAuth(token) {
    if (!token) fail('Not signed in');
    const row = db.prepare(`
      SELECT u.id, u.email, u.display_name, u.player_name, u.picture, u.created_at, s.cleared, s.tickets, s.gold_keys, s.arena_coins, s.gate_seals, s.shards, s.pity, s.standard_pity, s.shared_pity, s.total_pulls, s.owned_json, s.deck_json, s.decks_json, s.missions_json, s.pull_log_json, s.progression_json
      FROM google_sessions ses
      JOIN google_users u ON u.id = ses.user_id
      JOIN saves s ON s.user_id = u.id
      WHERE ses.token = ?
    `).get(token);
    if (!row) fail('Session expired. Please sign in again.');
    return { user: { id: row.id, playerId: `ARK-${String(row.id).padStart(6, '0')}`, email: row.email, displayName: row.display_name, playerName: row.player_name || row.display_name, picture: row.picture, createdAt: row.created_at }, save: rowToSave(row) };
  }

  function persist(userId, save) {
    writeSave.run(
      save.cleared ?? 0,
      save.tickets ?? 0,
      save.goldKeys ?? 0,
      save.arenaCoins ?? 0,
      save.gateSeals ?? 0,
      save.shards ?? 0,
      save.pity ?? save.sharedPity ?? 0,
      save.standardPity ?? 0,
      save.sharedPity ?? save.pity ?? 0,
      save.totalPulls ?? 0,
      JSON.stringify(save.owned ?? []),
      save.deck ? JSON.stringify(save.deck) : null,
      save.decks ? JSON.stringify(save.decks) : null,
      JSON.stringify(save.missions ?? {}),
      JSON.stringify(save.pullLog ?? []),
      JSON.stringify({ characterCopies: save.characterCopies ?? {}, cosmeticProgress: save.cosmeticProgress ?? {}, pityState: save.pityState ?? { standard: save.standardPity ?? 0, shared: save.sharedPity ?? save.pity ?? 0, featuredTargetLost: false }, featuredTarget: save.featuredTarget ?? null, wishlist: save.wishlist ?? [], gatePass: save.gatePass ?? {}, exchange: save.exchange ?? {}, dailyWins: save.dailyWins ?? {}, mastery: save.mastery ?? {}, goalsState: save.goalsState ?? {}, economyLog: save.economyLog ?? [] }),
      userId
    );
    return rowToSave(getSaveRow.get(userId));
  }

  function logEconomy(save, entry, now = Date.now()) { return { ...save, economyLog: [{ at: now, ...entry }, ...(save.economyLog ?? [])].slice(0, 300) }; }

  function newSession(userId, now = Date.now()) {
    const token = randomBytes(24).toString('hex');
    db.prepare('INSERT INTO google_sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, userId, now);
    return token;
  }

  return {
    googleLogin(identity, now = Date.now()) {
      const sub = String(identity?.sub ?? '').trim();
      const email = String(identity?.email ?? '').trim().toLowerCase();
      const displayName = String(identity?.name ?? identity?.email ?? 'Google Player').trim().slice(0, 120);
      const picture = typeof identity?.picture === 'string' ? identity.picture.slice(0, 2048) : null;
      if (!sub || sub.length > 255 || !email || email.length > 320) fail('Invalid verified Google identity');
      let row = db.prepare('SELECT id FROM google_users WHERE google_sub = ?').get(sub);
      let userId;
      if (row) {
        userId = row.id;
        db.prepare("UPDATE google_users SET email = ?, display_name = ?, picture = ?, player_name = COALESCE(NULLIF(player_name, ''), ?) WHERE id = ?").run(email, displayName, picture, displayName, userId);
      } else {
        const info = db.prepare('INSERT INTO google_users (google_sub, email, display_name, player_name, picture, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(sub, email, displayName, displayName, picture, now);
        userId = Number(info.lastInsertRowid);
        db.prepare('INSERT INTO saves (user_id, tickets, gold_keys) VALUES (?, 100, 40)').run(userId);
      }
      const token = newSession(userId, now);
      const result = requireAuth(token);
      return { token, user: result.user, save: result.save };
    },
    logout(token) {
      if (token) db.prepare('DELETE FROM google_sessions WHERE token = ?').run(token);
      return { ok: true };
    },
    me(token) {
      return requireAuth(token);
    },
    updateProfile(token, input = {}) {
      const { user } = requireAuth(token);
      const playerName = String(input.playerName ?? '').trim().replace(/\s+/g, ' ');
      if (playerName.length < 2 || playerName.length > 20 || !/^[\p{L}\p{N}_ -]+$/u.test(playerName)) {
        fail('Player name must be 2–20 characters and use letters, numbers, spaces, _ or -.');
      }
      db.prepare('UPDATE google_users SET player_name = ? WHERE id = ?').run(playerName, user.id);
      return requireAuth(token);
    },
    saveFor(token) {
      if (!token) return null;
      try { return requireAuth(token).save; } catch { return null; }
    },
    publicPlayer(token) {
      const { user } = requireAuth(token);
      return { playerId: user.playerId, playerName: user.playerName, picture: user.picture };
    },
    searchPlayer(token, playerId) {
      const { user } = requireAuth(token);
      const id = String(playerId ?? '').trim().toUpperCase();
      if (!/^ARK-\d{6,}$/.test(id)) fail('Enter a valid Player ID (for example ARK-000123).');
      const numericId = Number(id.slice(4));
      const row = db.prepare('SELECT id, player_name, display_name, picture FROM google_users WHERE id = ?').get(numericId);
      if (!row) fail('No player found with that ID.');
      if (row.id === user.id) fail('That is your own Player ID.');
      const low = Math.min(user.id, row.id), high = Math.max(user.id, row.id);
      const isFriend = !!db.prepare('SELECT 1 FROM friends WHERE user_low = ? AND user_high = ?').get(low, high);
      const sent = !!db.prepare('SELECT 1 FROM friend_requests WHERE sender_id = ? AND receiver_id = ?').get(user.id, row.id);
      const received = !!db.prepare('SELECT 1 FROM friend_requests WHERE sender_id = ? AND receiver_id = ?').get(row.id, user.id);
      return { player: { playerId: `ARK-${String(row.id).padStart(6, '0')}`, playerName: row.player_name || row.display_name, picture: row.picture }, relationship: isFriend ? 'friend' : sent ? 'pending_outgoing' : received ? 'pending_incoming' : 'none' };
    },
    sendFriendRequest(token, playerId, now = Date.now()) {
      const { user } = requireAuth(token);
      const found = this.searchPlayer(token, playerId);
      if (found.relationship === 'friend') fail('This player is already your friend.');
      if (found.relationship === 'pending_outgoing') fail('Friend request already sent.');
      const targetId = Number(found.player.playerId.slice(4));
      if (found.relationship === 'pending_incoming') {
        const low = Math.min(user.id, targetId), high = Math.max(user.id, targetId);
        db.prepare('DELETE FROM friend_requests WHERE sender_id = ? AND receiver_id = ?').run(targetId, user.id);
        db.prepare('INSERT OR IGNORE INTO friends (user_low, user_high, created_at) VALUES (?, ?, ?)').run(low, high, now);
        return { ok: true, accepted: true, friends: this.friends(token) };
      }
      db.prepare('INSERT INTO friend_requests (sender_id, receiver_id, created_at) VALUES (?, ?, ?)').run(user.id, targetId, now);
      return { ok: true, accepted: false };
    },
    respondFriendRequest(token, requestId, accept, now = Date.now()) {
      const { user } = requireAuth(token);
      const id = Number(requestId);
      const req = db.prepare('SELECT id, sender_id FROM friend_requests WHERE id = ? AND receiver_id = ?').get(id, user.id);
      if (!req) fail('Friend request not found.');
      db.prepare('DELETE FROM friend_requests WHERE id = ?').run(id);
      if (accept) {
        const low = Math.min(user.id, req.sender_id), high = Math.max(user.id, req.sender_id);
        db.prepare('INSERT OR IGNORE INTO friends (user_low, user_high, created_at) VALUES (?, ?, ?)').run(low, high, now);
      }
      return { ok: true, friends: this.friends(token) };
    },
    removeFriend(token, playerId) {
      const { user } = requireAuth(token);
      const id = Number(String(playerId ?? '').replace(/^ARK-/i, ''));
      if (!Number.isSafeInteger(id) || id <= 0) fail('Invalid Player ID.');
      const low = Math.min(user.id, id), high = Math.max(user.id, id);
      db.prepare('DELETE FROM friends WHERE user_low = ? AND user_high = ?').run(low, high);
      return { ok: true, friends: this.friends(token) };
    },
    sendGameInvite(token, playerId, roomCode, mode = 'standard', now = Date.now()) {
      const { user } = requireAuth(token);
      const found = this.searchPlayer(token, playerId);
      if (found.relationship !== 'friend') fail('You can invite friends only.');
      const code = String(roomCode ?? '').trim().toUpperCase();
      if (!/^[A-HJ-NP-Z2-9]{5}$/.test(code)) fail('Invalid room code.');
      const receiverId = Number(found.player.playerId.slice(4));
      db.prepare("UPDATE game_invites SET status = 'expired' WHERE receiver_id = ? AND status = 'pending' AND expires_at <= ?").run(receiverId, now);
      const active = db.prepare("SELECT id FROM game_invites WHERE sender_id = ? AND receiver_id = ? AND status = 'pending' AND expires_at > ?").get(user.id, receiverId, now);
      if (active) fail('You already have an active invitation for this friend.');
      const result = db.prepare("INSERT INTO game_invites (sender_id, receiver_id, room_code, mode, created_at, expires_at, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')")
        .run(user.id, receiverId, code, mode === 'draft' ? 'draft' : 'standard', now, now + 5 * 60_000);
      return { ok: true, inviteId: Number(result.lastInsertRowid), expiresAt: now + 5 * 60_000 };
    },
    gameInvites(token, now = Date.now()) {
      const { user } = requireAuth(token);
      db.prepare("UPDATE game_invites SET status = 'expired' WHERE receiver_id = ? AND status = 'pending' AND expires_at <= ?").run(user.id, now);
      const rows = db.prepare(`SELECT i.id, i.room_code AS roomCode, i.mode, i.created_at AS createdAt, i.expires_at AS expiresAt,
        u.id AS playerDbId, u.player_name, u.display_name, u.picture
        FROM game_invites i JOIN google_users u ON u.id = i.sender_id
        WHERE i.receiver_id = ? AND i.status = 'pending' AND i.expires_at > ? ORDER BY i.created_at DESC`).all(user.id, now);
      return { invites: rows.map(r => ({ id: r.id, roomCode: r.roomCode, mode: r.mode, createdAt: r.createdAt, expiresAt: r.expiresAt,
        player: { playerId: `ARK-${String(r.playerDbId).padStart(6, '0')}`, playerName: r.player_name || r.display_name, picture: r.picture } })) };
    },
    dismissGameInvite(token, inviteId) {
      const { user } = requireAuth(token);
      const id = Number(inviteId);
      if (!Number.isSafeInteger(id) || id <= 0) fail('Invalid invitation.');
      db.prepare("UPDATE game_invites SET status = 'dismissed' WHERE id = ? AND receiver_id = ? AND status = 'pending'").run(id, user.id);
      return { ok: true };
    },
    friends(token) {
      const { user } = requireAuth(token);
      const friendRows = db.prepare(`
        SELECT u.id, u.player_name, u.display_name, u.picture
        FROM friends f JOIN google_users u ON u.id = CASE WHEN f.user_low = ? THEN f.user_high ELSE f.user_low END
        WHERE f.user_low = ? OR f.user_high = ? ORDER BY COALESCE(u.player_name, u.display_name) COLLATE NOCASE
      `).all(user.id, user.id, user.id);
      const incoming = db.prepare(`SELECT r.id AS requestId, r.created_at, u.id, u.player_name, u.display_name, u.picture
        FROM friend_requests r JOIN google_users u ON u.id = r.sender_id WHERE r.receiver_id = ? ORDER BY r.created_at DESC`).all(user.id);
      const outgoing = db.prepare(`SELECT r.id AS requestId, r.created_at, u.id, u.player_name, u.display_name, u.picture
        FROM friend_requests r JOIN google_users u ON u.id = r.receiver_id WHERE r.sender_id = ? ORDER BY r.created_at DESC`).all(user.id);
      const shape = r => ({ playerId: `ARK-${String(r.id).padStart(6, '0')}`, playerName: r.player_name || r.display_name, picture: r.picture });
      return { friends: friendRows.map(shape), incoming: incoming.map(r => ({ requestId: r.requestId, ...shape(r) })), outgoing: outgoing.map(r => ({ requestId: r.requestId, ...shape(r) })) };
    },
    saveDeck(token, deck, opts = {}) {
      const { user, save } = requireAuth(token);
      const slot = Number.isInteger(opts?.slot) ? opts.slot : 0;
      let nextSave;
      try { nextSave = saveDeckSlot(save, slot, opts?.name, deck, characters); } catch (e) { fail(e.message); }
      const next = persist(user.id, nextSave);
      return { save: next };
    },
    selectDeck(token, slot) {
      const { user, save } = requireAuth(token);
      let nextSave;
      try { nextSave = selectDeckSlot(save, slot, characters); } catch (e) { fail(e.message); }
      return { save: persist(user.id, nextSave) };
    },
    pullGacha(token, count, rng = Math.random, now = Date.now(), gate = 'standard', bannerId = null, targetId = null) {
      if (count !== 1 && count !== 10) fail('Pull count must be 1 or 10');
      const { user, save } = requireAuth(token);
      // Backward compatibility for older clients still passing a legacy banner ID.
      if (!['standard', 'featured', 'elemental'].includes(gate)) {
        const legacyBannerId = gate || 'daily';
        const legacyBanner = legacyBannerId === allBanner.id ? allBanner : bannerAt(bannerList, now);
        const legacyPool = poolOf(legacyBanner, characters);
        let legacyResult;
        try { legacyResult = pull(save, legacyPool, count, rng, legacyBanner, now); } catch (e) { fail(e.message); }
        const log = { at: now, gate: 'legacy', banner: legacyBanner.title, items: legacyResult.results.map(r => ({ name: r.card.name, rarity: r.card.rarity, dup: !!r.duplicate })) };
        const saved = persist(user.id, { ...legacyResult.save, pullLog: [log, ...(save.pullLog ?? [])].slice(0, 100) });
        return { save: saved, results: legacyResult.results, bannerId: legacyBanner.id };
      }
      const configRow = db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get();
      const config = JSON.parse(configRow?.setting_json || '{}');
      let banner = null, pool = [];
      if (gate === 'standard') {
        const ids = new Set(config.standardIds ?? []);
        pool = characters.filter(c => ids.has(c.characterId) && characterReleased(config,c.characterId,now));
      } else if (gate === 'featured') {
        banner = (config.featuredBanners ?? []).find(b => b.id === bannerId && b.published && b.startsAt <= now && b.endsAt > now);
        if (!banner) fail('No active Featured Gate banner.');
        pool = (banner.characterIds ?? []).map(id => characters.find(c => c.characterId === id)).filter(c => c && characterReleased(config,c.characterId,now));
      } else if (gate === 'elemental') {
        banner = (config.elementalBanners ?? []).find(b => b.id === bannerId && b.published && b.startsAt <= now && b.endsAt > now);
        if (!banner) fail('No active Elemental Gate banner.');
        pool = (banner.characterIds ?? []).map(id => characters.find(c => c.characterId === id)).filter(c => c && characterReleased(config,c.characterId,now));
      } else fail('Unknown Gate.');
      const wishlist = gate === 'standard' ? (save.wishlist ?? []) : [];
      if (gate === 'featured' && !(targetId ?? save.featuredTarget)) fail('Choose one of the two Featured SSR targets before summoning.');
      let res;
      try { res = pullGate(save, { gate, pool, count, rng, banner, now, targetId: targetId ?? save.featuredTarget, wishlist, rates: config.rates }); }
      catch (e) { fail(e.message); }
      const goalDefs = config.goals ?? [];
      res.save = recordGoalEvent(res.save, 'pull', count, now, goalDefs);
      if (gate === 'featured') res.save.featuredTarget = targetId ?? save.featuredTarget ?? null;
      const entry = { at: now, gate, banner: banner?.title ?? 'Standard Gate', items: res.results.map(r => ({ name: r.card.name, rarity: r.card.rarity, dup: !!r.duplicate, characterId: r.card.characterId })) };
      const nextSave = { ...res.save, pullLog: [entry, ...(save.pullLog ?? [])].slice(0, 100) };
      db.exec('BEGIN IMMEDIATE');
      try { const saved = persist(user.id, nextSave); db.exec('COMMIT'); return { save: saved, results: res.results, gate, bannerId: banner?.id ?? 'standard', pity: res.pity, gateSealsAwarded: res.gateSealsAwarded }; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    buyShard(token, characterId, now = Date.now()) {
      const { user, save } = requireAuth(token);
      const card = characters.find(c => c.characterId === characterId);
      if (!card) fail('Unknown character');
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      if (!characterReleased(cfg,characterId,now)) fail('Character is not released yet.');
      if (!characterMetaFor(cfg,characterId).shardShopEligible) fail('This character is not available in the Shard Shop.');
      if (owns(save,card)) fail('Already owned.');
      const legacyDeal = (cfg.weeklyDeals ?? []).some(d => d.published && d.startsAt <= now && d.endsAt > now && d.characterIds?.includes(characterId));
      const sale = characterMetaFor(cfg,characterId).onSale && saleActive(cfg, now);
      const prices = [shardCost[card.rarity]];
      if (legacyDeal) prices.push(flashDealPrice(card.rarity));
      if (sale) prices.push(discountedPrice(card.rarity, cfg.shopSale.percent));
      const price = Math.min(...prices), deal = price < shardCost[card.rarity];
      if ((save.shards ?? 0) < price) fail('Not enough shards');
      const next = logEconomy({ ...save, shards: save.shards - price, owned: [...(save.owned ?? []), card.characterId], characterCopies: { ...(save.characterCopies ?? {}), [card.characterId]: 1 } }, { type:'shard-unlock', characterId, price, discounted:deal }, now);
      return { save: persist(user.id, next), discounted: deal, price };
    },
    recordPvPMatch(token, won, characterIds = [], now = Date.now()) {
      const { user, save } = requireAuth(token);
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      let awarded = won ? recordDailyWin(save, now) : save;
      awarded = recordGoalEvent(awarded, won ? 'win' : 'pvpLoss', 1, now, cfg.goals ?? []);
      if (won) awarded = recordGoalEvent(awarded, 'pvpWin', 1, now, cfg.goals ?? []);
      if (won && Array.isArray(characterIds)) {
        const mastery={...(awarded.mastery??{})},unlocked=[...(awarded.cosmeticProgress?.unlockedCosmetics??[])];
        for(const id of characterIds){const challenge=mastery[id];if(challenge?.status==='available'){const target=challenge.target??MASTERY_WINS_TARGET,progress=Math.min(target,(challenge.progress??0)+1);mastery[id]={...challenge,progress,target,status:progress>=target?'complete':'available'};if(progress>=target)unlocked.push(`${id}:mastery-achievement-title`);}}
        awarded={...awarded,mastery,cosmeticProgress:{...(awarded.cosmeticProgress??{}),unlockedCosmetics:[...new Set(unlocked)]}};
      }
      const next = logEconomy({ ...awarded, arenaCoins: (awarded.arenaCoins ?? 0) + (won ? 30 : 15) }, { type:'pvp-reward', won, arenaCoins:won?30:15 }, now);
      return { save: persist(user.id, next) };
    },
    unlockWithGateSeals(token, characterId) {
      const { user, save } = requireAuth(token);
      const card = characters.find(c => c.characterId === characterId);
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      if (!card || !['SR', 'SSR'].includes(card.rarity)) fail('Gate Seals can unlock SR or SSR characters only.');
      if (!characterReleased(cfg,characterId,Date.now())) fail('Character is not released yet.');
      if (owns(save, card)) fail('Already owned.');
      const cost = card.rarity === 'SR' ? 1 : 2;
      if ((save.gateSeals ?? 0) < cost) fail('Not enough Gate Seals.');
      const copies = { ...(save.characterCopies ?? {}), [card.characterId]: 1 };
      const next = logEconomy({ ...save, gateSeals: save.gateSeals - cost, owned: [...(save.owned ?? []), card.characterId], characterCopies: copies }, { type:'gate-seal-unlock', characterId, cost });
      return { save: persist(user.id, next) };
    },
    clearPvE(token, levelIndex, opts = {}, now = Date.now()) {
      const { user, save } = requireAuth(token);
      if (!Number.isInteger(levelIndex) || levelIndex < 0 || levelIndex >= levels.length) fail('Invalid stage');
      if (levelIndex > save.cleared) fail('Stage is locked');
      const firstClear = levelIndex === save.cleared;
      const rewarded = firstClear ? reward(save, levelIndex) : replayReward(save, levelIndex);
      let next = recordPvEMissionProgress(rewarded, { boss: Boolean(levels[levelIndex]?.boss), kos: opts?.kos ?? 0 }, now);
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      next = recordGoalEvent(next, 'win', 1, now, cfg.goals ?? []);
      if (levels[levelIndex]?.boss) next = recordGoalEvent(next, 'bossWin', 1, now, cfg.goals ?? []);
      if (opts?.kos) next = recordGoalEvent(next, 'ko', Math.max(0,Math.min(16,Number(opts.kos)||0)), now, cfg.goals ?? []);
      return { save: persist(user.id, logEconomy(next, { type:'pve-clear', level:levelIndex, firstClear, boss:Boolean(levels[levelIndex]?.boss) }, now)), firstClear };
    },
    claimMission(token, missionId, now = Date.now()) {
      const { user, save } = requireAuth(token);
      let next;
      try { next = claimDailyMission(save, missionId, now); } catch (e) { fail(e.message); }
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      next = recordGoalEvent(next, 'dailyMission', 1, now, cfg.goals ?? []);
      return { save: persist(user.id, logEconomy(next, { type:'daily-mission-claim', missionId }, now)) };
    },
    publicGachaConfig(now = Date.now()) {
      const row = db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get();
      const config = JSON.parse(row?.setting_json || '{}');
      // Players only ever receive banners that have already started, and never hear about characters that are still hidden.
      const live = list => (list ?? []).filter(b => b.published && b.startsAt <= now)
        .map(b => ({ ...b, characterIds: (b.characterIds ?? []).filter(id => characterReleased(config, id, now)) }));
      const ids = characters.map(c => c.characterId);
      const sale = saleActive(config, now) ? { percent: config.shopSale.percent, endsAt: config.shopSale.endsAt ?? null } : null;
      return {
        standardIds: (config.standardIds ?? []).filter(id => characterReleased(config, id, now)),
        featuredBanners: live(config.featuredBanners), elementalBanners: live(config.elementalBanners),
        weeklyDeals: (config.weeklyDeals ?? []).filter(d => d.published),
        goals: config.goals ?? [],
        hiddenIds: ids.filter(id => !characterReleased(config, id, now)),
        noShopIds: ids.filter(id => characterMetaFor(config, id).shardShopEligible === false),
        saleIds: sale ? ids.filter(id => characterMetaFor(config, id).onSale) : [],
        shopSale: sale,
        gatePassRewards: config.gatePassRewards ?? defaultGatePassRewards,
        rates: config.rates ?? { ssr:1, sr:12, r:87, softPityStart:90, softPityStep:0.7, hardPity:120, featuredTargetRate:50 },
        characters: characters.map(c => ({ characterId: c.characterId, name: c.name, anime: c.anime, element: c.element, rarity: c.rarity })),
      };
    },
    claimGoal(token, goalId, now = Date.now()) {
      const { user, save } = requireAuth(token);
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      let next; try { next = claimConfiguredGoal(save, goalId, cfg.goals ?? [], now); } catch (e) { fail(e.message); }
      return { save: persist(user.id, logEconomy(next, { type:'goal-claim', goalId }, now)) };
    },
    isAdmin(token) {
      const { user } = requireAuth(token);
      return ADMIN_EMAILS.includes(String(user.email).toLowerCase());
    },
    adminConfig(token) {
      if (!this.isAdmin(token)) fail('Admin access required');
      const row = db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get();
      const audit = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_audit'").get()?.setting_json || '[]');
      return { config: JSON.parse(row?.setting_json || '{\"standardIds\":[],\"featuredBanners\":[],\"elementalBanners\":[],\"wishlist\":[],\"rates\":{\"ssr\":1,\"sr\":12,\"r\":87,\"softPityStart\":90,\"softPityStep\":0.7,\"hardPity\":120}}'), characters: characters.map(c => ({ characterId: c.characterId, name: c.name, anime: c.anime, element: c.element, rarity: c.rarity })), audit };
    },
    saveStandardPool(token, ids) {
      if (!this.isAdmin(token)) fail('Admin access required');
      if (!Array.isArray(ids) || ids.length > characters.length || ids.some(id => typeof id !== 'string')) fail('Invalid Standard character list');
      const valid = new Set(characters.map(c => c.characterId));
      const unique = [...new Set(ids)];
      if (unique.some(id => !valid.has(id))) fail('Unknown character in Standard pool');
      if (unique.length && !['SSR','SR','R'].every(r=>unique.some(id=>characters.find(c=>c.characterId===id)?.rarity===r))) fail('Standard Gate must include at least one SSR, one SR and one R character.');
      const row = db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get();
      const config = JSON.parse(row?.setting_json || '{}');
      const futureElemental=(config.elementalBanners??[]).filter(b=>b.published&&b.endsAt>Date.now());
      for(const b of futureElemental) if((b.characterIds??[]).some(id=>!unique.includes(id))) fail('Update or unpublish upcoming Elemental banners before removing one of their Standard characters.');
      config.standardIds = unique;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare("INSERT INTO game_settings (setting_key, setting_json) VALUES ('gacha_admin', ?) ON CONFLICT(setting_key) DO UPDATE SET setting_json = excluded.setting_json").run(JSON.stringify(config));
        const audit = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_audit'").get()?.setting_json || '[]');
        db.prepare("INSERT INTO game_settings (setting_key, setting_json) VALUES ('gacha_audit', ?) ON CONFLICT(setting_key) DO UPDATE SET setting_json = excluded.setting_json").run(JSON.stringify([{ at: Date.now(), admin: ADMIN_EMAIL, changed: ['standardIds'] }, ...audit].slice(0,200)));
        db.exec('COMMIT');
      } catch(e) { db.exec('ROLLBACK'); throw e; }
      return { config };
    },
    saveGachaConfig(token, patch) {
      if (!this.isAdmin(token)) fail('Admin access required');
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('Invalid Gacha configuration patch.');
      const row = db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get();
      const config = JSON.parse(row?.setting_json || '{}');
      const next = { ...config, ...patch };
      const ids = new Set(characters.map(c => c.characterId));
      const validIds = list => Array.isArray(list) && list.every(id => ids.has(id));
      if (patch.characterMeta) {
        if (typeof patch.characterMeta !== 'object' || Array.isArray(patch.characterMeta)) fail('Invalid character eligibility metadata.');
        for (const [id,m] of Object.entries(patch.characterMeta)) { if (!ids.has(id) || !m || typeof m !== 'object' || typeof m.limitedEligible !== 'boolean' || typeof m.limitedExclusive !== 'boolean' || (m.shardShopEligible!==undefined && typeof m.shardShopEligible!=='boolean') || (m.onSale!==undefined && typeof m.onSale!=='boolean') || !['released','upcoming','unreleased'].includes(m.releaseStatus) || (m.releaseStatus==='upcoming' && !Number.isFinite(m.releaseAt))) fail('Invalid character eligibility or release status.'); if (m.limitedExclusive && !m.limitedEligible) fail('Limited-exclusive characters must be Limited-eligible.'); }
      }
      if (patch.standardIds && (!validIds(patch.standardIds) || (patch.standardIds.length && !['SSR','SR','R'].every(r=>patch.standardIds.some(id=>characters.find(c=>c.characterId===id)?.rarity===r))))) fail('Standard Gate must include known characters and at least one SSR, SR and R.');
      if (patch.wishlist && (!Array.isArray(patch.wishlist) || patch.wishlist.length > 6 || patch.wishlist.some(id => !ids.has(id)))) fail('Wishlist accepts up to 3 SSR and 3 SR character IDs.');
      if (patch.featuredBanners && !Array.isArray(patch.featuredBanners)) fail('Invalid Featured banners.');
      if (patch.featuredBanners || patch.characterMeta) {
        const featuredSchedule=(next.featuredBanners??[]).filter(b=>b.published&&b.endsAt>Date.now()).sort((a,b)=>a.startsAt-b.startsAt);
        for(let i=1;i<featuredSchedule.length;i++) if(featuredSchedule[i].startsAt<featuredSchedule[i-1].endsAt) fail('Published Featured banners cannot overlap; schedule them sequentially.');
        for (const b of next.featuredBanners ?? []) {
          if (!Number.isFinite(b.startsAt) || !Number.isFinite(b.endsAt) || b.endsAt - b.startsAt < 4 * 86400000 || b.endsAt - b.startsAt > 7 * 86400000) fail('Featured banners must last 4–7 days.');
          if (!validIds(b.characterIds) || b.characterIds.length !== 12 || new Set(b.characterIds).size !== 12) fail('Each Featured banner must contain exactly 12 known characters.');
          const chosen = b.characterIds.map(id => characters.find(c => c.characterId === id));
          if (chosen.filter(c => c.rarity === 'SSR').length !== 2 || chosen.filter(c => c.rarity === 'SR').length !== 6 || chosen.filter(c => c.rarity === 'R').length !== 4) fail('Featured banner composition must be 2 SSR, 6 SR and 4 R.');
          if (b.endsAt>Date.now()) {
            if (chosen.some(c=>!characterMetaFor(next,c.characterId).limitedEligible || !characterReleased(next,c.characterId,b.startsAt))) fail('Featured banner contains a character that is not Limited-eligible or released by its start date.');
            if (chosen.filter(c=>c.rarity==='SSR').some(c=>!characterMetaFor(next,c.characterId).limitedExclusive)) fail('Both Featured SSR characters must be marked Limited-exclusive in character eligibility settings.');
          }
        }
      }
      if (patch.shopSale !== undefined && patch.shopSale !== null) {
        const sl = patch.shopSale, okTime = t => t === null || t === undefined || Number.isFinite(t);
        if (typeof sl !== 'object' || !Number.isInteger(sl.percent) || sl.percent < 1 || sl.percent > 90 || !okTime(sl.startsAt) || !okTime(sl.endsAt) || (Number.isFinite(sl.startsAt) && Number.isFinite(sl.endsAt) && sl.endsAt <= sl.startsAt)) fail('Sale discount must be a whole number from 1 to 90 and end after it starts.');
      }
      if (patch.weeklyDeals && !Array.isArray(patch.weeklyDeals)) fail('Invalid weekly deals.');
      if (patch.weeklyDeals || patch.characterMeta) {
        for (const d of next.weeklyDeals ?? []) { if (!validIds(d.characterIds) || !Number.isFinite(d.startsAt) || !Number.isFinite(d.endsAt) || d.endsAt <= d.startsAt || d.endsAt - d.startsAt > 7 * 86400000) fail('Weekly deals must select known characters and last no more than 7 days.'); }
      }
      if (patch.rates) {
        const r=patch.rates; if (![r.ssr,r.sr,r.r].every(x=>Number.isFinite(x)&&x>=0&&x<=100) || Math.abs(r.ssr+r.sr+r.r-100)>0.0001 || !Number.isInteger(r.softPityStart) || r.softPityStart<0 || !Number.isInteger(r.hardPity) || r.hardPity<=r.softPityStart || r.hardPity>1000 || !Number.isFinite(r.softPityStep) || r.softPityStep<0 || r.softPityStep>100 || !Number.isFinite(r.featuredTargetRate) || r.featuredTargetRate<0 || r.featuredTargetRate>100) fail('Invalid Gacha rates or pity configuration.');
      }
      if (patch.gatePassRewards) {
        if (typeof patch.gatePassRewards !== 'object' || Array.isArray(patch.gatePassRewards)) fail('Invalid Gate Pass rewards.');
        for (const [tier,reward] of Object.entries(patch.gatePassRewards)) { if (!/^(?:[1-9]|[12][0-9]|30)$/.test(tier) || !reward || typeof reward !== 'object') fail('Invalid Gate Pass reward tier.'); for (const k of ['tickets','goldKeys','shards','gateSeals','arenaCoins']) if (reward[k] !== undefined && (!Number.isInteger(reward[k]) || reward[k] < 0)) fail('Gate Pass rewards must be non-negative whole numbers.'); }
      }
      if (patch.goals) {
        const events = ['win','pvpWin','pvpLoss','bossWin','pull','ko','dailyMission'];
        if (!Array.isArray(patch.goals) || patch.goals.length > 100) fail('Invalid goals list.');
        const seen = new Set();
        for (const g of patch.goals) {
          if (!g.id || typeof g.id !== 'string' || seen.has(g.id) || !['daily','weekly','monthly','optional'].includes(g.period) || !events.includes(g.event) || !Number.isInteger(g.target) || g.target < 1 || g.target > 100000) fail('Each goal needs a unique ID, valid period/event and positive target.');
          seen.add(g.id); for (const k of ['tickets','goldKeys','shards','arenaCoins','gateSeals']) if (g.reward?.[k] !== undefined && (!Number.isInteger(g.reward[k]) || g.reward[k] < 0 || g.reward[k] > 1000000)) fail('Goal rewards must be non-negative whole numbers.');
        }
      }
      if (patch.elementalBanners && !Array.isArray(patch.elementalBanners)) fail('Invalid Elemental banners.');
      if (patch.elementalBanners || patch.characterMeta || patch.standardIds) {
        const elementalSchedule=(next.elementalBanners??[]).filter(b=>b.published&&b.endsAt>Date.now()).sort((a,b)=>a.startsAt-b.startsAt);
        for(let i=1;i<elementalSchedule.length;i++) if(elementalSchedule[i].startsAt<elementalSchedule[i-1].endsAt) fail('Published Elemental banners cannot overlap; schedule one element per day.');
        const std = new Set(next.standardIds ?? []);
        for (const b of next.elementalBanners ?? []) {
          if (!Number.isFinite(b.startsAt) || !Number.isFinite(b.endsAt) || b.endsAt <= b.startsAt || b.endsAt - b.startsAt < 86340000 || b.endsAt - b.startsAt > 86460000) fail('Elemental banners must be scheduled for no more than 24 hours.');
          if (!['Aqua','Inferno','Terra','Volt'].includes(b.element)) fail('Invalid Elemental Gate element.');
          if (!validIds(b.characterIds) || b.characterIds.length !== 12 || new Set(b.characterIds).size !== 12) fail('Each Elemental banner must contain exactly 12 known characters.');
          const chosen = b.characterIds.map(id => characters.find(c => c.characterId === id));
          if (b.endsAt>Date.now() && chosen.some(c => !std.has(c.characterId) || c.element !== b.element)) fail('Elemental Gate may only use Standard characters matching its element.');
          if (b.endsAt>Date.now() && chosen.some(c=>characterMetaFor(next,c.characterId).limitedExclusive || !characterReleased(next,c.characterId,b.startsAt))) fail('Elemental Gate cannot include Limited-exclusive or unreleased characters.');
          if (chosen.filter(c => c.rarity === 'SSR').length !== 3 || chosen.filter(c => c.rarity === 'SR').length !== 5 || chosen.filter(c => c.rarity === 'R').length !== 4) fail('Elemental banner composition must be 3 SSR, 5 SR and 4 R.');
        }
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare("INSERT INTO game_settings (setting_key, setting_json) VALUES ('gacha_admin', ?) ON CONFLICT(setting_key) DO UPDATE SET setting_json = excluded.setting_json").run(JSON.stringify(next));
        const audit = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_audit'").get()?.setting_json || '[]');
        db.prepare("INSERT INTO game_settings (setting_key, setting_json) VALUES ('gacha_audit', ?) ON CONFLICT(setting_key) DO UPDATE SET setting_json = excluded.setting_json").run(JSON.stringify([{ at: Date.now(), admin: ADMIN_EMAIL, changed: Object.keys(patch) }, ...audit].slice(0, 200)));
        db.exec('COMMIT');
      } catch(e) { db.exec('ROLLBACK'); throw e; }
      return { config: next };
    },
    setWishlist(token, ids, now = Date.now()) {
      const { user, save } = requireAuth(token);
      if (!Array.isArray(ids) || ids.length > 6 || new Set(ids).size !== ids.length) fail('Choose up to 3 SSR and 3 SR wishlist characters.');
      const selected = ids.map(id => characters.find(c => c.characterId === id));
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      const standard = new Set(cfg.standardIds ?? []);
      if (selected.some(c => !c) || selected.some(c=>!characterReleased(cfg,c.characterId,now)) || selected.filter(c => c.rarity === 'SSR').length > 3 || selected.filter(c => c.rarity === 'SR').length > 3 || selected.some(c => !standard.has(c.characterId) || !['SSR','SR'].includes(c.rarity))) fail('Wishlist must contain eligible Standard characters: up to 3 SSR and 3 SR.');
      return { save: persist(user.id, { ...save, wishlist: ids }) };
    },
    exchangeShards(token, kind, amount = 1, now = Date.now()) {
      const { user, save } = requireAuth(token);
      const month = new Date(now).toISOString().slice(0, 7);
      const exchange = save.exchange?.month === month ? save.exchange : { month, goldKeys: 0, tickets: 0 };
      const cost = kind === 'goldKeys' ? 120 : kind === 'tickets' ? 70 : 0;
      const cap = kind === 'goldKeys' ? 15 : kind === 'tickets' ? 30 : 0;
      const n = Math.max(1, Math.min(cap || 1, Number(amount) || 1));
      if (!cost) fail('Unknown exchange item.');
      if (exchange[kind] + n > cap) fail('Monthly exchange limit reached.');
      if ((save.shards ?? 0) < cost * n) fail('Not enough Shards.');
      const next = logEconomy({ ...save, shards: save.shards - cost * n, exchange: { ...exchange, [kind]: exchange[kind] + n }, [kind]: (save[kind] ?? 0) + n }, { type:'shard-exchange', kind, amount:n, cost:cost*n }, now);
      return { save: persist(user.id, next) };
    },
    claimGatePass(token, tier, now = Date.now()) {
      const { user, save } = requireAuth(token);
      const month = new Date(now).toISOString().slice(0, 7);
      const pass = save.gatePass?.month === month ? save.gatePass : { month, xp: 0, claimed: [] };
      const t = Number(tier);
      if (!Number.isInteger(t) || t < 1 || t > 30 || pass.xp < t * GATE_PASS_XP_PER_TIER || pass.claimed.includes(t)) fail('Tier is not ready or was already claimed.');
      const cfg = JSON.parse(db.prepare("SELECT setting_json FROM game_settings WHERE setting_key = 'gacha_admin'").get()?.setting_json || '{}');
      const rewards = { ...defaultGatePassRewards, ...(cfg.gatePassRewards ?? {}) };
      const reward = rewards[t] ?? { tickets:0 };
      const next = { ...save, tickets: save.tickets + (reward.tickets ?? 0), goldKeys: save.goldKeys + (reward.goldKeys ?? 0), shards: save.shards + (reward.shards ?? 0), gateSeals: save.gateSeals + (reward.gateSeals ?? 0), gatePass: { ...pass, claimed: [...pass.claimed, t] }, cosmeticProgress: { ...(save.cosmeticProgress ?? {}), ...(reward.cosmetic ? { monthlyArenaSkin: month, unlockedCosmetics: [...new Set([...(save.cosmeticProgress?.unlockedCosmetics ?? []), 'monthly-arena-skin'])] } : {}) } };
      const logged = logEconomy(next, { type:'gate-pass-claim', tier:t, reward }, now);
      return { save: persist(user.id, logged), reward };
    },
    close() {
      db.close();
    },
  };
}
