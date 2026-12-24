// localStorage state, prefix `kg.` (SPEC § State).
// kg.box     { week, ids }  resets when the week changes
// kg.shop    { week, ticked }  shopping-list ticks: "r:<recipeId>" | "q:<ebag_query>"
// kg.favs    [ids]
// kg.mine    [recipe]  Mum's own recipes (schema shape, ids "mine-…")
// kg.draft   { title, time, ingredients, steps }  unsaved new-recipe form
// kg.menu    { week, weekly, inspiration }  "Show me different dishes" override, ISO-week scoped

const P = 'kg.';

function read(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(P + key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(P + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: state just won't persist */
  }
}

let week = null;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

function weekList(key) {
  const v = read(key, null);
  if (!v || v.week !== week || !Array.isArray(v.ids)) return [];
  return v.ids;
}

/** Bind week-scoped state to the loaded week; stale picks/ticks are dropped. */
export function setWeek(id) {
  week = id;
  const b = read('box', null);
  if (b && b.week !== id) write('box', { week: id, ids: [] });
  const s = read('shop', null);
  if (s && s.week !== id) write('shop', { week: id, ticked: [] });
  try {
    localStorage.removeItem(P + 'ordered'); // replaced by kg.shop
  } catch {
    /* blocked storage */
  }
}

export const onChange = (fn) => listeners.add(fn);

export const box = () => weekList('box');
export const inBox = (id) => box().includes(id);
export function toggleBox(id) {
  const ids = box();
  const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
  write('box', { week, ids: next });
  if (!next.length) write('shop', { week, ticked: [] });
  emit();
}
/** Empty the box and every shopping-list tick. */
export function clearBox() {
  write('box', { week, ids: [] });
  write('shop', { week, ticked: [] });
  emit();
}

export function ticked() {
  const v = read('shop', null);
  if (!v || v.week !== week || !Array.isArray(v.ticked)) return [];
  return v.ticked;
}
export const isTicked = (key) => ticked().includes(key);
export function setTicked(key, on) {
  const keys = ticked().filter((k) => k !== key);
  write('shop', { week, ticked: on ? [...keys, key] : keys });
  emit();
}

export const favs = () => {
  const v = read('favs', []);
  return Array.isArray(v) ? v : [];
};
export const isFav = (id) => favs().includes(id);
export function toggleFav(id) {
  const ids = favs();
  write('favs', ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  emit();
}

// ---------- My recipes ----------
let persistAsked = false;
export const mine = () => {
  const v = read('mine', []);
  return Array.isArray(v) ? v.filter((r) => r && typeof r.id === 'string') : [];
};
export const getMine = (id) => mine().find((r) => r.id === id) || null;
/** Add or replace (same id keeps its place). */
export function saveMine(recipe) {
  const list = mine();
  const i = list.findIndex((r) => r.id === recipe.id);
  if (i >= 0) list[i] = recipe;
  else list.push(recipe);
  write('mine', list);
  if (!persistAsked) {
    persistAsked = true;
    try {
      navigator.storage?.persist?.()?.catch?.(() => {});
    } catch {
      /* not supported */
    }
  }
  emit();
}
export function removeMine(id) {
  write('mine', mine().filter((r) => r.id !== id));
  if (box().includes(id)) write('box', { week, ids: box().filter((x) => x !== id) });
  if (favs().includes(id)) write('favs', favs().filter((x) => x !== id));
  emit();
}

export const draft = () => read('draft', null);
export const setDraft = (d) => write('draft', d);
export function clearDraft() {
  try {
    localStorage.removeItem(P + 'draft');
  } catch {
    /* blocked storage */
  }
}

// ---------- "Show me different dishes" ----------
/** The override for this ISO week, or null (another week's override is ignored). */
export function menu(weekId) {
  const v = read('menu', null);
  if (!v || v.week !== weekId || !Array.isArray(v.weekly) || !Array.isArray(v.inspiration)) return null;
  return v;
}
export const setMenu = (v) => write('menu', v);
export function clearMenu() {
  try {
    localStorage.removeItem(P + 'menu');
  } catch {
    /* blocked storage */
  }
}
