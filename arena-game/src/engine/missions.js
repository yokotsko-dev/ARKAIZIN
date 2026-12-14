import { GATE_PASS_MAX_XP, GATE_PASS_XP_PER_WIN, GATE_PASS_XP_PER_DAILY_MISSION } from './gacha.js';
// Daily mission and progression rewards. UTC boundaries keep resets consistent across devices.
export const MISSION_DAY_MS = 86400000;
export const missionDayKey = (now = Date.now()) => Math.floor(now / MISSION_DAY_MS);
export const FIRST_FIVE_WIN_REWARD = { tickets:2, shards:20 };
export const ADDITIONAL_WIN_REWARD = { shards:15, ticketPerWins:2 };
export const BOSS_ARENA_COINS_MIN = 40;
export const BOSS_ARENA_COINS_MAX = 60;
export const missionMonthKey = (now = Date.now()) => new Date(now).toISOString().slice(0, 7);
export const dailyMissions = [
  { id: 'pve_1', title: 'Daily Warmup', desc: 'Win 1 PvE stage today', stat: 'wins', goal: 1, reward: { tickets: 3, goldKeys: 2, shards: 40 } },
  { id: 'pve_3', title: 'Gate Crusher', desc: 'Win 3 PvE stages today', stat: 'wins', goal: 3, reward: { tickets: 4, goldKeys: 3, shards: 60 } },
  { id: 'boss_1', title: 'Boss Slayer', desc: 'Defeat any PvE Boss stage today', stat: 'bossWins', goal: 1, reward: { tickets: 4, goldKeys: 3, shards: 60 } },
  { id: 'ko_10', title: 'Battle Veteran', desc: 'Knock out 10 enemy fighters in PvE today', stat: 'kos', goal: 10, reward: { tickets: 4, goldKeys: 2, shards: 40 } },
];
export function normalizeMissions(save, now = Date.now()) {
  const day = missionDayKey(now), cur = save.missions;
  if (cur && cur.day === day) return { day, wins: cur.wins ?? 0, bossWins: cur.bossWins ?? 0, kos: cur.kos ?? 0, claimed: Array.isArray(cur.claimed) ? cur.claimed : [] };
  return { day, wins: 0, bossWins: 0, kos: 0, claimed: [] };
}
export function missionProgressList(save, now = Date.now()) {
  const m = normalizeMissions(save, now);
  return dailyMissions.map(def => { const progress=Math.min(def.goal,m[def.stat]??0),claimed=m.claimed.includes(def.id);return {...def,progress,claimed,ready:progress>=def.goal&&!claimed}; });
}
export function recordDailyWin(save, now = Date.now()) {
  const day=missionDayKey(now),win=save.dailyWins?.day===day?save.dailyWins:{day,wins:0,extraWinRemainder:0};
  const wins=win.wins+1,firstFive=wins<=5,remainder=firstFive?win.extraWinRemainder:(win.extraWinRemainder+1)%ADDITIONAL_WIN_REWARD.ticketPerWins;
  const ticketBonus=firstFive?FIRST_FIVE_WIN_REWARD.tickets:(win.extraWinRemainder+1>=ADDITIONAL_WIN_REWARD.ticketPerWins?1:0),shardBonus=firstFive?FIRST_FIVE_WIN_REWARD.shards:ADDITIONAL_WIN_REWARD.shards;
  const month=missionMonthKey(now),pass=save.gatePass?.month===month?save.gatePass:{month,xp:0,claimed:[]};
  return {...save,tickets:(save.tickets??0)+ticketBonus,shards:(save.shards??0)+shardBonus,dailyWins:{day,wins,extraWinRemainder:remainder},gatePass:{...pass,xp:Math.min(GATE_PASS_MAX_XP,(pass.xp??0)+GATE_PASS_XP_PER_WIN)}};
}
export function recordPvEMissionProgress(save, { boss = false, kos = 0 } = {}, now = Date.now()) {
  const m=normalizeMissions(save,now),cleanKos=Math.max(0,Math.min(16,Number(kos)||0));
  const win=recordDailyWin(save,now),bossCoins=boss?Math.floor(Math.random()*(BOSS_ARENA_COINS_MAX-BOSS_ARENA_COINS_MIN+1))+BOSS_ARENA_COINS_MIN:0;
  return {...win,arenaCoins:(win.arenaCoins??0)+bossCoins,missions:{...m,wins:m.wins+1,bossWins:m.bossWins+(boss?1:0),kos:m.kos+cleanKos}};
}

export function claimMission(save, missionId, now = Date.now()) {
  const def=dailyMissions.find(x=>x.id===missionId);if(!def)throw new Error('Unknown mission');
  const m=normalizeMissions(save,now);if(m.claimed.includes(missionId))throw new Error('Mission already claimed today');
  if((m[def.stat]??0)<def.goal)throw new Error('Mission not completed yet');
  const r=def.reward,month=missionMonthKey(now),pass=save.gatePass?.month===month?save.gatePass:{month,xp:0,claimed:[]};
  return {...save,tickets:(save.tickets??0)+(r.tickets??0),goldKeys:(save.goldKeys??0)+(r.goldKeys??0),shards:(save.shards??0)+(r.shards??0),gatePass:{...pass,xp:Math.min(GATE_PASS_MAX_XP,(pass.xp??0)+GATE_PASS_XP_PER_DAILY_MISSION)},missions:{...m,claimed:[...m.claimed,missionId]}};
}
