// ARKAZIN admin: three simple tabs.
//   1) الشخصيات  – per character: visible? in Standard banner? in Shop? on sale?  (one Save button)
//   2) البانرات   – create / schedule / edit / hide / delete Featured & Elemental banners
//   3) متقدم     – drop rates, goals, change log
// Everything is saved through POST /api/admin/gacha-config (the server re-validates every rule).
import { syncAdminConfig, syncAdminGachaConfig } from './save.js';
import { now } from './clock.js';

const DAY = 86400000;
const NEED = { featured: { SSR: 2, SR: 6, R: 4 }, elemental: { SSR: 3, SR: 5, R: 4 } };
const RARITIES = ['SSR', 'SR', 'R'];
const ELEMENTS = ['Aqua', 'Inferno', 'Terra', 'Volt'];

// ---------- tiny helpers ----------
const h = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n[k] = v;
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return n;
};
const pad = n => String(n).padStart(2, '0');
// <input type="datetime-local"> works in the admin's LOCAL time, so convert locally (not via toISOString/UTC).
const toInput = ms => { if (!Number.isFinite(ms)) return ''; const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fromInput = v => (v ? new Date(v).getTime() : NaN);
const fmt = ms => new Date(ms).toLocaleString('ar-EG-u-nu-latn', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const portrait = (id, name) => {
  const img = h('img', { class: 'admin-portrait', src: `/assets/characters/${id}.jpg`, alt: name, loading: 'lazy' });
  // No art file yet: show the initials instead of a broken-image icon.
  img.onerror = () => { const ph = h('span', { class: `${img.className} missing`, title: img.title, text: name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() }); img.replaceWith(ph); };
  return img;
};
const byRarity = (a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || a.name.localeCompare(b.name);
const metaDefaults = { limitedEligible: true, limitedExclusive: false, shardShopEligible: true, onSale: false, releaseStatus: 'released', releaseAt: null };
const countBy = list => Object.fromEntries(RARITIES.map(r => [r, list.filter(c => c.rarity === r).length]));

let toastTimer = null;
function toast(root, text, kind = 'good') {
  let box = root.querySelector(':scope > .adm-toast');
  if (!box) { box = h('div', { class: 'adm-toast', role: 'status' }); root.append(box); }
  box.textContent = text; box.className = `adm-toast show ${kind === 'err' ? 'bad' : 'good'}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('show'), kind === 'err' ? 9000 : 3500);
}
// Server errors are in English; translate the ones an admin can realistically hit.
const SERVER_ERRORS = [
  [/Published Featured banners cannot overlap/, 'فيه بانر مميز منشور تاني في نفس الوقت. غيّر المواعيد بحيث مايتداخلوش.'],
  [/Published Elemental banners cannot overlap/, 'فيه بانر عنصري منشور تاني في نفس الوقت. غيّر المواعيد بحيث مايتداخلوش.'],
  [/Standard Gate must include/, 'البانر العادي لازم فيه على الأقل شخصية SSR وشخصية SR وشخصية R.'],
  [/Update or unpublish upcoming Elemental/, 'في بانر عنصري جاي فيه شخصية انت بتشيلها من البانر العادي. عدّل البانر الأول.'],
  [/Elemental Gate may only use Standard/, 'البانر العنصري ينفع بس بشخصيات من البانر العادي ونفس العنصر.'],
  [/Admin access required/, 'الحساب ده مش أدمن. سجّل دخول بحساب الأدمن.'],
];
const explain = e => { const m = String(e?.message ?? e); return SERVER_ERRORS.find(([re]) => re.test(m))?.[1] ?? m; };

export async function adminScreen(root) {
  root.className = 'adm'; root.dir = 'rtl';
  root.replaceChildren(h('p', { class: 'note', text: 'جاري التحميل…' }));
  let data;
  try { data = await syncAdminConfig(); } catch (e) { root.replaceChildren(h('p', { class: 'note', text: explain(e) })); return; }

  const S = { chars: data.characters, config: data.config, audit: data.audit ?? [], banners: [] };
  S.byId = new Map(S.chars.map(c => [c.characterId, c]));
  const listeners = [];
  const metaOf = id => ({ ...metaDefaults, ...(S.config.characterMeta?.[id] ?? {}) });
  const allBanners = () => [
    ...(S.config.featuredBanners ?? []).map(b => ({ ...b, type: 'featured' })),
    ...(S.config.elementalBanners ?? []).map(b => ({ ...b, type: 'elemental' })),
  ];
  const save = async patch => {
    const r = await syncAdminGachaConfig(patch);
    S.config = r.config; listeners.forEach(f => f());
    return r;
  };

  const charactersTab = buildCharactersTab(S, save, root, listeners, metaOf, allBanners);
  const bannersTab = buildBannersTab(S, save, root, listeners, metaOf, allBanners);
  const advancedTab = buildAdvancedTab(S, save, root, listeners);

  const panels = [['الشخصيات', charactersTab], ['البانرات', bannersTab], ['متقدم', advancedTab]];
  const tabs = h('div', { class: 'admin-tabs adm-tabs', role: 'tablist' }), body = h('div', { class: 'admin-content' });
  const activate = i => {
    [...body.children].forEach((n, k) => { n.hidden = k !== i; });
    [...tabs.children].forEach((n, k) => { n.classList.toggle('active', k === i); n.setAttribute('aria-selected', String(k === i)); });
  };
  panels.forEach(([name, panel], i) => { tabs.append(h('button', { type: 'button', class: 'admin-tab', role: 'tab', text: name, onclick: () => activate(i) })); body.append(panel); });
  bannersTab.goTo = () => activate(1);
  root.replaceChildren(
    h('section', { class: 'banner adm-head' },
      h('h2', { text: 'لوحة التحكم' }),
      h('p', { class: 'note', text: 'الشخصيات: مين ظاهر وفين وبكام. البانرات: امتى ينزل وفيه مين. أي تغيير ماينفذش غير لما تدوس "حفظ".' }),
      h('div', { class: 'adm-actions' },
        h('button', { type: 'button', class: 'main', text: '🎬 Animation Studio (استوديو اختبار الأنيميشن)', onclick: () => { location.hash = '#studio'; } }))),
    tabs, body);
  activate(0);
}

// =====================================================================
// 1) CHARACTERS
// =====================================================================
function buildCharactersTab(S, save, root, listeners, metaOf, allBanners) {
  const { chars } = S;
  const panel = h('section', { class: 'admin-panel' });
  const edits = new Map();                                   // id -> partial state that differs from saved
  const saleEdit = {};                                       // unsaved changes of the sale box
  const tiles = new Map();
  const view = { q: '', anime: 'all', rar: 'all', elem: 'all', status: 'all' };

  const baseOf = id => {
    const m = metaOf(id), t = now();
    let vis = 'now', at = null;
    if (m.releaseStatus === 'unreleased') vis = 'hidden';
    else if (m.releaseStatus === 'upcoming' && !(m.releaseAt <= t)) { vis = 'later'; at = m.releaseAt; }
    return { vis, at, standard: (S.config.standardIds ?? []).includes(id), shop: m.shardShopEligible !== false, sale: !!m.onSale };
  };
  const stateOf = id => ({ ...baseOf(id), ...(edits.get(id) ?? {}) });
  const saleBase = () => ({ percent: S.config.shopSale?.percent ?? 25, endsAt: S.config.shopSale?.endsAt ?? null });
  const saleNow = () => ({ ...saleBase(), ...saleEdit });
  const saleDirty = () => { const a = saleBase(), b = saleNow(); return a.percent !== b.percent || (a.endsAt ?? null) !== (b.endsAt ?? null); };
  const sameState = (a, b) => a.vis === b.vis && (a.at ?? null) === (b.at ?? null) && a.standard === b.standard && a.shop === b.shop && a.sale === b.sale;
  const dirtyCount = () => edits.size + (saleDirty() ? 1 : 0);

  const set = (id, patch) => {
    const next = { ...stateOf(id), ...patch };
    if (next.sale && !next.shop) next.shop = true;           // a discount only makes sense for something that is in the shop
    if (!next.shop) next.sale = false;
    if (sameState(next, baseOf(id))) edits.delete(id); else edits.set(id, next);
    refreshTile(id); refreshBar();
  };

  // ----- sale box -----
  const pct = h('input', { type: 'number', min: '1', max: '90', step: '1', class: 'adm-num' });
  const saleEnd = h('input', { type: 'datetime-local' });
  const saleInfo = h('span', { class: 'note' });
  pct.oninput = () => { saleEdit.percent = Number(pct.value); if (saleEdit.percent === saleBase().percent) delete saleEdit.percent; refreshAll(); };
  saleEnd.onchange = () => { const v = fromInput(saleEnd.value); saleEdit.endsAt = Number.isFinite(v) ? v : null; if ((saleEdit.endsAt ?? null) === (saleBase().endsAt ?? null)) delete saleEdit.endsAt; refreshBar(); };
  const saleBox = h('div', { class: 'banner adm-sale' },
    h('h3', { text: '🏷 الخصم في الشوب' }),
    h('p', { class: 'note', text: 'اختار نسبة الخصم هنا مرة واحدة، وبعدين اختار الشخصيات اللي عليها خصم من زرار "خصم" في كل شخصية.' }),
    h('div', { class: 'adm-row' },
      h('label', { class: 'adm-field' }, h('small', { text: 'نسبة الخصم %' }), pct),
      h('label', { class: 'adm-field' }, h('small', { text: 'الخصم ينتهي (سيبه فاضي = مفتوح لحد ما تلغيه)' }),
        h('span', { class: 'adm-inline' }, saleEnd,
          h('button', { type: 'button', class: 'adm-mini', text: 'مسح', onclick: () => { saleEnd.value = ''; saleEdit.endsAt = null; if ((saleBase().endsAt ?? null) === null) delete saleEdit.endsAt; refreshBar(); } }))),
      saleInfo));
  const legacyBox = h('div', { class: 'adm-legacy', hidden: true });

  // ----- filters -----
  const mkSelect = (key, opts) => { const s = h('select', { onchange: () => { view[key] = s.value; drawGrid(); } }, opts.map(([v, l]) => h('option', { value: v, text: l }))); return s; };
  const search = h('input', { type: 'search', placeholder: 'دوّر باسم الشخصية…', oninput: () => { view.q = search.value; drawGrid(); } });
  const animeSel = mkSelect('anime', [['all', 'كل الأنميات'], ...[...new Set(chars.map(c => c.anime))].sort().map(a => [a, a])]);
  const rarSel = mkSelect('rar', [['all', 'كل الندرات'], ...RARITIES.map(r => [r, r])]);
  const elemSel = mkSelect('elem', [['all', 'كل العناصر'], ...ELEMENTS.map(e => [e, e])]);
  const statusSel = mkSelect('status', [['all', 'الكل'], ['visible', 'ظاهرة للاعبين'], ['hidden', 'مخفية / هتظهر بعدين'], ['standard', 'في البانر العادي'], ['notStandard', 'مش في البانر العادي'], ['shop', 'في الشوب'], ['notShop', 'مش في الشوب'], ['sale', 'عليها خصم'], ['changed', 'اتعدلت ومحفظتش']]);
  const filters = h('div', { class: 'filter-bar adm-filters' }, search, statusSel, animeSel, rarSel, elemSel);

  const shown = () => {
    const q = view.q.trim().toLowerCase();
    return chars.filter(c => {
      const s = stateOf(c.characterId);
      if (q && !`${c.name} ${c.anime} ${c.characterId}`.toLowerCase().includes(q)) return false;
      if (view.anime !== 'all' && c.anime !== view.anime) return false;
      if (view.rar !== 'all' && c.rarity !== view.rar) return false;
      if (view.elem !== 'all' && c.element !== view.elem) return false;
      switch (view.status) {
        case 'visible': return s.vis === 'now';
        case 'hidden': return s.vis !== 'now';
        case 'standard': return s.standard;
        case 'notStandard': return !s.standard;
        case 'shop': return s.shop;
        case 'notShop': return !s.shop;
        case 'sale': return s.sale;
        case 'changed': return edits.has(c.characterId);
        default: return true;
      }
    });
  };

  // ----- bulk actions on whatever is currently shown -----
  const bulkInfo = h('p', { class: 'note adm-bulkinfo' });
  const bulkBtn = (label, patch, cls = '') => h('button', { type: 'button', class: `adm-mini ${cls}`, text: label, onclick: () => { const list = shown(); list.forEach(c => set(c.characterId, patch)); bulkInfo.textContent = `اتطبق على ${list.length} شخصية.`; } });
  const bulk = h('details', { class: 'adm-bulk' },
    h('summary', { text: 'تعديل مجموعة شخصيات مرة واحدة (على اللي معروض دلوقتي)' }),
    h('p', { class: 'note', text: 'فلتر الأول (مثلاً أنمي معين أو ندرة معينة) وبعدين دوس على زرار.' }),
    h('div', { class: 'adm-bulkrow' }, h('b', { text: 'البانر العادي:' }), bulkBtn('➕ ضيف الكل', { standard: true }), bulkBtn('➖ شيل الكل', { standard: false })),
    h('div', { class: 'adm-bulkrow' }, h('b', { text: 'الظهور:' }), bulkBtn('👁 أظهر الكل', { vis: 'now', at: null }), bulkBtn('🔒 اخفي الكل', { vis: 'hidden', at: null })),
    h('div', { class: 'adm-bulkrow' }, h('b', { text: 'الشوب:' }), bulkBtn('🛒 ضيف الكل', { shop: true }), bulkBtn('🚫 شيل الكل', { shop: false }), bulkBtn('🏷 خصم للكل', { sale: true }), bulkBtn('إلغاء الخصم', { sale: false })),
    bulkInfo);

  // ----- summary chips + save bar -----
  const summary = h('div', { class: 'adm-chips' });
  const barText = h('span', { class: 'adm-bartext' }), barMsg = h('span', { class: 'adm-barmsg' });
  const saveBtn = h('button', { type: 'button', class: 'main', text: 'حفظ التعديلات' });
  const undoBtn = h('button', { type: 'button', text: 'تراجع عن الكل', onclick: () => { edits.clear(); Object.keys(saleEdit).forEach(k => delete saleEdit[k]); drawAll(); } });
  const bar = h('div', { class: 'qs-savebar adm-savebar' }, h('div', { class: 'adm-barinfo' }, barText, barMsg), h('div', { class: 'adm-barbtns' }, undoBtn, saveBtn));

  const refreshBar = () => {
    const n = dirtyCount(), t = now();
    barText.textContent = n ? `● فيه ${n} تعديل لسه ماتحفظش` : '✔ كل حاجة محفوظة';
    barText.className = `adm-bartext ${n ? 'dirty' : 'clean'}`;
    saveBtn.disabled = !n; undoBtn.disabled = !n;
    const states = chars.map(c => stateOf(c.characterId));
    const std = chars.filter(c => stateOf(c.characterId).standard);
    const c = countBy(std);
    summary.replaceChildren(
      h('span', { class: 'qs-count total', text: `ظاهرة ${states.filter(s => s.vis === 'now').length} · مخفية ${states.filter(s => s.vis !== 'now').length}` }),
      h('span', { class: 'qs-count total', text: `البانر العادي: SSR ${c.SSR} · SR ${c.SR} · R ${c.R}` }),
      h('span', { class: 'qs-count total', text: `الشوب ${states.filter(s => s.shop).length} · عليها خصم ${states.filter(s => s.sale).length}` }));
    const sd = saleNow(), saleOn = states.filter(s => s.sale).length;
    saleInfo.textContent = saleOn ? (sd.endsAt && sd.endsAt <= t ? '⚠ ميعاد انتهاء الخصم عدّى، غيّره.' : `${saleOn} شخصية عليها خصم ${sd.percent}%.`) : 'مفيش شخصيات عليها خصم حاليًا.';
  };

  // ----- one character tile -----
  const sw = (label, on, onToggle, extra = '') => h('button', { type: 'button', role: 'switch', 'aria-checked': String(on), class: `adm-sw ${on ? 'on' : 'off'} ${extra}`, onclick: onToggle },
    h('span', { class: 'adm-swlabel', text: label }), h('b', { text: on ? 'نعم' : 'لا' }));
  const buildTile = c => {
    const id = c.characterId, s = stateOf(id), changed = edits.has(id);
    const visSel = h('select', { class: 'adm-vis', 'aria-label': 'الظهور للاعبين', onchange: () => set(id, visSel.value === 'later' ? { vis: 'later', at: stateOf(id).at ?? now() + DAY } : { vis: visSel.value, at: null }) },
      h('option', { value: 'now', text: '👁 ظاهرة للاعبين' }), h('option', { value: 'hidden', text: '🔒 مخفية' }), h('option', { value: 'later', text: '⏰ تظهر في موعد…' }));
    visSel.value = s.vis;
    const when = s.vis === 'later' ? h('input', { type: 'datetime-local', class: 'adm-when', value: toInput(s.at), onchange: e => { const v = fromInput(e.target.value); if (Number.isFinite(v)) set(id, { at: v }); } }) : null;
    const status = s.vis === 'hidden' ? '🔒 اللاعبين مش شايفينها' : s.vis === 'later' ? `⏰ هتظهر ${fmt(s.at)}` : '';
    const sale = saleNow();
    return h('div', { class: `adm-tile ${c.rarity}${changed ? ' changed' : ''}${s.vis !== 'now' ? ' dim' : ''}` },
      h('div', { class: 'adm-tilehead' }, portrait(id, c.name),
        h('div', { class: 'qs-info' }, h('strong', { text: c.name }), h('small', { text: `${c.anime} · ${c.element}` }), h('b', { class: `admin-rarity ${c.rarity}`, text: c.rarity }),
          status && h('small', { class: 'adm-status', text: status }))),
      h('div', { class: 'adm-vistools' }, visSel, when),
      h('div', { class: 'adm-sws' },
        sw('البانر العادي', s.standard, () => set(id, { standard: !stateOf(id).standard })),
        sw('الشوب', s.shop, () => set(id, { shop: !stateOf(id).shop })),
        sw(`خصم ${sale.percent}%`, s.sale, () => set(id, { sale: !stateOf(id).sale }), 'sale')));
  };
  const refreshTile = id => { const old = tiles.get(id); if (!old?.isConnected) return; const fresh = buildTile(S.byId.get(id)); old.replaceWith(fresh); tiles.set(id, fresh); };
  const grid = h('div', { class: 'adm-grid' });
  const drawGrid = () => {
    const list = shown(); tiles.clear();
    grid.replaceChildren(...list.map(c => { const t = buildTile(c); tiles.set(c.characterId, t); return t; }));
    if (!list.length) grid.append(h('p', { class: 'note', text: 'مفيش شخصية مطابقة للفلتر ده.' }));
    bulkInfo.textContent = `${list.length} شخصية معروضة.`;
  };
  const refreshAll = () => { drawGrid(); refreshBar(); };
  const drawAll = () => {
    const sd = saleNow(); pct.value = String(sd.percent); saleEnd.value = toInput(sd.endsAt);
    const legacy = (S.config.weeklyDeals ?? []).filter(d => d.published && d.endsAt > now());
    legacyBox.hidden = !legacy.length;
    legacyBox.replaceChildren(h('span', { text: `⚠ فيه ${legacy.length} عرض أسبوعي قديم شغال (خصم 25% ثابت).` }),
      h('button', { type: 'button', class: 'adm-mini', text: 'إلغاء العروض القديمة', onclick: async () => { try { await save({ weeklyDeals: [] }); toast(root, 'اتلغت العروض القديمة.'); } catch (e) { toast(root, explain(e), 'err'); } } }));
    refreshAll();
  };

  // ----- save -----
  const activeBannersWith = id => allBanners().filter(b => b.endsAt > now() && (b.characterIds ?? []).includes(id));
  const check = () => {
    const t = now(), problems = [];
    const sd = saleNow();
    if (!Number.isInteger(sd.percent) || sd.percent < 1 || sd.percent > 90) problems.push('نسبة الخصم لازم تكون رقم من 1 لـ 90.');
    const std = chars.filter(c => stateOf(c.characterId).standard);
    if (std.length && RARITIES.some(r => !std.some(c => c.rarity === r))) problems.push(`البانر العادي لازم فيه SSR و SR و R على الأقل. ناقص: ${RARITIES.filter(r => !std.some(c => c.rarity === r)).join('، ')}.`);
    for (const [id, s] of edits) {
      const name = S.byId.get(id).name;
      if (s.vis === 'later' && !(s.at > t)) problems.push(`${name}: اختار موعد ظهور في المستقبل.`);
      for (const b of activeBannersWith(id)) {
        if (s.vis === 'hidden' || (s.vis === 'later' && s.at > b.startsAt)) problems.push(`${name} داخلة في بانر "${b.title}" (يبدأ ${fmt(b.startsAt)}) — شيلها من البانر الأول أو خلّي ظهورها قبل بدايته.`);
        if (b.type === 'elemental' && !s.standard) problems.push(`${name} داخلة في بانر عنصري "${b.title}" ومينفعش تتشال من البانر العادي قبل ما تشيلها منه.`);
      }
    }
    return problems;
  };
  saveBtn.onclick = async () => {
    const problems = check();
    if (problems.length) { barMsg.textContent = ''; toast(root, problems.slice(0, 4).join('\n'), 'err'); return; }
    saveBtn.disabled = true; barMsg.textContent = 'بيحفظ…';
    try {
      const meta = { ...(S.config.characterMeta ?? {}) };
      for (const [id, s] of edits) {
        meta[id] = { ...metaOf(id), shardShopEligible: s.shop, onSale: s.sale && s.shop,
          releaseStatus: s.vis === 'now' ? 'released' : s.vis === 'hidden' ? 'unreleased' : 'upcoming', releaseAt: s.vis === 'later' ? s.at : null };
      }
      const sd = saleNow();
      await save({ characterMeta: meta, standardIds: chars.filter(c => stateOf(c.characterId).standard).map(c => c.characterId), shopSale: { percent: sd.percent, startsAt: null, endsAt: sd.endsAt ?? null } });
      edits.clear(); Object.keys(saleEdit).forEach(k => delete saleEdit[k]);
      barMsg.textContent = ''; toast(root, '✔ اتحفظ. اللاعبين هيشوفوا التغيير في خلال ثواني.'); drawAll();
    } catch (e) { barMsg.textContent = ''; toast(root, explain(e), 'err'); refreshBar(); }
  };

  // After a banner / advanced change elsewhere, re-base but keep unsaved edits that still differ.
  listeners.push(() => { for (const [id, s] of [...edits]) if (sameState(s, baseOf(id))) edits.delete(id); if (panel.isConnected) drawAll(); });

  panel.append(h('h2', { text: 'الشخصيات' }),
    h('p', { class: 'note', text: 'كل شخصية ليها 3 مفاتيح + اختيار الظهور. الشخصية "المخفية" ينفع تجهزها في البانر والشوب من دلوقتي، واللاعبين مش هيشوفوها لحد ما تظهرها (أو يجي موعدها).' }),
    summary, saleBox, legacyBox, filters, bulk, grid, bar);
  drawAll();
  return panel;
}

// =====================================================================
// 2) BANNERS
// =====================================================================
function buildBannersTab(S, save, root, listeners, metaOf, allBanners) {
  const panel = h('section', { class: 'admin-panel' });
  const listBox = h('div', { class: 'adm-banners' }), editorBox = h('section', { class: 'banner adm-editor', hidden: true });
  const status = b => {
    const t = now();
    if (!b.published) return ['draft', 'مسودة — مش ظاهر للاعبين'];
    if (b.endsAt <= t) return ['ended', 'انتهى'];
    if (b.startsAt <= t) return ['live', 'شغال دلوقتي'];
    return ['soon', `هينزل ${fmt(b.startsAt)} (مخفي لحد وقتها)`];
  };
  const keyOf = type => (type === 'featured' ? 'featuredBanners' : 'elementalBanners');
  const plainList = type => (S.config[keyOf(type)] ?? []).map(({ type: _t, ...b }) => b);
  const run = async (fn, okMsg) => { try { await fn(); toast(root, okMsg); } catch (e) { toast(root, explain(e), 'err'); } };

  const strip = b => h('div', { class: 'adm-strip' }, (b.characterIds ?? []).map(id => S.byId.get(id)).filter(Boolean).sort(byRarity).map(c => { const p = portrait(c.characterId, c.name); p.title = `${c.name} (${c.rarity})`; p.classList.add('adm-mini-portrait', c.rarity); return p; }));
  const draw = () => {
    const rank = { live: 0, soon: 1, draft: 2, ended: 3 };
    const list = allBanners().sort((a, b) => rank[status(a)[0]] - rank[status(b)[0]] || a.startsAt - b.startsAt);
    listBox.replaceChildren(...(list.length ? list.map(b => {
      const [kind, label] = status(b), canEdit = kind === 'soon' || kind === 'draft';
      return h('div', { class: `adm-banner ${kind}` },
        h('div', { class: 'adm-bannerhead' },
          h('b', { text: b.title }), h('span', { class: `adm-pill ${kind}`, text: label }),
          h('small', { class: 'note', text: `${b.type === 'featured' ? 'بانر مميز' : `بانر عنصري · ${b.element}`} · من ${fmt(b.startsAt)} إلى ${fmt(b.endsAt)}` })),
        strip(b),
        h('div', { class: 'adm-bannerbtns' },
          canEdit && h('button', { type: 'button', text: '✏ تعديل', onclick: () => openEditor(b) }),
          h('button', { type: 'button', text: b.published ? '⏸ إيقاف (إخفاء)' : '▶ نشر', onclick: () => run(() => save({ [keyOf(b.type)]: plainList(b.type).map(x => (x.id === b.id ? { ...x, published: !x.published } : x)) }), b.published ? 'اتخفى البانر.' : 'اتنشر البانر.') }),
          h('button', { type: 'button', text: '⧉ نسخة', onclick: () => openEditor({ ...b, id: null, title: `${b.title} (نسخة)`, startsAt: Math.max(b.endsAt, now()), endsAt: Math.max(b.endsAt, now()) + (b.endsAt - b.startsAt), published: false }) }),
          h('button', { type: 'button', class: 'danger', text: '🗑 حذف', onclick: () => { if (confirm(`تحذف بانر "${b.title}"؟ مينفعش تتراجع.`)) run(() => save({ [keyOf(b.type)]: plainList(b.type).filter(x => x.id !== b.id) }), 'اتحذف البانر.'); } })));
    }) : [h('p', { class: 'note', text: 'لسه مفيش بانرات. دوس "بانر جديد" علشان تعمل أول واحد.' })]));
  };

  // ----- editor -----
  const openEditor = existing => {
    const isNew = !existing || !existing.id;
    const E = {
      id: existing?.id ?? null,
      type: existing?.type ?? 'featured',
      element: existing?.element ?? 'Volt',
      title: existing?.title ?? '', description: existing?.description ?? '',
      start: existing?.startsAt ?? Math.ceil((now() + 3600000) / 3600000) * 3600000,
      days: existing ? Math.max(1, Math.round((existing.endsAt - existing.startsAt) / DAY)) : 5,
      published: existing?.published ?? true,
      sel: new Set(existing?.characterIds ?? []),
      rar: 'all', q: '',
    };
    const typeBtns = ['featured', 'elemental'].map(t => h('button', { type: 'button', class: `adm-seg ${E.type === t ? 'on' : ''}`, disabled: !isNew && !!existing?.id, text: t === 'featured' ? 'بانر مميز (4–7 أيام)' : 'بانر عنصري (يوم واحد)', onclick: () => { E.type = t; E.sel.clear(); if (t === 'elemental') E.days = 1; else E.days = Math.min(7, Math.max(4, E.days)); drawEditor(); } }));
    const title = h('input', { type: 'text', placeholder: 'اسم البانر اللي هيظهر للاعبين', value: E.title, oninput: () => { E.title = title.value; } });
    const desc = h('input', { type: 'text', placeholder: 'وصف قصير (اختياري)', value: E.description, oninput: () => { E.description = desc.value; } });
    const start = h('input', { type: 'datetime-local', value: toInput(E.start), onchange: () => { const v = fromInput(start.value); if (Number.isFinite(v)) { E.start = v; refreshEnd(); drawPicker(); } } });
    const nowBtn = h('button', { type: 'button', class: 'adm-mini', text: 'دلوقتي', onclick: () => { E.start = Math.floor(now() / 60000) * 60000 + 60000; start.value = toInput(E.start); refreshEnd(); drawPicker(); } });
    const daysSel = h('select', { onchange: () => { E.days = Number(daysSel.value); refreshEnd(); } }, [4, 5, 6, 7].map(d => h('option', { value: d, text: `${d} أيام` })));
    daysSel.value = String(Math.min(7, Math.max(4, E.days)));
    const endInfo = h('p', { class: 'note' });
    const refreshEnd = () => { endInfo.textContent = `هيخلص: ${fmt(E.start + (E.type === 'featured' ? E.days : 1) * DAY)}`; };
    const elemSel = h('select', { onchange: () => { E.element = elemSel.value; E.sel.clear(); drawPicker(); } }, ELEMENTS.map(e => h('option', { value: e, text: e })));
    elemSel.value = E.element;
    const pubRadio = (val, label) => h('label', { class: 'adm-radio' }, h('input', { type: 'radio', name: 'adm-pub', checked: E.published === val, onchange: () => { E.published = val; } }), ` ${label}`);

    const counts = h('div', { class: 'adm-chips' }), pickInfo = h('p', { class: 'note' }), picker = h('div', { class: 'adm-grid adm-picker' });
    const pSearch = h('input', { type: 'search', placeholder: 'دوّر…', oninput: () => { E.q = pSearch.value; drawPicker(); } });
    const pRar = h('select', { onchange: () => { E.rar = pRar.value; drawPicker(); } }, [['all', 'كل الندرات'], ...RARITIES.map(r => [r, r])].map(([v, l]) => h('option', { value: v, text: l })));
    const eligible = () => {
      if (E.type === 'featured') return S.chars;
      const std = new Set(S.config.standardIds ?? []);
      return S.chars.filter(c => std.has(c.characterId) && c.element === E.element && !metaOf(c.characterId).limitedExclusive);
    };
    const chosenList = () => [...E.sel].map(id => S.byId.get(id)).filter(Boolean);
    const drawPicker = () => {
      const need = NEED[E.type], chosen = countBy(chosenList()), pool = eligible(), avail = countBy(pool);
      counts.replaceChildren(...RARITIES.map(r => h('span', { class: `qs-count ${r} ${chosen[r] === need[r] ? 'adm-full' : chosen[r] > need[r] ? 'adm-over' : ''}`, text: `${r} ${chosen[r]}/${need[r]}` })));
      pickInfo.textContent = E.type === 'elemental'
        ? `المتاح (عنصر ${E.element}، من البانر العادي): SSR ${avail.SSR} · SR ${avail.SR} · R ${avail.R} — المطلوب ${need.SSR}/${need.SR}/${need.R}.${RARITIES.some(r => avail[r] < need[r]) ? ' ⚠ ناقص شخصيات: ضيف شخصيات للبانر العادي من تبويب "الشخصيات" وبعدين احفظ.' : ''}`
        : 'اختار بالظبط 2 SSR و 6 SR و 4 R. أي SSR هتتحدد تلقائيًا إنها حصرية للبانر ده.';
      const q = E.q.trim().toLowerCase();
      const list = pool.filter(c => (E.rar === 'all' || c.rarity === E.rar) && (!q || `${c.name} ${c.anime}`.toLowerCase().includes(q))).sort((a, b) => (E.sel.has(b.characterId) - E.sel.has(a.characterId)) || byRarity(a, b));
      picker.replaceChildren(...list.map(c => {
        const on = E.sel.has(c.characterId), m = metaOf(c.characterId);
        const hidden = m.releaseStatus === 'unreleased' || (m.releaseStatus === 'upcoming' && m.releaseAt > E.start);
        const tile = h('button', { type: 'button', class: `qs-tile ${c.rarity}${on ? ' on' : ''}`, onclick: () => {
          if (on) E.sel.delete(c.characterId);
          else if (countBy(chosenList())[c.rarity] >= need[c.rarity]) { toast(root, `خلاص، ${c.rarity} مكتمل (${need[c.rarity]}). شيل واحدة الأول.`, 'err'); return; }
          else E.sel.add(c.characterId);
          drawPicker();
        } }, portrait(c.characterId, c.name),
        h('span', { class: 'qs-info' }, h('strong', { text: c.name }), h('small', { text: `${c.anime} · ${c.element}` }), h('b', { class: `admin-rarity ${c.rarity}`, text: c.rarity }),
          hidden && h('small', { class: 'adm-status', text: '🔒 مخفية — هتظهر تلقائي مع البانر' })),
        h('span', { class: 'qs-check', text: on ? '✔' : '+' }));
        return tile;
      }));
      if (!list.length) picker.append(h('p', { class: 'note', text: 'مفيش شخصيات متاحة هنا.' }));
    };
    const autoFill = h('button', { type: 'button', text: '🎲 كمّل الباقي عشوائي', onclick: () => {
      const need = NEED[E.type], pool = eligible(); const miss = [];
      for (const r of RARITIES) {
        const have = chosenList().filter(c => c.rarity === r).length, free = pool.filter(c => c.rarity === r && !E.sel.has(c.characterId)).sort(() => Math.random() - 0.5);
        free.slice(0, Math.max(0, need[r] - have)).forEach(c => E.sel.add(c.characterId));
        if (free.length < need[r] - have) miss.push(r);
      }
      drawPicker(); if (miss.length) toast(root, `مفيش شخصيات كفاية من: ${miss.join('، ')}`, 'err');
    } });
    const msg = h('p', { class: 'adm-msg' });

    const saveBanner = h('button', { type: 'button', class: 'main', text: isNew ? 'حفظ البانر' : 'حفظ التعديل', onclick: async () => {
      const t = now(), need = NEED[E.type], chosen = chosenList(), cnt = countBy(chosen);
      const end = E.start + (E.type === 'featured' ? E.days : 1) * DAY;
      const fail = text => { msg.textContent = text; msg.className = 'adm-msg err'; toast(root, text, 'err'); };
      if (!E.title.trim()) return fail('اكتب اسم للبانر.');
      if (!Number.isFinite(E.start)) return fail('اختار ميعاد بداية.');
      if (RARITIES.some(r => cnt[r] !== need[r])) return fail(`لازم تختار بالظبط ${need.SSR} SSR و ${need.SR} SR و ${need.R} R. (اختارت ${cnt.SSR}/${cnt.SR}/${cnt.R})`);
      if (E.published && end <= t) return fail('ميعاد البانر ده عدّى بالفعل. غيّر الميعاد.');
      const clash = allBanners().find(b => b.type === E.type && b.id !== E.id && b.published && b.endsAt > t && E.start < b.endsAt && end > b.startsAt);
      if (E.published && clash) return fail(`البانر ده بيتداخل مع "${clash.title}" (${fmt(clash.startsAt)} → ${fmt(clash.endsAt)}). غيّر الميعاد أو انشره كمسودة.`);
      const id = E.id ?? `${E.type === 'featured' ? 'featured' : `elemental-${E.element.toLowerCase()}`}-${E.start}${allBanners().some(b => b.id.endsWith(`-${E.start}`)) ? `-${Math.floor(Math.random() * 1e4)}` : ''}`;
      const banner = { id, title: E.title.trim(), description: E.description.trim(), startsAt: E.start, endsAt: end, published: E.published, characterIds: [...E.sel], ...(E.type === 'elemental' ? { element: E.element } : {}) };
      // Prepare the characters: they must be allowed in limited banners, and hidden ones appear exactly when the banner starts.
      const meta = { ...(S.config.characterMeta ?? {}) }; let metaChanged = false, revealed = 0;
      for (const c of chosen) {
        const m = metaOf(c.characterId), next = { ...m };
        if (E.type === 'featured') { next.limitedEligible = true; if (c.rarity === 'SSR') next.limitedExclusive = true; }
        if (next.releaseStatus === 'unreleased' || (next.releaseStatus === 'upcoming' && next.releaseAt > E.start)) { next.releaseStatus = 'upcoming'; next.releaseAt = E.start; revealed++; }
        if (JSON.stringify(next) !== JSON.stringify(m)) { meta[c.characterId] = next; metaChanged = true; }
      }
      const key = keyOf(E.type), cur = plainList(E.type), list = E.id ? cur.map(b => (b.id === E.id ? banner : b)) : [...cur, banner];
      saveBanner.disabled = true; msg.textContent = 'بيحفظ…'; msg.className = 'adm-msg';
      try {
        await save({ [key]: list, ...(metaChanged ? { characterMeta: meta } : {}) });
        editorBox.hidden = true; toast(root, `✔ اتحفظ البانر${revealed ? ` — و${revealed} شخصية مخفية هتظهر تلقائي ${fmt(E.start)}` : ''}.`);
      } catch (e) { msg.textContent = explain(e); msg.className = 'adm-msg err'; toast(root, explain(e), 'err'); } finally { saveBanner.disabled = false; }
    } });

    const drawEditor = () => {
      editorBox.hidden = false;
      editorBox.replaceChildren(
        h('h3', { text: isNew ? 'بانر جديد' : 'تعديل البانر' }),
        h('div', { class: 'adm-segs' }, typeBtns.map((b, i) => { b.classList.toggle('on', E.type === ['featured', 'elemental'][i]); return b; })),
        h('div', { class: 'adm-row' },
          E.type === 'elemental' && h('label', { class: 'adm-field' }, h('small', { text: 'العنصر' }), elemSel),
          h('label', { class: 'adm-field' }, h('small', { text: 'الاسم' }), title),
          h('label', { class: 'adm-field' }, h('small', { text: 'الوصف' }), desc)),
        h('div', { class: 'adm-row' },
          h('label', { class: 'adm-field' }, h('small', { text: 'ينزل امتى؟' }), start), nowBtn,
          E.type === 'featured' && h('label', { class: 'adm-field' }, h('small', { text: 'مدته' }), daysSel),
          endInfo),
        h('div', { class: 'adm-row adm-pubrow' }, pubRadio(true, 'انشره تلقائي في الميعاد (اللاعبين مش هيشوفوه قبل الميعاد)'), pubRadio(false, 'احفظه مسودة (مش هيظهر)')),
        h('h4', { text: 'الشخصيات اللي في البانر' }), counts, pickInfo,
        h('div', { class: 'filter-bar' }, pSearch, pRar, autoFill),
        picker, msg,
        h('div', { class: 'adm-actions' }, saveBanner, h('button', { type: 'button', text: 'إلغاء', onclick: () => { editorBox.hidden = true; } })));
      refreshEnd(); drawPicker();
      editorBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    drawEditor();
  };

  listeners.push(draw);
  panel.append(h('h2', { text: 'البانرات' }),
    h('p', { class: 'note', text: 'البانر اللي مواعيده لسه ماجاتش بيفضل مخفي عن اللاعبين، وينزل لوحده في ميعاده.' }),
    h('div', { class: 'adm-actions' }, h('button', { type: 'button', class: 'main', text: '＋ بانر جديد', onclick: () => openEditor(null) })),
    editorBox, h('h3', { text: 'كل البانرات' }), listBox);
  draw();
  return panel;
}

// =====================================================================
// 3) ADVANCED: rates, goals, change log
// =====================================================================
function buildAdvancedTab(S, save, root, listeners) {
  const panel = h('section', { class: 'admin-panel' });
  const num = (v, step = '1') => h('input', { type: 'number', step, value: String(v), class: 'adm-num' });
  const field = (label, input) => h('label', { class: 'adm-field' }, h('small', { text: label }), input);

  // rates
  const r0 = S.config.rates ?? { ssr: 1, sr: 12, r: 87, softPityStart: 90, softPityStep: 0.7, hardPity: 120, featuredTargetRate: 50 };
  const rin = { ssr: num(r0.ssr, '0.1'), sr: num(r0.sr, '0.1'), r: num(r0.r, '0.1'), softPityStart: num(r0.softPityStart), softPityStep: num(r0.softPityStep, '0.1'), hardPity: num(r0.hardPity), featuredTargetRate: num(r0.featuredTargetRate) };
  const rmsg = h('p', { class: 'note' });
  const rates = h('div', { class: 'banner' }, h('h3', { text: 'نسب السحب (Gacha)' }),
    h('p', { class: 'note', text: 'الافتراضي: SSR 1% · SR 12% · R 87%. المجموع لازم يبقى 100.' }),
    h('div', { class: 'adm-row' }, field('SSR %', rin.ssr), field('SR %', rin.sr), field('R %', rin.r)),
    h('div', { class: 'adm-row' }, field('الضمان اللين يبدأ بعد (سحبة)', rin.softPityStart), field('زيادة النسبة كل سحبة %', rin.softPityStep), field('الضمان الأكيد عند (سحبة)', rin.hardPity), field('فرصة تاخد الشخصية المختارة %', rin.featuredTargetRate)),
    h('button', { type: 'button', class: 'main', text: 'حفظ النسب', onclick: async () => {
      const v = Object.fromEntries(Object.entries(rin).map(([k, i]) => [k, Number(i.value)]));
      if (Math.abs(v.ssr + v.sr + v.r - 100) > 0.0001) { rmsg.textContent = `مجموع النسب ${v.ssr + v.sr + v.r} لازم يبقى 100.`; return; }
      try { await save({ rates: v }); rmsg.textContent = ''; toast(root, '✔ اتحفظت النسب.'); } catch (e) { rmsg.textContent = explain(e); }
    } }), rmsg);

  // goals
  const goalsBox = h('div', { class: 'banner' }), goalList = h('div');
  const gPeriod = h('select', {}, [['daily', 'يومي'], ['weekly', 'أسبوعي'], ['monthly', 'شهري'], ['optional', 'تحدي لمرة واحدة']].map(([v, l]) => h('option', { value: v, text: l })));
  const gEvent = h('select', {}, [['win', 'أي فوز'], ['pvpWin', 'فوز PvP'], ['pvpLoss', 'خسارة PvP'], ['bossWin', 'هزيمة زعيم'], ['pull', 'سحبة جاتشا'], ['ko', 'إقصاء عدو'], ['dailyMission', 'استلام مهمة يومية']].map(([v, l]) => h('option', { value: v, text: l })));
  const gTitle = h('input', { type: 'text', placeholder: 'اسم الهدف' }), gDesc = h('input', { type: 'text', placeholder: 'وصف' }), gTarget = num(5);
  const rewardNames = { tickets: 'تذاكر عادية', goldKeys: 'مفاتيح ذهبية', shards: 'شظايا', arenaCoins: 'عملات الساحة', gateSeals: 'أختام البوابة' };
  const rew = Object.fromEntries(Object.keys(rewardNames).map(k => [k, num(0)]));
  const gmsg = h('p', { class: 'note' });
  const drawGoals = () => goalList.replaceChildren(...((S.config.goals ?? []).length ? S.config.goals.map(g => h('div', { class: 'adm-goal' },
    h('span', { text: `${g.title} · ${g.period} · ${g.event} × ${g.target}` }),
    h('button', { type: 'button', class: 'adm-mini danger', text: 'حذف', onclick: async () => { try { await save({ goals: S.config.goals.filter(x => x.id !== g.id) }); } catch (e) { gmsg.textContent = explain(e); } } }))) : [h('p', { class: 'note', text: 'مفيش أهداف.' })]));
  goalsBox.append(h('h3', { text: 'الأهداف والتحديات' }), goalList,
    h('div', { class: 'adm-row' }, field('النوع', gPeriod), field('بيتحسب لما…', gEvent), field('الاسم', gTitle), field('الوصف', gDesc), field('الهدف (عدد)', gTarget)),
    h('div', { class: 'adm-row' }, Object.entries(rew).map(([k, i]) => field(rewardNames[k], i))),
    h('button', { type: 'button', class: 'main', text: 'إضافة هدف', onclick: async () => {
      const target = Number(gTarget.value);
      if (!gTitle.value.trim() || !Number.isInteger(target) || target < 1) { gmsg.textContent = 'اكتب اسم للهدف وعدد صحيح أكبر من صفر.'; return; }
      const reward = Object.fromEntries(Object.entries(rew).map(([k, i]) => [k, Math.max(0, Math.floor(Number(i.value) || 0))]));
      try { await save({ goals: [...(S.config.goals ?? []), { id: `goal-${Date.now()}`, title: gTitle.value.trim(), description: gDesc.value.trim(), period: gPeriod.value, event: gEvent.value, target, reward }] }); gTitle.value = ''; gDesc.value = ''; gmsg.textContent = ''; toast(root, '✔ اتضاف الهدف.'); } catch (e) { gmsg.textContent = explain(e); }
    } }), gmsg);
  listeners.push(drawGoals); drawGoals();

  // change log
  const log = h('div', { class: 'banner' }, h('h3', { text: 'سجل التغييرات (آخر 15)' }),
    ...(S.audit.length ? S.audit.slice(0, 15).map(a => h('p', { class: 'note', text: `${new Date(a.at).toLocaleString('ar-EG-u-nu-latn')} · ${a.admin} · ${(a.changed ?? []).join(', ')}` })) : [h('p', { class: 'note', text: 'لسه مفيش تغييرات.' })]));

  panel.append(h('h2', { text: 'إعدادات متقدمة' }), rates, goalsBox, log);
  return panel;
}
