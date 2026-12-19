import { playCost } from '../engine/config.js';
import { attacks, defenses } from '../engine/styles.js';
import { characters, arenas, perkText, homeText } from '../data/sample.js';
import { cardFace } from './cardface.js';
const dtAnime = { jjk:'Jujutsu Kaisen', aot:'Attack on Titan', bleach:'Bleach', naruto:'Naruto', ds:'Demon Slayer', csm:'Chainsaw Man', sl:'Solo Leveling', gachiakuta:'Gachiakuta', kaiju8:'Kaiju No. 8', mha:'My Hero Academia', frieren:'Frieren: Beyond Journey’s End' };
const dtRole = { Aqua:'Control: balanced HP, tactical ATK — stuns, debuffs & disrupts enemies', Inferno:'Aggressive: highest ATK, lower HP — heavy direct damage & burn', Terra:'Support & Tank: highest HP, lower ATK — shields, heals & buffs allies', Volt:'Speed: light HP, fast ATK — multi-hits, mobility & momentum' };
const dtPassive = { Aqua:'Tidebound: can never be stunned or debuffed (no stun, freeze, bind, burn, poison or ATK loss)', Inferno:'Blaze: attacks on the enemy Core deal +10%', Terra:'Bedrock: takes 15% less damage from enemy attacks', Volt:'Flash: the first move each turn costs no Action and this unit can still act after it' };
const dtEl = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const nm = (c, i, label) => c.names ? `${label}: ${c.names[i]}` : label;
// Puts art/<folder>/<id>.(png|jpg|webp) behind a node. Missing images just don't draw, so the plain card is the placeholder.
export const dtArt = (node, id, folder = 'characters') => {
  const grad = folder === 'characters' ? 'linear-gradient(transparent 62%,#000b)' : 'linear-gradient(transparent 45%,#000c)';
  node.style.backgroundImage = `${grad},` + ['png', 'jpg', 'webp'].map(x => `url(assets/${folder}/${id}.${x})`).join();
  return node;
};
// Buffs and debuffs on a live unit, each with a plain explanation. arenaList is the current match's arenas.
export function dtEffects(u, arenaList = arenas) {
  const out = [], add = (good, name, text) => out.push({ good, name, text });
  const by = k => { const e = u.fx?.[k]; return e ? ` (from ${e.uid === u.uid ? 'itself' : e.name})` : ''; };
  const base = characters.find(c => c.characterId === u.characterId), a = arenaList?.[u.arena];
  if (a && a.anime === u.anime && a.effect) add(true, `Arena: ${a.name}`, a.text.split(': ')[1] ?? a.text);
  // Every buff/debuff says WHO caused it (u.fx is filled by the engine). Anything it could not trace is shown as "other".
  const who = e => (e.uid === u.uid ? 'itself' : e.name);
  const num = n => `${n > 0 ? '+' : ''}${n}`;
  const stat = (k, label, baseVal, cur) => {
    if (baseVal === undefined || cur === baseVal) return;
    let known = 0;
    for (const e of u.fx?.[k] ?? []) { known += e.n; add(e.n > 0, label, `${num(e.n)} ${label.toLowerCase()} from ${who(e)}`); }
    const rest = cur - baseVal - known;
    if (rest) add(rest > 0, label, `${num(rest)} ${label.toLowerCase()} from other sources (stage boost, entry bonus or card ability)`);
  };
  stat('atk', 'Attack', base?.atk, u.atk);
  stat('maxHp', 'Max HP', base?.hp, u.maxHp);
  if (u.defending) add(true, 'Defending', defenses[u.defStyle]?.text ?? 'Takes less damage');
  if (u.perk === 'symbolpeace') add(true, 'Symbol of Peace', 'Reduces enemy Core damage by 10');
  if (u.fajin) add(true, 'Fa Jin Charged', 'Next Smash deals +18 damage with no recoil');
  if (u.cluster) add(true, 'Cluster Ready', 'Next attack triggers a Cluster explosion');
  if (u.atkStyle === 'leafcombo') add(true, 'Combo', `${u.comboOn ? u.combo ?? 0 : 0} hits in a row: +${5 * Math.min(3, u.comboOn ? u.combo ?? 0 : 0)} on the same target`);
  if (u.perk === 'eightgates') add(true, 'Training', `+${2 * (u.trained ?? 0)} attack so far${u.gateOpen ? '; Inner Gate opened (+10)' : ''}`);
  if (u.atkStyle === 'prominence') add(true, 'Heat', `${u.heat ?? 0}/3: +${3 * (u.heat ?? 0)} attack${(u.heat ?? 0) >= 3 ? ' — next attack is Prominence Burn' : ''}`);
  if (u.perk === 'bodyfragments') add(true, u.shattered ? 'Body shattered' : 'Body intact', u.shattered ? 'His one-time burst is used: the next fall is real' : 'The first time he would fall he bursts into Flesh Fragments instead');
  if (u.defStyle === 'adaptation') add(true, 'Adaptation', `${u.adapt ?? 0}/5 hits learned: -${3 * (u.adapt ?? 0)} damage on the next defended hit`);
  if (u.perk === 'manasuppression') add(true, 'Mana stored', `${u.mana ?? 0}/3: her next attack releases it for +${5 * (u.mana ?? 0)} damage`);
  if (u.atkStyle === 'spellcycle') add(true, 'Next spell', ['Zoltraak (pierces defense)', 'Judradjim (+8, paralyzes)', 'Vollzanbel (burn, strips guard, -6 max HP)'][u.spell ?? 0]);
  if (u.perk === 'overtime') add(true, 'Overtime', (u.hours ?? 0) >= 3 ? 'Clocked in: +12 damage on attacks, heals 6 each turn' : `${u.hours ?? 0}/3 turns worked before overtime starts`);
  if (u.perk === 'partyfront') add(true, u.braved ? 'Courage found' : 'Trembling', u.braved ? 'He stopped shaking: +10 attack for good' : 'Below half HP he stops shaking and gains +10 attack');
  if (u.meteor != null) add(true, 'Meteor', `falls on arena ${u.meteor + 1} at the start of his next turn`);
  if (u.perk === 'lovepangs') add(true, 'Love', `${u.love ?? 0}/4: next attack +${4 * (u.love ?? 0)} damage and heals allies here ${4 * (u.love ?? 0)}`);
  if (u.perk === 'jackpot') add(true, (u.jackpot ?? 0) > 0 ? 'JACKPOT' : 'Reels', (u.jackpot ?? 0) > 0 ? `${u.jackpot} turn(s) left: +10 attack, heals 12 each turn, cannot fall` : `${u.spins ?? 0}/4 Spins: +${3 * Math.min(3, u.spins ?? 0)} damage on attacks`);
  if (u.perk === 'eldestbrother') add(true, 'Grief', `${u.grief ?? 0}/3: +${8 * (u.grief ?? 0)} attack from fallen family (Eso, Kechizu, Yuji)`);
  if (u.perk === 'bankai') add(true, u.bankai ? 'Bankai released' : 'Bankai sealed', u.bankai ? 'Senbonzakura Kageyoshi is out: +10 attack for good' : 'Below half HP at the start of his turn he releases Bankai (+10 attack, enemies here lose 4 attack)');
  if (u.perk === 'survivor') add(true, u.fled ? 'Already fled' : 'Run Away ready', u.fled ? 'She used her escape: the next fatal blow is real' : 'The first fatal blow makes her flee to another arena with 12 HP');
  if (u.perk === 'lastquincy') add(true, u.unleashed ? 'Holding back no more' : 'Holding back', u.unleashed ? 'The Last Quincy is at full power: +6 attack for good' : 'Below half HP he stops holding back and gains +6 attack');
  if (u.perk === 'leader') add(true, 'Squad morale', `${u.lead ?? 0}/3: with 2+ allies beside him, every ally here gains +2 attack each turn`);
  if (u.atkStyle === 'armory') add(true, 'Next weapon', ['Inverted Spear of Heaven (ignores defense, cancels shield)', 'Playful Cloud (+6, sweeps another enemy for 8)', 'Chain of a Thousand Miles (binds, -5 attack)'][u.weapon ?? 0]);
  if (u.perk === 'sorcererkiller' && u.ambush) add(true, 'Ambush ready', 'His first attack deals +12 damage');
  if (u.souls > 0) add(false, 'Reshaped soul', `${u.souls}/3 touches from Mahito: the third twists the body for 30`);
  if (u.disguise) add(true, 'Transformed', `Wearing the face of ${u.disguise}`);
  if (u.blood) add(true, 'Tasted blood', `Becomes ${u.blood.name} at the start of her turn`);
  if (u.decay > 0) add(false, 'Decay', `${u.decay}/3 stacks: takes ${5 * u.decay} next turn and spreads to another fighter here`);
  if (u.kunai) add(false, 'Flying Thunder God kunai', 'Minato can appear beside it and strike from any arena');
  if (u.spear > 0) add(false, 'Thunder Spear', `Explodes at the start of its next turn: ${u.spear} to it, ${Math.ceil(u.spear / 2)} to every other fighter in its arena`);
  if (u.perk === 'researcher') add(true, 'Studied', `${(u.studied ?? []).length} enemies studied: +6 damage when she hits one of them again`);
  if (u.perk === 'whitetiger') add(true, u.roared ? 'Tiger roared' : 'White Tiger', u.roared ? 'The tiger fell and Baek roared: +10 attack for good' : 'If the White Tiger falls, Baek gains +10 attack and heals 15');
  if (u.perk === 'blackflash') add(true, (u.flow ?? 0) >= 2 ? 'BLACK FLASH ready' : 'Flow', (u.flow ?? 0) >= 2 ? 'His next strike is a Black Flash: +100% damage' : `${u.flow ?? 0}/2 Flow: at 2 his next strike is a Black Flash${u.flashes ? ` (${u.flashes} chained so far)` : ''}`);
  if (u.perk === 'ackerman') add(true, (u.rage ?? 0) ? 'Ackerman rage' : u.awakened ? 'Awakened' : 'Protective', `${u.rage ?? 0}/3 rage: +${6 * (u.rage ?? 0)} damage on her next attack${u.awakened ? '; the Awakening is already spent' : ''}`);
  if (u.nails > 0) add(false, 'Nails', `${u.nails}/3 Nails: +${4 * u.nails} damage from Nobara, ${5 * u.nails} echo when she hits another target${u.nails >= 3 ? '; Hairpin is ready' : ''}`);
  if (u.perk === 'heavenly') add(true, u.awakened ? 'Heavenly Restriction' : 'Restriction dormant', u.awakened ? 'Awakened: blows ignore defense and moving costs no Action' : 'Below half HP, or when a comrade falls beside her, it awakens (+16 attack)');
  if (u.perk === 'chainsawcord') add(true, u.cm ? 'Chainsaw Man' : 'Human', `${u.cm ? 'Bleeds 4 HP each turn unless he killed last turn' : 'Below half HP he pulls the cord'}${u.pochita ? '; Pochita’s heart already used' : '; Pochita’s heart can revive him once'}`);
  if (u.dominated) add(false, 'Dominated', 'Makima controls it: if it falls she raises it as a puppet');
  if (u.stored > 0) add(true, 'Stored energy', `${u.stored}/24: released as extra damage on her next axe swing`);
  if (u.cursed > 0) add(false, 'Cursed', `Takes ${u.cursed} at the start of its next turn`);
  if (u.delayed > 0) add(false, 'Delayed impact', `Divergent Fist lands again for ${u.delayed} at the start of its next turn`);
  if (u.perk === 'controldevil' && u.reborn) add(true, 'Reborn', 'Her immortality is spent: the next fall is real');
  if (u.fireTurn) add(true, 'Fire Stance', 'Next turn unleashes flames and scorches enemies');
  if (u.element === 'Terra') add(true, 'Bedrock', 'Takes 15% less damage from attacks');
  if (u.element === 'Volt' && !u.voltMoves) add(true, 'Flash ready', 'Can move once for free this turn');
  if (u.stunned) add(false, 'Stunned', 'Skips its next turn' + by('stunned'));
  if (u.noDefend) add(false, 'Frozen', 'Cannot defend this turn' + by('noDefend'));
  if (u.burn > 0) add(false, 'Burning', `Takes 5 at the start of its next ${u.burn} turn(s)` + by('burn'));
  if (u.poison > 0) add(false, 'Poisoned', `${u.poison} stack(s): takes ${3 * u.poison} at the start of its next turn, then one stack fades` + by('poison'));
  if (u.rooted > 0) add(false, 'Bound', 'Cannot move or attack the Core' + by('rooted'));
  if (u.sandUp && !u.defending) add(true, 'Sand shield', 'The next hit on it is halved' + by('sandUp'));
  if (u.dazed) add(false, 'Dazed', 'Its attack was halved by an illusion' + by('dazed'));
  if (u.nailed) add(false, 'Nailed', 'Takes 5 extra damage from attacks' + by('nailed'));
  if (u.used) add(null, 'Acted', 'Already used its Action this turn');
  return out;
}
// Full character sheet. Works for catalog characters and for live units (shows current / max HP).
export function dtPanel(c, arenaList) {
  const box = dtEl('div', '', `dt ${c.element} ${c.rarity}`), stats = dtEl('div', '', 'dt-stats');
  for (const [k, v] of [['HP', c.maxHp ? `${c.hp} / ${c.maxHp}` : c.hp], ['ATK', c.atk], ['Rarity', c.rarity], ['Card plays', playCost(c)], ['Element', c.element]]) {
    const s = dtEl('div'); s.append(dtEl('small', k), dtEl('b', v)); stats.append(s); }
  const row = (title, text, why) => { const r = dtEl('div', '', 'dt-row'); r.append(dtEl('h4', title), dtEl('p', text)); if (why) r.append(Object.assign(dtEl('p', 'Why: ' + why), { style: 'font-style:italic;opacity:.75;font-size:.85em' })); return r; };
  const home = arenas.find(a => a.anime === c.anime);
  const pic = dtEl('div', '', 'dt-art'); pic.style.display = 'none';
  for (const x of ['png', 'jpg', 'webp']) { const im = new Image(); im.onload = () => { pic.style.backgroundImage = `url(${im.src})`; pic.style.display = 'block'; }; im.src = `assets/characters/${c.characterId}.${x}`; }
  const head = dtEl('div', '', 'dt-head');
  const headInfo = dtEl('div', '', 'dt-head-info');
  headInfo.append(dtEl('h3', c.name), dtEl('small', dtAnime[c.anime] ?? c.anime), stats);
  head.append(pic, headInfo);
  box.append(head, row('Role', dtRole[c.element]), row('Element passive', dtPassive[c.element]),
    row(nm(c, 0, 'Attack'), c.atkStyle ? attacks[c.atkStyle].text : 'Not set yet', c.why?.[0]),
    row(nm(c, 1, 'Defense'), c.defStyle ? defenses[c.defStyle].text : 'Not set yet', c.why?.[1]),
    row(nm(c, 2, 'Signature'), c.perk ? perkText[c.perk] : 'Not set yet', c.why?.[2]),
    row(nm(c, 3, 'Own-arena ability'), c.home ? homeText(c.home).replace('Home: ', '') + (home ? ` (only in ${home.name})` : '') : 'Not set yet', c.why?.[3]));
  if (home) box.append(row(`Arena effect: ${home.name} (all ${dtAnime[c.anime] ?? c.anime} fighters)`, home.text));
  if (c.uid !== undefined) {
    const list = dtEffects(c, arenaList), fx = dtEl('div', '', 'dt-row dt-fx');
    fx.append(dtEl('h4', 'Active effects'));
    if (!list.length) fx.append(dtEl('p', 'None right now'));
    for (const e of list) { const p = dtEl('p', '', e.good === null ? 'neutral' : e.good ? 'buff' : 'debuff'); p.append(dtEl('b', `${e.good === null ? '•' : e.good ? '▲' : '▼'} ${e.name}: `), e.text); fx.append(p); }
    box.append(fx);
  }
  return box;
}
export function dtShow(c, arenaList) {
  const bg = dtEl('div', '', 'dt-modal'), close = () => { bg.remove(); removeEventListener('keydown', esc); };
  const esc = e => e.key === 'Escape' && close();
  const panel = dtPanel(c, arenaList), x = dtEl('button', 'Close', 'dt-close'); x.onclick = close; panel.append(x);
  bg.onclick = e => e.target === bg && close(); addEventListener('keydown', esc);
  bg.append(panel); document.body.append(bg); x.focus();
}
// A card that opens its sheet when pressed.
export function dtCard(c) {
  const d = dtEl('button', '', `card ${c.element} ${c.rarity}`);
  cardFace(d, c);
  d.onclick = () => dtShow(c); return dtArt(d, c.characterId);
}
