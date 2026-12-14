// Pure Twin-Pick Draft engine: 15 pairs of 2 unique characters.
// On your turn you pick 1 (other goes to enemy); on enemy turn enemy picks 1 (other goes to you).
import { PROPOSED } from './config.js';

export function createDraft(allChars, rng = Math.random, size = PROPOSED.deckSize) {
  if (allChars.length < size * 2) throw new Error('Not enough characters for draft');
  const pool = [...allChars];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const pairs = Array.from({ length: size }, (_, i) => [pool[i * 2], pool[i * 2 + 1]]);
  return {
    size,
    round: 0,
    turn: 0, // 0 = player picks, 1 = enemy picks
    pairs,
    decks: [[], []],
    log: [],
  };
}

export const currentPair = draft => (draft.round < draft.size ? draft.pairs[draft.round] : null);
export const isDraftDone = draft => draft.round >= draft.size;

export function aiDraftPick(pair, enemyDeck) {
  const ssrCount = enemyDeck.filter(c => c.rarity === 'SSR').length;
  const rarScore = { SSR: 55, SR: 25, R: 5 };
  const score = c => {
    const costPenalty = c.rarity === 'SSR' && ssrCount >= 4 ? -30 : 0;
    return (rarScore[c.rarity] ?? 0) + c.hp * 0.6 + c.atk * 2 + costPenalty;
  };
  return score(pair[0]) >= score(pair[1]) ? 0 : 1;
}

export function pickDraftCard(draft, index) {
  if (isDraftDone(draft)) throw new Error('Draft is already complete');
  if (index !== 0 && index !== 1) throw new Error('Pick index must be 0 or 1');
  const pair = draft.pairs[draft.round];
  const picker = draft.turn;
  const chosen = pair[index];
  const other = pair[1 - index];
  const decks = [[...draft.decks[0]], [...draft.decks[1]]];
  decks[picker].push(chosen);
  decks[1 - picker].push(other);
  const round = draft.round + 1;
  return {
    ...draft,
    round,
    turn: round % 2,
    decks,
    log: [...draft.log, { round: draft.round, picker, pair, chosen, other }],
  };
}
