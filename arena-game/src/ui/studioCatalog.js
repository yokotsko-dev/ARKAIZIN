// Character Animation Catalog & Isolated Preview Frame Builder
// Pure module: reads roster/ability definitions and builds isolated mock states + describe() frames.
// Never mutates real match state, saves, or server data.

import { characters, arenas, perkText, homeText } from '../data/sample.js';
import { attacks, defenses } from '../engine/styles.js';
import { hooks } from '../engine/abilities.js';
import { describe } from '../engine/events.js';
import { planRecipes } from './fx/recipes.js';

export const STUDIO_CATEGORIES = [
  { id: 'attack',    label: 'Attack Animations' },
  { id: 'defense',   label: 'Defense & Blocking' },
  { id: 'hit',       label: 'Hit Reactions & KO' },
  { id: 'evasion',   label: 'Dodging & Evasion' },
  { id: 'counter',   label: 'Counterattacks' },
  { id: 'special',   label: 'Special Abilities' },
  { id: 'buffs',     label: 'Buffs & Debuffs' },
  { id: 'transform', label: 'Transformations & Effects' },
];

export const CUSTOM_VFX_CHARACTER_IDS = new Set([
  'tanjiro', 'levi', 'gojo', 'jinwoo', 'nobara',
  'reze', 'todoroki', 'yuji', 'megumi', 'mikasa', 'reiner',
  'ichigo', 'orihime', 'maki', 'todo', 'eren', 'armin',
  'sakura', 'nezuko', 'denji', 'power', 'sasha', 'zenitsu', 'sukuna', 'kenpachi', 'gaara', 'annie', 'shinobu', 'rudo', 'yoo', 'itachi', 'igris', 'cha', 'enjin', 'riyo', 'mina', 'kikoru', 'zanka', 'kafka', 'rukia', 'renji', 'aizen', 'inosuke',
]);

// Characters whose kit triggers a transformation / awakening (custom recipe or events.js transforms[]).
const TRANSFORM_CAPABLE_IDS = new Set([
  'eren', 'ichigo', 'maki', 'yuji',
  'naruto', 'denji', 'kafka', 'kenpachi', 'lee', 'byakuya', 'hakari',
  'stark', 'uryu', 'mahito', 'ulquiorra', 'madara', 'obito', 'muzan',
  'chad', 'yuta', 'rengoku', 'baek', 'zenitsu', 'power', 'thomas', 'inosuke',
]);

const EVASION_RECIPE_IDS = new Set(['levi', 'jinwoo', 'megumi', 'maki', 'zenitsu', 'shinobu']);
const COUNTER_RECIPE_IDS = new Set(['tanjiro', 'nobara', 'reze', 'todoroki', 'mikasa', 'armin', 'maki', 'kenpachi', 'rudo', 'igris', 'cha']);

function pickTwoArenas(char) {
  const home = arenas.find(a => a.anime === char.anime) ?? arenas[0];
  const away = arenas.find(a => a.id !== home.id && a.anime !== char.anime) ?? arenas.find(a => a.id !== home.id) ?? arenas[1];
  const third = arenas.find(a => a.id !== home.id && a.id !== away.id) ?? arenas[2] ?? arenas[0];
  return [home, away, third];
}

function makeUnit(char, uid, { arena = 0, hp, maxHp, atk, defending = false, ...rest } = {}) {
  const baseHp = maxHp ?? char.hp ?? 100;
  return {
    id: char.id ?? `${char.characterId}.base`,
    characterId: char.characterId,
    name: char.name,
    anime: char.anime,
    element: char.element,
    rarity: char.rarity,
    hp: hp ?? baseHp,
    maxHp: baseHp,
    atk: atk ?? char.atk ?? 28,
    uid,
    arena,
    used: false,
    defending,
    names: char.names,
    atkStyle: char.atkStyle,
    defStyle: char.defStyle,
    perk: char.perk,
    home: char.home,
    ...rest,
  };
}

function pickSparringPair(char) {
  // Pick deterministic enemy & ally dummies (preferring characters without custom attack recipes so the selected character's effects stay in focus).
  const pool = characters.filter(x => x.characterId !== char.characterId);
  const nonCustom = pool.filter(x => !CUSTOM_VFX_CHARACTER_IDS.has(x.characterId));
  const others = nonCustom.length >= 4 ? nonCustom : pool;
  const foeMain = others.find(x => x.element !== char.element) ?? others[0];
  const foeWing = others.find(x => x.characterId !== foeMain.characterId && x.element !== char.element) ?? others[1];
  const foeAway = others.find(x => x.characterId !== foeMain.characterId && x.characterId !== foeWing.characterId) ?? others[2];
  const ally = pool.find(x => x.anime === char.anime && x.characterId !== foeMain.characterId && !CUSTOM_VFX_CHARACTER_IDS.has(x.characterId))
    ?? others.find(x => x.characterId !== foeMain.characterId && x.characterId !== foeWing.characterId)
    ?? others[3];
  return { foeMain, foeWing, foeAway, ally };
}

function buildState(char, {
  turn = 0,
  heroOver = {},
  includeHero = true,
  includeAlly = true,
  allyOver = {},
  foeMainOver = {},
  includeFoeWing = true,
  foeWingOver = {},
  includeFoeAway = true,
  foeAwayOver = {},
  extraP0 = [],
  extraP1 = [],
  core0 = 100,
  core1 = 100,
} = {}) {
  const [a0, a1, a2] = pickTwoArenas(char);
  const { foeMain, foeWing, foeAway, ally } = pickSparringPair(char);
  const p0 = [];
  if (includeHero) p0.push(makeUnit(char, 101, { arena: 0, ...heroOver }));
  if (includeAlly) p0.push(makeUnit(ally, 102, { arena: 0, ...allyOver }));
  p0.push(...extraP0);

  const p1 = [
    makeUnit(foeMain, 201, { arena: 0, ...foeMainOver }),
  ];
  if (includeFoeWing) p1.push(makeUnit(foeWing, 202, { arena: 0, ...foeWingOver }));
  if (includeFoeAway) p1.push(makeUnit(foeAway, 203, { arena: 1, ...foeAwayOver }));
  p1.push(...extraP1);

  return {
    turn,
    turnNo: 4,
    actions: 2,
    plays: 2,
    winner: null,
    arenas: [a0, a1, a2],
    players: [
      { core: core0, board: p0, hand: [], deck: [], discard: [] },
      { core: core1, board: p1, hand: [], deck: [], discard: [] },
    ],
  };
}

function runStep(before, cmd, mutate) {
  const after = structuredClone(before);
  mutate(after, after.players[0].board, after.players[1].board);
  const frame = describe(before, cmd, after);
  return { before, after, cmd, frame };
}

function detectKitEffects(char) {
  const txt = [
    attacks[char.atkStyle]?.text ?? '',
    defenses[char.defStyle]?.text ?? '',
    perkText[char.perk] ?? '',
    char.home ? homeText(char.home) : '',
  ].join(' | ');
  const fnSrc = [
    attacks[char.atkStyle]?.after,
    attacks[char.atkStyle]?.bonus,
    defenses[char.defStyle]?.take,
    ...Object.values(hooks[char.perk] ?? {}),
  ].map(f => f?.toString?.() ?? '').join(' ');

  const hasHeal = /\bheal\b|\brecover|\bslumber|\bmend|\btriage/i.test(txt)
    || /heal\(|\bhp\s*=\s*Math\.min/.test(fnSrc)
    || ['orihime', 'mikasa', 'eren', 'todoroki', 'jinwoo', 'maki'].includes(char.characterId);
  const hasAtkOrShieldBuff = /\+\d+\s*(attack|max HP|HP)|\bshield|\bgains?\s+\+?\d+\s+attack/i.test(txt)
    || /\.atk\s*\+=|\.sandUp\s*=/.test(fnSrc);
  const hasDebuff = /\bburn\b|\bpoison\b|\bstun|\bbind|\bbound\b|\broot|\bfreeze|\bfrozen\b|cannot defend|\bnoDefend|loses?\s+\d+\s+attack|\bdazed\b|\bnailed\b|\bkamui\b|paralyz/i.test(txt)
    || /\.burn\b|\.poison\b|\.stunned\b|\.rooted\b|\.noDefend\b|\.dazed\b|\.nailed\b/.test(fnSrc);

  return { hasHeal, hasAtkOrShieldBuff, hasDebuff };
}

function item(def) {
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    source: def.source, // 'custom' | 'elemental'
    desc: def.desc,
    supportsLayers: !!def.supportsLayers,
    expectedRecipes: def.expectedRecipes ?? [],
    buildSequence: def.buildSequence,
  };
}

function buildCustomAnimations(char) {
  const id = char.characterId;
  const list = [];

  if (id === 'tanjiro') {
    list.push(
      item({
        id: 'tanjiro-keen-nose',
        name: char.names?.[0] ?? 'Keen Nose',
        category: 'attack',
        source: 'custom',
        desc: 'Continuous water S-curve into a diagonal blade slash and river stream.',
        expectedRecipes: ['keenNose'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 26); });
        },
      }),
      item({
        id: 'tanjiro-thread-opening',
        name: char.names?.[2] ?? 'Thread of Opening (KO)',
        category: 'attack',
        source: 'custom',
        desc: 'Keen Nose finishing blow that triggers the steel Thread of Opening on KO.',
        expectedRecipes: ['keenNose'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); });
        },
      }),
      item({
        id: 'tanjiro-water-guard',
        name: 'Water Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Twin weaving water currents wrapping around Tanjiro in guard stance.',
        expectedRecipes: ['waterGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'tanjiro-flowing-dance',
        name: char.names?.[1] ?? 'Water Breathing: Flowing Dance',
        category: 'counter',
        source: 'custom',
        desc: 'Redirects an incoming blow along a weaving water stream into another enemy.',
        expectedRecipes: ['flowingDance'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[1].hp = Math.max(1, p1[1].hp - 10);
          });
        },
      }),
      item({
        id: 'tanjiro-hinokami',
        name: char.names?.[3] ?? 'Hinokami Kagura',
        category: 'special',
        source: 'custom',
        desc: 'Ragged twin flame tongues rising upward (Home Arena defend +ATK bonus).',
        expectedRecipes: ['hinokami'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; p0[0].atk += 10; });
        },
      }),
    );
  }

  if (id === 'levi') {
    list.push(
      item({
        id: 'levi-spinning-slash',
        name: char.names?.[0] ?? 'Spinning Slash',
        category: 'attack',
        source: 'custom',
        desc: 'High-speed zig-zag afterimages followed by rapid steel needle cuts and cleave.',
        expectedRecipes: ['spinningSlash'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 37);
            p1[1].hp = Math.max(1, p1[1].hp - 18);
          });
        },
      }),
      item({
        id: 'levi-odm-guard',
        name: 'ODM Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Crossed twin Ultrahard Steel blade stance.',
        expectedRecipes: ['odmGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'levi-odm-evasion',
        name: char.names?.[1] ?? 'ODM Evasion',
        category: 'evasion',
        source: 'custom',
        desc: 'Leaves card afterimages behind while escaping to the adjacent arena.',
        expectedRecipes: ['odmEvasion'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 20);
            p0[0].arena = 1;
          });
        },
      }),
      item({
        id: 'levi-blitz',
        name: char.names?.[3] ?? 'Vertical Maneuver Blitz',
        category: 'special',
        source: 'custom',
        desc: 'Dives into the target arena with crossing pairs of steel cuts on all foes there.',
        expectedRecipes: ['blitz'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0, p1) => {
            p0[0].arena = 0;
            p1[0].hp = Math.max(1, p1[0].hp - 10);
            p1[1].hp = Math.max(1, p1[1].hp - 10);
          });
        },
      }),
    );
  }

  if (id === 'gojo') {
    list.push(
      item({
        id: 'gojo-hollow-purple',
        name: char.names?.[0] ?? 'Hollow Purple',
        category: 'attack',
        source: 'custom',
        desc: 'Blue pull & Red push spatial lattices merge and erase a lane through enemies.',
        expectedRecipes: ['hollowPurple'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 32);
            p1[1].hp = Math.max(1, p1[1].hp - 10);
          });
        },
      }),
      item({
        id: 'gojo-infinity-guard',
        name: `${char.names?.[1] ?? 'Infinity'} (Guard)`,
        category: 'defense',
        source: 'custom',
        desc: 'Converging spatial barriers halving distance around Gojo.',
        expectedRecipes: ['infinity'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'gojo-infinity-block',
        name: `${char.names?.[1] ?? 'Infinity'} (Passive Block)`,
        category: 'defense',
        source: 'custom',
        desc: 'Incoming attack from a weaker foe slows to a halt across infinite barriers.',
        expectedRecipes: ['infinity'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, atk: 32 }, foeMainOver: { atk: 24 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, () => {});
        },
      }),
      item({
        id: 'gojo-unlimited-void',
        name: char.names?.[2] ?? 'Unlimited Void',
        category: 'special',
        source: 'custom',
        desc: 'Domain expansion on entry: endless lines rush outward and frame enemies in stasis.',
        expectedRecipes: ['unlimitedVoid'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-gojo', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].stunned = true; p1[0].noDefend = true;
            p1[1].stunned = true; p1[1].noDefend = true;
          });
        },
      }),
    );
  }

  if (id === 'itachi') {
    list.push(
      item({
        id: 'itachi-tsukuyomi-amaterasu',
        name: `${char.names?.[2] ?? 'Tsukuyomi'} + ${char.names?.[0] ?? 'Amaterasu'}`,
        category: 'attack',
        source: 'custom',
        desc: 'Mangekyo lock-on, Tsukuyomi drags the victim into a red world and closes like an eye, then Amaterasu ignites black fire.',
        expectedRecipes: ['amaterasu'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 34);
            p1[0].atk = Math.max(5, Math.ceil(p1[0].atk / 2));
            p1[0].dazed = true;
            p1[0].burn = 3;
          });
        },
      }),
      item({
        id: 'itachi-amaterasu',
        name: char.names?.[0] ?? 'Amaterasu',
        category: 'attack',
        source: 'custom',
        desc: 'Against an already dazed target: the gaze locks and black flame ignites at once and keeps burning.',
        expectedRecipes: ['amaterasu'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { dazed: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 34);
            p1[0].burn = 3;
          });
        },
      }),
      item({
        id: 'itachi-susanoo',
        name: `${char.names?.[1]?.split(':')[0] ?? 'Susanoo'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        desc: 'The Mangekyo opens and a violet Susanoo ribcage and skull assemble around the card.',
        expectedRecipes: ['susanoo'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'itachi-yata-mirror',
        name: char.names?.[1] ?? 'Yata Mirror',
        category: 'counter',
        source: 'custom',
        desc: 'The Yata Mirror forms in the blow\'s path, rings on impact, and returns half of the damage to the attacker.',
        expectedRecipes: ['yataMirror'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 12);
          });
        },
      }),
    );
  }


  if (id === 'jinwoo') {
    list.push(
      item({
        id: 'jinwoo-shadow-army',
        name: char.names?.[0] ?? 'Shadow Army Strike',
        category: 'attack',
        source: 'custom',
        desc: 'Floor shadows crawl from Jinwoo and allies and snap up as flame-edged spikes.',
        expectedRecipes: ['shadowArmy'],
        buildSequence: () => {
          const igris = characters.find(x => x.characterId === 'igris') ?? char;
          const b = buildState(char, { extraP0: [makeUnit(igris, 103, { arena: 0 })] });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 42); });
        },
      }),
      item({
        id: 'jinwoo-shadow-exchange',
        name: char.names?.[1] ?? 'Shadow Exchange',
        category: 'evasion',
        source: 'custom',
        desc: 'Both cards liquefy into floor shadows and race across arenas to swap places.',
        expectedRecipes: ['exchange'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, allyOver: { arena: 1 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].arena = 1;
            p0[1].arena = 0;
          });
        },
      }),
      item({
        id: 'jinwoo-arise',
        name: char.names?.[2] ?? 'Shadow Monarch: Arise',
        category: 'special',
        source: 'custom',
        desc: 'On KO, shadow eyes open over the fallen enemy and summon a Shadow Soldier.',
        expectedRecipes: ['arise'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = Math.min(p0[0].maxHp, p0[0].hp + 8);
            p0.push({ id: 'shadow.soldier', characterId: 'shadow', name: 'Shadow Soldier', anime: 'sl', element: 'Aqua', rarity: 'R', hp: 22, maxHp: 22, atk: 24, uid: 109, arena: 0, used: true, defending: false, token: true });
          });
        },
      }),
      item({
        id: 'jinwoo-beru',
        name: char.names?.[3] ?? 'Arise, Beru!',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO summons Shadow Ant King Beru with snapping wings, mandibles & claw rakes.',
        expectedRecipes: ['beru'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0.push({ id: 'jinwoo.beru', characterId: 'beru', name: 'Beru (Shadow)', anime: 'sl', element: 'Volt', rarity: 'SSR', hp: 40, maxHp: 40, atk: 24, uid: 110, arena: 0, used: true, defending: false, token: true });
          });
        },
      }),
      item({
        id: 'jinwoo-command',
        name: 'Shadow Commander (+Action)',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO after Beru is active: shadow eyes flare and surges forward.',
        expectedRecipes: ['command'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { beru: true }, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); });
        },
      }),
    );
  }

  if (id === 'nobara') {
    list.push(
      item({
        id: 'nobara-nail',
        name: char.names?.[0] ?? 'Straw Doll Nail',
        category: 'attack',
        source: 'custom',
        desc: 'Hammer drives a nail into her straw doll and cracks the target with a persistent nail.',
        expectedRecipes: ['nail'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 35);
            p1[0].nails = 1;
          });
        },
      }),
      item({
        id: 'nobara-resonance-hairpin',
        name: char.names?.[2] ?? 'Resonance & Hairpin',
        category: 'special',
        source: 'custom',
        desc: 'Red stitched threads echo across nailed enemies while the 3rd nail blooms into thorns.',
        expectedRecipes: ['nail', 'resonance'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { nails: 2, hp: 100, maxHp: 100 }, foeWingOver: { nails: 1 }, foeAwayOver: { nails: 1 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = 40; p1[0].nails = 0;
            p1[1].hp = Math.max(1, p1[1].hp - 5);
            p1[2].hp = Math.max(1, p1[2].hp - 5);
          });
        },
      }),
      item({
        id: 'nobara-curse',
        name: char.names?.[1] ?? 'Resonance Curse',
        category: 'counter',
        source: 'custom',
        desc: 'Stitches the attacker into her straw doll and hammers a nail back into them.',
        expectedRecipes: ['curse'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 15);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'nobara-backlash',
        name: char.names?.[3] ?? 'Hairpin Backlash',
        category: 'counter',
        source: 'custom',
        desc: 'Home Arena hurt: sews thread through every nailed attacker and blooms thorns across them.',
        expectedRecipes: ['curse', 'backlash'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { nails: 2 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 15);
            p1[0].hp = Math.max(1, p1[0].hp - 16);
          });
        },
      }),
    );
  }

  if (id === 'reze') {
    list.push(
      item({
        id: 'reze-bomb-spark',
        name: char.names?.[0] ?? 'Bomb Spark Detonation',
        category: 'attack',
        source: 'custom',
        desc: 'Pulls pin, sparks a zig-zag fuse, and detonates a jagged explosion.',
        expectedRecipes: ['bombSpark'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 37); });
        },
      }),
      item({
        id: 'reze-fuse-guard',
        name: 'Fuse Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Lit fuse races around her card while the grenade pin swings.',
        expectedRecipes: ['fuseGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'reze-hurt',
        name: 'Hurt Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Custom scorched slash & spark reaction when Reze takes damage.',
        expectedRecipes: ['rezeHurt'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 22); });
        },
      }),
      item({
        id: 'reze-blastoff',
        name: char.names?.[1] ?? 'Explosive Blastoff',
        category: 'counter',
        source: 'custom',
        desc: 'Rockets back on exhaust, blasting a cone of fire straight into the attacker.',
        expectedRecipes: ['blastoff'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 15); });
        },
      }),
      item({
        id: 'reze-chain',
        name: char.names?.[2] ?? 'Bomb Devil Hybrid Chain',
        category: 'special',
        source: 'custom',
        desc: 'Eliminating an enemy sets off a marching chain of twin blasts across the lane.',
        expectedRecipes: ['bombSpark', 'chain'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1.splice(0, 1);
            p1[0].hp = Math.max(1, p1[0].hp - 12);
          });
        },
      }),
      item({
        id: 'reze-barrage',
        name: char.names?.[3] ?? 'Typhoon & Bomb Barrage',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena Core strike rains finned bombs onto every enemy in her arena.',
        expectedRecipes: ['bombSpark', 'barrage'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'core', uid: 101 }, (a) => { a.players[1].core = Math.max(0, a.players[1].core - 40); });
        },
      }),
    );
  }

  if (id === 'todoroki') {
    list.push(
      item({
        id: 'todo-thermal',
        name: char.names?.[0] ?? 'Flashfreeze Heatwave',
        category: 'attack',
        source: 'custom',
        desc: 'Stepped ice crystals march across the field followed by licking flames & thermal shock.',
        expectedRecipes: ['thermal'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { burn: 1 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 27);
            p1[0].noDefend = true;
          });
        },
      }),
      item({
        id: 'todo-ice-guard',
        name: 'Half-Cold Half-Hot Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Ice crystals form on his right flank while low flames rise on his left.',
        expectedRecipes: ['iceGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'todo-hurt',
        name: 'Hurt Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Ice shards chip away while flame flares on his left side.',
        expectedRecipes: ['todoHurt'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 22); });
        },
      }),
      item({
        id: 'todo-ice-barrier',
        name: char.names?.[1] ?? 'Heaven-Piercing Ice Wall',
        category: 'counter',
        source: 'custom',
        desc: 'Ice wall blocks the strike and frost shoots back to seal the attacker in a prism.',
        expectedRecipes: ['iceBarrier'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { element: 'Inferno' } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, _p0, p1) => { p1[0].stunned = true; });
        },
      }),
      item({
        id: 'todo-cold-turn',
        name: `${char.names?.[2] ?? 'Half-Cold Half-Hot'} (Ice Turn)`,
        category: 'special',
        source: 'custom',
        desc: 'Snow settles across his card while a seam of ice heals him.',
        expectedRecipes: ['coldTurn'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 80, fireTurn: false } });
          return runStep(b, { type: 'end' }, (a, p0) => { a.turn = 0; p0[0].fireTurn = true; p0[0].hp = 88; });
        },
      }),
      item({
        id: 'todo-hot-turn',
        name: `${char.names?.[2] ?? 'Half-Cold Half-Hot'} (Fire Turn)`,
        category: 'special',
        source: 'custom',
        desc: 'A rolling tide of flames sweeps across every enemy in his arena.',
        expectedRecipes: ['hotTurn'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { fireTurn: true } });
          return runStep(b, { type: 'end' }, (a, p0, p1) => {
            a.turn = 0; p0[0].fireTurn = false;
            p1[0].hp = Math.max(1, p1[0].hp - 4); p1[0].burn = 2;
            p1[1].hp = Math.max(1, p1[1].hp - 4);
          });
        },
      }),
      item({
        id: 'todo-glacier',
        name: char.names?.[3] ?? 'Glacier Wall',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry traps enemies inside crystal walls burning from within.',
        expectedRecipes: ['glacier'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-todo', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].burn = 2; p1[0].noDefend = true;
            p1[1].burn = 2;
          });
        },
      }),
    );
  }

  if (id === 'yuji') {
    list.push(
      item({
        id: 'yuji-divergent-fist',
        name: char.names?.[0] ?? 'Divergent Fist',
        category: 'attack',
        source: 'custom',
        desc: 'Point-blank cursed rush with twin knuckle dents (double impact).',
        expectedRecipes: ['fist'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { flow: 0 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 34); });
        },
      }),
      item({
        id: 'yuji-black-flash',
        name: char.names?.[2] ?? 'Black Flash',
        category: 'special',
        source: 'custom',
        desc: 'At 2+ Flow: impact frame flashes white and black-red lightning erupts.',
        expectedRecipes: ['blackFlash'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { flow: 2 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 68); });
        },
      }),
      item({
        id: 'yuji-echo',
        name: 'Divergent Fist (Delayed Echo)',
        category: 'special',
        source: 'custom',
        desc: 'Delayed second cursed impact detonating at the start of the target’s turn.',
        expectedRecipes: ['echo'],
        buildSequence: () => {
          const b = buildState(char, { turn: 0, foeMainOver: { delayed: 12 } });
          return runStep(b, { type: 'end' }, (a, _p0, p1) => {
            a.turn = 1;
            p1[0].hp = Math.max(1, p1[0].hp - 12);
            p1[0].delayed = 0;
          });
        },
      }),
      item({
        id: 'yuji-flow-chain',
        name: char.names?.[3] ?? 'Shibuya Black Flash Chain',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO channels crimson lightning back into Yuji.',
        expectedRecipes: ['fist', 'flowChain'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => { p1.splice(0, 1); p0[0].flow = 2; });
        },
      }),
      item({
        id: 'yuji-guard',
        name: 'Cursed Aura Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Jagged cyan & black cursed energy rising from the base of the card.',
        expectedRecipes: ['yujiGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'yuji-vessel',
        name: `${char.names?.[1] ?? 'Vessel’s Will'} (Sukuna Save)`,
        category: 'transform',
        source: 'custom',
        desc: 'Sukuna’s markings surface and four crimson eyes open to keep Yuji at 20 HP.',
        expectedRecipes: ['vessel'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, hp: 25 }, foeMainOver: { atk: 42 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = 20; });
        },
      }),
    );
  }

  if (id === 'megumi') {
    list.push(
      item({
        id: 'megumi-divine-dogs',
        name: char.names?.[0] ?? 'Divine Dogs',
        category: 'attack',
        source: 'custom',
        desc: 'White and black shadow hounds leap from ripples and snap jaws together.',
        expectedRecipes: ['dogs'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 29); });
        },
      }),
      item({
        id: 'megumi-nue-guard',
        name: 'Nue Wing Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Nue folds dark lightning wings across Megumi.',
        expectedRecipes: ['nueGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'megumi-shadow-sink',
        name: char.names?.[1] ?? 'Shadow Sink',
        category: 'evasion',
        source: 'custom',
        desc: 'Drops into floor shadow ripples while the enemy’s attack passes harmlessly overhead.',
        expectedRecipes: ['sink'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, () => {});
        },
      }),
      item({
        id: 'megumi-shadow-binding',
        name: char.names?.[2] ?? 'Shadow Binding',
        category: 'special',
        source: 'custom',
        desc: 'Great Serpent rises from shadow ripples and coils up the target to stun it.',
        expectedRecipes: ['dogs', 'bind'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 24);
            p1[0].stunned = true;
          });
        },
      }),
      item({
        id: 'megumi-garden',
        name: char.names?.[3] ?? 'Chimera Shadow Garden',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry floods the floor with shadow ripples and rising shikigami.',
        expectedRecipes: ['garden'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-megumi', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].atk = Math.max(5, p1[0].atk - 5); p1[0].noDefend = true;
            p1[1].atk = Math.max(5, p1[1].atk - 5); p1[1].noDefend = true;
          });
        },
      }),
    );
  }

  if (id === 'mikasa') {
    list.push(
      item({
        id: 'mikasa-nape-cut',
        name: char.names?.[0] ?? 'Nape Cut',
        category: 'attack',
        source: 'custom',
        desc: 'ODM grapple + gas burst into a decisive slash (crimson rage & target reticle when wounded).',
        expectedRecipes: ['odmCut'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { rage: 2 }, foeMainOver: { hp: 40, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 39); });
        },
      }),
      item({
        id: 'mikasa-wire-guard',
        name: 'Wire & Scarf Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Crossed ODM anchor wires and flowing crimson scarf.',
        expectedRecipes: ['wireGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'mikasa-odm-parry',
        name: char.names?.[1] ?? 'ODM Gas Parry',
        category: 'counter',
        source: 'custom',
        desc: 'Parries the strike with sparks, vents gas, and grapples back for a counter slash.',
        expectedRecipes: ['parry'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 15);
          });
        },
      }),
      item({
        id: 'mikasa-scarf',
        name: char.names?.[3] ?? 'Eren’s Scarf',
        category: 'buffs',
        source: 'custom',
        desc: 'Home Arena turn start: crimson scarf crosses to the most wounded ally to heal & shield.',
        expectedRecipes: ['scarf'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, allyOver: { hp: 50, maxHp: 100 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[1].hp = 60;
            p0[1].sandUp = true;
          });
        },
      }),
    );
  }

  if (id === 'reiner') {
    list.push(
      item({
        id: 'reiner-armored-charge',
        name: char.names?.[0] ?? 'Armored Charge',
        category: 'attack',
        source: 'custom',
        desc: 'Armored shoulder charge splits the ground and shatters guard on impact.',
        expectedRecipes: ['charge'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].defending = false;
            p1[0].hp = Math.max(1, p1[0].hp - 22);
          });
        },
      }),
      item({
        id: 'reiner-titan-guard',
        name: char.names?.[2] ?? 'Armored Titan Shell',
        category: 'defense',
        source: 'custom',
        desc: 'Armor plates lock onto Reiner and send a protective plate to his weakest ally.',
        expectedRecipes: ['titanGuard'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 60 } });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => {
            p0[0].defending = true;
            p0[1].sandUp = true;
          });
        },
      }),
      item({
        id: 'reiner-armored-hide',
        name: char.names?.[1] ?? 'Armored Hide',
        category: 'defense',
        source: 'custom',
        desc: 'Interlocking armor plates absorb heavy damage, capping the hit at 15.',
        expectedRecipes: ['harden'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 15); });
        },
      }),
      item({
        id: 'reiner-titan-hardening',
        name: char.names?.[3] ?? 'Armored Titan Hardening',
        category: 'hit',
        source: 'custom',
        desc: 'Home Arena hurt: Titan lightning strikes from above and forms an armored visor.',
        expectedRecipes: ['titan'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 16); });
        },
      }),
    );
  }

  if (id === 'ichigo') {
    list.push(
      item({
        id: 'ichigo-getsuga',
        name: char.names?.[0] ?? 'Getsuga Overflow',
        category: 'attack',
        source: 'custom',
        desc: 'Spiritual pressure rises and fires a black-and-crimson crescent wave through enemies.',
        expectedRecipes: ['getsuga'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { masked: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 41);
            p1[1].hp = Math.max(1, p1[1].hp - 16);
          });
        },
      }),
      item({
        id: 'ichigo-guard',
        name: char.names?.[1] ?? 'Zangetsu Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Reiatsu pillars flare behind Zangetsu in guard stance.',
        expectedRecipes: ['ichigoGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'ichigo-blade-block',
        name: 'Zangetsu Blade Block',
        category: 'defense',
        source: 'custom',
        desc: 'Cleaver drops edge-down in front of Ichigo and rings with golden sparks on impact.',
        expectedRecipes: ['bladeBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 10); });
        },
      }),
      item({
        id: 'ichigo-hollow-mask',
        name: char.names?.[3] ?? 'Hollow Mask',
        category: 'transform',
        source: 'custom',
        desc: 'Hollow Mask manifests over Ichigo with crimson reiatsu pillars.',
        expectedRecipes: ['mask'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 40, masked: false } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].masked = true;
            p0[0].atk += 15;
            p0[0].hp += 25;
          });
        },
      }),
    );
  }

  if (id === 'orihime') {
    list.push(
      item({
        id: 'orihime-rikka',
        name: char.names?.[0] ?? 'Shun Shun Rikka',
        category: 'attack',
        source: 'custom',
        desc: 'Twin fairies dart to the target in a six-petal bloom and carry healing light to an ally.',
        expectedRecipes: ['rikka'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 60, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 16);
            p0[1].hp = 68;
          });
        },
      }),
      item({
        id: 'orihime-soten-guard',
        name: char.names?.[2] ?? 'Soten Kisshun',
        category: 'defense',
        source: 'custom',
        desc: 'Triangular barrier pane with falling healing petals across allies.',
        expectedRecipes: ['mendGuard'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 70 } });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => {
            p0[0].defending = true;
            p0[1].hp = Math.min(p0[1].maxHp, p0[1].hp + 15);
          });
        },
      }),
      item({
        id: 'orihime-santen',
        name: char.names?.[1] ?? 'Santen Kesshun',
        category: 'defense',
        source: 'custom',
        desc: 'At full HP, golden triangular shield completely deflects the incoming blow.',
        expectedRecipes: ['santen'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, () => {});
        },
      }),
      item({
        id: 'orihime-sanctuary',
        name: char.names?.[3] ?? 'Healing Fairies Sanctuary',
        category: 'buffs',
        source: 'custom',
        desc: 'Home Arena turn start: blossoms open beneath Orihime and allies with drifting petals.',
        expectedRecipes: ['sanctuary'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 90 }, allyOver: { hp: 70 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].hp = 100;
            p0[1].hp = 80;
          });
        },
      }),
    );
  }

  if (id === 'maki') {
    list.push(
      item({
        id: 'maki-playful-cloud',
        name: char.names?.[0] ?? 'Playful Cloud',
        category: 'attack',
        source: 'custom',
        desc: 'Spinning three-section staff thrust (with green Heavenly sweep when awakened).',
        expectedRecipes: ['cloud'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { awakened: true }, foeMainOver: { maxHp: 130, hp: 130 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 41);
            p1[1].hp = Math.max(1, p1[1].hp - 12);
          });
        },
      }),
      item({
        id: 'maki-guard',
        name: 'Pole Spin Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Rapidly spinning staff creates a defensive fan around Maki.',
        expectedRecipes: ['makiGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'maki-heavenly-speed',
        name: char.names?.[1] ?? 'Heavenly Speed',
        category: 'evasion',
        source: 'custom',
        desc: 'Card splits into horizontal afterimage strips to evade the blow completely.',
        expectedRecipes: ['blur'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { atk: 24 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, () => {});
        },
      }),
      item({
        id: 'maki-heavenly-counter',
        name: 'Heavenly Speed (Awakened Dash)',
        category: 'counter',
        source: 'custom',
        desc: 'Awakened blur flashes emerald back into the attacker.',
        expectedRecipes: ['blur'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, awakened: true }, foeMainOver: { atk: 42 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 20); });
        },
      }),
      item({
        id: 'maki-awaken',
        name: char.names?.[2] ?? 'Heavenly Restriction',
        category: 'transform',
        source: 'custom',
        desc: 'Emerald scars streak across her card as Heavenly Restriction awakens.',
        expectedRecipes: ['awaken'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { awakened: false, hp: 50 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].awakened = true;
            p0[0].atk += 16;
            p0[0].maxHp += 10;
            p0[0].hp = 60;
          });
        },
      }),
      item({
        id: 'maki-massacre',
        name: char.names?.[3] ?? 'Zen’in Clan Massacre',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO sends crimson diagonal rakes across all remaining enemies.',
        expectedRecipes: ['cloud', 'massacre'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = Math.min(p0[0].maxHp, p0[0].hp + 8);
            p1[0].atk = Math.max(5, p1[0].atk - 3);
          });
        },
      }),
    );
  }

  if (id === 'todo') {
    list.push(
      item({
        id: 'todo-boogie-woogie',
        name: char.names?.[0] ?? 'Boogie Woogie',
        category: 'attack',
        source: 'custom',
        desc: 'Clap swaps target sideways out of the lane with bold golden impact bars.',
        expectedRecipes: ['boogie'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 22);
            p1[0].arena = 1;
          });
        },
      }),
      item({
        id: 'todo-guard',
        name: 'Mass Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Heavy shock bars project out of both flanks with a Boogie clap.',
        expectedRecipes: ['todoGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'todo-clap-move',
        name: char.names?.[2] ?? 'Clap Reposition',
        category: 'special',
        source: 'custom',
        desc: 'Claps to cut out and teleport across arenas (swapping the strongest foe in Home Arena).',
        expectedRecipes: ['clapMove'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0, p1) => {
            p0[0].arena = 0;
            p1[0].arena = 1;
          });
        },
      }),
    );
  }

  if (id === 'eren') {
    list.push(
      item({
        id: 'eren-rampage',
        name: char.names?.[0] ?? 'Attack Titan Rampage',
        category: 'attack',
        source: 'custom',
        desc: 'Three raking claw slashes, clamping Titan jaws, berserk recoil, and Titan splash.',
        expectedRecipes: ['rampage'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { titan: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 10);
            p0[0].atk += 5;
            p1[0].hp = Math.max(1, p1[0].hp - 40);
            p1[1].hp = Math.max(1, p1[1].hp - 12);
          });
        },
      }),
      item({
        id: 'eren-guard',
        name: 'Titan Fibre Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Muscle fibres pulse up the edges while Titan steam vents overhead.',
        expectedRecipes: ['erenGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'eren-fury-hit',
        name: char.names?.[1] ?? 'Rumbling Rage',
        category: 'hit',
        source: 'custom',
        desc: 'Taking a guarded blow shakes crimson muscle fibres and vents steam from his shoulders.',
        expectedRecipes: ['furyHit'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 16);
            p0[0].atk += 5;
          });
        },
      }),
      item({
        id: 'eren-surge',
        name: 'Titan Shift Surge (Home Hurt)',
        category: 'hit',
        source: 'custom',
        desc: 'Home Arena hurt triggers muscle fibre surge and steam vent.',
        expectedRecipes: ['surge'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 18);
            p0[0].atk += 5;
          });
        },
      }),
      item({
        id: 'eren-titan-form',
        name: char.names?.[2] ?? 'Attack Titan Transformation',
        category: 'transform',
        source: 'custom',
        desc: 'Golden Titan lightning bolt from the sky, massive steam blast, and Titan silhouette.',
        expectedRecipes: ['titanForm'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 50, titan: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].titan = true;
            p0[0].maxHp += 40;
            p0[0].hp += 40;
            p0[0].atk += 10;
          });
        },
      }),
      item({
        id: 'eren-steam-heal',
        name: 'Titan Steam Regeneration',
        category: 'buffs',
        source: 'custom',
        desc: 'In Titan form, regenerating steam rises at turn start (+8 HP).',
        expectedRecipes: ['steamHeal'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { titan: true, hp: 110, maxHp: 148 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].hp = 118;
          });
        },
      }),
    );
  }

  if (id === 'armin') {
    list.push(
      item({
        id: 'armin-orders',
        name: char.names?.[0] ?? 'Strategist’s Orders',
        category: 'attack',
        source: 'custom',
        desc: 'Blueprint dashed arrows route to buffed allies and cross-mark the target.',
        expectedRecipes: ['strategy'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 23);
            p0[1].atk += 3;
          });
        },
      }),
      item({
        id: 'armin-guard',
        name: 'Steam Veil Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Rising steam ribbons screen Armin beneath a tactical blueprint cross.',
        expectedRecipes: ['arminGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'armin-colossal-steam',
        name: char.names?.[1] ?? 'Colossal Steam',
        category: 'counter',
        source: 'custom',
        desc: 'Vents scalding white steam beams back into the attacker.',
        expectedRecipes: ['steamVent'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'armin-plan',
        name: char.names?.[3] ?? 'Strategist’s Foresight',
        category: 'special',
        source: 'custom',
        desc: 'On entry, traces a blueprint attack line and crosses out the strongest foe.',
        expectedRecipes: ['plan'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-armin', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].atk = Math.max(5, p1[0].atk - 5);
            p1[0].noDefend = true;
          });
        },
      }),
    );
  }

  if (id === 'sakura') {
    list.push(
      item({
        id: 'sakura-chakra-punch',
        name: char.names?.[0] ?? 'Chakra Punch',
        category: 'attack',
        source: 'custom',
        desc: 'Chakra lines converge on Sakura’s fist, striking with shattering tectonic cracks and cherry-blossom petals.',
        expectedRecipes: ['chakraPunch'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 20);
          });
        },
      }),
      item({
        id: 'sakura-guard',
        name: 'Chakra Guard Stance',
        category: 'defense',
        source: 'custom',
        desc: 'Byakugou diamond seal traces down her card beside twin emerald chakra guards.',
        expectedRecipes: ['sakuraGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'sakura-triage',
        name: char.names?.[1] ?? 'Medical Ninjutsu (Triage)',
        category: 'defense',
        source: 'custom',
        desc: 'When struck while defending, routes jade medical-chakra ribbons to heal wounded allies in her arena.',
        expectedRecipes: ['triage'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, allyOver: { hp: 70, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p0[1].hp = 80;
          });
        },
      }),
      item({
        id: 'sakura-byakugou-heal',
        name: char.names?.[2] ?? 'Byakugou Seal',
        category: 'buffs',
        source: 'custom',
        desc: 'Turn-start medic seal channels jade chakra to heal the most wounded ally and cleanse debuffs.',
        expectedRecipes: ['byakugouHeal'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, allyOver: { hp: 60, maxHp: 100, burn: 1 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[1].hp = 75;
            p0[1].burn = 0;
          });
        },
      }),
      item({
        id: 'sakura-hundred-healings',
        name: char.names?.[3] ?? 'Strength of a Hundred Healings',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry expands a Byakugou diamond field and heals every ally beside her (+20 HP).',
        expectedRecipes: ['hundredHealings'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false, allyOver: { hp: 60, maxHp: 100 } });
          return runStep(b, { type: 'play', cardId: 'studio-sakura', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p0[1].hp = 80;
          });
        },
      }),
    );
  }

  if (id === 'nezuko') {
    list.push(
      item({
        id: 'nezuko-exploding-blood',
        name: char.names?.[0] ?? 'Exploding Blood',
        category: 'attack',
        source: 'custom',
        desc: 'Arcing crimson blood-threads ignite into jagged rose-magenta lotus flames and twin claw slashes.',
        expectedRecipes: ['explodingBlood'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { hp: 70 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 39);
          });
        },
      }),
      item({
        id: 'nezuko-guard',
        name: 'Bamboo Box Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Timber-slatted demon box closes over Nezuko with bamboo seal and glowing magenta eyes.',
        expectedRecipes: ['nezukoGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'nezuko-slumber',
        name: char.names?.[1] ?? 'Demon Slumber',
        category: 'defense',
        source: 'custom',
        desc: 'Before impact, crimson demon veins surge and recover a third of her missing HP.',
        expectedRecipes: ['demonSlumber'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, hp: 50 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = 53;
          });
        },
      }),
      item({
        id: 'nezuko-regen',
        name: char.names?.[2] ?? 'Demon Regeneration',
        category: 'buffs',
        source: 'custom',
        desc: 'Turn-start regeneration weaves crimson veins and lotus fire (+10 HP).',
        expectedRecipes: ['demonRegen'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 70 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].hp = 80;
          });
        },
      }),
      item({
        id: 'nezuko-blood-demon-art',
        name: char.names?.[3] ?? 'Blood Demon Art',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO sprays exploding blood across the lane and erupts in magenta lotus flames.',
        expectedRecipes: ['explodingBlood', 'bloodDemonArt'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1.splice(0, 1);
            p1[0].hp = Math.max(1, p1[0].hp - 8);
          });
        },
      }),
    );
  }

  if (id === 'denji') {
    list.push(
      item({
        id: 'denji-chainsaw-slash',
        name: `${char.names?.[0] ?? 'Chainsaw Revving'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: '4-act hybrid choreography: anticipation coil, cel saw lunge, hit-stop manga impact & WebGL shockwave, and cleave follow-through.',
        expectedRecipes: ['chainsawSlash'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { cm: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 42);
            p1[1].hp = Math.max(1, p1[1].hp - 11);
          });
        },
      }),
      item({
        id: 'denji-chainsaw-arms',
        name: `${char.names?.[1] ?? 'Chainsaw Arms'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Twin mechanical saw blades slam into an X-brace with spinning teeth, exhaust smoke, and idle sparks.',
        expectedRecipes: ['chainsawArms'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'denji-saw-block',
        name: 'Chainsaw Arms Block (Guard Hit)',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Braced Chainsaw Arms intercept an incoming blow, grinding sparks and absorbing 8 damage.',
        expectedRecipes: ['sawBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, cm: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 8);
          });
        },
      }),
      item({
        id: 'denji-saw-counter',
        name: 'Chainsaw Counter (Chainsaw Man)',
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'In Chainsaw Man form, absorbs the blow on X-blades then lunges out to rip the attacker for 10 damage.',
        expectedRecipes: ['sawCounter'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, cm: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 10);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'denji-rev-up',
        name: char.names?.[3] ?? 'Chainsaw Rev-Up',
        category: 'hit',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home Arena hurt revs his chainsaws faster (+3 ATK, +8 HP).',
        expectedRecipes: ['revUp'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 14);
            p0[0].atk += 3;
          });
        },
      }),
      item({
        id: 'denji-blood-drink',
        name: 'Blood Drink (Kill Heal)',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'Killing an enemy drains crimson streams from the target to heal Denji (+30 HP).',
        expectedRecipes: ['chainsawSlash', 'bloodDrink'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { hp: 55 }, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = 85;
          });
        },
      }),
      item({
        id: 'denji-pull-cord',
        name: char.names?.[2] ?? 'Chainsaw Man (Pull the Cord)',
        category: 'transform',
        source: 'custom',
        supportsLayers: true,
        desc: 'Starter ripcord snaps out with manga impact flash, WebGL pulse, and triple roaring chainsaws.',
        expectedRecipes: ['pullCord'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 55, cm: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].cm = true;
            p0[0].atk += 14;
            p0[0].maxHp += 15;
            p0[0].hp = 50;
          });
        },
      }),
    );
  }

  if (id === 'power') {
    list.push(
      item({
        id: 'power-blood-hammer',
        name: char.names?.[0] ?? 'Blood Mallet (Lone Blood Fiend)',
        category: 'attack',
        source: 'custom',
        desc: 'Horns flare as Power swings an oversized coagulated Blood Mallet down onto the target.',
        expectedRecipes: ['bloodHammer'],
        buildSequence: () => {
          const b = buildState(char, { includeAlly: false });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 5);
            p1[0].hp = Math.max(1, p1[0].hp - 57);
          });
        },
      }),
      item({
        id: 'power-blood-guard',
        name: char.names?.[2] ?? 'Blood Manipulation Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Fiend horns rise and jagged blood spikes bristle around her card.',
        expectedRecipes: ['bloodGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'power-blood-clone-shield',
        name: char.names?.[1] ?? 'Blood Clone Shield',
        category: 'defense',
        source: 'custom',
        desc: 'A horned crimson Blood Clone intercepts the strike and shatters into blood shards.',
        expectedRecipes: ['bloodCloneShield'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
          });
        },
      }),
      item({
        id: 'power-blood-armor-play',
        name: char.names?.[3] ?? 'Blood Clone (Home Play)',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry hardens crimson blood plates over Power (+20 HP).',
        expectedRecipes: ['bloodArmorPlay'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-power', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0, hp: 104, maxHp: 104 }));
          });
        },
      }),
    );
  }

  if (id === 'sasha') {
    list.push(
      item({
        id: 'sasha-hunters-shot',
        name: char.names?.[0] ?? 'Hunter’s Shot',
        category: 'attack',
        source: 'custom',
        desc: 'Draws a wooden bow, locks a golden snipe reticle onto acted foes, and fires a fletched arrow.',
        expectedRecipes: ['huntersShot'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { used: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 38);
          });
        },
      }),
      item({
        id: 'sasha-forage-guard',
        name: 'Scout Bow Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Crossed arrows and Survey Corps green mantle brace for incoming fire.',
        expectedRecipes: ['forageGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'sasha-forage-instinct',
        name: char.names?.[1] ?? 'Forager’s Instinct',
        category: 'evasion',
        source: 'custom',
        desc: 'Ducks smoothly beneath the strike with a green wind wake and snags a supply card.',
        expectedRecipes: ['forageInstinct'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 14);
          });
        },
      }),
      item({
        id: 'sasha-hunt-reward',
        name: char.names?.[2] ?? 'Hunt Reward',
        category: 'buffs',
        source: 'custom',
        desc: 'On KO, arcs golden provisions from the fallen target to heal your weakest ally (+10 HP).',
        expectedRecipes: ['huntersShot', 'huntReward'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 60, maxHp: 100 }, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[1].hp = 70;
          });
        },
      }),
      item({
        id: 'sasha-hunters-path',
        name: char.names?.[3] ?? 'Hunter’s Path',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena move dashes in with scout wind trails and draws a supply card.',
        expectedRecipes: ['huntersPath'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0) => { p0[0].arena = 0; });
        },
      }),
    );
  }

  if (id === 'zenitsu') {
    list.push(
      item({
        id: 'zenitsu-sixfold',
        name: `${char.names?.[0] ?? 'Sixfold Thunderclap'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Iaijutsu crouch, six-point zigzagging Thunder Breathing cuts, Nichirin cel katana flash & WebGL storm shockwave.',
        expectedRecipes: ['sixfoldThunder'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 12));
          });
        },
      }),
      item({
        id: 'zenitsu-thunder-guard',
        name: 'Thunder Breathing Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Trembling iaijutsu crouch inside orbiting jagged thunder arcs and gold katana glint.',
        expectedRecipes: ['thunderGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'zenitsu-flee',
        name: char.names?.[1] ?? 'Terrified Flight',
        category: 'evasion',
        source: 'custom',
        supportsLayers: true,
        desc: 'Incoming strike cuts three golden afterimages as Zenitsu bolts at lightning speed into an open arena.',
        expectedRecipes: ['terrifiedFlight'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].arena = 1; });
        },
      }),
      item({
        id: 'zenitsu-sleeping-thunder',
        name: char.names?.[2] ?? 'Sleeping Thunder',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Falls asleep on entry (Stunned), then latent Thunder Breathing arcs erupt (+15 ATK).',
        expectedRecipes: ['sleepingThunder'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-zenitsu', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0, stunned: true, atk: char.atk + 15 }));
          });
        },
      }),
      item({
        id: 'zenitsu-thunder-dash',
        name: char.names?.[3] ?? 'Thunderclap Dash',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home Arena move charges Zenitsu in a blinding thunderbolt (+8 ATK).',
        expectedRecipes: ['thunderDash'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0) => {
            p0[0].arena = 0;
            p0[0].atk += 8;
          });
        },
      }),
    );
  }

  if (id === 'sukuna') {
    list.push(
      item({
        id: 'sukuna-cleave',
        name: `${char.names?.[0] ?? 'Cleave'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Spatial spiderweb fissures lock onto the target before invisible Dismantle cel arcs and WebGL crimson shockwaves sever it.',
        expectedRecipes: ['cleaveSlash'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 85, maxHp: 90 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 50);
          });
        },
      }),
      item({
        id: 'sukuna-dismantle-guard',
        name: 'Dismantle Perimeter Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Invisible crimson-rimmed razor planes cross-hatch in front of Sukuna.',
        expectedRecipes: ['dismantleGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'sukuna-dismantle-deflect',
        name: `${char.names?.[1] ?? 'Dismantle'} (Guard Hit)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Surgical Dismantle slashes slice an incoming strike apart mid-air before it hits.',
        expectedRecipes: ['dismantleDeflect'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 16);
          });
        },
      }),
      item({
        id: 'sukuna-malevolent-shrine',
        name: char.names?.[2] ?? 'Malevolent Shrine',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'At turn start, a Malevolent Shrine torii manifests and rains Dismantle slashes across every enemy in the arena.',
        expectedRecipes: ['malevolentShrine'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'end' }, (a, _p0, p1) => {
            a.turn = 0;
            p1.forEach(u => { if (u.arena === 0) u.hp = Math.max(1, u.hp - 3); });
          });
        },
      }),
      item({
        id: 'sukuna-feast',
        name: char.names?.[3] ?? 'Feast of the King of Curses',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'On KO inside his Home Arena, Sukuna siphons cursed essence back (+15 HP).',
        expectedRecipes: ['cleaveSlash', 'cursedFeast'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { hp: 70 }, foeMainOver: { hp: 30 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = 85;
          });
        },
      }),
    );
  }

  if (id === 'kenpachi') {
    list.push(
      item({
        id: 'kenpachi-nozarashi',
        name: `${char.names?.[0] ?? 'Nozarashi Slash'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Golden reiatsu pressure erupts as the chipped Nozarashi broadsword slams down, cratering the floor (+10 vs higher ATK foes).',
        expectedRecipes: ['nozarashiCleave'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { atk: char.atk + 8 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 10));
          });
        },
      }),
      item({
        id: 'kenpachi-reiatsu-guard',
        name: 'Spiritual Pressure Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Drops his stance to flare a towering skull-shaped pillar of golden reiatsu.',
        expectedRecipes: ['reiatsuGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'kenpachi-reiatsu-crush',
        name: char.names?.[1] ?? 'Overwhelming Reiatsu',
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'Crushes any weaker attacker with a descending pillar of golden reiatsu for 10 damage.',
        expectedRecipes: ['reiatsuCrush'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { atk: 20 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'kenpachi-eyepatch',
        name: char.names?.[2] ?? 'Eyepatch Limiter (Release)',
        category: 'transform',
        source: 'custom',
        supportsLayers: true,
        desc: 'Tears off the eyepatch on his first wound, unleashing a colossal skull reiatsu eruption (+20 ATK).',
        expectedRecipes: ['eyepatchUnleash'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { unleashed: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 18);
            p0[0].unleashed = true;
            p0[0].atk += 20;
          });
        },
      }),
    );
  }

  if (id === 'gaara') {
    list.push(
      item({
        id: 'gaara-sand-coffin',
        name: `${char.names?.[0] ?? 'Sand Coffin'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Gourd vortex erupts, living sand streams coil the foe into closing sandstone plates, then implode to crush and bind.',
        expectedRecipes: ['sandCoffinCrush'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - char.atk);
            p1[0].rooted = 1;
          });
        },
      }),
      item({
        id: 'gaara-sand-armor-stance',
        name: 'Sand Armor Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Sculpts an autonomous curling wave wall of desert sand ahead of Gaara.',
        expectedRecipes: ['sandArmorStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'gaara-sand-armor-hit',
        name: `${char.names?.[1] ?? 'Sand Armor'} (Guard Hit)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Mother’s autonomous sand wave intercepts the incoming strike and absorbs one-third of the damage.',
        expectedRecipes: ['sandArmorAbsorb'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 18);
          });
        },
      }),
      item({
        id: 'gaara-absolute-defense',
        name: char.names?.[2] ?? 'Absolute Defense',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'On play, autonomous sand spirals out from the gourd to raise a protective Shield wall over Gaara and an ally.',
        expectedRecipes: ['absoluteDefense'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false, allyOver: { hp: 70 } });
          return runStep(b, { type: 'play', cardId: 'studio-gaara', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0, sandUp: true }));
            p0[1].sandUp = true;
          });
        },
      }),
      item({
        id: 'gaara-gathering-sand',
        name: char.names?.[3] ?? 'Gathering Sand',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'Turn start in Hidden Leaf reinforces Gaara’s mineral sand body (+5 HP, +5 MaxHP).',
        expectedRecipes: ['gatheringSand'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].maxHp += 5;
            p0[0].hp += 5;
          });
        },
      }),
    );
  }

  if (id === 'annie') {
    list.push(
      item({
        id: 'annie-counter-kick',
        name: `${char.names?.[0] ?? 'Martial Arts Counter'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Muay-Thai guard pivot launches a hardened spinning roundhouse kick crescent with crystal splinters (+12 after taking damage).',
        expectedRecipes: ['counterKick'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { struck: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 12));
            p0[0].struck = false;
          });
        },
      }),
      item({
        id: 'annie-crystal-stance',
        name: 'Hardened Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Disciplined martial high-guard flanked by hardened azure diamond gauntlets.',
        expectedRecipes: ['crystalStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'annie-crystal-cocoon',
        name: char.names?.[1] ?? 'Crystal Hardening',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Absorbs the entire strike by snapping into an impenetrable Female Titan diamond crystal chrysalis (Stunned).',
        expectedRecipes: ['crystalCocoon'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].stunned = true;
          });
        },
      }),
      item({
        id: 'annie-titan-scream',
        name: char.names?.[2] ?? 'Female Titan’s Scream',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'On play, Female Titan lightning and sonic shockwaves yank the weakest foe across from the adjacent arena.',
        expectedRecipes: ['titanScream'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false, includeFoeWing: true });
          b.players[1].board[1].arena = 1;
          return runStep(b, { type: 'play', cardId: 'studio-annie', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[1].arena = 0;
          });
        },
      }),
    );
  }

  if (id === 'shinobu') {
    list.push(
      item({
        id: 'shinobu-dragonfly',
        name: `${char.names?.[0] ?? 'Dance of the Dragonfly'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Butterfly-step lunge into a gleaming stinger puncture blooming with wisteria blossoms and venom (+5 per poison, stuns in Mount Natagumo).',
        expectedRecipes: ['insectDragonfly'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { poison: 2 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 10));
            p1[0].poison = 3;
            p1[0].stunned = true;
          });
        },
      }),
      item({
        id: 'shinobu-butterfly-guard',
        name: 'Butterfly Poise Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Delicate Insect Breathing figure-eight aura orbited by flapping morpho butterflies.',
        expectedRecipes: ['butterflyGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'shinobu-butterfly-step',
        name: char.names?.[1] ?? 'Butterfly Step',
        category: 'evasion',
        source: 'custom',
        supportsLayers: true,
        desc: 'Glides through a shimmering violet-mint figure-eight swarm to halve damage from larger foes.',
        expectedRecipes: ['butterflyStep'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { maxHp: 120 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 8);
          });
        },
      }),
    );
  }

  if (id === 'rudo') {
    list.push(
      item({
        id: 'rudo-jinki-strike',
        name: `${char.names?.[0] ?? '3R: Trash Weapon'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Watchman emblem flares, whipping scrap chains into a 3R Jinki explosion with 8 splash damage onto nearby foes.',
        expectedRecipes: ['jinkiStrike'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 15));
            p1[1].hp = Math.max(1, p1[1].hp - 8);
          });
        },
      }),
      item({
        id: 'rudo-gloves-guard',
        name: 'Watchman Gloves Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Stitched Watchman glyph and whirling chains orbit floating shrapnel around Rudo.',
        expectedRecipes: ['glovesGuardStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'rudo-gloves-reflect',
        name: `${char.names?.[1] ?? 'Watchman Gloves'} (Guard Counter)`,
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'Absorbs the incoming strike on spinning Watchman scrap and hurls 12 shrapnel damage back at the attacker.',
        expectedRecipes: ['glovesDeflect'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 12);
          });
        },
      }),
      item({
        id: 'rudo-givers-touch',
        name: char.names?.[2] ?? 'Giver’s Touch',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'On play, channels 3R life energy to assemble a fallen card from Discard into a living Jinki Construct (30 HP / 20 ATK).',
        expectedRecipes: ['giversTouch'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-rudo', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p0.push({ id: 'jinki.construct', characterId: 'jinki', name: 'Jinki Construct', anime: 'gachiakuta', element: 'Terra', rarity: 'R', hp: 30, maxHp: 30, atk: 20, uid: 109, arena: 0, used: true, defending: false, token: true });
          });
        },
      }),
    );
  }

  if (id === 'yoo') {
    list.push(
      item({
        id: 'yoo-guild-slash',
        name: `${char.names?.[0] ?? 'Vice Guildmaster Shield'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Tactical sword slash & shield bash that automatically raises Yoo’s heater shield beside an ally (Guard!).',
        expectedRecipes: ['guildSlash'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - char.atk);
            p0[0].defending = true;
          });
        },
      }),
      item({
        id: 'yoo-heavy-plate-stance',
        name: 'Heavy Plate Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Braces ornate steel-and-gold heavy knight’s plate and heater shield ahead of his lane.',
        expectedRecipes: ['heavyPlateStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'yoo-heavy-plate-block',
        name: `${char.names?.[1] ?? 'Heavy Plate'} (Guard & Ally Potion)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Absorbs 10 damage on heavy plate and mends himself and his weakest ally beside him (+8 HP).',
        expectedRecipes: ['heavyPlateBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, hp: 105 }, allyOver: { hp: 70, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = 92;
            p0[1].hp = 78;
          });
        },
      }),
      item({
        id: 'yoo-loyal-shield',
        name: char.names?.[2] ?? 'Loyal Shield (Fatal Ally Save)',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Once per match, steps in front of a fatal hit targeting an ally, surviving the ally at 20 HP.',
        expectedRecipes: ['loyalShield'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 90, savedAlly: false }, allyOver: { hp: 18, maxHp: 90 } });
          return runStep(b, { type: 'attack', uid: 201, target: 102 }, (_a, p0) => {
            p0[0].hp = 78;
            p0[0].savedAlly = true;
            p0[1].hp = 20;
          });
        },
      }),
    );
  }

  if (id === 'igris') {
    list.push(
      item({
        id: 'igris-blade-duel',
        name: `${char.names?.[0] ?? 'Blood-Red Blade'} (1v1 Duel)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Lone duel: the world dims, a blade-pointed ring closes around both fighters, one heavy cleave lands, and the cut opens on the target a beat later (+12).',
        expectedRecipes: ['crimsonBlade'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 38); });
        },
      }),
      item({
        id: 'igris-blade-sweep',
        name: `${char.names?.[0] ?? 'Blood-Red Blade'} (Crowd Sweep)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Against a crowd the cleave carries on: a crimson thread links the target to every other enemy here, each opened by a late cut (7 each).',
        expectedRecipes: ['crimsonBlade'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 30);
            p1[1].hp = Math.max(1, p1[1].hp - 7);
          });
        },
      }),
      item({
        id: 'igris-blade-execution',
        name: `${char.names?.[0] ?? 'Blood-Red Blade'} (Execution)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'A killing blow adds a second, crossing cut and a heavier ember burst.',
        expectedRecipes: ['crimsonBlade'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); });
        },
      }),
      item({
        id: 'igris-knight-guard',
        name: `${char.names?.[1] ?? 'Knight’s Honor'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'The greatsword is driven into the floor, armour plates seat themselves and a heraldic shield rises with a heartbeat rim. Holding a gate alone widens the seal.',
        expectedRecipes: ['knightGuard'],
        buildSequence: () => {
          const b = buildState(char, { includeAlly: false });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'igris-honor-parry',
        name: 'Knight’s Honor (Iron Clash, Bind & Reflect)',
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'A stronger attacker meets the raised blade: bone-white X clash, black iron chains bind the challenger and a crimson cut is reflected back (10).',
        expectedRecipes: ['honorParry'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { atk: 24 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 9);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
            p1[0].rooted = 1;
          });
        },
      }),
      item({
        id: 'igris-shadow-commander',
        name: char.names?.[2] ?? 'Shadow Commander',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'When an ally here wounds a survivor, a crimson order links Igris to the striker, his spectral double steps across and the blade drops vertically for 10 extra.',
        expectedRecipes: ['shadowCommand'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 102, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 24); });
        },
      }),
      item({
        id: 'igris-entrance',
        name: 'Knight’s Entrance',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'He rises into a drawing rune seal, plants his blade and his helm ignites; embers lift off the armour.',
        expectedRecipes: ['knightEntrance'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-igris', arena: 0 }, (_a, p0) => { p0.unshift(makeUnit(char, 101, { arena: 0 })); });
        },
      }),
      item({
        id: 'igris-red-challenge',
        name: char.names?.[3] ?? 'Loyalty of Red Knight (Challenge)',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home arena entry: a black iron chain hauls the strongest distant enemy into a sealed duel ring beside him.',
        expectedRecipes: ['knightEntrance'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-igris', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[2].arena = 0;
          });
        },
      }),
    );
  }


  if (id === 'cha') {
    list.push(
      item({
        id: 'cha-quake-of-light',
        name: `${char.names?.[0] ?? 'Quake of Light'} (Guard Break)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Predicted lines and a lock-on, a blink in afterimages, six cuts landing 34ms apart that resolve into one lattice, then a thrust straight through; the guard shatters into glass hexagons and light refracts into the next enemy (8).',
        expectedRecipes: ['quakeOfLight'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 30);
            p1[0].defending = false; p1[0].noDefend = true;
            p1[1].hp = Math.max(1, p1[1].hp - 8);
          });
        },
      }),
      item({
        id: 'cha-quake-execution',
        name: `${char.names?.[0] ?? 'Quake of Light'} (Execution)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'The same flurry against a lone enemy; the killing thrust ends in a scatter of needle-light.',
        expectedRecipes: ['quakeOfLight'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); });
        },
      }),
      item({
        id: 'cha-sword-dancer-stance',
        name: `${char.names?.[1] ?? 'Sword Dancer'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Three blades orbit her on a floor ellipse and settle into a fan while perception rings and a radar hairline read the field.',
        expectedRecipes: ['swordDancer'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'cha-sword-dancer-parry',
        name: `${char.names?.[1] ?? 'Sword Dancer'} (Foresee, Sidestep, Deflect)`,
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'The incoming blow is drawn as a predicted line before it lands, she steps aside, the blade bends it away (10 less) and the attacker staggers off balance.',
        expectedRecipes: ['chaParry'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].noDefend = true;
          });
        },
      }),
      item({
        id: 'cha-mana-sensitivity-play',
        name: `${char.names?.[2] ?? 'Mana Sensitivity'} (On Play)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'A radar bloom sweeps the arena, brackets snap onto every enemy and three pins fix the strongest in place.',
        expectedRecipes: ['manaSense'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-cha', arena: 0 }, (_a, p0) => { p0.unshift(makeUnit(char, 101, { arena: 0 })); });
        },
      }),
      item({
        id: 'cha-mana-sensitivity-move',
        name: `${char.names?.[2] ?? 'Mana Sensitivity'} (On Move)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Arriving in a new arena she reads it at once and exposes the strongest enemy there.',
        expectedRecipes: ['manaSense'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 }, foeAwayOver: { arena: 0 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0) => { p0[0].arena = 0; });
        },
      }),
      item({
        id: 'cha-quicksilver-step',
        name: char.names?.[3] ?? 'Quicksilver Step',
        category: 'evasion',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home arena: after the strike she is already gone, leaving a silver needle line and a trail of afterimages to the next lane.',
        expectedRecipes: ['quakeOfLight', 'quicksilver'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 30);
            p0[0].arena = 1;
          });
        },
      }),
    );
  }


  if (id === 'enjin') {
    list.push(
      item({
        id: 'enjin-umbreaker-smash',
        name: `${char.names?.[0] ?? 'Umbreaker Smash'} (Guard Breaker)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Furled umbrella arcs in from above, flick-opens into a spinning breaker disc, shatters the guard, and the gust slices a second enemy while a wind wash clears an ally.',
        expectedRecipes: ['umbreakerSmash'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { burn: 2 }, foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 24); p1[0].defending = false;
            p1[1].hp = Math.max(1, p1[1].hp - 6);
            p0[1].burn = 0;
          });
        },
      }),
      item({
        id: 'enjin-umbreaker-core',
        name: 'Umbreaker Smash (Core Strike)',
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'The same twirl and arcing umbrella throw, landing on the enemy Core bar.',
        expectedRecipes: ['umbreakerSmash'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false, foeMainOver: { arena: 1 } });
          return runStep(b, { type: 'core', uid: 101 }, a => { a.players[1].core = Math.max(0, a.players[1].core - char.atk); });
        },
      }),
      item({
        id: 'enjin-canopy-guard',
        name: `${char.names?.[1] ?? 'Cleaner\u2019s Canopy'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'The umbrella flicks open overhead; rain beads on the canopy and sheds off the hem inside a wind halo.',
        expectedRecipes: ['canopyGuard'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { arena: 1 } });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'enjin-umbrella-block',
        name: 'Umbrella Block (Guard Hit)',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'The canopy snaps up to meet the blow: halves damage, ripples through the fabric, heals 6, shoves the attacker back and washes an ally clean.',
        expectedRecipes: ['canopyBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, allyOver: { burn: 2 }, foeMainOver: { atkStyle: 'none', perk: 'none' } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 9);
            p0[1].burn = 0;
          });
        },
      }),
      item({
        id: 'enjin-cleaner-leader',
        name: `${char.names?.[2] ?? 'Cleaner Leader'} (On Play)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Drops in with the umbrella raised; one great canopy shelters the whole lane while rain rinses debuffs away.',
        expectedRecipes: ['cleanerLeader'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-enjin', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p0[1].sandUp = true;
          });
        },
      }),
      item({
        id: 'enjin-umbreaker-shelter',
        name: `${char.names?.[3] ?? 'Umbreaker Shelter'} (Home Rescue)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'In The Pit, defending opens the canopy and the brass crook hooks the most wounded ally across the board and reels them in to heal.',
        expectedRecipes: ['umbreakerShelter'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { arena: 1, hp: 34 } });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => {
            p0[0].defending = true;
            p0[1].arena = 0;
            p0[1].hp = Math.min(p0[1].maxHp, p0[1].hp + 12);
          });
        },
      }),
    );
  }
  if (id === 'riyo') {
    list.push(
      item({
        id: 'riyo-ripper-snip',
        name: `${char.names?.[0] ?? 'The Ripper'} (Wounded Target)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Backflip into a shears pinwheel, a dash that jinks mid-air, then a snap-shut snip that opens a rift; a weakened target is cut again in an X and the guard is sliced clean through.',
        expectedRecipes: ['ripperSnip'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true, hp: 50 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 40); p1[0].defending = false; });
        },
      }),
      item({
        id: 'riyo-ripper-core',
        name: 'The Ripper (Core Strike)',
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'The same pinwheel, jinking dash and snap-shut snip, cutting across the enemy Core bar.',
        expectedRecipes: ['ripperSnip'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false, foeMainOver: { arena: 1 } });
          return runStep(b, { type: 'core', uid: 101 }, a => { a.players[1].core = Math.max(0, a.players[1].core - char.atk); });
        },
      }),
      item({
        id: 'riyo-scissor-guard',
        name: `${char.names?.[1] ?? 'Cleaner Acrobatics'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'A hop-flip while the shears whirl in and lock into a crossed-blade X guard.',
        expectedRecipes: ['scissorGuard'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { arena: 1 } });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'riyo-shear-block',
        name: 'Shear Block (Guard Hit)',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'The blades cross into an X and catch the blow with a clang of sparks, strip the attacker\u2019s guard, and snip back at a wounded attacker.',
        expectedRecipes: ['shearBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { hp: 40, atkStyle: 'none', perk: 'none' } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 8);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
            p1[0].noDefend = 1;
          });
        },
      }),
      item({
        id: 'riyo-hitman-ambush',
        name: `${char.names?.[2] ?? 'Former Hitman Ambush'} (On Play)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'A shadow streaks across the board; the weakest enemy is cut from behind in a crossed double rift and loses its guard.',
        expectedRecipes: ['hitmanAmbush'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false, foeMainOver: { hp: 40 } });
          return runStep(b, { type: 'play', cardId: 'studio-riyo', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].hp = Math.max(1, p1[0].hp - 12);
            p1[0].noDefend = 1;
          });
        },
      }),
      item({
        id: 'riyo-sharp-cut',
        name: `${char.names?.[3] ?? 'Sharp Cut'} (Home Snipe)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Moving into The Pit unzips a rift across the whole board and giant shears snap shut on the weakest enemy.',
        expectedRecipes: ['sharpCut'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 }, foeMainOver: { arena: 1, hp: 40 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0, p1) => { p0[0].arena = 0; p1[0].hp = Math.max(1, p1[0].hp - 12); });
        },
      }),
    );
  }
  if (id === 'mina') {
    list.push(
      item({
        id: 'mina-snipe',
        name: `${char.names?.[0] ?? 'Third Division Cannon'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Rangefinder lock, brake-port muzzle blast and recoil, hypervelocity tracer, shell impact; a kill punches 12 through into the Core.',
        expectedRecipes: ['minaSnipe'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 10));
            p1[1].hp = Math.max(1, p1[1].hp - 8);
          });
        },
      }),
      item({
        id: 'mina-snipe-cross',
        name: `${char.names?.[2] ?? 'Zero-Deviation Barrage'} (Cross-Arena Lob)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Fires across arenas: ballistic lob with descent marker, then a lethal hit carries through into the enemy Core.',
        expectedRecipes: ['minaSnipe'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 203 }, (a, _p0, p1) => {
            p1.splice(2, 1);
            a.players[1].core = Math.max(0, a.players[1].core - 12);
          });
        },
      }),
      item({
        id: 'mina-core-barrage',
        name: `${char.names?.[3] ?? 'Tachikawa Overwatch'} (Core Barrage)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Three-round lob onto the Core; at Tachikawa Base the overwatch salvo plunges onto the weakest foe of every arena.',
        expectedRecipes: ['minaBarrage'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { home: ['core', 'salvo', 8] } });
          b.arenas[0] = { ...b.arenas[0], anime: char.anime };
          return runStep(b, { type: 'core', uid: 101 }, (a, _p0, p1) => {
            a.players[1].core = Math.max(0, a.players[1].core - char.atk);
            p1[0].hp = Math.max(1, p1[0].hp - 8);
            p1[2].hp = Math.max(1, p1[2].hp - 8);
          });
        },
      }),
      item({
        id: 'mina-overwatch',
        name: 'Overwatch Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Anchors stakes into the ground, sweeps a radar wedge across the lane and locks corner brackets on her position.',
        expectedRecipes: ['minaOverwatch'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'mina-counterfire',
        name: `${char.names?.[1] ?? 'Bakko Cover'} (Counterfire)`,
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'Ward flares on the blow, Mina sidesteps and returns one decisive round at the attacker.',
        expectedRecipes: ['minaCounterfire'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 8);
          });
        },
      }),
    );
  }
  if (id === 'kikoru') {
    list.push(
      item({
        id: 'kikoru-axe-strike',
        name: `${char.names?.[0] ?? 'Numbers Weapon 4'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Suit filaments flare, an accelerating dash leaves afterimages, an overhead axe drops and cleaves a second foe with the released suit energy.',
        expectedRecipes: ['kikoruAxeStrike'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { stored: 16 }, foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p0[0].stored = 0;
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 16));
            p1[0].defending = false;
            p1[1].hp = Math.max(1, p1[1].hp - 16);
          });
        },
      }),
      item({
        id: 'kikoru-axe-shockwave',
        name: `${char.names?.[3] ?? 'Tachikawa Axe Shockwave'} (Kill Wave)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'At Tachikawa Base a kill sends the axe’s pressure front across the whole arena.',
        expectedRecipes: ['kikoruAxeStrike'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { home: ['kill', 'airstrike', 10] } });
          b.arenas[0] = { ...b.arenas[0], anime: char.anime };
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[1].hp = Math.max(1, p1[1].hp - 10);
            p1.splice(0, 1);
          });
        },
      }),
      item({
        id: 'kikoru-dive',
        name: `${char.names?.[2] ?? 'Defense Force Prodigy'} (Flight Dive)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'On every move her flight suit charges (+8) and she rockets up, then dives onto the strongest foe for 10.',
        expectedRecipes: ['kikoruDive'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'move', uid: 101, arena: 1 }, (_a, p0, p1) => {
            p0[0].arena = 1;
            p0[0].stored = 8;
            p1[2].hp = Math.max(1, p1[2].hp - 10);
          });
        },
      }),
      item({
        id: 'kikoru-capacitor',
        name: `${char.names?.[1] ?? '94% Combat Suit'} (Capacitor Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Coils down while suit filaments converge on her chest and the energy gauge cells light.',
        expectedRecipes: ['kikoruCapacitor'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; p0[0].stored = 12; });
        },
      }),
      item({
        id: 'kikoru-slip-reverse',
        name: `${char.names?.[1] ?? '94% Combat Suit'} (Slip & Reverse)`,
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'A decoy afterimage takes the blow while the suit absorbs it; she reappears on the flank and cuts back across the attacker.',
        expectedRecipes: ['kikoruCounter'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 6);
            p0[0].stored = 12;
          });
        },
      }),
    );
  }

  if (id === 'zanka') {
    list.push(
      item({
        id: 'zanka-assistaff-bind',
        name: char.names?.[0] ?? 'Assistaff Strike',
        category: 'attack',
        source: 'custom',
        desc: 'Staff pinwheel, feint arc and low sweep; the forked head pins and binds a stronger target.',
        expectedRecipes: ['assistaff'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { burn: 2 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 30); p1[0].rooted = 1; });
        },
      }),
      item({
        id: 'zanka-staff-stance',
        name: `${char.names?.[1] ?? 'Staff Parry'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        desc: 'The staff becomes a spinning disc around the card.',
        expectedRecipes: ['staffStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'zanka-staff-parry',
        name: char.names?.[1] ?? 'Staff Parry',
        category: 'counter',
        source: 'custom',
        desc: 'The disc bends the blow aside, then a forked counter-thrust strips the attacker\'s guard.',
        expectedRecipes: ['staffParry'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => { p0[0].hp = Math.max(1, p0[0].hp - 10); p1[0].hp = Math.max(1, p1[0].hp - 6); p1[0].noDefend = true; });
        },
      }),
    );
  }
  if (id === 'kafka') {
    list.push(
      item({
        id: 'kafka-fortitude-punch',
        name: char.names?.[0] ?? 'Fortitude 9.8 Blow',
        category: 'attack',
        source: 'custom',
        desc: 'Pressure gauge fills, an armoured fist crosses in three frames, the ground cracks, and the shock runs on into the Core.',
        expectedRecipes: ['kaijuPunch'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (after, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 40); p1[0].defending = false; after.players[1].core -= 8; });
        },
      }),
      item({
        id: 'kafka-carapace-stance',
        name: `${char.names?.[1] ?? 'Kaiju Carapace'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        desc: 'Black hex plate sweeps over the card with ember seams.',
        expectedRecipes: ['carapaceStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'kafka-carapace',
        name: char.names?.[1] ?? 'Kaiju Carapace',
        category: 'counter',
        source: 'custom',
        desc: 'Plates slam on, crack under the blow, knit shut with ember sinew, and a pressure wave throws the attacker back.',
        expectedRecipes: ['carapace'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => { p0[0].hp = Math.max(1, p0[0].hp - 6); p0[0].hp = Math.min(p0[0].maxHp, p0[0].hp + 8); p1[0].hp = Math.max(1, p1[0].hp - 6); });
        },
      }),
      item({
        id: 'kafka-full-release',
        name: char.names?.[2] ?? 'Kaiju No. 8 Full Release',
        category: 'transform',
        source: 'custom',
        desc: 'Human heartbeat, black veins crawl across the card, then the release bursts.',
        expectedRecipes: ['kaijuRelease'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 60 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].released = true; p0[0].atk += 15; p0[0].hp = 70; });
        },
      }),
    );
  }

  if (id === 'rukia') {
    const foeHit = hero => (hero ? buildState(char, { turn: 1, heroOver: hero }) : buildState(char, { foeMainOver: { defending: false } }));
    list.push(
      item({
        id: 'rukia-hakuren',
        name: char.names?.[0] ?? 'Tsugi no Mai: Hakuren',
        category: 'attack',
        source: 'custom',
        desc: 'Sword-draw, ice-ribbon dash, crossing slash, freezing burst. Chill drains ATK (frost lotus); No Guard! shells the target in ice.',
        expectedRecipes: ['hakuren'],
        buildSequence: () => runStep(foeHit(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 14); p1[0].atk = Math.max(5, p1[0].atk - 10); p1[0].noDefend = true; }),
      }),
      item({
        id: 'rukia-shirayuki-finale',
        name: char.names?.[2] ?? 'Sode no Shirayuki',
        category: 'attack',
        source: 'custom',
        desc: 'Heavy blow: three slashes, frost column, temperature drop and a spreading white ring.',
        expectedRecipes: ['hakuren'],
        buildSequence: () => runStep(foeHit(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 40); p1[0].atk = Math.max(5, p1[0].atk - 10); }),
      }),
      item({
        id: 'rukia-stance',
        name: `${char.names?.[2] ?? 'Sode no Shirayuki'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        desc: 'Controlled blade stance while frost gathers inward and spreads over the ground.',
        expectedRecipes: ['shirayukiStance'],
        buildSequence: () => runStep(buildState(char), { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; }),
      }),
      item({
        id: 'rukia-frost-wall',
        name: char.names?.[3] ?? 'Ice Wall',
        category: 'counter',
        source: 'custom',
        desc: 'Crystal wall erupts between the fighters; the attacker is frozen in place (Stunned).',
        expectedRecipes: ['frostWall'],
        buildSequence: () => runStep(foeHit({ defending: true }), { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => { p0[0].hp = Math.max(1, p0[0].hp - 6); p1[0].stunned = true; }),
      }),
      item({
        id: 'rukia-hit',
        name: 'Rukia Hit Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Sharp recoil with frost particles and a frost patch where the blow landed.',
        expectedRecipes: ['rukiaHit'],
        buildSequence: () => runStep(foeHit({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 18); }),
      }),
      item({
        id: 'rukia-ko',
        name: 'Rukia KO (Frozen)',
        category: 'hit',
        source: 'custom',
        desc: 'The card freezes solid, cracks, and shatters into ice with drifting snowflakes.',
        expectedRecipes: ['rukiaHit'],
        buildSequence: () => runStep(foeHit({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0.splice(0, 1); }),
      }),
    );
  }

  if (id === 'renji') {
    const setup = hero => (hero ? buildState(char, { turn: 1, heroOver: hero }) : buildState(char, { foeMainOver: { defending: false } }));
    list.push(
      item({
        id: 'renji-zabimaru-lash',
        name: char.names?.[0] ?? 'Zabimaru Whip',
        category: 'attack',
        source: 'custom',
        desc: 'Power prep, red-afterimage lunge, jointed blade whips out in a serpentine curve, wide sweep and an overhead finisher.',
        expectedRecipes: ['zabimaruLash'],
        buildSequence: () => runStep(setup(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 18); }),
      }),
      item({
        id: 'renji-extending-blade',
        name: char.names?.[2] ?? 'Extending Blade',
        category: 'attack',
        source: 'custom',
        desc: 'The blade fully extended across arenas, many segments, wider serpentine.',
        expectedRecipes: ['zabimaruLash'],
        buildSequence: () => runStep(buildState(char, { foeMainOver: { defending: false, arena: 1 } }), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 20); }),
      }),
      item({
        id: 'renji-soo-finale',
        name: char.names?.[3] ?? 'Snake Fang',
        category: 'attack',
        source: 'custom',
        desc: 'Heavy/KO blow: second blade crosses, red shockwaves and ground cracks.',
        expectedRecipes: ['zabimaruLash'],
        buildSequence: () => runStep(setup(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); }),
      }),
      item({
        id: 'renji-stance',
        name: `${char.names?.[1] ?? 'Baboon Endurance'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        desc: 'Heavy blade planted across the body, segments coiled around the card, counter-ready pulse.',
        expectedRecipes: ['zabimaruStance'],
        buildSequence: () => runStep(buildState(char), { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; }),
      }),
      item({
        id: 'renji-parry',
        name: char.names?.[1] ?? 'Baboon Endurance',
        category: 'counter',
        source: 'custom',
        desc: 'Heavy block flash, redirected blow, short counter-lash at the attacker.',
        expectedRecipes: ['zabimaruParry'],
        buildSequence: () => runStep(setup({ defending: true }), { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => { p0[0].hp = Math.max(1, p0[0].hp - 6); p1[0].hp = Math.max(1, p1[0].hp - 6); }),
      }),
      item({
        id: 'renji-hit',
        name: 'Renji Hit Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Heavy recoil, shove dust and red sparks.',
        expectedRecipes: ['renjiHit'],
        buildSequence: () => runStep(setup({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 18); }),
      }),
      item({
        id: 'renji-ko',
        name: 'Renji KO (Broken Blade)',
        category: 'hit',
        source: 'custom',
        desc: 'The blade breaks and its segments tumble; the card slumps.',
        expectedRecipes: ['renjiHit'],
        buildSequence: () => runStep(setup({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0.splice(0, 1); }),
      }),
    );
  }

  if (id === 'aizen') {
    const foeUp = hero => (hero ? buildState(char, { turn: 1, heroOver: hero }) : buildState(char, { foeMainOver: { defending: false } }));
    list.push(
      item({
        id: 'aizen-strike',
        name: char.names?.[1] ?? 'Kyoka Suigetsu',
        category: 'attack',
        source: 'custom',
        desc: 'Calm draw, a ghost feint dissolving like glass, a blink with afterimages, precise horizontal / vertical / diagonal cuts and a pressure burst.',
        expectedRecipes: ['aizenStrike'],
        buildSequence: () => runStep(foeUp(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 16); }),
      }),
      item({
        id: 'aizen-kurohitsugi',
        name: char.names?.[0] ?? 'Hado #90: Kurohitsugi',
        category: 'attack',
        source: 'custom',
        desc: 'Bound target: four black slabs close in, hold with violet runes, then crush.',
        expectedRecipes: ['aizenStrike'],
        buildSequence: () => runStep(foeUp(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 22); p1[0].rooted = 1; }),
      }),
      item({
        id: 'aizen-shatter-finale',
        name: char.names?.[3] ?? 'Shatter, Kyoka Suigetsu',
        category: 'attack',
        source: 'custom',
        desc: 'Heavy / KO blow: five cuts, a spiritual-pressure release with a violet column, glass shards.',
        expectedRecipes: ['aizenStrike'],
        buildSequence: () => runStep(foeUp(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); }),
      }),
      item({
        id: 'aizen-stance',
        name: `${char.names?.[1] ?? 'Kyoka Suigetsu'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        desc: 'Thin blade held low, pressure rings, a swaying afterimage.',
        expectedRecipes: ['aizenStance'],
        buildSequence: () => runStep(buildState(char), { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; }),
      }),
      item({
        id: 'aizen-illusion-swap',
        name: char.names?.[1] ?? 'Kyoka Suigetsu',
        category: 'counter',
        source: 'custom',
        desc: 'The blow lands on a glass ghost; the damage is thrown onto another enemy of the attacker.',
        expectedRecipes: ['kyokaSwap'],
        buildSequence: () => runStep(foeUp({ defending: true }), { type: 'attack', uid: 201, target: 101 }, (_a, _p0, p1) => { p1[1].hp = Math.max(1, p1[1].hp - 14); }),
      }),
      item({
        id: 'aizen-hit',
        name: 'Aizen Hit Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Sword-cut recoil and a broken spiritual-pressure ring.',
        expectedRecipes: ['aizenHit'],
        buildSequence: () => runStep(foeUp({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 18); }),
      }),
      item({
        id: 'aizen-ko',
        name: 'Aizen KO (Glass Image)',
        category: 'hit',
        source: 'custom',
        desc: 'The image cracks like glass and falls away in slow shards.',
        expectedRecipes: ['aizenHit'],
        buildSequence: () => runStep(foeUp({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0.splice(0, 1); }),
      }),
    );
  }

  if (id === 'inosuke') {
    const foeUp = hero => (hero ? buildState(char, { turn: 1, heroOver: hero }) : buildState(char, { foeMainOver: { defending: false } }));
    list.push(
      item({
        id: 'inosuke-crazy-cutting',
        name: char.names?.[0] ?? 'Beast Breathing: Crazy Cutting',
        category: 'attack',
        source: 'custom',
        desc: 'Crouch, zig-zag flip lunge, alternating teal / amber serrated arcs, crossed double-blade finisher.',
        expectedRecipes: ['inosukeStrike'],
        buildSequence: () => runStep(foeUp(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 16); }),
      }),
      item({
        id: 'inosuke-second-slash',
        name: `${char.names?.[0] ?? 'Crazy Cutting'} (Second Slash)`,
        category: 'attack',
        source: 'custom',
        desc: 'The amber blade diverts onto another enemy in the arena while the teal blade works the target.',
        expectedRecipes: ['inosukeStrike'],
        buildSequence: () => runStep(foeUp(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 22); p1[1].hp = Math.max(1, p1[1].hp - 6); }),
      }),
      item({
        id: 'inosuke-finale',
        name: char.names?.[3] ?? 'Mountain King\u2019s Charge',
        category: 'attack',
        source: 'custom',
        desc: 'Heavy / KO blow: extra arcs, crossed double strike, ground cracks and a dust shockwave.',
        expectedRecipes: ['inosukeStrike'],
        buildSequence: () => runStep(foeUp(), { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); }),
      }),
      item({
        id: 'inosuke-charge',
        name: `${char.names?.[3] ?? 'Mountain King\u2019s Charge'} (Entry Rush)`,
        category: 'transform',
        source: 'custom',
        desc: 'On entering play: a speed-line rush through the arena with a double slash on each foe there.',
        expectedRecipes: ['inosukeCharge'],
        buildSequence: () => runStep(buildState(char, { includeHero: false }), { type: 'play', cardId: 'studio-inosuke', arena: 0 }, (_a, p0, p1) => { p0.unshift(makeUnit(char, 101, { arena: 0 })); p1[0].noDefend = true; p1[1].noDefend = true; }),
      }),
      item({
        id: 'inosuke-stance',
        name: `${char.names?.[1] ?? 'Flexible Joints'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        desc: 'Low crouch, blades crossed in front, restless bobbing.',
        expectedRecipes: ['inosukeStance'],
        buildSequence: () => runStep(buildState(char), { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; }),
      }),
      item({
        id: 'inosuke-parry',
        name: char.names?.[1] ?? 'Flexible Joints',
        category: 'counter',
        source: 'custom',
        desc: 'Crossed-blade block with sparks, a quick counter slash back at the attacker.',
        expectedRecipes: ['inosukeParry'],
        buildSequence: () => runStep(foeUp({ defending: true }), { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => { p0[0].hp = Math.max(1, p0[0].hp - 6); p1[0].hp = Math.max(1, p1[0].hp - 6); }),
      }),
      item({
        id: 'inosuke-leap',
        name: `${char.names?.[1] ?? 'Flexible Joints'} (Backflip)`,
        category: 'counter',
        source: 'custom',
        desc: 'Left below half HP, he flips away with afterimages and lands in a fighting crouch.',
        expectedRecipes: ['inosukeParry'],
        buildSequence: () => runStep(foeUp({ defending: true }), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, Math.floor(p0[0].maxHp * 0.4)); p0[0].arena = 1; }),
      }),
      item({
        id: 'inosuke-hit',
        name: 'Inosuke Hit Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Tumbling recoil, crossed blade sparks, then a hop back into a crouch.',
        expectedRecipes: ['inosukeHit'],
        buildSequence: () => runStep(foeUp({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 18); }),
      }),
      item({
        id: 'inosuke-ko',
        name: 'Inosuke KO (Blades in the Dirt)',
        category: 'hit',
        source: 'custom',
        desc: 'The card flips and falls; both blades stand planted in the ground with a dust ring.',
        expectedRecipes: ['inosukeHit'],
        buildSequence: () => runStep(foeUp({}), { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0.splice(0, 1); }),
      }),
    );
  }

  if (id === 'jinwoo') {
    list.push(
      item({
        id: 'jinwoo-shadow-army',
        name: char.names?.[0] ?? 'Shadow Army Strike',
        category: 'attack',
        source: 'custom',
        desc: 'Floor shadows crawl from Jinwoo and allies and snap up as flame-edged spikes.',
        expectedRecipes: ['shadowArmy'],
        buildSequence: () => {
          const igris = characters.find(x => x.characterId === 'igris') ?? char;
          const b = buildState(char, { extraP0: [makeUnit(igris, 103, { arena: 0 })] });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 42); });
        },
      }),
      item({
        id: 'jinwoo-shadow-exchange',
        name: char.names?.[1] ?? 'Shadow Exchange',
        category: 'evasion',
        source: 'custom',
        desc: 'Both cards liquefy into floor shadows and race across arenas to swap places.',
        expectedRecipes: ['exchange'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, allyOver: { arena: 1 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].arena = 1;
            p0[1].arena = 0;
          });
        },
      }),
      item({
        id: 'jinwoo-arise',
        name: char.names?.[2] ?? 'Shadow Monarch: Arise',
        category: 'special',
        source: 'custom',
        desc: 'On KO, shadow eyes open over the fallen enemy and summon a Shadow Soldier.',
        expectedRecipes: ['arise'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = Math.min(p0[0].maxHp, p0[0].hp + 8);
            p0.push({ id: 'shadow.soldier', characterId: 'shadow', name: 'Shadow Soldier', anime: 'sl', element: 'Aqua', rarity: 'R', hp: 22, maxHp: 22, atk: 24, uid: 109, arena: 0, used: true, defending: false, token: true });
          });
        },
      }),
      item({
        id: 'jinwoo-beru',
        name: char.names?.[3] ?? 'Arise, Beru!',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO summons Shadow Ant King Beru with snapping wings, mandibles & claw rakes.',
        expectedRecipes: ['beru'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0.push({ id: 'jinwoo.beru', characterId: 'beru', name: 'Beru (Shadow)', anime: 'sl', element: 'Volt', rarity: 'SSR', hp: 40, maxHp: 40, atk: 24, uid: 110, arena: 0, used: true, defending: false, token: true });
          });
        },
      }),
      item({
        id: 'jinwoo-command',
        name: 'Shadow Commander (+Action)',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO after Beru is active: shadow eyes flare and surges forward.',
        expectedRecipes: ['command'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { beru: true }, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); });
        },
      }),
    );
  }

  if (id === 'nobara') {
    list.push(
      item({
        id: 'nobara-nail',
        name: char.names?.[0] ?? 'Straw Doll Nail',
        category: 'attack',
        source: 'custom',
        desc: 'Hammer drives a nail into her straw doll and cracks the target with a persistent nail.',
        expectedRecipes: ['nail'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 35);
            p1[0].nails = 1;
          });
        },
      }),
      item({
        id: 'nobara-resonance-hairpin',
        name: char.names?.[2] ?? 'Resonance & Hairpin',
        category: 'special',
        source: 'custom',
        desc: 'Red stitched threads echo across nailed enemies while the 3rd nail blooms into thorns.',
        expectedRecipes: ['nail', 'resonance'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { nails: 2, hp: 100, maxHp: 100 }, foeWingOver: { nails: 1 }, foeAwayOver: { nails: 1 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = 40; p1[0].nails = 0;
            p1[1].hp = Math.max(1, p1[1].hp - 5);
            p1[2].hp = Math.max(1, p1[2].hp - 5);
          });
        },
      }),
      item({
        id: 'nobara-curse',
        name: char.names?.[1] ?? 'Resonance Curse',
        category: 'counter',
        source: 'custom',
        desc: 'Stitches the attacker into her straw doll and hammers a nail back into them.',
        expectedRecipes: ['curse'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 15);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'nobara-backlash',
        name: char.names?.[3] ?? 'Hairpin Backlash',
        category: 'counter',
        source: 'custom',
        desc: 'Home Arena hurt: sews thread through every nailed attacker and blooms thorns across them.',
        expectedRecipes: ['curse', 'backlash'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { nails: 2 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 15);
            p1[0].hp = Math.max(1, p1[0].hp - 16);
          });
        },
      }),
    );
  }

  if (id === 'reze') {
    list.push(
      item({
        id: 'reze-bomb-spark',
        name: char.names?.[0] ?? 'Bomb Spark Detonation',
        category: 'attack',
        source: 'custom',
        desc: 'Pulls pin, sparks a zig-zag fuse, and detonates a jagged explosion.',
        expectedRecipes: ['bombSpark'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 37); });
        },
      }),
      item({
        id: 'reze-fuse-guard',
        name: 'Fuse Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Lit fuse races around her card while the grenade pin swings.',
        expectedRecipes: ['fuseGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'reze-hurt',
        name: 'Hurt Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Custom scorched slash & spark reaction when Reze takes damage.',
        expectedRecipes: ['rezeHurt'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 22); });
        },
      }),
      item({
        id: 'reze-blastoff',
        name: char.names?.[1] ?? 'Explosive Blastoff',
        category: 'counter',
        source: 'custom',
        desc: 'Rockets back on exhaust, blasting a cone of fire straight into the attacker.',
        expectedRecipes: ['blastoff'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 15); });
        },
      }),
      item({
        id: 'reze-chain',
        name: char.names?.[2] ?? 'Bomb Devil Hybrid Chain',
        category: 'special',
        source: 'custom',
        desc: 'Eliminating an enemy sets off a marching chain of twin blasts across the lane.',
        expectedRecipes: ['bombSpark', 'chain'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1.splice(0, 1);
            p1[0].hp = Math.max(1, p1[0].hp - 12);
          });
        },
      }),
      item({
        id: 'reze-barrage',
        name: char.names?.[3] ?? 'Typhoon & Bomb Barrage',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena Core strike rains finned bombs onto every enemy in her arena.',
        expectedRecipes: ['bombSpark', 'barrage'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'core', uid: 101 }, (a) => { a.players[1].core = Math.max(0, a.players[1].core - 40); });
        },
      }),
    );
  }

  if (id === 'todoroki') {
    list.push(
      item({
        id: 'todo-thermal',
        name: char.names?.[0] ?? 'Flashfreeze Heatwave',
        category: 'attack',
        source: 'custom',
        desc: 'Stepped ice crystals march across the field followed by licking flames & thermal shock.',
        expectedRecipes: ['thermal'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { burn: 1 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 27);
            p1[0].noDefend = true;
          });
        },
      }),
      item({
        id: 'todo-ice-guard',
        name: 'Half-Cold Half-Hot Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Ice crystals form on his right flank while low flames rise on his left.',
        expectedRecipes: ['iceGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'todo-hurt',
        name: 'Hurt Reaction',
        category: 'hit',
        source: 'custom',
        desc: 'Ice shards chip away while flame flares on his left side.',
        expectedRecipes: ['todoHurt'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 22); });
        },
      }),
      item({
        id: 'todo-ice-barrier',
        name: char.names?.[1] ?? 'Heaven-Piercing Ice Wall',
        category: 'counter',
        source: 'custom',
        desc: 'Ice wall blocks the strike and frost shoots back to seal the attacker in a prism.',
        expectedRecipes: ['iceBarrier'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { element: 'Inferno' } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, _p0, p1) => { p1[0].stunned = true; });
        },
      }),
      item({
        id: 'todo-cold-turn',
        name: `${char.names?.[2] ?? 'Half-Cold Half-Hot'} (Ice Turn)`,
        category: 'special',
        source: 'custom',
        desc: 'Snow settles across his card while a seam of ice heals him.',
        expectedRecipes: ['coldTurn'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 80, fireTurn: false } });
          return runStep(b, { type: 'end' }, (a, p0) => { a.turn = 0; p0[0].fireTurn = true; p0[0].hp = 88; });
        },
      }),
      item({
        id: 'todo-hot-turn',
        name: `${char.names?.[2] ?? 'Half-Cold Half-Hot'} (Fire Turn)`,
        category: 'special',
        source: 'custom',
        desc: 'A rolling tide of flames sweeps across every enemy in his arena.',
        expectedRecipes: ['hotTurn'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { fireTurn: true } });
          return runStep(b, { type: 'end' }, (a, p0, p1) => {
            a.turn = 0; p0[0].fireTurn = false;
            p1[0].hp = Math.max(1, p1[0].hp - 4); p1[0].burn = 2;
            p1[1].hp = Math.max(1, p1[1].hp - 4);
          });
        },
      }),
      item({
        id: 'todo-glacier',
        name: char.names?.[3] ?? 'Glacier Wall',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry traps enemies inside crystal walls burning from within.',
        expectedRecipes: ['glacier'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-todo', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].burn = 2; p1[0].noDefend = true;
            p1[1].burn = 2;
          });
        },
      }),
    );
  }

  if (id === 'yuji') {
    list.push(
      item({
        id: 'yuji-divergent-fist',
        name: char.names?.[0] ?? 'Divergent Fist',
        category: 'attack',
        source: 'custom',
        desc: 'Point-blank cursed rush with twin knuckle dents (double impact).',
        expectedRecipes: ['fist'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { flow: 0 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 34); });
        },
      }),
      item({
        id: 'yuji-black-flash',
        name: char.names?.[2] ?? 'Black Flash',
        category: 'special',
        source: 'custom',
        desc: 'At 2+ Flow: impact frame flashes white and black-red lightning erupts.',
        expectedRecipes: ['blackFlash'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { flow: 2 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 68); });
        },
      }),
      item({
        id: 'yuji-echo',
        name: 'Divergent Fist (Delayed Echo)',
        category: 'special',
        source: 'custom',
        desc: 'Delayed second cursed impact detonating at the start of the target’s turn.',
        expectedRecipes: ['echo'],
        buildSequence: () => {
          const b = buildState(char, { turn: 0, foeMainOver: { delayed: 12 } });
          return runStep(b, { type: 'end' }, (a, _p0, p1) => {
            a.turn = 1;
            p1[0].hp = Math.max(1, p1[0].hp - 12);
            p1[0].delayed = 0;
          });
        },
      }),
      item({
        id: 'yuji-flow-chain',
        name: char.names?.[3] ?? 'Shibuya Black Flash Chain',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO channels crimson lightning back into Yuji.',
        expectedRecipes: ['fist', 'flowChain'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => { p1.splice(0, 1); p0[0].flow = 2; });
        },
      }),
      item({
        id: 'yuji-guard',
        name: 'Cursed Aura Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Jagged cyan & black cursed energy rising from the base of the card.',
        expectedRecipes: ['yujiGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'yuji-vessel',
        name: `${char.names?.[1] ?? 'Vessel’s Will'} (Sukuna Save)`,
        category: 'transform',
        source: 'custom',
        desc: 'Sukuna’s markings surface and four crimson eyes open to keep Yuji at 20 HP.',
        expectedRecipes: ['vessel'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, hp: 25 }, foeMainOver: { atk: 42 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = 20; });
        },
      }),
    );
  }

  if (id === 'megumi') {
    list.push(
      item({
        id: 'megumi-divine-dogs',
        name: char.names?.[0] ?? 'Divine Dogs',
        category: 'attack',
        source: 'custom',
        desc: 'White and black shadow hounds leap from ripples and snap jaws together.',
        expectedRecipes: ['dogs'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 29); });
        },
      }),
      item({
        id: 'megumi-nue-guard',
        name: 'Nue Wing Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Nue folds dark lightning wings across Megumi.',
        expectedRecipes: ['nueGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'megumi-shadow-sink',
        name: char.names?.[1] ?? 'Shadow Sink',
        category: 'evasion',
        source: 'custom',
        desc: 'Drops into floor shadow ripples while the enemy’s attack passes harmlessly overhead.',
        expectedRecipes: ['sink'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, () => {});
        },
      }),
      item({
        id: 'megumi-shadow-binding',
        name: char.names?.[2] ?? 'Shadow Binding',
        category: 'special',
        source: 'custom',
        desc: 'Great Serpent rises from shadow ripples and coils up the target to stun it.',
        expectedRecipes: ['dogs', 'bind'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 24);
            p1[0].stunned = true;
          });
        },
      }),
      item({
        id: 'megumi-garden',
        name: char.names?.[3] ?? 'Chimera Shadow Garden',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry floods the floor with shadow ripples and rising shikigami.',
        expectedRecipes: ['garden'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-megumi', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].atk = Math.max(5, p1[0].atk - 5); p1[0].noDefend = true;
            p1[1].atk = Math.max(5, p1[1].atk - 5); p1[1].noDefend = true;
          });
        },
      }),
    );
  }

  if (id === 'mikasa') {
    list.push(
      item({
        id: 'mikasa-nape-cut',
        name: char.names?.[0] ?? 'Nape Cut',
        category: 'attack',
        source: 'custom',
        desc: 'ODM grapple + gas burst into a decisive slash (crimson rage & target reticle when wounded).',
        expectedRecipes: ['odmCut'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { rage: 2 }, foeMainOver: { hp: 40, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 39); });
        },
      }),
      item({
        id: 'mikasa-wire-guard',
        name: 'Wire & Scarf Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Crossed ODM anchor wires and flowing crimson scarf.',
        expectedRecipes: ['wireGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'mikasa-odm-parry',
        name: char.names?.[1] ?? 'ODM Gas Parry',
        category: 'counter',
        source: 'custom',
        desc: 'Parries the strike with sparks, vents gas, and grapples back for a counter slash.',
        expectedRecipes: ['parry'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 15);
          });
        },
      }),
      item({
        id: 'mikasa-scarf',
        name: char.names?.[3] ?? 'Eren’s Scarf',
        category: 'buffs',
        source: 'custom',
        desc: 'Home Arena turn start: crimson scarf crosses to the most wounded ally to heal & shield.',
        expectedRecipes: ['scarf'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, allyOver: { hp: 50, maxHp: 100 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[1].hp = 60;
            p0[1].sandUp = true;
          });
        },
      }),
    );
  }

  if (id === 'reiner') {
    list.push(
      item({
        id: 'reiner-armored-charge',
        name: char.names?.[0] ?? 'Armored Charge',
        category: 'attack',
        source: 'custom',
        desc: 'Armored shoulder charge splits the ground and shatters guard on impact.',
        expectedRecipes: ['charge'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].defending = false;
            p1[0].hp = Math.max(1, p1[0].hp - 22);
          });
        },
      }),
      item({
        id: 'reiner-titan-guard',
        name: char.names?.[2] ?? 'Armored Titan Shell',
        category: 'defense',
        source: 'custom',
        desc: 'Armor plates lock onto Reiner and send a protective plate to his weakest ally.',
        expectedRecipes: ['titanGuard'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 60 } });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => {
            p0[0].defending = true;
            p0[1].sandUp = true;
          });
        },
      }),
      item({
        id: 'reiner-armored-hide',
        name: char.names?.[1] ?? 'Armored Hide',
        category: 'defense',
        source: 'custom',
        desc: 'Interlocking armor plates absorb heavy damage, capping the hit at 15.',
        expectedRecipes: ['harden'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 15); });
        },
      }),
      item({
        id: 'reiner-titan-hardening',
        name: char.names?.[3] ?? 'Armored Titan Hardening',
        category: 'hit',
        source: 'custom',
        desc: 'Home Arena hurt: Titan lightning strikes from above and forms an armored visor.',
        expectedRecipes: ['titan'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 16); });
        },
      }),
    );
  }

  if (id === 'ichigo') {
    list.push(
      item({
        id: 'ichigo-getsuga',
        name: char.names?.[0] ?? 'Getsuga Overflow',
        category: 'attack',
        source: 'custom',
        desc: 'Spiritual pressure rises and fires a black-and-crimson crescent wave through enemies.',
        expectedRecipes: ['getsuga'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { masked: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 41);
            p1[1].hp = Math.max(1, p1[1].hp - 16);
          });
        },
      }),
      item({
        id: 'ichigo-guard',
        name: char.names?.[1] ?? 'Zangetsu Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Reiatsu pillars flare behind Zangetsu in guard stance.',
        expectedRecipes: ['ichigoGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'ichigo-blade-block',
        name: 'Zangetsu Blade Block',
        category: 'defense',
        source: 'custom',
        desc: 'Cleaver drops edge-down in front of Ichigo and rings with golden sparks on impact.',
        expectedRecipes: ['bladeBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 10); });
        },
      }),
      item({
        id: 'ichigo-hollow-mask',
        name: char.names?.[3] ?? 'Hollow Mask',
        category: 'transform',
        source: 'custom',
        desc: 'Hollow Mask manifests over Ichigo with crimson reiatsu pillars.',
        expectedRecipes: ['mask'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 40, masked: false } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].masked = true;
            p0[0].atk += 15;
            p0[0].hp += 25;
          });
        },
      }),
    );
  }

  if (id === 'orihime') {
    list.push(
      item({
        id: 'orihime-rikka',
        name: char.names?.[0] ?? 'Shun Shun Rikka',
        category: 'attack',
        source: 'custom',
        desc: 'Twin fairies dart to the target in a six-petal bloom and carry healing light to an ally.',
        expectedRecipes: ['rikka'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 60, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 16);
            p0[1].hp = 68;
          });
        },
      }),
      item({
        id: 'orihime-soten-guard',
        name: char.names?.[2] ?? 'Soten Kisshun',
        category: 'defense',
        source: 'custom',
        desc: 'Triangular barrier pane with falling healing petals across allies.',
        expectedRecipes: ['mendGuard'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 70 } });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => {
            p0[0].defending = true;
            p0[1].hp = Math.min(p0[1].maxHp, p0[1].hp + 15);
          });
        },
      }),
      item({
        id: 'orihime-santen',
        name: char.names?.[1] ?? 'Santen Kesshun',
        category: 'defense',
        source: 'custom',
        desc: 'At full HP, golden triangular shield completely deflects the incoming blow.',
        expectedRecipes: ['santen'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, () => {});
        },
      }),
      item({
        id: 'orihime-sanctuary',
        name: char.names?.[3] ?? 'Healing Fairies Sanctuary',
        category: 'buffs',
        source: 'custom',
        desc: 'Home Arena turn start: blossoms open beneath Orihime and allies with drifting petals.',
        expectedRecipes: ['sanctuary'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 90 }, allyOver: { hp: 70 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].hp = 100;
            p0[1].hp = 80;
          });
        },
      }),
    );
  }

  if (id === 'maki') {
    list.push(
      item({
        id: 'maki-playful-cloud',
        name: char.names?.[0] ?? 'Playful Cloud',
        category: 'attack',
        source: 'custom',
        desc: 'Spinning three-section staff thrust (with green Heavenly sweep when awakened).',
        expectedRecipes: ['cloud'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { awakened: true }, foeMainOver: { maxHp: 130, hp: 130 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 41);
            p1[1].hp = Math.max(1, p1[1].hp - 12);
          });
        },
      }),
      item({
        id: 'maki-guard',
        name: 'Pole Spin Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Rapidly spinning staff creates a defensive fan around Maki.',
        expectedRecipes: ['makiGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'maki-heavenly-speed',
        name: char.names?.[1] ?? 'Heavenly Speed',
        category: 'evasion',
        source: 'custom',
        desc: 'Card splits into horizontal afterimage strips to evade the blow completely.',
        expectedRecipes: ['blur'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { atk: 24 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, () => {});
        },
      }),
      item({
        id: 'maki-heavenly-counter',
        name: 'Heavenly Speed (Awakened Dash)',
        category: 'counter',
        source: 'custom',
        desc: 'Awakened blur flashes emerald back into the attacker.',
        expectedRecipes: ['blur'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, awakened: true }, foeMainOver: { atk: 42 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 20); });
        },
      }),
      item({
        id: 'maki-awaken',
        name: char.names?.[2] ?? 'Heavenly Restriction',
        category: 'transform',
        source: 'custom',
        desc: 'Emerald scars streak across her card as Heavenly Restriction awakens.',
        expectedRecipes: ['awaken'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { awakened: false, hp: 50 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].awakened = true;
            p0[0].atk += 16;
            p0[0].maxHp += 10;
            p0[0].hp = 60;
          });
        },
      }),
      item({
        id: 'maki-massacre',
        name: char.names?.[3] ?? 'Zen’in Clan Massacre',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO sends crimson diagonal rakes across all remaining enemies.',
        expectedRecipes: ['cloud', 'massacre'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = Math.min(p0[0].maxHp, p0[0].hp + 8);
            p1[0].atk = Math.max(5, p1[0].atk - 3);
          });
        },
      }),
    );
  }

  if (id === 'todo') {
    list.push(
      item({
        id: 'todo-boogie-woogie',
        name: char.names?.[0] ?? 'Boogie Woogie',
        category: 'attack',
        source: 'custom',
        desc: 'Clap swaps target sideways out of the lane with bold golden impact bars.',
        expectedRecipes: ['boogie'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 22);
            p1[0].arena = 1;
          });
        },
      }),
      item({
        id: 'todo-guard',
        name: 'Mass Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Heavy shock bars project out of both flanks with a Boogie clap.',
        expectedRecipes: ['todoGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'todo-clap-move',
        name: char.names?.[2] ?? 'Clap Reposition',
        category: 'special',
        source: 'custom',
        desc: 'Claps to cut out and teleport across arenas (swapping the strongest foe in Home Arena).',
        expectedRecipes: ['clapMove'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0, p1) => {
            p0[0].arena = 0;
            p1[0].arena = 1;
          });
        },
      }),
    );
  }

  if (id === 'eren') {
    list.push(
      item({
        id: 'eren-rampage',
        name: char.names?.[0] ?? 'Attack Titan Rampage',
        category: 'attack',
        source: 'custom',
        desc: 'Three raking claw slashes, clamping Titan jaws, berserk recoil, and Titan splash.',
        expectedRecipes: ['rampage'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { titan: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 10);
            p0[0].atk += 5;
            p1[0].hp = Math.max(1, p1[0].hp - 40);
            p1[1].hp = Math.max(1, p1[1].hp - 12);
          });
        },
      }),
      item({
        id: 'eren-guard',
        name: 'Titan Fibre Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Muscle fibres pulse up the edges while Titan steam vents overhead.',
        expectedRecipes: ['erenGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'eren-fury-hit',
        name: char.names?.[1] ?? 'Rumbling Rage',
        category: 'hit',
        source: 'custom',
        desc: 'Taking a guarded blow shakes crimson muscle fibres and vents steam from his shoulders.',
        expectedRecipes: ['furyHit'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 16);
            p0[0].atk += 5;
          });
        },
      }),
      item({
        id: 'eren-surge',
        name: 'Titan Shift Surge (Home Hurt)',
        category: 'hit',
        source: 'custom',
        desc: 'Home Arena hurt triggers muscle fibre surge and steam vent.',
        expectedRecipes: ['surge'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 18);
            p0[0].atk += 5;
          });
        },
      }),
      item({
        id: 'eren-titan-form',
        name: char.names?.[2] ?? 'Attack Titan Transformation',
        category: 'transform',
        source: 'custom',
        desc: 'Golden Titan lightning bolt from the sky, massive steam blast, and Titan silhouette.',
        expectedRecipes: ['titanForm'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 50, titan: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].titan = true;
            p0[0].maxHp += 40;
            p0[0].hp += 40;
            p0[0].atk += 10;
          });
        },
      }),
      item({
        id: 'eren-steam-heal',
        name: 'Titan Steam Regeneration',
        category: 'buffs',
        source: 'custom',
        desc: 'In Titan form, regenerating steam rises at turn start (+8 HP).',
        expectedRecipes: ['steamHeal'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { titan: true, hp: 110, maxHp: 148 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].hp = 118;
          });
        },
      }),
    );
  }

  if (id === 'armin') {
    list.push(
      item({
        id: 'armin-orders',
        name: char.names?.[0] ?? 'Strategist’s Orders',
        category: 'attack',
        source: 'custom',
        desc: 'Blueprint dashed arrows route to buffed allies and cross-mark the target.',
        expectedRecipes: ['strategy'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 23);
            p0[1].atk += 3;
          });
        },
      }),
      item({
        id: 'armin-guard',
        name: 'Steam Veil Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Rising steam ribbons screen Armin beneath a tactical blueprint cross.',
        expectedRecipes: ['arminGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'armin-colossal-steam',
        name: char.names?.[1] ?? 'Colossal Steam',
        category: 'counter',
        source: 'custom',
        desc: 'Vents scalding white steam beams back into the attacker.',
        expectedRecipes: ['steamVent'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'armin-plan',
        name: char.names?.[3] ?? 'Strategist’s Foresight',
        category: 'special',
        source: 'custom',
        desc: 'On entry, traces a blueprint attack line and crosses out the strongest foe.',
        expectedRecipes: ['plan'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-armin', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[0].atk = Math.max(5, p1[0].atk - 5);
            p1[0].noDefend = true;
          });
        },
      }),
    );
  }

  if (id === 'sakura') {
    list.push(
      item({
        id: 'sakura-chakra-punch',
        name: char.names?.[0] ?? 'Chakra Punch',
        category: 'attack',
        source: 'custom',
        desc: 'Chakra lines converge on Sakura’s fist, striking with shattering tectonic cracks and cherry-blossom petals.',
        expectedRecipes: ['chakraPunch'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 20);
          });
        },
      }),
      item({
        id: 'sakura-guard',
        name: 'Chakra Guard Stance',
        category: 'defense',
        source: 'custom',
        desc: 'Byakugou diamond seal traces down her card beside twin emerald chakra guards.',
        expectedRecipes: ['sakuraGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'sakura-triage',
        name: char.names?.[1] ?? 'Medical Ninjutsu (Triage)',
        category: 'defense',
        source: 'custom',
        desc: 'When struck while defending, routes jade medical-chakra ribbons to heal wounded allies in her arena.',
        expectedRecipes: ['triage'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, allyOver: { hp: 70, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p0[1].hp = 80;
          });
        },
      }),
      item({
        id: 'sakura-byakugou-heal',
        name: char.names?.[2] ?? 'Byakugou Seal',
        category: 'buffs',
        source: 'custom',
        desc: 'Turn-start medic seal channels jade chakra to heal the most wounded ally and cleanse debuffs.',
        expectedRecipes: ['byakugouHeal'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, allyOver: { hp: 60, maxHp: 100, burn: 1 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[1].hp = 75;
            p0[1].burn = 0;
          });
        },
      }),
      item({
        id: 'sakura-hundred-healings',
        name: char.names?.[3] ?? 'Strength of a Hundred Healings',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry expands a Byakugou diamond field and heals every ally beside her (+20 HP).',
        expectedRecipes: ['hundredHealings'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false, allyOver: { hp: 60, maxHp: 100 } });
          return runStep(b, { type: 'play', cardId: 'studio-sakura', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p0[1].hp = 80;
          });
        },
      }),
    );
  }

  if (id === 'nezuko') {
    list.push(
      item({
        id: 'nezuko-exploding-blood',
        name: char.names?.[0] ?? 'Exploding Blood',
        category: 'attack',
        source: 'custom',
        desc: 'Arcing crimson blood-threads ignite into jagged rose-magenta lotus flames and twin claw slashes.',
        expectedRecipes: ['explodingBlood'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { hp: 70 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 39);
          });
        },
      }),
      item({
        id: 'nezuko-guard',
        name: 'Bamboo Box Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Timber-slatted demon box closes over Nezuko with bamboo seal and glowing magenta eyes.',
        expectedRecipes: ['nezukoGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'nezuko-slumber',
        name: char.names?.[1] ?? 'Demon Slumber',
        category: 'defense',
        source: 'custom',
        desc: 'Before impact, crimson demon veins surge and recover a third of her missing HP.',
        expectedRecipes: ['demonSlumber'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, hp: 50 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = 53;
          });
        },
      }),
      item({
        id: 'nezuko-regen',
        name: char.names?.[2] ?? 'Demon Regeneration',
        category: 'buffs',
        source: 'custom',
        desc: 'Turn-start regeneration weaves crimson veins and lotus fire (+10 HP).',
        expectedRecipes: ['demonRegen'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 70 } });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].hp = 80;
          });
        },
      }),
      item({
        id: 'nezuko-blood-demon-art',
        name: char.names?.[3] ?? 'Blood Demon Art',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena KO sprays exploding blood across the lane and erupts in magenta lotus flames.',
        expectedRecipes: ['explodingBlood', 'bloodDemonArt'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1.splice(0, 1);
            p1[0].hp = Math.max(1, p1[0].hp - 8);
          });
        },
      }),
    );
  }

  if (id === 'denji') {
    list.push(
      item({
        id: 'denji-chainsaw-slash',
        name: `${char.names?.[0] ?? 'Chainsaw Revving'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: '4-act hybrid choreography: anticipation coil, cel saw lunge, hit-stop manga impact & WebGL shockwave, and cleave follow-through.',
        expectedRecipes: ['chainsawSlash'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { cm: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 42);
            p1[1].hp = Math.max(1, p1[1].hp - 11);
          });
        },
      }),
      item({
        id: 'denji-chainsaw-arms',
        name: `${char.names?.[1] ?? 'Chainsaw Arms'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Twin mechanical saw blades slam into an X-brace with spinning teeth, exhaust smoke, and idle sparks.',
        expectedRecipes: ['chainsawArms'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'denji-saw-block',
        name: 'Chainsaw Arms Block (Guard Hit)',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Braced Chainsaw Arms intercept an incoming blow, grinding sparks and absorbing 8 damage.',
        expectedRecipes: ['sawBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, cm: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 8);
          });
        },
      }),
      item({
        id: 'denji-saw-counter',
        name: 'Chainsaw Counter (Chainsaw Man)',
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'In Chainsaw Man form, absorbs the blow on X-blades then lunges out to rip the attacker for 10 damage.',
        expectedRecipes: ['sawCounter'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, cm: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 10);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'denji-rev-up',
        name: char.names?.[3] ?? 'Chainsaw Rev-Up',
        category: 'hit',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home Arena hurt revs his chainsaws faster (+3 ATK, +8 HP).',
        expectedRecipes: ['revUp'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 14);
            p0[0].atk += 3;
          });
        },
      }),
      item({
        id: 'denji-blood-drink',
        name: 'Blood Drink (Kill Heal)',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'Killing an enemy drains crimson streams from the target to heal Denji (+30 HP).',
        expectedRecipes: ['chainsawSlash', 'bloodDrink'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { hp: 55 }, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = 85;
          });
        },
      }),
      item({
        id: 'denji-pull-cord',
        name: char.names?.[2] ?? 'Chainsaw Man (Pull the Cord)',
        category: 'transform',
        source: 'custom',
        supportsLayers: true,
        desc: 'Starter ripcord snaps out with manga impact flash, WebGL pulse, and triple roaring chainsaws.',
        expectedRecipes: ['pullCord'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 55, cm: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].cm = true;
            p0[0].atk += 14;
            p0[0].maxHp += 15;
            p0[0].hp = 50;
          });
        },
      }),
    );
  }

  if (id === 'power') {
    list.push(
      item({
        id: 'power-blood-hammer',
        name: char.names?.[0] ?? 'Blood Mallet (Lone Blood Fiend)',
        category: 'attack',
        source: 'custom',
        desc: 'Horns flare as Power swings an oversized coagulated Blood Mallet down onto the target.',
        expectedRecipes: ['bloodHammer'],
        buildSequence: () => {
          const b = buildState(char, { includeAlly: false });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 5);
            p1[0].hp = Math.max(1, p1[0].hp - 57);
          });
        },
      }),
      item({
        id: 'power-blood-guard',
        name: char.names?.[2] ?? 'Blood Manipulation Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Fiend horns rise and jagged blood spikes bristle around her card.',
        expectedRecipes: ['bloodGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'power-blood-clone-shield',
        name: char.names?.[1] ?? 'Blood Clone Shield',
        category: 'defense',
        source: 'custom',
        desc: 'A horned crimson Blood Clone intercepts the strike and shatters into blood shards.',
        expectedRecipes: ['bloodCloneShield'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
          });
        },
      }),
      item({
        id: 'power-blood-armor-play',
        name: char.names?.[3] ?? 'Blood Clone (Home Play)',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena entry hardens crimson blood plates over Power (+20 HP).',
        expectedRecipes: ['bloodArmorPlay'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-power', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0, hp: 104, maxHp: 104 }));
          });
        },
      }),
    );
  }

  if (id === 'sasha') {
    list.push(
      item({
        id: 'sasha-hunters-shot',
        name: char.names?.[0] ?? 'Hunter’s Shot',
        category: 'attack',
        source: 'custom',
        desc: 'Draws a wooden bow, locks a golden snipe reticle onto acted foes, and fires a fletched arrow.',
        expectedRecipes: ['huntersShot'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { used: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 38);
          });
        },
      }),
      item({
        id: 'sasha-forage-guard',
        name: 'Scout Bow Guard',
        category: 'defense',
        source: 'custom',
        desc: 'Crossed arrows and Survey Corps green mantle brace for incoming fire.',
        expectedRecipes: ['forageGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'sasha-forage-instinct',
        name: char.names?.[1] ?? 'Forager’s Instinct',
        category: 'evasion',
        source: 'custom',
        desc: 'Ducks smoothly beneath the strike with a green wind wake and snags a supply card.',
        expectedRecipes: ['forageInstinct'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 14);
          });
        },
      }),
      item({
        id: 'sasha-hunt-reward',
        name: char.names?.[2] ?? 'Hunt Reward',
        category: 'buffs',
        source: 'custom',
        desc: 'On KO, arcs golden provisions from the fallen target to heal your weakest ally (+10 HP).',
        expectedRecipes: ['huntersShot', 'huntReward'],
        buildSequence: () => {
          const b = buildState(char, { allyOver: { hp: 60, maxHp: 100 }, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[1].hp = 70;
          });
        },
      }),
      item({
        id: 'sasha-hunters-path',
        name: char.names?.[3] ?? 'Hunter’s Path',
        category: 'special',
        source: 'custom',
        desc: 'Home Arena move dashes in with scout wind trails and draws a supply card.',
        expectedRecipes: ['huntersPath'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0) => { p0[0].arena = 0; });
        },
      }),
    );
  }

  if (id === 'zenitsu') {
    list.push(
      item({
        id: 'zenitsu-sixfold',
        name: `${char.names?.[0] ?? 'Sixfold Thunderclap'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Iaijutsu crouch, six-point zigzagging Thunder Breathing cuts, Nichirin cel katana flash & WebGL storm shockwave.',
        expectedRecipes: ['sixfoldThunder'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 12));
          });
        },
      }),
      item({
        id: 'zenitsu-thunder-guard',
        name: 'Thunder Breathing Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Trembling iaijutsu crouch inside orbiting jagged thunder arcs and gold katana glint.',
        expectedRecipes: ['thunderGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'zenitsu-flee',
        name: char.names?.[1] ?? 'Terrified Flight',
        category: 'evasion',
        source: 'custom',
        supportsLayers: true,
        desc: 'Incoming strike cuts three golden afterimages as Zenitsu bolts at lightning speed into an open arena.',
        expectedRecipes: ['terrifiedFlight'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].arena = 1; });
        },
      }),
      item({
        id: 'zenitsu-sleeping-thunder',
        name: char.names?.[2] ?? 'Sleeping Thunder',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Falls asleep on entry (Stunned), then latent Thunder Breathing arcs erupt (+15 ATK).',
        expectedRecipes: ['sleepingThunder'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-zenitsu', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0, stunned: true, atk: char.atk + 15 }));
          });
        },
      }),
      item({
        id: 'zenitsu-thunder-dash',
        name: char.names?.[3] ?? 'Thunderclap Dash',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home Arena move charges Zenitsu in a blinding thunderbolt (+8 ATK).',
        expectedRecipes: ['thunderDash'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0) => {
            p0[0].arena = 0;
            p0[0].atk += 8;
          });
        },
      }),
    );
  }

  if (id === 'sukuna') {
    list.push(
      item({
        id: 'sukuna-cleave',
        name: `${char.names?.[0] ?? 'Cleave'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Spatial spiderweb fissures lock onto the target before invisible Dismantle cel arcs and WebGL crimson shockwaves sever it.',
        expectedRecipes: ['cleaveSlash'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { hp: 85, maxHp: 90 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 50);
          });
        },
      }),
      item({
        id: 'sukuna-dismantle-guard',
        name: 'Dismantle Perimeter Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Invisible crimson-rimmed razor planes cross-hatch in front of Sukuna.',
        expectedRecipes: ['dismantleGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'sukuna-dismantle-deflect',
        name: `${char.names?.[1] ?? 'Dismantle'} (Guard Hit)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Surgical Dismantle slashes slice an incoming strike apart mid-air before it hits.',
        expectedRecipes: ['dismantleDeflect'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 16);
          });
        },
      }),
      item({
        id: 'sukuna-malevolent-shrine',
        name: char.names?.[2] ?? 'Malevolent Shrine',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'At turn start, a Malevolent Shrine torii manifests and rains Dismantle slashes across every enemy in the arena.',
        expectedRecipes: ['malevolentShrine'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'end' }, (a, _p0, p1) => {
            a.turn = 0;
            p1.forEach(u => { if (u.arena === 0) u.hp = Math.max(1, u.hp - 3); });
          });
        },
      }),
      item({
        id: 'sukuna-feast',
        name: char.names?.[3] ?? 'Feast of the King of Curses',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'On KO inside his Home Arena, Sukuna siphons cursed essence back (+15 HP).',
        expectedRecipes: ['cleaveSlash', 'cursedFeast'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { hp: 70 }, foeMainOver: { hp: 30 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1.splice(0, 1);
            p0[0].hp = 85;
          });
        },
      }),
    );
  }

  if (id === 'kenpachi') {
    list.push(
      item({
        id: 'kenpachi-nozarashi',
        name: `${char.names?.[0] ?? 'Nozarashi Slash'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Golden reiatsu pressure erupts as the chipped Nozarashi broadsword slams down, cratering the floor (+10 vs higher ATK foes).',
        expectedRecipes: ['nozarashiCleave'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { atk: char.atk + 8 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 10));
          });
        },
      }),
      item({
        id: 'kenpachi-reiatsu-guard',
        name: 'Spiritual Pressure Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Drops his stance to flare a towering skull-shaped pillar of golden reiatsu.',
        expectedRecipes: ['reiatsuGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'kenpachi-reiatsu-crush',
        name: char.names?.[1] ?? 'Overwhelming Reiatsu',
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'Crushes any weaker attacker with a descending pillar of golden reiatsu for 10 damage.',
        expectedRecipes: ['reiatsuCrush'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { atk: 20 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
          });
        },
      }),
      item({
        id: 'kenpachi-eyepatch',
        name: char.names?.[2] ?? 'Eyepatch Limiter (Release)',
        category: 'transform',
        source: 'custom',
        supportsLayers: true,
        desc: 'Tears off the eyepatch on his first wound, unleashing a colossal skull reiatsu eruption (+20 ATK).',
        expectedRecipes: ['eyepatchUnleash'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { unleashed: false } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 18);
            p0[0].unleashed = true;
            p0[0].atk += 20;
          });
        },
      }),
    );
  }

  if (id === 'gaara') {
    list.push(
      item({
        id: 'gaara-sand-coffin',
        name: `${char.names?.[0] ?? 'Sand Coffin'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Gourd vortex erupts, living sand streams coil the foe into closing sandstone plates, then implode to crush and bind.',
        expectedRecipes: ['sandCoffinCrush'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - char.atk);
            p1[0].rooted = 1;
          });
        },
      }),
      item({
        id: 'gaara-sand-armor-stance',
        name: 'Sand Armor Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Sculpts an autonomous curling wave wall of desert sand ahead of Gaara.',
        expectedRecipes: ['sandArmorStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'gaara-sand-armor-hit',
        name: `${char.names?.[1] ?? 'Sand Armor'} (Guard Hit)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Mother’s autonomous sand wave intercepts the incoming strike and absorbs one-third of the damage.',
        expectedRecipes: ['sandArmorAbsorb'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 18);
          });
        },
      }),
      item({
        id: 'gaara-absolute-defense',
        name: char.names?.[2] ?? 'Absolute Defense',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'On play, autonomous sand spirals out from the gourd to raise a protective Shield wall over Gaara and an ally.',
        expectedRecipes: ['absoluteDefense'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false, allyOver: { hp: 70 } });
          return runStep(b, { type: 'play', cardId: 'studio-gaara', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0, sandUp: true }));
            p0[1].sandUp = true;
          });
        },
      }),
      item({
        id: 'gaara-gathering-sand',
        name: char.names?.[3] ?? 'Gathering Sand',
        category: 'buffs',
        source: 'custom',
        supportsLayers: true,
        desc: 'Turn start in Hidden Leaf reinforces Gaara’s mineral sand body (+5 HP, +5 MaxHP).',
        expectedRecipes: ['gatheringSand'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1 });
          return runStep(b, { type: 'end' }, (a, p0) => {
            a.turn = 0;
            p0[0].maxHp += 5;
            p0[0].hp += 5;
          });
        },
      }),
    );
  }

  if (id === 'annie') {
    list.push(
      item({
        id: 'annie-counter-kick',
        name: `${char.names?.[0] ?? 'Martial Arts Counter'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Muay-Thai guard pivot launches a hardened spinning roundhouse kick crescent with crystal splinters (+12 after taking damage).',
        expectedRecipes: ['counterKick'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { struck: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 12));
            p0[0].struck = false;
          });
        },
      }),
      item({
        id: 'annie-crystal-stance',
        name: 'Hardened Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Disciplined martial high-guard flanked by hardened azure diamond gauntlets.',
        expectedRecipes: ['crystalStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'annie-crystal-cocoon',
        name: char.names?.[1] ?? 'Crystal Hardening',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Absorbs the entire strike by snapping into an impenetrable Female Titan diamond crystal chrysalis (Stunned).',
        expectedRecipes: ['crystalCocoon'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].stunned = true;
          });
        },
      }),
      item({
        id: 'annie-titan-scream',
        name: char.names?.[2] ?? 'Female Titan’s Scream',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'On play, Female Titan lightning and sonic shockwaves yank the weakest foe across from the adjacent arena.',
        expectedRecipes: ['titanScream'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false, includeFoeWing: true });
          b.players[1].board[1].arena = 1;
          return runStep(b, { type: 'play', cardId: 'studio-annie', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[1].arena = 0;
          });
        },
      }),
    );
  }

  if (id === 'shinobu') {
    list.push(
      item({
        id: 'shinobu-dragonfly',
        name: `${char.names?.[0] ?? 'Dance of the Dragonfly'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Butterfly-step lunge into a gleaming stinger puncture blooming with wisteria blossoms and venom (+5 per poison, stuns in Mount Natagumo).',
        expectedRecipes: ['insectDragonfly'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { poison: 2 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 10));
            p1[0].poison = 3;
            p1[0].stunned = true;
          });
        },
      }),
      item({
        id: 'shinobu-butterfly-guard',
        name: 'Butterfly Poise Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Delicate Insect Breathing figure-eight aura orbited by flapping morpho butterflies.',
        expectedRecipes: ['butterflyGuard'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'shinobu-butterfly-step',
        name: char.names?.[1] ?? 'Butterfly Step',
        category: 'evasion',
        source: 'custom',
        supportsLayers: true,
        desc: 'Glides through a shimmering violet-mint figure-eight swarm to halve damage from larger foes.',
        expectedRecipes: ['butterflyStep'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { maxHp: 120 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = Math.max(1, p0[0].hp - 8);
          });
        },
      }),
    );
  }

  if (id === 'rudo') {
    list.push(
      item({
        id: 'rudo-jinki-strike',
        name: `${char.names?.[0] ?? '3R: Trash Weapon'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Watchman emblem flares, whipping scrap chains into a 3R Jinki explosion with 8 splash damage onto nearby foes.',
        expectedRecipes: ['jinkiStrike'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - (char.atk + 15));
            p1[1].hp = Math.max(1, p1[1].hp - 8);
          });
        },
      }),
      item({
        id: 'rudo-gloves-guard',
        name: 'Watchman Gloves Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Stitched Watchman glyph and whirling chains orbit floating shrapnel around Rudo.',
        expectedRecipes: ['glovesGuardStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'rudo-gloves-reflect',
        name: `${char.names?.[1] ?? 'Watchman Gloves'} (Guard Counter)`,
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'Absorbs the incoming strike on spinning Watchman scrap and hurls 12 shrapnel damage back at the attacker.',
        expectedRecipes: ['glovesDeflect'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].hp = Math.max(1, p1[0].hp - 12);
          });
        },
      }),
      item({
        id: 'rudo-givers-touch',
        name: char.names?.[2] ?? 'Giver’s Touch',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'On play, channels 3R life energy to assemble a fallen card from Discard into a living Jinki Construct (30 HP / 20 ATK).',
        expectedRecipes: ['giversTouch'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-rudo', arena: 0 }, (_a, p0) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p0.push({ id: 'jinki.construct', characterId: 'jinki', name: 'Jinki Construct', anime: 'gachiakuta', element: 'Terra', rarity: 'R', hp: 30, maxHp: 30, atk: 20, uid: 109, arena: 0, used: true, defending: false, token: true });
          });
        },
      }),
    );
  }

  if (id === 'yoo') {
    list.push(
      item({
        id: 'yoo-guild-slash',
        name: `${char.names?.[0] ?? 'Vice Guildmaster Shield'} (Hybrid Sequence)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Tactical sword slash & shield bash that automatically raises Yoo’s heater shield beside an ally (Guard!).',
        expectedRecipes: ['guildSlash'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - char.atk);
            p0[0].defending = true;
          });
        },
      }),
      item({
        id: 'yoo-heavy-plate-stance',
        name: 'Heavy Plate Guard Stance',
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Braces ornate steel-and-gold heavy knight’s plate and heater shield ahead of his lane.',
        expectedRecipes: ['heavyPlateStance'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'yoo-heavy-plate-block',
        name: `${char.names?.[1] ?? 'Heavy Plate'} (Guard & Ally Potion)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Absorbs 10 damage on heavy plate and mends himself and his weakest ally beside him (+8 HP).',
        expectedRecipes: ['heavyPlateBlock'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true, hp: 105 }, allyOver: { hp: 70, maxHp: 100 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => {
            p0[0].hp = 92;
            p0[1].hp = 78;
          });
        },
      }),
      item({
        id: 'yoo-loyal-shield',
        name: char.names?.[2] ?? 'Loyal Shield (Fatal Ally Save)',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Once per match, steps in front of a fatal hit targeting an ally, surviving the ally at 20 HP.',
        expectedRecipes: ['loyalShield'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { hp: 90, savedAlly: false }, allyOver: { hp: 18, maxHp: 90 } });
          return runStep(b, { type: 'attack', uid: 201, target: 102 }, (_a, p0) => {
            p0[0].hp = 78;
            p0[0].savedAlly = true;
            p0[1].hp = 20;
          });
        },
      }),
    );
  }

  if (id === 'igris') {
    list.push(
      item({
        id: 'igris-blade-duel',
        name: `${char.names?.[0] ?? 'Blood-Red Blade'} (1v1 Duel)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Lone duel: the world dims, a blade-pointed ring closes around both fighters, one heavy cleave lands, and the cut opens on the target a beat later (+12).',
        expectedRecipes: ['crimsonBlade'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 38); });
        },
      }),
      item({
        id: 'igris-blade-sweep',
        name: `${char.names?.[0] ?? 'Blood-Red Blade'} (Crowd Sweep)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Against a crowd the cleave carries on: a crimson thread links the target to every other enemy here, each opened by a late cut (7 each).',
        expectedRecipes: ['crimsonBlade'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 30);
            p1[1].hp = Math.max(1, p1[1].hp - 7);
          });
        },
      }),
      item({
        id: 'igris-blade-execution',
        name: `${char.names?.[0] ?? 'Blood-Red Blade'} (Execution)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'A killing blow adds a second, crossing cut and a heavier ember burst.',
        expectedRecipes: ['crimsonBlade'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); });
        },
      }),
      item({
        id: 'igris-knight-guard',
        name: `${char.names?.[1] ?? 'Knight’s Honor'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'The greatsword is driven into the floor, armour plates seat themselves and a heraldic shield rises with a heartbeat rim. Holding a gate alone widens the seal.',
        expectedRecipes: ['knightGuard'],
        buildSequence: () => {
          const b = buildState(char, { includeAlly: false });
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'igris-honor-parry',
        name: 'Knight’s Honor (Iron Clash, Bind & Reflect)',
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'A stronger attacker meets the raised blade: bone-white X clash, black iron chains bind the challenger and a crimson cut is reflected back (10).',
        expectedRecipes: ['honorParry'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true }, foeMainOver: { atk: 24 } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 9);
            p1[0].hp = Math.max(1, p1[0].hp - 10);
            p1[0].rooted = 1;
          });
        },
      }),
      item({
        id: 'igris-shadow-commander',
        name: char.names?.[2] ?? 'Shadow Commander',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'When an ally here wounds a survivor, a crimson order links Igris to the striker, his spectral double steps across and the blade drops vertically for 10 extra.',
        expectedRecipes: ['shadowCommand'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 102, target: 201 }, (_a, _p0, p1) => { p1[0].hp = Math.max(1, p1[0].hp - 24); });
        },
      }),
      item({
        id: 'igris-entrance',
        name: 'Knight’s Entrance',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'He rises into a drawing rune seal, plants his blade and his helm ignites; embers lift off the armour.',
        expectedRecipes: ['knightEntrance'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-igris', arena: 0 }, (_a, p0) => { p0.unshift(makeUnit(char, 101, { arena: 0 })); });
        },
      }),
      item({
        id: 'igris-red-challenge',
        name: char.names?.[3] ?? 'Loyalty of Red Knight (Challenge)',
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home arena entry: a black iron chain hauls the strongest distant enemy into a sealed duel ring beside him.',
        expectedRecipes: ['knightEntrance'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-igris', arena: 0 }, (_a, p0, p1) => {
            p0.unshift(makeUnit(char, 101, { arena: 0 }));
            p1[2].arena = 0;
          });
        },
      }),
    );
  }


  if (id === 'cha') {
    list.push(
      item({
        id: 'cha-quake-of-light',
        name: `${char.names?.[0] ?? 'Quake of Light'} (Guard Break)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'Predicted lines and a lock-on, a blink in afterimages, six cuts landing 34ms apart that resolve into one lattice, then a thrust straight through; the guard shatters into glass hexagons and light refracts into the next enemy (8).',
        expectedRecipes: ['quakeOfLight'],
        buildSequence: () => {
          const b = buildState(char, { foeMainOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 30);
            p1[0].defending = false; p1[0].noDefend = true;
            p1[1].hp = Math.max(1, p1[1].hp - 8);
          });
        },
      }),
      item({
        id: 'cha-quake-execution',
        name: `${char.names?.[0] ?? 'Quake of Light'} (Execution)`,
        category: 'attack',
        source: 'custom',
        supportsLayers: true,
        desc: 'The same flurry against a lone enemy; the killing thrust ends in a scatter of needle-light.',
        expectedRecipes: ['quakeOfLight'],
        buildSequence: () => {
          const b = buildState(char, { includeFoeWing: false, foeMainOver: { hp: 20 } });
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1.splice(0, 1); });
        },
      }),
      item({
        id: 'cha-sword-dancer-stance',
        name: `${char.names?.[1] ?? 'Sword Dancer'} (Guard Stance)`,
        category: 'defense',
        source: 'custom',
        supportsLayers: true,
        desc: 'Three blades orbit her on a floor ellipse and settle into a fan while perception rings and a radar hairline read the field.',
        expectedRecipes: ['swordDancer'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
        },
      }),
      item({
        id: 'cha-sword-dancer-parry',
        name: `${char.names?.[1] ?? 'Sword Dancer'} (Foresee, Sidestep, Deflect)`,
        category: 'counter',
        source: 'custom',
        supportsLayers: true,
        desc: 'The incoming blow is drawn as a predicted line before it lands, she steps aside, the blade bends it away (10 less) and the attacker staggers off balance.',
        expectedRecipes: ['chaParry'],
        buildSequence: () => {
          const b = buildState(char, { turn: 1, heroOver: { defending: true } });
          return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0, p1) => {
            p0[0].hp = Math.max(1, p0[0].hp - 12);
            p1[0].noDefend = true;
          });
        },
      }),
      item({
        id: 'cha-mana-sensitivity-play',
        name: `${char.names?.[2] ?? 'Mana Sensitivity'} (On Play)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'A radar bloom sweeps the arena, brackets snap onto every enemy and three pins fix the strongest in place.',
        expectedRecipes: ['manaSense'],
        buildSequence: () => {
          const b = buildState(char, { includeHero: false });
          return runStep(b, { type: 'play', cardId: 'studio-cha', arena: 0 }, (_a, p0) => { p0.unshift(makeUnit(char, 101, { arena: 0 })); });
        },
      }),
      item({
        id: 'cha-mana-sensitivity-move',
        name: `${char.names?.[2] ?? 'Mana Sensitivity'} (On Move)`,
        category: 'special',
        source: 'custom',
        supportsLayers: true,
        desc: 'Arriving in a new arena she reads it at once and exposes the strongest enemy there.',
        expectedRecipes: ['manaSense'],
        buildSequence: () => {
          const b = buildState(char, { heroOver: { arena: 1 }, foeAwayOver: { arena: 0 } });
          return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0) => { p0[0].arena = 0; });
        },
      }),
      item({
        id: 'cha-quicksilver-step',
        name: char.names?.[3] ?? 'Quicksilver Step',
        category: 'evasion',
        source: 'custom',
        supportsLayers: true,
        desc: 'Home arena: after the strike she is already gone, leaving a silver needle line and a trail of afterimages to the next lane.',
        expectedRecipes: ['quakeOfLight', 'quicksilver'],
        buildSequence: () => {
          const b = buildState(char);
          return runStep(b, { type: 'attack', uid: 101, target: 201 }, (a, p0, p1) => {
            p1[0].hp = Math.max(1, p1[0].hp - 30);
            p0[0].arena = 1;
          });
        },
      }),
    );
  }


  return list;
}

export function getCharacterAnimations(char) {
  if (!char) return { character: null, hasCustomRecipes: false, totalCount: 0, categories: [] };
  const isCustom = CUSTOM_VFX_CHARACTER_IDS.has(char.characterId);
  const customItems = isCustom ? buildCustomAnimations(char) : [];
  const kit = detectKitEffects(char);

  const byCat = Object.fromEntries(STUDIO_CATEGORIES.map(cat => [cat.id, []]));
  for (const it of customItems) byCat[it.category].push(it);






  // 1) ATTACK: ensure every character has an Attack + Core Strike preview
  if (!byCat.attack.length) {
    byCat.attack.push(item({
      id: `${char.characterId}-attack`,
      name: `${char.names?.[0] ?? 'Primary Attack'} (${char.element})`,
      category: 'attack',
      source: 'elemental',
      desc: `${char.element} wind-up ring, comet trail, directional slash & impact burst.`,
      buildSequence: () => {
        const b = buildState(char);
        const dmg = Math.max(12, Math.min(b.players[1].board[0].hp - 1, char.atk));
        return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => { p1[0].hp -= dmg; });
      },
    }));
  }
  // Core Strike (every character can attack the Enemy Core)
  if (!byCat.attack.some(i => i.id.includes('core'))) {
    const coreCustom = [
      'tanjiro', 'levi', 'gojo', 'reze', 'todoroki', 'yuji', 'megumi', 'mikasa', 'reiner',
      'ichigo', 'orihime', 'maki', 'todo', 'eren', 'armin',
      'sakura', 'nezuko', 'denji', 'power', 'sasha', 'zenitsu', 'sukuna', 'kenpachi', 'gaara', 'annie', 'shinobu', 'rudo', 'yoo', 'itachi', 'igris', 'cha', 'enjin', 'riyo', 'mina', 'kikoru', 'zanka', 'kafka', 'rukia', 'renji', 'aizen', 'inosuke',
    ].includes(char.characterId);
    byCat.attack.push(item({
      id: `${char.characterId}-core-strike`,
      name: 'Core Strike',
      category: 'attack',
      source: coreCustom ? 'custom' : 'elemental',
      supportsLayers: ['denji', 'zenitsu', 'sukuna', 'kenpachi', 'gaara', 'annie', 'shinobu', 'rudo', 'yoo', 'mina', 'kikoru', 'enjin', 'riyo'].includes(char.characterId),
      desc: `Strikes the Enemy Core bar directly with ${char.element} trail, screen vignette & shake.`,
      buildSequence: () => {
        const b = buildState(char, { includeFoeWing: false, foeMainOver: { arena: 1 } });
        return runStep(b, { type: 'core', uid: 101 }, a => { a.players[1].core = Math.max(0, a.players[1].core - char.atk); });
      },
    }));
  }

  // 2) DEFENSE & BLOCKING: every character can Defend
  if (!byCat.defense.length) {
    byCat.defense.push(item({
      id: `${char.characterId}-defend`,
      name: `${char.names?.[1] ?? 'Defend'} (Guard Shield)`,
      category: 'defense',
      source: 'elemental',
      desc: 'Hexagonal protective shield dome with sweeping shimmer & Guard status.',
      buildSequence: () => {
        const b = buildState(char);
        return runStep(b, { type: 'defend', uid: 101 }, (_a, p0) => { p0[0].defending = true; });
      },
    }));
  }

  // 3) HIT REACTIONS & KO: every character can take hits and be KO'd
  if (!byCat.hit.length) {
    byCat.hit.push(item({
      id: `${char.characterId}-hit-reaction`,
      name: `Take Hit (${char.element} Impact)`,
      category: 'hit',
      source: 'elemental',
      desc: 'Incoming enemy strike showing card shake, elemental impact & damage popup.',
      buildSequence: () => {
        const b = buildState(char, { turn: 1 });
        return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0[0].hp = Math.max(1, p0[0].hp - 22); });
      },
    }));
  }
  byCat.hit.push(item({
    id: `${char.characterId}-ko`,
    name: `KO / Card Shatter (${char.element})`,
    category: 'hit',
    source: 'elemental',
    desc: 'Fatal blow triggering heavy impact, card fragment shatter & dissolve.',
    buildSequence: () => {
      const b = buildState(char, { turn: 1, heroOver: { hp: 15 }, foeMainOver: { atk: 35 } });
      return runStep(b, { type: 'attack', uid: 201, target: 101 }, (_a, p0) => { p0.splice(0, 1); });
    },
  }));

  // 4) BUFFS & DEBUFFS: only show what this character's kit actually supports
  if (kit.hasHeal && !byCat.buffs.some(i => i.id.includes('heal') || i.id.includes('scarf') || i.id.includes('sanctuary'))) {
    byCat.buffs.push(item({
      id: `${char.characterId}-heal`,
      name: 'Healing Aura',
      category: 'buffs',
      source: 'elemental',
      desc: 'Green healing ring and rising + motes supported by this character’s kit.',
      buildSequence: () => {
        const b = buildState(char, { turn: 1, heroOver: { hp: Math.max(20, char.hp - 25) } });
        return runStep(b, { type: 'end' }, (a, p0) => { a.turn = 0; p0[0].hp = Math.min(p0[0].maxHp, p0[0].hp + 15); });
      },
    }));
  }
  if (kit.hasAtkOrShieldBuff) {
    byCat.buffs.push(item({
      id: `${char.characterId}-atk-buff`,
      name: 'ATK / Power Buff',
      category: 'buffs',
      source: 'elemental',
      desc: 'Blue ascending chevron aura and +ATK stat surge.',
      buildSequence: () => {
        const b = buildState(char, { turn: 1 });
        return runStep(b, { type: 'end' }, (a, p0) => { a.turn = 0; p0[0].atk += 6; });
      },
    }));
  }
  if (kit.hasDebuff) {
    byCat.buffs.push(item({
      id: `${char.characterId}-debuff`,
      name: 'Combat Debuff',
      category: 'buffs',
      source: 'elemental',
      desc: 'Violet-amber contracting ring, dim pulse & descending debuff chevrons on enemy.',
      buildSequence: () => {
        const b = buildState(char);
        return runStep(b, { type: 'attack', uid: 101, target: 201 }, (_a, _p0, p1) => {
          p1[0].hp = Math.max(1, p1[0].hp - 16);
          p1[0].burn = (p1[0].burn ?? 0) + 1;
          p1[0].atk = Math.max(5, p1[0].atk - 5);
        });
      },
    }));
  }

  // 5) TRANSFORMATIONS & COMBAT EFFECTS
  if (TRANSFORM_CAPABLE_IDS.has(char.characterId) && !byCat.transform.length) {
    byCat.transform.push(item({
      id: `${char.characterId}-awaken`,
      name: `${char.names?.[2] ?? 'Awakening'} (Transformation)`,
      category: 'transform',
      source: 'elemental',
      desc: 'Golden awakening burst, radiating rays & power-up aura from this character’s transformation.',
      buildSequence: () => {
        const b = buildState(char, { turn: 1, heroOver: { hp: Math.floor(char.hp * 0.45) } });
        return runStep(b, { type: 'end' }, (a, p0) => {
          a.turn = 0;
          p0[0].awakened = true;
          p0[0].maxHp += 20;
          p0[0].hp += 20;
          p0[0].atk += 12;
        });
      },
    }));
  }

  // Enter & Move (every character can be played to an arena and moved across arenas)
  byCat.transform.push(item({
    id: `${char.characterId}-enter`,
    name: 'Enter Arena (Deploy)',
    category: 'transform',
    source: ['gojo', 'megumi', 'todoroki', 'armin', 'sakura', 'power', 'zenitsu', 'gaara', 'annie'].includes(char.characterId) ? 'custom' : 'elemental',
    desc: 'Card settles onto the arena with landing shockwave ring and dust.',
    buildSequence: () => {
      const b = buildState(char, { includeHero: false });
      return runStep(b, { type: 'play', cardId: `studio-${char.characterId}`, arena: 0 }, (_a, p0) => {
        p0.unshift(makeUnit(char, 101, { arena: 0 }));
      });
    },
  }));
  byCat.transform.push(item({
    id: `${char.characterId}-move`,
    name: 'Move Between Arenas',
    category: 'transform',
    source: ['levi', 'todo', 'sasha', 'zenitsu'].includes(char.characterId) ? 'custom' : 'elemental',
    desc: 'FLIP card flight from Adjacent Arena into Home Arena with landing shockwave.',
    buildSequence: () => {
      const b = buildState(char, { heroOver: { arena: 1 } });
      return runStep(b, { type: 'move', uid: 101, arena: 0 }, (_a, p0) => { p0[0].arena = 0; });
    },
  }));

  const emptyReasons = {
    evasion: 'No dedicated dodge or evasion animation for this character.',
    counter: 'No dedicated counterattack animation for this character.',
    special: 'No dedicated custom special-ability animation yet (uses Elemental VFX in battle).',
    buffs: 'No dedicated buff, heal, or debuff effects in this character’s kit.',
  };

  const categories = STUDIO_CATEGORIES.map(cat => ({
    id: cat.id,
    label: cat.label,
    items: byCat[cat.id],
    emptyReason: byCat[cat.id].length ? '' : (emptyReasons[cat.id] ?? 'No dedicated animation in this category.'),
  }));

  const totalCount = categories.reduce((n, c) => n + c.items.length, 0);
  const customCount = categories.reduce((n, c) => n + c.items.filter(i => i.source === 'custom').length, 0);

  return {
    character: char,
    hasCustomRecipes: isCustom,
    totalCount,
    customCount,
    categories,
  };
}

export function verifyPreviewFrame(frame) {
  return planRecipes(frame);
}
