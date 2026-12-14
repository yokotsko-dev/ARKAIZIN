# Known issues
- Art & character voice lines are optional unless the owner puts files in `../my-art` and `../my-audio/characters` (asset tracking exists in Settings for all 89 characters, 11 arenas, and 3 voice actions per character).
- Character IP is unlicensed: public release needs permission.
- In-progress PvE match state is auto-saved in `localStorage` for resume on reload (while cleared stages, missions, tickets, shards, and owned cards are saved in SQLite on the server when signed in).
- Images show only in the local version; dragging does not work on touch screens, so on phones use tap (tap a card, then tap an arena). Phone layout (build 43) fits one portrait screen; landscape phones still use the desktop layout.
- Guest mode (not signed in / single-file HTML) keeps saves on the device; signing in on `npm start` moves pulls, shard shop, PvE clears, decks, and online SSR ownership checks to the server (`data/game.sqlite`).
- UI restyled (builds 13-22) with PvE stage select, battle prep, account panel, banner history/schedule, SFX, and elemental/shield/core battle animations; further custom per-character VFX and art integration are still ongoing.
- Online: polling every 1s so the opponent's move shows up within about a second (WebSocket can replace it later).
- Online: rooms live in server memory; restarting the server ends active rooms (accounts/saves persist in SQLite). Tab closed = room token lost (sessionStorage), so reconnecting needs the same tab (reload works).
- Online needs `npm start` (the single-file build from build.py cannot play online or use server accounts). Friends outside your network need a publicly hosted server.
- Online arena rule (default chosen, not in the spec): both players cannot pick the same arena; the second player must choose another.
- Existing characters' approximate signatures (Yuji, Armin, Chad, Sasha, Sakura) were intentionally left unchanged per owner instruction; will be upgraded when approved.
- Card-play stars (build 15) + 55-character roster: `tools/balance.js` should be reviewed with the owner.

## Gacha roster composition constraint (2026-12-13)
- The configured Elemental Gate composition is 3 SSR + 5 SR + 4 R, all from the selected element and Standard-eligible.
- Current roster counts: Aqua 5/16/3, Inferno 11/11/3, Terra 5/11/6, Volt 7/16/4 (SSR/SR/R). Aqua and Inferno cannot yet publish an Elemental banner because each has only 3 R characters. Add one R character of each element or approve a different Elemental composition before publishing those rotations.
- The integrated Gacha UI/Admin has passed syntax and focused automated tests, but has not yet had a live-browser visual QA pass.
