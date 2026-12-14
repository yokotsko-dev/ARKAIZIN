// Finds the owner's images by forgiving names, so "Yuji Itadori.PNG" or "yuji.png.jpg" both work.
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { characters, arenas } from '../src/data/sample.js';

const image = /\.(png|jpe?g|jfif|webp|gif|avif)$/i;
const clean = s => s.toLowerCase().replace(/\(\d+\)/g, '').replace(/[^a-z0-9]/g, '');
const stem = file => { while (image.test(file)) file = file.replace(image, ''); return clean(file); };

function aliases(list) {
  const map = new Map(), exact = new Map();
  for (const { id, name } of list) {
    exact.set(clean(id), id); exact.set(clean(name), id);
    for (const word of name.split(' ')) map.set(clean(word), map.has(clean(word)) ? null : id); // shared words are ambiguous
  }
  return new Map([...map, ...exact]);
}
const names = {
  characters: aliases(characters.map(c => ({ id: c.characterId, name: c.name }))),
  arenas: aliases(arenas),
};

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(entries.map(e => e.isDirectory() ? walk(join(dir, e.name)) : image.test(e.name) ? [{ name: e.name, path: join(dir, e.name) }] : []));
  return found.flat();
}
// "my-art", "my art", "My_Art"... beside the game folder or inside it.
export async function artFolders(root) {
  const out = [];
  for (const base of [join(root, '..'), root, join(root, '..', '..')]) {
    for (const e of await readdir(base, { withFileTypes: true }).catch(() => []))
      if (e.isDirectory() && clean(e.name) === 'myart') out.push(join(base, e.name));
  }
  return [...out, join(root, 'assets')];
}
export async function scanArt(root) {
  const result = { folders: await artFolders(root), characters: {}, arenas: {}, unmatched: [] };
  for (const folder of result.folders) for (const file of await walk(folder)) {
    const key = stem(file.name);
    const kind = ['characters', 'arenas'].find(k => names[k].get(key));
    if (kind) result[kind][names[kind].get(key)] ??= file.path;
    else result.unmatched.push(file.path);
  }
  return result;
}
