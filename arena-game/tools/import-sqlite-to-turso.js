// One-time SQLite -> Turso import. Run from the arena-game folder.
// Requires: npm install @libsql/client
// Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your local environment first.
import { DatabaseSync } from 'node:sqlite';
import { createClient } from '@libsql/client';
import { resolve } from 'node:path';

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url || !authToken) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN first.');
const dbPath = resolve(process.argv[2] || 'data/game.sqlite');
const source = new DatabaseSync(dbPath, { readOnly: true });
const client = createClient({ url, authToken });

const objects = source.prepare(`
  SELECT type, name, sql FROM sqlite_master
  WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
  ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 WHEN 'trigger' THEN 2 WHEN 'view' THEN 3 ELSE 4 END
`).all();
const tables = objects.filter(x => x.type === 'table');
const indexesEtc = objects.filter(x => x.type !== 'table');
const order = ['google_users','users','saves','game_settings','google_sessions','friends','friend_requests','game_invites'];
tables.sort((a,b) => {
  const ai = order.indexOf(a.name), bi = order.indexOf(b.name);
  return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
});

try {
  // Create schema first. Existing same-name tables are not dropped or overwritten.
  for (const obj of tables) {
    const createSql = obj.sql.replace(/^CREATE TABLE\s+/i, 'CREATE TABLE IF NOT EXISTS ');
    await client.execute(createSql);
  }

  let inserted = 0;
  for (const table of tables) {
    const rows = source.prepare(`SELECT * FROM "${table.name.replaceAll('"','""')}"`).all();
    if (!rows.length) continue;
    const cols = Object.keys(rows[0]);
    const colSql = cols.map(c => `"${c.replaceAll('"','""')}"`).join(', ');
    const placeholders = cols.map(() => '?').join(', ');
    const statements = rows.map(row => ({
      sql: `INSERT OR REPLACE INTO "${table.name.replaceAll('"','""')}" (${colSql}) VALUES (${placeholders})`,
      args: cols.map(c => row[c] ?? null),
    }));
    // Batch in chunks to avoid oversized requests.
    for (let i = 0; i < statements.length; i += 100) {
      await client.batch(statements.slice(i, i + 100), 'write');
    }
    inserted += rows.length;
    console.log(`Imported ${table.name}: ${rows.length} rows`);
  }

  for (const obj of indexesEtc) {
    // Indexes may already exist if the script is rerun; do not fail the import for that.
    try { await client.execute(obj.sql); }
    catch (e) { if (!/already exists/i.test(String(e.message))) throw e; }
  }
  console.log(`Import finished. Tables: ${tables.length}; rows processed: ${inserted}.`);
  console.log('No source SQLite files were modified. Verify row counts in Turso before switching the game server.');
} finally {
  source.close();
  await client.close();
}
