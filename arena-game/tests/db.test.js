import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from '../server/db.js';
import { createRooms } from '../server/rooms.js';
import { characters, arenas } from '../src/data/sample.js';
import { chosenDeck } from '../src/engine/deck.js';
import { PROPOSED as P } from '../src/engine/config.js';

// Deterministic cycling RNG so repeated all-stars pulls unlock distinct characters across rarities.
function makePullRng() {
  let i = 0;
  return () => ((i++ * 0.137) % 1);
}

function pullFullDeck(db, token) {
  const rng = makePullRng();
  let save;
  for (let k = 0; k < 5; k++) {
    save = db.pullGacha(token, 10, rng, Date.UTC(2026, 0, 1), 'all-stars').save;
    if (save.owned.length >= P.deckSize) break;
  }
  while (save.owned.length < P.deckSize) {
    const next = characters.find(c => c.rarity === 'SR' && !save.owned.includes(c.characterId));
    save = db.buyShard(token, next.characterId).save;
  }
  return save;
}

test('Google accounts: create, return, logout, and no repeated welcome gift for existing accounts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'db-mig-'));
  const file = join(dir, 'game.sqlite');
  const db = createStore(file);
  const identity = { sub: 'google-sub-player-one', email: 'player@example.com', name: 'Player One' };
  try {
    const first = db.googleLogin(identity);
    assert.equal(first.user.email, identity.email);
    assert.equal(first.user.displayName, identity.name);
    assert.equal(first.save.tickets, 100);
    assert.equal(first.save.goldKeys, 40);
    assert.equal(first.save.arenaCoins, 0);
    assert.equal(first.save.gateSeals, 0);
    assert.deepEqual(first.save.owned, []);
    assert.deepEqual(chosenDeck(first.save, characters), []);
    const returning = db.googleLogin({ ...identity, name: 'Player One Updated' });
    assert.equal(returning.user.id, first.user.id);
    assert.equal(returning.user.displayName, 'Player One Updated');
    assert.throws(() => db.googleLogin({ sub: '', email: 'bad@example.com' }), /identity/);
    db.logout(returning.token);
    assert.throws(() => db.me(returning.token), /expired/);
  } finally {
    db.close();
  }

  // Simulate a pre-Build save row stuck at 0 tickets with 0 cards/progress.
  const raw = new DatabaseSync(file);
  raw.prepare('UPDATE saves SET tickets = 0 WHERE user_id = 1').run();
  raw.close();

  const migrated = createStore(file);
  try {
    const returning = migrated.googleLogin(identity);
    assert.equal(returning.save.tickets, 0, 'an existing account must not receive the welcome gift again');
  } finally {
    migrated.close();
  }
});

test('server-side PvE, gacha pull, shard shop, and deck ownership checks work together', () => {
  const db = createStore(':memory:');
  try {
    const { token, save: startSave } = db.googleLogin({ sub: 'google-hunter', email: 'hunter@example.com', name: 'Hunter' });
    assert.deepEqual(startSave.owned, []);
    assert.throws(() => db.clearPvE(token, 1), /locked/);
    const c0 = db.clearPvE(token, 0, { kos: 4 }, Date.UTC(2026, 0, 1));
    assert.equal(c0.firstClear, true);
    assert.equal(c0.save.cleared, 1);
    assert.equal(c0.save.tickets, 105);
    assert.equal(c0.save.shards, 40);
    // Replay pays replay tickets + shards too
    const r0 = db.clearPvE(token, 0, { kos: 3 }, Date.UTC(2026, 0, 1));
    assert.equal(r0.firstClear, false);
    assert.equal(r0.save.tickets, 108);
    assert.equal(r0.save.shards, 75);
    // Daily mission pve_1 is now ready and claimable once
    const claimed = db.claimMission(token, 'pve_1', Date.UTC(2026, 0, 1));
    assert.equal(claimed.save.tickets, 111);
    assert.equal(claimed.save.shards, 115);
    assert.throws(() => db.claimMission(token, 'pve_1', Date.UTC(2026, 0, 1)), /already claimed/);
    // Server pull uses active banner or all-stars permanent banner and forces SSR when rng=0
    const pulled = db.pullGacha(token, 1, () => 0, Date.UTC(2026, 0, 1), 'all-stars');
    assert.equal(pulled.save.tickets, 110);
    assert.equal(pulled.bannerId, 'all-stars');
    assert.equal(pulled.results.length, 1);
    assert.equal(pulled.results[0].card.rarity, 'SSR');
    const wonSsr = pulled.results[0].card.characterId;
    // Unowned cards (even R/SR) cannot be saved in deck until pulled/unlocked
    const unownedIds = characters.filter(c => !pulled.save.owned.includes(c.characterId)).slice(0, P.deckSize - 1).map(c => c.characterId);
    assert.throws(() => db.saveDeck(token, [wonSsr, ...unownedIds]), /do not own/);

    const full = pullFullDeck(db, token);
    const ownedDeck = full.owned.slice(0, P.deckSize);
    const saved = db.saveDeck(token, ownedDeck);
    assert.equal(saved.save.deck.length, P.deckSize);
  } finally {
    db.close();
  }
});

test('rooms verify card ownership when verifyOwnership is enabled', () => {
  const db = createStore(':memory:');
  try {
    const u1 = db.googleLogin({ sub: 'google-user-a', email: 'a@example.com', name: 'User A' });
    const u2 = db.googleLogin({ sub: 'google-user-b', email: 'b@example.com', name: 'User B' });
    const s1 = pullFullDeck(db, u1.token);
    const s2 = pullFullDeck(db, u2.token);
    const deck1 = s1.owned.slice(0, P.deckSize);
    const deck2 = s2.owned.slice(0, P.deckSize);
    const unownedForU1 = characters.find(c => !s1.owned.includes(c.characterId)).characterId;

    const rooms = createRooms({ verifyOwnership: true, resolveSave: t => db.saveFor(t) });
    const a = rooms.create(), b = rooms.join(a.code);
    // Guest cannot bring unowned cards without an account
    assert.throws(() => rooms.setup(a.token, { deck: deck1, arena: arenas[0].id }), /do not own/);
    // Signed-in UserA cannot bring an unowned card
    assert.throws(() => rooms.setup(a.token, { deck: [unownedForU1, ...deck1.slice(0, P.deckSize - 1)], arena: arenas[0].id, authToken: u1.token }), /do not own/);
    // Signed-in UserA and UserB CAN bring cards they pulled from Gacha
    rooms.setup(a.token, { deck: deck1, arena: arenas[0].id, authToken: u1.token });
    const started = rooms.setup(b.token, { deck: deck2, arena: arenas[1].id, authToken: u2.token });
    assert.equal(started.phase, 'battle');
  } finally {
    db.close();
  }
});

test('player profile: editable public name persists while Google identity remains private', () => {
  const db = createStore(':memory:');
  try {
    const first = db.googleLogin({ sub: 'profile-player', email: 'profile@example.com', name: 'Google Name' });
    assert.equal(first.user.playerName, 'Google Name');
    assert.match(first.user.playerId, /^ARK-\d{6}$/);
    const changed = db.updateProfile(first.token, { playerName: 'Shadow Hunter' });
    assert.equal(changed.user.playerName, 'Shadow Hunter');
    assert.equal(changed.user.email, 'profile@example.com');
    assert.equal(db.me(first.token).user.playerName, 'Shadow Hunter');
    assert.throws(() => db.updateProfile(first.token, { playerName: 'x' }), /2–20/);
    assert.throws(() => db.updateProfile(first.token, { playerName: 'Name<script>' }), /2–20/);
    assert.throws(() => db.updateProfile('invalid-token', { playerName: 'Valid Name' }), /expired/);
  } finally { db.close(); }
});


test('friends: player lookup, requests, acceptance, duplicate protection and removal', () => {
  const db = createStore(':memory:');
  try {
    const a = db.googleLogin({ sub: 'friend-a', email: 'a@friends.test', name: 'Alpha' });
    const b = db.googleLogin({ sub: 'friend-b', email: 'b@friends.test', name: 'Beta' });
    const c = db.googleLogin({ sub: 'friend-c', email: 'c@friends.test', name: 'Gamma' });
    assert.equal(db.searchPlayer(a.token, b.user.playerId).relationship, 'none');
    assert.throws(() => db.searchPlayer(a.token, a.user.playerId), /own Player ID/);
    db.sendFriendRequest(a.token, b.user.playerId, 100);
    assert.equal(db.searchPlayer(a.token, b.user.playerId).relationship, 'pending_outgoing');
    assert.equal(db.friends(b.token).incoming.length, 1);
    assert.throws(() => db.sendFriendRequest(a.token, b.user.playerId), /already sent/);
    db.respondFriendRequest(b.token, db.friends(b.token).incoming[0].requestId, true, 200);
    assert.equal(db.searchPlayer(a.token, b.user.playerId).relationship, 'friend');
    assert.equal(db.friends(a.token).friends[0].playerName, 'Beta');
    assert.throws(() => db.sendFriendRequest(a.token, b.user.playerId), /already your friend/);
    db.sendFriendRequest(c.token, a.user.playerId, 300);
    assert.equal(db.sendFriendRequest(a.token, c.user.playerId, 400).accepted, true);
    assert.equal(db.friends(a.token).friends.length, 2);
    db.removeFriend(a.token, b.user.playerId);
    assert.equal(db.searchPlayer(a.token, b.user.playerId).relationship, 'none');
    assert.throws(() => db.searchPlayer(a.token, 'bad-id'), /valid Player ID/);
  } finally { db.close(); }
});

test('friend game invitations: only friends, expire after five minutes, and can be dismissed', () => {
  const db = createStore(':memory:');
  try {
    const a = db.googleLogin({ sub: 'invite-a', email: 'a@example.com', name: 'Alpha' });
    const b = db.googleLogin({ sub: 'invite-b', email: 'b@example.com', name: 'Beta' });
    const betaId = b.user.playerId;
    assert.throws(() => db.sendGameInvite(a.token, betaId, 'ABCDE'), /friends only/);
    db.sendFriendRequest(a.token, betaId);
    const incoming = db.friends(b.token).incoming[0];
    db.respondFriendRequest(b.token, incoming.requestId, true);
    const sent = db.sendGameInvite(a.token, betaId, 'ABCDE', 'draft', 10_000);
    assert.equal(sent.expiresAt, 310_000);
    const inbox = db.gameInvites(b.token, 10_001).invites;
    assert.equal(inbox.length, 1);
    assert.equal(inbox[0].roomCode, 'ABCDE');
    assert.equal(inbox[0].mode, 'draft');
    assert.equal(inbox[0].player.playerName, 'Alpha');
    assert.throws(() => db.sendGameInvite(a.token, betaId, 'FGHJK', 'standard', 10_002), /active invitation/);
    assert.equal(db.gameInvites(b.token, 310_001).invites.length, 0);
    const next = db.sendGameInvite(a.token, betaId, 'FGHJK', 'standard', 400_000);
    db.dismissGameInvite(b.token, next.inviteId);
    assert.equal(db.gameInvites(b.token, 400_001).invites.length, 0);
  } finally { db.close(); }
});


test('admin access is restricted to the configured Google email and Standard pool saves persist', () => {
  const db = createStore(':memory:');
  try {
    const admin = db.googleLogin({ sub: 'arkazin-admin', email: 'yokotsko@gmail.com', name: 'Admin' });
    const player = db.googleLogin({ sub: 'arkazin-player', email: 'player@example.com', name: 'Player' });
    assert.equal(db.isAdmin(admin.token), true);
    assert.equal(db.isAdmin(player.token), false);
    assert.throws(() => db.adminConfig(player.token), /Admin access required/);
    const ids = [...characters.filter(c => c.rarity === 'SSR').slice(0, 2), characters.find(c => c.rarity === 'SR'), characters.find(c => c.rarity === 'R')].map(c => c.characterId);
    const saved = db.saveStandardPool(admin.token, ids);
    assert.deepEqual(saved.config.standardIds, ids);
    const wishlistIds=[ids[0],ids[2]];const wishlist=db.setWishlist(player.token,wishlistIds);assert.deepEqual(wishlist.save.wishlist,wishlistIds);
    assert.throws(()=>db.setWishlist(player.token,['not-a-character']),/eligible Standard/);
    assert.deepEqual(db.adminConfig(admin.token).config.standardIds, ids);
    assert.throws(() => db.saveStandardPool(player.token, ids), /Admin access required/);
    assert.throws(() => db.saveStandardPool(admin.token, ['not-a-character']), /Unknown character/);
  } finally { db.close(); }
});

test('admin validates and publishes Featured and Elemental banners; online pulls use separate currencies', () => {
  const db = createStore(':memory:');
  try {
    const { token } = db.googleLogin({ sub: 'google-admin-gacha', email: 'yokotsko@gmail.com', name: 'Admin' });
    const volt = characters.filter(c => c.element === 'Volt');
    const standardIds = volt.map(c => c.characterId);
    db.saveStandardPool(token, standardIds);
    const featuredPool = [
      ...characters.filter(c => c.rarity === 'SSR').slice(0,2),
      ...characters.filter(c => c.rarity === 'SR').slice(0,6),
      ...characters.filter(c => c.rarity === 'R').slice(0,4),
    ];
    const elementalPool = [
      ...volt.filter(c => c.rarity === 'SSR').slice(0,3),
      ...volt.filter(c => c.rarity === 'SR').slice(0,5),
      ...volt.filter(c => c.rarity === 'R').slice(0,4),
    ];
    const start = Date.now()+1000, end = start + 5*86400000;
    const featuredMeta=Object.fromEntries(featuredPool.filter(c=>c.rarity==='SSR').map(c=>[c.characterId,{limitedEligible:true,limitedExclusive:true,releaseStatus:'released',releaseAt:null}]));
    const limitedVoltR=elementalPool.find(c=>c.rarity==='R'), upcomingSR=featuredPool.find(c=>c.rarity==='SR');
    const upcomingMeta={...featuredMeta,[limitedVoltR.characterId]:{limitedEligible:true,limitedExclusive:true,releaseStatus:'released',releaseAt:null},[upcomingSR.characterId]:{limitedEligible:true,limitedExclusive:false,releaseStatus:'upcoming',releaseAt:start+86400000}};
    db.saveGachaConfig(token, { characterMeta:upcomingMeta });
    assert.throws(() => db.saveGachaConfig(token, { featuredBanners:[{id:'not-released',title:'Future Banner',startsAt:start,endsAt:end,published:true,characterIds:featuredPool.map(c=>c.characterId)}] }), /not Limited-eligible or released/);
    db.saveGachaConfig(token, { characterMeta:{...upcomingMeta,[upcomingSR.characterId]:{limitedEligible:true,limitedExclusive:false,releaseStatus:'released',releaseAt:null}} });
    assert.ok(db.adminConfig(token).config.standardIds.includes(limitedVoltR.characterId)); // Explicitly added to Standard by the admin.
    assert.throws(() => db.saveGachaConfig(token, { featuredBanners:[{id:'bad-featured',title:'Bad Featured',startsAt:start,endsAt:end,published:true,characterIds:[...characters.filter(c=>c.rarity==='SSR').slice(2,4).map(c=>c.characterId),...featuredPool.filter(c=>c.rarity!=='SSR').map(c=>c.characterId)]}] }), /Both Featured SSR/);
    db.saveGachaConfig(token, { featuredBanners:[{id:'f1',title:'Featured One',startsAt:start,endsAt:end,published:true,characterIds:featuredPool.map(c=>c.characterId)}] });
    assert.throws(() => db.saveGachaConfig(token, { elementalBanners:[{id:'bad-elemental',title:'Bad Volt',element:'Volt',startsAt:start,endsAt:start+86400000,published:true,characterIds:elementalPool.map(c=>c.characterId)}] }), /Limited-exclusive/);
    db.saveGachaConfig(token, { characterMeta:{...featuredMeta,[limitedVoltR.characterId]:{limitedEligible:true,limitedExclusive:false,releaseStatus:'released',releaseAt:null}} });
    db.saveGachaConfig(token, { elementalBanners:[{id:'e1',title:'Volt Gate',element:'Volt',startsAt:start,endsAt:start+86400000,published:true,characterIds:elementalPool.map(c=>c.characterId)}] });
    assert.throws(()=>db.saveStandardPool(token,[]),/Update or unpublish upcoming Elemental banners/);
    assert.throws(() => db.saveGachaConfig(token, { elementalBanners:[{id:'bad',title:'Bad',element:'Aqua',startsAt:start,endsAt:start+86400000,published:true,characterIds:elementalPool.map(c=>c.characterId)}] }), /Standard characters matching/);
    const f = db.pullGacha(token,1,()=>0,start,'featured','f1',featuredPool[0].characterId);
    assert.equal(f.save.goldKeys,39);assert.equal(f.save.tickets,100);assert.equal(f.gate,'featured');
    const e = db.pullGacha(token,1,()=>0,start,'elemental','e1');
    assert.equal(e.save.goldKeys,38);assert.equal(e.save.tickets,100);assert.equal(e.gate,'elemental');
  } finally { db.close(); }
});

test('PvP win/loss economy rewards and daily first-five win bonus are applied server-side', () => {
  const db = createStore(':memory:');
  try {
    const { token, save } = db.googleLogin({ sub: 'google-pvp-rewards', email: 'pvp@example.com', name: 'PvP Player' });
    let current = save;
    for (let i=0;i<5;i++) current = db.recordPvPMatch(token,true).save;
    current = db.recordPvPMatch(token,false).save;
    current = db.recordPvPMatch(token,true).save;
    current = db.recordPvPMatch(token,true).save;
    assert.equal(current.tickets,111); // +2 for each first five wins, then +1 per two extra wins
    assert.equal(current.shards,130); // +20 for first five, then +15 per extra win
    assert.equal(current.arenaCoins,225); // 7 wins × 30 + 1 loss × 15
    assert.ok(current.economyLog.some(x=>x.type==='pvp-reward'));
  } finally { db.close(); }
});

test('duplicate mastery progresses through PvP wins and unlocks cosmetic achievement only', () => {
  const db = createStore(':memory:');
  try {
    const admin = db.googleLogin({ sub: 'google-mastery-admin', email: 'yokotsko@gmail.com', name: 'Admin' });
    const player = db.googleLogin({ sub: 'google-mastery-player', email: 'mastery@example.com', name: 'Mastery Player' });
    const card = characters.find(c=>c.rarity==='R');
    db.saveStandardPool(admin.token,[card.characterId,characters.find(c=>c.rarity==='SSR').characterId,characters.find(c=>c.rarity==='SR').characterId]);
    db.pullGacha(player.token,1,()=>0.99,Date.now(),'standard');
    const duplicate = db.pullGacha(player.token,1,()=>0.99,Date.now(),'standard');
    assert.equal(duplicate.save.mastery[card.characterId].status,'available');
    let current=duplicate.save;
    for(let i=0;i<5;i++) current=db.recordPvPMatch(player.token,true,[card.characterId]).save;
    assert.equal(current.mastery[card.characterId].status,'complete');
    assert.equal(current.mastery[card.characterId].progress,5);
    assert.ok(current.cosmeticProgress.unlockedCosmetics.includes(`${card.characterId}:mastery-achievement-title`));
    assert.equal(current.shards,100); // five daily win rewards only; mastery itself grants no Shards.
  } finally { db.close(); }
});

test('Monthly Gate Pass rewards claim once and preserve permanent cosmetics across monthly reset', () => {
  const db = createStore(':memory:');
  try {
    const { token } = db.googleLogin({ sub: 'google-pass', email: 'pass@example.com', name: 'Pass Player' });
    for(let i=0;i<150;i++) db.recordPvPMatch(token,true,[],Date.UTC(2026,5,10));
    let result=db.claimGatePass(token,20,Date.UTC(2026,5,10));
    assert.ok(result.save.cosmeticProgress.unlockedCosmetics.includes('monthly-arena-skin'));
    result=db.claimGatePass(token,30,Date.UTC(2026,5,10));
    assert.equal(result.save.gateSeals,1);
    assert.throws(()=>db.claimGatePass(token,30,Date.UTC(2026,5,10)),/already claimed/);
    const nextMonth=db.me(token).save;
    assert.ok(nextMonth.cosmeticProgress.unlockedCosmetics.includes('monthly-arena-skin'));
    assert.throws(()=>db.claimGatePass(token,20,Date.UTC(2026,6,1)),/not ready/);
  } finally { db.close(); }
});

test('monthly Shard Exchange enforces 15 Gold Keys and 30 Standard Tickets caps', () => {
  const db = createStore(':memory:');
  try {
    const { token } = db.googleLogin({ sub: 'google-exchange', email: 'exchange@example.com', name: 'Exchange Player' });
    for(let i=0;i<300;i++) db.recordPvPMatch(token,true,[],Date.UTC(2026,5,10));
    let r=db.exchangeShards(token,'goldKeys',15,Date.UTC(2026,5,10));
    r=db.exchangeShards(token,'tickets',30,Date.UTC(2026,5,10));
    assert.equal(r.save.exchange.goldKeys,15);assert.equal(r.save.exchange.tickets,30);
    assert.equal(r.save.goldKeys,55);assert.equal(r.save.tickets,287);
    assert.equal(r.save.shards,625);
    assert.throws(()=>db.exchangeShards(token,'goldKeys',1,Date.UTC(2026,5,10)),/limit/);
    const reset=db.exchangeShards(token,'goldKeys',1,Date.UTC(2026,6,1));
    assert.equal(reset.save.exchange.goldKeys,1);
  } finally { db.close(); }
});

test('weekly Flash Deals apply exactly 25% off and ordinary Shard Shop prices remain unchanged', () => {
  const db = createStore(':memory:');
  try {
    const admin=db.googleLogin({sub:'google-deal-admin',email:'yokotsko@gmail.com',name:'Admin'});
    const player=db.googleLogin({sub:'google-deal-player',email:'deal@example.com',name:'Deal Player'});
    const ssrs=characters.filter(c=>c.rarity==='SSR').slice(0,2),now=Date.UTC(2026,5,10);
    for(let i=0;i<200;i++)db.recordPvPMatch(player.token,true,[],now);
    db.saveGachaConfig(admin.token,{weeklyDeals:[{id:'week-one',startsAt:now,endsAt:now+6*86400000,published:true,characterIds:[ssrs[0].characterId]}]});
    const deal=db.buyShard(player.token,ssrs[0].characterId,now);
    assert.equal(deal.discounted,true);assert.equal(deal.price,2250);assert.equal(deal.save.shards,775);
    assert.throws(()=>db.buyShard(player.token,ssrs[1].characterId,now),/Not enough shards/);
    assert.throws(()=>db.saveGachaConfig(admin.token,{rates:{ssr:10,sr:12,r:87,softPityStart:90,softPityStep:0.7,hardPity:120}}),/Invalid Gacha rates/);
  } finally { db.close(); }
});

test('shared pity survives logout/login and banner switching; Standard pity stays independent',()=>{
  const db=createStore(':memory:');
  try{
    const admin=db.googleLogin({sub:'google-pity-admin',email:'yokotsko@gmail.com',name:'Admin'});
    const user=db.googleLogin({sub:'google-pity-user',email:'pity@example.com',name:'Pity User'});
    const featured=[...characters.filter(c=>c.rarity==='SSR').slice(0,2),...characters.filter(c=>c.rarity==='SR').slice(0,6),...characters.filter(c=>c.rarity==='R').slice(0,4)];
    const volt=characters.filter(c=>c.element==='Volt');
    const elemental=[...volt.filter(c=>c.rarity==='SSR').slice(0,3),...volt.filter(c=>c.rarity==='SR').slice(0,5),...volt.filter(c=>c.rarity==='R').slice(0,4)];
    const start=Date.now()+1000;
    db.saveStandardPool(admin.token,characters.map(c=>c.characterId));
    db.saveGachaConfig(admin.token,{characterMeta:Object.fromEntries(featured.filter(c=>c.rarity==='SSR').map(c=>[c.characterId,{limitedEligible:true,limitedExclusive:true,releaseStatus:'released',releaseAt:null}]))});
    db.saveGachaConfig(admin.token,{featuredBanners:[{id:'f-pity',title:'Pity Featured',startsAt:start,endsAt:start+5*86400000,published:true,characterIds:featured.map(c=>c.characterId)}]});
    db.saveGachaConfig(admin.token,{elementalBanners:[{id:'e-pity',title:'Pity Volt',element:'Volt',startsAt:start,endsAt:start+86400000,published:true,characterIds:elemental.map(c=>c.characterId)}]});
    let pulled=db.pullGacha(user.token,1,()=>0.99,start,'featured','f-pity',featured[0].characterId);
    assert.equal(pulled.save.sharedPity,1);
    db.logout(user.token);
    const relog=db.googleLogin({sub:'google-pity-user',email:'pity@example.com',name:'Pity User'});
    pulled=db.pullGacha(relog.token,1,()=>0.99,start,'elemental','e-pity');
    assert.equal(pulled.save.sharedPity,2);
    pulled=db.pullGacha(relog.token,1,()=>0.99,start,'standard');
    assert.equal(pulled.save.standardPity,1);
    assert.equal(pulled.save.sharedPity,2);
  }finally{db.close();}
});
