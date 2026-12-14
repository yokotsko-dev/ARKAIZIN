// Finds per-character voice lines in ../my-audio (or assets/audio) for: enter, attack, defend.
// Supports both flat files (yuji_attack.mp3, Yuji Itadori - enter.wav) and subfolders (yuji/attack.mp3).
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { characters } from '../src/data/sample.js';

const audioExt = /\.(mp3|wav|ogg|m4a|aac|opus|webm|flac)$/i;
const clean = s => s.toLowerCase().replace(/\(\d+\)/g, '').replace(/[^a-z0-9]/g, '');

function charAliases() {
  const map = new Map(), exact = new Map();
  for (const { characterId: id, name } of characters) {
    exact.set(clean(id), id);
    exact.set(clean(name), id);
    for (const word of name.split(' ')) {
      const k = clean(word);
      if (k) map.set(k, map.has(k) ? null : id);
    }
  }
  return new Map([...map, ...exact]);
}
const aliases = charAliases();

const ACTION_MAP = {
  enter: 'enter', play: 'enter', intro: 'enter', summon: 'enter', entry: 'enter', spawn: 'enter',
  attack: 'attack', atk: 'attack', hit: 'attack', strike: 'attack',
  defend: 'defend', def: 'defend', guard: 'defend', block: 'defend',
};
const ACTIONS = ['enter', 'attack', 'defend'];

function matchVoice(relPath, fileName) {
  const stem = fileName.replace(audioExt, '');
  const parts = relPath.split(sep).filter(Boolean);
  const tokens = stem.split(/[\s_-]+/).filter(Boolean);

  // Case 1: subfolder named after character (e.g., characters/yuji/attack.mp3 or Yuji Itadori/enter.wav)
  if (parts.length >= 2) {
    for (let i = parts.length - 2; i >= 0; i--) {
      const charId = aliases.get(clean(parts[i]));
      if (charId) {
        const act = ACTION_MAP[clean(stem)] ?? tokens.map(t => ACTION_MAP[clean(t)]).find(Boolean);
        if (act) return { charId, action: act };
      }
    }
  }

  // Case 2: flat filename containing character + action (e.g., yuji_attack.mp3 or "Yuji Itadori - enter.wav")
  if (tokens.length >= 2) {
    for (let i = tokens.length - 1; i >= 0; i--) {
      const act = ACTION_MAP[clean(tokens[i])];
      if (!act) continue;
      const charPart = clean(tokens.filter((_, j) => j !== i).join(''));
      const charId = aliases.get(charPart);
      if (charId) return { charId, action: act };
    }
  }
  return null;
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(entries.map(e => (e.isDirectory()
    ? walk(join(dir, e.name))
    : audioExt.test(e.name) ? [{ name: e.name, path: join(dir, e.name) }] : [])));
  return found.flat();
}

export async function audioFolders(root) {
  const out = [];
  for (const base of [join(root, '..'), root, join(root, '..', '..')]) {
    for (const e of await readdir(base, { withFileTypes: true }).catch(() => []))
      if (e.isDirectory() && clean(e.name) === 'myaudio') out.push(join(base, e.name));
  }
  return [...out, join(root, 'assets', 'audio')];
}

export async function scanAudio(root) {
  const result = { folders: await audioFolders(root), voices: {}, unmatched: [] };
  for (const folder of result.folders) {
    for (const file of await walk(folder)) {
      const rel = relative(folder, file.path);
      const m = matchVoice(rel, file.name);
      if (m) {
        result.voices[m.charId] ??= {};
        result.voices[m.charId][m.action] ??= file.path;
      } else {
        result.unmatched.push(file.path);
      }
    }
  }
  return result;
}

export function audioMapUrls(scan) {
  const map = {};
  for (const [id, acts] of Object.entries(scan.voices)) {
    map[id] = {};
    for (const act of ACTIONS) {
      if (acts[act]) {
        const ext = acts[act].match(audioExt)?.[1]?.toLowerCase() ?? 'mp3';
        map[id][act] = `/assets/audio/characters/${id}/${act}.${ext}`;
      }
    }
  }
  return map;
}
