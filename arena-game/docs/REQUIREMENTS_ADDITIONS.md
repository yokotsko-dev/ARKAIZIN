# Added requirements (part of the spec)
- Cards are dragged with the mouse onto arenas.
- The owner supplies images in assets/characters and assets/arenas.
- CARD-PLAY STARS (owner-confirmed, build 15): the 4 card-play stars per turn (next to the 3 Actions) are spent by rarity: SSR costs 3, SR costs 2, R costs 1. Example: play an SSR (3) and you can still play one R (1) the same turn. Two SSR in one turn is impossible. Arena capacity is unchanged: max 4 cards per player per arena. Code: config.js CONFIRMED.playCost / playCost(), checked in match.js 'play'.
