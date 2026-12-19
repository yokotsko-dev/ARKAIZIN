// Online mode screen: create / join a private room, pick deck + arena, then fight through the server.
// The server decides everything; this file only sends commands and shows what the server returns.
// Names start with "ol" because build.py puts all files in one scope.
import { PROPOSED } from '../engine/config.js';
import { characters, arenas } from '../data/sample.js';
import { chosenDeck } from '../engine/deck.js';
import { describe } from '../engine/events.js';
import { store, authState, isSignedIn } from './save.js';
import { battleOnline, feedOnline, noteOnline } from './battle.js';
import { dtCard, dtShow } from './detail.js';
import { sfxPlay } from './sfx.js';

const olEl = (tag, text = '', cls = '', onclick = null) => Object.assign(document.createElement(tag), { textContent: text, className: cls, onclick });
const olKey = 'room'; // sessionStorage: survives a page reload (reconnect) but each browser tab is its own player
const olLoad = () => { try { return JSON.parse(sessionStorage.getItem(olKey)); } catch { return null; } };
const olSave = v => { try { v ? sessionStorage.setItem(olKey, JSON.stringify(v)) : sessionStorage.removeItem(olKey); } catch { /* private mode */ } };
async function olApi(path, body) {
  const res = await fetch('/api/room/' + path, body ? { method: 'POST', body: JSON.stringify(body) } : undefined).catch(() => { throw new Error('Cannot reach the server. Is it running (npm start)?'); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Server error'), { status: res.status });
  return data;
}
const olReasons = { core: '', disconnect: ' (opponent disconnected)', concede: ' (a player gave up)' };
const olSec = ms => Math.max(0, Math.ceil((ms ?? 0) / 1000));

export function onlineScreen(root, opts = {}) {
  let ses = olLoad(), box = null, bar = null, state = null, busy = false, shown = '', pickArena = null, error = '', syncedAt = Date.now();
  const view = () => root.isConnected && root;

  const menu = () => {
    clearTimeout(timer); clearInterval(tick);
    const code = olEl('input'); code.placeholder = 'ROOM CODE'; code.maxLength = 5; code.style.cssText = 'text-transform:uppercase;font-size:24px;width:7em;text-align:center';
    const go = async (fn, expectDraft = false) => {
      try {
        const res = await fn();
        if (expectDraft && res.mode !== 'draft') {
          throw new Error('The game server is still running the old version. Close the old start.bat window and run start.bat again!');
        }
        ses = res; olSave(ses); error = ''; start();
      } catch (e) { error = e.message; menu(); }
    };
    const actions = olEl('div', '', 'pulls');
    if (opts.draftOnly) {
      actions.append(
        olEl('button', 'Create Draft room (Online 2-Card Draft)', 'main', () => go(() => olApi('create', { mode: 'draft', ...(isSignedIn() ? { authToken: authState.token } : {}) }), true))
      );
    } else {
      actions.append(
        olEl('button', 'Create room (Your Deck)', 'main', () => go(() => olApi('create', { mode: 'standard', ...(isSignedIn() ? { authToken: authState.token } : {}) }))),
        olEl('button', 'Create Draft room (2-Card Draft)', 'on', () => go(() => olApi('create', { mode: 'draft', ...(isSignedIn() ? { authToken: authState.token } : {}) }), true))
      );
    }
    root.replaceChildren(
      olEl('p', opts.draftOnly
        ? 'Online Twin-Pick Draft: play with a friend! Take turns choosing 1 of 2 random cards (sending the other to your opponent), then battle.'
        : 'Play a friend in a private room (Your Deck or Twin-Pick Draft). Both of you need the game server reachable.'),
      actions,
      olEl('h2', 'Join with a code'), code, olEl('button', 'Join', '', () => go(() => olApi('join', { code: code.value, ...(isSignedIn() ? { authToken: authState.token } : {}) }))));
    if (error) root.append(olEl('p', error, 'note'));
  };

  const leave = async () => {
    if (state && state.phase !== 'over') await olApi('concede', { token: ses.token }).catch(() => {});
    olSave(null); ses = null; state = null; box = null; bar = null; shown = ''; pickArena = null; menu();
  };

  const waiting = () => {
    const copy = olEl('button', 'Copy Code', 'on', async () => {
      try { await navigator.clipboard?.writeText(state.code); copy.textContent = 'Copied!'; setTimeout(() => { if (copy.isConnected) copy.textContent = 'Copy Code'; }, 1500); }
      catch { copy.textContent = state.code; }
    });
    const inviteText = `${location.origin}/#${state.mode === 'draft' ? 'draft' : 'online'} (Room Code: ${state.code})`;
    const copyLink = olEl('button', 'Copy Invite Link', 'main', async () => {
      try { await navigator.clipboard?.writeText(inviteText); copyLink.textContent = 'Link Copied!'; setTimeout(() => { if (copyLink.isConnected) copyLink.textContent = 'Copy Invite Link'; }, 1500); }
      catch { prompt('Send this invite to your friend:', inviteText); }
    });
    const row = olEl('div', '', 'pulls');
    row.append(copyLink, copy, olEl('button', 'Cancel', '', leave));
    const invitePanel = olEl('section', '', 'prep profile-panel');
    invitePanel.append(olEl('h3', 'Invite a Friend'));
    if (isSignedIn()) {
      const select = document.createElement('select');
      select.append(new Option('Loading friends…', ''));
      const send = olEl('button', 'Send Game Invite', 'main'); send.disabled = true;
      const inviteNote = olEl('p', '', 'note');
      invitePanel.append(select, send, inviteNote);
      fetch('/api/friends/list', { headers: { authorization: `Bearer ${authState.token}` } })
        .then(r => r.json().then(d => { if (!r.ok) throw new Error(d.error || 'Could not load friends.'); return d; }))
        .then(d => {
          select.replaceChildren(new Option('Choose a friend…', ''));
          for (const friend of d.friends ?? []) select.append(new Option(`${friend.playerName} · ${friend.playerId}`, friend.playerId));
          send.disabled = !(d.friends ?? []).length;
          if (!(d.friends ?? []).length) inviteNote.textContent = 'Add friends first from the Friends page.';
        }).catch(e => { select.replaceChildren(new Option('Friends unavailable', '')); inviteNote.textContent = e.message; });
      send.onclick = async () => {
        if (!select.value) { inviteNote.textContent = 'Choose a friend first.'; return; }
        send.disabled = true;
        try {
          const res = await fetch('/api/friends/invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: authState.token, playerId: select.value, roomCode: state.code, roomToken: ses.token, mode: state.mode }) });
          const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Invitation failed.');
          inviteNote.textContent = 'Invitation sent! It expires in 5 minutes.';
        } catch (e) { inviteNote.textContent = e.message; }
        finally { send.disabled = false; }
      };
    } else invitePanel.append(olEl('p', 'Sign in with Google to invite friends directly.', 'note'));
    root.replaceChildren(
      olEl('h2', state.mode === 'draft' ? 'Draft Room code' : 'Room code'),
      olEl('div', state.code, 'ol-code'),
      olEl('p', `Host: ${state.youPlayer?.playerName ?? 'Guest'}${state.youPlayer?.playerId ? ` · ${state.youPlayer.playerId}` : ''}`),
      olEl('p', 'Send this code to your friend. Waiting for them to join…'),
      invitePanel, row
    );
  };

  const olDeckBox = (title, list, cls) => {
    const col = olEl('div', '', `draft-col ${cls}`);
    col.append(olEl('h3', `${title} (${list.length} / ${PROPOSED.deckSize})`));
    if (!list.length) { col.append(olEl('p', 'No cards yet.', 'note')); return col; }
    const chips = olEl('div', '', 'draft-chips');
    for (const c of list) chips.append(olEl('button', `${c.name} (${c.rarity})`, `draft-chip ${c.element} ${c.rarity}`, () => dtShow(c)));
    col.append(chips);
    return col;
  };

  const draftPhase = () => {
    const d = state.draft;
    const graceNote = !state.opponentOnline && state.graceLeftMs !== null ? ` (forfeits in ${olSec(state.graceLeftMs)}s)` : '';
    const hdr = olEl('div', '', 'pve-bar');
    hdr.append(
      olEl('span', `Draft Room ${state.code}`),
      olEl('span', `Round ${d.round + 1} of ${d.size}`),
      olEl('span', state.opponentOnline ? 'Opponent online' : `Opponent offline${graceNote}`),
      olEl('button', 'Leave', '', leave)
    );
    root.replaceChildren(hdr);
    if (d.lastPick) {
      const lp = d.lastPick;
      const msg = lp.byYou
        ? `Last pick: you chose ${lp.chosen.name} (${lp.chosen.rarity}) — sent ${lp.other.name} (${lp.other.rarity}) to opponent.`
        : `Opponent's pick: chose ${lp.chosen.name} (${lp.chosen.rarity}) — sent ${lp.other.name} (${lp.other.rarity}) to you!`;
      const recap = olEl('div', '', 'draft-recap');
      recap.append(olEl('p', msg, 'note'));
      root.append(recap);
    }
    if (d.pair) {
      root.append(olEl('h2', d.yourTurn
        ? 'Your Turn — Pick 1 card for your deck (the other goes to opponent)'
        : 'Opponent Turn — Waiting for opponent to pick 1 of these 2 cards…'));
      const wrap = olEl('div', '', 'draft-pair');
      d.pair.forEach((c, idx) => {
        const slot = olEl('div', '', 'draft-slot');
        slot.append(dtCard(c), olEl('p', `${c.rarity} · ${c.element} · HP ${c.hp} · ATK ${c.atk}`, 'note'));
        if (d.yourTurn) {
          slot.append(olEl('button', `Pick ${c.name}`, 'main', async () => {
            if (busy) return;
            busy = true;
            try {
              const r = await olApi('draft', { token: ses.token, index: idx });
              sfxPlay('play');
              error = '';
              ingest(r);
            } catch (e) { error = e.message; draftPhase(); }
            finally { busy = false; }
          }));
        }
        wrap.append(slot);
      });
      root.append(wrap);
    }
    if (error) root.append(olEl('p', error, 'note'));
    const decks = olEl('div', '', 'draft-decks');
    decks.append(olDeckBox('Your Drafted Deck', d.yourDeck, 'mine'), olDeckBox('Opponent Drafted Deck', d.opponentDeck, 'enemy'));
    root.append(decks);
  };

  const setup = () => {
    const isDraft = state.mode === 'draft';
    const deck = isDraft ? (state.draft?.yourDeck ?? []) : chosenDeck(store.data, characters);
    pickArena ??= state.you.arena;
    const ok = deck.length === PROPOSED.deckSize;
    const ready = olEl('button', state.you.ready ? 'Change choice' : 'Ready', 'main', async () => {
      if (!pickArena) { error = 'Choose an arena first.'; return setup(); }
      try {
        await olApi('setup', {
          token: ses.token,
          arena: pickArena,
          ...(isDraft ? {} : { deck: deck.map(c => c.characterId), ...(isSignedIn() ? { authToken: authState.token } : {}) }),
        });
        error = '';
        poll(true);
      } catch (e) { error = e.message; setup(); }
    });
    ready.disabled = !ok;
    const grid = olEl('div', '', 'grid');
    grid.append(...arenas.map(a => {
      const taken = state.opponent.arena === a.id;
      const b = olEl('button', '', `arena-pick${pickArena === a.id ? ' on' : ''}`, () => { pickArena = a.id; setup(); });
      b.style.backgroundImage = 'linear-gradient(transparent 45%,#000c),' + ['png', 'jpg', 'webp'].map(x => `url(assets/arenas/${a.id}.${x})`).join();
      b.append(olEl('small', a.anime.toUpperCase()), olEl('strong', a.name), olEl('span', a.text));
      b.disabled = taken;
      if (taken) b.title = 'The other player chose this one';
      return b;
    }));
    const graceNote = !state.opponentOnline && state.graceLeftMs !== null ? ` (forfeits in ${olSec(state.graceLeftMs)}s)` : '';
    root.replaceChildren(olEl('h2', `${isDraft ? 'Draft ' : ''}Room ${state.code}`),
      olEl('p', `You: ${state.youPlayer?.playerName ?? 'Guest'}${state.youPlayer?.playerId ? ` · ${state.youPlayer.playerId}` : ''}  |  Opponent: ${state.opponentPlayer?.playerName ?? 'Waiting for player'}${state.opponentPlayer?.playerId ? ` · ${state.opponentPlayer.playerId}` : ''}`, 'note'),
      olEl('p', state.opponentOnline ? (state.opponent.ready ? 'Opponent is ready.' : 'Opponent is choosing…') : `Opponent is not connected right now${graceNote}.`),
      olEl('p', ok
        ? (isDraft
          ? `Draft complete! Your drafted deck (${deck.length}): ${deck.map(c => c.name).join(', ')}.`
          : `Your deck (${deck.length}): ${deck.map(c => c.name).join(', ')}. Change it on the Decks screen before you press Ready.`)
        : `You own ${deck.length} of ${PROPOSED.deckSize} needed fighters. Pull cards in Gacha first!`, 'note'),
      ...(!ok && !isDraft ? [olEl('button', `Open Gacha (${store.data.tickets} tickets)`, 'main', () => { location.hash = '#gacha'; })] : []),
      olEl('h2', 'Choose your arena (the other player picks a different one, the third is random)'), grid, ready,
      olEl('button', 'Leave', '', leave));
    if (state.you.ready) root.append(olEl('p', 'You are ready. Waiting for the other player…', 'note'));
    if (error) root.append(olEl('p', error, 'note'));
  };

  let lastBeep = null;
  const dropClock = () => document.getElementById('turn-clock')?.remove();
  function showClock(left) {
    let c = document.getElementById('turn-clock');
    if (!c) { c = olEl('div'); c.id = 'turn-clock'; c.append(olEl('span'), olEl('b')); document.body.append(c); }
    const mine = ses?.view?.turn === 0;
    c.firstChild.textContent = mine ? 'Your turn' : 'Enemy turn';
    c.lastChild.textContent = `${left}s`;
    c.className = !mine ? 'foe' : left <= 10 ? 'now' : left <= 25 ? 'soon' : '';
    if (mine && left > 0 && (left <= 10 || left === 25) && left !== lastBeep) { lastBeep = left; sfxPlay('tick'); }
  }
  function updateBar() {
    if (!bar || !bar.isConnected || !state) return dropClock();
    const elapsed = Date.now() - syncedAt;
    const parts = [`Room ${state.code}`, `${state.youPlayer?.playerName ?? 'You'} vs ${state.opponentPlayer?.playerName ?? 'Opponent'}`];
    if (state.phase === 'battle' && state.turnLeftMs !== null) {
      const left = olSec(state.turnLeftMs - elapsed);
      parts.push(`Turn timer: ${left}s`);
      showClock(left);
      bar.classList.toggle('warn', left <= 20);
    } else { bar.classList.remove('warn'); dropClock(); }
    if (state.phase !== 'over') {
      if (state.opponentOnline) parts.push('Opponent online');
      else if (state.graceLeftMs !== null) parts.push(`Opponent offline — forfeits in ${olSec(state.graceLeftMs - elapsed)}s`);
      else parts.push('Opponent offline');
    } else if (state.rematch?.you && !state.rematch?.opponent) {
      parts.push('Rematch requested — waiting for opponent');
    } else if (state.rematch?.opponent && !state.rematch?.you) {
      parts.push('Opponent wants a rematch!');
    }
    bar.textContent = parts.join('  ·  ');
  }

  // Everything the battle screen needs from this file.
  const session = {
    get view() { return ses.view; },
    envSeed: () => `${state?.code ?? ses?.code ?? 'online'}:${(ses?.view?.arenas ?? []).map(a => a.id).join(',')}`,
    send(cmd) {
      if (busy) return; busy = true;
      olApi('cmd', { token: ses.token, cmd, since: ses.version }).then(ingest).catch(e => noteOnline(box, e.message)).finally(() => { busy = false; });
    },
    concede() { olApi('concede', { token: ses.token }).then(ingest).catch(e => noteOnline(box, e.message)); },
    rematch() { olApi('rematch', { token: ses.token }).then(ingest).catch(e => noteOnline(box, e.message)); },
    rematchState: () => state?.rematch ?? { you: false, opponent: false },
    canRematch: () => state?.phase === 'over' && (state?.reason !== 'disconnect' || state?.opponentOnline),
    leave,
    info: () => {
      if (state?.opponentOnline !== false) return '';
      const s = state.graceLeftMs !== null ? ` (${olSec(state.graceLeftMs - (Date.now() - syncedAt))}s until forfeit)` : '';
      return ` (opponent is disconnected${s})`;
    },
    reason: () => olReasons[state?.reason] ?? '',
  };

  function ingest(r) {
    state = r; syncedAt = Date.now();
    if (r.phase === 'lobby') { box = null; bar = null; return key(`lobby|${r.mode}`) && waiting(); }
    if (r.phase === 'draft' && r.draft) {
      if (box) { box = null; bar = null; pickArena = null; ses.version = -1; ses.view = null; }
      return key(`draft|${r.draft.round}|${r.opponentOnline}|${r.graceLeftMs !== null ? olSec(r.graceLeftMs) : ''}`) && draftPhase();
    }
    if (r.phase === 'setup' || (r.phase === 'over' && !r.view)) {
      if (box) { box = null; bar = null; pickArena = null; ses.version = -1; ses.view = null; }
      if (r.phase === 'over') { olSave(null); root.replaceChildren(olEl('p', `The room was closed${olReasons[r.reason] ?? ''}.`), olEl('button', 'Back', '', () => { ses = null; state = null; menu(); })); return; }
      return key(`setup|${r.you.ready}|${r.opponent.ready}|${r.opponent.arena}|${r.opponentOnline}|${r.graceLeftMs !== null ? olSec(r.graceLeftMs) : ''}`) && setup();
    }
    // battle or over, with a view
    if (!box || !box.isConnected) {
      ses.view = r.view; ses.version = r.version; shown = `b${r.opponentOnline}|${r.rematch?.you}|${r.rematch?.opponent}`;
      bar = olEl('div', '', 'ol-bar'); box = olEl('div'); root.replaceChildren(bar, box);
      updateBar();
      return battleOnline(box, session);
    }
    updateBar();
    const bKey = `b${r.opponentOnline}|${r.rematch?.you}|${r.rematch?.opponent}|${r.phase}`;
    if (r.version > ses.version) {
      const n = r.version - ses.version, mine = r.frames.length >= n ? r.frames.slice(r.frames.length - n) : [];
      let prev = ses.view; const steps = [];
      for (const f of mine) { if (f.cmd.type !== 'over' && f.cmd.type !== 'start') { const d = describe(prev, f.cmd, f.view); if (!d.quiet) steps.push(d); } prev = f.view; }
      ses.view = r.view; ses.version = r.version;
      feedOnline(box, steps, r.view);
    } else if (shown !== bKey) noteOnline(box, '');
    shown = bKey;
  }
  // Redraw lobby/setup screens only when something they show changed.
  function key(k) { if (shown === k) return false; shown = k; return true; }

  async function poll(once = false) {
    if (!view() || !ses) return;
    try { ingest(await olApi(`state?token=${ses.token}&since=${ses.version ?? -1}`)); }
    catch (e) { if (e.status === 400) { olSave(null); ses = null; state = null; box = null; bar = null; error = 'That room has expired.'; return menu(); } }
    if (!once) timer = setTimeout(poll, 1000);
  }
  let timer = null, tick = null;
  function start() {
    clearTimeout(timer); clearInterval(tick); shown = '';
    tick = setInterval(() => { if (!view()) { clearInterval(tick); dropClock(); return; } updateBar(); }, 1000);
    setTimeout(poll, 0);
  }

  if (ses) start(); else menu();
}
