import { characters } from '../data/sample.js';
import { owns } from '../engine/gacha.js';
import { normalizeDecks } from '../engine/deck.js';
import { PROPOSED, playCost } from '../engine/config.js';
import { store, syncSaveDeck, syncSelectDeck } from './save.js';
import { dtCard } from './detail.js';

const dkAnime = { jjk:'Jujutsu Kaisen', aot:'Attack on Titan', bleach:'Bleach', naruto:'Naruto', ds:'Demon Slayer', csm:'Chainsaw Man', sl:'Solo Leveling', gachiakuta:'Gachiakuta', kaiju8:'Kaiju No. 8', mha:'My Hero Academia', frieren:'Frieren: Beyond Journey’s End' };
const dkFilter = { q: '', rar: 'all', elem: 'all', anime: 'all' };

export function deckScreen(root, picked = null, note = '', slotIndex = null, draftName = null) {
  const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
  const size = PROPOSED.deckSize, grid = el('div', '', 'grid');
  const decks = normalizeDecks(store.data);
  const slot = Number.isInteger(slotIndex) ? slotIndex : decks.active;
  const slotData = decks.slots[slot];
  const owned = characters.filter(x => owns(store.data, x));
  const ownedIds = new Set(owned.map(c => c.characterId));
  if (!picked) picked = new Set((slotData.cards ?? []).filter(id => ownedIds.has(id)));
  const curName = draftName !== null ? draftName : slotData.name;
  const pickedCards = owned.filter(c => picked.has(c.characterId));
  const byR = r => pickedCards.filter(c => c.rarity === r).length;
  const byE = e => pickedCards.filter(c => c.element === e).length;
  const avgCost = pickedCards.length
    ? (pickedCards.reduce((s, c) => s + playCost(c), 0) / pickedCards.length).toFixed(2)
    : '0.00';

  const slotBar = el('div', '', 'pulls');
  slotBar.style.marginBottom = '12px';
  decks.slots.forEach((s, i) => {
    const isActive = i === decks.active;
    const isViewing = i === slot;
    const b = el('button', `${s.name} (${s.cards.length}/${size})${isActive ? ' ★' : ''}`, isViewing ? 'on' : '');
    b.onclick = async () => {
      if (s.cards.length === size && i !== decks.active) {
        try { await syncSelectDeck(i); } catch { /* preview slot even if invalid */ }
      }
      deckScreen(root, null, '', i, null);
    };
    slotBar.append(b);
  });

  const nameRow = el('div', '', 'pulls');
  nameRow.style.marginBottom = '10px';
  const nameIn = Object.assign(el('input'), { value: curName, maxLength: 24, placeholder: `Deck ${slot + 1} name` });
  const save = el('button', slot === decks.active ? 'Save Active Deck' : 'Save & Set Active', 'end');
  save.disabled = picked.size !== size;
  save.onclick = async () => {
    try {
      await syncSaveDeck([...picked], { slot, name: nameIn.value });
      deckScreen(root, picked, `Saved "${nameIn.value.trim() || `Deck ${slot + 1}`}" as your active deck.`, slot, nameIn.value);
    } catch (e) { deckScreen(root, picked, e.message, slot, nameIn.value); }
  };

  const actions = el('div', '', 'pulls');
  const autoBtn = Object.assign(el('button', `Auto-fill Best (${size})`), {
    disabled: owned.length === 0,
    onclick: () => {
      const rank = { SSR: 0, SR: 1, R: 2 };
      const best = [...owned].sort((a, b) => rank[a.rarity] - rank[b.rarity]).slice(0, size);
      deckScreen(root, new Set(best.map(c => c.characterId)), 'Auto-filled strongest fighters.', slot, nameIn.value);
    },
  });
  const balBtn = Object.assign(el('button', 'Auto-fill Balanced'), {
    disabled: owned.length === 0,
    onclick: () => {
      // Aim for balanced star curve (max 4 SSRs, mix of elements)
      const rank = { SSR: 0, SR: 1, R: 2 };
      const sorted = [...owned].sort((a, b) => rank[a.rarity] - rank[b.rarity]);
      const chosen = [];
      for (const c of sorted) {
        if (chosen.length >= size) break;
        if (c.rarity === 'SSR' && chosen.filter(x => x.rarity === 'SSR').length >= 4) continue;
        chosen.push(c);
      }
      for (const c of sorted) {
        if (chosen.length >= size) break;
        if (!chosen.includes(c)) chosen.push(c);
      }
      deckScreen(root, new Set(chosen.map(c => c.characterId)), 'Auto-filled a balanced star curve.', slot, nameIn.value);
    },
  });
  const clearBtn = Object.assign(el('button', 'Clear'), {
    disabled: picked.size === 0,
    onclick: () => deckScreen(root, new Set(), 'Selection cleared.', slot, nameIn.value),
  });
  actions.append(autoBtn, balBtn, clearBtn);

  const bar = el('div', '', 'filter-bar');
  const search = Object.assign(el('input'), { placeholder: 'Filter owned fighters…', value: dkFilter.q });
  const mkSel = (opts, key) => {
    const s = el('select');
    for (const [v, lbl] of opts) s.append(Object.assign(el('option', lbl), { value: v }));
    s.value = dkFilter[key];
    s.onchange = () => { dkFilter[key] = s.value; drawGrid(); };
    return s;
  };
  const drawGrid = () => {
    grid.replaceChildren();
    const q = dkFilter.q.trim().toLowerCase();
    for (const c of owned) {
      if (dkFilter.rar !== 'all' && c.rarity !== dkFilter.rar) continue;
      if (dkFilter.elem !== 'all' && c.element !== dkFilter.elem) continue;
      if (dkFilter.anime !== 'all' && c.anime !== dkFilter.anime) continue;
      if (q && !c.name.toLowerCase().includes(q)) continue;
      const inDeck = picked.has(c.characterId), box = el('div', '', 'slot');
      const toggle = el('button', inDeck ? 'Remove' : 'Add', inDeck ? 'on' : '');
      toggle.disabled = !inDeck && picked.size >= size;
      toggle.onclick = () => {
        inDeck ? picked.delete(c.characterId) : picked.add(c.characterId);
        deckScreen(root, picked, '', slot, nameIn.value);
      };
      box.append(dtCard(c), toggle); grid.append(box);
    }
  };
  search.oninput = () => { dkFilter.q = search.value; drawGrid(); };
  bar.append(
    search,
    mkSel([['all', 'All Rarities'], ['SSR', 'SSR (3★)'], ['SR', 'SR (2★)'], ['R', 'R (1★)']], 'rar'),
    mkSel([['all', 'All Elements'], ['Aqua', 'Aqua'], ['Inferno', 'Inferno'], ['Terra', 'Terra'], ['Volt', 'Volt']], 'elem'),
    mkSel([['all', 'All Anime'], ...Object.entries(dkAnime)], 'anime')
  );
  drawGrid();

  const heavyWarning = picked.size === size && byR('SSR') >= 8 && byR('R') === 0
    ? ' · Tip: lots of 3★ SSRs with no 1★ R cards can slow down your turn-1 plays!'
    : '';
  const msg = owned.length < size
    ? `You own ${owned.length} of ${size} needed fighters. Pull cards in Gacha first!`
    : (note || `Editing "${curName}": ${picked.size} of ${size} fighters selected.`) + heavyWarning;
  const dkBar = el('div', '', 'dk-bar');
  const dkPills = el('div', '', 'gc-pills');
  for (const txt of [
    `Selected: ${picked.size}/${size}`,
    `Avg Cost: ${avgCost}★`,
    `SSR ${byR('SSR')} · SR ${byR('SR')} · R ${byR('R')}`,
    `Terra ${byE('Terra')} · Inferno ${byE('Inferno')} · Volt ${byE('Volt')} · Aqua ${byE('Aqua')}`,
  ]) dkPills.append(el('span', txt, 'gc-pill'));
  const dkMeter = el('div', '', 'meter');
  dkMeter.append(Object.assign(el('i'), { style: `width:${Math.min(100, picked.size / size * 100)}%` }));
  nameRow.append(nameIn, save);
  dkBar.append(el('p', msg, 'note'), dkMeter, dkPills, nameRow);
  const goGacha = owned.length < size ? [Object.assign(el('button', `Open Gacha (${store.data.tickets} tickets)`, 'main'), { onclick: () => { location.hash = '#gacha'; } })] : [];
  root.replaceChildren(slotBar, dkBar, ...goGacha, actions, bar, grid);
}
