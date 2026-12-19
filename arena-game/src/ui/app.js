import { PROPOSED } from '../engine/config.js';
import { levels } from '../engine/levels.js';
import { chosenDeck } from '../engine/deck.js';
import { characters, arenas } from '../data/sample.js';
import { deckScreen } from './decks.js';
import { artScreen, accountBox } from './artstatus.js';
import { battle } from './battle.js';
import { draftScreen } from './draft.js';
import { onlineScreen } from './online.js';
import { gachaScreen } from './gacha.js';
import { owns } from '../engine/gacha.js';
import { store, authState, isSignedIn, isAdmin, syncAccount, logoutAccount } from './save.js';
import { profileScreen } from './profile.js';
import { friendsScreen } from './friends.js';
import { dtShow, dtArt } from './detail.js';
import { cardFace } from './cardface.js';
import { sfxMuted, sfxToggle, sfxMusicMuted, sfxMusicToggle, sfxMusicMode, sfxLoadVoiceMap } from './sfx.js';
import { adminScreen } from './admin.js';
import { adminStudioScreen } from './studio.js';
import { isHiddenFor, loadVisibility } from './visibility.js';
import { envClear } from './fx/env.js';
import { riftRunScreen } from './riftRun.js';

const screens = { home:'Home', profile:'Profile', friends:'Friends', offline:'Offline', rift:'Rift Tag Run', draft:'Draft', online:'Online', decks:'Decks', collection:'Collection', gacha:'Gacha', options:'Settings', admin:'Admin', studio:'Studio' };
const appAnime = { jjk:'Jujutsu Kaisen', aot:'Attack on Titan', bleach:'Bleach', naruto:'Naruto', ds:'Demon Slayer', csm:'Chainsaw Man', sl:'Solo Leveling', gachiakuta:'Gachiakuta', kaiju8:'Kaiju No. 8', mha:'My Hero Academia', frieren:'Frieren: Beyond Journey’s End' };
const colFilter = { q: '', own: 'all', rar: 'all', elem: 'all', anime: 'all' };
const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const card = c => {
  const d = el('button', '', `card ${c.element} ${c.rarity}`);
  d.onclick = () => dtShow(c);
  cardFace(d, c);
  return dtArt(d, c.characterId);
};

function appLogoSvg(compact = false) {
  const wrap = el('span', '', compact ? 'ark-logo ark-logo-sm' : 'ark-logo');
  wrap.innerHTML = compact
    ? `<svg viewBox="0 0 210 46" aria-label="ARKAZIN">
        <defs>
          <linearGradient id="arkGSm" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff4c4"/><stop offset="52%" stop-color="#dfb350"/><stop offset="100%" stop-color="#9a6620"/>
          </linearGradient>
        </defs>
        <g transform="translate(8,7)">
          <polygon points="16,2 28,16 16,30 4,16" fill="#2b2119" stroke="#e4b85e" stroke-width="1.6"/>
          <polygon points="16,7 22,16 16,25 10,16" fill="#9e2a3b" stroke="#fff4c4" stroke-width="1"/>
          <circle cx="8" cy="16" r="2.2" fill="#5c7d74"/>
          <circle cx="24" cy="16" r="2.2" fill="#e4b85e"/>
        </g>
        <text x="46" y="31" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="25" letter-spacing="2.5"
          fill="url(#arkGSm)" stroke="#2b2119" stroke-width="4.5" paint-order="stroke fill">ARKAZIN</text>
      </svg>`
    : `<svg viewBox="0 0 560 176" role="img" aria-label="ARKAZIN — Three Gates">
        <defs>
          <linearGradient id="arkGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff6cf"/>
            <stop offset="48%" stop-color="#e2b453"/>
            <stop offset="100%" stop-color="#935f1a"/>
          </linearGradient>
          <linearGradient id="arkArch" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#5c7d74" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#c28d40" stop-opacity="0.1"/>
          </linearGradient>
          <filter id="arkDrop" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="2.5" flood-color="#2b2119" flood-opacity="0.45"/>
          </filter>
        </defs>
        <g stroke="#8d6020" stroke-width="1.8" fill="url(#arkArch)">
          <path d="M168 120 V56 Q200 26 232 56 V120 Z"/>
          <path d="M236 124 V38 Q280 6 324 38 V124 Z" stroke="#2b2119" stroke-width="2"/>
          <path d="M328 120 V56 Q360 26 392 56 V120 Z"/>
        </g>
        <g fill="#2b2119" stroke="#c28d40" stroke-width="1.2">
          <polygon points="36,88 94,70 76,88 94,106"/>
          <polygon points="524,88 466,70 484,88 466,106"/>
        </g>
        <g fill="none" stroke="#5c7d74" stroke-width="2" stroke-linecap="round">
          <path d="M22,88 Q58,52 108,62"/>
          <path d="M538,88 Q502,52 452,62"/>
          <path d="M72,118 Q112,136 154,126" stroke="#c28d40"/>
          <path d="M488,118 Q448,136 406,126" stroke="#c28d40"/>
        </g>
        <g stroke="#2b2119" stroke-width="1.8">
          <polygon points="254,26 262,18 270,26 262,34" fill="#5c7d74"/>
          <polygon points="280,12 290,24 280,36 270,24" fill="#9e2a3b"/>
          <polygon points="290,26 298,18 306,26 298,34" fill="#dfb350"/>
        </g>
        <text x="280" y="109" text-anchor="middle" filter="url(#arkDrop)"
          font-family="Cinzel,Georgia,serif" font-weight="700" font-size="68" letter-spacing="6"
          fill="url(#arkGold)" stroke="#2b2119" stroke-width="9" stroke-linejoin="round" paint-order="stroke fill">ARKAZIN</text>
        <text x="280" y="109" text-anchor="middle"
          font-family="Cinzel,Georgia,serif" font-weight="700" font-size="68" letter-spacing="6"
          fill="none" stroke="#fff6cf" stroke-opacity="0.42" stroke-width="1">ARKAZIN</text>
        <path d="M164 126 Q280 137 396 126 L384 152 Q280 161 176 152 Z" fill="#2b2119" stroke="#dfb350" stroke-width="1.6"/>
        <text x="280" y="145" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-weight="700"
          font-size="12.5" letter-spacing="6.5" fill="#fbf5e8">THREE GATES</text>
        <g fill="#dfb350" stroke="#2b2119" stroke-width="0.9">
          <path d="M122 38 L125 46 L133 49 L125 52 L122 60 L119 52 L111 49 L119 46 Z"/>
          <path d="M438 38 L441 46 L449 49 L441 52 L438 60 L435 52 L427 49 L435 46 Z"/>
          <path d="M142 128 L144 133 L149 135 L144 137 L142 142 L140 137 L135 135 L140 133 Z"/>
          <path d="M418 128 L420 133 L425 135 L420 137 L418 142 L416 137 L411 135 L416 133 Z"/>
        </g>
      </svg>`;
  return wrap;
}

const appSvgPaths = {
  decks: 'M6 4h11v13H6V4zm2 2v9h7V6H8zm-4 3h1v10h10v1H4V9zm14-2h2v12H9v-1h9V7z',
  friends: 'M9 11a4 4 0 110-8 4 4 0 010 8zm7.5-1a3 3 0 110-6 3 3 0 010 6zM2 19c0-2.8 3.1-5 7-5s7 2.2 7 5v1.5H2V19zm15.5-4.5c2.7.3 4.5 1.9 4.5 4.2v1.8h-4v-2c0-1.5-.4-2.8-1.2-3.9l.7-.1z',
  collection: 'M3 5c3.5 0 6.5.9 9 2.5C14.5 5.9 17.5 5 21 5v13c-3.5 0-6.5.9-9 2.5C9.5 18.9 6.5 18 3 18V5zm2 2.1v9c2.4.2 4.5.9 6 1.9V9c-1.5-1-3.6-1.7-6-1.9zm14 0c-2.4.2-4.5.9-6 1.9v9c1.5-1 3.6-1.7 6-1.9v-9z',
  options: 'M19.4 13a7.7 7.7 0 000-2l2-1.5-2-3.4-2.3.9a7.3 7.3 0 00-1.7-1L15 3.5h-4l-.4 2.5a7.3 7.3 0 00-1.7 1l-2.3-.9-2 3.4 2 1.5a7.7 7.7 0 000 2l-2 1.5 2 3.4 2.3-.9a7.3 7.3 0 001.7 1l.4 2.5h4l.4-2.5a7.3 7.3 0 001.7-1l2.3.9 2-3.4-2-1.5zM13 15.2a3.2 3.2 0 110-6.4 3.2 3.2 0 010 6.4z',
  admin: 'M12 2l8 4v6c0 5-3.4 9.5-8 10-4.6-.5-8-5-8-10V6l8-4zm-1 6v5h2V8h-2zm0 7v2h2v-2h-2z',
  studio: 'M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm6 3.5v7l6-3.5-6-3.5z',
  offline: 'M20.6 3.4l-5.2.9-7.1 7.1-2-2-1.4 1.4 2.5 2.5-3.9 3.9 1.4 1.4 3.9-3.9 2.5 2.5 1.4-1.4-2-2 7.1-7.1.8-3.3zM5.6 5.6l3.2 3.2-1.4 1.4L4.2 7V4.2H7l1.8 1.8-1.4 1.4-1.8-1.8zm12.8 12.8l-3.2-3.2 1.4-1.4 3.2 3.2v2.8H17l-1.8-1.8 1.4-1.4 1.8 1.8z',
  online: 'M12 2L4 5.5v6.2c0 5 3.4 9.6 8 10.8 4.6-1.2 8-5.8 8-10.8V5.5L12 2zm0 3.2l5 2.2v4.3c0 3.6-2.2 6.9-5 8-2.8-1.1-5-4.4-5-8V7.4l5-2.2zm0 3.1l-2.6 4.2h5.2L12 8.3z',
  draft: 'M4 5h9v13H4V5zm2 2v9h5V7H6zm9-2h5v13h-5v-2h3V7h-3V5z',
  gacha: 'M12 1.5l2.8 6.7 6.7 2.8-6.7 2.8L12 20.5l-2.8-6.7L2.5 11l6.7-2.8L12 1.5zm6.5 14l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2 1.2-2.8z',
  profile: 'M12 3a4.2 4.2 0 110 8.4A4.2 4.2 0 0112 3zm0 10.4c4.4 0 8 2.2 8 5v2.1H4v-2.1c0-2.8 3.6-5 8-5z',
};

const appCurrPaths = {
  tickets: 'M4 7a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 6v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-6V7zm5 2v6h6V9H9z',
  goldKeys: 'M7 14a5 5 0 114.6-6.9H21v3h-2v2h-2.5v-2H11.6A5 5 0 017 14zm0-7a2 2 0 100 4 2 2 0 000-4z',
  shards: 'M12 2l7 6-7 14L5 8l7-6zm0 3.2L8.2 8.4 12 16.5l3.8-8.1L12 5.2z',
  arenaCoins: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 3.5a5.5 5.5 0 110 11 5.5 5.5 0 010-11z',
  gateSeals: 'M12 2l8 4v6c0 5-3.4 9.5-8 10-4.6-.5-8-5-8-10V6l8-4zm0 4.5L7.5 8.8v3.1c0 3 2 5.9 4.5 6.6 2.5-.7 4.5-3.6 4.5-6.6V8.8L12 6.5z',
};

function appMakeSvg(d, cls = 'app-svg') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
}

function appCurrencyBadge(kind, label, val, plusHref = '') {
  const pill = el('div', '', `curr-pill curr-${kind}`);
  const ico = el('span', '', 'curr-ico');
  ico.append(appMakeSvg(appCurrPaths[kind] ?? appCurrPaths.shards));
  const txt = el('div', '', 'curr-txt');
  txt.append(el('b', String(val)), el('small', label));
  pill.append(ico, txt);
  if (plusHref) {
    const plus = Object.assign(el('a', '+', 'curr-plus'), { href: plusHref, title: `Get ${label}` });
    pill.append(plus);
  }
  return pill;
}

let appGuest = false, appChecked = false, appFeaturedIdx = 0;

function render() {
  const main = document.querySelector('main');
  const nav = document.querySelector('nav');
  if (!isSignedIn() && !appGuest) {
    sfxMusicMode('menu');
    nav.style.display = 'none';
    const hero = el('div', '', 'hero hero-logo');
    hero.append(appLogoSvg(false), el('p', 'Build your squad. Conquer the arenas. Shatter the enemy Core.'));
    main.replaceChildren(hero);
    if (!appChecked && authState.token) {
      main.append(el('p', 'Checking saved session…', 'note'));
      return;
    }
    const gate = el('div');
    accountBox(gate, mode => {
      appGuest = false;
      if (mode === 'google') location.hash = '#gacha';
      render();
    }, { welcome: true });
    const offlineBtn = Object.assign(el('button', 'Play Offline (Guest Mode)'), {
      style: 'margin-top:12px',
      onclick: () => { appGuest = true; render(); },
    });
    main.append(gate, offlineBtn);
    return;
  }
  nav.style.display = '';
  const requestedId = location.hash.slice(1);
  const id = screens[requestedId] && ((requestedId !== 'admin' && requestedId !== 'studio') || isAdmin()) ? requestedId : 'home';
  if (!['offline', 'online', 'draft', 'studio'].includes(id)) sfxMusicMode('menu');
  nav.querySelectorAll('[data-admin-link]').forEach(link => { link.style.display = isAdmin() ? '' : 'none'; });
  const sub = {
    profile: 'Your player identity & ARK-ID',
    friends: 'Add friends & manage invitations',
    offline: '14 Anime Stages · Daily Missions & Bosses',
    draft: 'Twin-Pick Draft · Solo vs AI or Online',
    online: 'Private PvP Rooms · 90s Turn Clock',
    decks: `Build your ${PROPOSED.deckSize}-card squad`,
    collection: `Inspect all ${characters.length} fighters`,
    gacha: 'Three Gates · Summon & Shard Shop',
    options: 'Account, custom art & voices',
    admin: 'Manage pools, banners & rates',
    studio: 'Test character combat animations & VFX',
  };

  if (id === 'home') {
    const ownedList = characters.filter(c => owns(store.data, c));
    const ownedCount = ownedList.length;
    const deckCards = chosenDeck(store.data, characters);
    const deckCount = deckCards.length;
    const showcasePool = deckCards.length ? deckCards : ownedList.length ? ownedList : characters;
    const featIdx = ((appFeaturedIdx % showcasePool.length) + showcasePool.length) % showcasePool.length;
    const feat = showcasePool[featIdx];
    const featPos = String(characters.findIndex(c => c.characterId === feat.characterId) + 1).padStart(2, '0');

    const topLobby = el('div', '', 'lobby-top');
    const pBadge = Object.assign(el('a', '', 'lobby-player'), { href: '#profile', title: 'Open Player Profile' });
    const pAv = el('div', '', 'lobby-avatar');
    if (isSignedIn() && authState.user?.picture) {
      pAv.append(Object.assign(el('img'), { src: authState.user.picture, alt: 'Avatar' }));
    } else {
      const pname = isSignedIn() ? (authState.user.playerName || authState.user.displayName || 'Commander') : 'Guest';
      pAv.textContent = pname.slice(0, 2).toUpperCase();
    }
    const pMeta = el('div', '', 'lobby-pmeta');
    pMeta.append(
      el('strong', isSignedIn() ? (authState.user.playerName || authState.user.displayName || 'Commander') : 'Guest Mode'),
      el('small', isSignedIn() && authState.user?.playerId ? `ID: ${authState.user.playerId}` : 'LOCAL ARCHIVE')
    );
    pBadge.append(pAv, pMeta);

    const currRow = el('div', '', 'lobby-currencies');
    currRow.append(
      appCurrencyBadge('tickets', 'Tickets', store.data.tickets ?? 0, '#gacha'),
      appCurrencyBadge('goldKeys', 'Gold Keys', store.data.goldKeys ?? 0, '#gacha'),
      appCurrencyBadge('shards', 'Shards', store.data.shards ?? 0, '#gacha'),
      appCurrencyBadge('arenaCoins', 'Coins', store.data.arenaCoins ?? 0),
      appCurrencyBadge('gateSeals', 'Seals', store.data.gateSeals ?? 0, '#gacha'),
    );
    if (isSignedIn()) {
      currRow.append(Object.assign(el('button', 'Sign out', 'lobby-auth-btn'), { onclick: async () => { await logoutAccount(); appGuest = false; render(); } }));
    } else {
      currRow.append(Object.assign(el('button', 'Sign in', 'main lobby-auth-btn'), { onclick: () => { appGuest = false; render(); } }));
    }
    topLobby.append(pBadge, currRow);

    const lobby = el('section', '', 'lobby-grid');
    const rail = el('aside', '', 'lobby-rail');
    const railKeys = ['decks', 'friends', 'collection', 'options'];
    if (isAdmin()) railKeys.push('admin', 'studio');
    for (const k of railKeys) {
      const a = Object.assign(el('a', '', 'rail-btn'), { href: `#${k}`, title: sub[k] });
      const ico = el('span', '', 'rail-ico');
      ico.append(appMakeSvg(appSvgPaths[k] ?? appSvgPaths.options));
      a.append(ico, el('small', screens[k]));
      rail.append(a);
    }

    const stage = el('div', '', `lobby-stage ${feat.element} ${feat.rarity}`);
    const wm = el('div', '', 'lobby-wm');
    wm.append(el('span', `${featPos} / ${characters.length}`), el('b', feat.name));
    const artLayer = dtArt(el('div', '', 'lobby-art'), feat.characterId);
    const stageFoot = el('div', '', 'lobby-stage-foot');
    const stageInfo = el('div', '', 'lobby-stage-info');
    stageInfo.append(
      el('small', `${feat.rarity} · ${feat.element.toUpperCase()} · ${appAnime[feat.anime] ?? feat.anime}`),
      el('strong', feat.name),
    );
    const stageBtns = el('div', '', 'lobby-stage-ctrls');
    const prevBtn = Object.assign(el('button', '◀', 'stage-nav-btn'), {
      title: 'Previous Fighter',
      onclick: e => { e.stopPropagation(); appFeaturedIdx--; render(); },
    });
    const inspectBtn = Object.assign(el('button', 'Inspect', 'stage-inspect-btn'), {
      onclick: e => { e.stopPropagation(); dtShow(feat); },
    });
    const nextBtn = Object.assign(el('button', '▶', 'stage-nav-btn'), {
      title: 'Next Fighter',
      onclick: e => { e.stopPropagation(); appFeaturedIdx++; render(); },
    });
    stageBtns.append(prevBtn, inspectBtn, nextBtn);
    stageFoot.append(stageInfo, stageBtns);
    stage.onclick = () => dtShow(feat);
    stage.append(wm, artLayer, stageFoot);

    const right = el('aside', '', 'lobby-right');
    const logoHdr = el('div', '', 'lobby-logo-box');
    logoHdr.append(appLogoSvg(false));
    const hdr = el('div', '', 'lobby-right-hdr');
    hdr.append(
      el('span', 'TACTICAL COMMAND'),
      el('small', `CAMPAIGN ${Math.min(store.data.cleared, levels.length)}/${levels.length} · FIGHTERS ${ownedCount}/${characters.length}`)
    );

    const mkBanner = (key, tag, title, desc, cls) => {
      const a = Object.assign(el('a', '', `lobby-banner ${cls}`), { href: `#${key}` });
      const txt = el('div', '', 'lobby-btxt');
      txt.append(el('small', tag), el('strong', title), el('span', desc));
      const ico = el('span', '', 'lobby-bico');
      ico.append(appMakeSvg(appSvgPaths[key]));
      a.append(txt, ico);
      return a;
    };

    const fightBanner = mkBanner('offline', 'CHAPTERS 01–14 · DAILY MISSIONS', 'CAMPAIGN FIGHT', sub.offline, 'rose-banner');
    const onlineBanner = mkBanner('online', 'LIVE PVP · 90S TURN CLOCK', 'ONLINE ARENA', sub.online, 'sage-banner');

    const dual = el('div', '', 'lobby-dual');
    const mkDual = (key, title, meta) => {
      const a = Object.assign(el('a', '', 'lobby-tile'), { href: `#${key}` });
      const ico = el('span', '', 'tile-ico');
      ico.append(appMakeSvg(appSvgPaths[key]));
      const txt = el('div');
      txt.append(el('small', meta), el('strong', title));
      a.append(ico, txt);
      return a;
    };
    dual.append(
      mkDual('decks', 'DECKS', deckCount === PROPOSED.deckSize ? 'Squad Ready' : `${deckCount}/${PROPOSED.deckSize} Cards`),
      mkDual('gacha', 'SUMMON', `${store.data.tickets ?? 0}T · ${store.data.goldKeys ?? 0}K`),
    );

    const dock = el('div', '', 'lobby-dock');
    for (const k of ['draft', 'collection', 'profile', 'options']) {
      const a = Object.assign(el('a', '', 'dock-btn'), { href: `#${k}` });
      const ico = el('span', '', 'dock-ico');
      ico.append(appMakeSvg(appSvgPaths[k]));
      a.append(ico, el('span', screens[k]));
      dock.append(a);
    }

    right.append(logoHdr, hdr, fightBanner, onlineBanner, dual, dock);
    lobby.append(rail, stage, right);

    main.replaceChildren(topLobby, lobby, el('h2', `Battle Arenas (${arenas.length} Anime Worlds)`));
  } else {
    main.replaceChildren(el('h1', screens[id]));
  }

  document.querySelectorAll('nav a').forEach(n => n.classList.toggle('here', n.hash === '#' + id));
  const grid = el('div', '', 'grid');
  if (id === 'collection') {
    // Fighters the admin has not revealed yet are left out (unless this player already owns them).
    const roster = characters.filter(c => !isHiddenFor(c, store.data));
    loadVisibility().then(() => { if (grid.isConnected && roster.length !== characters.filter(c => !isHiddenFor(c, store.data)).length) render(); });
    const ownedTotal = roster.filter(c => owns(store.data, c)).length;
    const bar = el('div', '', 'filter-bar'), countLine = el('p', '', 'note');
    const search = Object.assign(el('input'), { placeholder: 'Search fighter…', value: colFilter.q });
    const mkSel = (opts, key) => {
      const s = el('select');
      for (const [v, lbl] of opts) s.append(Object.assign(el('option', lbl), { value: v }));
      s.value = colFilter[key];
      s.onchange = () => { colFilter[key] = s.value; drawCol(); };
      return s;
    };
    const drawCol = () => {
      const q = colFilter.q.trim().toLowerCase();
      const shown = roster.filter(c => {
        const isOwned = owns(store.data, c);
        if (colFilter.own === 'owned' && !isOwned) return false;
        if (colFilter.own === 'locked' && isOwned) return false;
        if (colFilter.rar !== 'all' && c.rarity !== colFilter.rar) return false;
        if (colFilter.elem !== 'all' && c.element !== colFilter.elem) return false;
        if (colFilter.anime !== 'all' && c.anime !== colFilter.anime) return false;
        if (q && !c.name.toLowerCase().includes(q)) return false;
        return true;
      });
      countLine.textContent = `Showing ${shown.length} of ${roster.length} fighters · Owned: ${ownedTotal}/${roster.length}`;
      grid.replaceChildren(...shown.map(c => {
        const d = card(c);
        if (!owns(store.data, c)) {
          d.classList.add('locked');
          d.append(Object.assign(el('span', '\u{1F512}', 'lockico'), { title: 'Locked: get it from the gacha' }));
        }
        return d;
      }));
    };
    search.oninput = () => { colFilter.q = search.value; drawCol(); };
    bar.append(
      search,
      mkSel([['all', 'All Cards'], ['owned', 'Owned Only'], ['locked', 'Locked Only']], 'own'),
      mkSel([['all', 'All Rarities'], ['SSR', 'SSR'], ['SR', 'SR'], ['R', 'R']], 'rar'),
      mkSel([['all', 'All Elements'], ['Aqua', 'Aqua'], ['Inferno', 'Inferno'], ['Terra', 'Terra'], ['Volt', 'Volt']], 'elem'),
      mkSel([['all', 'All Anime'], ...Object.entries(appAnime)], 'anime')
    );
    main.append(bar, countLine);
    drawCol();
  }
  else if (id === 'home') grid.append(...arenas.map(a => {
    const box = dtArt(el('div', '', 'arena-show'), a.id, 'arenas');
    box.append(el('small', appAnime[a.anime] ?? a.anime), el('strong', a.name), el('span', a.text.split(': ')[1] ?? a.text));
    return box;
  }));
  else if (id === 'profile') { const root = el('div'); profileScreen(root); main.append(root); }
  else if (id === 'friends') { const root = el('div'); main.append(root); friendsScreen(root); }
  else if (id === 'offline') { const root = el('div'); battle(root); main.append(root); }
  else if (id === 'rift') { const root = el('div'); riftRunScreen(root); main.append(root); }
  else if (id === 'draft') { const root = el('div'); draftScreen(root); main.append(root); }
  else if (id === 'online') { const root = el('div'); onlineScreen(root); main.append(root); }
  else if (id === 'gacha') { const root = el('div'); gachaScreen(root); main.append(root); }
  else if (id === 'decks') { const root = el('div'); deckScreen(root); main.append(root); }
  else if (id === 'options') { const root = el('div'); artScreen(root); main.append(root); }
  else if (id === 'admin') { const root = el('div'); main.append(root); adminScreen(root); }
  else if (id === 'studio') { const root = el('div'); main.append(root); adminStudioScreen(root); }
  else main.append(el('p', 'Not built yet.'));
  main.append(grid);
  if (!main.querySelector('.bt-root')) envClear();
}

const navEl = document.querySelector('nav');
const navBrand = Object.assign(el('span', '', 'nav-brand'), {
  role: 'button',
  tabIndex: 0,
  title: 'ARKAZIN Home',
  onclick: () => { location.hash = '#home'; },
  onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') location.hash = '#home'; },
});
navBrand.append(appLogoSvg(true));
navEl.append(navBrand, ...Object.entries(screens).map(([k, v]) => {
  const a = Object.assign(el('a', v), { href: `#${k}` });
  if (k === 'admin' || k === 'studio') { a.dataset.adminLink = 'true'; a.style.display = 'none'; }
  return a;
}));
const musicBtn = el('button', sfxMusicMuted() ? 'Music: Off' : 'Music: On', 'nav-sfx');
musicBtn.style.marginLeft = 'auto';
musicBtn.onclick = () => { musicBtn.textContent = sfxMusicToggle() ? 'Music: Off' : 'Music: On'; };
const sfxBtn = el('button', sfxMuted() ? 'Sound: Off' : 'Sound: On', 'nav-sfx');
sfxBtn.style.marginLeft = '6px';
sfxBtn.onclick = () => { sfxBtn.textContent = sfxToggle() ? 'Sound: Off' : 'Sound: On'; };
navEl.append(musicBtn, sfxBtn);
loadVisibility();
addEventListener('hashchange', render); render();
sfxLoadVoiceMap();
syncAccount().then(() => { appChecked = true; render(); });
