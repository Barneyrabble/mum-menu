// "Show me different dishes": pick a fresh weekly + inspiration set from data/index.json.
// Pure functions, no DOM; the randomness comes in as `rng` so tests can seed it.

const PLACEHOLDER = 'images/placeholder.svg';
const MIN = { quick: 4, vegetarian: 2, protein: 3, fish: 1 };
const MAX_SAME_PROTEIN = 3; // keeps the week varied and makes "never twice in a row" always possible

/** Small seeded RNG (mulberry32): same seed → same sequence. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// First ingredient that names a protein decides the dish's main protein (stock doesn't count).
const PROTEINS = [
  ['fish', /salmon|\bcod\b|hake|trout|tuna|mackerel|sea bass|\bfish|prawn|shrimp|mussel|squid|сьомга|риба|скарид|скумрия|пъстърва|миди|калмар/],
  ['chicken', /chicken|пиле|пилеш/],
  ['turkey', /turkey|пуешк/],
  ['lamb', /\blamb|агнеш/],
  ['pork', /pork|bacon|\bham\b|sausage|chorizo|свинск|наденица|бекон/],
  ['beef', /beef|steak|телеш|говеж/],
  ['mince', /mince|кайма/],
];

/** "chicken", "fish", … or null (vegetarian / no clear protein). */
export function mainProtein(r) {
  if ((r.tags || []).includes('vegetarian')) return null;
  for (const ing of r.ing || []) {
    if (/stock|бульон/.test(ing)) continue;
    const hit = PROTEINS.find(([, re]) => re.test(ing));
    if (hit) return hit[0];
  }
  return null;
}

export const hasPhoto = (r) => !!r.image && !String(r.image).endsWith(PLACEHOLDER);
const traits = {
  quick: (r) => r.time_min <= 25,
  vegetarian: (r) => (r.tags || []).includes('vegetarian'),
  protein: (r) => (r.tags || []).includes('protein'),
  fish: (r) => mainProtein(r) === 'fish',
};

/** Reorder so no two neighbours share a main protein (always take the most crowded protein that fits). */
export function spread(list) {
  const left = [...list];
  const out = [];
  while (left.length) {
    const last = out.length ? mainProtein(out[out.length - 1]) : null;
    const crowd = (r) => (mainProtein(r) ? left.filter((x) => mainProtein(x) === mainProtein(r)).length : 0);
    const ok = left.filter((r) => !mainProtein(r) || mainProtein(r) !== last);
    let pick = ok[0] || left[0];
    for (const r of ok) if (crowd(r) > crowd(pick)) pick = r;
    out.push(pick);
    left.splice(left.indexOf(pick), 1);
  }
  return out;
}

/**
 * entries: index recipes. Returns { weekly: [ids], inspiration: [ids] }.
 * Photos first (placeholders only if there aren't enough), nothing from `exclude`,
 * weekly ≥ 4 quick, ≥ 2 vegetarian, ≥ 3 protein, ≥ 1 fish when possible, ≤ 3 of one protein.
 */
export function pickMenu(entries, { weeklyCount = 10, inspirationCount = 5, exclude = [], rng = Math.random } = {}) {
  const skip = new Set(exclude);
  const pool = entries.filter((r) => r && r.id && !skip.has(r.id));
  const need = weeklyCount + inspirationCount;
  const photos = shuffle(pool.filter(hasPhoto), rng);
  const candidates = photos.length >= need ? photos : [...photos, ...shuffle(pool.filter((r) => !hasPhoto(r)), rng)];

  const weekly = [];
  const proteinCount = (p) => weekly.filter((r) => mainProtein(r) === p).length;
  const fits = (r) => !weekly.includes(r) && (!mainProtein(r) || proteinCount(mainProtein(r)) < MAX_SAME_PROTEIN);
  for (const [trait, min] of Object.entries(MIN)) {
    while (weekly.length < weeklyCount && weekly.filter(traits[trait]).length < min) {
      const r = candidates.find((c) => fits(c) && traits[trait](c));
      if (!r) break; // not available: best effort
      weekly.push(r);
    }
  }
  for (const r of candidates) if (weekly.length < weeklyCount && fits(r)) weekly.push(r);
  for (const r of candidates) if (weekly.length < weeklyCount && !weekly.includes(r)) weekly.push(r);

  const rest = candidates.filter((r) => !weekly.includes(r));
  // photos before placeholders, then "inspiration"-tagged dishes first (stable, so still random)
  const rank = (r) => (hasPhoto(r) ? 0 : 2) + ((r.tags || []).includes('inspiration') ? 0 : 1);
  const inspo = [...rest].sort((a, b) => rank(a) - rank(b));
  return { weekly: spread(weekly).map((r) => r.id), inspiration: inspo.slice(0, inspirationCount).map((r) => r.id) };
}
