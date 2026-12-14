import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MISSION_DAY_MS, missionProgressList, recordPvEMissionProgress, claimMission } from '../src/engine/missions.js';
import { createStore } from '../server/db.js';

test('daily missions track wins, boss wins, KOs, claim rewards, and reset next UTC day', () => {
  const day1 = Date.UTC(2026, 5, 10, 12, 0);
  const day2 = day1 + MISSION_DAY_MS;
  let save = { tickets: 10, shards: 0 };

  assert.throws(() => claimMission(save, 'pve_1', day1), /not completed/);
  save = recordPvEMissionProgress(save, { boss: false, kos: 6 }, day1);
  save = recordPvEMissionProgress(save, { boss: true, kos: 5 }, day1);

  const list1 = missionProgressList(save, day1);
  assert.equal(list1.find(m => m.id === 'pve_1').ready, true);
  assert.equal(list1.find(m => m.id === 'boss_1').ready, true);
  assert.equal(list1.find(m => m.id === 'ko_10').ready, true);
  assert.equal(list1.find(m => m.id === 'pve_3').ready, false);

  save = claimMission(save, 'boss_1', day1);
  assert.equal(save.tickets, 18);
  assert.equal(save.goldKeys, 3);
  assert.equal(save.shards, 100);
  assert.throws(() => claimMission(save, 'boss_1', day1), /already claimed/);

  // Next UTC day resets progress and claims cleanly
  const list2 = missionProgressList(save, day2);
  assert.ok(list2.every(m => m.progress === 0 && !m.claimed && !m.ready));
});

test('SQLite migrates older saves table without missions_json cleanly', () => {
  const dir = mkdtempSync(join(tmpdir(), 'db-miss-'));
  const file = join(dir, 'legacy.sqlite');
  const raw = new DatabaseSync(file);
  raw.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE saves (user_id INTEGER PRIMARY KEY, cleared INTEGER NOT NULL DEFAULT 0, tickets INTEGER NOT NULL DEFAULT 50, shards INTEGER NOT NULL DEFAULT 0, pity INTEGER NOT NULL DEFAULT 0, owned_json TEXT NOT NULL DEFAULT '[]', deck_json TEXT);
  `);
  raw.close();

  const db = createStore(file);
  try {
    const { token } = db.googleLogin({ sub: 'google-legacy-tester', email: 'legacy@example.com', name: 'Legacy Tester' });
    const c = db.clearPvE(token, 0, { kos: 10 }, Date.UTC(2026, 5, 10));
    const claimed = db.claimMission(token, 'ko_10', Date.UTC(2026, 5, 10));
    assert.equal(claimed.save.tickets, c.save.tickets + 4);
  } finally {
    db.close();
  }
});

test('daily mission rewards total the specified 15 Tickets, 10 Gold Keys and 200 Shards', async()=>{
  const {dailyMissions}=await import('../src/engine/missions.js');
  const total=dailyMissions.reduce((a,m)=>({tickets:a.tickets+(m.reward.tickets??0),goldKeys:a.goldKeys+(m.reward.goldKeys??0),shards:a.shards+(m.reward.shards??0)}),{tickets:0,goldKeys:0,shards:0});
  assert.deepEqual(total,{tickets:15,goldKeys:10,shards:200});
});

test('boss mission rewards Arena Coins within the specified 40–60 range',()=>{
  const save={tickets:0,shards:0,arenaCoins:0};
  const result=recordPvEMissionProgress(save,{boss:true,kos:0},Date.UTC(2026,5,10));
  assert.ok(result.arenaCoins>=40&&result.arenaCoins<=60);
});
