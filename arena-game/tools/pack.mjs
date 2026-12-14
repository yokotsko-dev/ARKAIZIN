// Packs the full Three Gates project (code, docs, launcher, custom art/audio) into Three-Gates-Full.zip
// ready to upload to Claude on the web, excluding runtime DB locks/caches and existing archives.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync, unlinkSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspaceDir = resolve(gameDir, '..');

export const PACK_EXCLUDES = [
  '*.zip',
  '*.sqlite',
  '*.sqlite-shm',
  '*.sqlite-wal',
  'tunnel-url.txt',
  'node_modules',
  '.git',
];

export function collectPackEntries(rootDir) {
  const candidates = ['arena-game', 'my-art', 'my-audio', 'Play Three Gates.bat', 'AGENTS.md'];
  return candidates.filter(name => existsSync(join(rootDir, name)));
}

export function buildTarArgs(outZipPath, entries, excludes = PACK_EXCLUDES) {
  const args = ['-a', '-c', '-f', outZipPath];
  for (const pat of excludes) args.push('--exclude', pat);
  args.push(...entries);
  return args;
}

function main() {
  const outZip = resolve(process.argv[2] || join(workspaceDir, 'Three-Gates-Full.zip'));
  const entries = collectPackEntries(workspaceDir);
  if (!entries.length) {
    console.error('Nothing found to pack in ' + workspaceDir);
    process.exit(1);
  }
  if (existsSync(outZip)) unlinkSync(outZip);

  const tarExe = process.platform === 'win32' ? 'tar.exe' : 'tar';
  const args = buildTarArgs(outZip, entries);
  const res = spawnSync(tarExe, args, { cwd: workspaceDir, encoding: 'utf8' });
  if (res.status !== 0) {
    console.error(res.stderr || res.error?.message || `tar failed with exit ${res.status}`);
    process.exit(res.status || 1);
  }

  const bytes = statSync(outZip).size;
  const mb = (bytes / (1024 * 1024)).toFixed(2);
  console.log(`Created ${outZip} (${mb} MB) with: ${entries.join(', ')}`);
  if (bytes > 25 * 1024 * 1024) {
    console.warn('WARNING: Archive is over 25 MB; Claude web upload limit is ~30 MB.');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
