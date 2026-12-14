// Server clock: asks /api/time once and keeps the offset, so changing the device clock does not change banners.
let offset = 0, synced = false;
export const now = () => Date.now() + offset;
export const isSynced = () => synced;
export async function syncClock() {
  try {
    const t0 = Date.now(), r = await fetch('/api/time', { cache: 'no-store' });
    const j = await r.json(), t1 = Date.now();
    if (typeof j.now !== 'number') throw new Error('bad time');
    offset = j.now - (t0 + t1) / 2; synced = true;
  } catch { /* no server (single-file build): device clock */ }
  return synced;
}
