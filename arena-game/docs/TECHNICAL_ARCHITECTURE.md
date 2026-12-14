# Architecture
Web app, plain JavaScript modules, zero external npm dependencies (uses Node 22+/26 built-in `node:sqlite` + `node:crypto`).
src/engine rules (pure) | src/data content | src/ui screens | server/ local HTTP server, SQLite accounts (`server/db.js`), and authoritative match rooms (`server/rooms.js`) | assets/ art | tests/
Later: Optional WebSocket transport replacing 1s polling; PostgreSQL when deploying multi-instance hosting.
Run: `npm start` (http://localhost:3000). Test: `npm test`. Needs Node 22.5+ (for `node:sqlite`).

## Online (Phase 6, first slice, build 12)
- server/rooms.js: all room logic, no HTTP (testable). Room = lobby -> setup -> battle -> over. The server holds the one real match state, runs the SAME src/engine/match.js `apply`, and rejects illegal commands without changing anything.
- Each player gets `viewFor(state, seat)`: themselves as players[0], turn flipped for seat 1, opponent hand/deck replaced by hidden placeholders. So the battle screen works unchanged for both seats.
- Every accepted command is appended to a log; clients ask `state?since=N` and get the missed steps (`frames`) plus the latest view, and animate them with src/engine/events.js `describe`.
- server/serve.js: JSON API. POST /api/auth/{register,login,logout}, GET /api/account/me, POST /api/account/{deck,pull,shard,pve}, POST /api/room/{create,join,setup,cmd,concede,rematch}, GET /api/room/state?token&since, GET /api/time.
- Accounts & SQLite (`server/db.js`): `data/game.sqlite` stores users, scrypt-hashed passwords, session tokens, saves (cleared PvE stages, tickets, shards, pity, owned SSRs, saved deck). Gacha pulls, shard purchases, PvE rewards, and deck ownership are validated on the server; `rooms.setup` verifies SSR ownership via `resolveSave` when `verifyOwnership: true`.
- Timers & Reconnect: the client keeps its token in sessionStorage; same token = same seat. `sweep()` enforces a 90s turn timer (auto-ends idle turn) and a 90s disconnect grace window (forfeits absent player). Both players can request a rematch after a match ends to reset the room to `setup`.
- Client: src/ui/online.js (lobby/setup/polling/timers) feeds src/ui/battle.js through battleOnline/feedOnline. Offline code path (`src/engine/levels.js` + `src/engine/ai.js`) is separate and unchanged for online.
- Friends: `HOST=0.0.0.0 npm start` on the host PC (same Wi-Fi/LAN), friend opens http://<host-ip>:3000. Over the internet it needs the server deployed somewhere public.
