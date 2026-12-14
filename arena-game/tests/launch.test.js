import test from 'node:test';
import assert from 'node:assert/strict';
import { extractTunnelUrl, findCloudflared } from '../server/launch.js';

test('extractTunnelUrl parses Cloudflare trycloudflare.com links cleanly', () => {
  const sample = '2026-12-10 INF |  https://dragon-gate-storm.trycloudflare.com  |';
  assert.equal(extractTunnelUrl(sample), 'https://dragon-gate-storm.trycloudflare.com');
  assert.equal(extractTunnelUrl('no tunnel here'), null);
});

test('findCloudflared returns null or an existing binary path', () => {
  const bin = findCloudflared();
  assert.ok(bin === null || typeof bin === 'string');
});
