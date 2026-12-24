import { S } from './strings.js';
import * as store from './store.js';
import * as router from './router.js';
import { prepare, search, normTerm } from './match.js';
import * as mine from './mine.js';
import { pickMenu } from './menu.js';

const PLACEHOLDER = 'images/placeholder.svg';
const $app = document.getElementById('app');
const $bar = document.getElementById('boxbar');

// ---------- helpers ----------
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const icon = {
  plus: '<svg class="i-plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg class="i-minus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.9 4 7.4 4c2 0 3.5 1.1 4.6 2.7C13.1 5.1 14.6 4 16.6 4c3.5 0 5.8 3.6 4.6 7.1-1.7 4.8-9.2 9.4-9.2 9.4z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
};

/** ISO-8601 week id, e.g. 2026-W52. */
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

function prevWeek(id) {
  const [y, w] = id.split('-W').map(Number);
  // Monday of week 1 is the Monday on or before 4 Jan; step to the previous week's Monday.
  const jan4 = new Date(y, 0, 4, 12);
  const mon = new Date(y, 0, 4 - ((jan4.getDay() || 7) - 1) + (w - 2) * 7, 12);
  return isoWeek(mon);
}

function weekRange(starts) {
  const a = new Date(`${starts}T12:00:00`);
  const b = new Date(a);
  b.setDate(a.getDate() + 6);
  const m = (d) => S.months[d.getMonth()];
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()} – ${b.getDate()} ${m(b)}`
    : `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`;
}

// ---------- data ----------
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

const recipes = new Map();
let repoIds = new Set(); // ids in data/index.json: a repo copy wins over Mum's local one
let indexById = new Map();
const isLocalMine = (id) => !repoIds.has(id) && !!store.getMine(id);

function getRecipe(id) {
  if (isLocalMine(id)) return Promise.resolve(store.getMine(id));
  // a deleted local recipe: nothing to fetch (repo copies of hers are in the index)
  if (id.startsWith('mine-') && !repoIds.has(id)) return Promise.reject(new Error('gone'));
  if (!recipes.has(id)) {
    const p = getJSON(`data/recipes/${encodeURIComponent(id)}.json`);
    p.catch(() => recipes.delete(id));
    recipes.set(id, p);
  }
  return recipes.get(id);
}

let indexP = null;
const getIndex = () => (indexP ??= getJSON('data/index.json').catch(() => ({ weeks: [], recipes: [] })));

/** This ISO week's file; otherwise the latest earlier week that exists. */
async function loadWeek() {
  const now = isoWeek();
  try {
    return await getJSON(`data/weeks/${now}.json`);
  } catch {
    /* fall through */
  }
  // Compare by `starts`, not id: week files may be labelled differently from ISO (e.g. W53 years).
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const { weeks = [] } = await getIndex();
  const listed = (await Promise.all(weeks.map((id) => getJSON(`data/weeks/${id}.json`).catch(() => null))))
    .filter((w) => w && w.starts <= today)
    .sort((a, b) => (a.starts < b.starts ? 1 : -1));
  if (listed.length) return listed[0];
  let id = now;
  for (let i = 0; i < 8; i++) {
    id = prevWeek(id);
    try {
      return await getJSON(`data/weeks/${id}.json`);
    } catch {
      /* keep looking */
    }
  }
  throw new Error('no week');
}

/** Card view-model from a full recipe or an index entry. */
const card = (r) => ({
  id: r.id,
  title: r.title,
  img: (typeof r.image === 'string' ? r.image : r.image?.src) || PLACEHOLDER,
  tags: r.tags || [],
  time: r.time_min,
});

// ---------- state ----------
let week = null; // { id, starts, weekly:[card], inspiration:[card] }
let filter = 'all';
let route = { name: 'home' };

const matches = (c) => filter === 'all' || (filter === 'quick' ? c.time <= 25 : c.tags.includes(filter));

// ---------- views ----------
const PILL_TONE = { quick: 'warm', protein: 'warm', fibre: 'herb', seasonal: 'herb', vegetarian: 'herb' };

function cardHTML(c, note = '') {
  const sel = store.inBox(c.id);
  const pills = c.tags
    .filter((t) => PILL_TONE[t])
    .slice(0, 2)
    .map((t) => `<span class="pill ${PILL_TONE[t]}">${esc(S.tagLabel[t])}</span>`)
    .join('');
  return `<li class="card${sel ? ' selected' : ''}" data-id="${esc(c.id)}">
    <a class="card-link" href="${router.href.recipe(c.id)}">
      <div class="card-photo"><img src="${esc(c.img)}" alt="" loading="lazy" decoding="async"></div>
      <div class="card-body">
        <h3 class="card-title">${esc(c.title)}</h3>
        ${note ? `<p class="card-note">${esc(note)}</p>` : ''}
        <div class="meta"><span class="time">${icon.clock}${esc(S.minutes(c.time))}</span>${pills}</div>
      </div>
    </a>
    <div class="card-over">
      <span class="badge" aria-hidden="true">${icon.check}${esc(S.inBox)}</span>
      <button class="add" type="button" data-add="${esc(c.id)}" aria-pressed="${sel}"
        aria-label="${esc(sel ? S.remove(c.title) : S.add(c.title))}">${icon.plus}${icon.minus}</button>
    </div>
  </li>`;
}

function sectionHTML(title, cards) {
  const shown = cards.filter(matches);
  if (!shown.length) return '';
  return `<section class="section">
    <div class="section-head"><h2>${esc(title)}</h2></div>
    <ul class="grid">${shown.map((c) => cardHTML(c)).join('')}</ul>
  </section>`;
}

function renderHome() {
  const filters = S.filters
    .map((f) => `<button class="filter" type="button" data-filter="${esc(f.key)}" aria-pressed="${f.key === filter}">${esc(f.label)}</button>`)
    .join('');
  const weeklyHTML = sectionHTML(S.weekly, week.weekly);
  const inspoHTML = sectionHTML(S.inspiration, week.inspiration);
  const refresh = `<div class="refresh-row">
      <button class="btn-secondary btn-refresh" type="button" data-refresh>${esc(S.refresh)}</button>
      ${store.menu(isoWeek()) ? `<button class="btn-text" type="button" data-ryan>${esc(S.backToRyan)}</button>` : ''}
    </div>`;
  $app.innerHTML = `
    <header class="topbar"><div class="wrap">
      <h1 class="topbar-title">${esc(weekRange(week.starts))}</h1>
      <div class="topbar-actions">
        <a class="icon-btn" href="${router.href.find()}" aria-label="${esc(S.findOpen)}">${icon.search}</a>
        <a class="icon-btn" href="${router.href.favs()}" aria-label="${esc(S.favsOpen)}">${icon.heart}</a>
      </div>
    </div></header>
    <main>
      <div class="wrap"><a class="find-banner" href="${router.href.find()}">
        <span class="find-banner-ic">${icon.search}</span>
        <span class="find-banner-text"><strong>${esc(S.findBannerTitle)}</strong><span>${esc(S.findBannerSub)}</span></span>
        <span class="find-banner-go">${icon.chevron}</span>
      </a></div>
      <nav class="filters" aria-label="${esc(S.filtersLabel)}">${filters}</nav>
      <p class="wrap home-hint"${store.box().length ? ' hidden' : ''}>${esc(S.homeHint)}</p>
      <div class="wrap">${weeklyHTML || inspoHTML ? weeklyHTML + refresh + inspoHTML : `<p class="empty">${esc(S.filterEmpty)}</p>${refresh}`}${mineSectionHTML()}</div>
    </main>`;
}

/** Mum's recipes as cards; once Ryan has added one to the repo, its repo card replaces the local one. */
function mineCards() {
  return store
    .mine()
    .map((r) => (repoIds.has(r.id) ? indexById.get(r.id) : r))
    .filter(Boolean)
    .map(card);
}

function mineSectionHTML() {
  const tile = `<li class="card-new"><a href="${router.href.new()}">
      <span class="card-new-photo"><span class="card-new-plus">${icon.plus}</span></span>
      <span class="card-new-label">${esc(S.newTitle)}</span>
    </a></li>`;
  return `<section class="section">
    <div class="section-head"><h2>${esc(S.mine)}</h2></div>
    <ul class="grid">${mineCards().map((c) => cardHTML(c)).join('')}${tile}</ul>
  </section>`;
}

async function renderFavs() {
  const ids = store.favs();
  const { recipes: idx = [] } = await getIndex();
  const byId = new Map(idx.map((r) => [r.id, r]));
  store.mine().forEach((r) => byId.has(r.id) || byId.set(r.id, r));
  const cards = ids.map((id) => byId.get(id)).filter(Boolean).map(card);
  $app.innerHTML = `
    <header class="topbar"><div class="wrap">
      <h1 class="topbar-title"><a class="icon-btn plain" href="${router.href.home()}" aria-label="${esc(S.back)}">${icon.back}</a>${esc(S.favs)}</h1>
    </div></header>
    <main><div class="wrap">${
      cards.length
        ? `<section class="section"><ul class="grid">${cards.map((c) => cardHTML(c)).join('')}</ul></section>`
        : `<p class="empty">${esc(S.favsEmpty)}</p>`
    }</div></main>`;
}

/** Sync card selected state in place (keeps scroll + animations). */
function syncCards() {
  const hint = $app.querySelector('.home-hint');
  if (hint) hint.hidden = store.box().length > 0;
  $app.querySelectorAll('.card').forEach((el) => {
    const id = el.dataset.id;
    const sel = store.inBox(id);
    el.classList.toggle('selected', sel);
    const btn = el.querySelector('.add');
    const title = el.querySelector('.card-title').textContent;
    btn.setAttribute('aria-pressed', sel);
    btn.setAttribute('aria-label', sel ? S.remove(title) : S.add(title));
  });
}

async function renderBar() {
  const ids = store.box();
  const show = ids.length > 0 && ['home', 'favs', 'find'].includes(route.name);
  document.body.classList.toggle('has-bar', show);
  if (!ids.length) {
    $bar.hidden = true;
    return;
  }
  const items = await Promise.all(ids.slice(0, 5).map((id) => getRecipe(id).then(card).catch(() => null)));
  if (store.box().join() !== ids.join()) return; // changed while loading
  $bar.innerHTML = `<div class="boxbar-in">
    <a class="thumbs" href="${router.href.order()}" aria-hidden="true" tabindex="-1">${items
      .filter(Boolean)
      .map((c) => `<span class="thumb"><img src="${esc(c.img)}" alt=""></span>`)
      .join('')}</a>
    <span class="box-count">${esc(S.recipes(ids.length))}</span>
    <a class="btn-primary" href="${router.href.order()}">${esc(S.orderCta)}</a>
  </div>`;
  $bar.hidden = !show;
}

function renderError() {
  $app.innerHTML = `<div class="status"><p>${esc(S.loadError)}</p>
    <button class="btn-primary" type="button" data-retry>${esc(S.retry)}</button></div>`;
}


// ---------- shopping list (#/order) ----------
/** "Lemon and garlic chicken with parsley rice" → "Lemon and garlic chicken". */
const shortTitle = (t) => t.split(/,|\s+(?:with|in|on|done|finished)\s+/i)[0].trim();

/** Sum quantities per unit: "400 g", or "400 g + 1" when units differ. */
function mergedAmount(parts) {
  const byUnit = new Map();
  for (const p of parts) {
    if (p.unit === 'to taste' || p.qty == null) continue;
    const prev = byUnit.get(p.unit);
    byUnit.set(p.unit, typeof prev === 'number' && typeof p.qty === 'number' ? Math.round((prev + p.qty) * 100) / 100 : prev ?? p.qty);
  }
  return [...byUnit].map(([unit, qty]) => amount({ qty, unit })).join(' + ');
}

/** One row per ebag_query across every picked recipe that has no eBag list. */
function mergeItems(rs) {
  const items = new Map();
  for (const r of rs) {
    for (const i of r.ingredients) {
      if (i.pantry) continue;
      const q = i.ebag_query || i.name;
      if (!items.has(q)) items.set(q, { key: `q:${q}`, query: q, name: i.name, parts: [], recipes: [] });
      const it = items.get(q);
      it.parts.push(i);
      const t = shortTitle(r.title);
      if (!it.recipes.includes(t)) it.recipes.push(t);
    }
  }
  return [...items.values()];
}

/** Unticked: a plain circle inside the eBag link (only opening eBag ticks).
 *  Ticked: a separate undo button, so a mistake can be put right. */
const undoBtn = (key, name) =>
  `<button class="tick" type="button" data-untick="${esc(key)}" aria-label="${esc(S.shopUntick(name))}">${icon.check}</button>`;
const circle = '<span class="tick" aria-hidden="true"></span>';

function listCardHTML(r, on) {
  const key = `r:${r.id}`;
  return `<li class="scard${on ? ' ticked' : ''}">
    ${on ? undoBtn(key, r.title) : `<a class="tick" href="${esc(r.ebag_list_url)}" target="_blank" rel="noopener" data-open="${esc(key)}" tabindex="-1" aria-hidden="true"></a>`}
    <div class="scard-in">
      <div class="scard-head">
        <span class="sthumb"><img src="${esc(card(r).img)}" alt=""></span>
        <div><h3 class="scard-title">${esc(r.title)}</h3><p class="scard-sub">${esc(on ? S.shopTicked : S.shopAllInOne)}</p></div>
      </div>
      <a class="btn-primary btn-list" href="${esc(r.ebag_list_url)}" target="_blank" rel="noopener" data-open="${esc(key)}">${esc(S.shopOpenList)}</a>
      <p class="scard-hint">${esc(S.shopBuyAllHint[0])}<span lang="ru"><strong>${esc(S.shopBuyAllHint[1])}</strong></span>${esc(S.shopBuyAllHint[2])}</p>
    </div>
  </li>`;
}

function itemHTML(it, on) {
  // "Leeks · for Leeks" says nothing: drop recipe names that just repeat the item
  const others = it.recipes.filter((t) => t.toLowerCase() !== it.name.toLowerCase());
  const names = others.slice(0, others.length > 3 ? 2 : 3);
  const qty = mergedAmount(it.parts);
  return `<li class="srow${on ? ' ticked' : ''}">
    ${on ? undoBtn(it.key, it.name) : ''}
    <a class="srow-link" href="${esc(searchUrl(it.query))}" target="_blank" rel="noopener" data-open="${esc(it.key)}" aria-label="${esc(S.shopOpen(it.name))}">
      ${on ? '' : circle}
      <span class="srow-text">
        <span class="srow-name">${esc(it.name)}</span>
        <span class="srow-meta">${[qty, names.length ? S.shopFor(names, others.length - names.length) : ''].filter(Boolean).map(esc).join(' · ')}</span>
      </span>
      <span class="srow-go">${esc(S.shopEbag)}</span>
    </a>
  </li>`;
}

let shopWasDone = false;

async function renderOrder() {
  const ids = store.box();
  const head = `<header class="topbar"><div class="wrap narrow">
      <h1 class="topbar-title"><a class="icon-btn plain" href="${router.href.home()}" aria-label="${esc(S.back)}">${icon.back}</a>${esc(S.shopTitle)}</h1>
    </div></header>`;
  if (!ids.length) {
    $app.innerHTML = `${head}<main class="wrap shop"><div class="status shop-empty"><p>${esc(S.shopEmpty)}</p>
      <a class="btn-primary" href="${router.href.home()}">${esc(S.shopPick)}</a></div></main>`;
    return;
  }
  const rs = (await Promise.all(ids.map((id) => getRecipe(id).catch(() => null)))).filter(Boolean);
  if (route.name !== 'order') return;
  const lists = rs.filter((r) => r.ebag_list_url);
  const items = mergeItems(rs.filter((r) => !r.ebag_list_url));
  const ticked = new Set(store.ticked());
  const keys = [...lists.map((r) => `r:${r.id}`), ...items.map((it) => it.key)];
  const doneN = keys.filter((k) => ticked.has(k)).length;
  const allDone = keys.length > 0 && doneN === keys.length;
  const pct = keys.length ? Math.round((doneN / keys.length) * 100) : 0;
  const y = scrollY;
  $app.innerHTML = `${head}
    <main class="wrap shop">
      ${
        allDone
          ? `<div class="done"><p class="done-title">${esc(S.shopDone)}</p>
              <a class="btn-primary btn-basket" href="https://ebag.bg/cart/" target="_blank" rel="noopener">${esc(S.shopBasket)}</a>
              <button class="btn-text" type="button" data-clear>${esc(S.shopNewWeek)}</button></div>`
          : `<p class="shop-intro">${esc(S.shopIntro)}</p>`
      }
      <div class="progress">
        <p class="progress-text">${esc(S.shopProgress(doneN, keys.length))}</p>
        <div class="progress-bar${allDone ? ' full' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${keys.length}" aria-valuenow="${doneN}"><span style="width:${pct}%"></span></div>
      </div>
      ${
        lists.length
          ? `<section class="shop-sec"><h2 class="shop-h">${esc(S.shopOneTap)}</h2>
              <ul class="scards">${lists.map((r) => listCardHTML(r, ticked.has(`r:${r.id}`))).join('')}</ul></section>`
          : ''
      }
      ${
        items.length
          ? `<section class="shop-sec">${lists.length ? `<h2 class="shop-h">${esc(S.shopRest)}</h2>` : ''}
              <ul class="srows">${items.map((it) => itemHTML(it, ticked.has(it.key))).join('')}</ul></section>`
          : ''
      }
      <p class="tip">${esc(S.shopPantry)}</p>
    </main>`;
  if (allDone && !shopWasDone) scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
  else scrollTo(0, y);
  shopWasDone = allDone;
}

// ---------- cook mode ----------
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && document.visibilityState === 'visible' && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => (wakeLock = null));
    } else if (!on && wakeLock) {
      const w = wakeLock;
      wakeLock = null;
      await w.release();
    }
  } catch {
    /* not supported or denied: carry on */
  }
}
document.addEventListener('visibilitychange', () => {
  if (route.name === 'cook') keepAwake(true);
});

let cookPrev = null; // { id, step } of the last rendered cook screen, for slide direction

async function renderCook(r) {
  let rec;
  try {
    rec = await getRecipe(r.id);
  } catch {
    location.replace(router.href.home());
    return;
  }
  if (route.name !== 'cook' || route.id !== r.id) return;
  const total = rec.steps.length;
  const n = Math.min(r.step, total + 1);
  if (n !== r.step) {
    location.replace(router.href.cook(rec.id, n));
    return;
  }
  const finished = n > total;
  const dir = cookPrev?.id === rec.id ? Math.sign(n - cookPrev.step) : 0;
  cookPrev = { id: rec.id, step: n };
  const dots = rec.steps
    .map((_, i) => `<span class="dot${i + 1 === n ? ' now' : i + 1 < n ? ' past' : ''}"></span>`)
    .join('');
  let centre;
  if (finished) {
    const fav = store.isFav(rec.id);
    centre = `<div class="cook-end">
      <p class="cook-enjoy">${esc(S.enjoy)}</p>
      <p class="cook-end-title">${esc(rec.title)}</p>
      <button class="btn-fav${fav ? ' on' : ''}" type="button" data-fav="${esc(rec.id)}" aria-pressed="${fav}">${icon.heart}${esc(fav ? S.favOn : S.favAdd)}</button>
      <a class="btn-primary btn-cook-done" href="${router.href.home()}">${esc(S.cookDone)}</a>
    </div>`;
  } else {
    const st = rec.steps[n - 1];
    const chips = (st.uses || [])
      .map((i) => rec.ingredients[i])
      .filter(Boolean)
      .map((i) => `<li class="ichip">${esc(i.name)}${i.unit === 'to taste' ? '' : ` <span>${esc(amount(i))}</span>`}</li>`)
      .join('');
    centre = `${chips ? `<ul class="ichips">${chips}</ul>` : ''}<p class="cook-step">${esc(st.text)}</p>`;
  }
  $app.innerHTML = `<div class="cook">
    <header class="cook-top">
      <button class="icon-btn" type="button" data-cook-exit aria-label="${esc(S.exitCook)}">${icon.close}</button>
      <div class="cook-head">
        <p class="cook-title">${esc(rec.title)}</p>
        <p class="cook-count">${finished ? '&nbsp;' : esc(S.stepOf(n, total))}</p>
      </div>
      <div class="dots" aria-hidden="true">${dots}</div>
    </header>
    <main class="cook-mid" aria-live="polite"><div class="cook-in${dir > 0 ? ' from-r' : dir < 0 ? ' from-l' : ''}">${centre}</div></main>
    <nav class="cook-nav">
      <button class="cook-btn prev" type="button" data-step="${n - 1}" aria-label="${esc(S.prev)}"${n === 1 ? ' disabled' : ''}>${icon.back}</button>
      ${finished ? '' : `<button class="cook-btn next" type="button" data-step="${n + 1}" aria-label="${esc(S.next)}">${icon.back}</button>`}
    </nav>
  </div>`;
  keepAwake(true);
}

function cookGo(n) {
  if (route.name !== 'cook' || n < 1) return;
  location.replace(router.href.cook(route.id, n));
}

function exitCook() {
  if (cameInApp) history.back();
  else location.replace(router.href.recipe(route.id));
}

let swipe = null;
document.addEventListener('touchstart', (e) => {
  swipe = route.name === 'cook' && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (!swipe || route.name !== 'cook') return;
  const t = e.changedTouches[0];
  const dx = t.clientX - swipe.x;
  const dy = t.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const btn = $app.querySelector(dx < 0 ? '.cook-btn.next' : '.cook-btn.prev:not([disabled])');
  if (btn) cookGo(Number(btn.dataset.step));
});

// ---------- recipe sheet ----------
const fmtQty = (q) => (typeof q === 'number' ? q.toLocaleString('en-GB') : q ?? '');
/** "400 g", "2 tbsp", "2 cloves", "1" (pieces), "to taste". */
function amount(i) {
  if (i.unit === 'to taste') return S.toTaste;
  if (i.qty == null || i.qty === '') return ''; // Mum's lines with no amount
  const unit = S.units[i.unit]?.(typeof i.qty === 'number' && i.qty > 1) ?? i.unit;
  return `${fmtQty(i.qty)} ${unit}`.trim();
}
const searchUrl = (q) => `https://ebag.bg/search/?products%5Bquery%5D=${encodeURIComponent(q)}`;

function ingRow(i) {
  return `<li class="ing"><span class="ing-name">${esc(i.name)}</span><span class="ing-qty">${esc(amount(i))}</span></li>`;
}

function macrosHTML(n) {
  if (!n) return '';
  const items = Object.keys(S.macros)
    .filter((k) => typeof n[k] === 'number')
    .map((k) => `<li>${esc(S.macros[k](Math.round(n[k])))}</li>`)
    .join('');
  return items ? `<div class="macros"><span class="macros-label">${esc(S.macrosLabel)}</span><ul>${items}</ul></div>` : '';
}

function sheetHTML(r) {
  const c = card(r);
  const fav = store.isFav(r.id);
  const own = r.ingredients.filter((i) => !i.pantry);
  const pantry = r.ingredients.filter((i) => i.pantry);
  const pills = c.tags
    .filter((t) => PILL_TONE[t])
    .slice(0, 2)
    .map((t) => `<span class="pill ${PILL_TONE[t]}">${esc(S.tagLabel[t])}</span>`)
    .join('');
  const credit = r.image?.credit
    ? `<p class="credit">${
        r.image.source_url
          ? `<a href="${esc(r.image.source_url)}" target="_blank" rel="noopener">${esc(S.photo(r.image.credit, r.image.license))}</a>`
          : esc(S.photo(r.image.credit, r.image.license))
      }</p>`
    : '';
  return `<div class="sheet-scroll">
    <div class="hero">${c.img === PLACEHOLDER ? '' : `<img class="hero-bg" src="${esc(c.img)}" alt="">`}<img class="hero-img" src="${esc(c.img)}" alt=""></div>
    <button class="chip chip-l" type="button" data-close aria-label="${esc(S.close)}">${icon.close}</button>
    <button class="chip chip-r${fav ? ' on' : ''}" type="button" data-fav="${esc(r.id)}" aria-pressed="${fav}" aria-label="${esc(fav ? S.favRemove : S.favAdd)}">${icon.heart}</button>
    <div class="sheet-body">
      <h1 class="sheet-title" id="sheet-title">${esc(r.title)}</h1>
      ${r.subtitle ? `<p class="sheet-sub">${esc(r.subtitle)}</p>` : ''}
      <div class="meta"><span class="time">${icon.clock}${esc(S.minutes(c.time))}</span>${pills}</div>
      ${macrosHTML(r.nutrition_estimate)}
      <div class="ctas">
        <button class="btn-primary btn-box" type="button" data-add="${esc(r.id)}" aria-pressed="false"></button>
        <a class="btn-secondary" href="${router.href.cook(r.id, 1)}">${esc(S.cook)}</a>
      </div>
      ${mineActionsHTML(r)}
      <section class="block">
        <div class="block-head"><h2>${esc(S.ingredients)}</h2><span>${esc(S.servings(r.servings))}</span></div>
        <ul class="ings">${own.map(ingRow).join('')}</ul>
        ${
          pantry.length
            ? `<details class="pantry"><summary>${esc(S.pantry)}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
              <ul class="ings">${pantry.map(ingRow).join('')}</ul></details>`
            : ''
        }
      </section>
      <section class="block">
        <div class="block-head"><h2>${esc(S.steps)}</h2></div>
        <ol class="steps">${r.steps.map((st) => `<li>${esc(st.text)}</li>`).join('')}</ol>
      </section>
      ${credit}
    </div>
  </div>`;
}

/** Edit / Send to Ryan / Delete, only on Mum's own (local) recipes. */
function mineActionsHTML(r) {
  if (!store.getMine(r.id)) return '';
  const local = isLocalMine(r.id);
  return `<div class="mine-actions">
      ${local ? `<a class="btn-secondary" href="${router.href.new(r.id)}">${esc(S.mineEdit)}</a>` : ''}
      ${local ? `<button class="btn-secondary" type="button" data-share="${esc(r.id)}">${esc(S.mineSend)}</button>` : ''}
      <button class="btn-text" type="button" data-del="${esc(r.id)}">${esc(S.mineDelete)}</button>
    </div>
    <div class="share-fallback" hidden></div>`;
}

let sheet = null; // { id, el, opener }
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function syncSheet() {
  if (!sheet) return;
  const sel = store.inBox(sheet.id);
  const b = sheet.el.querySelector('.btn-box');
  b.classList.toggle('on', sel);
  b.setAttribute('aria-pressed', sel);
  b.innerHTML = sel ? `${icon.check}${esc(S.inBoxCta)}` : `${icon.plus.replace(' class="i-plus"', '')}${esc(S.addToBox)}`;
  const f = sheet.el.querySelector('[data-fav]');
  const fav = store.isFav(sheet.id);
  f.classList.toggle('on', fav);
  f.setAttribute('aria-pressed', fav);
  f.setAttribute('aria-label', fav ? S.favRemove : S.favAdd);
}

async function openSheet(id) {
  if (sheet?.id === id) return;
  closeSheet(true);
  let r;
  try {
    r = await getRecipe(id);
  } catch {
    if (route.name !== 'recipe' || route.id !== id) return;
    if (navigator.onLine === false) {
      // not saved for offline yet: stay where she was and say why
      if (cameInApp) history.back();
      else location.replace(router.href.home());
      toast(S.needsInternet);
    } else location.replace(router.href.home());
    return;
  }
  if (route.name !== 'recipe' || route.id !== id) return;
  const el = document.createElement('div');
  el.className = 'sheet';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'sheet-title');
  el.tabIndex = -1;
  el.innerHTML = sheetHTML(r);
  document.body.append(el);
  sheet = { id, el, opener: document.activeElement };
  syncSheet();
  $app.inert = true;
  $bar.inert = true;
  document.body.classList.add('sheet-open');
  bindSwipeDown(el);
  el.getBoundingClientRect();
  requestAnimationFrame(() => {
    el.classList.add('open');
    el.focus({ preventScroll: true });
  });
}

function closeSheet(instant = false) {
  if (!sheet) return;
  const { el, opener } = sheet;
  sheet = null;
  $app.inert = false;
  $bar.inert = false;
  document.body.classList.remove('sheet-open');
  el.style.transform = '';
  if (instant || reduced()) el.remove();
  else {
    el.classList.remove('open');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400);
  }
  if (opener?.isConnected) opener.focus({ preventScroll: true });
}

/** Leave the sheet the way we came: history back if opened in-app, else go home. */
function dismiss() {
  if (cameInApp) history.back();
  else location.replace(router.href.home());
}

function bindSwipeDown(el) {
  const scroller = el.querySelector('.sheet-scroll');
  let y0 = null;
  let dy = 0;
  el.addEventListener('touchstart', (e) => {
    y0 = scroller.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
    dy = 0;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0) {
      y0 = null;
      el.style.transform = '';
      return;
    }
    e.preventDefault();
    el.classList.add('dragging');
    el.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  el.addEventListener('touchend', () => {
    if (y0 === null) return;
    el.classList.remove('dragging');
    y0 = null;
    if (dy > 120) dismiss();
    else el.style.transform = '';
  });
}

// ---------- toast (gentle one-line messages) ----------
let toastTimer = null;
/** action: optional { label, run } shown as a button in the toast (e.g. Undo). */
function toast(msg, action = null) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-btn';
    b.textContent = action.label;
    b.addEventListener('click', () => {
      el.classList.remove('show', 'has-action');
      action.run();
    });
    el.append(b);
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show', 'has-action'), action ? 7000 : 4000);
}

// ---------- "Show me different dishes" ----------
let ryanWeek = null; // the week file's own cards, so "Back to Ryan's picks" is instant
let weekCounts = { weekly: 10, inspiration: 5 };

/** Show this ISO week's override if there is one, else the week file. */
function applyMenu() {
  const o = store.menu(isoWeek());
  const cards = (ids) => ids.map((id) => indexById.get(id)).filter(Boolean).map(card);
  const weekly = o ? cards(o.weekly) : [];
  if (o && weekly.length) {
    week = { ...week, weekly, inspiration: cards(o.inspiration) };
    return;
  }
  if (o) store.clearMenu(); // its recipes are gone from the library
  week = { ...week, ...ryanWeek };
}

function showWeekly() {
  renderHome();
  const h = $app.querySelector('.section');
  if (h) scrollTo({ top: Math.max(0, h.getBoundingClientRect().top + scrollY - 96), behavior: reduced() ? 'auto' : 'smooth' });
}

async function refreshMenu() {
  const before = store.menu(isoWeek());
  const { recipes: idx = [] } = await getIndex();
  const shown = [...week.weekly, ...week.inspiration].map((c) => c.id);
  const next = pickMenu(idx, { weeklyCount: weekCounts.weekly, inspirationCount: weekCounts.inspiration, exclude: shown });
  if (!next.weekly.length) return;
  store.setMenu({ week: isoWeek(), ...next });
  applyMenu();
  showWeekly();
  toast(S.refreshToast, {
    label: S.undo,
    run: () => {
      if (before) store.setMenu(before);
      else store.clearMenu();
      applyMenu();
      showWeekly();
    },
  });
}

function backToRyan() {
  store.clearMenu();
  applyMenu();
  showWeekly();
}

// ---------- finder (#/find) ----------
let findTerms = []; // committed chips, kept while she opens recipes and comes back
let findTimer = null;

/** Index entries plus her own local recipes, ready to search. */
async function findPool() {
  const { recipes: idx = [] } = await getIndex();
  const own = store
    .mine()
    .filter((r) => !repoIds.has(r.id))
    .map((r) => ({
      id: r.id,
      title: r.title,
      image: r.image?.src,
      tags: r.tags || [],
      time_min: r.time_min,
      ing: (r.ingredients || []).filter((i) => !i.pantry).map((i) => `${i.name} / ${i.ebag_query || ''}`.toLowerCase()),
    }));
  return [...idx, ...own].map(prepare);
}

function termChipsHTML() {
  return findTerms
    .map(
      (t, i) => `<li class="tchip">${esc(t)}<button type="button" data-unterm="${i}" aria-label="${esc(S.findRemove(t))}">${icon.close}</button></li>`
    )
    .join('');
}

function quickChipsHTML() {
  const on = new Set(findTerms.map(normTerm));
  return S.findPopularItems
    .map((q) => `<button class="filter qchip" type="button" data-q="${esc(q)}" aria-pressed="${on.has(normTerm(q))}">${esc(q)}</button>`)
    .join('');
}

async function renderFind() {
  $app.innerHTML = `
    <header class="topbar"><div class="wrap mid">
      <h1 class="topbar-title"><a class="icon-btn plain" href="${router.href.home()}" aria-label="${esc(S.back)}">${icon.back}</a>${esc(S.findTitle)}</h1>
    </div></header>
    <main class="wrap find">
      <div class="find-box" data-focus-find>
        <span class="find-box-ic">${icon.search}</span>
        <ul class="tchips">${termChipsHTML()}</ul>
        <input class="find-input" id="find-input" type="text" inputmode="search" enterkeyhint="search" autocomplete="off"
          autocapitalize="none" spellcheck="false" placeholder="${esc(S.findPlaceholder)}" aria-label="${esc(S.findInputLabel)}">
      </div>
      <section class="find-pop">
        <h2 class="find-h">${esc(S.findPopular)}</h2>
        <div class="qchips">${quickChipsHTML()}</div>
      </section>
      <div class="find-results"></div>
    </main>`;
  await renderFindResults();
}

function syncFindTerms() {
  const tc = $app.querySelector('.tchips');
  if (tc) tc.innerHTML = termChipsHTML();
  const qc = $app.querySelector('.qchips');
  if (qc) qc.innerHTML = quickChipsHTML();
  const input = $app.querySelector('#find-input');
  if (input) input.placeholder = findTerms.length ? '' : S.findPlaceholder;
  renderFindResults();
}

function addTerms(parts) {
  let changed = false;
  for (const p of parts) {
    const t = p.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!normTerm(t) || findTerms.some((x) => normTerm(x) === normTerm(t))) continue;
    findTerms = [...findTerms, t];
    changed = true;
  }
  if (changed) syncFindTerms();
  return changed;
}

function commitFindInput() {
  const input = $app.querySelector('#find-input');
  if (!input || !input.value.trim()) return;
  const parts = input.value.split(/[,،;]/);
  input.value = '';
  if (!addTerms(parts)) renderFindResults();
}

async function renderFindResults() {
  const box = $app.querySelector('.find-results');
  if (!box) return;
  const pending = $app.querySelector('#find-input')?.value.trim() || '';
  const terms = [...findTerms, ...(normTerm(pending).length >= 3 ? [pending] : [])];
  const grid = (title, items) =>
    items.length
      ? `<section class="section"><div class="section-head"><h2>${esc(title)}</h2></div>
          <ul class="grid">${items.map((it) => cardHTML(card(it.entry), it.note)).join('')}</ul></section>`
      : '';
  let html;
  if (!terms.length) {
    html = grid(S.findWeek, week.weekly.map((c) => ({ entry: { id: c.id, title: c.title, image: c.img, tags: c.tags, time_min: c.time } })));
  } else {
    const pool = await findPool();
    const { best, good } = search(pool, terms, 24);
    const withNote = (s) => ({ entry: s.entry, note: S.findUses(s.uses.slice(0, 3), s.toBuy) });
    if (best.length || good.length) html = grid(S.findBest, best.map(withNote)) + grid(S.findGood, good.map(withNote));
    else {
      const quick = [...pool].sort((a, b) => a.time_min - b.time_min).slice(0, 6);
      html = grid(S.findNone, quick.map((entry) => ({ entry })));
    }
  }
  if (route.name !== 'find' && route.name !== 'recipe') return;
  box.innerHTML = html;
}

// ---------- my recipe form (#/new, #/new/<id>) ----------
let formTime = 30;
let formEditing = null; // the recipe being changed, or null for a new one

function formValues() {
  const f = $app.querySelector('.rform');
  if (!f) return null;
  return { title: f.elements.title.value, time: formTime, ingredients: f.elements.ingredients.value, steps: f.elements.steps.value };
}

function syncForm() {
  const v = formValues();
  if (!v) return;
  const need = [];
  if (!v.title.trim()) need.push(S.formNeedName);
  if (!mine.lines(v.ingredients).length) need.push(S.formNeedIng);
  if (!mine.lines(v.steps).length) need.push(S.formNeedStep);
  $app.querySelector('.btn-save').disabled = need.length > 0;
  $app.querySelector('.form-hint').textContent = need.length ? S.formNeed(need) : S.formReady;
  if (!formEditing) store.setDraft(v);
}

function autosize(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
}

function renderNew(r) {
  formEditing = r.id ? store.getMine(r.id) : null;
  if (r.id && !formEditing) {
    location.replace(router.href.new());
    return;
  }
  const d = formEditing
    ? {
        title: formEditing.title,
        time: formEditing.time_min,
        ingredients: formEditing.ingredients.map(mine.ingredientLine).join('\n'),
        steps: formEditing.steps.map((s) => s.text).join('\n'),
      }
    : { title: '', time: 30, ingredients: '', steps: '', ...(store.draft() || {}) };
  formTime = mine.TIMES.includes(d.time) ? d.time : 30;
  const times = S.formTimes
    .map((t) => `<button class="filter tchoice" type="button" data-time="${t.min}" aria-pressed="${t.min === formTime}">${esc(t.label)}</button>`)
    .join('');
  $app.innerHTML = `
    <header class="topbar"><div class="wrap narrow">
      <h1 class="topbar-title"><button class="icon-btn plain" type="button" data-back aria-label="${esc(S.back)}">${icon.back}</button>${esc(formEditing ? S.editTitle : S.newTitle)}</h1>
    </div></header>
    <main class="wrap form">
      <form class="rform" novalidate>
        <label class="field">
          <span class="field-label">${esc(S.formName)}</span>
          <input class="input" name="title" type="text" maxlength="80" autocomplete="off" enterkeyhint="next" placeholder="${esc(S.formNamePh)}" value="${esc(d.title)}">
        </label>
        <div class="field" role="group" aria-labelledby="time-label">
          <span class="field-label" id="time-label">${esc(S.formTime)}</span>
          <div class="qchips">${times}</div>
        </div>
        <label class="field">
          <span class="field-label">${esc(S.formIngs)}</span>
          <textarea class="input area" name="ingredients" rows="6" placeholder="${esc(S.formIngsPh)}">${esc(d.ingredients)}</textarea>
        </label>
        <label class="field">
          <span class="field-label">${esc(S.formSteps)}</span>
          <textarea class="input area" name="steps" rows="6" placeholder="${esc(S.formStepsPh)}">${esc(d.steps)}</textarea>
        </label>
        <div class="form-foot">
          <button class="btn-primary btn-save" type="submit" disabled>${esc(S.formSave)}</button>
          <p class="form-hint" aria-live="polite"></p>
        </div>
      </form>
    </main>`;
  $app.querySelectorAll('textarea').forEach(autosize);
  syncForm();
}

function saveForm() {
  const v = formValues();
  if (!v || $app.querySelector('.btn-save').disabled) return;
  const r = mine.fromForm(v, formEditing);
  store.saveMine(r);
  toast(S.mineSaved);
  if (formEditing) {
    formEditing = null;
    if (cameInApp) history.back();
    else location.replace(router.href.recipe(r.id));
  } else {
    store.clearDraft();
    location.replace(router.href.recipe(r.id));
  }
}

function leaveForm() {
  if (cameInApp) history.back();
  else location.replace(router.href.home());
}

// ---------- import (#/import/<data>) and share ----------
function handleImport(data) {
  const r = mine.decode(data);
  if (!r) {
    location.replace(router.href.home());
    toast(S.mineBadLink);
    return;
  }
  if (!repoIds.has(r.id) && !store.getMine(r.id)) store.saveMine(r);
  location.replace(router.href.recipe(r.id));
  toast(S.mineImported);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* fall back below */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

async function shareMine(id) {
  const r = store.getMine(id);
  if (!r) return;
  const url = mine.shareLink(r);
  if (navigator.share) {
    try {
      await navigator.share({ title: r.title, text: S.mineShareText(r.title), url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return; // she closed the share sheet
    }
  }
  if (await copyText(url)) {
    toast(S.mineCopied);
    return;
  }
  // last resort: show the link so it can be copied by hand
  const box = sheet?.el.querySelector('.share-fallback');
  if (!box) return;
  box.hidden = false;
  box.innerHTML = `<p>${esc(S.mineCopyHere)}</p><input class="input" readonly value="${esc(url)}">`;
  box.querySelector('input').select();
}

// ---------- routing ----------
let lastScreen = null;
let cameInApp = false; // true once we've navigated within this session
let routed = false;
async function onRoute(r) {
  cameInApp = routed;
  routed = true;
  route = r;
  if (r.name !== 'cook') {
    keepAwake(false);
    cookPrev = null;
  }
  if (r.name === 'import') {
    handleImport(r.data);
    return;
  }
  if (r.name === 'bad') {
    location.replace(router.href.home());
    toast(S.mineBadLink);
    return;
  }
  const behind = ['home', 'favs', 'find', 'order'].includes(lastScreen) ? lastScreen : 'home';
  const screen = ['favs', 'order', 'cook', 'find', 'new'].includes(r.name) ? r.name : r.name === 'recipe' ? behind : 'home';
  if (screen !== lastScreen || r.name === 'order' || r.name === 'cook' || r.name === 'new') {
    const moved = screen !== lastScreen;
    lastScreen = screen;
    if (screen === 'favs') await renderFavs();
    else if (screen === 'order') await renderOrder();
    else if (screen === 'cook') await renderCook(r);
    else if (screen === 'find') await renderFind();
    else if (screen === 'new') renderNew(r);
    else renderHome();
    if (moved) scrollTo(0, 0);
  }
  if (r.name === 'recipe') openSheet(r.id);
  else closeSheet();
  renderBar();
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const add = e.target.closest('[data-add]');
  if (add) {
    e.preventDefault();
    store.toggleBox(add.dataset.add);
    add.classList.remove('pop');
    void add.offsetWidth;
    add.classList.add('pop');
    return;
  }
  if (e.target.closest('[data-refresh]')) {
    refreshMenu();
    return;
  }
  if (e.target.closest('[data-ryan]')) {
    backToRyan();
    return;
  }
  const f = e.target.closest('[data-filter]');
  if (f) {
    filter = f.dataset.filter;
    const x = $app.querySelector('.filters')?.scrollLeft ?? 0;
    renderHome();
    $app.querySelector('.filters').scrollLeft = x;
    return;
  }
  const open = e.target.closest('[data-open]');
  if (open) {
    // let the link open eBag, then tick it off (we can't see her real basket)
    setTimeout(() => store.setTicked(open.dataset.open, true), 300);
    return;
  }
  const untick = e.target.closest('[data-untick]');
  if (untick) {
    store.setTicked(untick.dataset.untick, false);
    return;
  }
  const clear = e.target.closest('[data-clear]');
  if (clear) {
    // two-tap confirm, no dialog: first tap arms it for 4 s
    if (!clear.dataset.armed) {
      clear.dataset.armed = '1';
      clear.textContent = S.shopClearConfirm;
      setTimeout(() => {
        if (!clear.isConnected) return;
        delete clear.dataset.armed;
        clear.textContent = S.shopNewWeek;
      }, 4000);
      return;
    }
    store.clearBox();
    shopWasDone = false;
    location.replace(router.href.home());
    return;
  }
  const fav = e.target.closest('[data-fav]');
  if (fav) {
    store.toggleFav(fav.dataset.fav);
    return;
  }
  const step = e.target.closest('[data-step]');
  if (step) {
    cookGo(Number(step.dataset.step));
    return;
  }
  if (e.target.closest('[data-cook-exit]')) {
    exitCook();
    return;
  }
  if (e.target.closest('[data-close]')) {
    dismiss();
    return;
  }
  const unterm = e.target.closest('[data-unterm]');
  if (unterm) {
    findTerms = findTerms.filter((_, i) => i !== Number(unterm.dataset.unterm));
    syncFindTerms();
    return;
  }
  const q = e.target.closest('[data-q]');
  if (q) {
    const on = findTerms.findIndex((t) => normTerm(t) === normTerm(q.dataset.q));
    if (on >= 0) {
      findTerms = findTerms.filter((_, i) => i !== on);
      syncFindTerms();
    } else addTerms([q.dataset.q]);
    return;
  }
  if (e.target.closest('[data-focus-find]') && !e.target.closest('button')) {
    $app.querySelector('#find-input')?.focus();
    return;
  }
  const time = e.target.closest('[data-time]');
  if (time) {
    formTime = Number(time.dataset.time);
    $app.querySelectorAll('[data-time]').forEach((b) => b.setAttribute('aria-pressed', b === time));
    syncForm();
    return;
  }
  if (e.target.closest('[data-back]')) {
    leaveForm();
    return;
  }
  const share = e.target.closest('[data-share]');
  if (share) {
    shareMine(share.dataset.share);
    return;
  }
  const del = e.target.closest('[data-del]');
  if (del) {
    // two-tap confirm, no dialog
    if (!del.dataset.armed) {
      del.dataset.armed = '1';
      del.textContent = S.mineDeleteConfirm;
      setTimeout(() => {
        if (!del.isConnected) return;
        delete del.dataset.armed;
        del.textContent = S.mineDelete;
      }, 4000);
      return;
    }
    store.removeMine(del.dataset.del);
    lastScreen = null; // the screen behind still shows it: redraw
    dismiss();
    return;
  }
  if (e.target.closest('[data-retry]')) boot();
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'find-input') {
    const input = e.target;
    if (/[,،;]/.test(input.value)) {
      const parts = input.value.split(/[,،;]/);
      input.value = parts.pop().trimStart();
      if (addTerms(parts)) return;
    }
    clearTimeout(findTimer);
    findTimer = setTimeout(renderFindResults, 150);
    return;
  }
  if (e.target.closest('.rform')) {
    if (e.target.tagName === 'TEXTAREA') autosize(e.target);
    syncForm();
  }
});

document.addEventListener('submit', (e) => {
  if (!e.target.closest('.rform')) return;
  e.preventDefault();
  saveForm();
});

document.addEventListener(
  'blur',
  (e) => {
    if (e.target.id === 'find-input') commitFindInput();
  },
  true
);

document.addEventListener('keydown', (e) => {
  if (e.target.id === 'find-input') {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitFindInput();
    } else if (e.key === 'Backspace' && !e.target.value && findTerms.length) {
      findTerms = findTerms.slice(0, -1);
      syncFindTerms();
    }
    return;
  }
  if (e.key === 'Enter' && e.target.name === 'title' && e.target.closest('.rform')) {
    e.preventDefault();
    e.target.form.elements.ingredients.focus();
    return;
  }
  if (e.key === 'Escape' && sheet) dismiss();
  if (route.name === 'cook') {
    if (e.key === 'Escape') exitCook();
    const sel = { ArrowRight: '.cook-btn.next', ArrowLeft: '.cook-btn.prev:not([disabled])' }[e.key];
    const btn = sel && $app.querySelector(sel);
    if (btn) cookGo(Number(btn.dataset.step));
  }
});

// image fallback → placeholder
document.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && !img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER;
  },
  true
);

addEventListener(
  'scroll',
  () => $app.querySelector('.topbar')?.classList.toggle('scrolled', scrollY > 4),
  { passive: true }
);

store.onChange(() => {
  syncCards();
  syncSheet();
  if (lastScreen === 'order' && route.name === 'order') renderOrder();
  if (route.name === 'cook') {
    const f = $app.querySelector('.btn-fav');
    if (f) {
      const on = store.isFav(route.id);
      f.classList.toggle('on', on);
      f.setAttribute('aria-pressed', on);
      f.innerHTML = `${icon.heart}${esc(on ? S.favOn : S.favAdd)}`;
    }
  }
  renderBar();
});

// ---------- offline ----------
if ('serviceWorker' in navigator) {
  // A new worker took over (e.g. after a deploy): reload once so the fresh shell shows.
  // Skip the very first install, and never reload twice within 10 s (loop guard).
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    let last = 0;
    try {
      last = Number(sessionStorage.getItem('kg.swReload')) || 0;
      if (Date.now() - last < 10000) return;
      sessionStorage.setItem('kg.swReload', String(Date.now()));
    } catch {
      /* no sessionStorage: the in-memory flag still guards this page */
    }
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/** Fetch every card photo of the week once, so the service worker has them offline. */
function warmCache(srcs) {
  const go = () => [...new Set(srcs)].forEach((src) => fetch(src).catch(() => {}));
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 3000 });
  else setTimeout(go, 1500);
}

// ---------- boot ----------
async function boot() {
  try {
    const [w, idx] = await Promise.all([loadWeek(), getIndex()]);
    repoIds = new Set((idx.recipes || []).map((r) => r.id));
    indexById = new Map((idx.recipes || []).map((r) => [r.id, r]));
    const load = (ids) => Promise.all(ids.map((id) => getRecipe(id).then(card).catch(() => null)));
    const [weekly, inspiration] = await Promise.all([load(w.weekly), load(w.inspiration)]);
    week = { id: w.id, starts: w.starts, weekly: weekly.filter(Boolean), inspiration: inspiration.filter(Boolean) };
    ryanWeek = { weekly: week.weekly, inspiration: week.inspiration };
    weekCounts = { weekly: w.weekly.length || 10, inspiration: w.inspiration.length || 5 };
    applyMenu();
    store.setWeek(w.id);
    lastScreen = null;
    router.start(onRoute);
    warmCache([...week.weekly, ...week.inspiration].map((c) => c.img));
  } catch {
    renderError();
  }
}

boot();
