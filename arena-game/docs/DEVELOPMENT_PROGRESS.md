# Progress (Phase 2, in progress)
Done: structure, navigation shell, card component, sample data, base turn/action/arena/Core rules with tests.
Also done: deck validation and shuffle, battle screen, basic AI, simple arena effects (JJK +5 ATK, AOT 5 less damage, Bleach +10 Core damage; proposed), Core lock.
Drag and drop (click still works) and image folders.
Arena selection (5 arenas) and a unique ability for all 20 characters (proposed values). Phase 3 in progress.
Phase 2 in progress. Left: arena selection, character defense styles. `python3 build.py` makes the single-file playable page.
Partial: deck rules (no size check or shuffle), defense (placeholder half damage).
Partial: attack and defense styles (all 20 done). Home-arena abilities done (proposed). Not started: PvE levels, gacha, online.
Session note: fixed AI crash when a unit died mid-turn (src/engine/ai.js). All 12 tests pass (`npm test`).
Session note: UI restyle pass 1 (dark crimson/violet look, cut-corner cards, rarity frames, new home menu). Next: battle screen layout, gacha screen, deck builder.
Session note: UI pass 2 - battle HUD (Core bars, Action/play pips, HP bars on units), character sheet (src/ui/detail.js) opens from collection, gacha banner and hand/field cards, redesigned gacha screen. Smoke-tested in headless Chromium (no JS errors; screenshots reviewed for home, sheet, battle, gacha). Next: deck builder, shard shop; then more UI polish (animations, battle prep screen).
Session note: ability identity pass. Every character has 4 anime names in src/data/names.js (attack, defense, signature, home). 11 home abilities replaced with new effects (swap, transform, hollow, stun, leech, clone, ward, mimic) in src/engine/home.js; arena texts renamed after anime locations. All values still PROPOSED. Still generic or approximate: Yuji signature (counter), Armin signature (draw), Chad/Sasha/Sakura signatures. Needs new engine hooks for faithful versions (death triggers, transformations, copy-ability).
Session note: art now loads from ../my-art/{characters,arenas} first (created automatically by `npm start`), then falls back to assets/. Updates can replace the game folder without losing images. Server also rejects '..' paths.
Session note: art now shows on collection, gacha, character sheet (portrait banner) and home arena tiles, not only in battle. Next: Deck Builder.

Session note: image matching moved to server/art.js (any spelling of the my-art folder, loose file names, subfolders optional); Settings shows Assigned/Missing/unrecognised. Deck builder done (src/ui/decks.js). Starters are exactly 20, so deck choice only matters after owning an SSR.

Session note: art also searched two levels up (Windows nested unzip); Settings lists searched folders; cards taller with lighter overlay. Battle art verified with test rectangles only, not on the owner's PC.

Session note: step-by-step battle animation (src/engine/events.js), YOU/ENEMY markers, rarity looks. Rarity assignments are hand-picked PLACEHOLDERS with no formula; owner has not approved criteria.

Session note: battle UI: action bar (Attack/Move/Defend/Attack Core) with highlighted valid targets (checked by the real engine), compact squarer cards in 2x2 grids per side. Defend is still self-only in the engine; the highlight shows allies who benefit (mend/guardian). Choosing an ally to protect or heal needs the owner's design approval.

Session note (build 10): cards 17:20 like the collection (max 175px), stronger SSR (animated gold frame, crown badge). Build number shows top-right of the nav so the owner can confirm the new version is running.

Session note (build 10): 'Active effects' list on the character sheet of live units (arena bonus, attack/HP changes, defending, stunned, frozen, nailed) + ▲/▼ icons on field cards (src/ui/detail.js dtEffects). Home labels renamed: 'Own-arena ability' vs 'Arena effect'.

Session note (build 11): shard shop + upcoming banner list on the Gacha screen. Prices PROPOSED. Banner list still uses the device clock.

Session note (balance, tools/balance.js): 1200 AI-vs-AI matches. All matches finish (no stalemates), first player wins 49.7%. Per-character win rates all 49-51%, but this test cannot separate characters (decks are 20 of 23 cards, almost identical). Real finding: a match lasts about 20 turns per player, and changing Core HP from 200 to 60 barely changes that (20 -> 18). The slowness comes from clearing an arena completely while the enemy keeps reinforcing, not from Core HP. Possible levers (need owner approval): more card plays per turn, smaller decks, faster early Core unlock. Not changed.

Session note (match length, owner-approved options 1+2): deck 20 -> 15 and card plays per turn 2 -> 3 (src/engine/config.js; code now reads PROPOSED.deckSize, nothing hardcodes 20). 600 AI-vs-AI matches each: old rules 20.2 turns per player, first player 49.8%. Plays 3 alone: 20.1 turns (no help) and first player 57.8% (unfair). Deck 15 alone: 15.6 turns, first player 46.2%. Both together: 15.5 turns, first player 50.8% (fair). So the deck size is what shortens the match; plays 3 only evens out the starting advantage. All 19 tests pass. tools/balance.js now accepts RULES='{...}' to test other values without editing files. Option 3 (core unlock turn 3 -> 2) NOT applied, measured only.

Session note (build 12, Phase 6 first slice): real online rooms. Room codes, join, deck + arena submission validated on the server (15 distinct known characters; second arena must differ; third random), server-authoritative turns, hidden opponent hand, reconnect by token, 90s disconnect forfeit, concede. Tested: tests/rooms.test.js (9 tests incl. two AIs playing a whole match through the server and both seeing the same result) and a two-browser Playwright run (create, join, pick arenas, play a card, opponent sees it, end turn, reload = reconnect). Fixed on the way: HUD 'Card plays' pips were hardcoded to 2 (now 3 from config); arena-conflict check compared an object to a string. Also: docs/ORIGINAL_SPEC.md is now saved in the project; build.py takes an optional output path. 28 tests pass.
NOT done online: accounts, server-checked card ownership, server time for the gacha banner, turn timer, rematch, spectators, WebSocket, public hosting.

Session note (ability-fidelity pass): every ability now has a written reason tied to the anime (src/data/reasons.js, shown as "Why:" on the character sheet; order attack, defense, signature, home). Seven characters were reworked because the mechanic did not match the character: Mikasa home (kill heal -> hurt power 10, Ackerman Awakening), Armin defense (decoy -> steam burns attacker), Orihime attack (drain -> rikka heals an ally) and home renamed Healing Fairies Sanctuary, Kakashi defense (mirror -> kamui warps attacker), Chad defense (steady -> fullbring: 10 less damage, +3 attack), Power defense (crowd -> bloodclone: 12 less damage, costs 5 HP), Denji home (core heal 20 -> hurt heal 15). All still PROPOSED values. Tests: 30 pass. Balance (800 AI matches): win rates 47.6%-52.3%. build.py now includes data/reasons.

Session note (roster +5): added Satoru Gojo (jjk, SSR Aqua), Itachi Uchiha (naruto, SR Inferno), Makima (csm, SR Aqua), Kyojuro Rengoku (ds, SR Terra), Zenitsu Agatsuma (ds, R Volt): 28 characters now. Each has its own attack, defense, signature, home ability (pairs unique) and a "Why" text. New engine pieces: burn status (Amaterasu, 5 dmg x 3 turns at the start of the owner's turn), `die` hook in hit() (Makima rebirth, Rengoku resolve), `foe` passed to play hooks (Gojo void), bulwark wall in match.js (Rengoku), hit() now ignores units already removed. Stats are PROPOSED. Tests: 31 pass. Balance (2500 AI matches): 47.4%-53.8%. Art file names added to assets/characters/NAMES.txt. Not done: no banners use the new characters yet (banners list is still empty).

Session note (roster +5, batch 3): added Ryomen Sukuna (jjk, SSR Inferno), Kenpachi Zaraki (bleach, SR Inferno), Gaara (naruto, SR Terra), Annie Leonhart (aot, R Volt), Shinobu Kocho (ds, SR Aqua): 33 characters now, all with unique attack/defense/signature/home and a "Why" text. New engine pieces: poison stacks (3 dmg x stacks at the start of the owner's turn, one stack fades), rooted/Bound (cannot move or hit the Core, counts down at the end of its owner's turn), sandUp (first hit each round halved without guarding; re-armed by the `rest` hook), `wound` hook (Kenpachi eyepatch), `struck` flag (Annie counter-kick), `turn` hook now receives foe and hit (Sukuna shrine). Sukuna was tuned down after simulation (shrine 3 dmg, HP 100). Tests: 32 pass. Balance (1500 AI matches): 46.5%-54.1%. Still no banner uses the new characters; art file names added to assets/characters/NAMES.txt.

Session note (owner decision: 4 card plays + rarity pass): card plays per turn 3 -> 4 (src/engine/config.js; the HUD pips read it, tests/match.test.js updated). Actions stay 3. Rarity pass: important story characters moved up so R is only for minor ones. SSR now: Sukuna, Gojo, Naruto, Levi, Ichigo, Kakashi, Tanjiro, Eren, Itachi. SR now includes Reiner, Armin, Sakura, Nezuko, Orihime, Nobara, Maki, Power, Zenitsu, Annie. R left: Renji, Sasha, Chad. HP/ATK of promoted characters adjusted. 4000 AI-vs-AI matches: first player 41.1% (was ~50% with 3 plays: second player now has an edge, NEEDS owner review), all 9 SSR in the top 10 by win rate except Levi (10th, behind Denji SR). 32 tests pass.

## Build 13 - Card face v2 (UI only, engine untouched)
- New module `src/ui/cardface.js` (`cardFace(node, card, {hp})`) builds every character card face. Added to `build.py` file list.
- Rarity is shown by frame design only, no text: R = flat steel frame + 1 gem; SR = silver double frame, 2 corner gems + 2 gems, soft glint; SSR = animated gold foil frame, sparkles, glow, rainbow sheen, 3 gems, gold name plate.
- Element is shown by colour, background pattern and a round emblem: Aqua = drop + waves, Inferno = flame + diagonal embers, Terra = mountain + hex lines, Volt = bolt + zigzag.
- Stats (HP/ATK), rarity name and element name are NOT on the card any more; they appear only in the pressed sheet (`ui/detail.js`). Battle units show only an HP bar plus icons: check = acted, shield = defending, house = home-arena bonus, arrows = buffs/debuffs. Side is shown by blue bottom / red top border.
- Call sites changed: `ui/app.js` (collection), `ui/detail.js` (`dtCard`: decks, gacha results), `ui/battle.js` (field units, hand). CSS block "build 13" at the end of `index.html`. Arena buttons still use the old `.card` look (not restyled yet).
- Tested: `node --test` 32/32 pass; visual check of collection (R, SR, SSR), offline battle field and hand with screenshots.

## Build 14 - Banners (Phase 5, banner part done)
- `src/data/banners.js`: 8 themed banners (Shibuya Incident, War for Paradis, Rescue in Soul Society, Leaf Village in Peril, Mugen Train & Hashira, Public Safety Devil Hunters, Strongest of Every World, Rivals and Duels). A character may be in several banners (spec allows). Themes/membership are PROPOSED, owner has not reviewed them.
- `src/engine/banners.js` (pure): `bannerAt`, `schedule`, `isActive`, `poolOf`, `effectiveRates`, `resolveRarity`. Each banner = exactly 24h on a UTC day boundary; rotation = day index modulo list length.
- `src/ui/clock.js`: reads `/api/time` once, keeps the offset, so the device clock does not decide the banner. Without the server (single-file build) it falls back to the device clock and the screen says so.
- `pull()` now takes (banner, now) and refuses an expired banner without charging tickets. Fixed a latent crash: banners with no card of a rolled rarity (e.g. Naruto has no R) crashed; now the share goes to the nearest rarity the banner has and the screen shows the real rates.
- Removed the empty `banners` export from `data/sample.js`. `build.py` includes the three new files.
- Tests: `tests/banners.test.js` (8 tests). Total 40 pass. Headless Chromium smoke test: gacha screen loads with server clock, 10-pull shows results, no JS errors (only 404s for missing art, expected).
- Still NOT done: banner expiry is checked on the client with the server offset only; the server does not yet validate pulls (needs accounts). Banner history screen not built (only the next 4 shown).

Session note (build 15): Card-play star costs. SSR = 3 of the 4 card-play stars, SR = 2, R = 1 (src/engine/config.js playCost, enforced in match.js). AI now skips cards it cannot afford and plays a cheaper one. UI: hand cards that cost more than the stars left are dimmed; character sheet shows "Card plays". 5 new tests (45 passing). NOT re-balanced: expect fewer cards per turn than before (tools/balance.js and the second-player edge need a new review).

## Build 16 - Phase 4 Offline PvE Campaign & Online Hardening
- **Phase 4 Offline PvE (`src/engine/levels.js`, `src/engine/ai.js`, `src/ui/battle.js`, `index.html`)**:
  - Expanded from a 5-level stub to a 10-stage themed campaign across anime arenas with monotonically rising Core HP (`100` to `320`), stat boosts (`+0` to `+15`), curated 15-card enemy decks (`enemyDeckFor`), enemy arena preferences (`pickLevelArenas`), and 3 boss encounters (Stage 5 Cursed Colossus, Stage 8 Colossal Vanguard, Stage 10 King of Calamity).
  - Implemented 5 AI strategy profiles in `src/engine/ai.js` (`balanced`, `aggressive`, `control`, `defensive`, `boss`) for card play priority, arena placement, target selection, and defending/guarding without stalemates.
  - First-clear Gacha Ticket rewards (`1..6` tickets per stage, 30 total) paid once via `reward()`, plus repeat-clear shard bonuses (`replayReward()`, 5–25 shards) guarded by per-match `rewarded` flag so redraws never double-pay.
  - Redesigned Offline screen with campaign progress bar, stage selection cards, battle prep summary, Retreat button, and post-battle Victory/Defeat summary with "Next stage" and "Open Gacha" shortcuts. Enemy Core bar now scales dynamically against each stage's max Core HP.
- **Online Hardening (`server/rooms.js`, `server/serve.js`, `src/engine/events.js`, `src/ui/online.js`, `src/ui/battle.js`)**:
  - Added 90s turn timer (`turnMs = 90_000`) on the server: `sweep()` automatically ends an idle player's turn and records `{ type: 'end', timeout: true }` (`events.js` displays "ran out of time (turn ended)").
  - Exposed `turnLeftMs` and `graceLeftMs` in `/api/room/state`; `src/ui/online.js` displays a live ticking `.ol-bar` with turn timer (warning highlight under 20s) and disconnect countdown.
  - Added `POST /api/room/rematch` (`rooms.rematch(token)`) and in-battle Rematch button so both players can return to arena setup in the same room after a match ends.
- **Tests (`tests/levels.test.js`, `tests/rooms.test.js`)**: 6 new tests (51/51 passing via `npm test`). Single-file bundle syntax verified with `node --check`. Browser smoke test not run in this environment (sandbox blocks localhost connections).

## Build 17 - 4 Missing Anime Rosters (50 Characters Total) & SQLite Server Accounts
- **4 Missing Anime Completed (`src/data/sample.js`, `src/data/names.js`, `src/data/reasons.js`, `src/data/banners.js`, `src/engine/styles.js`, `src/engine/abilities.js`, `src/engine/match.js`)**:
  - Added 17 unique characters across the 4 previously missing anime (existing 33 characters' abilities were NOT modified):
    - **Solo Leveling (`sl`)**: Sung Jinwoo (SSR Volt), Igris (SR Inferno), Cha Hae-In (SR Volt), Yoo Jinho (R Terra) + arena `jeju-island` (`Jeju Island`).
    - **Gachiakuta (`gachiakuta`)**: Rudo Surebrec (SSR Inferno), Enjin (SR Terra), Riyo Reaper (SR Volt), Zanka Nijik (R Aqua) + arena `the-pit` (`The Pit`).
    - **Kaiju No. 8 (`kaiju8`)**: Kafka Hibino (SSR Inferno), Mina Ashiro (SR Volt), Kikoru Shinomiya (SR Volt), Iharu Furuhashi (R Inferno) + arena `tachikawa-base` (`Tachikawa Base`).
    - **My Hero Academia (`mha`)**: Izuku Midoriya / Deku (SSR Volt), Katsuki Bakugo (SSR Inferno), Shoto Todoroki (SR Aqua), All Might (SSR Terra), Ochaco Uraraka (R Terra) + arena `ua-high` (`U.A. Training Ground`).
  - Added 4 themed banners (`jeju`, `pit`, `kaiju`, `ua`) and added new characters into crossover banners (`strongest`, `duel`). Now all 10 anime from the spec have characters, arenas, and banners (50 characters total, 10 arenas, 12 rotating banners).
  - Updated `assets/characters/NAMES.txt`, `assets/arenas/NAMES.txt`, and `dtAnime` in `src/ui/detail.js`.
  - Added `foeDie` hook in `src/engine/match.js` for Jinwoo's Shadow Monarch and `move` hook for Ochaco's Weightless.
- **SQLite Accounts & Server-Authoritative Progression (`server/db.js`, `server/serve.js`, `server/rooms.js`, `src/ui/save.js`, `src/ui/artstatus.js`, `src/ui/app.js`, `src/ui/gacha.js`, `src/ui/decks.js`, `src/ui/battle.js`, `src/ui/online.js`)**:
  - Implemented `server/db.js` using Node's built-in `node:sqlite` (`DatabaseSync`) + `scryptSync` password hashing (`data/game.sqlite`).
  - Added APIs: `/api/auth/{register,login,logout}` and `/api/account/{me,deck,pull,shard,pve}`. Pulls use server time + server RNG, PvE clears validate progression on the server, and decks check ownership on the server.
  - Enabled `verifyOwnership: true` in `server/rooms.js` when run via `serve.js`: signed-in players' SSRs are verified against their SQLite save; guests without an account are restricted to starter R/SR cards so unowned SSRs cannot be spoofed online.
  - Added Sign In / Create Account / Sign Out UI in Settings (`src/ui/artstatus.js`) and status banner on Home (`src/ui/app.js`), while preserving localStorage guest fallback for single-file offline play.
- **Tests (`tests/db.test.js`, `tests/roster4.test.js`)**: 56/56 tests pass via `npm test`. Single-file bundle verified with `node --check`.

## Build 18 - Creative Ability Rework for the 4 Added Anime (17 Characters)
- **Owner-requested rework (`src/engine/abilities.js`, `src/engine/styles.js`, `src/engine/home.js`, `src/engine/match.js`, `src/engine/ai.js`, `src/data/sample.js`, `src/data/names.js`, `src/data/reasons.js`, `src/ui/detail.js`)**:
  - Replaced generic stat-stick `+ATK / -ATK` abilities on all 17 characters (Solo Leveling, Gachiakuta, Kaiju No. 8, My Hero Academia) with anime-faithful mechanics:
    - **Solo Leveling**: Jinwoo summons Shadow Soldiers (`monarch`, max 2) & Beru (`beru`), swaps/evades (`shadowstep`); Igris crossfires (`commander`) & pulls duels (`duel`); Cha breaks guards/marks debuffed foes (`manascent`) & dashes (`redeploy`); Yoo Jinho auto-defends beside allies (`guildshield`), saves an ally from lethal (`viceguild`), and grants +1 play star (`star`).
    - **Gachiakuta**: Rudo turns discarded cards into a Jinki Construct (`reclaim`), consumes discard for 3R (`jinkistrike`), and salvages allies (`recycle`); Enjin cleanses all debuffs & shields with `sandUp` (`cleaners`, `umbrella`, `umbreaker`) and rescues wounded allies (`rescue`); Riyo pierces wounded targets (`ripper`), draws on ambush kill (`ambush`), and snipes on move (`snipe`); Zanka binds debuffed/stronger foes (`assistaff`), sweeps when outnumbered (`raider`), and pins on defend (`suppress`).
    - **Kaiju No. 8**: Kafka pierces 110+ max HP targets & crushes max HP (`anatomy`), sends Core shockwaves (`kaijupunch`, `shockwave`), and regenerates (`kaijuhide`); Mina snipes any arena (`barrage`), gets Bakko counters (`spotter`), and fires all-arena Core salvos (`salvo`); Kikoru dives onto strongest enemies on move (`prodigy`), cleaves (`axecleave`), and airstrikes on kill (`airstrike`); Iharu inflicts Burn (`burstfire`), blinds with flares (`flakvest`), and crossfires for stronger allies (`rookie`).
    - **My Hero Academia**: Deku charges Fa Jin & Danger Sense (`ofa`, `blackwhip`) for recoil-free Smash (`delaware`) and gains +1 Action on U.A. move (`overdrive`); Bakugo detonates Cluster every 2nd attack (`explosion`) and victory blasts (`detonate`); Shoto alternates Ice & Fire turns (`halfcold`), triggers thermal shock (`flashfreeze`), and traps foes in ice/burn (`icebarrier`, `frostburn`); All Might reduces enemy Core damage by 10 (`symbolpeace`) and rallies the board (`pillar`); Ochaco drops Meteor Shower debris on attacks & moves (`zerogravity`, `weightless`) and pulls allies on U.A. entry (`carry`).
  - **Verification**: `node --test tests/*.test.js` 56/56 pass; `node tools/balance.js 500` completed 500/500 matches (avg 15.6 turns per player, no stalemates).

## Build 19 - Startup Registration Gate, 50 Welcome Tickets & All-Characters Banner
- **Server (`server/db.js`, `server/serve.js`)**:
  - New accounts registered via `/api/auth/register` now start with **50 Gacha Tickets** (`tickets INTEGER NOT NULL DEFAULT 50` and explicit `INSERT` value).
  - `/api/account/pull` accepts `bannerId` (`'all-stars'` for the permanent All-Characters banner, or `'daily'` for the rotating 24h banner).
  - `serve.js` now binds to `process.env.HOST || '0.0.0.0'` and prints both `http://localhost:<port>` and local LAN IPv4 addresses on startup so friends on the same network or cloud hosts can connect directly.
- **Banners & UI (`src/data/banners.js`, `src/engine/banners.js`, `src/ui/app.js`, `src/ui/artstatus.js`, `src/ui/gacha.js`, `src/ui/save.js`)**:
  - Added permanent `allBanner` (`id: 'all-stars'`, `all: true`, `permanent: true`) containing all 50 characters, with tabs on the Gacha screen (`All Characters (50)` vs `Daily 24h Banner`) and clear per-card duplicate-to-shards feedback.
  - Added a startup Sign In / Create Account gate in `src/ui/app.js`: unregistered visitors immediately see the registration screen (+50 Tickets), and newly registered players route straight to `#gacha`.
- **Tests (`tests/db.test.js`, `tests/banners.test.js`)**: 57/57 tests pass via `node --test tests/*.test.js`.

## Build 20 - Empty Starter Deck Enforcement, Ticket Migration & Phase 7 UI/Audio Polish
- **Locked Starter Roster & Welcome Ticket Migration (`src/engine/gacha.js`, `server/db.js`, `src/ui/save.js`, `src/ui/app.js`, `src/ui/online.js`, `src/ui/gacha.js`)**:
  - All 50 characters start locked until pulled from Gacha or unlocked in the Shard shop; starter decks begin empty (`chosenDeck` returns `[]` until cards are pulled).
  - Added SQLite startup migration in `server/db.js` and localStorage fallback migration in `src/ui/save.js` so any pre-Build-19 account/guest save with 0 tickets and 0 progress/cards receives its 50 welcome tickets.
  - Added clear empty-deck prompts and "Open Gacha" shortcuts on Online setup, Decks, Offline prep, and Shard shop hints when shards can complete a 15-card deck.
- **Phase 7 Sound Effects, Filters & Battle/Gacha Polish (`src/ui/sfx.js`, `src/ui/battle.js`, `src/ui/cardface.js`, `src/ui/decks.js`, `src/ui/gacha.js`, `src/ui/online.js`, `src/ui/app.js`, `index.html`, `build.py`)**:
  - Added `src/ui/sfx.js` (Web Audio API synthesizer for card play, move, defend, attack, KO, Core hit, gacha pull/SR/SSR fanfares, and victory/defeat) with a persistent `Sound: On/Off` toggle in `<nav>`.
  - Added star-cost pips (`1★/2★/3★`) on hand cards, collapsible Battle Log (last 10 actions), pull reveal animation + full 12-day banner schedule + Shard shop filters (`All / Affordable / SSR / SR / R`) on Gacha, search/rarity/element/anime/ownership filters on Collection & Decks (`Auto-fill Best 15` / `Clear` + rarity breakdown), and a `Copy Code` button in Online waiting rooms.
- **Tests & Balance**: `node --test tests/*.test.js` 57/57 pass; `node tools/balance.js 600` completed 600/600 matches (avg 15.6 turns/player, first player wins 56.8%; top: Sung Jinwoo 62.1%, All Might 60.5%).

## Build 21 - Online Twin-Pick Draft Mode (PvP Multiplayer)
- **Draft Engine (`src/engine/draft.js`)**: Pure `createDraft`, `currentPair`, `isDraftDone`, and `pickDraftCard` for a 15-round alternating 2-card draft across 30 unique characters out of all 50 (on your turn pick 1 of 2 and send the other to opponent; on opponent's turn they pick 1 of 2 and send the other to you).
- **Authoritative Server Rooms & API (`server/rooms.js`, `server/serve.js`)**: Added `mode: 'draft'` rooms (`POST /api/room/create` with `{ mode: 'draft' }`), `POST /api/room/draft` (`draftPick`), server-side turn enforcement, `draftViewFor` state sync, ownership-bypass for server-drafted decks in `setup()`, disconnect grace checks during `'draft'`, and `rematch` resetting directly into a new Draft.
- **Online Draft UI (`src/ui/online.js`, `src/ui/draft.js`, `src/ui/app.js`, `index.html`, `build.py`)**: Both `#draft` (Online Draft lobby) and `#online` (`Create Draft room`) support creating and joining Twin-Pick Draft rooms with live round sync, last-pick recap (`Opponent chose X — sent Y to you!`), inspectable 2-card offers, and live drafted deck lists.
- **Tests (`tests/draft.test.js`, `tests/rooms.test.js`)**: 59/59 tests pass via `node --test tests/*.test.js`.

## Build 22 - 5 New Characters (55 Total), Banner History & Phase 7 Battle Polish
- **5 New Characters Added (`src/data/sample.js`, `src/data/names.js`, `src/data/reasons.js`, `src/data/banners.js`, `src/engine/abilities.js`, `src/engine/styles.js`, `src/engine/home.js`, `src/engine/match.js`, `src/engine/ai.js`, `src/engine/levels.js`, `assets/characters/NAMES.txt`)**:
  - **Aki Hayakawa (`aki`, Chainsaw Man, Aqua, SR, 95 HP, 28 ATK)**: `curseblade` (Curse Devil: +12 vs 100+ max HP & drains max HP, costs 5 HP), `futureeye` (Future Sight: -12 dmg & 8 counter; dodges debuffed attackers), `future` (Fox Devil: Kon bites strongest foe on play & strips guard), home `core konbite 12` (Kon bites weakest foe in another arena after hitting the Core).
  - **Soshiro Hoshina (`hoshina`, Kaiju No. 8, Volt, SR, 95 HP, 32 ATK)**: `dualblades` (12-Layer Slash: extra 12 hit if moved or target unguarded), `blitzparry` (Blade Deflection: -10 dmg & counters same-arena attackers for 12), `twinblade` (92% Suit: executes surviving targets below half HP for 10), home `kill blitz 1` (refreshes his Action once per turn after a kill in Tachikawa Base).
  - **Sasuke Uchiha (`sasuke`, Naruto, Volt, SSR, 105 HP, 36 ATK)**: `kirin` (Chidori Spear: pierces defense & +10 if defending or alone), `susanoo` (Susanoo: -14 dmg & 2-turn Burn on attacker), `chidori` (Amenotejikara: strips guards & deals 8 to strongest on move), home `turn sharingan 6` (copies up to 6 ATK from strongest foe & locks guard).
  - **Sosuke Aizen (`aizen`, Bleach, Aqua, SSR, 115 HP, 34 ATK)**: `hado90` (Kurohitsugi: +10 vs 100+ HP & binds 1 turn), `illusionswap` (Kyoka Suigetsu: redirects the hit onto another enemy in attacker's arena, or halves), `kyoka` (Hogyoku Evolution: weakens arena enemies by 4 ATK & heals 6 each turn), home `defend hypnosis 1` (stuns & weakens strongest foe when defending in Soul Society).
  - **Inosuke Hashibira (`inosuke`, Demon Slayer, Inferno, R, 95 HP, 26 ATK)**: `crazycutting` (+8 solo & 6 splash), `flexjoints` (-8 dmg & leaps to open arena below half HP), `boarrush` (Spatial Awareness: strips guard & sandUp on play), home `attack boarfury 5` (+5 ATK after attacking while hurt).
  - Added all 5 to themed banners (`hunters`, `kaiju`, `leaf`, `seireitei`, `mugen`, `strongest`, `duel`), `allBanner` (55 fighters), and higher PvE stages (`levels.js`).
- **Banner History & Pull Log (`src/engine/banners.js`, `src/ui/gacha.js`, `index.html`)**:
  - Added pure `bannerHistory(list, now, past, future)` with safe negative-modulo indexing for past UTC days.
  - Added `Banner History & Schedule` tab on `#gacha` to inspect past/active/upcoming banners, featured cards, and effective rates, plus a persistent `Recent Pull History` log (last 20 pulls).
- **Phase 7 Battle Animations & Arena Visuals (`src/engine/events.js`, `src/ui/battle.js`, `src/ui/online.js`, `index.html`)**:
  - Enriched `describe()` with `kind`, `element`, and status-effect pops (`Burn!`, `Poison!`, `Bound!`, `No Guard!`, `Shield!`, `Guard!`).
  - Added elemental strike highlights (`hit-Aqua/Inferno/Terra/Volt`), card entrance (`.entering`), defend shield pulse (`.shielding`), Core damage pop (`.core-pop`), and redesigned `.arena-pick` cards for Offline and Online setup.
- **Verification**: `npm test` 62/62 pass (`tests/roster5.test.js`, `tests/banners.test.js`, `tests/events.test.js` added/updated); `node tools/balance.js 600` 600/600 finished (avg 15.8 turns/player, first player wins 59.2%; Aizen 62.0%, Aki 53.5%, Sasuke 50.2%, Hoshina 47.9%, Inosuke 45.6%). Single-file bundle syntax verified with `node --check`.

## Build 23 - 14-Stage Full-Anime PvE Campaign, Solo Twin-Pick Draft vs AI & Battle Turn HUD
- **Full 10-Anime PvE Campaign (`src/engine/levels.js`, `tests/levels.test.js`)**:
  - Added Stages 11–14 covering the remaining 4 anime: Stage 11 (`jeju-raid`, Solo Leveling, Boss Ant King Beru, Core 330), Stage 12 (`abyssal-cleaners`, Gachiakuta, Core 345), Stage 13 (`kaiju-outbreak`, Kaiju No. 8, Boss Kaiju No. 9, Core 365), and Stage 14 (`plus-ultra-summit`, My Hero Academia, Boss Symbol of Chaos, Core 390).
- **Solo Twin-Pick Draft vs AI (`src/ui/draft.js`, `src/ui/app.js`)**:
  - `#draft` now offers two tabs: `Solo Draft vs AI (All Fighters)` (lets any player draft from all 55 characters against AI and battle offline via `battleDraft`) and `Online Draft (With a Friend)`.
- **Battle HUD & Home Summary (`src/ui/battle.js`, `src/ui/app.js`, `index.html`)**:
  - Added a live `.turn-bar` above the battle HUD showing `Turn N`, `Your Turn / Enemy Turn`, and `Core locked until Turn 3` vs `Core UNLOCKED!`, plus `open · Core Ready` markers on open arenas once Core unlocks.
  - Home account summary now displays `Fighters: X/55` and `Campaign: Y/14`.
- **One-Click Game & Server Launcher (`../Play Three Gates.bat`, `start.bat`)**:
  - Added root-level `Play Three Gates.bat` and upgraded `start.bat` to check if the server is already running, launch `node server/serve.js` minimized if needed, wait for `/api/time`, and open `http://localhost:3000`.
- **Verification**: `npm test` 62/62 pass; single-file bundle syntax verified with `node --check`.

## Build 24 - 5 More Brand-New Characters (60 Total)
- **5 New Characters Added (Zero Alt-Versions, Unique Anime Kits)**:
  - **Yuta Okkotsu (`yuta`, Jujutsu Kaisen, Terra, SSR, 110 HP, 35 ATK)**: `copykatana` (+10 vs 30+ ATK & blocks guard), `rikaguard` (-12 dmg & heals most wounded ally 12), `mimicry` (heals arena allies 8/turn & copies +5 ATK if outmatched), home `play rika 1` (manifests Rika 36 HP / 22 ATK in Shibuya, or heals team 15).
  - **Thomas Andre (`thomas`, Solo Leveling, Terra, SSR, 130 HP, 34 ATK)**: `powersmash` (+12 vs lower max HP & breaks guard), `reinforce` (-14 dmg & 8 counter), `capture` (pulls strongest distant enemy on play/move & strips guard), home `hurt goliath 6` (+6 max HP, +6 HP, +4 ATK when hit in Jeju Island).
  - **Jabber Wonger (`jabber`, Gachiakuta, Aqua, SR, 95 HP, 31 ATK)**: `mancira` (poison stack +8 dmg below max HP), `clawparry` (-8 dmg, poisons attacker, +4 ATK), `thrill` (+6 ATK whenever wounded & surviving), home `attack neurotoxin 1` (+1 poison & blocks guard in The Pit).
  - **Akaza (`akaza`, Demon Slayer, Inferno, SR, 105 HP, 32 ATK)**: `airtype` (Compass Lock pierces & +12 vs 30+ ATK), `compassguard` (-10 dmg & 10 counter vs 30+ ATK), `uppermoon3` (heals 10/turn & blasts highest-ATK foe for 6), home `kill compass 10` (heals 10 & blasts arena enemies 10 on kill in Natagumo).
  - **Denki Kaminari (`kaminari`, My Hero Academia, Volt, R, 90 HP, 25 ATK)**: `indiscriminate` (+10 & 7 splash to other foes, then short-circuits/stuns self 1 turn), `humanbattery` (-6 dmg & shocks attacker noDefend), `electrification` (zaps arena foes for 6 on play), home `defend discharge 8` (discharges 8 to all foes here when defending in U.A.).
  - Updated `src/data/banners.js` (`allBanner` = 60 fighters), `src/engine/levels.js` (included in PvE decks), `assets/characters/NAMES.txt`, and `src/engine/ai.js`.
- **Verification**: `npm test` 64/64 pass (`tests/roster6.test.js`); `node tools/balance.js 600` 600/600 finished (avg 15.7 turns/player, first player wins 54.3%; Yuta 57.2%, Thomas 55.2%, Jabber 49.6%, Akaza 48.1%, Kaminari 45.5%). Single-file bundle syntax verified with `node --check`.

## Build 25 - Phase 1: Elemental Role Stat Identity & Signature Upgrades (60 Characters)
- **Elemental Role Stat Bands (`src/data/sample.js`, `src/ui/detail.js`, `tests/match.test.js`)**:
  - **Terra (Tank & Team Support)**: High HP (`115–150`), Low ATK (`16–28`) — shields, heals, cleanses, and buffs allies.
  - **Inferno (Heavy Direct Damage)**: Highest ATK (`28–42`), Lower HP (`85–110`) — burst damage, burn, and lane splash.
  - **Volt (Speed & Multi-Hit)**: Light HP (`78–98`), Crisp ATK (`26–37`) — multi-hits, follow-up strikes, free moves, and tempo.
  - **Aqua (Control & Debuffs)**: Balanced HP (`98–120`), Tactical ATK (`22–32`) — stun, freeze, bind, poison, weaken, and disruption.
- **Upgraded 5 Legacy Signatures + Terra Support Hooks (`src/engine/abilities.js`, `src/data/sample.js`, `src/data/reasons.js`)**:
  - **Yuji (`counter`)**: Still counters for 15 when defending, plus +10 vs defending foes and +5 ATK on kill.
  - **Armin (`plan`)**: Draws 1 card when played AND weakens strongest arena enemy by 5 ATK + blocks its guard (`noDefend`).
  - **Sakura (`medic`)**: Heals most hurt ally by 15/turn AND cleanses Burn, Poison, and Freeze.
  - **Chad (`bodyguard`)**: +20 HP to Chad beside an ally, heals weakest ally there 10, and shields it (`sandUp`).
  - **Sasha (`hunter`)**: Kill draws 1 card AND heals weakest ally by 10.
  - **Terra Support Polish**: Reiner (`armor`) shields weakest ally when defending; Gaara (`sandshield`) shields an ally on play; Rengoku (`resolve`) rallies arena allies +6 ATK on trigger.
- **Verification**: `npm test` 66/66 pass (added `elemental roles enforce clear stat bands` + `upgraded signatures` tests); `node tools/balance.js 600` 600/600 finished (avg 15.7 turns/player, first player wins 58.5%; Top 4 cover all 4 elements: Aizen 61.1%, Jinwoo 58.8%, Yuta 57.1%, Sukuna 55.4%; spread 42.4%–61.1%). Single-file bundle syntax verified with `node --check`.

## Build 26 - Phase 1 Completion: Second-Player Catch-Up Rule (6 Starting Cards)
- **A/B Balance Benchmarks (`400` AI matches each)**:
  - Baseline (`P1 plays=4, P2 hand=5`): first player wins **58.5%** (avg 15.7 turns).
  - Option B (`P1 Turn-1 plays=3`): first player wins **62.0%** (worse).
  - Option A+B (`P2 hand=6 & P1 Turn-1 plays=3`): first player wins **58.0%**.
  - Option A2 (`P2 hand=6 & P2 Turn-1 plays=5`): first player wins **55.0%**.
  - Option A3 (`P2 hand=6 & P2 Core=220`): first player wins **55.3%** (avg 16.1 turns).
  - **Winner — Option A (`secondStartHand: 6`)**: simplest, cleanest rule, brings first-player win rate down to **55.0%** (avg 15.9 turns) without altering Core HP or star counts.
- **Implemented (`src/engine/config.js`, `src/engine/match.js`, `tests/match.test.js`, `tests/rooms.test.js`)**: Player 2 starts with 6 cards in hand (`PROPOSED.secondStartHand: 6`) while Player 1 starts with 5 (`PROPOSED.startHand: 5`).
- **Verification**: `npm test` 67/67 pass; single-file bundle syntax verified with `node --check`.

## Build 27 - 3 New Characters (63 Total, incl. Chainsaw Man SSR Reze)
- **3 New Characters Added (`src/data/sample.js`, `src/data/names.js`, `src/data/reasons.js`, `src/data/banners.js`, `src/engine/abilities.js`, `src/engine/styles.js`, `src/engine/home.js`, `src/engine/ai.js`, `src/engine/levels.js`, `assets/characters/NAMES.txt`)**:
  - **Reze (`reze`, Chainsaw Man, Inferno, SSR, 105 HP, 37 ATK)**: First Chainsaw Man SSR! `bombspark` (+10 vs 80+ HP & 10 splash), `fuseevade` (-12 dmg, 2-turn Burn, 10 counter), `bombhybrid` (kills detonate 12 to arena foes & 8 to enemy Core), home `core bombard 10`.
  - **Erwin Smith (`erwin`, Attack on Titan, Terra, SR, 135 HP, 23 ATK)**: `cavalrycharge` (+4 per ally on board & +3 ATK to lane allies), `commandstand` (-12 dmg & heals lane allies 8), `vanguard` (when he falls, surviving allies gain +8 ATK & +10 HP), home `play sasageyo 6` (rallies entire board +6 ATK & shields weakest ally in Shiganshina).
  - **Shikamaru Nara (`shikamaru`, Naruto, Aqua, SR, 106 HP, 24 ATK)**: `shadowstitch` (+10 vs debuffed foes, binds 1 turn & noDefend), `shadowneck` (-10 dmg, binds attacker 1 turn & -5 ATK), `iq200` (each turn binds strongest foe & draws if outnumbered), home `defend shadowbind 1` (binds 2 strongest foes & -4 ATK in Hidden Leaf).
  - Updated `allBanner` (`63` fighters) and themed banners (`hunters`, `paradis`, `leaf`, `strongest`, `duel`).
- **Verification**: `npm test` 69/69 pass (`tests/roster7.test.js`); single-file bundle syntax verified with `node --check`.

## Build 28 - Phase 2: Richer Offline PvE Rewards, Daily Missions, Smart AI & Match Resume
- **Boosted PvE Stage & Replay Rewards (`src/engine/levels.js`)**:
  - First-clear rewards raised to **3–15 Tickets + 20–120 Shards** per stage (`117` total first-clear tickets across 14 stages).
  - Repeat-clear (replay) rewards now grant **1–3 Tickets + 15–60 Shards** (`replayTickets` + `replayShards`) so replaying cleared stages continues feeding Gacha Tickets.
- **Daily Missions (`src/engine/missions.js`, `server/db.js`, `server/serve.js`, `src/ui/save.js`, `src/ui/battle.js`, `build.py`)**:
  - Added 4 UTC-daily missions (`pve_1`: +3t/+30s, `pve_3`: +5t/+50s, `boss_1`: +5t/+60s, `ko_10`: +4t/+40s — up to +17 extra tickets & +180 shards/day), stored in SQLite (`missions_json` with safe `ALTER TABLE` migration) and `localStorage` for guests, with `POST /api/account/claim`.
- **Smart Offline AI & Match Resume (`src/engine/ai.js`, `src/ui/battle.js`, `index.html`)**:
  - AI now scores targets around `infinity` immunity, `guardian` priority, `VALUE_PERKS` (`symbolpeace`, `medic`, `shrine`, `kyoka`, `monarch`), debuffed/low-HP kills, and reflect/counter risks.
  - Added `localStorage` auto-save (`offlineMatch`) for active PvE stages with a `Resume Match / Discard` banner on `#offline`.
- **Verification**: `npm test` 71/71 pass (`tests/missions.test.js`, updated `levels.test.js`, `db.test.js`, `match.test.js`); single-file bundle syntax verified with `node --check`.

## Build 29 - Phase 5: Card Face v3, Battle Slash Animations, Custom Character Voices & Gacha Summon Stage
- **Card Face v3 (`src/ui/cardface.js`, `index.html`)**:
  - Upgraded card frames with radial elemental aura vignette, metallic double bevels, sleek `.plate` name banner, glowing double-ring elemental emblem, SSR royal crown crest (`♛`) + prismatic gold foil, and smooth hover lift.
- **Battle Animations & Layered SFX (`src/ui/battle.js`, `src/ui/sfx.js`, `src/engine/events.js`, `index.html`)**:
  - Added elemental `.slash` strike animations (`hit-Aqua/Inferno/Terra/Volt`), `.entering` summon burst, `.shielding` barrier dome pulse, `.acting` forward lunge, and `.dying` KO dissolve.
  - Upgraded Web Audio synthesizer (`src/ui/sfx.js`) with noise bursts + multi-oscillator chimes for attacks, KOs, Core hits, shields, charges, and SR/SSR summon fanfares.
- **Per-Character Voice Lines (`server/audio.js`, `server/serve.js`, `src/ui/sfx.js`, `src/ui/app.js`, `src/ui/artstatus.js`, `assets/audio/NAMES.txt`)**:
  - Auto-scans `../my-audio/characters/` (and `assets/audio/`) for `enter`, `attack`, and `defend` voice clips (supports both `yuji_attack.mp3` and `yuji/attack.mp3`), serves `/api/audio-map` and `/audio-status`, plays character voices during battle frames, and displays voice coverage in Settings.
- **Gacha Summon Reveal Overlay (`src/ui/gacha.js`, `index.html`)**:
  - Added dramatic `.gc-modal` summon portal & sequential card-flip reveal scaled by best rarity (`R` steel gate, `SR` violet resonance, `SSR` cosmic golden-ray awakening + fanfare), with `Skip Reveal` & `Escape` controls.
- **Verification**: `npm test` 72/72 pass (`tests/audio.test.js`); single-file bundle syntax verified with `node --check`.

## Build 30 - Battlefield Portrait Clarity (Name & HP Below Portrait)
- **Battlefield Unit Card Layout (`src/ui/cardface.js`, `src/ui/battle.js`, `index.html`)**:
  - Added `opts.minimal` mode in `cardFace()` for battlefield units so no name plate or HP bar overlays the character portrait.
  - Wrapped battlefield units in `.unit-cell` with the pure character portrait card on top and a compact `.unit-meta` bar directly underneath displaying the character name, `▲/▼` buff/debuff indicators, and HP bar (preventing text overlap and keeping artwork unobstructed).
  - Fixed hand/collection card proportions (`aspect-ratio: 17/21`) and `padding: 0` so bottom card names are never clipped, and added a dark gradient backdrop (`.arena-hdr`) behind arena titles/effects for contrast.

## Build 31 - Global Visual Direction Overhaul (All Menus & Screens)
- **Cohesive Frosted Glass Theme (`index.html`)**: Unified dark-indigo & crimson-gold visual system across `<nav>`, buttons, inputs/dropdowns, hero panel, stat pills, progress bars, and rounded-chamfer panels.
- **Home & Arena Showcase (`src/ui/app.js`)**: Added `.home-stats` stat pills, icon-badged `.menu` cards (`⚔️`, `🎴`, `🌐`, `🃏`, `📚`, `✨`, `⚙️`), and `.arena-show` cards displaying anime world + arena effect cleanly.
- **Offline, Gacha, Decks, Online & Settings (`src/ui/battle.js`, `src/ui/gacha.js`, `src/ui/decks.js`, `src/ui/online.js`, `src/ui/artstatus.js`)**: Added visual `.m-prog` bars to Daily Missions, `.gc-pills` + `.gc-pity` progress bar on Gacha, `.dk-bar` deck fill meter on Decks, glowing `.ol-code` room code box on Online, and organized collapsible `<details>` asset lists on Settings.
- **Verification**: `npm test` 72/72 pass; single-file bundle syntax verified with `node --check`.

## Build 32 - Phase 3: Multi-Deck Slots, Deck Cost/Element Breakdown & Server-Synced Pull History
- **3 Named Deck Slots (`src/engine/deck.js`, `server/db.js`, `server/serve.js`, `src/ui/save.js`, `src/ui/decks.js`)**:
  - Added `normalizeDecks`, `saveDeckSlot`, and `selectDeckSlot` supporting 3 customizable named slots (`Deck 1..3`) while keeping `save.deck` synced to the active slot for online/offline compatibility.
  - Added SQLite `decks_json` column (with safe `ALTER TABLE` migration) and `POST /api/account/deckSlot`.
  - Upgraded `#decks` with slot tabs, deck rename input, `Auto-fill Best` vs `Auto-fill Balanced`, Anime filter, average star-cost (`Avg Cost: X★`), and element distribution pills (`Terra / Inferno / Volt / Aqua`).
- **Server-Synced Gacha Pull History (`server/db.js`, `src/ui/save.js`, `src/ui/gacha.js`)**:
  - Added `pull_log_json` in SQLite (with safe `ALTER TABLE` migration) storing the last 30 pull sessions per account, plus guest fallback in `store.data.pullLog`.
- **Verification**: `npm test` 74/74 pass (`tests/decks.test.js`); single-file bundle syntax verified with `node --check`.

## Build 33 - One-Click Cloudflare + Server Launcher & Invite Link
- **Cloudflare Quick Tunnel Launcher (`server/launch.js`, `start.bat`, `../Play Three Gates.bat`)**:
  - `Play Three Gates.bat` -> `start.bat` -> `node server/launch.js` automatically starts `server/serve.js` (if not already running), launches `cloudflared tunnel --url http://127.0.0.1:3000 --no-autoupdate`, waits for the `https://*.trycloudflare.com` URL to resolve, copies it to clipboard, prints it clearly, and opens the browser to the live Cloudflare link (falling back to `http://localhost:3000` if `cloudflared` or internet is unavailable, or with `--local`).
- **Online Invite Share (`src/ui/online.js`)**:
  - Added `Copy Invite Link` next to `Copy Code` in Online/Draft waiting rooms so hosts can share the live Cloudflare URL + room code in one click.
- **Verification**: `npm test` 76/76 pass (`tests/launch.test.js`); single-file bundle syntax verified with `node --check`.

## Build 34 - Launcher DNS Fix, Packaging Rule & 3 New Characters (66 Total)
- **Cloudflare Launcher Fix (`server/launch.js`, `start.bat`)**:
  - Polls `trycloudflare.com` authoritative NS (`resolveNs`/`resolve4`) before touching Windows/recursive DNS (avoiding the 60s SOA `minttl` negative-cache trap), enforces `--edge-ip-version 4` with automatic `--protocol http2` fallback, uses PowerShell `Start-Process` to reliably open the browser on Windows, and verifies live HTTP 200 reachability.
- **Stop & Package Workflow (`AGENTS.md`, `tools/pack.mjs`, `package.json`, `tests/pack.test.js`)**:
  - Added `npm run pack` (`tools/pack.mjs`) generating `Three-Gates-Full.zip` at workspace root (excluding runtime `*.sqlite*`, `tunnel-url.txt`, `node_modules`) and persisted mandatory low-token stop & package rules in `AGENTS.md` and `docs/HANDOFF_PROMPT.md`.
- **Eighth Roster Batch (`src/data/sample.js`, `src/data/names.js`, `src/data/reasons.js`, `src/data/banners.js`, `src/engine/{abilities,styles,home}.js`, `assets/{characters,audio}/NAMES.txt`, `tests/roster8.test.js`)**:
  - Added **Gen Narumi** (`kaiju8`, SSR, Volt, 96 HP / 36 ATK), **Giyu Tomioka** (`ds`, SR, Aqua, 112 HP / 25 ATK), and **Go Gunhee** (`sl`, SR, Terra, 140 HP / 24 ATK), bringing the roster to 66 characters with full banner coverage and anime-accurate kits.
- **Verification**: `npm test` 80/80 pass (`tests/roster8.test.js`, `tests/pack.test.js`).

## Coin toss + second-player bonus
- src/ui/coin.js (animation), createMatch(arenas, decks, first), PROPOSED.secondBonusStars = 2 (first turn only). Tests: 82 pass. Not yet checked visually in a browser.

## Build 35 - Element Passives (Aqua / Terra / Inferno / Volt)
- **Rules (`src/engine/config.js` `ELEMENT`, `src/engine/match.js`)** - all values PROPOSED, same for every character of an element:
  - **Aqua (Tidebound)**: can never be stunned or debuffed by enemies (stun, freeze/no-defend, bind, dazed, nailed, burn, poison, ATK loss). Enforced in `finish()` of `apply`, so it covers every present and future ability.
  - **Terra (Bedrock)**: takes 15% less damage from enemy attacks (after all other reductions; burn/poison/self-cost unaffected).
  - **Inferno (Blaze)**: Core attacks deal +10% (owner said +25% was too much; applied before Symbol of Peace).
  - **Volt (Flash)**: first move each turn costs no Action and does not mark the unit as acted. Further moves cost a normal Action.
- **UI (`src/ui/detail.js`)**: "Element passive" row + live Bedrock / Flash ready indicators.
- **Build (`build.py`)**: bundle defines `E = ELEMENT`.
- **Tests**: `tests/elements.test.js`; `npm test` 87/87 pass. Not yet checked visually in a browser.

## Effect sources (buff/debuff "from whom")
- `apply()` in `src/engine/match.js` now records the character that caused each tracked effect in `unit.fx` (atk, maxHp, stunned, noDefend, rooted, burn, poison, dazed, nailed, sandUp). Done by `through(source, fn)` wrappers around every ability/style/defense call; defender effects on the attacker are credited to the defender.
- `dtEffects()` in `src/ui/detail.js` shows it in "Active effects": e.g. "-10 attack from Rukia Kuchiki", "Stunned (from Megumi Fushiguro)". Anything untraceable (stage boost, entry bonus) shows as "other sources".
- Tests: `tests/sources.test.js` (90 passing in total).

## Suggested combos (per character)
- New `src/data/combos.js`: every one of the 69 characters has `{ with: [partner ids], text }` — best partners and the play order that gets the most out of the character, written against the real abilities.
- `src/data/sample.js` attaches it as `character.combo`; `src/ui/detail.js` shows a "Suggested combo: X + Y + Z" row on the character sheet (above the arena effect).
- Test: `tests/combos.test.js` (every character has a combo, partners exist). `npm test` 91/91 pass. Not yet checked visually in a browser. New characters must get an entry in combos.js (the test fails otherwise).

## Damage preview when choosing an attack target
- `src/engine/match.js`: new `previewAttack(state, cmd)` and `previewCore(state, cmd)`. They dry-run the real `apply()` on a copy (state is never changed), so every bonus, defense and follow-up hit on the target is already counted. `previewAttack` returns `{ damage, hpBefore, hpAfter, killed, won }`.
- `src/ui/battle.js`: after pressing Attack, each attackable enemy shows a badge "-N / HP a → b" ("KO" when it would die, "KO · WIN" if it ends the match). The "Attack Core" button shows "(-N)". Works offline, in draft and online (it uses the same view the game already uses for `can()`).
- Only the damage to the target itself is shown (splash/recoil on other units is not).
- `build.py`: added the missing `data/combos` file (the single-file build was crashing with "combos is not defined").
- Tests: `tests/preview.test.js`; `npm test` 93/93 pass. Checked once in a browser (badge shows on the target). Drag-and-drop attacks have no preview (only the Attack button flow).

## Build 36 - Frieren (SSR Aqua) + new anime "Frieren: Beyond Journey's End" (67 characters, 11 arenas)
- **Character (`src/data/sample.js`, `names.js`, `reasons.js`, `combos.js`, `banners.js`)**: Frieren (`frieren`, anime `frieren`, **SSR**, Aqua, 112 HP / 30 ATK). Rarity reasoning: among the strongest mages in her series (mana comparable only to Serie, slayer of demons such as Aura), immune to most mental magic; Aqua fits her analysis/control kit and the Aqua passive (immune to debuffs). All values PROPOSED.
  - Attack `spellcycle` (Zoltraak / Judradjim / Vollzanbel rotation): Zoltraak pierces defense; Judradjim +8 and paralyzes (target skips its next turn); Vollzanbel 2-turn Burn, strips guard/shield and scorches 6 max HP. State `u.spell` (0..2).
  - Defense `hexward` (Layered Defensive Magic): first two hits each round (per `s.turnNo`) are halved again. State `t.wardTurn`, `t.layers`.
  - Signature `manasuppression`: +1 Mana at the start of each of her turns (max 3); the next attack releases all Mana for +5 damage each. State `u.mana`.
  - Home `turn dispel 6` in new arena **Aureole** (`aureole`, effect +3 attack and heal 3): at the start of her turn every enemy here loses guard/shield and up to 6 traced attack buffs (`fx.atk`). New engine effect `dispel` in `src/engine/home.js`.
- **New anime**: `frieren` added to the anime name tables in `src/ui/detail.js`, `app.js`, `decks.js`; new arena `aureole`; art/audio/arena name lists updated (`assets/*/NAMES.txt`). Character sheet shows "Mana stored" and "Next spell".
- **Banners**: added to "Strongest of Every World" and the permanent All-Worlds banner (now 67). No dedicated banner yet: a one-card banner would always give her (the banner code moves all rate to the rarity it has). Add Fern/Stark or a "Mages" crossover banner first (owner decision; it would change the 24h rotation order).
- **AI**: `hexward` added to `GUARD_STYLES` (`src/engine/ai.js`). No PvE stage uses her yet (stage decks unchanged).
- **Tests**: `tests/roster9.test.js` (6 tests). `npm test` 99/99 pass. `tools/balance.js` 1500 AI matches: Frieren 52.4% (SSRs range 50-59%, first player 52.1%). Single-file bundle (`build.py`) built and `node --check` OK. Not yet checked visually in a browser.
- **Art**: no Frieren image yet; put `frieren.jpg` (or any spelling of her name) in `../my-art/characters` and `aureole` in `../my-art/arenas`.

## Build 37 - Muzan Kibutsuji (SSR Terra, Demon Slayer) — randomly chosen new character (68 characters)
- **Character (`src/data/sample.js`, `names.js`, `reasons.js`, `combos.js`, `banners.js`)**: Muzan Kibutsuji (`muzan`, anime `ds`, **SSR**, Terra, 138 HP / 28 ATK). All values PROPOSED. No existing character was changed. Redesigned once after owner feedback ("not special enough") around his lore.
  - Attack `cellrupture` (Blood Infusion): a surviving target gets +1 Poison (max 4); a target he KILLS rises as a Newborn Demon token on his side (20 HP, 18 ATK, max 2 on board).
  - Defense `adaptation` (Adaptive Flesh): each defended hit hurts 3 less than the last (max -15, state `t.adapt`); Inferno attackers (sunlight) deal +10 (counterplay). In `GUARD_STYLES` of `ai.js`.
  - Signature `bodyfragments` (Five Brains, Seven Hearts): the first time he would fall he survives at 25 HP and a Flesh Fragment token (14 HP, 16 ATK) appears in every other arena; fragments still alive at the start of his next turn flow back into him (+15 HP each). Second fall is real (`u.shattered`). `match.js` now passes `s` to `die` hooks.
  - Home `hurt leech 8` (Natagumo arena): when hit, the weakest enemy here takes 8 and he heals 8.
- **Banners**: "Mugen Train & Hashira" and "Strongest of Every World"; All-Worlds pool says 68.
- **Tests**: `tests/roster10.test.js` (5 tests). `npm test` 104/104. `tools/balance.js` 1500 AI matches: Muzan 56.6% (SSR range 50-59%), first player 53.1%. Not checked visually in a browser.
- **Art/audio**: put `muzan.jpg` in `../my-art/characters`; voice lines `muzan_enter / muzan_attack / muzan_defend`.

## Build 38 - Endeavor (SSR Inferno, My Hero Academia) — randomly chosen new character (69 characters)
- **Character**: Endeavor (`endeavor`, anime `mha`, **SSR**, Inferno, 108 HP / 37 ATK). All values PROPOSED; no existing character changed. (Beru was rolled first but skipped: `beru` is already the id of Jinwoo's summon token.)
  - Attack `prominence` (Flashfire Fist → Prominence Burn): each attack builds Heat (+3 attack per Heat, max 3). With 3 Heat the next attack is Prominence Burn: every enemy in the target's arena takes 10 and burns 2 turns, he takes 12 recoil, Heat resets (`u.heat`).
  - Defense `flamewall` (Hellflame Wall): takes 8 less and sets the attacker on fire (1-turn Burn). In `GUARD_STYLES` of `ai.js`.
  - Signature `hellflame`: at the start of his turn each burning enemy in his arena takes 4 extra and heals him 4. Atonement (`allyDie`): once per match, if Todoroki would fall beside him, Endeavor takes the blow (-25 HP) and Shoto survives at 20 HP (`u.vowed`).
  - Home `attack blast 5` (U.A. Training Ground): after attacking, enemies here take 5.
- **Banners**: "Plus Ultra: U.A. Heroes" and "Strongest of Every World"; All-Worlds pool says 69. Character sheet shows "Heat".
- **Tests**: `tests/roster11.test.js` (5 tests); `npm test` 109/109. `tools/balance.js` 1500 matches: Endeavor 54.4%, Muzan 55.6%, first player 52.2%. Not checked visually in a browser.
- **Art/audio**: `endeavor.jpg` in `../my-art/characters`; voice lines `endeavor_enter / endeavor_attack / endeavor_defend`.

## Build 39 - Rock Lee (R Volt, Naruto) and Fern (SR Volt, Frieren) — randomly chosen (71 characters)
- All values PROPOSED; no existing character changed. Lee is added to the "Rivals and Duels" banner (not Leaf: `tests/banners.test.js` requires the Leaf banner to have no R). Fern is only in the All-Worlds pool: a Frieren/Fern banner would change the 24h rotation (owner decision).
- **Rock Lee** (`lee`, R, Volt, 82 HP / 29 ATK): attack `leafcombo` (Consecutive Normal Hits: +5 per earlier hit on the same target, max +15, chain breaks on target switch/kill; `u.combo`, `u.comboOn`); defense `weights` (-6 damage; the first defended hit drops his weights: +8 attack once, `t.weightsOff`); signature `eightgates` (+2 attack at the start of each turn, max +8 `u.trained`; first time hurt below a third of HP opens a Gate: +10 attack, `u.gateOpen`); home `play power 5` (Hidden Leaf).
- **Fern** (`fern`, SR, Volt, 88 HP / 32 ATK): attack `rapidzoltraak` (second shot for half ATK on the target, or another enemy if it fell; pierces defense while Frieren is on your board); defense `mageward` (absorbs the first 14 damage of each round, then 4; `t.wardRound`, `t.wardLeft`; in `GUARD_STYLES`); signature `apprentice` (draws a card when played; +1 Mana to Frieren each turn if she is in her arena); home `kill draw 1` (Aureole).
- Character sheet shows "Combo" and "Training" for Lee. Names, reasons, combos, art/audio lists updated; All-Worlds text says 71.
- **Tests**: `tests/roster12.test.js` (5 tests); `npm test` 114/114. `tools/balance.js` 1500 matches: Lee 47.5% (R range 42-52), Fern 51.7% (SR), first player 52.9%. Not checked visually in a browser.

## Build 40 - Stark (R Terra, Frieren) and Kento Nanami (SR Aqua, Jujutsu Kaisen) - requested by the owner (73 characters)
- All values PROPOSED; no existing character changed. Both have art/audio entries in `assets/*/NAMES.txt`.
- **Stark** (`stark`, R, Terra, 118 HP / 21 ATK): attack `eisenaxe` (+8 vs a defending target before its guard halves it; shatters its shield `sandUp`); defense `trembling` (takes 4 less, 12 less below half HP; in `GUARD_STYLES`); signature `partyfront` (when played beside Frieren or Fern: +15 HP/max HP and a shield on each of them; first time below half HP he gains +10 attack, `u.braved`); home `hurt rally 4` (Aureole: when hit, allies here gain 4 attack). (`defend rally` was already Rengoku's; home pairs must be unique.)
- **Kento Nanami** (`nanami`, SR, Aqua, 108 HP / 27 ATK): attack `ratio` (7:3 weak point: +10 against enemies at 70% HP or more); defense `overtimeguard` (takes 6 less, 12 less once overtime has started; in `GUARD_STYLES`); signature `overtime` (after 3 of his own turns on the board, `u.hours`: +12 damage on every attack and heals 6 each turn); home `attack weaken 4` (Shibuya: enemies here lose 4 attack after he attacks).
- Names, reasons, combos, character sheet lines ("Overtime", "Trembling"), All-Worlds text (73). Nanami added to the "Shibuya Incident" banner; Stark only in the All-Worlds pool (a Frieren banner would change the 24h rotation: owner decision).
- **Tests**: `tests/roster13.test.js` (6 tests). `npm test` 120/120. `tools/balance.js` 1500 matches: Nanami 51.2%, Stark 48.8%, first player 53.3%. Single-file bundle built and `node --check` OK. Not checked visually in a browser.
- **Art/audio**: `stark.jpg`, `nanami.jpg` in `../my-art/characters`; voice lines `stark_enter / stark_attack / stark_defend`, `nanami_enter / nanami_attack / nanami_defend`.

## Build 41 - Mitsuri Kanroji (SR Volt, Demon Slayer) - requested by the owner (74 characters)
- All values PROPOSED; no existing character changed. Added to the "Mugen Train & Hashira" banner; All-Worlds text says 74.
- **Mitsuri** (`mitsuri`, SR, Volt, 92 HP / 28 ATK) - redesigned after owner feedback ("not special"): attack `swayinglove` (the ribbon blade sweeps the whole arena: target takes the full hit, every other enemy here takes a fifth of her ATK and is tangled, -3 attack); defense `whipcoil` (takes 6 less; the attacker is Bound until the end of its next turn, `rooted = 2`; in `GUARD_STYLES`); signature `lovepangs` (+1 Love, max 4, whenever an ally beside her is hurt; her next attack gets +4 damage per Love and heals every ally in her arena 4 per Love, `u.love`); home `hurt mend 8` (Natagumo: when she is hit, allies here heal 8).
- **New engine event** `allyHurt` (`src/engine/match.js`, inside `hit`): fires for each other living unit in the hurt unit's arena; only Mitsuri uses it.
- **Stark buffed (owner approved)**: 118 HP / 24 ATK, Eisen's Axe +10 vs defenders, Party's Vanguard +20 HP, Trembling guard takes 6 less (14 less below half HP).
- **Tests**: `tests/roster14.test.js` (4 tests); `npm test` 124/124. `tools/balance.js` 1200 matches (noise is about +-3 points): Mitsuri 54.1%, Nanami 54.5%, Stark 49.4%, first player 52.3%. Mitsuri/Nanami are at the top of the SR range: review with the owner. Single-file bundle `node --check` OK. Not checked visually.
- **Art/audio**: `mitsuri.jpg`; voice lines `mitsuri_enter / mitsuri_attack / mitsuri_defend`.

## Build 42 - Kinji Hakari (SR Inferno, Jujutsu Kaisen) - requested by the owner (75 characters)
- All values PROPOSED; no existing character changed. Added to the "Shibuya Incident" banner; All-Worlds text says 75.
- **Hakari** (`hakari`, SR, Inferno, 102 HP / 33 ATK): attack `pachinko` (+3 damage per stored Spin, max +9); defense `luckyguard` (takes 8 less; halved again during a Jackpot; in `GUARD_STYLES`); signature `jackpot` (each attack he makes and each hit he takes is a Spin, `u.spins`; at 4 Spins: JACKPOT for 2 of his turns, `u.jackpot`: +10 attack, heals 12 at the start of each turn, cannot fall: stays at 1 HP through the `die` hook; the +10 fades when it ends); home `attack draw 1` (Shibuya: draws a card after attacking). Helper `spinReels` in `src/engine/abilities.js`.
- **Tests**: `tests/roster15.test.js` (4 tests); `npm test` 128/128. `tools/balance.js` 1200 matches (noise about +-3): Hakari 53.9%, Nanami 53.5%, Mitsuri 51.5%, Stark 46.9%, first player 51.4%. Single-file bundle `node --check` OK. Not checked visually.
- **Art/audio**: `hakari.jpg`; voice lines `hakari_enter / hakari_attack / hakari_defend`.

## Build 43 - Phone layout: the whole battle fits one portrait screen (no scrolling)
- **Goal (owner request)**: on a phone, the 3 arenas with their played cards, both Cores, the hand and End turn are all visible together; no vertical scrolling during a match.
- **How it works**: `battle.js` marks the match root with `.bt-root`; `index.html` (last CSS block, `@media (max-width:700px)`) then lays it out as one `100dvh` column: turn line + Core bars + stars on top, the 3 arenas side by side (4 slots per side as 2x2, sized with container-query units so they always fit the height), a fixed "dock" (status line, then Info / Attack / Move / Defend / Core / Cancel, the enemy-turn log + Skip animation, or the win/lose bar), the hand in ONE row (all cards share the width), and End turn + Retreat/Concede in the bottom row. The nav bar is hidden during a match on phones (Retreat / Concede / End of match buttons are the way out).
- **Phone-only behaviour** (`isPhone()` in `battle.js`, width <= 700px): the character sheet opens from an **Info** button (modal) instead of pushing the arenas away; tapping anywhere in a highlighted arena plays/moves the card there (units are small); arena header shows name + short state (open / blocked / Core Ready); unit names are hidden on the field (HP bar only, Info shows the rest); Core button reads "Core -N"; the battle log is hidden. Desktop layout is unchanged (checked with before/after screenshots at 1280 px).
- **Other phone tweaks**: nav is a single swipeable row; Daily Missions and the PvE stage list are 2 columns; `viewport-fit=cover` + safe-area padding.
- **Checked** in headless Chromium at 360x640, 375x667, 390x844 and 412x780: page height equals screen height, no horizontal overflow; tap-to-play, unit select, enemy-turn animation and the result bar all stay on screen. `npm test` 128/128 (engine untouched). Not tried on a real phone / landscape yet.


## Build 44 - Suggested combos removed; Choso and Byakuya Kuchiki added (77 characters)
- **Removed (owner request)**: the "Suggested combo" feature. Deleted `src/data/combos.js` and `tests/combos.test.js`; removed the import and `x.combo` in `src/data/sample.js`, the "Suggested combo" block of the character sheet in `src/ui/detail.js`, `data/combos` from `build.py`, and the combo assertions in `tests/roster9-15`. Rock Lee's in-battle "Combo" hit counter (`leafcombo`) is a different mechanic and stays.
- **New characters (chosen by Claude, owner asked for two; all values PROPOSED, no existing character changed)**:
  - **Choso** (`choso`, JJK, SR, Aqua, 98 HP / 28 ATK) - redesigned once after owner feedback ("not special") around his lore as the eldest Death Painting Womb: attack `piercingblood` (+6 damage; ignores defense on enemies at 60% HP or less); defense `bloodarmor` (takes 7 less, the attacker takes 4, and the next hit on Eso, Kechizu and Yuji beside him is halved); signature `eldestbrother` (when played, his younger brothers Eso and Kechizu appear in his arena as tokens, 16 HP / 13 ATK, as far as there is room; whenever Eso, Kechizu or Yuji falls beside him: +8 attack and heals 12, up to 3 times, `u.grief`, via the `allyDie` hook); home `kill mend 6` (Shibuya).
  - **Byakuya Kuchiki** (`byakuya`, Bleach, SR, Volt, 90 HP / 31 ATK): attack `senbonzakura` (target takes the full hit, every other enemy in the arena takes 6); defense `flashstep` (takes 8 less, the attacker loses 4 attack, min 5); signature `bankai` (played beside Rukia: she gets a shield and he gains +4 attack; the first time he starts a turn below half HP he releases Bankai, once: +10 attack and enemies in his arena lose 4 attack, `u.bankai`); home `attack rally 3` (Soul Society).
- Wired into `sample.js`, `names.js`, `reasons.js`, `styles.js`, `abilities.js`, `ai.js` (`GUARD_STYLES`), `detail.js` (sheet lines "Grief" and "Bankai"), banners (Choso: "Shibuya Incident"; Byakuya: "Rescue in Soul Society"; All-Worlds text says 77) and `assets/*/NAMES.txt`.
- **Tests**: `tests/roster16.test.js` (7 tests); `npm test` 134/134. `tools/balance.js` 1500 AI matches: Choso 52.3% (after the redesign), Byakuya 54.1% (46.9% in the first run: noise is about +-3), first player 51.5%. Single-file bundle (`build.py`) built and `node --check` OK. Not checked visually in a browser.
- **Art/audio**: put `choso.jpg`, `byakuya.jpg` in `../my-art/characters`; voice lines `choso_enter / choso_attack / choso_defend`, `byakuya_enter / byakuya_attack / byakuya_defend`.

## Build 45 - Kobeni Higashiyama (R Terra) and Himeno (SR Aqua), both Chainsaw Man - requested by the owner (79 characters)
- Owner asked for two more characters, one of them R; the picks were left to Claude. All values PROPOSED; no existing character changed. Kobeni is Terra because `tests/match.test.js` requires Volt fighters to have 26+ ATK (an R Volt at 21 ATK failed); Terra needs 115+ HP and at most 28 ATK.
- **Kobeni** (`kobeni`, R, Terra, 115 HP / 19 ATK): attack `panicswing` (+10 damage while she is below max HP); defense `frantic` (the first hit each round misses completely, `t.dodgeRound`; later hits cut by 6; in `GUARD_STYLES`); signature `survivor` (Run Away!: once per match, a fatal blow makes her flee to another arena that has room, with 12 HP, `u.fled`; via the `die` hook; if no arena has room she falls); home `defend heal 8` (Public Safety HQ).
- **Himeno** (`himeno`, SR, Aqua, 98 HP / 26 ATK): attack `ghostarm` (full hit, plus 8 to the weakest enemy in another arena); defense `ghostveil` (takes 6 less and mends her 6; in `GUARD_STYLES`); signature `ghostcontract` (when she falls, via `onDie`: the Ghost Devil token, 40 HP / 30 ATK, rises in her arena and every ally on your board heals 15); home `turn rally 2` (Public Safety HQ).
- Wired into `sample.js`, `names.js`, `reasons.js`, `styles.js`, `abilities.js`, `ai.js`, `detail.js` (sheet line "Run Away"), the "Public Safety Devil Hunters" banner (All-Worlds text says 79) and `assets/*/NAMES.txt`.
- **Tests**: `tests/roster17.test.js` (7 tests); `npm test` 141/141. `tools/balance.js` 1500 AI matches: Kobeni 45.7% (R range 42-52), Himeno 53.9%, Choso 55.1%, Byakuya 52.9%, first player 52.4%. Single-file bundle `node --check` OK. Not checked visually in a browser.
- **Art/audio**: `kobeni.jpg`, `himeno.jpg` in `../my-art/characters`; voice lines `kobeni_enter / kobeni_attack / kobeni_defend`, `himeno_enter / himeno_attack / himeno_defend`.

## Build 46 - Himmel (SSR Terra, Frieren) - requested by the owner (80 characters)
- Owner asked for one more character; the pick was left to Claude. All values PROPOSED; no existing character changed. Only in the All-Worlds pool (a Frieren banner would change the 24h rotation: owner decision).
- **Himmel** (`himmel`, SSR, Terra, 132 HP / 27 ATK): attack `heroblade` (+8 damage when the target is the strongest enemy in its arena); defense `heroshield` (takes 8 less and every ally beside him is shielded, next hit halved; in `GUARD_STYLES`); signature `heroparty` (when played, allies beside him gain +4 attack, +8 for Frieren, Fern and Stark; when he falls, via `onDie`, a Statue of Himmel token, 35 HP / 14 ATK, stays in his arena and every ally there, statue included, gains +6 attack); home `kill rally 3` (Aureole).
- Wired into `sample.js`, `names.js`, `reasons.js`, `styles.js`, `abilities.js`, `ai.js`, `banners.js` (All-Worlds text says 80) and `assets/*/NAMES.txt`.
- **Tests**: `tests/roster18.test.js` (5 tests); `npm test` 146/146. `tools/balance.js` 1500 AI matches: Himmel 55.7% (SSR range 46-60), Himeno 58.6% (53.9% in the previous run: noise is about +-3, review with the owner), first player 54.0%. Single-file bundle `node --check` OK. Not checked visually in a browser.
- **Art/audio**: `himmel.jpg` in `../my-art/characters`; voice lines `himmel_enter / himmel_attack / himmel_defend`.

## Build 47 - Uryu Ishida (R Aqua, Bleach), Jean Kirstein (R Volt, AOT), Toji Fushiguro (SSR Inferno, JJK), Baek Yoonho (SR Terra, Solo Leveling) - requested by the owner (84 characters)
- Owner asked for 4 more characters, two of them R; the picks were left to Claude. All values PROPOSED; no existing character changed.
- **Uryu Ishida** (`uryu`, R, Aqua, 98 HP / 24 ATK): attack `heiligpfeil` (+3 damage; pierces a defending target); defense `blutvene` (takes 5 less, the attacker loses 3 attack, min 5); signature `lastquincy` (when played, Bleach allies beside him +3 attack, Ichigo also shielded; first time below half HP: +6 attack, `u.unleashed`); home `defend weaken 3` (Soul Society). Banner: Rescue in Soul Society.
- **Jean Kirstein** (`jean`, R, Volt, 88 HP / 27 ATK): attack `odmslash` (second cut for a third of his attack on the same target if it survives); defense `ranksguard` (takes 3 less per ally beside him, max 9); signature `leader` (start of his turn, with 2+ allies beside him every ally here +2 attack, max 3 times, `u.lead`); home `move rally 3` (Shiganshina). Banner: War for Paradis.
- **Toji Fushiguro** (`toji`, SSR, Inferno, 96 HP / 38 ATK) - redesigned after owner feedback ("not special"): attack `armory` (Stomach Armory: rotates Inverted Spear of Heaven = pierce + cancels shield, Playful Cloud = +6 and sweeps another enemy for 8, Chain of a Thousand Miles = binds + 5 attack off; `u.weapon`); defense `unseen` (first hit each round from a stronger attacker misses, other hits -6 and counter 8; in `GUARD_STYLES`); signature `sorcererkiller` (ambush: first attack +12, `u.ambush`; +10 vs JJK; +4 attack per kill); home `kill armor 8` (Shibuya). Banner: Rivals and Duels.
- **Baek Yoonho** (`baek`, SR, Terra, 128 HP / 27 ATK) - redesigned after owner feedback: attack `packhunt` (+6; while the White Tiger is in his arena it pounces on the same target for 10 more); defense `tigerbond` (-5 damage, the tiger takes half of the rest; in `GUARD_STYLES`); signature `whitetiger` (when played the White Tiger token, 34 HP / 18 ATK, appears if there is room; when it falls Baek roars once: +10 attack, heals 15, `u.roared`); home `hurt weaken 3` (Jeju Island). Banner: Jeju Island Raid.
- Wired into `sample.js`, `names.js`, `reasons.js`, `styles.js`, `abilities.js`, `ai.js` (`GUARD_STYLES`), `detail.js` (sheet lines "Holding back", "Squad morale", "Next weapon", "Ambush ready", "White Tiger"), `banners.js` (All-Worlds text says 84) and `assets/*/NAMES.txt`.
- **Tests**: `tests/roster19.test.js` (13 tests); `npm test` 160/160. `tools/balance.js` 1500 AI matches: Uryu 46.3% (was 54.0% at 25 ATK / +8, nerfed to 24 ATK / +6), Jean 51-53%, after the redesign Toji 57.3% (SSR range 46-60, upper end), Baek 53.1%, first player 50-53%. Not checked visually in a browser.
- **Art/audio**: `uryu.jpg`, `jean.jpg`, `toji.jpg`, `baek.jpg` in `../my-art/characters`; voice lines `<id>_enter / <id>_attack / <id>_defend`.

## Build 48 - Hinata Hyuga (R Aqua, Naruto) and Dabi (SR Inferno, MHA) - requested by the owner (86 characters)
- Owner asked for 2 more characters; picks left to Claude. All values PROPOSED; no existing character changed. Hinata is only in the All-Worlds pool (the Leaf banner must have no R, `tests/banners.test.js`); Dabi is in "Plus Ultra: U.A. Heroes".
- **Hinata Hyuga** (`hinata`, R, Aqua, 100 HP / 20 ATK): attack `palms` (Gentle Fist: after the hit, 3 palm strikes of a fifth of her attack that ignore guard, then -3 attack on a survivor); defense `kaiten` (Revolving Heaven: first hit each round is turned aside and half is reflected to the attacker; later hits -4; in `GUARD_STYLES`); signature `byakugan` (on play enemies here lose guard and shields; each of her turns the strongest enemy here is Nailed; beside Naruto: +4 attack and Naruto shielded); home `defend mend 8` (Hidden Leaf).
- **Dabi** (`dabi`, SR, Inferno, 94 HP / 33 ATK): attack `blueflame` (+8 against a burning target, then it burns 2 turns; Dabi takes 4); defense `cinderveil` (-5 damage, the attacker burns 2 turns; in `GUARD_STYLES`); signature `cremation` (a kill sets every other enemy in that arena on fire; +12 damage against Endeavor); home `kill weaken 4` (U.A. Training Ground).
- Wired into `sample.js`, `names.js`, `reasons.js`, `styles.js`, `abilities.js`, `ai.js`, `banners.js` (All-Worlds text says 86) and `assets/*/NAMES.txt`.
- **Tests**: `tests/roster20.test.js` (7 tests); `npm test` 167/167. `tools/balance.js` 1500 AI matches: Hinata 48.1% (R range 42-52), Dabi 47.1%, first player 52.9%. Not checked visually in a browser.
- **Art/audio**: `hinata.jpg`, `dabi.jpg` in `../my-art/characters`; voice lines `<id>_enter / <id>_attack / <id>_defend`.

## Build 49 - Minato Namikaze (SSR Volt, Naruto), Hange Zoe (SR Aqua, AOT), Eisen (R Terra, Frieren) - requested by the owner (89 characters)
- Owner asked for 3 more characters; picks left to Claude. Minato and Hange were redesigned once after owner feedback ("no creativity"). All values PROPOSED; no existing character changed. Minato is in "Leaf Village in Peril", Hange in "War for Paradis"; Eisen only in All-Worlds (a Frieren banner would change the 24h rotation: owner decision).
- **Engine additions** (`match.js`): `hooks[perk].anyArena` may now be a function `({u,t,me,foe,s}) => bool`; `hooks[perk].teleport` moves the attacker into the target's arena before the strike; Thunder Spear: any fighter with `u.spear > 0` explodes at the start of its owner's turn (`spear` damage to it, half to every other fighter in its arena). `ai.js` `pickTarget` lets Minato pick kunai-marked enemies in other arenas.
- **Minato** (`minato`, SSR, Volt, 94 HP / 34 ATK): attack `tripronged` (every hit leaves a Flying Thunder God kunai, `t.kunai`, which stays on the enemy; +6 vs a target that already has one); defense `kunaiswap` (first hit each round misses if a kunai-marked enemy is in another arena with room for him: he swaps places and appears there; other hits -8; in `GUARD_STYLES`); signature `hiraishin` (on play the strongest enemy of every other arena gets a kunai; he can attack any kunai-marked enemy in ANY arena, appearing in its arena first if there is room; Reaper Death Seal via `onDie`: the strongest enemy in his arena is sealed into the discard and Naruto, if on your board, gets +10 attack); home `move blitz 1` (Hidden Leaf).
- **Hange Zoe** (`hange`, SR, Aqua, 102 HP / 26 ATK): attack `thunderspear` (normal hit; a surviving target gets a Thunder Spear = 60% of her attack that explodes at the start of its next turn, half to its neighbors; spears stack); defense `spearcounter` (takes 6 less, a 10-damage spear sticks to the attacker; in `GUARD_STYLES`); signature `researcher` (first hit studies the enemy: Nailed; +6 on every later hit on a studied enemy; `u.studied` holds uids; when she falls every studied enemy still on the board takes 15); home `play airstrike 8` (Shiganshina).
- **Eisen** (`eisen`, R, Terra, 128 HP / 21 ATK): attack `heavychop` (+7 vs a defending target, which loses its guard); defense `veteranstand` (takes 7 less, 12 less while Stark is beside him; in `GUARD_STYLES`); signature `warriormaster` (on play beside Stark: Stark +6 attack and a shield; without Stark Eisen shields himself); home `defend armor 10` (Aureole).
- Wired into `sample.js`, `names.js`, `reasons.js`, `styles.js`, `abilities.js`, `ai.js`, `match.js`, `detail.js` (enemy sheet lines "Flying Thunder God kunai" and "Thunder Spear"; Hange sheet line "Studied"), `banners.js` (All-Worlds text says 89) and `assets/*/NAMES.txt`. Minato's attack name is "Rasengan: Fourth Hokage's Spiral" because Naruto already owns "Rasengan".
- **Tests**: `tests/roster21.test.js` (14 tests); `npm test` 180/180. `tools/balance.js` 2500-3000 AI matches: Minato 56.4% (60.5% at 36 ATK / +8, nerfed to 34 ATK / +6), Hange 51.6-53.1%, Eisen 45-50%, first player 52%. Single-file bundle `node --check` OK. Not checked visually in a browser.
- **Art/audio**: `minato.jpg`, `hange.jpg`, `eisen.jpg` in `../my-art/characters`; voice lines `<id>_enter / <id>_attack / <id>_defend`.

## Build 23 - Creative Rework of 8 Early Characters + Makima to SSR
- **Owner request**: Yuji, Mikasa, Nobara, Maki, Denji, Makima, Kikoru and Aki were graded "B" (not creative). All four ability slots of each were rebuilt around real anime/manga moments (`src/engine/abilities.js`, `styles.js`, `home.js`, `match.js`, `src/data/sample.js`, `names.js`, `reasons.js`, `src/ui/detail.js`, `src/engine/ai.js`). Old hooks/styles that tests still use (`counter`, `finisher`, `rebirth`, `prodigy`, `future`, `contract`, `puppet`, `futureeye`...) were left in place, just no longer assigned.
- **New engine pieces**: `delayed` (Divergent Fist's second impact) and `cursed` (Curse Devil's nail) damage is applied at the start of the victim's turn (`match.js`, next to burn/poison); `nails` is cleared on Aqua units like any debuff; an awakened Maki moves for free (like `swift`).
- **Yuji** (Black Flash): Divergent Fist hits again next turn for a third of his attack; hits taken and attacks thrown build Flow, at 2 Flow the next strike is a Black Flash (+100%), then he stays In the Zone (+4 attack, max 3 times); Sukuna's reverse technique saves him once from a fatal blow; home (Shibuya): a kill adds Flow, so the chain continues.
- **Mikasa** (Ackerman): Nape Cut ignores guard on enemies below 60% HP; ODM Parry counter-slashes; rage grows when comrades (Eren x2) are hurt; once per match an Ackerman Awakening saves a falling ally; home (Shiganshina): Eren's scarf heals and shields the most wounded ally each turn.
- **Nobara** (Straw Doll): every hit drives a Nail (max 3, +4 damage each); Resonance echoes through every other nailed enemy anywhere; the 3rd Nail triggers Hairpin (24); defending plants a Nail on the attacker; home (Shibuya): Hairpin Backlash when she is hurt.
- **Maki** (Heavenly Restriction): trained fighter until it awakens (hurt below half HP or a comrade falls): +16 attack, +10 max HP, ignores defense, free moves, kills heal and grow her; Playful Cloud sweeps a second enemy once awakened; Heavenly Speed dodges weak attackers; home: Zen'in massacre on a kill.
- **Denji** (Chainsaw Man): pulls the cord below half HP (+14 attack, +15 HP, bleeds 4/turn unless he killed), kills drink blood (+30 HP), Pochita's heart revives him once, chainsaw arms cut attackers, saw spin hits every other enemy in the arena; home (Public Safety HQ): every hit revs him up.
- **Makima (now SSR, 116 HP / 30 ATK, Aqua)**: Domination on arrival and on attack; Prime Minister's Contract sends half of each wound to the weakest other enemy of the attacker's side; Immortal (sacrifices an ally, puppets first, absorbs a third of its attack, returns with 45 HP); dominated enemies that fall become Puppets (max 2); home: Chief of Public Safety rallies all Chainsaw Man allies.
- **Kikoru** (Numbers Weapon 4): the 94% suit absorbs up to 12 per blow and stores it (max 24); the axe releases it and cleaves a second enemy; every move charges the suit and dives onto the strongest enemy.
- **Aki** (contracts cost lifespan): Kon the Fox Devil appears, bites the strongest enemy and adds a bite to each attack, and can be called again for 8 max HP; Curse Devil's nail costs 6 max HP and kills later (16, or 28 on 100+ max HP); Future Devil's eye foresees the first blow each round; home (Public Safety HQ): pays 4 max HP each turn to curse the strongest enemy.
- **Tests**: new `tests/roster22.test.js` (12 tests). `tests/roster5.test.js` no longer asserts Aki's old card behavior. 191/192 pass (the only failure, `pack.test.js` expecting `Play Three Gates.bat`, was already failing before this build). Balance (`node tools/balance.js 400`): all matches finish, avg 14.8 turns/player, first player 54.3%; the eight characters sit between 49% and 57% win rate (Makima 56.8% as the new SSR).

## Build 50 - Pain (SSR Aqua, Naruto), Kisuke Urahara (SR Volt, Bleach), Mahito (SR Aqua, JJK), Himiko Toga (SR Volt, MHA) - requested by the owner (95 characters)
- New mechanics: hidden traps (`s.traps`, `layTrap`, sprung in `match.js`, shown in the arena header), permanent max-HP loss and Transfigured Human tokens, copying an enemy attack style, pulling/pushing enemies between arenas.
- Tests: `tests/roster23.test.js`; only the older `pack.test.js` failure remains. Balance (1500 AI matches): Pain 51.9%, Mahito 51.9%, Toga 50.4%, Urahara 47.8%. UI not checked in a browser. Art files: `pain`, `urahara`, `mahito`, `toga`.

## Build 51 - Obito Uchiha (SSR Inferno), Zeke Yeager (SR Terra), Tomura Shigaraki (SR Inferno) - requested by the owner (98 characters)
- New mechanics: Kamui banishment (`s.void`, returns after the owner misses a turn), spreading Decay (`u.decay`), arena ruins (removes arena bonus and homes), Pure Titan tokens.
- Tests: `tests/roster24.test.js`; only the older `pack.test.js` failure remains. Balance (1500 AI matches): Zeke 49.2%, Obito 48%, Shigaraki 45.6% (watch). UI not checked in a browser. Art files: `obito`, `zeke`, `shigaraki`.

Session note (ARKAZIN player profile slice): visible product branding updated to ARKAZIN. Added a persistent editable player name (2–20 letters/numbers/spaces/underscore/hyphen), stable ARK-###### player ID, Google avatar, account creation date, and private account details screen. Google email remains account-only and is not used as the public player name. Added a backward-compatible SQLite migration for existing Google accounts, POST /api/account/profile, client save synchronization, Profile navigation, and DB validation tests. Focused DB/auth tests pass; full suite run reached 162 passing tests before the execution window timed out, so a complete suite result is not yet confirmed.

## Gacha & Admin foundation (2026-12-13)
- Added the five currency balance fields to persistent player saves: Standard Tickets (existing `tickets` field), Gold Keys, Shards (existing field), Arena Coins, and Gate Seals.
- New Google accounts now receive the specified one-time starter gift: 100 Standard Tickets and 40 Gold Keys. Existing accounts are not granted the gift again, and their existing balances are retained.
- Added independent Standard and shared Limited/Elemental pity counters plus total-pull tracking fields for the next Gacha implementation stage. Existing pity is migrated into shared pity without resetting it.
- Added server-side admin authorization for the verified Google email configured by `ADMIN_EMAIL` (default: `yokotsko@gmail.com`). Admin-only APIs reject ordinary player accounts.
- Added the first Admin Dashboard screen for manually selecting and saving Standard-pool characters. Featured and Elemental banner controls are not yet implemented.
- Arena Coins are reserved for card customization only. No cosmetic inventory or prices have been created yet, as requested.

## Gacha rate update (2026-12-13)
- Updated the current Gacha engine to the approved base rates from the game specification: SSR 1%, SR 12%, R 87%.
- Implemented the agreed soft-pity curve: pulls 1-90 remain at 1% SSR; from pull 91 onward the chance increases by 0.7 percentage points per pull (1.7% at 91, 8% at 100, 15% at 110, 21.3% at 119); pull 120 guarantees SSR.
- SSR resets the current pity counter. The Gacha screen now displays the SSR probability for the next pull and the 120-pull guarantee progress.
- Updated tests for the rate curve and hard pity. The current legacy Gacha flow still uses its existing single pity counter; routing Standard pity separately from the shared Featured/Elemental pity remains part of the three-gate integration and is not claimed complete here.

## Integrated Three-Gate Gacha & Economy (2026-12-13)
- Replaced the one-pool online Gacha flow with three server-validated gates: Standard (Standard Tickets), Featured and Elemental (Gold Keys). Single/ten pulls cost 1/10 matching keys; 10-pulls guarantee SR or better.
- Standard pity is independent; Featured and Elemental share a separate pity counter. Default SSR/SR/R rates are 1%/12%/87%; Soft Pity starts after pull 90 and adds 0.7 percentage points per pull; hard pity is 120. Rate and pity values can be edited in the Admin Dashboard.
- Standard Wishlist supports up to 3 SSR + 3 SR targets with a 60% matching-rarity selection chance. Featured pulls require a selected SSR target; after a miss, the next Featured SSR is guaranteed to be that target.
- Admin Dashboard now manages the Standard pool, Featured/Elemental banner selections and schedules, banner descriptions/previews, upcoming-banner edits, weekly 25%-off Flash Deals, rates/pity, and configurable Daily/Weekly/Monthly/Optional goals. Admin changes are audited; only the verified configured Google admin can save them.
- Elemental banners are restricted to 12 Standard-eligible characters of the selected element (3 SSR, 5 SR, 4 R). Featured banners require 12 manually selected characters (2 SSR, 6 SR, 4 R) and a 4–7 day schedule. No Limited character is auto-added to Standard or Elemental.
- Added server-side pull transactions, persistent pity/target/wishlist/copy/pass/exchange/goal state, 100-entry pull history, and a 300-entry economy log. Existing player saves are migrated without resetting ownership or currencies.
- Added duplicate progression (max 4 copies), cosmetic-only unlocks at copies 2–4, a five-win PvP Character Mastery Challenge, and 1.5× Shard conversion for copies beyond the fourth. No duplicate/mastery reward changes combat stats.
- Shard Shop prices: R 120, SR 450, SSR 3,000; weekly Flash Deals are exactly 25% off. Monthly Shard Exchange costs 120 Shards per Gold Key (max 15) and 70 per Standard Ticket (max 30).
- Added 250-pull Gate Seal milestones, 1-Seal SR / 2-Seal SSR unlocks, a 30-tier free Monthly Gate Pass, daily mission rewards totalling 15 Tickets / 10 Gold Keys / 200 Shards, first-five daily win rewards, extra-win rewards, PvP win/loss Arena Coins, and PvE Boss Arena Coins. Arena Coins remain reserved for card customization; no cosmetic prices/items were invented.
- Added configurable goal tracking and claiming for daily, weekly, monthly, and one-time optional challenges. Offline guest progress remains local; online account progress remains server-side.
- **Roster constraint:** current character data has Aqua 5 SSR / 16 SR / 3 R and Inferno 11 SSR / 11 SR / 3 R. Both need one additional R character to publish the specified 3 SSR / 5 SR / 4 R Elemental banner. Terra (5/11/6) and Volt (7/16/4) can meet the composition. No new characters were added without approval.
- **Validation:** new Gacha/economy tests cover pity, currencies, target guarantee, 10-pull guarantee, Gate Seals, duplicates, goals, PvP rewards, monthly pass/exchange and Flash Deals. All 226 automated tests passed when run in three groups (50 + 58 + 118). The single combined `npm test` invocation exceeded the execution window, so suites were validated in smaller groups. All source files pass `node --check`. A headless Chromium visual smoke attempt timed out; UI still needs a manual visual QA pass in a regular browser.
- Added per-character Admin metadata for Limited eligibility, Limited-exclusive status, Shard Shop eligibility, and release status/date. Standard eligibility is the explicit Standard-pool selection; current banner availability is derived from scheduled banners. Featured SSR slots must be Limited-exclusive; Elemental banners reject Limited-exclusive or unreleased characters even if someone manually added them to Standard.
- Featured first-SSR target probability defaults to 50% and is configurable in Admin. The target guarantee carries across Featured banner/target changes while the shared Featured/Elemental pity counter remains intact.
- Boss Arena Coin rewards are randomized within the specified 40–60 range. First-five win rewards, additional-win rewards, Gate Pass XP, mastery target, and Gate Pass reward table live in configuration files rather than being scattered through UI logic. Flash Deal prices preserve the exact 25% reduction (the SR price is 337.5 Shards because 25% of 450 is fractional).
- The public Gacha configuration is cached locally after a successful connection so guest/offline play can continue with the same three-gate rules and local-only progression when the server is unavailable.
