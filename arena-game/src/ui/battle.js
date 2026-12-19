import { PROPOSED, CONFIRMED, playCost } from '../engine/config.js';
import { createMatch, apply, isOpen, coreUnlocked, previewAttack, previewCore } from '../engine/match.js';
import { buildDeck, chosenDeck } from '../engine/deck.js';
import { attacks, defenses } from '../engine/styles.js';
import { levels, setupLevel, enemyDeckFor, pickLevelArenas } from '../engine/levels.js';
import { missionProgressList } from '../engine/missions.js';
import { store, syncClearPvE, syncClaimMission } from './save.js';
import { now } from './clock.js';
import { dtShow, dtEffects } from './detail.js';
import { describe } from '../engine/events.js';
import { aiTurn } from '../engine/ai.js';
import { characters, arenas, perkText, homeText } from '../data/sample.js';
import { coinShow, coinFlip } from './coin.js';
import { cardFace } from './cardface.js';
import { sfxPlay, sfxPlayVoice, sfxMusicMode } from './sfx.js';
import { fxBindRoot, fxSnapshot, fxPlay, fxCancelAll, fxReset } from './fx/fx.js';
import { createEnvSeed, envSync, envClear } from './fx/env.js';

let level = Math.min(store.data.cleared, levels.length - 1);
let game, pick = null, note = '', drag = null, rewarded = false, lastOutcome = null;
let queue = [], timer = null, history = [], endSfxPlayed = false;
let remote = null, draftBack = null, fxSkipNext = false, envSeed = null;
let riftMode = false, riftPersist = null;

const swapDraw = (root, { skip = false } = {}) => {
  if (skip) fxCancelAll();
  else fxSnapshot(root, pick, !!game);
  fxSkipNext = skip;
  root.replaceChildren();
  draw(root);
};

const btSaveOffline = (lvl, st, log, seed) => {
  try {
    if (st && st.winner === null) localStorage.setItem('offlineMatch', JSON.stringify({ level: lvl, game: st, history: log, envSeed: seed }));
    else localStorage.removeItem('offlineMatch');
  } catch {}
};
const btLoadOffline = () => {
  try { const x = JSON.parse(localStorage.getItem('offlineMatch')); return x?.game && x.game.winner === null ? x : null; }
  catch { return null; }
};
const btClearOffline = () => { try { localStorage.removeItem('offlineMatch'); } catch {} };
const badge = (node, c, cost = null) => cardFace(node, c, cost ? { cost } : {});

const frameSfx = f => {
  if (!f || f.sfxDone) return;
  f.sfxDone = true;
  if (f.actorCharId) {
    if (f.kind === 'play') sfxPlayVoice(f.actorCharId, 'enter');
    else if (f.kind === 'attack') sfxPlayVoice(f.actorCharId, 'attack');
    else if (f.kind === 'defend') sfxPlayVoice(f.actorCharId, 'defend');
  }
  const allFx = Object.values(f.fx ?? {}).flat();
  if (f.transforms?.length) sfxPlay('transform');
  if (f.core?.some(x => x > 0)) return sfxPlay('core');
  if (allFx.some(x => x.kind === 'ko')) return sfxPlay('ko');
  if (f.kind === 'attack' || allFx.some(x => x.kind === 'hurt')) return sfxPlay('attack', f.element);
  if (f.kind === 'defend' || allFx.some(x => x.kind === 'buff')) return sfxPlay('defend');
  if (f.kind === 'move' || f.text?.includes('moves')) return sfxPlay('move');
  if (f.kind === 'play' || f.text?.includes('plays')) return sfxPlay('play');
  if (allFx.some(x => x.kind === 'heal')) return sfxPlay('heal');
  if (allFx.some(x => x.kind === 'debuff')) return sfxPlay('debuff');
};

const info = c => [c.name, c.atkStyle && 'Attack: ' + attacks[c.atkStyle].text, c.defStyle && 'Defense: ' + defenses[c.defStyle].text,
  c.perk && 'Ability: ' + perkText[c.perk], c.home && homeText(c.home)].filter(Boolean).join('\n');
const art = (node, folder, id) => {
  const grad = folder === 'characters' ? 'linear-gradient(transparent 62%,#000b)' : 'linear-gradient(transparent 45%,#000c)';
  node.style.backgroundImage = `${grad},` + ['png','jpg','webp'].map(x => `url(assets/${folder}/${id}.${x})`).join();
  return node;
};
const hpbar = u => { const s = make('span', '', 'hp'); s.append(Object.assign(make('i'), { style: `width:${Math.max(0, u.hp / u.maxHp * 100)}%` })); return s; };
const draggable = (node, what) => Object.assign(node, { draggable: true, ondragstart: e => { drag = what; e.dataTransfer.setData('text', ''); } });
const droppable = (node, fn) => Object.assign(node, { ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); e.stopPropagation(); if (drag) fn(drag); drag = null; } });
const make = (tag, text, cls = '', onclick = null) => Object.assign(document.createElement(tag), { textContent: text, className: cls, onclick });

export function battle(root) {
  if (remote || draftBack) { remote = null; draftBack = null; game = undefined; queue = []; history = []; clearTimeout(timer); timer = null; pick = null; note = ''; rewarded = false; lastOutcome = null; endSfxPlayed = false; envSeed = null; }
  fxReset(root);
  level = Math.min(level, levels.length - 1);
  draw(root);
}
export function battleDraft(root, initialMatch, onBack, onUpdate = null) {
  remote = null; draftBack = onBack; riftMode = true; riftPersist = onUpdate; game = initialMatch; queue = []; history = []; clearTimeout(timer); timer = null; pick = null; note = ''; rewarded = false; lastOutcome = null; endSfxPlayed = false;
  envSeed = createEnvSeed();
  fxReset(root);
  root.replaceChildren();
  if (game.turnNo === 0) openMatch(root); else draw(root);
}
export function battleOnline(root, session) {
  remote = session; draftBack = null; game = session.view; queue = []; history = []; clearTimeout(timer); timer = null; pick = null; note = ''; rewarded = false; lastOutcome = null; endSfxPlayed = false;
  envSeed = null;
  fxReset(root);
  draw(root);
  if (game.turnNo === 0 && game.winner === null) coinShow(game.first === 0);
}
export function feedOnline(root, frames, view) {
  for (const f of frames) if (!f.quiet && f.text) history = [{ text: f.text, side: f.side }, ...history].slice(0, 10);
  queue.push(...frames); game = view; pick = null; note = '';
  if (root.isConnected) swapDraw(root);
}
export function noteOnline(root, text) { note = text; if (root.isConnected && !queue.length) swapDraw(root); }
const logStep = (a, cmd, b) => { const f = describe(a, cmd, b); if (!f.quiet) { queue.push(f); history = [{ text: f.text, side: f.side }, ...history].slice(0, 10); } };

function openMatch(root) {
  const youStart = game.first === 0;
  if (!youStart) game = aiTurn(game, logStep);
  if (!envSeed) envSeed = createEnvSeed();
  if (!draftBack) btSaveOffline(level, game, history, envSeed);
  const started = game;
  coinShow(youStart, () => { if (root.isConnected && game === started) { root.replaceChildren(); draw(root); } });
}
const isPhone = () => matchMedia('(max-width:700px)').matches;

function draw(root) {
  fxBindRoot(root);
  root.classList.toggle('bt-root', !!game);
  sfxMusicMode(game ? 'battle' : 'menu');
  if (!game) {
    fxReset(root);
    envClear();
    const lvl = levels[level] ?? levels[0];
    const prefArena = arenas.find(a => a.id === lvl.arena);
    const savedRun = btLoadOffline();
    if (savedRun) {
      const resumeBar = make('div', '', 'pve-bar resume-bar');
      const rTurn = Math.floor((savedRun.game.turnNo ?? 0) / 2) + 1;
      resumeBar.append(
        make('span', `Unfinished battle: Stage ${(savedRun.level ?? 0) + 1} (Turn ${rTurn})`),
        make('button', 'Resume Match', 'main', () => {
          level = Math.min(savedRun.level ?? 0, levels.length - 1);
          game = savedRun.game; history = savedRun.history ?? [];
          envSeed = savedRun.envSeed ?? createEnvSeed();
          rewarded = false; lastOutcome = null; pick = null; note = ''; endSfxPlayed = false;
          root.replaceChildren(); draw(root);
        }),
        make('button', 'Discard', '', () => { btClearOffline(); root.replaceChildren(); draw(root); })
      );
      root.append(resumeBar);
    }
    const bar = make('div', '', 'pve-bar');
    bar.append(
      make('span', `Campaign: ${Math.min(store.data.cleared, levels.length)} / ${levels.length}`, 'stat-pill'),
      make('span', `Standard Tickets: ${store.data.tickets}`, 'stat-pill'),
      make('span', `Gold Keys: ${store.data.goldKeys ?? 0}`, 'stat-pill'),
      make('span', `Shards: ${store.data.shards ?? 0}`, 'stat-pill'),
      make('span', `Arena Coins: ${store.data.arenaCoins ?? 0}`, 'stat-pill'),
      make('button', 'Edit Deck', '', () => { location.hash = '#decks'; }),
      Object.assign(make('button', store.data.tickets ? `Gacha (${store.data.tickets})` : 'Gacha', store.data.tickets ? 'main' : '', () => { location.hash = '#gacha'; }), {})
    );
    const missions = missionProgressList(store.data, now());
    const mBox = make('div', '', 'missions-box');
    mBox.append(make('h2', 'Daily Missions (Reset 00:00 UTC)'));
    const mGrid = make('div', '', 'missions-grid');
    for (const m of missions) {
      const card = make('div', '', `mission${m.claimed ? ' claimed' : m.ready ? ' ready' : ''}`);
      const mProg = make('div', '', 'm-prog');
      mProg.append(Object.assign(make('i', ''), { style: `width:${Math.min(100, m.progress / m.goal * 100)}%` }));
      card.append(
        make('strong', m.title),
        make('span', `${m.desc} (${m.progress}/${m.goal})`),
        mProg,
        make('em', `Reward: +${m.reward.tickets} Standard Tickets · +${m.reward.goldKeys ?? 0} Gold Keys · +${m.reward.shards} Shards`)
      );
      const btn = make('button', m.claimed ? 'Claimed' : m.ready ? 'Claim Reward' : `${m.progress}/${m.goal}`, m.ready ? 'main' : '', async () => {
        try { await syncClaimMission(m.id); sfxPlay('sr'); root.replaceChildren(); draw(root); }
        catch (e) { note = e.message; root.replaceChildren(); draw(root); }
      });
      btn.disabled = !m.ready;
      card.append(btn);
      mGrid.append(card);
    }
    mBox.append(mGrid);
    const stages = make('div', '', 'pve-stages');
    const stratLabel = { balanced: 'Balanced', aggressive: 'Aggressive', control: 'Control', defensive: 'Defensive', boss: 'Boss AI' };
    stages.append(...levels.map((l, i) => {
      const unlocked = i <= store.data.cleared, cleared = i < store.data.cleared;
      const card = make('button', '', `stage${i === level ? ' on' : ''}${l.boss ? ' boss' : ''}${cleared ? ' cleared' : ''}`, () => { level = i; root.replaceChildren(); draw(root); });
      card.disabled = !unlocked;
      card.append(
        make('small', `Stage ${i + 1}${l.boss ? ' · BOSS' : ''}`),
        make('strong', l.name),
        make('span', `${stratLabel[l.ai] ?? l.ai} · Core ${l.core}${l.boost ? ` · +${l.boost} stats` : ''}`),
        make('em', !unlocked ? 'Locked' : cleared ? `Cleared · Replay +${l.replayTickets ?? 0}t +${l.replayShards}s` : `First Clear: +${l.tickets}t +${l.shards ?? 0}s`)
      );
      return card;
    }));
    const prep = make('div', '', 'prep');
    const deck = chosenDeck(store.data, characters);
    const hasDeck = deck.length === PROPOSED.deckSize;
    prep.append(
      make('h2', `Stage ${level + 1}: ${lvl.name}`),
      make('p', lvl.subtitle),
      make('p', `Strategy: ${stratLabel[lvl.ai] ?? lvl.ai} · Enemy Core: ${lvl.core} HP${lvl.boost ? ` · Enemy cards +${lvl.boost} ATK/HP` : ''}${prefArena ? ` · Prefers ${prefArena.name}` : ''}`, 'note')
    );
    if (lvl.boss) prep.append(make('p', `Boss on field: ${lvl.boss.name} (${lvl.boss.hp} HP, ${lvl.boss.atk} ATK) in the middle arena.`, 'note'));
    prep.append(make('p', hasDeck
      ? `Active deck: ${deck.length} fighters (${deck.filter(c => c.rarity === 'SSR').length} SSR).`
      : `You own ${deck.length} of ${PROPOSED.deckSize} needed fighters. Open Gacha to summon your starting deck!`, 'note'));
    if (!hasDeck) prep.append(make('button', `Open Gacha (${store.data.tickets} tickets)`, 'main', () => { location.hash = '#gacha'; }));
    const arenaGrid = make('div', '', 'grid');
    arenaGrid.append(...arenas.map(a => {
      const btn = art(make('button', '', 'arena-pick', () => {
        rewarded = false; lastOutcome = null; pick = null; note = ''; history = []; endSfxPlayed = false;
        envSeed = createEnvSeed();
        const chosenArenas = pickLevelArenas(a, level, arenas);
        game = setupLevel(createMatch(chosenArenas, [buildDeck(deck), buildDeck(enemyDeckFor(level, characters))], coinFlip()), level);
        openMatch(root);
      }), 'arenas', a.id);
      btn.append(make('small', a.anime.toUpperCase()), make('strong', a.name), make('span', a.text));
      btn.disabled = !hasDeck;
      return btn;
    }));
    root.append(bar, mBox, stages, prep, make('p', 'Choose your arena to begin (the enemy picks its favored arena and the third is random):'), arenaGrid);
    return;
  }
  const redraw = opts => swapDraw(root, opts);
  const run = () => { timer = setTimeout(() => { queue.shift(); timer = null; if (!root.isConnected) queue = []; else redraw(); }, queue[0].side ? 1800 : 1050); };
  const send = cmd => { if (queue.length) return; if (remote) return remote.send(cmd); try { const next = apply(game, cmd); const f = describe(game, cmd, next); if (!f.quiet && f.text) history = [{ text: f.text, side: f.side }, ...history].slice(0, 10); queue.push(f); game = next; if (riftPersist) riftPersist(game); if (!draftBack) btSaveOffline(level, game, history, envSeed); pick = null; note = ''; } catch (e) { note = e.message; } redraw(); };
  const frame = queue[0], view = frame?.state ?? game;
  if (!remote && !envSeed) envSeed = createEnvSeed();
  envSync(remote ? remote.envSeed() : envSeed, view.arenas);
  if (frame) frameSfx(frame);
  const [me, foe] = view.players;
  if (riftMode && me.decks) {
    const switchBtn=make('button',`Tag Switch → Deck ${me.activeDeck===0?'B':'A'} · 1 Action`, 'main',()=>send({type:'switchDeck'}));
    switchBtn.disabled=!!frame||game.turn!==0||game.actions<1||me.switchedTurn===game.turnNo;
    root.append(make('p',`Active deck: ${me.activeDeck===0?'A':'B'} · ${me.hand.length} cards in hand`,'note'),switchBtn);
  }
  const over = !frame && game.winner !== null;
  if (over && !endSfxPlayed) { endSfxPlayed = true; sfxPlay(game.winner === 0 ? 'win' : 'lose'); }

  const animate = (node, u) => {
    if (!frame) return node;
    const list = frame.fx[u.uid] ?? [];
    const isTransform = frame.transforms?.includes(u.uid);
    if (u.uid === frame.actor) {
      node.classList.add('acting');
      if (frame.kind === 'core') node.classList.add('core-strike');
      if (frame.kind === 'defend') {
        node.classList.add('shielding');
        node.append(make('i', '', 'shield-aura'));
      }
      if (frame.kind === 'play') {
        node.classList.add('entering');
        node.append(make('i', '', 'spawn-ring'));
      }
      if (frame.kind === 'move') node.classList.add('moving');
      if (frame.element) node.classList.add(`fx-${frame.element}`);
    } else if (list.some(f => f.kind === 'move' && f.text === 'Enters')) {
      node.classList.add('entering');
      node.append(make('i', '', 'spawn-ring'));
    } else if (list.some(f => f.kind === 'move')) {
      node.classList.add('moving');
    }
    if (isTransform) {
      node.classList.add('transforming');
      node.append(make('i', '', 'awakening-aura'));
    }
    if (u.uid === frame.target || list.some(f => f.kind === 'hurt')) {
      node.classList.add('struck');
      if (frame.kind === 'attack') node.append(make('i', '', 'slash'));
      if (frame.element) node.classList.add(`hit-${frame.element}`);
    }
    if (list.some(f => f.kind === 'heal') && !isTransform) node.classList.add('healing');
    if (list.some(f => f.kind === 'debuff')) node.classList.add('debuffed');
    if (list.some(f => f.kind === 'ko')) node.classList.add('dying');
    list.forEach((f, i) => node.append(Object.assign(make('span', f.text, 'pop ' + f.kind), { style: `top:${26 + i * 20}%` })));
    return node;
  };

  const foeMaxCore = !remote && game.levelIndex !== undefined ? levels[game.levelIndex].core : PROPOSED.coreHp;
  const bar = (label, v, max, cls) => { const d = make('div', '', 'bar ' + cls); d.append(make('small', `${label} ${v}`), Object.assign(make('i'), { style: `width:${Math.max(0, Math.min(100, v / max * 100))}%` })); return d; };
  const pips = (n, total, label) => { const d = make('div', '', 'pips'); d.append(make('small', label)); for (let i = 0; i < total; i++) d.append(make('b', '', i < n ? 'pip full' : 'pip')); return d; };
  const mob = isPhone(), dock = make('div', '', mob ? 'bt-dock' : 'bt-side'), host = dock;
  const foeBar = bar('Enemy Core', foe.core, foeMaxCore, 'foe');
  const meBar = bar('Your Core', me.core, PROPOSED.coreHp, 'me');
  const actPips = pips(view.actions, CONFIRMED.actionsPerTurn, 'Actions');
  const playPips = pips(view.plays, Math.max(PROPOSED.cardPlaysPerTurn, view.plays), 'Card plays');
  const hud = make('div', '', 'hud'); hud.append(foeBar, actPips, playPips, meBar);
  const roundNum = Math.floor((view.turnNo ?? 0) / 2) + 1, coreReady = coreUnlocked(view);
  const turnBar = make('div', '', `turn-bar${coreReady ? ' ready' : ''}${view.turn ? ' foe' : ''}`);
  turnBar.append(
    make('strong', `Turn ${roundNum}`),
    make('span', view.turn === 0 ? 'Your Turn' : 'Enemy Turn', 'turn-who'),
    make('span', coreReady ? 'Core UNLOCKED — open lanes can attack Core!' : `Core locked until Turn ${PROPOSED.coreUnlockTurn}`, 'turn-core')
  );
  if (over && !remote && !draftBack) btClearOffline();
  if (over && game.winner === 0 && !remote && !draftBack && !rewarded) {
    rewarded = true;
    const prev = store.data;
    const kos = foe.discard.filter(c => !c.token).length;
    syncClearPvE(level, kos).then(({ save: nextSave, firstClear }) => {
      lastOutcome = {
        firstClear,
        tickets: nextSave.tickets - prev.tickets,
        shards: (nextSave.shards ?? 0) - (prev.shards ?? 0),
        readyMissions: missionProgressList(nextSave, now()).filter(m => m.ready).length,
      };
      if (root.isConnected && game?.winner === 0) redraw();
    }).catch(e => { note = e.message; if (root.isConnected) redraw(); });
  }
  if (frame) [1, 0].forEach(i => {
    if (frame.core[i] > 0) {
      const targetBar = i ? foeBar : meBar;
      targetBar.classList.add('struck', 'core-hit');
      targetBar.append(make('span', `-${frame.core[i]}`, 'core-pop'));
    }
  });
  const status = make('p', frame?.text ?? (over ? (game.winner === 0 ? 'You win' : 'You lose') + (remote?.reason() ?? '') : note || (remote && game.turn !== 0 ? `Opponent's turn${remote.info()}` : 'Pick a card or one of your fighters.')), `note${frame ? ' log' : ''}${frame?.side ? ' foe' : ''}`);
  if (mob) {
    root.append(turnBar, hud);
  } else {
    const topHud = make('div', '', 'bt-top');
    topHud.append(turnBar, hud);
    root.append(topHud);
  }
  host.append(status);
  if (over && !remote) {
    const res = make('div', '', 'pve-result');
    if (draftBack) {
      res.append(
        make('strong', game.winner === 0 ? 'Draft Victory! You defeated the enemy with your drafted deck.' : 'Draft Defeat! Try a new Twin-Pick Draft.'),
        make('button', 'New Draft', 'main', () => { const cb = draftBack; draftBack = null; game = undefined; rewarded = false; lastOutcome = null; history = []; endSfxPlayed = false; cb(); })
      );
    } else {
      if (game.winner === 0) {
        const parts = [];
        if (lastOutcome?.tickets) parts.push(`+${lastOutcome.tickets} Ticket${lastOutcome.tickets > 1 ? 's' : ''}`);
        if (lastOutcome?.shards) parts.push(`+${lastOutcome.shards} Shards`);
        const rewardLine = parts.length
          ? `${lastOutcome.firstClear ? 'Stage cleared!' : 'Victory (Replay)!'} Earned ${parts.join(' & ')}.${lastOutcome.readyMissions ? ` (${lastOutcome.readyMissions} Daily Mission ready to claim!)` : ''}`
          : 'Victory!';
        res.append(make('strong', rewardLine));
        if (level + 1 < levels.length && level + 1 <= store.data.cleared) {
          res.append(make('button', 'Next stage', 'main', () => { level++; game = undefined; rewarded = false; lastOutcome = null; redraw(); }));
        }
        if (store.data.tickets > 0) {
          res.append(make('button', `Open Gacha (${store.data.tickets} tickets)`, 'on', () => { location.hash = '#gacha'; }));
        }
      } else {
        res.append(make('strong', 'Defeat! Adjust your deck or arena choice and try again.'));
      }
      res.append(make('button', 'Back to stages', '', () => { game = undefined; rewarded = false; lastOutcome = null; redraw(); }));
    }
    host.append(res);
  }
  if (frame) host.append(make('button', 'Skip animation', '', () => { clearTimeout(timer); timer = null; queue = []; redraw({ skip: true }); }));
  const can = cmd => { try { apply(game, cmd); return true; } catch { return false; } };
  const beneficiaries = u => (u.perk === 'mend' || u.defStyle === 'guardian') ? me.board.filter(x => x.arena === u.arena) : [u];
  const sel = pick?.uid && me.board.find(x => x.uid === pick.uid);
  const chosen = pick && (me.hand.find(c => c.id === pick.cardId) ?? me.board.find(u => u.uid === pick.uid));

  const unit = (u, mine) => {
    const wrap = make('div', '', `unit-cell ${mine ? 'mine' : 'enemy'}`);
    wrap.dataset.uid = u.uid;
    const node = art(make('button', '',
      `card ${u.element}${pick?.uid === u.uid ? ' on' : ''}`,
      () => { if (mine) { if (pick?.mode === 'defend' && beneficiaries(sel).includes(u)) return send({ type:'defend', uid: pick.uid }); pick = { uid: u.uid }; redraw(); }
        else if (pick?.mode === 'attack' && can({ type:'attack', uid: pick.uid, target: u.uid })) send({ type:'attack', uid: pick.uid, target: u.uid });
        else dtShow(u, view.arenas); }), 'characters', u.characterId);
    node.dataset.uid = u.uid;
    node.dataset.charId = u.characterId;
    cardFace(node, u, { minimal: true }); node.title = info(u);
    { const st = make('span', '', 'st'); if (mine && u.used) { st.append(make('b', '\u2713', 'done')); node.classList.add('spent'); } if (u.defending) st.append(make('b', '\u26E8', 'guard')); if (u.home && view.arenas[u.arena].anime === u.anime) st.append(make('b', '\u2302', 'home')); if (st.childNodes.length) node.append(st); }
    node.classList.add(mine ? 'mine' : 'enemy'); animate(node, u);
    if (pick?.mode === 'attack' && !mine) {
      const ok = can({ type:'attack', uid: pick.uid, target: u.uid });
      node.classList.add(ok ? 'target' : 'dim');
      const pv = ok && !frame ? previewAttack(game, { uid: pick.uid, target: u.uid }) : null;
      if (pv) {
        const tag = make('span', '', `dmg-prev${pv.killed ? ' kill' : pv.damage === 0 ? ' zero' : ''}`);
        tag.append(make('b', pv.damage > 0 ? `-${Math.min(pv.damage, pv.hpBefore)}` : '0'), make('small', pv.killed ? (pv.won ? 'KO · WIN' : 'KO') : `HP ${pv.hpBefore} → ${pv.hpAfter}`));
        node.append(tag);
      }
    }
    if (pick?.mode === 'defend' && mine && beneficiaries(sel).includes(u)) node.classList.add('ally');
    const cardNode = mine ? draggable(node, { uid: u.uid }) : droppable(node, d => d.uid && send({ type:'attack', uid: d.uid, target: u.uid }));
    const meta = make('div', '', 'unit-meta', () => node.click());
    meta.title = info(u);
    const topRow = make('div', '', 'unit-row');
    topRow.append(make('span', u.name, 'unit-name'));
    const fxs = dtEffects(u, view.arenas).filter(e => e.good !== null);
    if (fxs.length) topRow.append(make('span', fxs.map(e => e.good ? '▲' : '▼').join(''), 'fx-ico'));
    meta.append(topRow, hpbar(u));
    wrap.append(cardNode, meta);
    return wrap;
  };
  const stage = make('div', '', 'bt-stage');
  const field = make('div', '', 'field');
  view.arenas.forEach((a, i) => {
    const box = art(make('section', '', 'arena'), 'arenas', a.id);
    box.dataset.arena = i;
    droppable(box, d => send(d.cardId ? { type:'play', cardId: d.cardId, arena: i } : { type:'move', uid: d.uid, arena: i }));
    const hdr = make('div', '', 'arena-hdr'); hdr.title = a.text;
    const open = isOpen(view, 0, i), ttl = make('strong', a.name), as = make('span', '', 'as');
    as.dataset.s = open ? (coreReady ? 'open · Core Ready' : 'open') : 'blocked'; ttl.append(as);
    box.classList.add(open ? 'is-open' : 'is-blocked');
    for (const tr of (view.traps ?? []).filter(x => x.arena === i)) ttl.append(make('span', tr.owner === 0 ? ' ⚠ your trap' : ' ⚠ enemy trap'));
    for (const v of (view.void ?? []).filter(x => x.unit.arena === i)) ttl.append(make('span', ` ◌ ${v.unit.name} in Kamui`));
    hdr.append(ttl, make('small', a.text));
    box.append(hdr,
      Object.assign(make('div', '', 'units'), {}), make('hr', ''), make('div', '', 'units'));
    const [fu, mu] = box.querySelectorAll('.units');
    const fill = (box, nodes) => box.append(...Array.from({ length: 4 }, (_, k) => nodes[k] ?? make('div', '', 'slot-empty')));
    fill(fu, foe.board.filter(u => u.arena === i).map(u => unit(u, false)));
    fill(mu, me.board.filter(u => u.arena === i).map(u => unit(u, true)));
    const dest = pick?.cardId ? { type:'play', cardId: pick.cardId, arena: i } : pick?.mode === 'move' ? { type:'move', uid: pick.uid, arena: i } : null;
    if (dest && can(dest)) { box.classList.add('dest'); box.onclick = e => { if (!e.target.closest('.unit-cell, .card')) send(dest); };
      if (mob) box.addEventListener('click', e => { e.stopPropagation(); send(dest); }, true); }
    field.append(box);
  });
  stage.append(field);
  root.append(stage);
  if (sel && !frame && !over) {
    const bar = make('div', '', 'actions'), mode = (m, label, ok, why) => { const b = make('button', label, pick.mode === m ? 'on' : '', () => { pick = { uid: sel.uid, mode: m }; redraw(); }); b.disabled = !ok; if (!ok) b.title = why; return b; };
    const arenaIds = [0, 1, 2];
    bar.append(make('strong', sel.name), make('button', 'Info', 'info', () => dtShow(sel, view.arenas)),
      mode('attack', 'Attack', foe.board.some(x => can({ type:'attack', uid: sel.uid, target: x.uid })), 'No enemy to attack, or already acted'),
      mode('move', 'Move', arenaIds.some(a => can({ type:'move', uid: sel.uid, arena: a })), 'Cannot move now'),
      mode('defend', 'Defend', can({ type:'defend', uid: sel.uid }), 'Cannot defend now'));
    const core = make('button', mob ? 'Core' : 'Attack Core', '', () => send({ type:'core', uid: sel.uid })); core.disabled = !can({ type:'core', uid: sel.uid });
    if (!core.disabled) { const cp = previewCore(game, { uid: sel.uid }); if (cp) core.textContent = mob ? `Core -${cp.damage}` : `Attack Core (-${cp.damage})`; }
    if (core.disabled) core.title = 'Arena blocked, Core locked, or already acted';
    bar.append(core, make('button', 'Cancel', '', () => { pick = null; redraw(); }));
    const hint = { attack: 'Choose a highlighted enemy.', move: 'Choose a highlighted arena.', defend: sel.perk === 'mend' || sel.defStyle === 'guardian' ? 'Allies that benefit are highlighted. Press one to confirm.' : 'Press the highlighted fighter to confirm.' }[pick.mode] ?? 'Choose an action.';
    bar.append(make('small', hint));
    if (mob && !note) status.textContent = `${sel.name}: ${hint}`;
    host.append(bar);
  } else if (!frame && !over && chosen && pick?.cardId) {
    const pb = make('div', '', 'actions pickbar');
    pb.append(make('button', 'Info', 'info', () => dtShow(chosen, view.arenas)), make('button', 'Cancel', '', () => { pick = null; redraw(); }));
    if (!note) status.textContent = `${chosen.name}: choose an arena to play it.`;
    host.append(pb);
  }
  const hand = make('div', '', 'grid hand');
  hand.style.setProperty('--n', Math.max(5, me.hand.length));
  hand.append(...me.hand.map(c => { const cost = playCost(c); const n = badge(draggable(art(make('button', '', `card ${c.element}${pick?.cardId === c.id ? ' on' : ''}`,
    () => { pick = pick?.cardId === c.id ? null : { cardId: c.id }; redraw(); }), 'characters', c.characterId), { cardId: c.id }), c, cost); n.dataset.cardId = c.id; n.dataset.charId = c.characterId; n.classList.toggle('dim', game.turn === 0 && cost > view.plays); return n; }));
  const endBtn = make('button', over ? (remote ? 'Leave room' : draftBack ? 'New Draft' : 'New match') : remote && game.turn !== 0 ? "Opponent's turn" : 'End turn', 'end', () => {
    if (queue.length) return;
    if (remote) { if (over) remote.leave(); else if (game.turn === 0) remote.send({ type:'end' }); return; }
    if (over) {
      if (draftBack) { const cb = draftBack; const result = game; draftBack = null; riftMode = false; game = undefined; rewarded = false; lastOutcome = null; history = []; endSfxPlayed = false; cb(result); return; }
      game = undefined; rewarded = false; lastOutcome = null; history = []; endSfxPlayed = false;
    } else {
      const mid = apply(game, { type:'end' }); logStep(game, { type:'end' }, mid);
      game = aiTurn(mid, logStep);
      if (!draftBack) btSaveOffline(level, game, history, envSeed);
    }
    pick = null; note = ''; redraw();
  });
  if (remote && !over && game.turn !== 0) endBtn.disabled = true;
  const foot = make('div', '', 'bt-foot');
  foot.append(endBtn);
  if (remote && over && remote.canRematch?.()) {
    const rm = remote.rematchState?.() ?? {};
    const rmBtn = make('button', rm.you ? 'Waiting for rematch…' : rm.opponent ? 'Accept rematch!' : 'Rematch', rm.opponent ? 'main' : 'on', () => remote.rematch());
    rmBtn.disabled = !!rm.you;
    foot.append(rmBtn);
  }
  if (remote && !over) foot.append(make('button', 'Concede', '', () => { if (confirm('Give up this match?')) remote.concede(); }));
  if (!remote && !over) foot.append(make('button', 'Retreat', '', () => {
    if (confirm(draftBack ? 'Leave this draft match and start a new draft?' : 'Leave this stage and return to stage select?')) {
      if (!draftBack) btClearOffline();
      const cb = draftBack; draftBack = null; riftMode = false; game = undefined; pick = null; note = ''; rewarded = false; lastOutcome = null; history = []; endSfxPlayed = false;
      if (cb) cb(null); else redraw();
    }
  }));
  let det = null;
  if (history.length) {
    det = make('details', '', 'battle-log');
    det.append(make('summary', `Battle log (${history.length} recent)`));
    history.forEach(h => det.append(make('p', h.text, h.side ? 'foe' : 'me')));
  }
  if (mob) {
    root.append(dock, make('h2', 'Your hand'), hand, foot);
    if (det) root.append(det);
  } else {
    const bottom = make('div', '', 'bt-bottom');
    const leftWing = make('div', '', 'bt-wing bt-wing-l');
    const rightWing = make('div', '', 'bt-wing bt-wing-r');
    if (det) leftWing.append(det);
    rightWing.append(foot);
    bottom.append(dock, leftWing, hand, rightWing);
    root.append(bottom);
  }
  if (frame) {
    root.querySelectorAll('.field button, .grid button, button.end, .actions button').forEach(b => { b.style.pointerEvents = 'none'; });
    if (!timer) run();
  }
  const skipNow = fxSkipNext;
  fxSkipNext = false;
  fxPlay(root, { view, pick, frame, skip: skipNow });
}
