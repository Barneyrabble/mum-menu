// localStorage state, prefix `kg.` (SPEC § State).
// kg.box     { week, ids }  resets when the week changes
// kg.ordered { week, ids }  rows ticked "✓ Добавено" this week
// kg.favs    [ids]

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
  for (const key of ['box', 'ordered']) {
    const v = read(key, null);
    if (v && v.week !== id) write(key, { week: id, ids: [] });
  }
}

export const onChange = (fn) => listeners.add(fn);

export const box = () => weekList('box');
export const inBox = (id) => box().includes(id);
export function toggleBox(id) {
  const ids = box();
  const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
  write('box', { week, ids: next });
  if (!next.includes(id)) setOrdered(id, false);
  emit();
}
export function clearBox() {
  write('box', { week, ids: [] });
  write('ordered', { week, ids: [] });
  emit();
}

export const ordered = () => weekList('ordered');
export function setOrdered(id, on) {
  const ids = ordered().filter((x) => x !== id);
  write('ordered', { week, ids: on ? [...ids, id] : ids });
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
