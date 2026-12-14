import { PROPOSED } from '../engine/config.js';
import { characters } from '../data/sample.js';
import { bannerList, allBanner } from '../data/banners.js';
import { shardCost, shardValue, discountedPrice, owns, ssrRateForPull, MASTERY_WINS_TARGET, defaultGatePassRewards, GATE_PASS_XP_PER_TIER, GATE_PASS_MAX_XP } from '../engine/gacha.js';
import { bannerAt, bannerHistory, poolOf, effectiveRates } from '../engine/banners.js';
import { setHiddenIds } from './visibility.js';
import { store, isSignedIn, syncPullGacha, syncBuyShard, fetchGachaConfig, syncWishlist, syncShardExchange, syncClaimGatePass, syncGateSealUnlock, syncClaimGoal } from './save.js';
import { dtCard } from './detail.js';
import { goalStatus } from '../engine/goals.js';
import { now, isSynced, syncClock } from './clock.js';
import { sfxPlay } from './sfx.js';

const gcCurrPaths = {
  tickets: 'M4 7a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 6v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-6V7zm5 2v6h6V9H9z',
  goldKeys: 'M7 14a5 5 0 114.6-6.9H21v3h-2v2h-2.5v-2H11.6A5 5 0 017 14zm0-7a2 2 0 100 4 2 2 0 000-4z',
  shards: 'M12 2l7 6-7 14L5 8l7-6zm0 3.2L8.2 8.4 12 16.5l3.8-8.1L12 5.2z',
  arenaCoins: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 3.5a5.5 5.5 0 110 11 5.5 5.5 0 010-11z',
  gateSeals: 'M12 2l8 4v6c0 5-3.4 9.5-8 10-4.6-.5-8-5-8-10V6l8-4zm0 4.5L7.5 8.8v3.1c0 3 2 5.9 4.5 6.6 2.5-.7 4.5-3.6 4.5-6.6V8.8L12 6.5z',
};

function gcCurrencyStrip(parent, items) {
  const wrap = document.createElement('div');
  wrap.className = 'gc-curr-bar';
  for (const [kind, label, val] of items) {
    const pill = document.createElement('div');
    pill.className = `curr-pill curr-${kind}`;
    const ico = document.createElement('span');
    ico.className = 'curr-ico';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', gcCurrPaths[kind] ?? gcCurrPaths.shards);
    svg.append(path);
    ico.append(svg);
    const txt = document.createElement('div');
    txt.className = 'curr-txt';
    txt.append(
      Object.assign(document.createElement('b'), { textContent: String(val) }),
      Object.assign(document.createElement('small'), { textContent: label }),
    );
    pill.append(ico, txt);
    wrap.append(pill);
  }
  parent.append(wrap);
}

// Banner roster: only SSR cards stay visible; a dropdown arrow opens the full list of the banner's characters.
function gcRoster(parent, pool) {
  const wrap = Object.assign(document.createElement('div'), { className: 'gc-roster' });
  const ssr = pool.filter(c => c.rarity === 'SSR');
  const top = Object.assign(document.createElement('div'), { className: 'grid' });
  ssr.forEach(c => top.append(dtCard(c)));
  if (ssr.length) wrap.append(top);
  else wrap.append(Object.assign(document.createElement('p'), { textContent: 'No SSR fighter in this banner.', className: 'note' }));
  const det = Object.assign(document.createElement('details'), { className: 'gc-more' });
  det.append(Object.assign(document.createElement('summary'), { textContent: `All banner fighters (${pool.length})` }));
  for (const r of ['SSR', 'SR', 'R']) {
    const part = pool.filter(c => c.rarity === r);
    if (!part.length) continue;
    det.append(Object.assign(document.createElement('h4'), { textContent: `${r} · ${part.length}`, className: 'gc-more-h' }));
    const g = Object.assign(document.createElement('div'), { className: 'grid' });
    part.forEach(c => g.append(dtCard(c)));
    det.append(g);
  }
  wrap.append(det);
  parent.append(wrap);
}
const hoursLeft = ms => Math.max(1, Math.ceil(ms / 3600000));
const gcReadLog = () => { try { return JSON.parse(localStorage.getItem('pullHistory')) ?? []; } catch { return []; } };
const gcPushLog = (bannerTitle, results, t) => {
  const entry = { at: t, banner: bannerTitle, items: results.map(r => ({ name: r.card.name, rarity: r.card.rarity, dup: !!r.duplicate })) };
  const next = [entry, ...gcReadLog()].slice(0, 20);
  try { localStorage.setItem('pullHistory', JSON.stringify(next)); } catch { /* private mode */ }
};
const gcFmtDay = ms => new Date(ms).toISOString().slice(0, 10);
let gcShopFilter = 'all';
let gcHistIdx = null;

function gcShowSummon(results, onDone) {
  const rank = { R: 0, SR: 1, SSR: 2 };
  const best = results.reduce((b, r) => (rank[r.card.rarity] > rank[b] ? r.card.rarity : b), 'R');
  const mk = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });

  const bg = mk('div', '', `gc-modal tier-${best}`);
  const stage = mk('div', '', 'gc-stage');
  const rays = mk('i', '', 'gc-rays');
  const beam = mk('i', '', 'gc-beam');
  const flash = mk('i', '', 'gc-flash');

  // Rising golden/sage light embers
  const sparks = mk('div', '', 'gc-sparks');
  for (let i = 0; i < 18; i++) {
    const sp = mk('i', '', 'gc-spark');
    sp.style.setProperty('--x', `${(i * 19 + 7) % 94}%`);
    sp.style.setProperty('--d', `${(i % 6) * 0.25}s`);
    sp.style.setProperty('--t', `${2.2 + (i % 4) * 0.45}s`);
    sparks.append(sp);
  }

  const head = mk('h2', best === 'SSR' ? '✦ GOLDEN GATE UNSEALING ✦' : best === 'SR' ? '◆ SILVER GATE RESONANCE ◆' : 'OPENING SUMMON GATE', 'gc-title');

  // Architectural Three-Gate Portal Seal (no plain bubble!)
  const portal = mk('button', '', `gc-portal tier-${best}`);
  const ringOuter = mk('i', '', 'gc-ring outer');
  const ringInner = mk('i', '', 'gc-ring inner');
  const sealCore = mk('span', '', 'gc-seal-core');
  sealCore.append(
    mk('b', best === 'SSR' ? 'SSR AWAKENING' : best === 'SR' ? 'SR RESONANCE' : 'UNSEAL GATE'),
    mk('small', 'TAP TO SUMMON')
  );
  portal.append(ringOuter, ringInner, sealCore);

  const grid = mk('div', '', 'gc-cards');
  const ctrl = mk('div', '', 'pulls gc-ctrl');
  const skip = mk('button', 'Skip Reveal', '');
  const doneBtn = mk('button', 'Collect & Continue', 'main');
  doneBtn.style.display = 'none';
  ctrl.append(skip, doneBtn);
  stage.append(rays, beam, sparks, head, portal, grid, ctrl);
  bg.append(stage, flash);
  document.body.append(bg);

  let timers = [], finished = false, dealt = false;
  const cleanup = () => {
    timers.forEach(clearTimeout);
    removeEventListener('keydown', esc);
    bg.remove();
    onDone();
  };
  const esc = e => { if (e.key === 'Escape') cleanup(); };
  addEventListener('keydown', esc);

  const buildRevealCard = (r, instant = false) => {
    const slot = mk('div', '', `gc-card-wrap tier-${r.card.rarity}`);
    const flipBox = mk('div', '', `gc-card-3d${instant ? ' instant' : ''}`);
    const back = mk('div', '', `gc-card-back tier-${r.card.rarity}`);
    back.append(mk('span', 'ARKAZIN'), mk('b', r.card.rarity));
    const front = dtCard(r.card);
    front.classList.add('gc-card-front');
    flipBox.append(back, front);
    const tagTxt = r.duplicate
      ? (r.shards ? `Max copies · +${r.shards} Shards` : r.copies ? `Copy ${r.copies} · Cosmetic` : 'Duplicate')
      : `NEW ${r.card.rarity}!`;
    slot.append(flipBox, mk('span', tagTxt, r.duplicate ? 'tag' : 'tag new-tag'));
    return slot;
  };

  const revealAll = () => {
    if (finished) return;
    finished = true;
    dealt = true;
    timers.forEach(clearTimeout);
    portal.style.display = 'none';
    beam.classList.add('off');
    head.textContent = best === 'SSR' ? '✦ GOLDEN SUMMON ✦' : best === 'SR' ? '◆ SILVER SUMMON ◆' : 'SUMMON RESULTS';
    grid.replaceChildren(...results.map(r => buildRevealCard(r, true)));
    skip.style.display = 'none';
    doneBtn.style.display = '';
    doneBtn.focus();
  };

  const startDeal = () => {
    if (dealt || finished) return;
    dealt = true;
    portal.classList.add('shatter');
    flash.classList.add('fire');
    sfxPlay(best === 'SSR' ? 'ssr' : 'sr');

    timers.push(setTimeout(() => {
      if (finished) return;
      portal.style.display = 'none';
      beam.classList.add('burst');
      head.textContent = best === 'SSR' ? '✦ GOLDEN SUMMON ✦' : best === 'SR' ? '◆ SILVER SUMMON ◆' : 'SUMMON RESULTS';

      results.forEach((r, idx) => {
        const delay = idx * (r.card.rarity === 'SSR' ? 280 : 200);
        timers.push(setTimeout(() => {
          if (finished) return;
          const cardEl = buildRevealCard(r, false);
          grid.append(cardEl);
          sfxPlay(r.card.rarity === 'SSR' ? 'ssr' : r.card.rarity === 'SR' ? 'sr' : 'pull');
          if (idx === results.length - 1) {
            timers.push(setTimeout(() => {
              finished = true;
              skip.style.display = 'none';
              doneBtn.style.display = '';
              doneBtn.focus();
            }, 420));
          }
        }, delay));
      });
    }, 420));
  };

  sfxPlay(best === 'SSR' ? 'ssr' : 'charge');
  portal.onclick = startDeal;
  skip.onclick = revealAll;
  doneBtn.onclick = cleanup;
  timers.push(setTimeout(startDeal, best === 'SSR' ? 1150 : 850));
}

function legacyGachaScreen(root, last = [], error = '', mode = 'all') {
  if (!isSynced() && !last.length) syncClock().then(ok => { if (ok && root.isConnected) gachaScreen(root, last, error, mode); });
  const t = now(), banner = mode === 'all' ? allBanner : bannerAt(bannerList, t), pool = poolOf(banner, characters), rates = effectiveRates(pool);
  const add = (tag, text = '', cls = '', parent = root) => parent.appendChild(Object.assign(document.createElement(tag), { textContent: text, className: cls }));
  root.replaceChildren();
  const tabs = add('div', '', 'pulls');
  tabs.style.marginBottom = '12px';
  const mkTab = (label, m) => Object.assign(add('button', label, mode === m ? 'on' : '', tabs), { onclick: () => { gcHistIdx = null; gachaScreen(root, [], '', m); } });
  mkTab(`All Characters (${characters.length})`, 'all');
  mkTab('Daily 24h Banner', 'daily');
  mkTab('Banner History & Schedule', 'history');
  if (mode === 'history') {
    const entries = bannerHistory(bannerList, t, 4, bannerList.length - 1);
    if (gcHistIdx === null) gcHistIdx = entries.findIndex(e => e.status === 'active');
    const picked = entries[gcHistIdx] ?? entries[0];
    const hBox = add('div', '', 'banner');
    const tagText = picked.status === 'past'
      ? `Expired (${gcFmtDay(picked.startsAt)} UTC)`
      : picked.status === 'active'
        ? `Active Now — ends in ${hoursLeft(picked.endsAt - t)}h`
        : `Starts in ${hoursLeft(picked.startsAt - t)}h (${gcFmtDay(picked.startsAt)} UTC)`;
    add('h2', picked.title, '', hBox);
    add('p', picked.theme, '', hBox);
    add('p', tagText, '', hBox);
    const pPool = poolOf(picked, characters), pRates = effectiveRates(pPool);
    add('p', `Rates: SSR ${pRates.SSR}%, SR ${pRates.SR}%, R ${pRates.R}% · ${pPool.length} featured fighters`, '', hBox);
    gcRoster(hBox, pPool);
    if (picked.status === 'active') {
      const go = add('button', 'Summon on this Banner', 'main', hBox);
      go.style.marginTop = '12px';
      go.onclick = () => gachaScreen(root, [], '', 'daily');
    }
    add('h2', 'Past, Active & Upcoming Banners');
    const list = add('div', '', 'sched-grid');
    entries.forEach((b, idx) => {
      const label = b.status === 'past'
        ? `${gcFmtDay(b.startsAt)} (Expired): ${b.title}`
        : b.status === 'active'
          ? `Now (${hoursLeft(b.endsAt - t)}h left): ${b.title}`
          : `In ${hoursLeft(b.startsAt - t)}h: ${b.title}`;
      const btn = add('button', label, `sched-btn${idx === gcHistIdx ? ' on' : ''}${b.status === 'active' ? ' on-now' : b.status === 'past' ? ' past' : ''}`, list);
      btn.onclick = () => { gcHistIdx = idx; gachaScreen(root, [], '', 'history'); };
    });
    const log = store.data.pullLog?.length ? store.data.pullLog : gcReadLog();
    add('h2', `Recent Pull History (${log.length})`);
    if (!log.length) add('p', 'No pulls recorded yet.', 'note');
    else {
      const histWrap = add('div', '', 'pull-hist');
      for (const h of log) {
        const row = add('div', '', 'pull-hist-row', histWrap);
        const ssr = h.items.filter(x => x.rarity === 'SSR').length;
        const sr = h.items.filter(x => x.rarity === 'SR').length;
        add('strong', `${h.banner} · ${new Date(h.at).toLocaleString()} (${h.items.length} pull${h.items.length > 1 ? 's' : ''}${ssr ? ` · ${ssr} SSR` : ''}${sr ? ` · ${sr} SR` : ''})`, '', row);
        add('span', h.items.map(x => `${x.name} [${x.rarity}${x.dup ? ', Shard' : ', New'}]`).join(', '), '', row);
      }
    }
    return;
  }
  const box = add('div', '', 'banner');
  add('h2', banner.title, '', box);
  add('p', banner.theme, '', box);
  add('p', banner.permanent
    ? 'Permanent banner — every character from all 10 anime is in this pool.'
    : `Ends in ${hoursLeft(banner.endsAt - t)} hours (${isSynced() ? 'server clock' : 'device clock: server not reached'}).`, '', box);
  const pills = add('div', '', 'gc-pills', box);
  for (const txt of [`SSR ${Number((ssrRateForPull(store.data.pity + 1) * 100).toFixed(2))}% (current)`, `SR ${rates.SR}%`, `R ${rates.R}% (base pool rates)`, '10-Pull guarantees SR+']) add('span', txt, 'gc-pill', pills);
  const pityWrap = add('div', '', 'gc-pity', box);
  add('small', `SSR Pity: ${store.data.pity} / 120 (guaranteed within ${120 - store.data.pity} pulls)`, '', pityWrap);
  const pityMeter = add('div', '', 'meter', pityWrap);
  pityMeter.append(Object.assign(document.createElement('i'), { style: `width:${Math.min(100, store.data.pity / 120 * 100)}%` }));
  if (Object.values(rates).some((v, i) => v !== Object.values({ SSR: 1, SR: 12, R: 87 })[i])) add('p', 'This banner has no card of some rarity, so that share goes to the nearest rarity it has.', 'note', box);
  gcRoster(box, pool);
  const ownedCount = characters.filter(c => owns(store.data, c)).length;
  gcCurrencyStrip(root, [
    ['tickets', 'Tickets', store.data.tickets ?? 0],
    ['shards', 'Shards', store.data.shards ?? 0],
    ['gateSeals', `Owned ${ownedCount}/${characters.length}`, isSignedIn() ? 'Verified' : 'Guest'],
  ]);
  if (ownedCount < PROPOSED.deckSize && store.data.tickets === 0 && store.data.shards >= shardCost.R) {
    add('p', `Use your ${store.data.shards} shards in the Shard shop below to unlock ${PROPOSED.deckSize - ownedCount} more fighter(s) for your deck.`, 'note');
  }
  if (error) add('p', error, 'note');
  const row = add('div', '', 'pulls');
  for (const n of [1, 10]) { const b = add('button', `Pull ${n}\n${n} ticket${n > 1 ? 's' : ''}`, 'end', row); b.disabled = store.data.tickets < n;
    b.onclick = async () => {
      try {
        const r = await syncPullGacha(n, pool, banner, now());
        gcPushLog(banner.title, r.results, now());
        gcShowSummon(r.results, () => gachaScreen(root, r.results, '', mode));
      } catch (e) { gachaScreen(root, [], e.message, mode); }
    }; }
  if (last.length) {
    const newCount = last.filter(r => !r.duplicate).length;
    const dupCount = last.length - newCount;
    const gainedShards = last.filter(r => r.duplicate).reduce((sum, r) => sum + shardValue[r.card.rarity], 0);
    add('h2', 'Results');
    add('p', `Pulled ${last.length}: ${newCount} new, ${dupCount} duplicate(s) (+${gainedShards} shards)`, 'note');
    const g = add('div', '', 'grid');
    last.forEach(r => {
      const d = dtCard(r.card);
      if (!r.duplicate) d.classList.add('pull-new');
      d.append(add('span', r.duplicate ? `Duplicate (+${shardValue[r.card.rarity]} shards)` : `New! (${r.card.rarity})`, 'tag'));
      g.append(d);
    });
  }
  const locked = characters.filter(c => !owns(store.data, c));
  add('h2', `Shard shop (${locked.length} locked)`);
  if (!locked.length) add('p', 'You own every fighter.', 'note');
  else {
    const sf = add('div', '', 'pulls');
    sf.style.marginBottom = '10px';
    for (const [k, lbl] of [['all', 'All'], ['can', 'Affordable'], ['SSR', 'SSR'], ['SR', 'SR'], ['R', 'R']]) {
      Object.assign(add('button', lbl, gcShopFilter === k ? 'on' : '', sf), { onclick: () => { gcShopFilter = k; gachaScreen(root, last, error, mode); } });
    }
  }
  const shop = add('div', '', 'grid');
  const shownShop = locked.filter(c => gcShopFilter === 'all' || (gcShopFilter === 'can' ? store.data.shards >= shardCost[c.rarity] : c.rarity === gcShopFilter));
  if (locked.length && !shownShop.length) add('p', 'No locked fighters match this filter.', 'note');
  shownShop.forEach(c => { const s = add('div', '', 'slot', shop); s.append(dtCard(c));
    const b = add('button', `Buy for ${shardCost[c.rarity]} shards`, '', s); b.disabled = store.data.shards < shardCost[c.rarity];
    b.onclick = async () => { try { await syncBuyShard(c); sfxPlay('sr'); gachaScreen(root, last, '', mode); } catch (e) { gachaScreen(root, [], e.message, mode); } }; });
}

let gateMode = 'standard', gateLoad = null, gateLoadAt = 0;
export function gachaScreen(root, last = [], error = '', mode = 'standard') {
  if (mode === 'all' || mode === 'daily' || mode === 'history') return legacyGachaScreen(root, last, error, mode);
  gateMode = ['standard', 'featured', 'elemental'].includes(mode) ? mode : gateMode;
  const drawError = msg => { if (root.isConnected) root.replaceChildren(Object.assign(document.createElement('p'), { textContent: msg, className: 'note' })); };
  // Re-read the admin settings at most once a minute so banners that just dropped / got hidden show up without a reload.
  if (!gateLoad || Date.now() - gateLoadAt > 60000) { gateLoadAt = Date.now(); gateLoad = fetchGachaConfig().catch(e => ({ error: e.message })); }
  gateLoad.then(config => {
    if (!root.isConnected) return;
    if (config.error) { legacyGachaScreen(root, last, error || '', 'all'); return; }
    const add = (tag, text = '', cls = '', parent = root) => parent.appendChild(Object.assign(document.createElement(tag), { textContent: text, className: cls }));
    root.replaceChildren();
    const nav = add('div', '', 'pulls');
    for (const [label, key] of [['Standard Gate', 'standard'], ['Featured Gate', 'featured'], ['Elemental Gate', 'elemental']]) {
      Object.assign(add('button', label, gateMode === key ? 'on' : '', nav), { onclick: () => gachaScreen(root, [], '', key) });
    }
    if (!isSignedIn()) {
      store.data.goalDefs = config.goals ?? [];
      store.data.gatePassRewards = config.gatePassRewards ?? defaultGatePassRewards;
      try { localStorage.setItem('progress', JSON.stringify(store.data)); } catch {}
    }
    const active = (gateMode === 'featured' ? config.featuredBanners : gateMode === 'elemental' ? config.elementalBanners : []).filter(b => b.startsAt <= now() && b.endsAt > now());
    const banner = gateMode === 'standard' ? { id: 'standard', title: 'Standard Gate', permanent: true } : active[0];
    if (gateMode !== 'standard' && !banner) {
      const empty = add('section', '', 'banner');
      add('h2', gateMode === 'featured' ? 'No active Featured banner' : 'No active Elemental banner', '', empty);
      add('p', 'The administrator has not published an active banner for this gate yet.', 'note', empty);
      return;
    }
    const charById = new Map(characters.map(c => [c.characterId, c]));
    setHiddenIds(config.hiddenIds);
    const hiddenIds = new Set(config.hiddenIds ?? []), noShop = new Set(config.noShopIds ?? []), saleIds = new Set(config.saleIds ?? []);
    const released = c => !hiddenIds.has(c.characterId);
    const pool = gateMode === 'standard'
      ? config.standardIds.map(id => charById.get(id)).filter(c => c && released(c))
      : (banner.characterIds ?? []).map(id => charById.get(id)).filter(c => c && released(c));

    const box = add('section', '', 'banner');
    add('h2', banner.title, '', box);
    if (banner.description) add('p', banner.description, 'note', box);
    add('p', gateMode === 'standard' ? 'Permanent pool · Only characters manually assigned by the administrator are eligible.' : `Active until ${new Date(banner.endsAt).toLocaleString()}`, 'note', box);

    const pity = gateMode === 'standard' ? (store.data.standardPity ?? 0) : (store.data.sharedPity ?? store.data.pity ?? 0);
    const hardPity = config.rates?.hardPity ?? 120;
    const rate = Number((ssrRateForPull(pity + 1, config.rates) * 100).toFixed(1));
    const pills = add('div', '', 'gc-pills', box);
    for (const txt of [
      `SSR ${config.rates?.ssr ?? 1}% (Now ${rate.toFixed(1)}%)`,
      `SR ${config.rates?.sr ?? 12}%`,
      `R ${config.rates?.r ?? 87}%`,
      '10-Pull guarantees SR+',
    ]) add('span', txt, 'gc-pill', pills);

    const pityWrap = add('div', '', 'gc-pity', box);
    add('small', `Gate Pity: ${pity} / ${hardPity}`, '', pityWrap);
    const meter = add('div', '', 'meter', pityWrap);
    meter.append(Object.assign(document.createElement('i'), { style: `width:${Math.min(100, pity / hardPity * 100)}%` }));

    const currency = gateMode === 'standard' ? 'tickets' : 'goldKeys';
    const currencyName = gateMode === 'standard' ? 'Standard Tickets' : 'Gold Keys';
    gcCurrencyStrip(box, [
      ['tickets', 'Tickets', store.data.tickets ?? 0],
      ['goldKeys', 'Gold Keys', store.data.goldKeys ?? 0],
      ['shards', 'Shards', store.data.shards ?? 0],
      ['gateSeals', 'Gate Seals', store.data.gateSeals ?? 0],
      ['arenaCoins', 'Arena Coins', store.data.arenaCoins ?? 0],
    ]);

    if (gateMode === 'featured') {
      const ssrs = pool.filter(c => c.rarity === 'SSR');
      if (ssrs.length) {
        if (!ssrs.some(c => c.characterId === store.data.featuredTarget)) {
          store.data.featuredTarget = ssrs[0].characterId;
          try { localStorage.setItem('progress', JSON.stringify(store.data)); } catch {}
        }
        const target = Object.assign(document.createElement('select'));
        target.append(Object.assign(document.createElement('option'), { textContent: 'Choose Featured SSR target', value: '' }));
        ssrs.forEach(c => target.append(Object.assign(document.createElement('option'), { textContent: c.name, value: c.characterId })));
        target.value = store.data.featuredTarget;
        target.onchange = () => { store.data.featuredTarget = target.value; try { localStorage.setItem('progress', JSON.stringify(store.data)); } catch {} };
        add('p', `Featured SSR target: ${ssrs.find(c => c.characterId === store.data.featuredTarget)?.name ?? ssrs[0].name}. First-SSR target chance: ${config.rates?.featuredTargetRate ?? 50}%. If it misses, your next Featured SSR is guaranteed to be your target.`, 'note', box);
        box.append(target);
      }
    }

    if (gateMode === 'standard') {
      const wish = add('section', '', 'slot');
      add('strong', 'Standard Wishlist · up to 3 SSR and 3 SR targets', '', wish);
      const current = new Set(store.data.wishlist ?? []);
      pool.filter(c => ['SSR', 'SR'].includes(c.rarity)).forEach(c => {
        const l = add('label', '', 'note', wish);
        const cb = Object.assign(document.createElement('input'), { type: 'checkbox', checked: current.has(c.characterId) });
        cb.onchange = () => { cb.checked ? current.add(c.characterId) : current.delete(c.characterId); };
        l.append(cb, document.createTextNode(` ${c.name} (${c.rarity})`));
      });
      const saveWish = add('button', 'Save Wishlist', '', wish);
      saveWish.onclick = async () => {
        try {
          if ([...current].filter(id => pool.find(c => c.characterId === id)?.rarity === 'SSR').length > 3 || [...current].filter(id => pool.find(c => c.characterId === id)?.rarity === 'SR').length > 3) {
            throw Error('Choose no more than 3 SSR and 3 SR.');
          }
          if (isSignedIn()) await syncWishlist([...current]);
          else { store.data.wishlist = [...current]; try { localStorage.setItem('progress', JSON.stringify(store.data)); } catch {} }
          add('p', 'Wishlist saved. Eligible SSR/SR pulls have a 60% chance to come from your wishlist.', 'note', wish);
        } catch (e) { add('p', e.message, 'note', wish); }
      };
    }

    if (error) add('p', error, 'note', box);
    gcRoster(box, pool);
    if (!pool.length) add('p', 'This gate has no eligible characters yet.', 'note', box);

    const pulls = add('div', '', 'pulls');
    for (const n of [1, 10]) {
      const b = add('button', `Pull ${n} · ${n} ${currencyName}`, 'main', pulls);
      b.disabled = pool.length === 0 || (store.data[currency] ?? 0) < n;
      b.onclick = async () => {
        try {
          const result = await syncPullGacha(n, pool, banner, now(), gateMode, store.data.featuredTarget);
          gcPushLog(banner.title, result.results, now());
          gcShowSummon(result.results, () => gachaScreen(root, result.results, '', gateMode));
        } catch (e) { gateLoad = null; gachaScreen(root, [], e.message, gateMode); }
      };
    }

    if (last.length) {
      add('h2', 'Latest Summon');
      const g = add('div', '', 'grid');
      last.forEach(r => {
        const card = dtCard(r.card);
        card.append(add('span', r.duplicate ? `Duplicate · +${r.shards ?? 0} Shards` : `New · ${r.card.rarity}`, 'tag'));
        g.append(card);
      });
    }

    add('h2', 'Shard Shop');
    add('p', 'R: 120 · SR: 450 · SSR: 3,000 Shards. Duplicate conversion: R 8, SR 25, SSR 120; copies after the fourth convert at 1.5×.', 'note');
    const locked = characters.filter(c => !((store.data.owned ?? []).includes(c.characterId)) && released(c) && !noShop.has(c.characterId));
    const shop = add('div', '', 'grid');
    const dealIds = new Set((config.weeklyDeals ?? []).filter(d => d.startsAt <= now() && d.endsAt > now()).flatMap(d => d.characterIds ?? []));
    const salePct = config.shopSale?.percent ?? 0;
    locked.forEach(c => {
      const slot = add('div', '', 'slot', shop);
      slot.append(dtCard(c));
      const normal = shardCost[c.rarity];
      const prices = [normal];
      if (dealIds.has(c.characterId)) prices.push(Math.ceil(normal * 0.75));
      if (saleIds.has(c.characterId) && salePct) prices.push(discountedPrice(c.rarity, salePct));
      const cost = Math.min(...prices);
      if (cost < normal) add('small', `SALE · ${Math.round((1 - cost / normal) * 100)}% OFF (normally ${normal})${config.shopSale?.endsAt && saleIds.has(c.characterId) ? ` · until ${new Date(config.shopSale.endsAt).toLocaleString()}` : ''}`, 'note', slot);
      const buy = add('button', `Unlock · ${cost} Shards`, '', slot);
      buy.disabled = (store.data.shards ?? 0) < cost;
      buy.onclick = async () => { try { await syncBuyShard(c, cost); gachaScreen(root, [], '', gateMode); } catch (e) { add('p', e.message, 'note', slot); } };
    });

    {
      const ex = add('section', '', 'banner');
      add('h3', 'Monthly Shard Exchange', '', ex);
      add('p', `This month: Gold Keys ${store.data.exchange?.goldKeys ?? 0}/15 · Standard Tickets ${store.data.exchange?.tickets ?? 0}/30`, 'note', ex);
      for (const [kind, label] of [['goldKeys', 'Exchange 120 Shards → 1 Gold Key'], ['tickets', 'Exchange 70 Shards → 1 Standard Ticket']]) {
        const b = add('button', label, '', ex);
        b.onclick = async () => { try { await syncShardExchange(kind, 1); gachaScreen(root, [], '', gateMode); } catch (e) { add('p', e.message, 'note', ex); } };
      }
    }

    if ((config.goals ?? []).length) {
      const goalBox = add('section', '', 'banner');
      add('h3', 'Daily · Weekly · Monthly Goals & Optional Challenges', '', goalBox);
      const statuses = goalStatus(store.data, config.goals, now());
      for (const g of statuses) {
        const row = add('div', '', 'slot', goalBox);
        add('strong', `${g.title ?? g.id} · ${g.period.toUpperCase()}`, '', row);
        add('p', `${g.description ?? g.event} · ${g.progress}/${g.target}`, 'note', row);
        const reward = g.reward ?? {};
        add('small', `Reward: ${reward.tickets ?? 0} Tickets · ${reward.goldKeys ?? 0} Gold Keys · ${reward.shards ?? 0} Shards · ${reward.arenaCoins ?? 0} Arena Coins · ${reward.gateSeals ?? 0} Gate Seals`, 'note', row);
        const claim = add('button', g.claimed ? 'Claimed' : g.ready ? 'Claim Reward' : 'In Progress', '', row);
        claim.disabled = !g.ready;
        claim.onclick = async () => { try { await syncClaimGoal(g.id, config.goals); gachaScreen(root, [], '', gateMode); } catch (e) { add('p', e.message, 'note', row); } };
      }
    }

    const cosmeticBox = add('section', '', 'banner');
    add('h3', 'Collection Cosmetics & Mastery', '', cosmeticBox);
    const cosmetics = store.data.cosmeticProgress?.unlockedCosmetics ?? [];
    add('p', cosmetics.length ? cosmetics.join(' · ') : 'No duplicate cosmetics unlocked yet.', 'note', cosmeticBox);
    const mastery = Object.entries(store.data.mastery ?? {});
    if (mastery.length) {
      mastery.forEach(([id, m]) => {
        const c = characters.find(x => x.characterId === id);
        add('p', `${c?.name ?? id} Mastery Challenge · ${m.progress ?? 0}/${m.target ?? MASTERY_WINS_TARGET} PvP wins · ${m.status === 'complete' ? 'Completed' : 'In progress'} · Cosmetic-only achievement`, 'note', cosmeticBox);
      });
    } else {
      add('p', `Copy 2 starts a configurable ${MASTERY_WINS_TARGET}-win mastery challenge. Mastery rewards cosmetics only and never grants combat stats, Shards or Gold Keys.`, 'note', cosmeticBox);
    }

    const economy = store.data.economyLog ?? [];
    const economyBox = add('section', '', 'banner');
    add('h3', `Recent Economy Transactions (${economy.length})`, '', economyBox);
    if (!economy.length) add('p', 'No economy transactions recorded yet.', 'note', economyBox);
    else economy.slice(0, 20).forEach(x => add('p', `${new Date(x.at).toLocaleString()} · ${x.type} · ${Object.entries(x).filter(([k]) => !['at', 'type'].includes(k)).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(',') : v && typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')}`, 'note', economyBox));

    const history = store.data.pullLog ?? [];
    const histBox = add('section', '', 'banner');
    add('h3', `Recent Pull History (${history.length})`, '', histBox);
    if (!history.length) add('p', 'No pulls recorded yet.', 'note', histBox);
    else history.slice(0, 20).forEach(h => {
      add('strong', `${h.gate ?? 'Gate'} · ${h.banner} · ${new Date(h.at).toLocaleString()}`, '', histBox);
      add('p', (h.items ?? []).map(x => `${x.name} [${x.rarity}${x.dup ? ', duplicate' : ''}]`).join(' · '), 'note', histBox);
    });

    {
      const pass = store.data.gatePass ?? {}, passMonth = new Date().toISOString().slice(0, 7), xp = pass.month === passMonth ? (pass.xp ?? 0) : 0, claimed = new Set(pass.month === passMonth ? (pass.claimed ?? []) : []);
      const pb = add('section', '', 'banner');
      add('h3', 'Free Monthly Gate Pass · 30 Tiers', '', pb);
      add('p', `Progress: ${xp}/${GATE_PASS_MAX_XP} XP · Resets monthly · Previously unlocked characters and cosmetics stay on your account.`, 'note', pb);
      const tiers = add('div', '', 'pulls', pb);
      for (let tier = 1; tier <= 30; tier++) {
        const b = add('button', `${tier}${claimed.has(tier) ? ' ✓' : xp >= tier * GATE_PASS_XP_PER_TIER ? ' · Claim' : ' · Locked'}`, '', tiers);
        b.disabled = claimed.has(tier) || xp < tier * GATE_PASS_XP_PER_TIER;
        b.onclick = async () => { try { await syncClaimGatePass(tier); gachaScreen(root, [], '', gateMode); } catch (e) { add('p', e.message, 'note', pb); } };
      }

      const seal = add('section', '', 'banner');
      add('h3', 'Gate Seal Exchange', '', seal);
      add('p', `You have ${store.data.gateSeals ?? 0} Gate Seals. 1 Seal unlocks any SR; 2 Seals unlock any SSR, including Limited-exclusive characters.`, 'note', seal);
      const sealList = add('div', '', 'grid', seal);
      characters.filter(c => ['SR', 'SSR'].includes(c.rarity) && released(c) && !(store.data.owned ?? []).includes(c.characterId)).forEach(c => {
        const slot = add('div', '', 'slot', sealList);
        slot.append(dtCard(c));
        const cost = c.rarity === 'SR' ? 1 : 2;
        const b = add('button', `Unlock · ${cost} Gate Seal${cost > 1 ? 's' : ''}`, '', slot);
        b.disabled = (store.data.gateSeals ?? 0) < cost;
        b.onclick = async () => { try { await syncGateSealUnlock(c.characterId); gachaScreen(root, [], '', gateMode); } catch (e) { add('p', e.message, 'note', slot); } };
      });
    }
  }).catch(e => drawError(e.message));
}