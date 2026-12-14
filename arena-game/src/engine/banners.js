// Pure banner schedule + rarity rates. Time always comes in as a parameter (the server clock, see ui/clock.js).
export const baseRates = { SSR: 1, SR: 12, R: 87 };
const order = ['SSR', 'SR', 'R'];
// If a banner has no card of a rarity, that share goes to the nearest lower rarity it does have (else the nearest higher).
export function resolveRarity(rarity, pool) {
  const have = new Set(pool.map(c => c.rarity)), i = order.indexOf(rarity);
  for (const r of [...order.slice(i), ...order.slice(0, i).reverse()]) if (have.has(r)) return r;
  throw new Error('Empty banner pool');
}
export function effectiveRates(pool) {
  const out = { SSR: 0, SR: 0, R: 0 };
  for (const r of order) out[resolveRarity(r, pool)] += baseRates[r];
  return out;
}
export const slotIndex = (now, dayMs = 86400000) => Math.floor(now / dayMs);
export function bannerAt(list, now, dayMs = 86400000) {
  const i = slotIndex(now, dayMs), idx = ((i % list.length) + list.length) % list.length, b = list[idx];
  return { ...b, startsAt: i * dayMs, endsAt: (i + 1) * dayMs };
}
export function schedule(list, now, count, dayMs = 86400000) {
  return Array.from({ length: count }, (_, k) => bannerAt(list, now + k * dayMs, dayMs));
}
export function bannerHistory(list, now, past = 3, future = Math.max(0, list.length - 1), dayMs = 86400000) {
  const out = [];
  for (let offset = -past; offset <= future; offset++) {
    const b = bannerAt(list, now + offset * dayMs, dayMs);
    out.push({ ...b, offset, status: offset < 0 ? 'past' : offset === 0 ? 'active' : 'upcoming' });
  }
  return out;
}
export const isActive = (banner, now) => Boolean(banner.permanent) || (now >= banner.startsAt && now < banner.endsAt);
export const poolOf = (banner, characters) => (banner.all ? characters : characters.filter(c => banner.cardIds.includes(c.characterId)));
