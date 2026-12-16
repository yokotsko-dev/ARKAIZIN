// Synchronous compatibility bridge for the existing DatabaseSync-based game store.
// The worker performs asynchronous libSQL/Turso requests while the main thread waits
// on a SharedArrayBuffer, so the existing store API can remain synchronous.
import { parentPort, workerData } from 'node:worker_threads';
import { createClient } from '@libsql/client';

const { url, authToken, shared } = workerData;
const header = new Int32Array(shared, 0, 2); // status, byte length
const bytes = new Uint8Array(shared, 8);
let client;
let transaction = null;

function encode(value) {
  const normalized = JSON.stringify(value, (_key, v) => typeof v === 'bigint' ? Number(v) : v);
  const data = new TextEncoder().encode(normalized);
  if (data.length > bytes.length) throw new Error('Turso response exceeded the local bridge buffer.');
  bytes.set(data);
  Atomics.store(header, 1, data.length);
  Atomics.store(header, 0, 1);
  Atomics.notify(header, 0);
}

function plainRows(rows) {
  return rows.map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'bigint' ? Number(v) : v])));
}

async function execute(sql, args = []) {
  const runner = transaction ?? client;
  const result = await runner.execute({ sql, args: args.map(v => v === undefined ? null : v) });
  return {
    rows: plainRows(result.rows ?? []),
    rowsAffected: Number(result.rowsAffected ?? 0),
    lastInsertRowid: result.lastInsertRowid == null ? null : Number(result.lastInsertRowid),
  };
}

function splitStatements(sql) {
  // The game's schema/migration SQL contains no semicolons inside quoted literals.
  return String(sql).split(';').map(s => s.trim()).filter(Boolean);
}

async function runExec(sql) {
  for (const statement of splitStatements(sql)) {
    if (/^PRAGMA\s+journal_mode\s*=/i.test(statement)) continue; // managed by Turso
    if (/^BEGIN(?:\s+IMMEDIATE|\s+EXCLUSIVE|\s+DEFERRED)?$/i.test(statement)) {
      if (transaction) throw new Error('Nested database transactions are not supported.');
      transaction = await client.transaction('write');
      continue;
    }
    if (/^COMMIT$/i.test(statement)) {
      if (transaction) { const tx = transaction; transaction = null; await tx.commit(); }
      continue;
    }
    if (/^ROLLBACK$/i.test(statement)) {
      if (transaction) { const tx = transaction; transaction = null; await tx.rollback(); }
      continue;
    }
    await execute(statement);
  }
  return { ok: true };
}

async function handle(message) {
  if (message.op === 'exec') return runExec(message.sql);
  if (message.op === 'get' || message.op === 'all') {
    const result = await execute(message.sql, message.args);
    return message.op === 'get' ? (result.rows[0] ?? null) : result.rows;
  }
  if (message.op === 'run') {
    const result = await execute(message.sql, message.args);
    return { changes: result.rowsAffected, lastInsertRowid: result.lastInsertRowid };
  }
  throw new Error(`Unknown database operation: ${message.op}`);
}

try {
  client = createClient({ url, authToken });
  await client.execute('SELECT 1');
  encode({ ready: true });
} catch (error) {
  encode({ error: error?.message ?? String(error) });
}

parentPort.on('message', async message => {
  try { encode({ result: await handle(message) }); }
  catch (error) { encode({ error: error?.message ?? String(error), name: error?.name ?? 'Error' }); }
});
