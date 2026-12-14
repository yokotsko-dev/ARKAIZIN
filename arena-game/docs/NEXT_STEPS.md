# Next steps (priority order)
0c. Phase 4A: Friends system — search by ARK Player ID, send/accept/decline requests, list friends, and remove friends. Keep email private.
0d. Phase 4B: show authenticated player names/IDs in online room lobbies and match bars; room codes remain the invite mechanism.
0e. Phase 4C: optional WebSocket real-time sync, reconnect polish, spectator support, and public hosting.
0b. Owner: review Build 49 (Minato, Hange, Eisen); art files `minato.jpg`, `hange.jpg`, `eisen.jpg` go in `../my-art/characters`.
0a. Owner: review Build 47 (Uryu, Jean, Toji, Baek): especially Toji (SSR, 57% win rate) and the White Tiger token; art files `uryu.jpg`, `jean.jpg`, `toji.jpg`, `baek.jpg` go in `../my-art/characters`.
0. Owner: open the game on your phone (via the Cloudflare link from `Play Three Gates.bat`) and play one match to check the new phone layout (build 43); tell Claude what feels too small or hidden.
1. Owner: double-click `Play Three Gates.bat` — it now starts both the local game server and Cloudflare Quick Tunnel (`trycloudflare.com`), copies your public URL, and opens the game directly on Cloudflare so friends can join via `Copy Invite Link`.
2. Owner decisions pending: (a) are the 12 banner themes/members OK; (b) is ~15.9 turns per player acceptable; (c) shard prices R 30 / SR 80 / SSR 1000; (d) online rule "second player must pick a different arena"; (e) are the boosted PvE & Daily Mission ticket rewards tuned to your liking?
3. Next Phase (Phase 4 — Online Multiplayer Polish): optional WebSocket real-time sync replacing 1s polling, cross-tab/close reconnect, spectator support, and public hosting setup (`PostgreSQL`).
4. Phase 5 final art polish: add character & arena illustrations in `../my-art` and custom character voice lines in `../my-audio/characters`.
5. Public hosting setup (PostgreSQL migration if moving from single-instance SQLite, plus optional WebSocket upgrade replacing 1s polling).


Phase 5: friend game invitations are implemented. Hosts can invite an accepted friend from a waiting room; invitations appear in Friends, expire after five minutes, and can be accepted to join or dismissed. The server verifies the inviter owns the waiting room and that the recipient is an accepted friend. Next: real-time presence/push notifications, public hosting, and production hardening.
