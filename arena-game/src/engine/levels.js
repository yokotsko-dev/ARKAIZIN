// Offline PvE campaign. Values are PROPOSED. First clears pay big ticket + shard bundles; replays also pay tickets + shards.
export const levels = [
  {
    id: 'wall-outskirts', name: 'Outer Wall Skirmish', anime: 'aot', arena: 'shiganshina', ai: 'balanced',
    subtitle: 'Scout recruits hold the gate. Learn the three-arena flow.',
    core: 100, boost: 0, tickets: 3, shards: 20, replayTickets: 1, replayShards: 15,
    deckIds: ['sasha', 'chad', 'renji', 'armin', 'reiner', 'mikasa', 'yuji', 'megumi', 'sakura', 'orihime', 'zenitsu', 'power', 'todo', 'maki', 'nobara'],
  },
  {
    id: 'shibuya-patrol', name: 'Shibuya Patrol', anime: 'jjk', arena: 'shibuya', ai: 'aggressive',
    subtitle: 'Jujutsu sorcerers press hard inside Shibuya.',
    core: 150, boost: 0, tickets: 4, shards: 25, replayTickets: 1, replayShards: 18,
    deckIds: ['yuji', 'megumi', 'nobara', 'maki', 'todo', 'renji', 'sasha', 'chad', 'denji', 'power', 'annie', 'kenpachi', 'zenitsu', 'rukia', 'sakura'],
  },
  {
    id: 'seireitei-gate', name: 'Seireitei Gatehouse', anime: 'bleach', arena: 'soul-society', ai: 'defensive',
    subtitle: 'Soul Reapers guard the gate and heal behind barriers.',
    core: 200, boost: 0, tickets: 5, shards: 30, replayTickets: 1, replayShards: 22,
    deckIds: ['renji', 'chad', 'orihime', 'rukia', 'kenpachi', 'reiner', 'gaara', 'sakura', 'todo', 'rengoku', 'armin', 'sasha', 'makima', 'shinobu', 'nezuko'],
  },
  {
    id: 'mist-forest', name: 'Spider Mountain Ambush', anime: 'ds', arena: 'natagumo', ai: 'control',
    subtitle: 'Control fighters stun, poison, and disrupt your turns.',
    core: 200, boost: 5, tickets: 6, shards: 35, replayTickets: 1, replayShards: 25,
    deckIds: ['shinobu', 'zenitsu', 'nezuko', 'rengoku', 'tanjiro', 'rukia', 'megumi', 'makima', 'armin', 'gaara', 'annie', 'nobara', 'inosuke', 'orihime', 'sakura'],
  },
  {
    id: 'cursed-colossus', name: 'Boss: Cursed Colossus', anime: 'jjk', arena: 'shibuya', ai: 'boss',
    subtitle: 'A towering cursed spirit anchors the middle gate.',
    core: 250, boost: 5, tickets: 10, shards: 50, replayTickets: 2, replayShards: 35,
    boss: {
      id: 'boss', characterId: 'boss', name: 'Cursed Colossus', anime: 'jjk', element: 'Terra', rarity: 'SSR',
      hp: 250, maxHp: 250, atk: 30, atkStyle: 'breaker', defStyle: 'harden', perk: 'armor',
      uid: 0, arena: 1, used: false,
    },
    deckIds: ['yuji', 'megumi', 'nobara', 'maki', 'todo', 'reiner', 'chad', 'renji', 'kenpachi', 'denji', 'power', 'nezuko', 'gaara', 'rengoku', 'armin'],
  },
  {
    id: 'hidden-leaf-trials', name: 'Hidden Leaf Trials', anime: 'naruto', arena: 'hidden-leaf', ai: 'control',
    subtitle: 'Shinobi heal every turn under the Will of Fire.',
    core: 250, boost: 6, tickets: 6, shards: 40, replayTickets: 2, replayShards: 28,
    deckIds: ['naruto', 'sakura', 'kakashi', 'shikamaru', 'gaara', 'itachi', 'mikasa', 'armin', 'orihime', 'rukia', 'shinobu', 'zenitsu', 'megumi', 'sasha', 'renji'],
  },
  {
    id: 'public-safety-raid', name: 'Devil Hunter Raid', anime: 'csm', arena: 'public-safety', ai: 'aggressive',
    subtitle: 'Relentless offense built to break open lanes and rush your Core.',
    core: 260, boost: 8, tickets: 7, shards: 45, replayTickets: 2, replayShards: 30,
    deckIds: ['reze', 'denji', 'power', 'aki', 'makima', 'yuji', 'nobara', 'maki', 'mikasa', 'annie', 'zenitsu', 'nezuko', 'hoshina', 'ichigo', 'levi'],
  },
  {
    id: 'paradis-siege', name: 'Boss: Armored Siege', anime: 'aot', arena: 'shiganshina', ai: 'boss',
    subtitle: 'Survey Corps veterans and a Titan juggernaut hold the breach.',
    core: 280, boost: 10, tickets: 10, shards: 60, replayTickets: 2, replayShards: 40,
    boss: {
      id: 'boss-titan', characterId: 'boss-titan', name: 'Colossal Vanguard', anime: 'aot', element: 'Inferno', rarity: 'SSR',
      hp: 280, maxHp: 280, atk: 34, atkStyle: 'berserk', defStyle: 'harden', perk: 'cleave',
      uid: 0, arena: 1, used: false,
    },
    deckIds: ['eren', 'levi', 'mikasa', 'erwin', 'armin', 'reiner', 'annie', 'sasha', 'rengoku', 'gaara', 'kenpachi', 'chad', 'sakura', 'makima', 'tanjiro'],
  },
  {
    id: 'summit-clash', name: 'Strongest Coalition', anime: 'bleach', arena: 'soul-society', ai: 'aggressive',
    subtitle: 'Elite captains and pillars push hard for Core breakthroughs.',
    core: 290, boost: 12, tickets: 8, shards: 55, replayTickets: 2, replayShards: 35,
    deckIds: ['ichigo', 'aizen', 'kenpachi', 'rukia', 'gojo', 'kakashi', 'naruto', 'sasuke', 'tanjiro', 'rengoku', 'levi', 'eren', 'itachi', 'makima', 'shinobu'],
  },
  {
    id: 'king-of-calamity', name: 'Final Boss: King of Calamity', anime: 'jjk', arena: 'shibuya', ai: 'boss',
    subtitle: 'The ultimate PvE trial. Survive Malevolent pressure and shatter the Core.',
    core: 320, boost: 15, tickets: 12, shards: 75, replayTickets: 3, replayShards: 45,
    boss: {
      id: 'boss-king', characterId: 'boss-king', name: 'King of Calamity', anime: 'jjk', element: 'Inferno', rarity: 'SSR',
      hp: 320, maxHp: 320, atk: 38, atkStyle: 'cleaver', defStyle: 'dismantle', perk: 'shrine',
      uid: 0, arena: 1, used: false,
    },
    deckIds: ['sukuna', 'gojo', 'yuta', 'aizen', 'sasuke', 'itachi', 'ichigo', 'naruto', 'levi', 'eren', 'tanjiro', 'akaza', 'kakashi', 'makima', 'kenpachi'],
  },
  {
    id: 'jeju-raid', name: 'Boss: Jeju Ant Nest', anime: 'sl', arena: 'jeju-island', ai: 'boss',
    subtitle: 'S-Rank Shadows and the Ant King guard the Jeju Island breach.',
    core: 330, boost: 16, tickets: 10, shards: 70, replayTickets: 2, replayShards: 42,
    boss: {
      id: 'boss-beru', characterId: 'boss-beru', name: 'Ant King Beru', anime: 'sl', element: 'Inferno', rarity: 'SSR',
      hp: 330, maxHp: 330, atk: 36, atkStyle: 'arise', defStyle: 'knighthonor', perk: 'cleave',
      uid: 0, arena: 1, used: false,
    },
    deckIds: ['jinwoo', 'thomas', 'igris', 'cha', 'yoo', 'aizen', 'sasuke', 'gojo', 'levi', 'ichigo', 'naruto', 'itachi', 'tanjiro', 'kakashi', 'makima'],
  },
  {
    id: 'abyssal-cleaners', name: 'The Pit: Cleaners Trial', anime: 'gachiakuta', arena: 'the-pit', ai: 'control',
    subtitle: 'Givers recycle fallen allies and shatter guards in The Pit.',
    core: 345, boost: 17, tickets: 9, shards: 65, replayTickets: 2, replayShards: 40,
    deckIds: ['rudo', 'enjin', 'riyo', 'jabber', 'zanka', 'aizen', 'aki', 'makima', 'shinobu', 'gaara', 'rukia', 'megumi', 'todoroki', 'itachi', 'kakashi'],
  },
  {
    id: 'kaiju-outbreak', name: 'Boss: Kaiju No. 9 Invasion', anime: 'kaiju8', arena: 'tachikawa-base', ai: 'boss',
    subtitle: 'Third Division officers and a Fortitude 9.8 threat assault Tachikawa Base.',
    core: 365, boost: 18, tickets: 12, shards: 85, replayTickets: 3, replayShards: 50,
    boss: {
      id: 'boss-kaiju9', characterId: 'boss-kaiju9', name: 'Kaiju No. 9', anime: 'kaiju8', element: 'Aqua', rarity: 'SSR',
      hp: 365, maxHp: 365, atk: 38, atkStyle: 'kaijupunch', defStyle: 'kaijuhide', perk: 'anatomy',
      uid: 0, arena: 1, used: false,
    },
    deckIds: ['kafka', 'mina', 'hoshina', 'kikoru', 'iharu', 'sukuna', 'bakugo', 'deku', 'jinwoo', 'rudo', 'eren', 'levi', 'ichigo', 'sasuke', 'aizen'],
  },
  {
    id: 'plus-ultra-summit', name: 'Grand Finale: Plus Ultra Summit', anime: 'mha', arena: 'ua-high', ai: 'boss',
    subtitle: 'Every world’s strongest heroes and villains clash at U.A. Training Ground.',
    core: 390, boost: 20, tickets: 15, shards: 120, replayTickets: 3, replayShards: 60,
    boss: {
      id: 'boss-afo', characterId: 'boss-afo', name: 'Symbol of Chaos', anime: 'mha', element: 'Inferno', rarity: 'SSR',
      hp: 390, maxHp: 390, atk: 40, atkStyle: 'unitedstates', defStyle: 'dismantle', perk: 'kyoka',
      uid: 0, arena: 1, used: false,
    },
    deckIds: ['allmight', 'deku', 'bakugo', 'todoroki', 'ochaco', 'kaminari', 'yuta', 'gojo', 'sukuna', 'jinwoo', 'thomas', 'aizen', 'sasuke', 'kafka', 'rudo'],
  },
];

export function enemyDeckFor(i, allChars) {
  const lvl = levels[i] ?? levels[0];
  const mapped = (lvl.deckIds ?? []).map(id => allChars.find(c => c.characterId === id)).filter(Boolean);
  return mapped.length === 15 ? mapped : allChars.slice(0, 15);
}

export function pickLevelArenas(playerArena, i, allArenas, rng = Math.random) {
  const lvl = levels[i] ?? levels[0];
  const preferred = allArenas.find(a => a.id === lvl.arena && a.id !== playerArena.id);
  const rest = allArenas.filter(a => a.id !== playerArena.id && a.id !== preferred?.id).sort(() => rng() - 0.5);
  const foeArena = preferred ?? rest.shift();
  return [playerArena, foeArena, rest[0]];
}

export function setupLevel(match, i) {
  const s = structuredClone(match), { core, boost, boss, ai } = levels[i], enemy = s.players[1];
  enemy.core = core;
  s.aiStyle = ai ?? 'balanced';
  s.levelIndex = i;
  for (const c of [...enemy.hand, ...enemy.deck]) { c.atk += boost; c.hp += boost; }
  if (boss) enemy.board.push({ ...boss, defending: false });
  return s;
}

export const reward = (p, i) => (i === p.cleared
  ? { ...p, cleared: i + 1, tickets: p.tickets + levels[i].tickets, shards: (p.shards ?? 0) + (levels[i].shards ?? 0) }
  : p);

export const replayReward = (p, i) => {
  if (i >= p.cleared) return reward(p, i);
  const lvl = levels[i] ?? {};
  return {
    ...p,
    tickets: (p.tickets ?? 0) + (lvl.replayTickets ?? 0),
    shards: (p.shards ?? 0) + (lvl.replayShards ?? 0),
  };
};
