# Overview
Anime card battle. Full requirements: the original spec document, which is NOT in this zip; save it as docs/ORIGINAL_SPEC.md (it wins over any summary).
Core rules: 3 arenas, 4 cards per player each; 3 Actions per turn, 1 per character; destroy the enemy Core through an arena with no enemy characters.
## Approved defaults
Core HP 200, deck 15, hand 5 (second player 6, max 7), 4 card plays per turn (owner decision) (no Action cost), new characters act next turn.
Core damage = ATK. Core attacks locked until each player's 3rd turn.
Gacha (current legacy gate): SSR base rate 1%, SR 12%, R 87%; 10-pull guarantees SR+; soft pity starts after pull 90 and adds 0.7 percentage points per pull; hard pity guarantees SSR at pull 120; duplicates become shards. Separate Standard/Featured/Elemental pity routing remains part of the upcoming three-gate integration.
Card plays (owner-confirmed, build 15): 4 stars per turn; SSR costs 3, SR 2, R 1 (no Action cost). Arena capacity stays 4 cards per side.

Coin toss (owner request): a coin decides who starts (offline, draft, online). The second player gets +2 stars on their first turn only (6 instead of 4) and keeps the 6-card hand.
Element passives (PROPOSED, see config.js ELEMENT): Aqua immune to stun/debuffs; Terra -15% damage taken; Inferno +10% Core damage; Volt first move each turn is free and keeps the unit ready.
