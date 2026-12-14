import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { collectPackEntries, buildTarArgs, PACK_EXCLUDES } from '../tools/pack.mjs';

const workspaceDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('collectPackEntries includes arena-game, launcher, and AGENTS.md', () => {
  const entries = collectPackEntries(workspaceDir);
  assert.ok(entries.includes('arena-game'));
  // These optional workspace-level files are not part of every standalone project ZIP.
  if (existsSync(join(workspaceDir, 'Play Three Gates.bat'))) assert.ok(entries.includes('Play Three Gates.bat'));
  if (existsSync(join(workspaceDir, 'AGENTS.md'))) assert.ok(entries.includes('AGENTS.md'));
});

test('buildTarArgs excludes runtime sqlite locks, archives, and node_modules', () => {
  const outZip = join(workspaceDir, 'Three-Gates-Full.zip');
  const args = buildTarArgs(outZip, ['arena-game']);
  assert.deepEqual(args.slice(0, 4), ['-a', '-c', '-f', outZip]);
  for (const ex of PACK_EXCLUDES) {
    assert.ok(args.includes(ex), `expected exclude ${ex}`);
  }
  assert.equal(args[args.length - 1], 'arena-game');
});
