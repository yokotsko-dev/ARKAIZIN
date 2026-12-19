// Admin Animation Studio — Isolated 2D Combat VFX & Animation Testing Mode.
// Strictly admin-only (verified against the server via syncAdminConfig).
// Operates purely on isolated mock frames; never touches live matches, saves, or accounts.

import { characters } from '../data/sample.js';
import { isSignedIn, isAdmin, syncAdminConfig } from './save.js';
import { cardFace } from './cardface.js';
import { dtArt, dtShow, dtEffects } from './detail.js';
import { fxBindRoot, fxSnapshot, fxPlay, fxCancelAll, fxReset, fxSetPlayback } from './fx/fx.js';
import { vfxCancel, vfxOnIdle, vfxGetPlayback } from './fx/vfx.js';
import { sfxPlay, sfxPlayVoice, sfxMuted } from './sfx.js';
import { getCharacterAnimations, CUSTOM_VFX_CHARACTER_IDS } from './studioCatalog.js';

const ANIME_LABELS = {
  jjk: 'Jujutsu Kaisen',
  aot: 'Attack on Titan',
  bleach: 'Bleach',
  naruto: 'Naruto',
  ds: 'Demon Slayer',
  csm: 'Chainsaw Man',
  sl: 'Solo Leveling',
  gachiakuta: 'Gachiakuta',
  kaiju8: 'Kaiju No. 8',
  mha: 'My Hero Academia',
  frieren: 'Frieren',
};

const SPEED_PRESETS = [
  { label: '0.25× Slow-Mo', value: 0.25 },
  { label: '0.5×', value: 0.5 },
  { label: '1.0×', value: 1 },
  { label: '1.5×', value: 1.5 },
  { label: '2.0×', value: 2 },
];

const LAYER_MODES = [
  { id: 'all', label: 'All Layers (Combined)' },
  { id: 'cel', label: 'Cel Sprites' },
  { id: 'procedural', label: 'Procedural 2D' },
  { id: 'gpu', label: 'WebGL Shaders' },
  { id: 'direction', label: 'Camera & Direction' },
];

const h = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n[k] = v;
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return n;
};

const portrait = (id, name, cls = 'studio-portrait') => {
  const img = h('img', { class: cls, src: `/assets/characters/${id}.jpg`, alt: name, loading: 'lazy' });
  img.onerror = () => {
    const ph = h('span', {
      class: `${cls} missing`,
      text: name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(),
    });
    img.replaceWith(ph);
  };
  return img;
};

// Server-verified authorization gate (can also be unit-tested with injected checks).
export async function verifyAdminStudioAccess({
  signedIn = isSignedIn,
  admin = isAdmin,
  verifyServer = syncAdminConfig,
} = {}) {
  if (!signedIn()) throw new Error('Sign in with an authorized administrator Google account.');
  if (!admin()) throw new Error('Admin access required.');
  await verifyServer();
  return true;
}

function playFrameSfx(frame) {
  if (!frame || sfxMuted()) return;
  if (frame.actorCharId) {
    if (frame.kind === 'play') sfxPlayVoice(frame.actorCharId, 'enter');
    else if (frame.kind === 'attack') sfxPlayVoice(frame.actorCharId, 'attack');
    else if (frame.kind === 'defend') sfxPlayVoice(frame.actorCharId, 'defend');
  }
  const allFx = Object.values(frame.fx ?? {}).flat();
  if (frame.transforms?.length) sfxPlay('transform');
  if (frame.core?.some(x => x > 0)) return sfxPlay('core');
  if (allFx.some(x => x.kind === 'ko')) return sfxPlay('ko');
  if (frame.kind === 'attack' || allFx.some(x => x.kind === 'hurt')) return sfxPlay('attack', frame.element);
  if (frame.kind === 'defend' || allFx.some(x => x.kind === 'buff')) return sfxPlay('defend');
  if (frame.kind === 'move' || frame.text?.includes('moves')) return sfxPlay('move');
  if (frame.kind === 'play' || frame.text?.includes('plays')) return sfxPlay('play');
  if (allFx.some(x => x.kind === 'heal')) return sfxPlay('heal');
  if (allFx.some(x => x.kind === 'debuff')) return sfxPlay('debuff');
}

export async function adminStudioScreen(root) {
  root.className = 'studio-root';
  root.replaceChildren(
    h('div', { class: 'studio-gate' },
      h('h2', { text: 'Admin Animation Studio' }),
      h('p', { class: 'note', text: 'Verifying administrator permissions…' }))
  );

  try {
    await verifyAdminStudioAccess();
  } catch (e) {
    root.replaceChildren(
      h('div', { class: 'studio-gate error' },
        h('h2', { text: 'Administrator Access Required' }),
        h('p', { class: 'note', text: e?.message ?? 'Admin access required.' }),
        h('div', { class: 'studio-gate-actions' },
          h('button', { type: 'button', class: 'main', text: 'Return Home', onclick: () => { location.hash = '#home'; } })))
    );
    return;
  }

  if (!root.isConnected) return;

  // Activate isolated 2D battlefield visual theme cleanly without touching battle.js
  root.className = 'studio-root bt-root';

  const sortedChars = [...characters].sort((a, b) =>
    Number(CUSTOM_VFX_CHARACTER_IDS.has(b.characterId)) - Number(CUSTOM_VFX_CHARACTER_IDS.has(a.characterId))
    || a.name.localeCompare(b.name)
  );

  const S = {
    char: sortedChars[0],
    catalog: getCharacterAnimations(sortedChars[0]),
    anim: null,
    filter: { q: '', elem: 'all', rar: 'all', tier: 'all' },
    speed: 1,
    paused: false,
    loop: false,
    playing: false,
    audio: false,
    layer: 'all',
    seq: null,
    loopTimer: null,
    settleTimer: null,
    disposed: false,
  };
  S.anim = S.catalog.categories.find(c => c.items.length)?.items[0] ?? null;

  // ---------- DOM Skeleton ----------
  const headerCharBadge = h('div', { class: 'studio-header-char' });
  const audioBtn = h('button', {
    type: 'button',
    class: 'studio-util-btn',
    text: '🔇 Audio: Off',
    title: 'Toggle preview SFX & character voice playback',
    onclick: () => {
      S.audio = !S.audio;
      audioBtn.textContent = S.audio ? '🔊 Audio: On' : '🔇 Audio: Off';
      audioBtn.classList.toggle('on', S.audio);
    },
  });
  const topBar = h('header', { class: 'studio-top' },
    h('div', { class: 'studio-brand' },
      h('span', { class: 'studio-kicker', text: 'ARKAZIN // ADMIN' }),
      h('strong', { text: 'Animation Studio' }),
      h('span', { class: 'studio-iso-pill', title: 'Isolated mock preview — does not alter real matches or accounts', text: 'ISOLATED PREVIEW' })),
    headerCharBadge,
    h('div', { class: 'studio-top-actions' },
      audioBtn,
      h('button', { type: 'button', class: 'studio-util-btn', text: '← Admin Panel', onclick: () => { cleanup(); location.hash = '#admin'; } }),
      h('button', { type: 'button', class: 'studio-util-btn', text: 'Exit to Lobby', onclick: () => { cleanup(); location.hash = '#home'; } })));

  // Left: Searchable Character Roster
  const searchInput = h('input', {
    type: 'search',
    class: 'studio-search',
    placeholder: 'Search fighter, anime, ID…',
    'aria-label': 'Search characters',
    oninput: () => { S.filter.q = searchInput.value; drawRoster(); },
  });
  const mkFilterSel = (key, opts) => {
    const sel = h('select', {
      class: 'studio-select',
      onchange: () => { S.filter[key] = sel.value; drawRoster(); },
    }, opts.map(([v, l]) => h('option', { value: v, text: l })));
    return sel;
  };
  const elemSel = mkFilterSel('elem', [['all', 'All Elements'], ['Aqua', 'Aqua'], ['Inferno', 'Inferno'], ['Terra', 'Terra'], ['Volt', 'Volt']]);
  const rarSel = mkFilterSel('rar', [['all', 'All Rarities'], ['SSR', 'SSR'], ['SR', 'SR'], ['R', 'R']]);
  const tierSel = mkFilterSel('tier', [['all', 'All VFX'], ['custom', `Custom VFX (${CUSTOM_VFX_CHARACTER_IDS.size})`], ['elemental', 'Elemental VFX']]);
  const rosterCount = h('div', { class: 'studio-roster-count' });
  const rosterList = h('div', { class: 'studio-roster-list', role: 'listbox', 'aria-label': 'Character roster' });

  const rosterCol = h('aside', { class: 'studio-roster' },
    h('div', { class: 'studio-panel-hdr' },
      h('h3', { text: 'Roster' }),
      rosterCount),
    h('div', { class: 'studio-roster-filters' },
      searchInput,
      h('div', { class: 'studio-filter-row' }, elemSel, rarSel, tierSel)),
    rosterList);

  // Center: 2D Preview Stage + Playback Controls
  const stageRoot = h('div', { class: 'studio-stage bt-stage' });
  fxBindRoot(stageRoot);

  const readoutTitle = h('strong', { class: 'studio-readout-title' });
  const readoutBadge = h('span', { class: 'studio-readout-badge' });
  const readoutState = h('span', { class: 'studio-readout-state', text: 'Idle' });
  const readoutLog = h('p', { class: 'studio-readout-log', text: 'Select any animation to preview it on the 2D stage.' });
  const readoutBar = h('div', { class: 'studio-readout' },
    h('div', { class: 'studio-readout-top' }, readoutTitle, readoutBadge, readoutState),
    readoutLog);

  const playBtn = h('button', { type: 'button', class: 'main studio-ctrl-btn', text: '▶ Play', onclick: () => playSelected() });
  const pauseBtn = h('button', { type: 'button', class: 'studio-ctrl-btn', text: '⏸ Pause', onclick: () => togglePause() });
  const replayBtn = h('button', { type: 'button', class: 'studio-ctrl-btn', text: '↻ Replay', onclick: () => playSelected() });
  const stopBtn = h('button', { type: 'button', class: 'studio-ctrl-btn', text: '■ Stop', onclick: () => stopPreview() });
  const loopBtn = h('button', { type: 'button', class: 'studio-ctrl-btn', text: '🔁 Loop: Off', onclick: () => toggleLoop() });
  const resetBtn = h('button', { type: 'button', class: 'studio-ctrl-btn', text: '⟲ Reset', onclick: () => resetPreview() });

  const speedReadout = h('b', { class: 'studio-speed-val', text: '1.00×' });
  const speedSlider = h('input', {
    type: 'range',
    class: 'studio-speed-slider',
    min: '0.1',
    max: '2',
    step: '0.05',
    value: '1',
    'aria-label': 'Animation speed',
    oninput: () => setSpeed(Number(speedSlider.value)),
  });
  const presetBtns = SPEED_PRESETS.map(p => h('button', {
    type: 'button',
    class: `studio-preset-btn${p.value === 1 ? ' on' : ''}`,
    text: p.label,
    onclick: () => setSpeed(p.value),
  }));

  const layerBtns = LAYER_MODES.map(m => h('button', {
    type: 'button',
    class: `studio-layer-btn${m.id === 'all' ? ' on' : ''}`,
    text: m.label,
    onclick: () => {
      S.layer = m.id;
      updateControlsUI();
      playSelected();
    },
  }));
  const layerRow = h('div', { class: 'studio-layer-row', hidden: true },
    h('span', { class: 'studio-speed-lbl', text: 'Hybrid Layer:' }),
    ...layerBtns);

  const controlsBar = h('div', { class: 'studio-controls' },
    h('div', { class: 'studio-ctrl-row' },
      playBtn, pauseBtn, replayBtn, stopBtn, loopBtn, resetBtn),
    layerRow,
    h('div', { class: 'studio-speed-row' },
      h('span', { class: 'studio-speed-lbl', text: 'Speed:' }),
      ...presetBtns,
      speedSlider,
      speedReadout));

  const stageCol = h('section', { class: 'studio-stage-col' },
    stageRoot,
    readoutBar,
    controlsBar);

  // Right: Character Info & Supported Animations
  const charMetaBox = h('div', { class: 'studio-char-meta' });
  const animListBox = h('div', { class: 'studio-anim-groups' });
  const animCol = h('aside', { class: 'studio-anims' },
    charMetaBox,
    animListBox);

  const workspace = h('div', { class: 'studio-workspace' }, rosterCol, stageCol, animCol);
  root.replaceChildren(topBar, workspace);

  // ---------- Stage DOM Builder (reuses battle.js card/arena/bar markup) ----------
  function renderBoard(state, frame = null) {
    const [me, foe] = state.players;
    const foeBar = h('div', { class: 'bar foe' },
      h('small', { text: `Enemy Core ${foe.core}` }),
      h('i', { style: `width:${Math.max(0, Math.min(100, foe.core))}%` }));
    const meBar = h('div', { class: 'bar me' },
      h('small', { text: `Your Core ${me.core}` }),
      h('i', { style: `width:${Math.max(0, Math.min(100, me.core))}%` }));

    if (frame) {
      [1, 0].forEach(i => {
        if (frame.core?.[i] > 0) {
          const bar = i ? foeBar : meBar;
          bar.classList.add('struck', 'core-hit');
          bar.append(h('span', { class: 'core-pop', text: `-${frame.core[i]}` }));
        }
      });
    }

    const hud = h('div', { class: 'studio-cores' }, foeBar, meBar);

    const animateUnit = (node, u) => {
      if (!frame) return node;
      const list = frame.fx?.[u.uid] ?? [];
      const isTransform = frame.transforms?.includes(u.uid);
      if (u.uid === frame.actor) {
        node.classList.add('acting');
        if (frame.kind === 'core') node.classList.add('core-strike');
        if (frame.kind === 'defend') {
          node.classList.add('shielding');
          node.append(h('i', { class: 'shield-aura' }));
        }
        if (frame.kind === 'play') {
          node.classList.add('entering');
          node.append(h('i', { class: 'spawn-ring' }));
        }
        if (frame.kind === 'move') node.classList.add('moving');
        if (frame.element) node.classList.add(`fx-${frame.element}`);
      } else if (list.some(f => f.kind === 'move' && f.text === 'Enters')) {
        node.classList.add('entering');
        node.append(h('i', { class: 'spawn-ring' }));
      } else if (list.some(f => f.kind === 'move')) {
        node.classList.add('moving');
      }
      if (isTransform) {
        node.classList.add('transforming');
        node.append(h('i', { class: 'awakening-aura' }));
      }
      if (u.uid === frame.target || list.some(f => f.kind === 'hurt')) {
        node.classList.add('struck');
        if (frame.kind === 'attack') node.append(h('i', { class: 'slash' }));
        if (frame.element) node.classList.add(`hit-${frame.element}`);
      }
      if (list.some(f => f.kind === 'heal') && !isTransform) node.classList.add('healing');
      if (list.some(f => f.kind === 'debuff')) node.classList.add('debuffed');
      if (list.some(f => f.kind === 'ko')) node.classList.add('dying');
      list.forEach((f, i) => node.append(h('span', {
        class: `pop ${f.kind}`,
        text: f.text,
        style: `top:${26 + i * 20}%`,
      })));
      return node;
    };

    const renderUnit = (u, mine) => {
      const wrap = h('div', { class: `unit-cell ${mine ? 'mine' : 'enemy'}` });
      wrap.dataset.uid = u.uid;
      const cardBtn = dtArt(h('button', {
        type: 'button',
        class: `card ${u.element}${u.characterId === S.char.characterId && mine ? ' on' : ''}`,
        onclick: () => dtShow(u, state.arenas),
      }), u.characterId, 'characters');
      cardBtn.dataset.uid = u.uid;
      cardBtn.dataset.charId = u.characterId;
      cardFace(cardBtn, u, { minimal: true });
      const st = h('span', { class: 'st' });
      if (u.defending) st.append(h('b', { class: 'guard', text: '\u26E8' }));
      if (u.home && state.arenas[u.arena]?.anime === u.anime) st.append(h('b', { class: 'home', text: '\u2302' }));
      if (st.childNodes.length) cardBtn.append(st);
      cardBtn.classList.add(mine ? 'mine' : 'enemy');
      animateUnit(cardBtn, u);

      const topRow = h('div', { class: 'unit-row' }, h('span', { class: 'unit-name', text: u.name }));
      const fxs = dtEffects(u, state.arenas).filter(e => e.good !== null);
      if (fxs.length) topRow.append(h('span', { class: 'fx-ico', text: fxs.map(e => (e.good ? '▲' : '▼')).join('') }));
      const hp = h('span', { class: 'hp' }, h('i', { style: `width:${Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100))}%` }));
      const meta = h('div', { class: 'unit-meta', onclick: () => cardBtn.click() }, topRow, hp);
      wrap.append(cardBtn, meta);
      return wrap;
    };

    const field = h('div', { class: 'field studio-field' });
    // Show 2 arenas cleanly (Arena 0 = Home Arena, Arena 1 = Adjacent Arena for cross-arena abilities & swaps)
    state.arenas.slice(0, 2).forEach((a, i) => {
      const box = dtArt(h('section', { class: 'arena' },
        h('div', { class: 'arena-hdr', title: a.text },
          h('strong', { text: `${a.name} `, },
            h('span', { class: 'as', 'data-s': i === 0 ? 'Home Stage' : 'Adjacent Arena' })),
          h('small', { text: a.text })),
        h('div', { class: 'units' }),
        h('hr'),
        h('div', { class: 'units' })), a.id, 'arenas');
      box.dataset.arena = i;
      const [fu, mu] = box.querySelectorAll('.units');
      const fill = (slotHost, nodes) => slotHost.append(...Array.from({ length: 3 }, (_, k) => nodes[k] ?? h('div', { class: 'slot-empty' })));
      fill(fu, foe.board.filter(u => u.arena === i).map(u => renderUnit(u, false)));
      fill(mu, me.board.filter(u => u.arena === i).map(u => renderUnit(u, true)));
      field.append(box);
    });

    stageRoot.replaceChildren(hud, field);
  }

  // ---------- Playback Controller ----------
  function clearTimers() {
    clearTimeout(S.loopTimer); S.loopTimer = null;
    clearTimeout(S.settleTimer); S.settleTimer = null;
  }

  function updateControlsUI() {
    const busy = S.playing;
    playBtn.disabled = !S.anim;
    replayBtn.disabled = !S.anim;
    pauseBtn.disabled = !busy;
    pauseBtn.textContent = S.paused ? '▶ Resume' : '⏸ Pause';
    pauseBtn.classList.toggle('on', S.paused);
    stopBtn.disabled = !busy && !S.paused;
    loopBtn.textContent = S.loop ? '🔁 Loop: On' : '🔁 Loop: Off';
    loopBtn.classList.toggle('on', S.loop);
    speedReadout.textContent = `${S.speed.toFixed(2).replace(/\.?0+$/, m => (m === '.00' ? '.00' : m))}×`;
    speedSlider.value = String(S.speed);
    presetBtns.forEach((b, i) => b.classList.toggle('on', Math.abs(SPEED_PRESETS[i].value - S.speed) < 0.01));
    const showLayers = Boolean(S.anim?.supportsLayers);
    layerRow.hidden = !showLayers;
    if (!showLayers) S.layer = 'all';
    layerBtns.forEach((b, i) => b.classList.toggle('on', LAYER_MODES[i].id === S.layer));

    readoutTitle.textContent = S.anim ? S.anim.name : 'No Animation Selected';
    readoutBadge.textContent = S.anim ? (S.anim.source === 'custom' ? 'CUSTOM VFX' : `${S.char.element.toUpperCase()} VFX`) : '';
    readoutBadge.className = `studio-readout-badge ${S.anim?.source ?? ''}`;
    readoutState.textContent = S.paused ? 'Paused' : S.playing ? (S.loop ? 'Looping…' : 'Playing…') : 'Idle';
    readoutState.className = `studio-readout-state ${S.paused ? 'paused' : S.playing ? 'playing' : 'idle'}`;
  }

  function renderIdleStage() {
    if (!S.anim) return;
    const seq = S.anim.buildSequence();
    S.seq = seq;
    renderBoard(seq.before, null);
    readoutLog.textContent = S.anim.desc;
    updateControlsUI();
  }

  function finishCycle() {
    if (S.disposed || !root.isConnected || S.paused) return;
    S.playing = false;
    updateControlsUI();
    if (S.loop && S.anim) {
      clearTimeout(S.loopTimer);
      S.loopTimer = setTimeout(() => {
        if (!S.disposed && root.isConnected && S.loop && !S.paused) playSelected();
      }, 420);
    }
  }

  function playSelected() {
    if (!S.anim || S.disposed || !root.isConnected) return;
    clearTimers();
    S.paused = false;
    vfxCancel();
    fxCancelAll();

    // Generate a fresh frame object so vfx.js lastFrame guard never blocks replays.
    const seq = S.anim.buildSequence();
    if (S.anim.supportsLayers && S.layer !== 'all') seq.frame.studioLayers = S.layer;
    S.seq = seq;

    // Step 1: Render pre-action board and capture FLIP snapshot
    renderBoard(seq.before, null);
    void stageRoot.offsetHeight;
    fxSnapshot(stageRoot, null, true);

    // Step 2: Render post-action board with frame and launch unified 2D Canvas + DOM/WAAPI VFX
    renderBoard(seq.frame.state, seq.frame);
    S.playing = true;
    readoutLog.textContent = seq.frame.text || S.anim.desc;

    fxSetPlayback(stageRoot, { speed: S.speed, paused: false });
    fxPlay(stageRoot, { frame: seq.frame, view: seq.frame.state, skip: false });
    fxSetPlayback(stageRoot, { speed: S.speed, paused: false });

    if (S.audio) playFrameSfx(seq.frame);
    updateControlsUI();

    // Ensure completion fires even for short/CSS-only or reduced-motion previews
    const checkSettled = () => {
      if (S.disposed || !root.isConnected || S.paused) return;
      const vfxActive = vfxGetPlayback().active;
      const domRunning = stageRoot.getAnimations?.({ subtree: true }).some(a => a.playState === 'running');
      if (!vfxActive && !domRunning) finishCycle();
      else S.settleTimer = setTimeout(checkSettled, 120);
    };
    S.settleTimer = setTimeout(checkSettled, Math.round(900 / Math.max(0.25, S.speed)));
  }

  function togglePause() {
    if (!S.playing && !S.paused) return;
    S.paused = !S.paused;
    clearTimeout(S.loopTimer);
    if (!S.paused) {
      fxSetPlayback(stageRoot, { speed: S.speed, paused: false });
      const checkSettled = () => {
        if (S.disposed || !root.isConnected || S.paused) return;
        const vfxActive = vfxGetPlayback().active;
        const domRunning = stageRoot.getAnimations?.({ subtree: true }).some(a => a.playState === 'running');
        if (!vfxActive && !domRunning) finishCycle();
        else S.settleTimer = setTimeout(checkSettled, 120);
      };
      S.settleTimer = setTimeout(checkSettled, 180);
    } else {
      clearTimeout(S.settleTimer);
      fxSetPlayback(stageRoot, { speed: S.speed, paused: true });
    }
    updateControlsUI();
  }

  function stopPreview() {
    clearTimers();
    S.playing = false;
    S.paused = false;
    vfxCancel();
    fxCancelAll();
    fxSetPlayback(stageRoot, { speed: S.speed, paused: false });
    renderIdleStage();
  }

  function toggleLoop() {
    S.loop = !S.loop;
    if (!S.loop) clearTimeout(S.loopTimer);
    updateControlsUI();
    if (S.loop && !S.playing && !S.paused) playSelected();
  }

  function setSpeed(next) {
    S.speed = Math.max(0.1, Math.min(2, Number(next) || 1));
    fxSetPlayback(stageRoot, { speed: S.speed });
    updateControlsUI();
  }

  function resetPreview() {
    clearTimers();
    S.speed = 1;
    S.paused = false;
    S.loop = false;
    S.playing = false;
    S.layer = 'all';
    fxReset(stageRoot);
    renderIdleStage();
  }

  // ---------- Roster & Animation Panel Drawing ----------
  function selectCharacter(c) {
    clearTimers();
    S.playing = false;
    S.paused = false;
    vfxCancel();
    fxCancelAll();
    fxSetPlayback(stageRoot, { speed: S.speed, paused: false });

    S.char = c;
    S.catalog = getCharacterAnimations(c);
    S.anim = S.catalog.categories.find(cat => cat.items.length)?.items[0] ?? null;

    drawHeaderChar();
    drawRoster();
    drawAnimPanel();
    renderIdleStage();
  }

  function drawHeaderChar() {
    const c = S.char;
    const isCustom = CUSTOM_VFX_CHARACTER_IDS.has(c.characterId);
    headerCharBadge.replaceChildren(
      portrait(c.characterId, c.name, 'studio-hdr-img'),
      h('div', { class: 'studio-hdr-info' },
        h('strong', { text: c.name }),
        h('small', { text: `${c.rarity} · ${c.element} · ${ANIME_LABELS[c.anime] ?? c.anime}` })),
      h('span', {
        class: `studio-tier-pill ${isCustom ? 'custom' : 'elemental'}`,
        text: isCustom ? `★ ${S.catalog.customCount} Custom Recipes` : `◆ ${c.element} Elemental VFX`,
      }));
  }

  function drawRoster() {
    const q = S.filter.q.trim().toLowerCase();
    const list = sortedChars.filter(c => {
      if (S.filter.elem !== 'all' && c.element !== S.filter.elem) return false;
      if (S.filter.rar !== 'all' && c.rarity !== S.filter.rar) return false;
      const isCustom = CUSTOM_VFX_CHARACTER_IDS.has(c.characterId);
      if (S.filter.tier === 'custom' && !isCustom) return false;
      if (S.filter.tier === 'elemental' && isCustom) return false;
      if (q) {
        const hay = `${c.name} ${c.characterId} ${c.anime} ${ANIME_LABELS[c.anime] ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    rosterCount.textContent = `${list.length} / ${sortedChars.length}`;
    if (!list.length) {
      rosterList.replaceChildren(h('p', { class: 'studio-empty', text: 'No fighters match your search.' }));
      return;
    }

    rosterList.replaceChildren(...list.map(c => {
      const isCustom = CUSTOM_VFX_CHARACTER_IDS.has(c.characterId);
      const active = c.characterId === S.char.characterId;
      return h('button', {
        type: 'button',
        role: 'option',
        'aria-selected': String(active),
        class: `studio-char-row${active ? ' active' : ''}`,
        onclick: () => selectCharacter(c),
      },
        portrait(c.characterId, c.name, 'studio-row-img'),
        h('span', { class: 'studio-row-info' },
          h('strong', { text: c.name }),
          h('small', { text: `${c.rarity} · ${c.element} · ${ANIME_LABELS[c.anime] ?? c.anime}` })),
        h('span', {
          class: `studio-row-tag ${isCustom ? 'custom' : 'elemental'}`,
          title: isCustom ? 'Has dedicated custom animations' : 'Uses shared elemental VFX',
          text: isCustom ? '★' : '◆',
        }));
    }));
  }

  function drawAnimPanel() {
    const c = S.char;
    const cat = S.catalog;
    charMetaBox.replaceChildren(
      h('div', { class: 'studio-char-card' },
        portrait(c.characterId, c.name, 'studio-meta-img'),
        h('div', { class: 'studio-char-details' },
          h('h3', { text: c.name }),
          h('p', { class: 'studio-char-sub', text: `${c.rarity} · ${c.element} · HP ${c.hp} / ATK ${c.atk}` }),
          h('div', { class: 'studio-char-pills' },
            h('span', { class: 'studio-mini-pill', text: `${cat.totalCount} Previews` }),
            h('span', { class: `studio-mini-pill ${cat.customCount ? 'custom' : ''}`, text: cat.customCount ? `${cat.customCount} Custom` : 'Elemental Only' }),
            h('button', { type: 'button', class: 'studio-info-btn', text: 'Character Sheet', onclick: () => dtShow(c) })))));

    animListBox.replaceChildren(...cat.categories.map(group => {
      const hasItems = group.items.length > 0;
      const body = hasItems
        ? h('div', { class: 'studio-anim-list' }, ...group.items.map(it => {
            const active = S.anim?.id === it.id;
            return h('button', {
              type: 'button',
              class: `studio-anim-btn${active ? ' active' : ''}`,
              onclick: () => {
                S.anim = it;
                drawAnimPanel();
                playSelected();
              },
            },
              h('span', { class: 'studio-anim-head' },
                h('strong', { text: it.name }),
                h('em', { class: `studio-src-tag ${it.source}`, text: it.source === 'custom' ? 'Custom' : c.element })),
              h('small', { text: it.desc }));
          }))
        : h('p', { class: 'studio-no-anim', text: group.emptyReason });

      return h('section', { class: `studio-anim-cat${hasItems ? '' : ' empty'}` },
        h('header', { class: 'studio-cat-hdr' },
          h('h4', { text: group.label }),
          h('span', { class: 'studio-cat-count', text: hasItems ? String(group.items.length) : 'None' })),
        body);
    }));
  }

  // ---------- Lifecycle / Cleanup ----------
  const unsubIdle = vfxOnIdle(({ cancelled }) => {
    if (cancelled || S.disposed || !root.isConnected || S.paused) return;
    const domRunning = stageRoot.getAnimations?.({ subtree: true }).some(a => a.playState === 'running');
    if (!domRunning) finishCycle();
  });

  function cleanup() {
    if (S.disposed) return;
    S.disposed = true;
    clearTimers();
    unsubIdle();
    removeEventListener('hashchange', onHash);
    fxReset(stageRoot);
  }
  const onHash = () => {
    if (location.hash !== '#studio') cleanup();
  };
  addEventListener('hashchange', onHash);

  drawHeaderChar();
  drawRoster();
  drawAnimPanel();
  renderIdleStage();
}
