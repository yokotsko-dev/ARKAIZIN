// Floating Atmospheric Battlefield Environment & Seeded 11-Anime Motifs
// Deterministic per match / online room code; renders outside root.replaceChildren()
// so animations remain continuous without restarting on card selection or redraws.

const ANIME_MOTIFS = [
  // 1. Jujutsu Kaisen: Cursed seal / Six-Eyes astrolabe & shrine torii silhouette
  {
    anime: 'jjk',
    color: '#c9566e',
    glow: 'rgba(182, 62, 108, 0.36)',
    items: [
      '<svg viewBox="0 0 64 64"><path d="M10 18h44M16 26h32M22 26v26M42 26v26M14 14l4 4M50 14l-4 4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="32" cy="40" r="5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
      '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3"/><circle cx="32" cy="32" r="4" fill="currentColor"/></svg>',
    ],
  },
  // 2. Attack on Titan: Twin ODM blades & broken wall battlement fragment
  {
    anime: 'aot',
    color: '#88b3a0',
    glow: 'rgba(104, 160, 136, 0.32)',
    items: [
      '<svg viewBox="0 0 64 64"><path d="M16 50L44 10l4 4-24 38-8-2zm16-10l18-24 3 3-17 24-4-3z" fill="currentColor"/><path d="M12 46l8 6M28 40l8 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M12 50V24h10v8h8v-12h12v10h10v20z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M18 38l12-6 10 8" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>',
    ],
  },
  // 3. Bleach: Zanpakuto hilt & crescent Getsuga slash arc
  {
    anime: 'bleach',
    color: '#8fc5ea',
    glow: 'rgba(92, 168, 224, 0.36)',
    items: [
      '<svg viewBox="0 0 64 64"><path d="M16 48C14 26 28 12 48 14 34 22 26 32 24 50z" fill="currentColor"/><path d="M22 50l18-18M34 28l10 10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 64 64"><polygon points="32,8 52,32 32,56 12,32" fill="none" stroke="currentColor" stroke-width="2"/><polygon points="32,18 42,32 32,46 22,32" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    ],
  },
  // 4. Naruto: Three-pronged Flying Raijin kunai & four-point shuriken
  {
    anime: 'naruto',
    color: '#e6b15c',
    glow: 'rgba(224, 164, 72, 0.36)',
    items: [
      '<svg viewBox="0 0 64 64"><path d="M32 8l7 16-4 4v14l-3 6-3-6V28l-4-4 7-16zm-11 18l8 5M43 26l-8 5" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round"/><circle cx="32" cy="52" r="4" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M32 8l6 18 18 6-18 6-6 18-6-18-18-6 18-6z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    ],
  },
  // 5. Demon Slayer: Sun-wheel Nichirin tsuba & wisteria lantern silhouette
  {
    anime: 'ds',
    color: '#e57b58',
    glow: 'rgba(224, 98, 64, 0.36)',
    items: [
      '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="14" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M32 10v8M32 46v8M10 32h8M46 32h8M17 17l5 5M42 42l5 5M47 17l-5 5M22 42l-5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="29" y="27" width="6" height="10" rx="1" fill="currentColor"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M24 14h16l4 10v20l-4 6H24l-4-6V24z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M32 8v6M32 50v6M20 26h24" stroke="currentColor" stroke-width="1.8"/></svg>',
    ],
  },
  // 6. Chainsaw Man: Starter ripcord ring & serrated saw-tooth fragment
  {
    anime: 'csm',
    color: '#d95757',
    glow: 'rgba(212, 68, 68, 0.34)',
    items: [
      '<svg viewBox="0 0 64 64"><circle cx="32" cy="40" r="12" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M32 10v18M26 16h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M12 40l8-10 8 4 8-12 8 4 8-10v28H12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    ],
  },
  // 7. Solo Leveling: Shadow Monarch dagger & System gate crystal
  {
    anime: 'sl',
    color: '#6ca8ff',
    glow: 'rgba(84, 146, 255, 0.4)',
    items: [
      '<svg viewBox="0 0 64 64"><path d="M32 8l14 22-14 26-14-26z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M32 14v36M22 30h20" stroke="currentColor" stroke-width="1.6"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M40 10L24 34l8 4-6 16 16-24-8-4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    ],
  },
  // 8. Gachiakuta: Jinki chain link & abyssal gear shard
  {
    anime: 'gachiakuta',
    color: '#5ec9b6',
    glow: 'rgba(72, 188, 170, 0.34)',
    items: [
      '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="11" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M32 14v7M32 43v7M14 32h7M43 32h7M19 19l5 5M40 40l5 5M45 19l-5 5M24 40l-5 5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
      '<svg viewBox="0 0 64 64"><rect x="16" y="22" width="18" height="10" rx="5" transform="rotate(-35 25 27)" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="30" y="32" width="18" height="10" rx="5" transform="rotate(-35 39 37)" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
    ],
  },
  // 9. Kaiju No. 8: Defense Force skull/core crystal & dual energy chevron
  {
    anime: 'kaiju8',
    color: '#63d2d6',
    glow: 'rgba(82, 204, 212, 0.36)',
    items: [
      '<svg viewBox="0 0 64 64"><polygon points="32,10 48,22 44,46 32,54 20,46 16,22" fill="none" stroke="currentColor" stroke-width="2"/><polygon points="32,20 40,28 36,42 28,42 24,28" fill="currentColor" opacity="0.55"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M14 26l18-10 18 10M18 38l14-8 14 8M22 48l10-6 10 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ],
  },
  // 10. My Hero Academia: Hero star emblem & lightning arc
  {
    anime: 'mha',
    color: '#f2c95e',
    glow: 'rgba(240, 198, 86, 0.38)',
    items: [
      '<svg viewBox="0 0 64 64"><polygon points="32,10 38,24 54,26 42,36 45,52 32,44 19,52 22,36 10,26 26,24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M36 10L18 34h12l-4 20 20-26H34z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    ],
  },
  // 11. Frieren: Geometric Zoltraak magic mandala & staff crescent
  {
    anime: 'frieren',
    color: '#a8d8ff',
    glow: 'rgba(148, 206, 255, 0.38)',
    items: [
      '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="1.8"/><polygon points="32,14 48,42 16,42" fill="none" stroke="currentColor" stroke-width="1.6"/><polygon points="32,50 48,22 16,22" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
      '<svg viewBox="0 0 64 64"><path d="M38 14a18 18 0 100 36 14 14 0 110-36z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="38" cy="32" r="4" fill="currentColor"/></svg>',
    ],
  },
];

// Neutral floating sanctuary stone shards / broken arch fragments
const RUIN_SHARDS = [
  '<svg viewBox="0 0 64 64"><polygon points="18,16 44,10 52,30 38,52 14,44" fill="none" stroke="currentColor" stroke-width="2"/><path d="M18 16l20 14 14 0" stroke="currentColor" stroke-width="1.4" opacity="0.6" fill="none"/></svg>',
  '<svg viewBox="0 0 64 64"><polygon points="12,38 28,14 50,20 42,48" fill="none" stroke="currentColor" stroke-width="2"/><line x1="28" y1="14" x2="34" y2="34" stroke="currentColor" stroke-width="1.4" opacity="0.5"/></svg>',
];

// Safe peripheral slots so objects NEVER obscure arenas, headers, cards, or HUD
const PERIPHERY_SLOTS = [
  { x: 3.5, y: 15, depth: 'mid' },
  { x: 96.5, y: 16, depth: 'mid' },
  { x: 2.8, y: 44, depth: 'near' },
  { x: 97.2, y: 46, depth: 'near' },
  { x: 4.5, y: 74, depth: 'mid' },
  { x: 95.5, y: 74, depth: 'mid' },
  { x: 18, y: 11, depth: 'far' },
  { x: 50, y: 10.5, depth: 'far' },
  { x: 82, y: 11, depth: 'far' },
  { x: 33.5, y: 80, depth: 'far' },
  { x: 66.5, y: 80, depth: 'far' },
  { x: 10, y: 86, depth: 'mid' },
  { x: 90, y: 86, depth: 'mid' },
];

function fnv1a(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEnvSeed() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function buildEnvLayout(seedStr, activeArenas = []) {
  const rng = mulberry32(fnv1a(String(seedStr || 'arkazin-default')));
  const arenaAnime = new Set((activeArenas || []).map(a => a?.anime).filter(Boolean));

  // Shuffle all 11 anime motif pools deterministically, prioritizing active arena universes slightly
  const pool = [...ANIME_MOTIFS].sort((a, b) => {
    const aw = arenaAnime.has(a.anime) ? 0.35 : 0;
    const bw = arenaAnime.has(b.anime) ? 0.35 : 0;
    return (rng() - aw) - (rng() - bw);
  });

  const slots = [...PERIPHERY_SLOTS].sort(() => rng() - 0.5);
  const count = 9 + Math.floor(rng() * 3); // 9..11 objects per match
  const entries = [];

  for (let i = 0; i < count && i < slots.length; i++) {
    const slot = slots[i];
    const useRuin = i >= 8 && rng() < 0.45;
    const motif = pool[i % pool.length];
    const svg = useRuin
      ? RUIN_SHARDS[Math.floor(rng() * RUIN_SHARDS.length)]
      : motif.items[Math.floor(rng() * motif.items.length)];
    const color = useRuin ? '#9c8c74' : motif.color;
    const glow = useRuin ? 'rgba(194, 141, 64, 0.22)' : motif.glow;

    const jitterX = (rng() - 0.5) * 2.4;
    const jitterY = (rng() - 0.5) * 3.0;
    const baseScale = slot.depth === 'far' ? 0.62 : slot.depth === 'mid' ? 0.88 : 1.05;
    const scale = +(baseScale * (0.85 + rng() * 0.32)).toFixed(2);
    const rot = Math.round((rng() - 0.5) * 36);
    const opBase = slot.depth === 'far' ? 0.24 : slot.depth === 'mid' ? 0.36 : 0.45;
    const opacity = +(opBase + rng() * 0.08).toFixed(2);
    const dur = +(slot.depth === 'far' ? 14 + rng() * 6 : 9 + rng() * 5).toFixed(1);
    const delay = +(-rng() * dur).toFixed(1);
    const driftY = Math.round((slot.depth === 'far' ? 6 : 11) + rng() * 5);

    entries.push({
      anime: useRuin ? 'ruin' : motif.anime,
      depth: slot.depth,
      x: +(slot.x + jitterX).toFixed(2),
      y: +(slot.y + jitterY).toFixed(2),
      scale,
      rot,
      opacity,
      dur,
      delay,
      driftY,
      color,
      glow,
      svg,
    });
  }

  return entries;
}

export function envSync(seedStr, activeArenas = []) {
  const key = `${seedStr || 'arkazin'}|${(activeArenas || []).map(a => a?.id ?? '').join(',')}`;
  let host = document.body.querySelector(':scope > .bt-env');
  if (host && host.dataset.envKey === key) return;

  if (!host) {
    host = document.createElement('div');
    host.className = 'bt-env';
    host.setAttribute('aria-hidden', 'true');
    document.body.prepend(host);
  }
  host.dataset.envKey = key;

  const entries = buildEnvLayout(seedStr, activeArenas);
  const frag = document.createDocumentFragment();
  for (const item of entries) {
    const el = document.createElement('div');
    el.className = `bt-env-item depth-${item.depth}`;
    el.dataset.anime = item.anime;
    el.style.left = `${item.x}%`;
    el.style.top = `${item.y}%`;
    el.style.color = item.color;
    el.style.setProperty('--env-sc', String(item.scale));
    el.style.setProperty('--env-rot', `${item.rot}deg`);
    el.style.setProperty('--env-op', String(item.opacity));
    el.style.setProperty('--env-dur', `${item.dur}s`);
    el.style.setProperty('--env-del', `${item.delay}s`);
    el.style.setProperty('--env-dy', `${item.driftY}px`);
    el.style.setProperty('--env-glow', item.glow);
    el.innerHTML = item.svg;
    frag.append(el);
  }
  host.replaceChildren(frag);
}

export function envClear() {
  document.body.querySelector(':scope > .bt-env')?.remove();
}
