// Twin-Pick Draft screen: Solo vs AI (works offline with all 55 fighters) + Online multiplayer Draft rooms.
import { PROPOSED } from '../engine/config.js';
import { characters as allCharacters, arenas } from '../data/sample.js';
import { isHiddenFor } from './visibility.js';
import { store } from './save.js';
const rosterNow = () => allCharacters.filter(c => !isHiddenFor(c, store.data));
import { createDraft, currentPair, isDraftDone, aiDraftPick, pickDraftCard } from '../engine/draft.js';
import { buildDeck } from '../engine/deck.js';
import { createMatch } from '../engine/match.js';
import { coinFlip } from './coin.js';
import { battleDraft } from './battle.js';
import { onlineScreen } from './online.js';
import { dtCard, dtShow } from './detail.js';
import { sfxPlay } from './sfx.js';

const drEl = (tag, text = '', cls = '', onclick = null) => Object.assign(document.createElement(tag), { textContent: text, className: cls, onclick });

export function draftScreen(root, initialTab = 'solo') {
  let tab = initialTab;
  let draft = null;

  const drDeckBox = (title, list, cls) => {
    const col = drEl('div', '', `draft-col ${cls}`);
    col.append(drEl('h3', `${title} (${list.length} / ${PROPOSED.deckSize})`));
    if (!list.length) { col.append(drEl('p', 'No cards yet.', 'note')); return col; }
    const chips = drEl('div', '', 'draft-chips');
    for (const c of list) chips.append(drEl('button', `${c.name} (${c.rarity})`, `draft-chip ${c.element} ${c.rarity}`, () => dtShow(c)));
    col.append(chips);
    return col;
  };

  const renderTabs = () => {
    const row = drEl('div', '', 'pulls');
    row.style.marginBottom = '14px';
    row.append(
      drEl('button', 'Solo Draft vs AI (All Fighters)', tab === 'solo' ? 'on' : '', () => { tab = 'solo'; render(); }),
      drEl('button', 'Online Draft (With a Friend)', tab === 'online' ? 'on' : '', () => { tab = 'online'; render(); })
    );
    return row;
  };

  const renderSolo = body => {
    if (!draft) draft = createDraft(rosterNow());
    const done = isDraftDone(draft);
    const hdr = drEl('div', '', 'pve-bar');
    hdr.append(
      drEl('span', `Solo Twin-Pick Draft (All ${rosterNow().length} Fighters)`),
      drEl('span', done ? 'Draft Complete!' : `Round ${draft.round + 1} of ${draft.size}`),
      drEl('button', 'Restart Draft', '', () => { draft = createDraft(rosterNow()); render(); })
    );
    body.append(hdr);

    const lastAi = [...draft.log].reverse().find(x => x.picker === 1);
    const lastYou = [...draft.log].reverse().find(x => x.picker === 0);
    if (lastAi && draft.log.at(-1)?.picker === 1) {
      const recap = drEl('div', '', 'draft-recap');
      recap.append(drEl('p', `AI picked ${lastAi.chosen.name} (${lastAi.chosen.rarity}) — sent ${lastAi.other.name} (${lastAi.other.rarity}) to your deck!`, 'note'));
      body.append(recap);
    } else if (lastYou && !done) {
      const recap = drEl('div', '', 'draft-recap');
      recap.append(drEl('p', `You picked ${lastYou.chosen.name} (${lastYou.chosen.rarity}) — sent ${lastYou.other.name} (${lastYou.other.rarity}) to AI.`, 'note'));
      body.append(recap);
    }

    if (!done) {
      const pair = currentPair(draft);
      body.append(drEl('h2', 'Your Turn — Pick 1 card (the other goes to AI)'));
      const wrap = drEl('div', '', 'draft-pair');
      pair.forEach((c, idx) => {
        const slot = drEl('div', '', 'draft-slot');
        slot.append(dtCard(c), drEl('p', `${c.rarity} · ${c.element} · HP ${c.hp} · ATK ${c.atk}`, 'note'));
        slot.append(drEl('button', `Pick ${c.name}`, 'main', () => {
          sfxPlay('play');
          draft = pickDraftCard(draft, idx);
          if (!isDraftDone(draft) && draft.turn === 1) {
            const aiPair = currentPair(draft);
            draft = pickDraftCard(draft, aiDraftPick(aiPair, draft.decks[1]));
          }
          render();
        }));
        wrap.append(slot);
      });
      body.append(wrap);
    } else {
      body.append(drEl('h2', 'Choose your starting arena to begin the battle'));
      const grid = drEl('div', '', 'grid');
      grid.append(...arenas.map(a => {
        const btn = drEl('button', '', 'arena-pick', () => {
          const rest = arenas.filter(x => x.id !== a.id).sort(() => Math.random() - 0.5);
          const match = createMatch([a, rest[0], rest[1]], [buildDeck(draft.decks[0]), buildDeck(draft.decks[1])], coinFlip());
          battleDraft(root, match, () => draftScreen(root, 'solo'));
        });
        btn.style.backgroundImage = 'linear-gradient(transparent 45%,#000c),' + ['png', 'jpg', 'webp'].map(x => `url(assets/arenas/${a.id}.${x})`).join();
        btn.append(drEl('small', a.anime.toUpperCase()), drEl('strong', a.name), drEl('span', a.text));
        return btn;
      }));
      body.append(grid);
    }

    const decks = drEl('div', '', 'draft-decks');
    decks.append(drDeckBox('Your Drafted Deck', draft.decks[0], 'mine'), drDeckBox('AI Drafted Deck', draft.decks[1], 'enemy'));
    body.append(decks);
  };

  const render = () => {
    const body = drEl('div');
    root.replaceChildren(renderTabs(), body);
    if (tab === 'solo') renderSolo(body);
    else onlineScreen(body, { draftOnly: true });
  };

  render();
}
