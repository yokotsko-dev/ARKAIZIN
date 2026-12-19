# PROJECT_HANDOFF.md: ARKAZIN "Three Gates" visual upgrade

**Current status: Phase 3 (Combat VFX) is IMPLEMENTED and verified (awaiting user review). Phase 4 must NOT start without explicit user approval.**

Project root: `c:\game\test\test ark\ARKAIZEN_0.1_Turso_auto_env\ARKAIZEN-Easy-Admin-Updated\arena-game\` (art/audio assets live in sibling `my-art/` and `my-audio/`). Display name is "ARKAZIN".

Backup checkpoints:
- Pre-Phase 1 baseline: `c:\game\test\test ark\_backup_pre_phase1\arena-game\`
- Pre-Phase 1 Visual Revision: `c:\game\test\test ark\_backup_pre_phase1_rev2\arena-game\`
- Pre-Phase 2: `c:\game\test\test ark\_backup_pre_phase2\arena-game\`
- Pre-Migration: `c:\game\test\test ark\_backup_pre_migration\arena-game\`
- Pre-Board-Card-Polish: `c:\game\test\test ark\_backup_pre_board_polish\arena-game\`

---

## A. BATTLEFIELD CARD PRESENTATION POLISH (COMPLETED)

### A1. What was changed (narrowly scoped to `src/ui/fx/fx.css` only)
1. **Increased Battlefield Card Presence (`4:5` portrait + balanced platform sizing):**
   - Expanded `.bt-stage` desktop max-width from `1300px` (`28px` padding) to `1400px` (`12px` padding) with `14px` arena gaps, increasing desktop card slot width to `99px` (`100–106px` projected) at `1440×900` (`87px` at `1280×760`) with `7px` inter-card gaps (`0px` visual overlap even with 24 cards on board).
   - Tightened `.arena` vertical alignment (`height: auto; max-height: 100%; align-content: center;`) and softened tilt from `rotateX(15deg)` to `rotateX(12deg)` (`perspective: 1180px`) so cards fill their zones purposefully without dead vertical emptiness or heavy perspective foreshortening.
   - Preserved `4:5` portrait card artwork (`97×124` at `1440×900`, `85×109` at `1280×760`, `65×84` at `820×900`, `52×68` at `390×844`) and exact `.slot-empty` footprint alignment.
2. **Unified Card + Nameplate Component (`.unit-cell`):**
   - Merged `<button class="card">` and `<div class="unit-meta">` inside `.unit-cell` (`gap: 0`, unified `border-radius: 10px`, shared `1.5px` antique-gold border, unified grounded contact shadow `0 10px 18px -4px rgba(2,3,7,0.94)`).
   - Top of card uses `border-radius: 8px 8px 0 0; border: 0`; bottom `.unit-meta` (`30px` desktop, `26px` tablet) attaches seamlessly (`border-radius: 0 0 7px 7px; border-top: 1px solid ...`) with side-tinted dark gradients (`.mine` sapphire bottom accent, `.enemy` crimson top accent) and brighter `#fff8eb` character names (`11.5px`).
   - `.unit-cell:has(.card.on)` highlights the entire unified card unit on selection.
   - Mobile (`390×844`) integrates the HP bar bezel cleanly beneath the `4:5` card (`54×83` total unit).

### A2. Files modified
- **Modified:** [fx.css](file:///c:/game/test/test%20ark/ARKAIZEN_0.1_Turso_auto_env/ARKAIZEN-Easy-Admin-Updated/arena-game/src/ui/fx/fx.css) only.
- **Untouched:** `battle.js`, `cardface.js`, `index.html`, `src/engine/*`, `src/data/*`, `server/*`, `tests/*`, `data/*`, `.env`.

### A3. Verification results
- **`npm test` after final edits:** **232 / 232 passed**, 0 failed, 0 skipped.
- **Headless Chrome QA (`verify_board_polish.mjs`):**
  - Empty board (`1440×900`), Partial board (`1440×900`), and Full 24-card board (`4` enemy + `4` player units in all 3 arenas) verified at `1440×900`, `1280×760`, `820×900`, and `390×844`.
  - `overflowX: false`, `overflowY: false`, `outOfArena: 0` on every viewport. Zero visual overlap across all 24 cards (`7px` slot gap).

---

## C. PHASE 3: COMBAT VFX (IMPLEMENTED)

Backup: `_backup_pre_phase3/arena-game/` (copy of project before Phase 3).

### C1. Files
- **Created:** `src/ui/fx/vfx.js` (Canvas 2D VFX system; exports `vfxPlay(root, frame)`, `vfxCancel()`).
- **Modified:** `src/ui/fx/fx.js` (imports vfx; `fxPlay` calls `vfxPlay` when a frame exists and `vfxCancel` on skip; `fxReset` calls `vfxCancel`), `src/ui/fx/fx.css` (appended Phase 3 block: `.vfx-canvas`, hides legacy CSS `.slash` while the canvas is active, restyled `.pop` / `.core-pop` damage numbers via `vfxPop`/`vfxCorePop`, reduced-motion rules).
- **Untouched:** `battle.js`, `index.html`, `src/engine/*`, `src/data/*`, `server/*`, `tests/*`, `data/*`, `.env`.

### C2. Integration
Data source is the `describe()` frame already queued by `battle.js` (`kind, element, actor, target, core[], fx{uid:[{text,kind}]}, transforms`). `battle.js` calls `fxPlay(root,{pick,frame,skip})` after each draw; `fxPlay` starts VFX from that frame. Rects come from `.unit-cell[data-uid] .card`, `.bar.me/.bar.foe` (Core) and `.arena`, captured at frame start. A `lastFrame` guard prevents replay if the same frame is redrawn. One fixed click-through canvas (`z-index:18`, below `.dt-modal` at 20) is created on demand on `document.body` and removed when idle; a single rAF loop runs only while effects live; particle cap 520. Effects finish their own tails across redraws; `Skip animation` and `fxReset` cancel everything. Reduced motion: no canvas, no shake.

### C3. Effects (timing: windup 0ms, impact ~230ms to match legacy `.struck`, KO ~680ms to match legacy dissolve)
- Attack: wind-up ring at attacker, curved comet trail (jagged for Volt, embers for Inferno/Terra), directional tapered slash.
- Impact (light/mid/heavy by HP lost; KO and Core >=6 are heavy): flash, shockwave rings, element debris (Aqua droplets, Inferno rising embers, Terra shards, Volt bolts), arena light pulse, screen shake on `.bt-stage` (mid 2.6px, heavy 5.5px).
- Destruction: flash, ring, debris + card-fragment shatter, arena pulse (existing CSS dissolve still runs).
- Heal (green plus motes), buff/ATK gain (blue chevrons up), debuff/burn/poison/bound (violet-amber chevrons down + dim pulse), guard/shield (hex dome), transform (golden burst + rays), enter/move landing dust, Core hit (impact on bar + screen-edge vignette + heavy shake).
- Blocked/0-damage attack still gets a light impact. Colors per element: Aqua, Inferno, Terra, Volt (neutral gold otherwise).

### C4. Tests
- `npm test`: **232 / 232 passed**, 0 failed, after all edits.
- Headless Chromium harness (mock board DOM + synthetic frames: Volt KO, Inferno hit, Aqua core+heal, Terra guard/debuff/buff/transform, play-enter) at 1440x900 and 390x844: no JS errors, no canvas left after effects, 12 simultaneous rapid attacks + `vfxCancel` leave nothing behind. Screenshots reviewed. Harness was temporary and removed from the repo.

### C5. Limitations / next steps
- Not yet verified inside a full live match (harness used a mock DOM); play one PvE turn to confirm alignment on the real tilted arenas.
- Rects are sampled at frame start; a window resize mid-effect leaves particles at old coordinates for <1.5s.
- Effects are element-wide recipes (4 elements), not per-character. Phase 4 (3 pilot character recipes) is NOT started.

---

## B. HANDOFF SUMMARY (original, pre-Phase 3)

### B1. Protected Systems
- `src/engine/*`, `src/data/*`, `server/*`, `data/*.sqlite*`, `.env`, `tests/*` — do NOT modify without explicit approval.

### B2. Next Phase (Awaiting User Approval)
- **Phase 3:** Reusable combat VFX system (`src/ui/fx/vfx.js`, `recipes.js`, Canvas 2D overlay positioned via `[data-uid]` / Core `.bar` rects, `.pop` restyling, bypassing legacy element-keyed `fx-*`/`hit-*` CSS in `index.html:306+` for recipe characters, `Skip animation` cancels Canvas loop).
- **Phase 4–6:** 3 pilot character recipes -> remaining 95 characters -> asset/performance polish.


---

## D. GOJO + ITACHI MERGE INTO CURRENT MAIN PROJECT (2026-12-18)

Merged the Gojo/Itachi animation implementation into the newer `arena-game-batch3` project while preserving the newer character modules and integrations already present in the main archive.

- Added `src/ui/fx/gojo.js` and `src/ui/fx/itachi.js`.
- Exported the shared `animEl` and `directCamera` helpers from `denjiHybrid.js` for the two character-specific modules.
- Registered the Gojo and Itachi recipes/planners in `recipes.js`, while retaining the newer Zenitsu, Sukuna, Kenpachi, Gaara, Annie, Shinobu, Rudo, and Yoo Jinho modules.
- Integrated Itachi's custom VFX previews into `studioCatalog.js` and added the character to the custom VFX roster.
- Added Itachi-specific attack, defense, counter, and debuff suppression handling in `vfx.js`.
- Preserved the main archive's newer character assets, animation modules, roster, engine, and server files. No gameplay, damage, targeting, balance, or turn logic was changed.

**Verification:** JavaScript syntax checks passed. The full test suite ran: 273 passed, 1 failed. The sole failure is the existing `tests/animation_studio.test.js` assertion that expects 30 custom VFX characters; adding Itachi correctly makes the count 31. The test file was left untouched because test files are protected pending explicit approval. The independent animation-preview test passed. No live in-game visual verification was performed in this merge.

**Packaging:** `.env` and transient SQLite `-shm` / `-wal` files are excluded from the merged archive. Keep the original local `.env` and database files safe.


---

## Igris & Cha Hae-In merge update

# PROJECT_HANDOFF.md: ARKAZIN "Three Gates" visual upgrade

**Current status: Phase 3 (Combat VFX) is IMPLEMENTED and verified (awaiting user review). Phase 4 must NOT start without explicit user approval.**

Project root: `c:\game\test\test ark\ARKAIZEN_0.1_Turso_auto_env\ARKAIZEN-Easy-Admin-Updated\arena-game\` (art/audio assets live in sibling `my-art/` and `my-audio/`). Display name is "ARKAZIN".

Backup checkpoints:
- Pre-Phase 1 baseline: `c:\game\test\test ark\_backup_pre_phase1\arena-game\`
- Pre-Phase 1 Visual Revision: `c:\game\test\test ark\_backup_pre_phase1_rev2\arena-game\`
- Pre-Phase 2: `c:\game\test\test ark\_backup_pre_phase2\arena-game\`
- Pre-Migration: `c:\game\test\test ark\_backup_pre_migration\arena-game\`
- Pre-Board-Card-Polish: `c:\game\test\test ark\_backup_pre_board_polish\arena-game\`

---

## A. BATTLEFIELD CARD PRESENTATION POLISH (COMPLETED)

### A1. What was changed (narrowly scoped to `src/ui/fx/fx.css` only)
1. **Increased Battlefield Card Presence (`4:5` portrait + balanced platform sizing):**
   - Expanded `.bt-stage` desktop max-width from `1300px` (`28px` padding) to `1400px` (`12px` padding) with `14px` arena gaps, increasing desktop card slot width to `99px` (`100–106px` projected) at `1440×900` (`87px` at `1280×760`) with `7px` inter-card gaps (`0px` visual overlap even with 24 cards on board).
   - Tightened `.arena` vertical alignment (`height: auto; max-height: 100%; align-content: center;`) and softened tilt from `rotateX(15deg)` to `rotateX(12deg)` (`perspective: 1180px`) so cards fill their zones purposefully without dead vertical emptiness or heavy perspective foreshortening.
   - Preserved `4:5` portrait card artwork (`97×124` at `1440×900`, `85×109` at `1280×760`, `65×84` at `820×900`, `52×68` at `390×844`) and exact `.slot-empty` footprint alignment.
2. **Unified Card + Nameplate Component (`.unit-cell`):**
   - Merged `<button class="card">` and `<div class="unit-meta">` inside `.unit-cell` (`gap: 0`, unified `border-radius: 10px`, shared `1.5px` antique-gold border, unified grounded contact shadow `0 10px 18px -4px rgba(2,3,7,0.94)`).
   - Top of card uses `border-radius: 8px 8px 0 0; border: 0`; bottom `.unit-meta` (`30px` desktop, `26px` tablet) attaches seamlessly (`border-radius: 0 0 7px 7px; border-top: 1px solid ...`) with side-tinted dark gradients (`.mine` sapphire bottom accent, `.enemy` crimson top accent) and brighter `#fff8eb` character names (`11.5px`).
   - `.unit-cell:has(.card.on)` highlights the entire unified card unit on selection.
   - Mobile (`390×844`) integrates the HP bar bezel cleanly beneath the `4:5` card (`54×83` total unit).

### A2. Files modified
- **Modified:** [fx.css](file:///c:/game/test/test%20ark/ARKAIZEN_0.1_Turso_auto_env/ARKAIZEN-Easy-Admin-Updated/arena-game/src/ui/fx/fx.css) only.
- **Untouched:** `battle.js`, `cardface.js`, `index.html`, `src/engine/*`, `src/data/*`, `server/*`, `tests/*`, `data/*`, `.env`.

### A3. Verification results
- **`npm test` after final edits:** **232 / 232 passed**, 0 failed, 0 skipped.
- **Headless Chrome QA (`verify_board_polish.mjs`):**
  - Empty board (`1440×900`), Partial board (`1440×900`), and Full 24-card board (`4` enemy + `4` player units in all 3 arenas) verified at `1440×900`, `1280×760`, `820×900`, and `390×844`.
  - `overflowX: false`, `overflowY: false`, `outOfArena: 0` on every viewport. Zero visual overlap across all 24 cards (`7px` slot gap).

---

## C. PHASE 3: COMBAT VFX (IMPLEMENTED)

Backup: `_backup_pre_phase3/arena-game/` (copy of project before Phase 3).

### C1. Files
- **Created:** `src/ui/fx/vfx.js` (Canvas 2D VFX system; exports `vfxPlay(root, frame)`, `vfxCancel()`).
- **Modified:** `src/ui/fx/fx.js` (imports vfx; `fxPlay` calls `vfxPlay` when a frame exists and `vfxCancel` on skip; `fxReset` calls `vfxCancel`), `src/ui/fx/fx.css` (appended Phase 3 block: `.vfx-canvas`, hides legacy CSS `.slash` while the canvas is active, restyled `.pop` / `.core-pop` damage numbers via `vfxPop`/`vfxCorePop`, reduced-motion rules).
- **Untouched:** `battle.js`, `index.html`, `src/engine/*`, `src/data/*`, `server/*`, `tests/*`, `data/*`, `.env`.

### C2. Integration
Data source is the `describe()` frame already queued by `battle.js` (`kind, element, actor, target, core[], fx{uid:[{text,kind}]}, transforms`). `battle.js` calls `fxPlay(root,{pick,frame,skip})` after each draw; `fxPlay` starts VFX from that frame. Rects come from `.unit-cell[data-uid] .card`, `.bar.me/.bar.foe` (Core) and `.arena`, captured at frame start. A `lastFrame` guard prevents replay if the same frame is redrawn. One fixed click-through canvas (`z-index:18`, below `.dt-modal` at 20) is created on demand on `document.body` and removed when idle; a single rAF loop runs only while effects live; particle cap 520. Effects finish their own tails across redraws; `Skip animation` and `fxReset` cancel everything. Reduced motion: no canvas, no shake.

### C3. Effects (timing: windup 0ms, impact ~230ms to match legacy `.struck`, KO ~680ms to match legacy dissolve)
- Attack: wind-up ring at attacker, curved comet trail (jagged for Volt, embers for Inferno/Terra), directional tapered slash.
- Impact (light/mid/heavy by HP lost; KO and Core >=6 are heavy): flash, shockwave rings, element debris (Aqua droplets, Inferno rising embers, Terra shards, Volt bolts), arena light pulse, screen shake on `.bt-stage` (mid 2.6px, heavy 5.5px).
- Destruction: flash, ring, debris + card-fragment shatter, arena pulse (existing CSS dissolve still runs).
- Heal (green plus motes), buff/ATK gain (blue chevrons up), debuff/burn/poison/bound (violet-amber chevrons down + dim pulse), guard/shield (hex dome), transform (golden burst + rays), enter/move landing dust, Core hit (impact on bar + screen-edge vignette + heavy shake).
- Blocked/0-damage attack still gets a light impact. Colors per element: Aqua, Inferno, Terra, Volt (neutral gold otherwise).

### C4. Tests
- `npm test`: **232 / 232 passed**, 0 failed, after all edits.
- Headless Chromium harness (mock board DOM + synthetic frames: Volt KO, Inferno hit, Aqua core+heal, Terra guard/debuff/buff/transform, play-enter) at 1440x900 and 390x844: no JS errors, no canvas left after effects, 12 simultaneous rapid attacks + `vfxCancel` leave nothing behind. Screenshots reviewed. Harness was temporary and removed from the repo.

### C5. Limitations / next steps
- Not yet verified inside a full live match (harness used a mock DOM); play one PvE turn to confirm alignment on the real tilted arenas.
- Rects are sampled at frame start; a window resize mid-effect leaves particles at old coordinates for <1.5s.
- Effects are element-wide recipes (4 elements), not per-character. Phase 4 (3 pilot character recipes) is NOT started.

---

## B. HANDOFF SUMMARY (original, pre-Phase 3)

### B1. Protected Systems
- `src/engine/*`, `src/data/*`, `server/*`, `data/*.sqlite*`, `.env`, `tests/*` — do NOT modify without explicit approval.

### B2. Next Phase (Awaiting User Approval)
- **Phase 3:** Reusable combat VFX system (`src/ui/fx/vfx.js`, `recipes.js`, Canvas 2D overlay positioned via `[data-uid]` / Core `.bar` rects, `.pop` restyling, bypassing legacy element-keyed `fx-*`/`hit-*` CSS in `index.html:306+` for recipe characters, `Skip animation` cancels Canvas loop).
- **Phase 4–6:** 3 pilot character recipes -> remaining 95 characters -> asset/performance polish.

---

## D. PHASE 4: PILOT CHARACTER RECIPES (IMPLEMENTED, awaiting visual review)

Supersedes the "Phase 4 is NOT started" notes above.

Files: new `src/ui/fx/recipes.js` (`planRecipes`, `runRecipe`); `src/ui/fx/vfx.js` runs recipes and suppresses the generic effect they replace.

Custom: `tanjiro` (Keen Nose, Flowing Dance, Thread of Opening, Hinokami Kagura, plain water guard), `levi` (Spinning Slash, cleave, ODM Evasion, Blitz, guard), `gojo` (Hollow Purple, Infinity, Unlimited Void on play). Core attacks use the attack recipe.

Fallback: Gojo's Reverse Cursed Technique and his every-third-turn Void blast. Both happen on `end` frames, which carry no actor or ability ID (an arena heal looks the same). Fix needs an engine event such as `{uid, ability}`; not done, needs approval.

Passives (Flowing Dance, ODM Evasion, Infinity) are recognised from the engine rules plus the frame: guarding target and the matching result.

Verification: `npm test` 232/232; Node smoke run of every recipe and fallback with a mock canvas and DOM. Not checked in a real browser or live PvE/PvP match.

## E. PHASE 4 VISUAL REDESIGN (awaiting visual review)

`recipes.js` rewritten: Tanjiro = continuous curved streams (ragged for Hinokami), Levi = straight needle cuts, pauses and card afterimages, Gojo = warped lattice, erased lane, halving barriers. Recipes use no expanding rings, energy orbs or radial flashes. `vfx.js`: a KO from a recipe attack or Blitz keeps only the card shatter. Ability selection is unchanged.

Verification: `npm test` 232/232 and the mock-canvas smoke run. Not viewed in a browser.

## F. JINWOO + NOBARA RECIPES (8 abilities; awaiting visual review)

Files: new `src/ui/fx/duo.js` (planning, 8 recipes, `syncNails` markers) and `tests/vfx_recipes.test.js`; small edits to `recipes.js`, `vfx.js`, `fx.js`, `fx.css`, `battle.js` (passes `view` to `fxPlay`). Engine, data and server untouched.

- Jinwoo: shadowArmy, exchange (full/half), arise, beru, command (Action reward).
- Nobara: nail (+ persistent 1–3 markers; shatters on Aqua), curse, resonance (+ Hairpin), backlash.

Limitations: halved damage when no ally can swap has no effect (indistinguishable from pierce). Hairpin is not drawn if the target is KOed. Summons are read from the frame's "Name: Enters" log; if both sides field Jinwoo, ownership of a summon is not identified. Soldiers rise at the fallen enemy's position, not at the slot the unit occupies.

Verification: `npm test` 237/237; mock-canvas run of every recipe, redraw guard and Reduced Motion. Skip Animation path unchanged, not re-tested. No browser or live match check.

## G. JINWOO + NOBARA ART PASS (replaces the visuals described in F)

Changed: `src/ui/fx/duo.js` drawing code only. Planning, markers and limitations are as in F. `recipes.js` (Gojo, Levi, Tanjiro) and `vfx.js` unchanged.

Jinwoo: floor shadow, eyes, flame-edged spikes, liquefying cards, Beru's wings and mandibles. Nobara: straw doll, hammer, stitched strings, ink cracks, thorn bloom.

Verification: `npm test` 237/237; mock-canvas run of all 8 recipes, redraw guard, Reduced Motion, and cancel on Skip. No browser or live match check.

## H. REZE + TODOROKI (attack and defence; awaiting visual review)

New: `src/ui/fx/pair.js`, `tests/vfx_pair.test.js`. Small hooks in `recipes.js` and `vfx.js`. Earlier characters' drawing code unchanged.

- Reze: bombSpark, chain (Hybrid kill), barrage (home, Core hit), blastoff, fuseGuard, rezeHurt.
- Todoroki: thermal (+ shock), iceBarrier, iceGuard, coldTurn/hotTurn (from `perk` + `fireTurn` on end frames), glacier (home, on play), todoHurt.

Limitations: moves, KOs, buffs and status icons keep Phase 3 effects. iceBarrier needs a visible new status on the attacker, so it is skipped against Aqua or already-bound attackers. Silent turns (frame marked quiet) show nothing.

Correction to C/D: Gojo's end-of-turn abilities can likely be identified from `perk`/`home` and state the same way; no engine change needed. Not implemented.

Verification: `npm test` 239/239; mock-canvas run of all 12 recipes. No browser or live match check.

## I. BATCH 1: YUJI, MEGUMI, MIKASA, REINER (awaiting visual review)

New: `src/ui/fx/squad.js`, `tests/vfx_squad.test.js`; small hooks in `recipes.js`, `vfx.js`. Earlier characters' drawing code unchanged.

- Yuji: fist (+ second-hit ghost), blackFlash (flow >= 2), flowChain (home kill), echo (delayed damage, end frame), yujiGuard, vessel (+ Sukuna save).
- Megumi: dogs (extra dogs per ally), bind (Stunned), sink (guard, no HP lost), nueGuard, garden (home, on play).
- Mikasa: odmCut (+ exposed nape, rage), parry, wireGuard, scarf (home, turn start).
- Reiner: charge (+ guard break), harden, titanGuard (+ plate to ally), titan (home, hurt).

Limitations: moves, KOs, buffs, status icons and ordinary damage on these four keep Phase 3 effects. Sukuna's save has no event flag: shown when a guarded, otherwise fatal blow leaves exactly 20 HP. Ackerman Awakening has no separate effect; rage thickens and reddens her cut. Silent (quiet) frames show nothing.

Verification: `npm test` 242/242; mock-canvas run of all recipes. No browser or live match check.

## J. BATCH 2: ICHIGO, ORIHIME, MAKI (awaiting visual review)

New: `src/ui/fx/trio.js`, `tests/vfx_trio.test.js`; small hooks in `recipes.js`, `vfx.js`. Earlier characters' drawing code unchanged.

- Ichigo: getsuga (crescent carried to other enemies; heavier masked / overflow), bladeBlock, ichigoGuard, mask (Hollow Mask at turn start, home Hollow Mask when hurt).
- Orihime: rikka (fairies, flower, heal carried to ally), santen (full HP), mendGuard (Soten Kisshun), sanctuary (home, turn start).
- Maki: cloud (+ sweep, bigger-target mark), blur (Heavenly Speed; green cut when awakened), makiGuard, awaken, massacre (home kill).

Limitations: Ichigo's core attack uses the same crescent; Orihime's non-full-HP guard, all moves, KOs, buffs and ordinary damage use Phase 3 effects. Awakening is recognised by the engine's +16 ATK event, Hollow Mask by its +15 / +10 ATK event; Heavenly Speed by the stated attack limit plus no HP lost. Maki's allyDie awakening is shown only if that +16 ATK appears in the frame.

Verification: `npm test` 245/245; mock-canvas run of all recipes. No browser or live match check.

## K. BATCH 3: AOI TODO, EREN YEAGER, ARMIN ARLERT (awaiting visual review)

New: `src/ui/fx/third.js`, `tests/vfx_third.test.js`; small hooks in `recipes.js`, `vfx.js` (the generic transform burst is skipped only when Eren's Titan form plays). Earlier characters' drawing code unchanged.

- Todo: boogie (every attack; thrown target is pulled out sideways), clapMove (Clap Reposition; home throw on move), todoGuard.
- Eren: rampage (claws and bite; berserk bleed; Titan splash to others), furyHit, erenGuard, titanForm (wound transformation), surge (home, hurt), steamHeal (Titan turn heal).
- Armin: strategy (arrows to buffed allies, mark on target), steamVent (counter-scald), arminGuard, plan (on play).

Limitations: Todo's Best Friend's Challenge and Armin's home card draw have no event data, so no animation. Todo's thrown target leaves the card without showing its new arena (the frame holds only the old positions). Titan form, berserk, fury, orders, steam and plan are recognised from the engine's own HP/ATK events; an effect that coincidentally produced the same numbers would also trigger them.

Verification: `npm test` 248/248; mock-canvas run of all 13 recipes. No browser or live match check.

## L. ADMIN ANIMATION STUDIO (IMPLEMENTED)

Dedicated in-game 2D animation & combat VFX testing mode strictly gated behind the server-verified administrator authorization (`ADMIN_EMAIL` / `GET /api/admin/config`).

### L1. Files
- **Created:**
  - `src/ui/studioCatalog.js` (`STUDIO_CATEGORIES`, `CUSTOM_VFX_CHARACTER_IDS`, `getCharacterAnimations`, `verifyPreviewFrame`): builds per-character animation catalogs across all 98 roster fighters using isolated mock states and `src/engine/events.js` `describe()` frames. Only surfaces animation categories supported by the character's recipes or combat kit, and explicitly marks unsupported categories as having no dedicated animation.
  - `src/ui/studio.js` (`adminStudioScreen`, `verifyAdminStudioAccess`): full-viewport 3-pane 2D Animation Studio (searchable/filterable roster on the left, uncluttered 2-arena 2D preview stage + transport controls in the center, categorized animation list on the right).
  - `tests/animation_studio.test.js`: verifies server & client admin authorization, full 98-character roster coverage, independent custom-recipe triggering, honest unsupported category reporting, real-match isolation, and `vfx.js` playback controls.
- **Modified:**
  - `src/ui/fx/vfx.js`: added backwards-compatible `vfxSetPlayback`, `vfxPause`, `vfxResume`, `vfxGetPlayback`, and `vfxOnIdle` (defaulting to `speed = 1`, `paused = false` for matches).
  - `src/ui/fx/fx.js`: added `fxSetPlayback` to keep CSS/WAAPI card animations synchronized with Canvas 2D VFX speed and pause/resume; `fxReset` resets playback to `1.0x` unpaused.
  - `src/ui/app.js`: added `#studio` route (`adminStudioScreen`), gated by `isAdmin()` in routing/navigation/rail alongside server-side `syncAdminConfig()` verification inside `studio.js`.
  - `src/ui/admin.js`: added button in Admin Dashboard header to launch `#studio`.
  - `src/ui/fx/fx.css`: added `.studio-root` workstation layout and 2-arena preview stage styles.
- **Untouched:** `src/engine/*`, `src/data/*`, `server/*`, `data/*.sqlite*`, `.env`, `src/ui/battle.js`, and existing character recipe files (`recipes.js`, `duo.js`, `pair.js`, `squad.js`, `trio.js`, `third.js`).

### L2. Verification
- `npm test`: **255 / 255 passed**, 0 failed, 0 skipped (includes 7 new tests in `tests/animation_studio.test.js`).
- Mock-Canvas + Mock-DOM smoke run: all **890** animation previews across all **98** characters executed through `vfxPlay`, `vfxPause`, `vfxResume`, and `vfxCancel` with 0 errors.
- HTTP server probe (`server/serve.js`): verified `/src/ui/studio.js` and `/src/ui/studioCatalog.js` serve HTTP 200 and unauthenticated `/api/admin/config` rejects with HTTP 400 (`Not signed in`). Not visually inspected in an interactive browser session.

## M. BATCH 4: SAKURA HARUNO, NEZUKO KAMADO, DENJI, POWER & SASHA BRAUS (IMPLEMENTED, awaiting visual review)

New: `src/ui/fx/fourth.js` (`planFourth`, `FOURTH`), `tests/vfx_fourth.test.js`; hooks in `recipes.js`, `vfx.js`, `studioCatalog.js`, `studio.js`, and `tests/animation_studio.test.js`. Earlier characters' drawing code and engine/data/server files untouched.

- **Sakura Haruno:** `chakraPunch` (converging chakra + tectonic ground cracks & cherry-blossom petals; amplified diamond impact vs defending foes), `sakuraGuard` (Byakugou diamond seal + twin jade chakra guards), `triage` (jade medical ribbons to wounded allies when hit while defending), `byakugouHeal` (turn-start medic heal ribbon to most wounded ally), `hundredHealings` (home play Byakugou diamond field + multi-ally heal ribbons).
- **Nezuko Kamado:** `explodingBlood` (arcing crimson blood-threads igniting into rose-magenta lotus flames & twin claw slashes; thread count scales with missing HP), `nezukoGuard` (wooden demon box with bamboo seal & glowing magenta eyes), `demonSlumber` (demon veins + pink slumber veil on defending hit), `demonRegen` (turn-start crimson veins & lotus flame), `bloodDemonArt` (home kill sprays exploding blood across surviving foes in her arena).
- **Denji:** `chainsawSlash` (animated toothed chain-blade tracks + sparks; cleaves remaining enemies in Chainsaw Man form), `chainsawArms` (crossed spinning saw blades in guard stance), `sawCounter` (Chainsaw Man guard counter-cut into the attacker), `revUp` (home hurt saw rev), `bloodDrink` (kill drains crimson blood streams back to Denji), `pullCord` (ripcord snap + impact flash + triple roaring chainsaws for both wounded transform and Pochita's heart revival).
- **Power:** `bloodHammer` (fiend horns + giant coagulated Blood Mallet swing, scaled larger when fighting alone), `bloodGuard` (horns + bristling crimson blood spikes), `bloodCloneShield` (horned blood clone intercepts the hit and shatters into shards), `bloodArmorPlay` (home play crimson armor plates).
- **Sasha Braus:** `huntersShot` (wooden bow draw + golden snipe reticle on acted enemies + fletched arrow & feather scatter), `forageGuard` (crossed arrows + Survey Corps green mantle), `forageInstinct` (green wind duck + supply card glint on defending hit), `huntReward` (kill arcs golden provisions to heal the weakest ally), `huntersPath` (home move wind trails + supply card glint).

Limitations: Sasha's `forage` / `huntersPath` card draws and Sakura's `medic` cleanse have no dedicated `describe()` frame entries (`describe()` only tracks board HP/ATK/statuses/positions), so card draw itself cannot be verified independently beyond the defend/home-move event, and `byakugouHeal` skips heals <=5 HP in Hidden Leaf (indistinguishable from the arena's +5 passive heal). Denji's 4 HP turn-start bleed in Chainsaw Man form uses the standard hurt reaction.

Verification: `npm test` **260 / 260 passed**, 0 failed, 0 skipped; mock-canvas smoke run of all **902** studio animation previews across all **98** characters (including all 25 Batch 4 recipes) completed with 0 errors. Not visually inspected in an interactive browser window.

## N. DENJI CINEMATIC HYBRID PROTOTYPE (IMPLEMENTED)

Substantial upgrade of **Denji** into ARKAZIN's experimental cinematic hybrid combat pipeline combining frame-based cel sprite sheets, procedural 2D canvas physics, selective WebGL GPU post-FX, and WAAPI camera/card choreography — integrated into Admin Animation Studio (`#studio`) with isolated layer toggles and verified both via automated tests and rendered headless Chromium visual inspection. Other characters, engine, data, server, database, and auth logic are untouched.

### Files & Architecture Added / Modified
- **`arena-game/src/ui/fx/denjiSprites.js` (new):** Procedural offscreen cel sprite-sheet baker (`getDenjiSprites`, `drawSpriteFrame`) generating four multi-frame sprite sheets (`saw` 8 frames `192x72`, `smear` 8 frames `220x220`, `blood` 8 frames `180x180`, `impact` 6 frames `240x240`) with graceful `null` fallback in headless Node/mock canvases.
- **`arena-game/src/ui/fx/glfx.js` (new):** Lightweight WebGL post-FX compositor (`.vfx-gl-canvas`, `z-index: 17` beneath crisp 2D cel inkwork `.vfx-canvas` at `z-index: 18`), exporting `glPulse`, `glVignette`, `glImpactFlash`, `glSetPlayback`, `glCancel`, `glIsActive`. Renders crimson atmospheric vignettes, manga impact flashes, radial chromatic shockwave rings, and directional heat streaks; supports `speed` / `pause` / `cancel` and respects `prefers-reduced-motion`.
- **`arena-game/src/ui/fx/denjiHybrid.js` (new):** Denji hybrid choreographer (`planDenji`, `DENJI`) replacing Denji's Batch 4 recipes (`fourth.js` no longer plans Denji). Covers all supported Denji mechanics:
  - `chainsawSlash`: 4-act attack / core sequence (anticipation recoil + exhaust puffs -> dual/triple cel saw lunge -> hit-stop manga impact + sakuga cross-smears + WebGL chromatic shockwave -> blood spray, bouncing sparks, camera focus + card recoil, and Chainsaw Man multi-target cleave).
  - `chainsawArms` (Guard Stance) & `sawBlock` (`Chainsaw Arms Block (Guard Hit)` non-CM passive block deflecting incoming strikes in grinding sparks & impact burst).
  - `sawCounter` (`Chainsaw Counter (Chainsaw Man)` guard hit absorbing the blow then lunging into the attacker).
  - `revUp` (`Public Safety HQ` home hurt +3 ATK / +8 HP saw rev).
  - `bloodDrink` (kill heal +30 HP arterial blood whip streams).
  - `pullCord` (`Chainsaw Man` +14 ATK transform & `Pochita's Heart` 30 HP revival): ripcord pull -> manga impact flash -> triple chainsaw eruption + chromatic shockwave.
- **`arena-game/src/ui/fx/vfx.js`, `recipes.js`, `fx.css`, `studioCatalog.js`, `studio.js` (modified):** Added `floorY`/`bounce` particle physics, `stageEl`/`cardEl`/`trackAnim`/`gl` kit hooks, `studioLayers` isolation support (`all`, `cel`, `procedural`, `gpu`, `direction`), `sawBlock` Studio entry, synchronized WAAPI + WebGL + 2D playback speed/pause/cancel controls, and clamped negative initial `rawDt` (`Math.max(0, ...)`).
- **`arena-game/tests/vfx_denji_hybrid.test.js` (new) & `arena-game/tests/vfx_fourth.test.js` (updated):** Covers non-DOM `glfx`/`denjiSprites` safety, `planDenji` mechanics/layers, and per-layer gating (`gpu`, `procedural`, `direction`, `all`).

### Verification & Remaining Limitations
- **`npm --prefix arena-game test`:** **264 / 264 passed**, 0 failed, 0 skipped.
- **Catalog smoke check:** All **903** Admin Animation Studio preview animations across all **98** roster characters executed without errors under Canvas 2D mock.
- **Headless Chromium (`#studio` with SwiftShader WebGL):** Verified unauthenticated `#studio` block, authenticated admin access, `Hybrid Layer` bar controls (`All Layers`, `Cel Sprites`, `Procedural 2D`, `WebGL Shaders`, `Camera & Direction`), `0.25×` / `0.5×` slow-motion & Pause/Stop/Reset, synchronized active 2D + WebGL canvases during combat sequences, visual framing across captured climax screenshots (`chainsawSlash`, `chainsawArms`, `sawBlock`, `sawCounter`, `pullCord`, isolated cel & GPU layers), clean teardown on exit (`c2d: false, gl: false`), zero offline match state leakage, and **0 console errors**.
- **Remaining limitation:** Turn-start 4 HP bleed in Chainsaw Man form continues to use the standard HP-loss damage reaction rather than a separate custom animation (no dedicated bleed trigger exists for Denji). In software WebGL drivers or browsers with WebGL disabled/blocked, `glfx.js` degrades cleanly to the cel sprite + procedural 2D + camera layers.


## O. IGRIS + CHA HAE-IN CINEMATIC HYBRID SETS (IMPLEMENTED, verified in headless Chromium; awaiting art-direction review)

Two original hybrid sets built on the Denji pipeline (cel sheets + procedural Canvas 2D + WebGL + WAAPI direction). Engine, data, server, balance, triggers and card/hand/battlefield presentation untouched. Igris was completed and verified before Cha.

### Files
- **New:** `src/ui/fx/heroKit.js` (shared helpers), `igrisSprites.js`, `igrisHybrid.js` (`planIgris`, `IGRIS`), `chaSprites.js`, `chaHybrid.js` (`planCha`, `CHA`), `tests/vfx_igris_cha.test.js`.
- **Modified (small):** `recipes.js` (planner + lookup), `vfx.js` (id lists: ownAttack, covered, ownShield, ownLanding), `glfx.js` (optional per-pulse `color`/`edge` palette; default look and Denji unchanged), `studioCatalog.js` (Igris 8 + Cha 7 Studio entries, ids added to custom sets), `tests/animation_studio.test.js` (custom count 22 -> 24).

### Igris: dark ink, weight, ceremony (never additive glow)
Beats: slow rise, world dims, snap, **the cut registers late** on the target. Assets: crescent cleave sheet, greatsword, self-drawing rune seal, ground fissure, kite shield, helm (eyes ignite).
- `crimsonBlade` (attack/Core): 1v1 duel adds a blade-pointed ring that shatters; crowd sweep links to each other enemy; KO adds a crossing second cut.
- `knightGuard` (defend): blade planted, armour plates seat, heraldic shield with heartbeat rim; wider seal when alone.
- `honorParry` (struck on guard): iron clash X, chains + bind seal if attacker bound, reflected cut if attacker lost HP.
- `shadowCommand` (perk): crimson order line to the striking ally, spectral double, blade drops vertically.
- `knightEntrance` (play, incl. Jeju challenge): seal, planted blade, helm, chain hauling the pulled rival into a seal.

### Cha Hae-In: hairline light, geometry, speed
Beats: foreseen path, blink in afterimages, six cuts 34ms apart resolving into a lattice, thrust passing through. Assets: needle sliver, lattice, lock-on brackets, lens glint, slim sword.
- `quakeOfLight` (attack/Core): lock-on, candidate lines, afterimage blink, flurry, thrust, floor quake line, glass hex shards when the guard breaks, prismatic refraction to the splash target.
- `swordDancer` (defend): three orbiting blades settle into a fan; perception rings and radar hairline.
- `chaParry` (struck on guard): predicted line, sidestep ghosts, deflected line, counter cut, attacker stagger marks.
- `manaSense` (play/move): radar bloom, brackets on all enemies, three pins fix the strongest.
- `quicksilver` (home attack then move): silver needle line and afterimages toward the destination arena.

### Verification
- `npm test`: **270/270** (`rooms` test is intermittently flaky when run alone, unrelated to fx code).
- Headless Chromium + SwiftShader WebGL, real `vfx.js`/`glfx.js`/`fx.css` against a battle-shaped DOM, deterministic stepped time: all 14 Igris and 13 Cha Studio animations ran with **0 page errors**; per-layer isolation (`gpu`, `cel`, `procedural`, `direction`) run on representative sequences with 0 errors. Frames inspected visually for each sequence.

### Known limitations / next steps
- Assets are procedural vector bakes (2x), not painted anime key art; swap sheets in `*Sprites.js` for painted art if wanted. Harness cards were placeholders (no character art), so framing against real card art is unreviewed.
- Not run inside a live match or the auth-gated `#studio` UI, and no real-GPU performance measurement.
- Heuristic triggers (the engine exposes no explicit event): Shadow Commander (ally hit survives, >=10 HP lost, ally not already crossfired), Mana Sensitivity target (strongest foe here, same rule as the engine), Quicksilver destination (from the "to <arena>" move event).
- Cha's `quicksilver` aims at the destination arena element, falling back upward if absent. Home-arena and unusual board layouts deserve a live look.
