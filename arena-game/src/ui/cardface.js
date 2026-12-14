// Card face v3: richer layered foil/bevel frames, elemental aura, sleek name ribbon, and rarity crests.
// Still keeps stat numbers & rarity text on the detail sheet (ui/detail.js).
const CF_ICON = {
  Aqua: '<svg viewBox="0 0 24 24"><path d="M12 2C12 2 5 10 5 15a7 7 0 0014 0C19 10 12 2 12 2z"/></svg>',
  Inferno: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-4 2-7 1 1 2 2 2 3 0-3 1-5 2-8z"/></svg>',
  Terra: '<svg viewBox="0 0 24 24"><path d="M2 20L9 7l4 6 3-4 6 11z"/></svg>',
  Volt: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h6l-1 8 9-12h-6z"/></svg>',
};
const CF_GEMS = { R: 1, SR: 2, SSR: 3 };
const cfMk = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };

export function cardFace(node, c, opts = {}) {
  node.textContent = '';
  node.classList.add('v2', 'v3', c.element, c.rarity);
  node.append(cfMk('i', 'pat'), cfMk('i', 'aura'), cfMk('i', 'fr'));
  if (c.rarity !== 'R') {
    for (let i = 0; i < 4; i++) node.append(cfMk('i', `cn cn${i}`, c.rarity === 'SSR' ? '&#10022;' : '&#9670;'));
  }
  node.append(cfMk('i', 'emb', CF_ICON[c.element]));
  const gems = cfMk('i', 'gems');
  if (c.rarity === 'SSR') gems.append(cfMk('em', 'crown', '&#9819;'));
  for (let i = 0; i < CF_GEMS[c.rarity]; i++) gems.append(cfMk('b', ''));
  node.append(gems);

  if (!opts.minimal) {
    const plate = cfMk('div', 'plate');
    const nm = document.createElement('strong');
    nm.textContent = c.name;
    plate.append(nm);
    if (opts.hp) {
      const h = cfMk('span', 'hp'), f = cfMk('i', '');
      f.style.width = Math.max(0, Math.min(100, opts.hp.hp / opts.hp.maxHp * 100)) + '%';
      h.append(f);
      plate.append(h);
    }
    node.append(plate);
  }

  if (opts.cost) {
    const cost = cfMk('span', 'cost-pip', `${opts.cost}\u2605`);
    cost.title = `Costs ${opts.cost} card play${opts.cost > 1 ? 's' : ''}`;
    node.append(cost);
  }
  return node;
}
