// Which characters the admin currently hides from players (comes from /api/gacha/config -> hiddenIds).
// Characters a player already owns are never hidden from that player.
import { fetchGachaConfig } from './save.js';
let hidden = new Set(), pending = null;
export const setHiddenIds = ids => { hidden = new Set(ids ?? []); };
export const isHiddenFor = (c, save) => hidden.has(c.characterId) && !(save?.owned ?? []).includes(c.characterId);
export const loadVisibility = () => (pending ??= fetchGachaConfig().then(cfg => { setHiddenIds(cfg.hiddenIds); return cfg; }).catch(() => null));
export const refreshVisibility = () => { pending = null; return loadVisibility(); };
