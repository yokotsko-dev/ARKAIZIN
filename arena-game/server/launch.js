// One-click launcher: ensures server/serve.js is up, starts a Cloudflare Quick Tunnel (cloudflared),
// verifies the public https://*.trycloudflare.com URL actually responds, copies it, and opens the browser.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { Resolver } from 'node:dns/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 3000;
const localUrl = `http://localhost:${port}`;
const tunnelCache = join(root, 'data', 'tunnel-url.txt');

export const extractTunnelUrl = text => String(text ?? '').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i)?.[0] ?? null;

export function findCloudflared() {
  const candidates = [
    process.env.CLOUDFLARED_PATH,
    'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
    'C:\\Program Files\\cloudflared\\cloudflared.exe',
    join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe'),
  ].filter(Boolean);
  for (const p of candidates) if (existsSync(p)) return p;
  try {
    const out = execFileSync('where.exe', ['cloudflared'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const first = out.split(/\r?\n/).find(Boolean);
    if (first && existsSync(first)) return first;
  } catch { /* not in PATH */ }
  return null;
}

async function probeOnce(url, timeoutMs = 4000) {
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/api/time`, { signal: AbortSignal.timeout(timeoutMs) });
    return { ok: res.ok, status: res.status };
  } catch (e) {
    return { ok: false, err: e.cause?.code || e.code || e.message };
  }
}

async function isUp(url, timeoutMs = 3000) {
  return (await probeOnce(url, timeoutMs)).ok;
}

function flushDnsWindows() {
  if (process.platform !== 'win32') return;
  try { execFileSync('ipconfig', ['/flushdns'], { stdio: 'ignore' }); } catch { /* ignore */ }
}

async function waitUp(url, tries = 40, delayMs = 250) {
  for (let i = 0; i < tries; i++) {
    if (await isUp(url, 1500)) return true;
    await new Promise(r => setTimeout(r, delayMs));
  }
  return false;
}

// Poll trycloudflare.com's authoritative nameserver first (minttl is 60s, so querying recursive/Windows DNS too early poisons NXDOMAIN for a full minute).
async function waitTunnelReachable(tunnelUrl, verbose = false) {
  const host = new URL(tunnelUrl).hostname;
  let authReady = false;

  try {
    const sysDns = new Resolver();
    const nsHosts = await sysDns.resolveNs('trycloudflare.com');
    const nsIps = nsHosts.length ? await sysDns.resolve4(nsHosts[0]) : [];
    if (nsIps.length) {
      const authDns = new Resolver();
      authDns.setServers(nsIps);
      for (let i = 0; i < 20; i++) {
        try {
          const ips = await authDns.resolve4(host);
          if (ips.length > 0) { authReady = true; break; }
        } catch { /* wait for zone push without touching recursive cache */ }
        await new Promise(r => setTimeout(r, 700));
      }
      if (verbose) console.log(`  [probe] authoritative NS ready: ${authReady}`);
    }
  } catch (e) {
    if (verbose) console.log(`  [probe] authoritative NS lookup skipped: ${e.code || e.message}`);
  }

  // Wait briefly after authoritative publish (or 7s fallback) before touching Windows/recursive DNS
  await new Promise(r => setTimeout(r, authReady ? 1500 : 7000));
  flushDnsWindows();

  let lastHttp = null;
  for (let i = 0; i < 12; i++) {
    lastHttp = await probeOnce(tunnelUrl, 4000);
    if (lastHttp.ok) return true;
    await new Promise(r => setTimeout(r, 1000));
  }
  if (verbose) console.log('  [probe] HTTP check failed:', JSON.stringify(lastHttp));
  return false;
}

function copyClipboard(text) {
  try { execFileSync('cmd', ['/c', 'clip'], { input: text, stdio: ['pipe', 'ignore', 'ignore'] }); return true; }
  catch { return false; }
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      const safe = url.replace(/'/g, "''");
      spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', `Start-Process '${safe}'`], {
        detached: true,
        stdio: 'ignore',
      }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch { /* ignore */ }
}

function startTunnel(cfBin, extraArgs = []) {
  return new Promise(resolveResult => {
    const cf = spawn(
      cfBin,
      ['tunnel', '--url', `http://127.0.0.1:${port}`, '--no-autoupdate', '--edge-ip-version', '4', ...extraArgs],
      { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let settled = false;
    let url = null;
    let registered = false;
    let tailLog = '';

    const finish = ok => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolveResult(ok ? { cf, url } : { cf: null, url: null, tailLog });
    };

    const timer = setTimeout(() => {
      if (url) return finish(true);
      try { cf.kill(); } catch { /* ignore */ }
      finish(false);
    }, 20000);

    const onChunk = chunk => {
      const s = chunk.toString();
      tailLog = (tailLog + s).slice(-2000);
      if (!url) url = extractTunnelUrl(s);
      if (/Registered tunnel connection/i.test(s)) registered = true;
      if (url && registered) finish(true);
    };

    cf.stdout.on('data', onChunk);
    cf.stderr.on('data', onChunk);
    cf.on('exit', () => finish(false));
  });
}

async function main() {
  const localOnly = process.argv.includes('--local');
  const noOpen = process.argv.includes('--no-open');
  const testProbe = process.argv.includes('--probe');
  const children = [];
  const cleanup = () => {
    for (const p of children) try { p.kill(); } catch { /* already gone */ }
  };
  process.on('SIGINT', () => { cleanup(); process.exit(0); });
  process.on('SIGTERM', () => { cleanup(); process.exit(0); });
  process.on('exit', cleanup);

  // 1. Start local game server if not already running
  let startedServer = false;
  if (!(await isUp(`http://127.0.0.1:${port}`, 1200))) {
    console.log('Starting Three Gates server...');
    const srv = spawn(process.execPath, [join(root, 'server', 'serve.js')], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    children.push(srv);
    startedServer = true;
    srv.stdout.on('data', d => process.stdout.write(d));
    srv.stderr.on('data', d => process.stderr.write(d));
    const ready = await waitUp(`http://127.0.0.1:${port}`, 40, 200);
    if (!ready) {
      console.error('Server failed to start on port ' + port);
      process.exit(1);
    }
  } else {
    console.log(`Server is already running on ${localUrl}`);
  }

  if (localOnly) {
    if (!noOpen) openBrowser(localUrl);
    if (startedServer && !testProbe) return await new Promise(() => {});
    return;
  }

  // 2. If server was already running, check if a previous Cloudflare tunnel is still live
  if (!startedServer && existsSync(tunnelCache)) {
    const prev = readFileSync(tunnelCache, 'utf8').trim();
    if (prev && await isUp(prev, 2000)) {
      console.log(`\nCloudflare tunnel already live:\n  ${prev}\n`);
      copyClipboard(prev);
      if (!noOpen) openBrowser(prev);
      return;
    }
  }
  if (existsSync(tunnelCache)) try { unlinkSync(tunnelCache); } catch { /* ignore */ }

  // 3. Start Cloudflare Quick Tunnel (QUIC first, then HTTP/2 fallback if UDP is throttled)
  const cfBin = findCloudflared();
  if (!cfBin) {
    console.log('\ncloudflared was not found. Opening local server instead: ' + localUrl);
    if (!noOpen) openBrowser(localUrl);
    if (startedServer && !testProbe) return await new Promise(() => {});
    return;
  }

  console.log('Starting Cloudflare Tunnel (trycloudflare.com)...');
  let tunnel = await startTunnel(cfBin, []);
  if (!tunnel.cf) {
    console.log('Retrying Cloudflare Tunnel over HTTP/2...');
    tunnel = await startTunnel(cfBin, ['--protocol', 'http2']);
  }

  if (!tunnel.cf || !tunnel.url) {
    console.log('\nCould not connect to Cloudflare right now.');
    if (tunnel.tailLog) console.log(tunnel.tailLog.trim().split(/\r?\n/).slice(-5).join('\n'));
    console.log('Opening local server instead: ' + localUrl);
    if (!noOpen) openBrowser(localUrl);
    if (!testProbe) return await new Promise(() => {});
    process.exit(1);
  }

  children.push(tunnel.cf);
  const tunnelUrl = tunnel.url;

  console.log(`Waiting for Cloudflare link to become reachable: ${tunnelUrl}`);
  const reachable = await waitTunnelReachable(tunnelUrl, testProbe);
  mkdirSync(dirname(tunnelCache), { recursive: true });
  writeFileSync(tunnelCache, tunnelUrl, 'utf8');
  const copied = copyClipboard(tunnelUrl);

  console.log('\n====================================================');
  console.log('  Three Gates is LIVE on Cloudflare!');
  console.log(`  Public Link: ${tunnelUrl}${copied ? '  (Copied!)' : ''}`);
  console.log(`  Local Link:  ${localUrl}`);
  if (!reachable) console.log('  Note: DNS took a bit long — refresh once if page loads slowly.');
  console.log('  Keep this window open while you & friends play.');
  console.log('====================================================\n');

  if (!noOpen) openBrowser(tunnelUrl);
  if (testProbe) {
    cleanup();
    process.exit(reachable ? 0 : 2);
  }

  tunnel.cf.on('exit', code => {
    console.log(`\nCloudflare tunnel stopped (code ${code ?? 0}). Local server still at ${localUrl}`);
  });
  await new Promise(() => {}); // keep server & tunnel alive until window closes
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => { console.error(err); process.exit(1); });
}
