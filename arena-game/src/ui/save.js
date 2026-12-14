import { pull, pullGate, claimGatePassReward, exchangeShardsLocally, unlockWithGateSealsLocally, defaultGatePassRewards, GATE_PASS_XP_PER_TIER } from '../engine/gacha.js';
import { buyWithShards, owns } from '../engine/gacha.js';
import { reward, replayReward, levels } from '../engine/levels.js';
import { saveDeckSlot, selectDeckSlot } from '../engine/deck.js';
import { characters } from '../data/sample.js';
import { recordPvEMissionProgress, claimMission } from '../engine/missions.js';
import { recordGoalEvent, claimGoal as claimConfiguredGoal } from '../engine/goals.js';
import { now } from './clock.js';

const blank = { cleared: 0, tickets: 100, goldKeys: 40, arenaCoins: 0, gateSeals: 0, owned: [], shards: 0, pity: 0, sharedPity: 0, standardPity: 0, totalPulls: 0 };
const read = () => { try { return JSON.parse(localStorage.getItem('progress')); } catch { return null; } };
const loadLocalSave = () => {
  const saved = read();
  const data = { ...blank, ...saved };
  return data;
};
const svReadAuth = () => { try { return JSON.parse(localStorage.getItem('auth')) ?? { token: null, user: null }; } catch { return { token: null, user: null }; } };
const svWriteAuth = v => { try { v?.token ? localStorage.setItem('auth', JSON.stringify(v)) : localStorage.removeItem('auth'); } catch { /* private mode */ } };

export const store = { data: loadLocalSave() };
export const authState = svReadAuth();
let adminAccess = false;
export const isAdmin = () => adminAccess;
export const isSignedIn = () => Boolean(authState.token && authState.user);

export function keep(data, persistLocal = !isSignedIn()) {
  store.data = data;
  if (persistLocal) {
    try { localStorage.setItem('progress', JSON.stringify(data)); } catch { /* not saved */ }
  }
}

async function svApi(path, body = null) {
  const opts = body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {};
  if (authState.token) opts.headers = { ...opts.headers, authorization: `Bearer ${authState.token}` };
  const res = await fetch(path, opts).catch(() => { throw new Error('Cannot reach the game server. Please check your connection and try again.'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Request failed'), { status: res.status });
  return data;
}

export async function syncAccount() {
  if (!authState.token) return false;
  try {
    const r = await svApi('/api/account/me');
    authState.user = r.user;
    svWriteAuth(authState);
    keep(r.save, false);
    adminAccess = false;
    try { await svApi('/api/admin/config'); adminAccess = true; } catch { /* ordinary player */ }
    return true;
  } catch (e) {
    if (e.status === 400) {
      authState.token = null; authState.user = null;
      svWriteAuth(null);
      store.data = loadLocalSave();
    }
    return false;
  }
}

export async function googleSignIn(credential) {
  if (!credential) throw new Error('Google did not return a sign-in credential.');
  const r = await svApi('/api/auth/google', { credential });
  authState.token = r.token;
  authState.user = r.user;
  svWriteAuth(authState);
  keep(r.save, false);
  adminAccess = false;
  try { await svApi('/api/admin/config'); adminAccess = true; } catch { /* ordinary player */ }
  return r;
}

export async function updatePlayerProfile(playerName) {
  if (!isSignedIn()) throw new Error('Sign in with Google to edit your player profile.');
  const r = await svApi('/api/account/profile', { playerName });
  authState.user = r.user; svWriteAuth(authState); keep(r.save, false); return r.user;
}

export async function logoutAccount() {
  if (authState.token) await svApi('/api/auth/logout', {}).catch(() => {});
  authState.token = null; authState.user = null; adminAccess = false;
  svWriteAuth(null);
  store.data = loadLocalSave();
}

export async function syncSaveDeck(deck, opts = {}) {
  const slot = Number.isInteger(opts?.slot) ? opts.slot : 0;
  if (!isSignedIn()) {
    const next = saveDeckSlot(store.data, slot, opts?.name, [...deck], characters);
    keep(next);
    return { save: next };
  }
  const r = await svApi('/api/account/deck', { deck: [...deck], slot, name: opts?.name });
  keep(r.save, false);
  return r;
}

export async function syncSelectDeck(slot) {
  if (!isSignedIn()) {
    const next = selectDeckSlot(store.data, slot, characters);
    keep(next);
    return { save: next };
  }
  const r = await svApi('/api/account/deckSlot', { slot });
  keep(r.save, false);
  return r;
}

export async function syncPullGacha(count, pool, banner, nowTime, gate = null, targetId = null) {
  if (!isSignedIn()) {
    const r = gate ? pullGate(store.data, { gate, pool, count, banner, now: nowTime, targetId, wishlist: store.data.wishlist }) : pull(store.data, pool, count, Math.random, banner, nowTime);
    const entry = {
      at: nowTime,
      gate: gate ?? 'legacy',
      banner: banner.title,
      items: r.results.map(x => ({ name: x.card.name, rarity: x.card.rarity, dup: !!x.duplicate })),
    };
    const defs=store.data.goalDefs??[];const withGoals=gate?recordGoalEvent(r.save,'pull',count,nowTime,defs):r.save;
    const next = { ...withGoals, pullLog: [entry, ...(store.data.pullLog ?? [])].slice(0, 30) };
    keep(next);
    return { ...r, save: next };
  }
  const r = await svApi('/api/account/pull', { count, gate, bannerId: banner?.id, targetId });
  keep(r.save, false);
  return r;
}

export async function syncBuyShard(card, priceOverride = null) {
  if (!isSignedIn()) {
    const next = priceOverride === null ? buyWithShards(store.data, card) : (() => { if(owns(store.data,card))throw new Error('Already owned'); if((store.data.shards??0)<priceOverride)throw new Error('Not enough shards'); return {...store.data,shards:store.data.shards-priceOverride,owned:[...(store.data.owned??[]),card.characterId],characterCopies:{...(store.data.characterCopies??{}),[card.characterId]:1},economyLog:[{at:now(),type:'shard-unlock',characterId:card.characterId,price:priceOverride},...(store.data.economyLog??[])].slice(0,300)}; })();
    keep(next);
    return { save: next };
  }
  const r = await svApi('/api/account/shard', { characterId: card.characterId });
  keep(r.save, false);
  return r;
}

export async function syncClearPvE(level, kos = 0) {
  const prev = store.data;
  const firstClear = level >= prev.cleared;
  if (!isSignedIn()) {
    const rewarded = firstClear ? reward(prev, level) : replayReward(prev, level);
    const at=now();let next=recordPvEMissionProgress(rewarded,{boss:Boolean(levels[level]?.boss),kos},at);const defs=store.data.goalDefs??[];next=recordGoalEvent(next,'win',1,at,defs);if(levels[level]?.boss)next=recordGoalEvent(next,'bossWin',1,at,defs);if(kos)next=recordGoalEvent(next,'ko',Math.max(0,Math.min(16,Number(kos)||0)),at,defs);
    keep(next);
    return { save: next, firstClear };
  }
  const r = await svApi('/api/account/pve', { level, kos });
  keep(r.save, false);
  return r;
}

export async function syncClaimMission(missionId) {
  if (!isSignedIn()) {
    const at=now();let next=claimMission(store.data,missionId,at);next=recordGoalEvent(next,'dailyMission',1,at,store.data.goalDefs??[]);
    keep(next);
    return { save: next };
  }
  const r = await svApi('/api/account/claim', { missionId });
  keep(r.save, false);
  return r;
}

export async function syncAdminConfig() {
  if (!isSignedIn()) throw new Error('Sign in with the admin Google account.');
  return svApi('/api/admin/config');
}

export async function syncAdminStandardPool(standardIds) {
  if (!isAdmin()) throw new Error('Admin access required.');
  return svApi('/api/admin/standard-pool', { standardIds });
}

export async function syncAdminGachaConfig(patch) {
  if (!isAdmin()) throw new Error('Admin access required.');
  return svApi('/api/admin/gacha-config', { patch });
}

export async function syncWishlist(ids) {
  if (!isSignedIn()) throw new Error('Sign in to save your wishlist.');
  const r = await svApi('/api/account/wishlist', { ids }); keep(r.save, false); return r;
}

export async function syncShardExchange(kind, amount = 1) {
  if (!isSignedIn()) { const next=exchangeShardsLocally(store.data,kind,amount,now()); keep(next); return {save:next}; }
  const r = await svApi('/api/account/exchange', { kind, amount }); keep(r.save, false); return r;
}

export async function syncClaimGatePass(tier) {
  if (!isSignedIn()) { const result=claimGatePassReward(store.data,tier,now(),store.data.gatePassRewards??defaultGatePassRewards); keep(result.save); return result; }
  const r = await svApi('/api/account/gatePass', { tier }); keep(r.save, false); return r;
}

export async function fetchGachaConfig() { try { const cfg=await svApi('/api/gacha/config');try{localStorage.setItem('publicGachaConfig',JSON.stringify(cfg));}catch{} return cfg; } catch(e) { try { const cached=JSON.parse(localStorage.getItem('publicGachaConfig')||'null'); if(cached)return cached; } catch{} return {error:e.message}; } }

export async function syncGateSealUnlock(characterId) { if (!isSignedIn()) { const card=characters.find(c=>c.characterId===characterId); const next=unlockWithGateSealsLocally(store.data,card); keep(next); return {save:next}; } const r=await svApi('/api/account/gateSeal',{characterId}); keep(r.save,false); return r; }

export async function syncClaimGoal(goalId, definitions = store.data.goalDefs ?? []) { if (!isSignedIn()) { const next=claimConfiguredGoal(store.data,goalId,definitions,now()); keep(next); return {save:next}; } const r=await svApi('/api/account/goalClaim',{goalId}); keep(r.save,false); return r; }
