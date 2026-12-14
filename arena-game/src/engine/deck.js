import { PROPOSED } from './config.js';
import { owns } from './gacha.js';

export const DECK_SLOTS = 3;

export function buildDeck(cards, rng = Math.random) {
  if (cards.length !== PROPOSED.deckSize || new Set(cards.map(x => x.characterId)).size !== cards.length)
    throw new Error(`A deck needs ${PROPOSED.deckSize} different characters`);
  const d = [...cards];
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

export function normalizeDecks(save) {
  const raw = save?.decks;
  const slots = Array.from({ length: DECK_SLOTS }, (_, i) => {
    const s = raw?.slots?.[i];
    const fallbackCards = i === 0 && Array.isArray(save?.deck) ? [...save.deck] : [];
    return {
      name: String(s?.name || `Deck ${i + 1}`).trim().slice(0, 24) || `Deck ${i + 1}`,
      cards: Array.isArray(s?.cards) ? [...s.cards] : fallbackCards,
    };
  });
  const active = Number.isInteger(raw?.active) && raw.active >= 0 && raw.active < DECK_SLOTS ? raw.active : 0;
  return { active, slots };
}

export function validateDeckIds(save, deckIds, allChars) {
  if (!Array.isArray(deckIds) || deckIds.length !== PROPOSED.deckSize) throw new Error(`A deck needs ${PROPOSED.deckSize} characters`);
  if (new Set(deckIds).size !== deckIds.length) throw new Error('A deck cannot repeat a character');
  for (const id of deckIds) {
    const card = allChars.find(c => c.characterId === id);
    if (!card) throw new Error('Unknown character in deck');
    if (!owns(save, card)) throw new Error(`You do not own ${card.name}`);
  }
}

export function saveDeckSlot(save, slotIndex, name, deckIds, allChars) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= DECK_SLOTS) throw new Error('Invalid deck slot');
  validateDeckIds(save, deckIds, allChars);
  const decks = normalizeDecks(save);
  const cleanName = String(name ?? '').trim().slice(0, 24) || `Deck ${slotIndex + 1}`;
  decks.slots[slotIndex] = { name: cleanName, cards: [...deckIds] };
  decks.active = slotIndex;
  return { ...save, deck: [...deckIds], decks };
}

export function selectDeckSlot(save, slotIndex, allChars) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= DECK_SLOTS) throw new Error('Invalid deck slot');
  const decks = normalizeDecks(save);
  const target = decks.slots[slotIndex];
  validateDeckIds(save, target.cards, allChars);
  decks.active = slotIndex;
  return { ...save, deck: [...target.cards], decks };
}

// The active saved deck if valid, otherwise owned cards with SSR first.
export function chosenDeck(save, all) {
  const owned = all.filter(c => owns(save, c));
  const decks = normalizeDecks(save);
  const activeIds = decks.slots[decks.active]?.cards?.length ? decks.slots[decks.active].cards : save.deck;
  const saved = owned.filter(c => activeIds?.includes(c.characterId));
  return saved.length === PROPOSED.deckSize ? saved
    : [...owned].sort((x, y) => (y.rarity === 'SSR') - (x.rarity === 'SSR')).slice(0, PROPOSED.deckSize);
}
