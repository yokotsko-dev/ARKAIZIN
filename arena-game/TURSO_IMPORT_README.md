# Turso migration stage (one-time data import)

This stage adds a safe one-time importer. It does NOT switch the game runtime to Turso yet.

1. Keep the original ZIP and the original `data/game.sqlite*` files unchanged.
2. From this folder run `npm install`.
3. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in your terminal environment (never commit them).
4. Run `node tools/import-sqlite-to-turso.js data/game.sqlite`.
5. Verify tables and row counts in Turso before any runtime cutover.

The importer reads the local SQLite database, creates missing tables, and imports rows. It does not delete or modify the local database. Do not run against a Turso database containing production data unless you intend to merge/replace matching primary keys.
