// Plays AI-vs-AI matches and prints each character's win rate. Run: node tools/balance.js [matches]
import { createMatch } from '../src/engine/match.js';
import { buildDeck } from '../src/engine/deck.js';
import { aiTurn } from '../src/engine/ai.js';
import { characters, arenas } from '../src/data/sample.js';
import { PROPOSED } from '../src/engine/config.js';
// Try other rules without editing files: RULES='{"deckSize":20,"cardPlaysPerTurn":2}' node tools/balance.js
Object.assign(PROPOSED, JSON.parse(process.env.RULES || '{}'));
const N = Number(process.argv[2]) || 1500, shuffle = a => [...a].sort(() => Math.random() - 0.5);
const stat = Object.fromEntries(characters.map(c => [c.characterId, { games: 0, wins: 0 }]));
let first = 0, done = 0, turns = 0;
for (let n = 0; n < N; n++) {
  const decks = [0, 1].map(() => buildDeck(shuffle(characters).slice(0, PROPOSED.deckSize)));
  let g = createMatch(shuffle(arenas).slice(0, 3), decks), t = 0;
  while (g.winner === null && t++ < 300) g = aiTurn(g);
  if (g.winner === null) continue;
  done++; turns += t; if (g.winner === 0) first++;
  decks.forEach((d, i) => d.forEach(c => { stat[c.characterId].games++; if (g.winner === i) stat[c.characterId].wins++; }));
}
console.log(`${done}/${N} finished, first player wins ${(100 * first / done).toFixed(1)}%, average ${(turns / done / 2).toFixed(1)} turns per player (rules: deck ${PROPOSED.deckSize}, plays ${PROPOSED.cardPlaysPerTurn}, core ${PROPOSED.coreHp})`);
const rows = characters.map(c => ({ name: c.name, rarity: c.rarity, element: c.element, win: +(100 * stat[c.characterId].wins / stat[c.characterId].games).toFixed(1) })).sort((a, b) => b.win - a.win);
console.table(rows);
