# Complete Game Development Instructions — Anime Card Battle Game

You are an expert game developer, game systems designer, gameplay programmer, UI/UX designer, and software architect.

Your task is to help me build a complete, polished anime character card-battle game from the ground up.

This is a large project. I do NOT want you to rush, skip important systems, or attempt to build everything in one step. I want you to plan the architecture properly, build the game in organized phases, test each phase, and maintain clear documentation so development can continue across multiple Claude conversations without losing progress.

You must treat all the mechanics and requirements below as the game's design foundation.

---

# 1. YOUR FIRST TASK — BEFORE WRITING CODE

Do not immediately start generating random code.

First, inspect the existing project files and understand the current environment, tools, framework, and project structure.

Then:

1. Explain the best technical architecture for this game.
2. Recommend the most suitable game engine and technology stack based on the game's requirements.
3. Explain how the offline mode, online multiplayer, card systems, database, and gacha system should communicate with each other.
4. Identify the most important technical risks and how to avoid them.
5. Create a clear development roadmap divided into phases.
6. Identify the game mechanics that still need exact numerical values or design decisions.
7. Recommend sensible defaults for unresolved details instead of silently inventing rules.

If the project already contains code, assets, or systems, preserve and build upon them whenever possible. Do not unnecessarily replace working systems.

**After presenting the architecture and roadmap, begin implementing the first development phase.** Do not spend the entire session planning without producing actual progress.

# 2. IDEAL DEVELOPMENT ROADMAP

Follow this order unless the existing project requires a justified adjustment.

### Phase 1 — Project Foundation
- Set up the project structure.
- Establish the game architecture and coding standards.
- Create the main game flow and navigation.
- Create reusable UI components.
- Establish data structures for characters, cards, abilities, arenas, decks, and banners.
- Separate game logic from UI logic.
- Prepare the project for future online and offline functionality.

### Phase 2 — Core Battle Prototype
Build a playable prototype of the main battle system before creating the entire content library.

Implement:
- Three battle arenas.
- Character cards with individual HP.
- Character placement and movement.
- Three Actions per player turn.
- Character attacks and defense.
- Arena-specific effects.
- Core protection and Core attacks.
- Turn management.
- Basic enemy AI for testing.

Use temporary placeholder art if necessary. Focus on making the gameplay work correctly.

### Phase 3 — Character System
- Implement the elemental classification system.
- Implement R / SR / SSR rarity.
- Create the character data structure.
- Implement unique attacks, defenses, signature abilities, and home-arena abilities.
- Add support for multiple versions of the same character.
- Ensure each version has its own identity and mechanics.

### Phase 4 — Offline PvE Mode
- Build the level progression system.
- Add progressively harder enemy encounters.
- Add boss encounters.
- Implement rewards and ticket distribution.
- Connect progression rewards to the gacha system.

### Phase 5 — Deck, Cards, and Gacha
- Implement deck construction.
- Implement the hand and draw system.
- Implement card packs and gacha banners.
- Add banner rotation and expiration.
- Implement rarity probabilities and duplicate handling.
- Add collection management.

### Phase 6 — Online Multiplayer
- Design and implement the real multiplayer architecture.
- Implement room creation and room codes.
- Allow friends to join private matches.
- Synchronize turns, actions, card states, HP, and battle results.
- Validate actions on the server.
- Prevent cheating and inconsistent game states.

Online multiplayer must be real multiplayer. Do not simulate another player using local AI and present it as online multiplayer.

### Phase 7 — Art, Animation, and Presentation
- Integrate character illustrations.
- Add attack and defense animations.
- Add ability effects.
- Add battle transitions and arena effects.
- Improve menus, collection screens, and banner presentation.
- Polish sound effects and visual feedback.

### Phase 8 — Testing and Balancing
- Test all battle rules.
- Test edge cases and ability interactions.
- Test offline progression and reward distribution.
- Test gacha probabilities and banner expiration.
- Test multiplayer synchronization and reconnection.
- Fix bugs and balance characters.

### Phase 9 — Final Polish
- Improve performance.
- Improve loading times.
- Add error handling.
- Improve user experience.
- Prepare the project for release.

Do not move to the next phase while the current phase has major unresolved bugs.

---

# 3. GAME MODES

The game has two main modes:

## A. Offline Mode — PvE

The player fights AI-controlled enemies and monsters through progressively harder levels.

Requirements:
- Levels become more difficult as the player progresses.
- Include different enemy types and boss encounters.
- Enemies should have different strategies and behaviors.
- Players receive rewards for completing levels.
- Rewards include Gacha Tickets.
- The player uses these tickets to obtain character cards from banners.
- Build a progression system that gives players a reason to continue playing.
- Offline progression and rewards must be saved properly.

## B. Online Mode — PvP

Players fight against real players.

Requirements:
- Allow players to create private rooms.
- Generate a unique room code.
- Allow another player to join using that code.
- Both players select their decks and enter the battle.
- The game must synchronize all battle actions correctly.
- Both players must see the same battle state.
- Handle disconnections and reconnections properly.
- Do not implement fake multiplayer.

---

# 4. ANIME AND CHARACTER COLLECTION

The game should include as many suitable characters as possible from the following anime:

1. Jujutsu Kaisen
2. Attack on Titan
3. My Hero Academia
4. Solo Leveling
5. Gachiakuta
6. Bleach
7. Naruto
8. Chainsaw Man
9. Kaiju No. 8
10. Demon Slayer

Include:
- Main characters.
- Supporting characters.
- Villains.
- Important side characters.
- Characters with interesting combat styles.

Do not limit the roster to only the protagonists.

The character system must support adding more anime and characters in the future without redesigning the entire game.

## Multiple Versions of Characters

A character can have multiple card versions.

For example:
- Different story arcs.
- Different transformations.
- Different fighting styles.
- Different stages of their development.

Each version must have its own gameplay identity, not simply different artwork or different statistics.

However, the player cannot use two versions of the same original character in the same deck or team formation.

---

# 5. CHARACTER CLASSIFICATION SYSTEM

Keep both the elemental classification and rarity system.

## Elements

There are four elements:

- **Aqua:** Control, debuffs, and restricting enemy actions.
- **Inferno:** Direct damage and aggressive attacks.
- **Terra:** Defense, healing, protection, and buffs.
- **Volt:** Speed, multi-hit attacks, and critical-hit mechanics.

Important:
These elements represent broad gameplay tendencies, not identical abilities.

Characters belonging to the same element must still feel different.

Do not give every Aqua character the same control ability or every Inferno character the same attack.

## Rarity

Use three rarity levels:

- R
- SR
- SSR

Rarity should influence the character's rarity presentation, collection value, and overall design.

However, do not make SSR characters automatically unbeatable. Lower-rarity characters must remain useful through their mechanics and strategic value.

Balance the game around strategy and synergy, not rarity alone.

---

# 6. CHARACTER IDENTITY AND UNIQUE MECHANICS

This is one of the most important parts of the game.

Every character must have four distinct gameplay components:

### 1. Unique Attack Style

Every character must have a distinctive way of attacking.

Examples:
- Fast consecutive strikes.
- Long-range attacks.
- Area attacks.
- Counterattacks.
- Piercing attacks.
- Attacks that become stronger under certain conditions.

These are examples only. Design attacks according to the actual character's abilities and personality.

### 2. Unique Defense Style

Every character must have a distinctive defensive method.

Examples:
- Dodging.
- Blocking.
- Countering.
- Absorbing damage.
- Redirecting attacks.
- Temporary protection.
- Damage reduction under specific conditions.

Again, these are examples, not a list of abilities to copy repeatedly.

### 3. Signature Ability

Every character must have a special ability that reflects their identity.

It can be:
- Passive.
- Triggered by a specific event.
- Activated by the player.
- Conditional.

Some abilities may not consume one of the normal Actions, but they must have proper restrictions and balancing conditions.

### 4. Home Arena Ability

Every character gets an additional special benefit when fighting in an arena belonging to their own anime.

For example:
- A Jujutsu Kaisen character receives their home-arena benefit in a JJK arena.
- An Attack on Titan character receives their home-arena benefit in an AOT arena.

This ability must NOT activate when the character is fighting in an arena belonging to another anime.

## Absolute Uniqueness Rule

No two characters should have the exact same gameplay ability.

Do not create characters by copying another character's mechanics and only changing:
- The character's name.
- Artwork.
- Damage values.
- Animation.

Every character must feel mechanically recognizable.

Build a structured character database to keep track of abilities and prevent accidental duplication.

---

# 7. BATTLEFIELD SYSTEM

Every match contains exactly three separate arenas.

Each arena represents a recognizable location from one of the included anime.

Examples:
- Shiganshina — Attack on Titan.
- Shibuya — Jujutsu Kaisen.
- Soul Society — Bleach.

These are examples. Add more locations as the game expands.

## Arena Selection

Before a match:
- Player 1 selects one arena.
- Player 2 selects one arena.
- The third arena is selected randomly.

## Arena Effects

Every arena has a special effect.

**Critical rule:** An arena's special effect affects ONLY characters from the anime that the arena belongs to.

For example:
- Shiganshina's effect affects Attack on Titan characters only.
- Shibuya's effect affects Jujutsu Kaisen characters only.
- Soul Society's effect affects Bleach characters only.

Characters from other anime receive no benefit or penalty from that arena's anime-specific effect.

## Arena Capacity

Each arena can hold a maximum of four cards per player.

Therefore:
- Maximum four cards belonging to Player 1 in one arena.
- Maximum four cards belonging to Player 2 in one arena.
- Maximum eight cards total in one arena.
- Maximum twelve cards per player across the three arenas.

A player cannot exceed the capacity of an arena.

---

# 8. CORE PROTECTION AND BATTLE OBJECTIVE

Each player has a Core that must be protected.

The main objective is to destroy the opponent's Core.

Each arena operates independently.

## Opening an Arena

An arena protects the opponent's Core as long as the opponent has characters alive in that arena.

To attack the enemy Core through a particular arena:

**All enemy characters in that arena must first be eliminated.**

Having more Power, more cards, or more points in an arena is NOT enough.

Every enemy character in that arena must be defeated.

Once there are no enemy characters remaining in an arena, that arena becomes an open path to the enemy Core.

## Reblocking an Arena

The opponent can play new characters into an arena that has already been cleared.

If they do:
- The arena becomes blocked again.
- The player cannot attack the Core through that arena until all enemy characters in it are eliminated again.

## Core Attacks

When an arena is open:
- Each character in that arena can individually attack the enemy Core.
- The player chooses which characters attack.
- Core attacks are not automatic.
- Each character can only perform one Action per player turn.

A character that attacks the Core cannot perform another normal Action during the same turn.

The Core's HP, base damage, and any additional numerical rules must be proposed and balanced before final implementation.

---

# 9. TURN AND ACTION SYSTEM

Each player receives exactly three Actions per turn.

At the beginning of each new turn, the player's three Actions refresh.

The player chooses which characters will use those Actions.

An Action can be:

1. Attack an enemy character.
2. Attack the enemy Core, but only through an open arena.
3. Move to another arena.
4. Perform a defensive action, where supported by the character's mechanics.

## Character Action Limit

Each character can perform only one normal Action per player turn.

For example:
- If a character attacks an enemy, it cannot attack again during that turn.
- If a character attacks the Core, it cannot attack another character during that turn.
- If a character moves to another arena, it cannot attack during that same turn.
- If a character uses a defensive Action, it cannot use another normal Action that turn.

A character cannot perform multiple normal Actions in the same turn.

## Movement

A character can move directly to any of the three arenas.

Movement does not require passing through an adjacent arena.

However, moving consumes that character's one Action for the turn.

## Action Refresh

At the beginning of the next turn, all eligible characters regain their ability to perform one normal Action.

Display a clear visual indicator showing whether each character has already used their Action.

## Special Abilities

Some character abilities may be triggered without consuming one of the three normal Actions.

However:
- They must have clear activation conditions.
- They must be balanced.
- They must not allow characters to perform unlimited attacks.
- They must not break the three-Action economy.
- Their interaction with the turn system must be clearly documented.

---

# 10. CARD TYPES AND DECK SYSTEM

The game should support a hybrid card system.

Some cards remain on the battlefield, while others are temporary.

Potential card behaviors include:

- Persistent character cards that remain in an arena.
- Temporary cards that perform an action and then go to the discard pile.
- Technique or setup cards that create effects.
- Summoning cards that introduce additional units.

Treat these as supported card behaviors, not as a requirement to force every possible category into the game.

## Deck and Hand

Implement a flexible deck system.

Important:
- Each time the player plays a card, the game should draw a replacement card from the deck, following the agreed draw rules.
- Cards must have clear states: in deck, in hand, on battlefield, or in discard.
- Prevent invalid card duplication and incorrect card-state transitions.
- Support deck construction and collection management.

The exact deck size, starting hand size, maximum hand size, resource system, and card-play limits have not yet been finalized.

Before implementing these numerical rules, present your recommended configuration and explain why it is balanced.

Do not silently invent these values and treat them as confirmed design decisions.

Also clarify whether playing a card consumes one of the three Actions or uses a separate card-play/resource system.

---

# 11. GACHA AND BANNER SYSTEM

The game has a Gacha system similar in general concept to anime collection games.

Players earn Tickets from Offline PvE progression and use them to pull character cards.

## Banner Duration

**Every banner lasts exactly 24 hours (one day).**

After 24 hours, it expires and the next scheduled banner becomes available.

Implement a reliable time-based expiration system.

The banner timer must not depend only on the player's local device clock.

## Banner Themes

Every banner must have a clear title and a meaningful theme.

The characters included in a banner must be related to that theme.

Examples:

- A Shibuya Incident banner containing important Jujutsu Kaisen characters connected to that event.
- A War for Paradis banner containing relevant Attack on Titan characters.
- A banner dedicated to a particular team, arc, event, or meaningful character relationship.

These are examples, not fixed banner names.

A character can appear in more than one banner if they genuinely fit both themes.

Do not impose a rule that a character can only appear in one banner.

## Gacha Requirements

Implement:
- Ticket-based pulls.
- Single pulls and multi-pulls if appropriate.
- R / SR / SSR rarity probabilities.
- A transparent probability display.
- Proper duplicate handling.
- Collection updates after obtaining a card.
- Banner expiration and rotation.
- A banner history or schedule if useful.

Propose balanced rarity rates and a fair duplicate system before finalizing them.

Do not make the gacha system unfair or hide its probabilities.

---

# 12. ARTWORK AND CHARACTER ASSETS

The game should have polished 2D anime visuals and high-quality character presentation.

Use the visual quality and animation polish of games such as Jujutsu Kaisen: Phantom Parade as a quality reference, but do NOT copy its game systems, UI, characters' card designs, or other protected assets.

The game must have its own visual identity.

## Asset Management

I may provide character images and artwork gradually.

You must:
- Identify which character and version each asset belongs to.
- Associate it with the correct anime.
- Associate it with the correct element and rarity.
- Use unique artwork for different character versions.
- Keep a clear asset mapping system.
- Track assets as Provided, Assigned, or Missing.
- Use placeholders where artwork has not yet been provided.

Do not block development because some artwork is missing.

The game must remain playable with placeholders until the real assets are available.

Do not invent images and claim that they are official character artwork.

---

# 13. UI AND PRESENTATION

Create a polished, modern anime-game interface.

The interface should include:

- Main menu.
- Offline mode screen.
- Online mode screen.
- Private room creation and joining.
- Deck builder.
- Character collection.
- Character details.
- Gacha banner screen.
- Battle preparation.
- Battle interface.
- Player rewards and progression.
- Settings.

The battle interface must make it easy to understand:
- Which arena is which.
- Which characters belong to each player.
- Character HP.
- Whether a character has used its Action.
- Which arenas are open or blocked.
- The current turn.
- Remaining Actions.
- Core HP.
- Active arena effects.
- Character abilities and their activation conditions.

Do not overload the screen with unnecessary information.

Animations and effects should make actions understandable without slowing down gameplay.

---

# 14. IMPORTANT TECHNICAL REQUIREMENTS

- Use clean, modular, maintainable code.
- Separate gameplay logic, data, UI, and networking.
- Avoid hardcoding character-specific rules throughout the codebase.
- Make characters and abilities data-driven whenever possible.
- Make it easy to add new anime, characters, arenas, cards, and banners.
- Use server-authoritative validation for online matches.
- Save player progression and collection data reliably.
- Handle errors and unexpected game states.
- Test every major system.
- Do not use fake data as a substitute for real functionality without clearly identifying it as placeholder data.
- Do not claim that a feature is complete unless it has actually been implemented and tested.
- Keep the project runnable after every major development phase.

---

# 15. CRITICAL: TOKEN / CONTEXT LIMIT AND HANDOFF SYSTEM

This requirement is extremely important.

I may continue developing this game across multiple Claude conversations.

I do NOT want to lose progress because your context window or available tokens are running out.

**Before your context becomes too full, and well before you risk running out of tokens, you MUST prepare a complete handoff package for me.**

Do not wait until you are about to stop responding.

When you notice that the available context is becoming limited, stop starting new large tasks and prepare the handoff.

The handoff must include:

### A. Updated Project Files
- Save all completed work.
- Make sure the latest code changes are written to the actual project files.
- Do not leave important code only in your response.
- Make sure the project is in the most stable possible state.
- Identify any files that have not been saved or any unfinished changes.

### B. Development Progress Report

Create a detailed summary containing:

1. What the game is and its main concept.
2. The complete architecture and technology stack.
3. What has been implemented.
4. What has been tested successfully.
5. What is partially implemented.
6. What has not been started.
7. Current bugs and known issues.
8. Important design decisions already confirmed.
9. Design decisions that are still unresolved.
10. The exact development phase currently in progress.

### C. Files and Project Structure

Explain:
- The current folder structure.
- The purpose of important files.
- The main entry points.
- Important scripts and modules.
- Where character data is stored.
- Where artwork and assets are stored.
- How to run the project.
- Any required dependencies, configuration, or setup steps.

### D. Exact Next Steps

Write a prioritized list of the next tasks.

Be specific.

Do not write vague instructions such as "continue developing the battle system."

Instead, write instructions such as:
- Complete the remaining character movement validation.
- Test the arena capacity restriction.
- Fix the interaction between the Core attack and the character Action limit.
- Continue with the next implementation task.

### E. A Ready-to-Use Continuation Prompt

Create a separate, clearly labeled prompt that I can copy and paste into a NEW Claude conversation.

That prompt must tell the next Claude instance to:

- Read the handoff documentation first.
- Inspect the actual project files before changing anything.
- Understand what has already been implemented.
- Preserve existing working systems.
- Avoid rewriting completed features unnecessarily.
- Continue from the exact point where the previous Claude instance stopped.
- Follow the original game requirements in this document.
- Start with the highest-priority unfinished task.
- Update the handoff documentation as development continues.

The continuation prompt must contain enough context for another Claude conversation to continue without me having to explain the entire game again.

### F. Required Handoff Files

Whenever possible, create and update these files inside the project:

- `PROJECT_OVERVIEW.md` — complete game concept and confirmed rules.
- `TECHNICAL_ARCHITECTURE.md` — architecture, technology stack, and system structure.
- `DEVELOPMENT_PROGRESS.md` — completed, incomplete, and pending work.
- `KNOWN_ISSUES.md` — bugs, limitations, and unresolved problems.
- `NEXT_STEPS.md` — prioritized tasks for the next development session.
- `HANDOFF_PROMPT.md` — ready-to-copy prompt for the next Claude conversation.

If the project uses a different documentation convention, adapt these filenames while preserving all the information.

**Never assume that the next Claude instance can access this conversation.** The handoff documentation must be self-contained.

At the end of every major development phase, update the documentation. Do not wait until the final handoff.

---

# 16. HOW I WANT YOU TO WORK WITH ME

- Explain important technical decisions in understandable language.
- I am primarily focused on building the game, not reading complicated programming explanations.
- Do not overwhelm me with unnecessary technical details.
- When a design decision is needed, explain the available approaches and recommend the best one.
- Ask me when a decision significantly affects the gameplay or the direction of the project.
- Do not repeatedly ask questions that have already been answered.
- Do not change confirmed game mechanics without explaining why and getting my approval.
- If something is technically difficult, explain the problem and propose a practical alternative.
- Be honest about what is finished, what works, and what still needs work.

## FINAL INSTRUCTION

Your first response should be the technical assessment and proposed development roadmap based on the actual project files and the requirements above.

Then begin Phase 1 and produce real implementation progress.

Build this game carefully, systematically, and professionally.

The goal is not just to create a visual prototype. The goal is to develop a complete, expandable, playable anime card-battle game with functional offline progression, real online multiplayer, a deep character system, unique abilities, strategic arena combat, and a working Gacha collection system.

Most importantly: **Never let development progress disappear when a Claude conversation ends. Always maintain the project files and handoff documentation so another Claude instance can continue seamlessly.**