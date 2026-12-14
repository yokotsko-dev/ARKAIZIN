// CONFIRMED: from the spec. PROPOSED: approved defaults, open to balancing.
export const CONFIRMED = { arenas: 3, slotsPerArena: 4, actionsPerTurn: 3,
  playCost: { R: 1, SR: 2, SSR: 3 } }; // card-play stars a card costs: SSR 3, SR 2, R 1 (owner-confirmed)
export const PROPOSED = { coreHp: 200, deckSize: 15, startHand: 5, secondStartHand: 6, maxHand: 7, cardPlaysPerTurn: 4, coreUnlockTurn: 3, secondBonusStars: 2 };
export const playCost = card => CONFIRMED.playCost[card.rarity] ?? 1;
// Element passives (all PROPOSED, open to balancing). Same numbers for every character of an element.
export const ELEMENT = {
  Aqua: { immune: true },                              // Aqua units can never be stunned or debuffed by enemies
  Terra: { damageTaken: 0.85 },                        // every Terra unit takes 15% less from enemy attacks
  Inferno: { coreMult: 1.1 },                          // Core hits by Inferno units deal +10%
  Volt: { freeMovesPerTurn: 1 },                       // first move each turn costs no Action and does not use the unit's own action
};
