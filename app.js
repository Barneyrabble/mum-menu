import { S } from './strings.js';
import * as store from './store.js';
import * as router from './router.js';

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
function getRecipe(id) {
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

const matches = (c) => filter === 'all' || (filter === 'бързо' ? c.time <= 25 : c.tags.includes(filter));

// ---------- views ----------
const PILL_TONE = { 'бързо': 'warm', 'протеин': 'warm', 'фибри': 'herb', 'сезонно': 'herb', 'вегетарианско': 'herb' };

function cardHTML(c) {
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
    <ul class="grid">${shown.map(cardHTML).join('')}</ul>
  </section>`;
}

function renderHome() {
  const filters = S.filters
    .map((f) => `<button class="filter" type="button" data-filter="${esc(f.key)}" aria-pressed="${f.key === filter}">${esc(f.label)}</button>`)
    .join('');
  const sections = sectionHTML(S.weekly, week.weekly) + sectionHTML(S.inspiration, week.inspiration);
  $app.innerHTML = `
    <header class="topbar"><div class="wrap">
      <h1 class="topbar-title">${esc(weekRange(week.starts))}</h1>
      <a class="icon-btn" href="${router.href.favs()}" aria-label="${esc(S.favsOpen)}">${icon.heart}</a>
    </div></header>
    <main>
      <nav class="filters" aria-label="${esc(S.filtersLabel)}">${filters}</nav>
      <div class="wrap">${sections || `<p class="empty">${esc(S.filterEmpty)}</p>`}</div>
    </main>`;
}

async function renderFavs() {
  const ids = store.favs();
  const { recipes: idx = [] } = await getIndex();
  const byId = new Map(idx.map((r) => [r.id, r]));
  const cards = ids.map((id) => byId.get(id)).filter(Boolean).map(card);
  $app.innerHTML = `
    <header class="topbar"><div class="wrap">
      <h1 class="topbar-title"><a class="icon-btn plain" href="${router.href.home()}" aria-label="${esc(S.back)}">${icon.back}</a>${esc(S.favs)}</h1>
    </div></header>
    <main><div class="wrap">${
      cards.length
        ? `<section class="section"><ul class="grid">${cards.map(cardHTML).join('')}</ul></section>`
        : `<p class="empty">${esc(S.favsEmpty)}</p>`
    }</div></main>`;
}

/** Sync card selected state in place (keeps scroll + animations). */
function syncCards() {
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
  const show = ids.length > 0 && (route.name === 'home' || route.name === 'favs');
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

// ---------- routing ----------
let lastScreen = null;
async function onRoute(r) {
  route = r;
  const screen = r.name === 'favs' ? 'favs' : 'home';
  if (screen !== lastScreen) {
    lastScreen = screen;
    if (screen === 'favs') await renderFavs();
    else renderHome();
    scrollTo(0, 0);
  }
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
  const f = e.target.closest('[data-filter]');
  if (f) {
    filter = f.dataset.filter;
    const x = $app.querySelector('.filters')?.scrollLeft ?? 0;
    renderHome();
    $app.querySelector('.filters').scrollLeft = x;
    return;
  }
  if (e.target.closest('[data-retry]')) boot();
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
  renderBar();
});

// ---------- boot ----------
async function boot() {
  try {
    const w = await loadWeek();
    const load = (ids) => Promise.all(ids.map((id) => getRecipe(id).then(card).catch(() => null)));
    const [weekly, inspiration] = await Promise.all([load(w.weekly), load(w.inspiration)]);
    week = { id: w.id, starts: w.starts, weekly: weekly.filter(Boolean), inspiration: inspiration.filter(Boolean) };
    store.setWeek(w.id);
    lastScreen = null;
    router.start(onRoute);
  } catch {
    renderError();
  }
}

boot();
