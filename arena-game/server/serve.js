import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join, normalize, extname, resolve, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanArt, artFolders } from './art.js';
import { scanAudio, audioFolders, audioMapUrls } from './audio.js';
import { characters, arenas } from '../src/data/sample.js';
import { createRooms } from './rooms.js';
import { createStore } from './db.js';
import { verifyGoogleIdToken } from './google-auth.js';
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.jfif':'image/jpeg', '.webp':'image/webp', '.gif':'image/gif', '.avif':'image/avif', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.ogg':'audio/ogg', '.m4a':'audio/mp4', '.aac':'audio/aac', '.opus':'audio/opus', '.webm':'audio/webm', '.flac':'audio/flac' };
// Your own art & audio live in ../my-art and ../my-audio (next to the game folder), so updates never delete them.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), port = Number(process.env.PORT) || 3000;
if ((await artFolders(root)).length === 1) // no "my art" folder of any spelling yet
  for (const d of ['characters', 'arenas']) mkdirSync(join(root, '..', 'my-art', d), { recursive: true });
if ((await audioFolders(root)).length === 1) // no "my audio" folder yet
  mkdirSync(join(root, '..', 'my-audio', 'characters'), { recursive: true });
const db = createStore(join(root, 'data', 'game.sqlite'));
const rooms = createRooms({ verifyOwnership: true, resolveSave: t => db.saveFor(t), onFinish: ({ accountTokens, winner, decks, at }) => { accountTokens.forEach((t, seat) => { if (t) { try { db.recordPvPMatch(t, winner === seat, decks?.[seat] ?? [], at ?? Date.now()); } catch { /* account may have expired */ } } }); } }), host = process.env.HOST || '0.0.0.0';
setInterval(() => rooms.sweep(), 5000).unref();
const json = (res, code, obj) => res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(obj));
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 20_000) { no(new Error('Too big')); req.destroy(); } }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { no(new Error('Bad JSON')); } }); });
const authToken = (req, b, url) => req.headers.authorization?.replace(/^Bearer\s+/i, '').trim() || b?.token || url?.searchParams.get('token') || '';
// POST /api/room/{create,join,draft,setup,cmd,concede,rematch}   GET /api/room/state?token=..&since=..   GET /api/time
// POST /api/auth/{google,logout}  GET /api/account/me  POST /api/account/{deck,pull,shard,pve}
async function api(req, res, path, url) {
  if (path === '/api/time') return json(res, 200, { now: Date.now() });
  if (path === '/api/config') return json(res, 200, { googleClientId: process.env.GOOGLE_CLIENT_ID || '' });
  if (path === '/api/gacha/config' && req.method === 'GET') return json(res, 200, db.publicGachaConfig(Date.now()));
  if (path === '/api/audio-map') return json(res, 200, audioMapUrls(await scanAudio(root)));
  try {
    if (path === '/api/admin/config' && req.method === 'GET') return json(res, 200, db.adminConfig(authToken(req, null, url)));
    if (path === '/api/admin/standard-pool' && req.method === 'POST') {
      const b = await body(req);
      return json(res, 200, db.saveStandardPool(authToken(req, b, url), b.standardIds));
    }
    if (path === '/api/admin/gacha-config' && req.method === 'POST') {
      const b = await body(req);
      return json(res, 200, db.saveGachaConfig(authToken(req, b, url), b.patch ?? {}));
    }
    const authAct = path.match(/^\/api\/auth\/(\w+)$/)?.[1];
    if (authAct) {
      if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
      const b = await body(req);
      if (authAct === 'google') {
        try {
          const identity = await verifyGoogleIdToken(b.credential, process.env.GOOGLE_CLIENT_ID || '');
          return json(res, 200, db.googleLogin(identity));
        } catch (e) {
          const unavailable = /not configured|temporarily unavailable|fetch failed/i.test(e.message);
          return json(res, unavailable ? 503 : 401, { error: unavailable ? 'Google Sign-In is not ready. Check the server configuration and internet connection.' : e.message });
        }
      }
      if (authAct === 'logout') return json(res, 200, db.logout(authToken(req, b, url)));
      return json(res, 404, { error: 'Not found' });
    }
    const friendAct = path.match(/^\/api\/friends\/(\w+)$/)?.[1];
    if (friendAct) {
      if (friendAct === 'list' && req.method === 'GET') return json(res, 200, db.friends(authToken(req, null, url)));
      if (friendAct === 'invites' && req.method === 'GET') return json(res, 200, db.gameInvites(authToken(req, null, url)));
      if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
      const b = await body(req), tok = authToken(req, b, url);
      const out = {
        search: () => db.searchPlayer(tok, b.playerId),
        request: () => db.sendFriendRequest(tok, b.playerId),
        respond: () => db.respondFriendRequest(tok, b.requestId, b.accept === true),
        remove: () => db.removeFriend(tok, b.playerId),
        invite: () => {
          const player = db.publicPlayer(tok);
          const room = rooms.state(b.roomToken, -1);
          if (room.phase !== 'lobby' || room.code !== String(b.roomCode ?? '').toUpperCase() || room.youPlayer?.playerId !== player.playerId) {
            throw Object.assign(new Error('Only the host can invite friends to their waiting room.'), { user: true });
          }
          return db.sendGameInvite(tok, b.playerId, b.roomCode, b.mode);
        },
        invites: () => db.gameInvites(tok),
        dismissInvite: () => db.dismissGameInvite(tok, b.inviteId),
      }[friendAct];
      if (!out) return json(res, 404, { error: 'Not found' });
      return json(res, 200, out());
    }
    const accAct = path.match(/^\/api\/account\/(\w+)$/)?.[1];
    if (accAct) {
      if (accAct === 'me' && req.method === 'GET') return json(res, 200, db.me(authToken(req, null, url)));
      if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
      const b = await body(req);
      const tok = authToken(req, b, url);
      const out = {
        profile: () => db.updateProfile(tok, b),
        deck: () => db.saveDeck(tok, b.deck, { slot: b.slot, name: b.name }),
        deckSlot: () => db.selectDeck(tok, b.slot),
        pull: () => db.pullGacha(tok, b.count, Math.random, Date.now(), b.gate ?? b.bannerId, b.bannerId, b.targetId),
        wishlist: () => db.setWishlist(tok, b.ids),
        exchange: () => db.exchangeShards(tok, b.kind, b.amount, Date.now()),
        gateSeal: () => db.unlockWithGateSeals(tok, b.characterId),
        goalClaim: () => db.claimGoal(tok, b.goalId, Date.now()),
        gatePass: () => db.claimGatePass(tok, b.tier, Date.now()),
        shard: () => db.buyShard(tok, b.characterId, Date.now()),
        pve: () => db.clearPvE(tok, b.level, { kos: b.kos }, Date.now()),
        claim: () => db.claimMission(tok, b.missionId, Date.now()),
      }[accAct];
      if (!out) return json(res, 404, { error: 'Not found' });
      return json(res, 200, out());
    }
    const act = path.match(/^\/api\/room\/(\w+)$/)?.[1];
    if (!act) return json(res, 404, { error: 'Not found' });
    if (act === 'state' && req.method === 'GET') return json(res, 200, rooms.state(url.searchParams.get('token') ?? '', Number(url.searchParams.get('since') ?? -1)));
    if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
    const b = await body(req);
    const player = b.authToken ? db.publicPlayer(b.authToken) : null;
    const out = { create: () => rooms.create({ mode: b.mode, player, authToken: b.authToken }), join: () => rooms.join(b.code, player, b.authToken), draft: () => rooms.draftPick(b.token, b.index), setup: () => rooms.setup(b.token, b),
      cmd: () => rooms.command(b.token, b.cmd, Number.isInteger(b.since) ? b.since : undefined), concede: () => rooms.concede(b.token),
      rematch: () => rooms.rematch(b.token) }[act];
    if (!out) return json(res, 404, { error: 'Not found' });
    return json(res, 200, out());
  } catch (e) { return json(res, e.user || /Too big|Bad JSON/.test(e.message) ? 400 : 500, { error: e.user || /Too big|Bad JSON/.test(e.message) ? e.message : 'Server error' }); }
}
const send = async (res, file) => {
  const body = await readFile(file).catch(() => null);
  if (!body) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
};
// Provided / Assigned / Missing, plus files whose names matched nothing.
const status = art => ({
  folders: art.folders,
  items: [...characters.map(c => ['characters', c.characterId, c.name]), ...arenas.map(a => ['arenas', a.id, a.name])]
    .map(([kind, id, name]) => ({ kind, id, name, file: art[kind][id] ? basename(art[kind][id]) : null })),
  unmatched: art.unmatched.map(f => basename(f)),
});
const audioStatus = aud => ({
  folders: aud.folders,
  items: characters.map(c => ({
    id: c.characterId,
    name: c.name,
    enter: aud.voices[c.characterId]?.enter ? basename(aud.voices[c.characterId].enter) : null,
    attack: aud.voices[c.characterId]?.attack ? basename(aud.voices[c.characterId].attack) : null,
    defend: aud.voices[c.characterId]?.defend ? basename(aud.voices[c.characterId].defend) : null,
  })),
  unmatched: aud.unmatched.map(f => basename(f)),
});
createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replaceAll('\\', '/');
    if (path.includes('..')) return res.writeHead(403).end('Forbidden');
    if (path.startsWith('/api/')) return api(req, res, path, new URL(req.url, 'http://x'));
    if (path === '/art-status') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(status(await scanArt(root))));
    if (path === '/audio-status') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(audioStatus(await scanAudio(root))));
    const audAsset = path.match(/^\/assets\/audio\/characters\/([\w-]+)\/(enter|attack|defend)\.\w+$/);
    if (audAsset) {
      const file = (await scanAudio(root)).voices[audAsset[1]]?.[audAsset[2]];
      return file ? send(res, file) : res.writeHead(404).end('Not found');
    }
    const asset = path.match(/^\/assets\/(characters|arenas)\/([\w-]+)\.\w+$/);
    if (asset) {
      const file = (await scanArt(root))[asset[1]][asset[2]];
      return file ? send(res, file) : res.writeHead(404).end('Not found');
    }
    return send(res, join(root, path === '/' ? 'index.html' : path));
  } catch { res.writeHead(400).end('Bad request'); }
}).on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Close the old game window, then start again.` : e.message);
  process.exit(1);
}).listen(port, host, async () => {
  const { items, unmatched, folders } = status(await scanArt(root));
  const lan = Object.values(networkInterfaces()).flat().filter(x => x && x.family === 'IPv4' && !x.internal).map(x => `http://${x.address}:${port}`);
  console.log(`Local: http://localhost:${port}${lan.length ? `\nLAN (friends on same Wi-Fi): ${lan.join(' | ')}` : ''}\nImage folders: ${folders.filter(existsSync).join(' | ')}`);
  console.log(`Images found: ${items.filter(i => i.file).length} of ${items.length}`);
  if (unmatched.length) console.log(`Not recognised (rename these): ${unmatched.join(', ')}`);
});
