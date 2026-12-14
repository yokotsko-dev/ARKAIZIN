// Gacha rules shared by online server and offline mode.
export const SSR_HARD_PITY = 120;
export const SSR_BASE_RATE = 0.01;
export const SSR_SOFT_PITY_START = 90;
export const SSR_SOFT_PITY_STEP = 0.007;
export const shardValue = { R: 8, SR: 25, SSR: 120 };
export const MASTERY_WINS_TARGET = 5;
export const GATE_PASS_XP_PER_TIER = 100;
export const GATE_PASS_MAX_XP = 30 * GATE_PASS_XP_PER_TIER;
export const GATE_PASS_XP_PER_WIN = 20;
export const GATE_PASS_XP_PER_DAILY_MISSION = 50;
export const maxPrestigeShardValue = { R: 12, SR: 38, SSR: 180 };
export const shardCost = { R: 120, SR: 450, SSR: 3000 };
export const defaultGatePassRewards = Object.fromEntries(Array.from({length:30},(_,i)=>[i+1,{tickets:2}]));
Object.assign(defaultGatePassRewards,{5:{tickets:10},10:{goldKeys:5},15:{shards:500},20:{cosmetic:'arena-skin'},25:{tickets:20},30:{gateSeals:1}});
export const owns = (save, c) => (save.owned ?? []).includes(c.characterId);
export const defaultGachaRates = { ssr: 1, sr: 12, r: 87, softPityStart: 90, softPityStep: 0.7, hardPity: 120, featuredTargetRate: 50 };
export function ssrRateForPull(pullNumber, rates = defaultGachaRates) {
  const base=(rates.ssr ?? 1)/100, start=rates.softPityStart ?? 90, step=(rates.softPityStep ?? 0.7)/100, hard=rates.hardPity ?? 120;
  if (pullNumber >= hard) return 1;
  if (pullNumber <= start) return base;
  return Math.round(Math.min(1, base + (pullNumber - start) * step) * 1e12) / 1e12;
}

const choose = (arr, rng) => {
  if (!arr.length) throw new Error('This gate has no eligible characters for the requested rarity.');
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
};
const weightedRarity = (n, rng, pity, rates = defaultGachaRates) => {
  const ssr = ssrRateForPull(pity, rates), sr=(rates.sr ?? 12)/100;
  const r = rng();
  return r < ssr ? 'SSR' : r < ssr + sr ? 'SR' : 'R';
};
const validateCount = count => { if (![1, 10].includes(count)) throw new Error('Pull count must be 1 or 10.'); };
const duplicateResult = (save, card) => {
  const copies = (save.characterCopies?.[card.characterId] ?? (owns(save, card) ? 1 : 0));
  const nextCopies = Math.min(4, copies + 1);
  save.characterCopies = { ...(save.characterCopies ?? {}), [card.characterId]: nextCopies };
  if (!copies) save.owned = [...(save.owned ?? []), card.characterId];
  let cosmeticUnlock = null, shards = 0;
  if (copies === 1) {
    cosmeticUnlock = 'silver-foil-border-and-mastery-challenge';
    save.mastery = { ...(save.mastery ?? {}), [card.characterId]: { status: 'available', progress: 0, target: MASTERY_WINS_TARGET, rewardType: 'cosmetic-only' } };
  } else if (copies === 2) cosmeticUnlock = 'custom-summon-or-arena-effect';
  else if (copies === 3) cosmeticUnlock = 'animated-gold-frame-and-exclusive-title';
  else if (copies >= 4) shards = maxPrestigeShardValue[card.rarity];
  if (cosmeticUnlock) {
    const unlocked = save.cosmeticProgress?.unlockedCosmetics ?? [];
    save.cosmeticProgress = { ...(save.cosmeticProgress ?? {}), unlockedCosmetics: [...new Set([...unlocked, `${card.characterId}:${cosmeticUnlock}`])], [card.characterId]: nextCopies };
  }
  if (shards) save.shards = (save.shards ?? 0) + shards;
  return { card, duplicate: copies > 0, copies: nextCopies, overflow: copies >= 4, shards, cosmeticUnlock };
};

/** Gate-aware pull engine. pityState is persisted per account, not per banner. */
export function pullGate(save, { gate, pool, count, rng = Math.random, banner = null, now = Date.now(), targetId = null, wishlist = null, standardIds = null, rates = defaultGachaRates } = {}) {
  validateCount(count);
  if (!['standard', 'featured', 'elemental'].includes(gate)) throw new Error('Unknown gate.');
  if (banner?.startsAt && now < banner.startsAt || banner?.endsAt && now >= banner.endsAt) throw new Error('This banner is not active.');
  const costKey = gate === 'standard' ? 'tickets' : 'goldKeys';
  if ((save[costKey] ?? 0) < count) throw new Error(gate === 'standard' ? 'Not enough Standard Tickets.' : 'Not enough Gold Keys.');
  const eligible = [...(pool ?? [])];
  if (!eligible.length) throw new Error('This gate is not configured yet.');
  const ids = new Set(eligible.map(c => c.characterId));
  if (gate === 'featured' && (eligible.filter(c => c.rarity === 'SSR').length !== 2 || eligible.filter(c => c.rarity === 'SR').length !== 6 || eligible.filter(c => c.rarity === 'R').length !== 4)) throw new Error('Featured Gate must contain exactly 2 SSR, 6 SR and 4 R characters.');
  if (gate === 'elemental' && (eligible.filter(c => c.rarity === 'SSR').length !== 3 || eligible.filter(c => c.rarity === 'SR').length !== 5 || eligible.filter(c => c.rarity === 'R').length !== 4)) throw new Error('Elemental Gate must contain exactly 3 SSR, 5 SR and 4 R characters.');
  const s = structuredClone(save);
  s.owned ??= []; s.characterCopies ??= {}; s.pityState ??= { standard: s.standardPity ?? 0, shared: s.sharedPity ?? s.pity ?? 0, featuredTargetLost: false };
  const results = [];
  if (gate === 'featured' && targetId && s.pityState.featuredTargetId !== targetId) { s.pityState.featuredTargetId = targetId; }
  for (let i = 0; i < count; i++) {
    const pityKey = gate === 'standard' ? 'standard' : 'shared';
    const nextPity = (s.pityState[pityKey] ?? 0) + 1;
    let rarity = weightedRarity(i, rng, nextPity, rates);
    if (nextPity >= (rates.hardPity ?? SSR_HARD_PITY)) rarity = 'SSR';
    if (count === 10 && i === 9 && rarity === 'R' && results.every(x => x.card.rarity === 'R')) rarity = 'SR';
    let options = eligible.filter(c => c.rarity === rarity);
    if (!options.length) options = eligible.filter(c => c.rarity === (rarity === 'SSR' ? 'SR' : 'R'));
    if (!options.length) options = eligible;
    if (gate === 'standard' && wishlist?.length) {
      const validWish = wishlist.filter(id => ids.has(id) && options.some(c => c.characterId === id));
      if (validWish.length && rng() < 0.60) options = options.filter(c => validWish.includes(c.characterId));
    }
    if (gate === 'featured' && rarity === 'SSR') {
      const ssrs = eligible.filter(c => c.rarity === 'SSR');
      if (targetId && !ssrs.some(c => c.characterId === targetId)) throw new Error('Selected Featured target is invalid.');
      if (targetId && s.pityState.featuredTargetLost) options = ssrs.filter(c => c.characterId === targetId);
      else if (targetId && rng() >= (rates.featuredTargetRate ?? 50) / 100) {
        const other = ssrs.filter(c => c.characterId !== targetId);
        if (other.length) { options = other; s.pityState.featuredTargetLost = true; }
      }
    }
    const card = choose(options, rng);
    if (card.rarity === 'SSR') {
      s.pityState[pityKey] = 0;
      if (gate === 'featured' && targetId) s.pityState.featuredTargetLost = card.characterId !== targetId;
    } else s.pityState[pityKey] = nextPity;
    results.push(duplicateResult(s, card));
  }
  s[costKey] -= count;
  s.standardPity = s.pityState.standard;
  s.sharedPity = s.pityState.shared;
  s.pity = s.pityState.shared;
  s.totalPulls = (s.totalPulls ?? 0) + count;
  const oldMilestone = Math.floor((save.totalPulls ?? 0) / 250), newMilestone = Math.floor(s.totalPulls / 250);
  const awarded = Math.max(0, newMilestone - oldMilestone);
  s.gateSeals = (s.gateSeals ?? 0) + awarded;
  s.gateSealMilestone = newMilestone;
  return { save: s, results, gate, pity: s.pityState[gate === 'standard' ? 'standard' : 'shared'], gateSealsAwarded: awarded };
}

// Legacy-compatible pull used by existing offline callers and old tests.
export function pull(save, pool, count, rng = Math.random, banner = null, now = Date.now()) {
  validateCount(count);
  if (banner && banner.endsAt && !banner.permanent && now >= banner.endsAt) throw new Error('Banner expired');
  if ((save.tickets ?? 0) < count) throw new Error('Not enough tickets');
  const s = structuredClone(save), results = [];
  for (let i = 0; i < count; i++) {
    s.pity = (s.pity ?? 0) + 1;
    let rarity = weightedRarity(i, rng, s.pity, defaultGachaRates);
    if (s.pity >= SSR_HARD_PITY) rarity = 'SSR';
    if (count === 10 && i === 9 && rarity === 'R' && results.every(x => x.card.rarity === 'R')) rarity = 'SR';
    let options = pool.filter(c => c.rarity === rarity);
    if (!options.length) options = pool.filter(c => c.rarity === (rarity === 'SSR' ? 'SR' : 'R'));
    if (!options.length) options = pool;
    const card = choose(options, rng), duplicate = owns(s, card);
    if (duplicate) s.shards = (s.shards ?? 0) + shardValue[rarity]; else s.owned.push(card.characterId);
    results.push({ card, duplicate });
    if (rarity === 'SSR') s.pity = 0;
  }
  s.tickets -= count;
  return { save: s, results };
}

export function buyWithShards(save, card) {
  if (owns(save, card)) throw new Error('Already owned');
  if ((save.shards ?? 0) < shardCost[card.rarity]) throw new Error('Not enough shards');
  return { ...save, shards: save.shards - shardCost[card.rarity], owned: [...(save.owned ?? []), card.characterId] };
}

export const flashDealPrice = rarity => Number((shardCost[rarity] * 0.75).toFixed(2));
// Shop sale price for a given percent off. Always a whole number of shards (rounded up) so client and server agree.
export const discountedPrice = (rarity, percent) => Math.max(1, Math.ceil(shardCost[rarity] * (1 - percent / 100)));

export function claimGatePassReward(save, tier, now = Date.now(), rewards = defaultGatePassRewards) {
  const month = new Date(now).toISOString().slice(0,7), pass = save.gatePass?.month === month ? save.gatePass : { month, xp:0, claimed:[] };
  if (!Number.isInteger(tier) || tier < 1 || tier > 30 || pass.xp < tier*GATE_PASS_XP_PER_TIER || pass.claimed.includes(tier)) throw new Error('Tier is not ready or was already claimed.');
  const reward = rewards[tier] ?? {tickets:0};
  const cosmetics = [...(save.cosmeticProgress?.unlockedCosmetics??[])];
  if (reward.cosmetic==='arena-skin') cosmetics.push('monthly-arena-skin');
  const next={...save,tickets:(save.tickets??0)+(reward.tickets??0),goldKeys:(save.goldKeys??0)+(reward.goldKeys??0),shards:(save.shards??0)+(reward.shards??0),gateSeals:(save.gateSeals??0)+(reward.gateSeals??0),gatePass:{...pass,claimed:[...pass.claimed,tier]},cosmeticProgress:{...(save.cosmeticProgress??{}),unlockedCosmetics:[...new Set(cosmetics)]},economyLog:[{at:now,type:'gate-pass-claim',tier,reward},...(save.economyLog??[])].slice(0,300)};
  return {save:next,reward};
}
export function exchangeShardsLocally(save, kind, amount = 1, now = Date.now()) {
  const month=new Date(now).toISOString().slice(0,7),exchange=save.exchange?.month===month?save.exchange:{month,goldKeys:0,tickets:0};
  const cost=kind==='goldKeys'?120:kind==='tickets'?70:0,cap=kind==='goldKeys'?15:kind==='tickets'?30:0;
  if(!cost)throw new Error('Unknown exchange item.');const n=Math.max(1,Math.min(cap,Number(amount)||1));
  if(exchange[kind]+n>cap)throw new Error('Monthly exchange limit reached.');if((save.shards??0)<cost*n)throw new Error('Not enough Shards.');
  return {...save,shards:save.shards-cost*n,[kind]:(save[kind]??0)+n,exchange:{...exchange,[kind]:exchange[kind]+n},economyLog:[{at:now,type:'shard-exchange',kind,amount:n,cost:cost*n},...(save.economyLog??[])].slice(0,300)};
}
export function unlockWithGateSealsLocally(save, card) {
  if(!card||!['SR','SSR'].includes(card.rarity))throw new Error('Gate Seals can unlock SR or SSR characters only.');
  if(owns(save,card))throw new Error('Already owned.');const cost=card.rarity==='SR'?1:2;if((save.gateSeals??0)<cost)throw new Error('Not enough Gate Seals.');
  return {...save,gateSeals:save.gateSeals-cost,owned:[...(save.owned??[]),card.characterId],characterCopies:{...(save.characterCopies??{}),[card.characterId]:1},economyLog:[{at:Date.now(),type:'gate-seal-unlock',characterId:card.characterId,cost},...(save.economyLog??[])].slice(0,300)};
}
