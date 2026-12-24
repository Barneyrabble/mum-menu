// Offline ingredient matcher for "What can I make?" (#/find). Pure functions, no DOM.
// Entries: { id, title, ing: ["<english> / <ebag_query>", ...] } from data/index.json.

/** Lower-case, strip accents, simple English plurals. Applied to both sides, so it only has to be consistent. */
export function stemWord(w) {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(?:sh|ch|x|z|o|ss)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function words(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(stemWord);
}

export const normTerm = (s) => words(s).join(' ');

// Same thing, many names (both directions).
const GROUPS = [
  ['mince', 'minced meat', 'minced beef', 'ground beef', 'ground meat', 'кайма'],
  ['prawn', 'shrimp', 'скариди'],
  ['chickpea', 'garbanzo', 'нахут'],
  ['aubergine', 'eggplant', 'патладжан'],
  ['courgette', 'zucchini', 'тиквичка'],
  ['spring onion', 'scallion', 'green onion', 'пресен лук'],
  ['coriander', 'cilantro', 'кориандър'],
  ['pepper', 'bell pepper', 'чушка', 'чушки'],
  ['yoghurt', 'yogurt', 'кисело мляко'],
  ['sirene', 'feta', 'white cheese', 'сирене'],
].map((g) => g.map(normTerm));

// A broad word also finds the specific ones (one direction only).
const BROADER = {
  chicken: ['пиле', 'пилешко', 'пилешки'],
  beef: ['mince', 'steak', 'говеждо', 'кайма'],
  pork: ['свинско'],
  cheese: ['cheddar', 'mozzarella', 'feta', 'parmesan', 'sirene', 'halloumi', 'ricotta', 'kashkaval', 'кашкавал', 'сирене', 'моцарела', 'пармезан'],
  fish: ['salmon', 'cod', 'hake', 'trout', 'tuna', 'mackerel', 'sea bass', 'сьомга', 'риба', 'скумрия', 'пъстърва'],
  pasta: ['spaghetti', 'penne', 'tagliatelle', 'fusilli', 'linguine', 'macaroni', 'orzo', 'паста', 'спагети', 'макарони'],
  bean: ['боб'],
};
const BROADER_N = Object.fromEntries(Object.entries(BROADER).map(([k, v]) => [normTerm(k), v.map(normTerm)]));

// Prefix matches that would be silly ("egg" → "eggplant").
const NOT_PREFIX = { egg: ['eggplant'], pea: ['peanut', 'pear', 'pearl'], oil: [], ham: ['hamburger'] };

/** All phrasings a query term stands for. */
export function variants(term) {
  const t = normTerm(term);
  if (!t) return [];
  const out = new Set([t]);
  for (const g of GROUPS) if (g.includes(t)) g.forEach((x) => out.add(x));
  (BROADER_N[t] || []).forEach((x) => out.add(x));
  return [...out].map((v) => v.split(' '));
}

function lev1(a, b) {
  // true if edit distance ≤ 1
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function wordMatch(q, w) {
  if (q === w) return true;
  if (q.length >= 3 && w.startsWith(q) && !(NOT_PREFIX[q] || []).includes(w)) return true;
  return q.length >= 5 && w.length >= 5 && lev1(q, w);
}

/** Does any variant (all its words) match within one word list? */
const hits = (vars, ws) => vars.some((v) => v.every((q) => ws.some((w) => wordMatch(q, w))));

/** Prepare an index entry once: word lists for title and each ingredient. */
export function prepare(e) {
  // label: the short English name, e.g. "chicken thighs, bone-in (skin on)" → "chicken thighs"
  const label = (s) => s.split(' / ')[0].replace(/\s*\(.*?\)/g, '').split(',')[0].trim();
  const ing = (e.ing || []).map((s) => ({ label: label(s), ws: words(s) }));
  return { ...e, _title: words(e.title), _ing: ing };
}

/**
 * Score prepared entries against query terms.
 * Returns { best: [...], good: [...] } of { entry, uses: [labels], toBuy: n }, max `limit` in total.
 */
export function search(prepared, terms, limit = 24) {
  const tv = terms.map(variants).filter((v) => v.length);
  if (!tv.length) return { best: [], good: [] };
  const scored = [];
  for (const e of prepared) {
    let n = 0;
    const used = new Set();
    for (const vars of tv) {
      let hit = hits(vars, e._title);
      e._ing.forEach((g, k) => {
        if (hits(vars, g.ws)) {
          used.add(k);
          hit = true;
        }
      });
      if (hit) n++;
    }
    if (!n) continue;
    const total = e._ing.length || 1;
    scored.push({
      entry: e,
      n,
      cover: used.size / total,
      uses: [...used].map((k) => e._ing[k].label),
      toBuy: Math.max(0, e._ing.length - used.size),
    });
  }
  scored.sort((a, b) => b.n - a.n || b.cover - a.cover || a.entry.time_min - b.entry.time_min);
  const top = scored.slice(0, limit);
  return { best: top.filter((s) => s.n === tv.length), good: top.filter((s) => s.n < tv.length) };
}
