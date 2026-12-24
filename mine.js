// "My recipes": turning Mum's typed lines into recipe objects, and the share link.
// Pure functions, no DOM or storage, so they're easy to reason about.
// scripts/add-mum-recipe.mjs mirrors decode() + sanitize() for the repo side.

export const SHARE_BASE = 'https://barneyrabble.github.io/mum-menu/#/import/';
export const TIMES = [15, 30, 45, 60, 90];
export const UNITS = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'pc', 'clove', 'pinch', 'bunch', 'to taste'];

// What she might type → schema unit.
const UNIT_WORDS = {
  g: 'g', gr: 'g', gram: 'g', grams: 'g', г: 'g', гр: 'g',
  kg: 'kg', кг: 'kg',
  ml: 'ml', мл: 'ml',
  l: 'l', litre: 'l', litres: 'l', liter: 'l', л: 'l',
  tbsp: 'tbsp', tbs: 'tbsp', 'с.л.': 'tbsp', сл: 'tbsp',
  tsp: 'tsp', 'ч.л.': 'tsp', чл: 'tsp',
  pc: 'pc', pcs: 'pc', бр: 'pc', 'бр.': 'pc',
};
const PANTRY = new Set([
  'salt', 'pepper', 'black pepper', 'salt and pepper', 'oil', 'olive oil', 'sunflower oil', 'vegetable oil', 'water',
  'сол', 'пипер', 'черен пипер', 'сол и пипер', 'олио', 'зехтин', 'вода',
]);
const FRACTIONS = '½¼¾⅓⅔';

// Measure words that stay in her text but never go into an eBag search.
const MEASURE_WORDS = new Set([
  'глава', 'глави', 'ч.ч.', 'чч', 'с.л.', 'сл', 'ч.л.', 'чл', 'кофичка', 'кофички', 'скилидка', 'скилидки',
  'щипка', 'щипки', 'бр', 'бр.', 'пакет', 'пакета', 'пакетче', 'връзка', 'връзки', 'кг', 'г', 'гр', 'мл', 'л',
  'консерва', 'буркан', 'шепа', 'парче', 'парчета', 'филия', 'филии',
  'g', 'gr', 'kg', 'ml', 'l', 'tbsp', 'tbs', 'tsp', 'pc', 'pcs', 'cup', 'cups', 'clove', 'cloves', 'pinch',
  'bunch', 'bunches', 'tin', 'tins', 'can', 'cans', 'pack', 'packs', 'packet', 'packets', 'jar', 'jars',
  'slice', 'slices', 'handful', 'head', 'heads', 'pot', 'pots', 'large', 'small', 'medium', 'of',
]);
// "to taste" lines and pinches are pantry, like the library's salt and spices.
const TASTE_RE = /(?:на вкус|to taste|щипк|\bpinch)/i;

// Common English food words → Bulgarian, because eBag's catalogue is Bulgarian.
const BG = {
  egg: 'яйца', cheese: 'сирене', 'white cheese': 'сирене', feta: 'сирене', 'yellow cheese': 'кашкавал',
  cheddar: 'чедър', mozzarella: 'моцарела', parmesan: 'пармезан', onion: 'лук', 'red onion': 'червен лук',
  'spring onion': 'пресен лук', garlic: 'чесън', potato: 'картофи', 'sweet potato': 'сладки картофи',
  mince: 'кайма', 'minced meat': 'кайма', 'minced beef': 'кайма', 'minced pork': 'кайма', chicken: 'пилешко',
  'chicken breast': 'пилешки гърди', 'chicken thigh': 'пилешки бутчета', pork: 'свинско', beef: 'телешко',
  lamb: 'агнешко', fish: 'риба', salmon: 'сьомга', prawn: 'скариди', shrimp: 'скариди', milk: 'прясно мляко',
  yoghurt: 'кисело мляко', yogurt: 'кисело мляко', cream: 'сметана', 'sour cream': 'заквасена сметана',
  butter: 'масло', flour: 'брашно', rice: 'ориз', pasta: 'паста', spaghetti: 'спагети', tomato: 'домати',
  'tomato paste': 'доматено пюре', 'tomato purée': 'доматено пюре', pepper: 'чушки', 'bell pepper': 'чушки',
  carrot: 'моркови', cabbage: 'зеле', leek: 'праз', mushroom: 'гъби', spinach: 'спанак', courgette: 'тиквички',
  zucchini: 'тиквички', aubergine: 'патладжан', eggplant: 'патладжан', cucumber: 'краставици', lemon: 'лимон',
  parsley: 'магданоз', dill: 'копър', bread: 'хляб', lentil: 'леща', chickpea: 'нахут', bean: 'боб',
  'white bean': 'бял боб', sugar: 'захар', honey: 'мед', celery: 'целина', apple: 'ябълки', olive: 'маслини',
};
const singular = (w) => (w.endsWith('ies') ? w.slice(0, -3) + 'y' : /(?:o|ch|sh|x)es$/.test(w) ? w.slice(0, -2) : w.replace(/s$/, ''));
const bgFor = (phrase) => BG[phrase] || BG[phrase.split(' ').map(singular).join(' ')];

/** Her ingredient text → a short eBag search: no measure words, English → Bulgarian when we know it. */
export function searchFor(name) {
  const words = String(name)
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/(?:на вкус|to taste)/g, ' ')
    .split(/[\s,]+/)
    .filter(Boolean);
  while (words.length > 1 && MEASURE_WORDS.has(words[0])) words.shift();
  const core = words.join(' ').trim() || String(name).trim();
  const ws = core.split(' ');
  return bgFor(core) || (ws.length > 1 && (bgFor(ws.slice(-2).join(' ')) || bgFor(ws[ws.length - 1]))) || core;
}

const isPantry = (text) => TASTE_RE.test(text) || PANTRY.has(searchForPantry(text));
const searchForPantry = (text) =>
  String(text)
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => !MEASURE_WORDS.has(w) && !/^[\d.,/½¼¾⅓⅔]+$/.test(w))
    .join(' ')
    .trim();

/** Split a textarea into clean lines: no blanks, no bullets or "1." numbering. */
export function lines(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[•·\-–—*]+\s*|\d{1,2}[.)]\s+)/, '').trim())
    .filter(Boolean);
}

const QTY_RE = new RegExp(`^(\\d+\\s+\\d+\\/\\d+|\\d+\\s*\\/\\s*\\d+|\\d*\\s*[${FRACTIONS}]|\\d+(?:[.,]\\d+)?)\\s*`);

/** "500 g minced pork" → { name: "minced pork", qty: 500, unit: "g" }. Unsure → the whole line is the name. */
export function parseIngredient(line) {
  const whole = { name: line, qty: null, unit: 'pc', pantry: isPantry(line), ebag_query: searchFor(line) };
  const m = line.match(QTY_RE);
  if (!m) return whole;
  let rest = line.slice(m[0].length);
  const raw = m[1].replace(/\s+/g, ' ').trim();
  let qty = /^\d+(?:[.,]\d+)?$/.test(raw) ? Number(raw.replace(',', '.')) : raw.replace(/\s*\/\s*/, '/');
  let unit = 'pc';
  const u = rest.match(/^([^\s\d]+)(?:\s+|$)/);
  if (u && UNIT_WORDS[u[1].toLowerCase()]) {
    unit = UNIT_WORDS[u[1].toLowerCase()];
    rest = rest.slice(u[0].length);
  }
  const name = rest.replace(/^of\s+/i, '').trim();
  if (name.length < 2) return whole;
  if (typeof qty === 'number' && !(qty > 0)) qty = null;
  return { name, qty, unit, pantry: isPantry(line), ebag_query: searchFor(name) };
}

/** Line shown back in the form when editing. */
export function ingredientLine(i) {
  if (i.qty == null) return i.name;
  const unit = i.unit === 'pc' || i.unit === 'to taste' ? '' : ` ${i.unit}`;
  return `${i.qty}${unit} ${i.name}`;
}

const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a',
  ь: 'y', ю: 'yu', я: 'ya',
};
export function slug(title) {
  const s = String(title ?? '')
    .toLowerCase()
    .replace(/[а-я]/g, (c) => TRANSLIT[c] ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/, '');
  return s || 'recipe';
}

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const nearestTime = (n) => TIMES.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), 30);

/** Form fields → recipe object (schema shape). `prev` keeps id + created when editing. */
export function fromForm({ title, time, ingredients, steps }, prev = null) {
  const t = String(title ?? '').trim().slice(0, 80);
  return {
    id: prev?.id || `mine-${slug(t)}-${Date.now().toString(36)}`,
    title: t,
    time_min: TIMES.includes(time) ? time : 30,
    difficulty: 'easy',
    servings: 2,
    tags: [],
    image: { src: 'images/placeholder.svg', credit: null, license: null, source_url: null },
    ingredients: lines(ingredients).map(parseIngredient),
    steps: lines(steps).map((text) => ({ text })),
    ebag_list_url: null,
    source: { type: 'mum' },
    status: 'live',
    added_by: 'mum',
    created: prev?.created || today(),
  };
}

const str = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** Rebuild a recipe from untrusted data (a link, old storage). Anything odd → null. */
export function sanitize(x) {
  if (!x || typeof x !== 'object') return null;
  const id = str(x.id, 80);
  const title = str(x.title, 80);
  if (!id || !/^mine-[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || !title) return null;
  if (!Array.isArray(x.ingredients) || !Array.isArray(x.steps)) return null;
  const ingredients = x.ingredients.slice(0, 60).map((i) => {
    const name = str(i?.name, 120);
    if (!name) return null;
    const qty = typeof i.qty === 'number' && i.qty > 0 ? i.qty : str(i.qty, 12);
    return {
      name,
      qty: qty ?? null,
      unit: UNITS.includes(i.unit) ? i.unit : 'pc',
      pantry: i.pantry === true,
      ebag_query: str(i.ebag_query, 120) || name,
    };
  });
  const steps = x.steps.slice(0, 60).map((s) => (str(s?.text, 2000) ? { text: str(s.text, 2000) } : null));
  if (!ingredients.length || ingredients.includes(null) || !steps.length || steps.includes(null)) return null;
  const created = typeof x.created === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.created) ? x.created : today();
  return {
    id,
    title,
    time_min: Number.isInteger(x.time_min) && x.time_min >= 5 && x.time_min <= 240 ? nearestTime(x.time_min) : 30,
    difficulty: 'easy',
    servings: 2,
    tags: [],
    image: { src: 'images/placeholder.svg', credit: null, license: null, source_url: null },
    ingredients,
    steps,
    ebag_list_url: null,
    source: { type: 'mum' },
    status: 'live',
    added_by: 'mum',
    created,
  };
}

// ---------- share link ----------
function b64u(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(s) {
  let t = s.replace(/-/g, '+').replace(/_/g, '/');
  while (t.length % 4) t += '=';
  const bin = atob(t);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** Only what's needed to rebuild it; sanitize() fills the rest. */
export function encode(r) {
  const { id, title, time_min, created, ingredients, steps } = r;
  return b64u(JSON.stringify({ v: 1, id, title, time_min, created, ingredients, steps }));
}

export const shareLink = (r) => SHARE_BASE + encode(r);

/** base64url payload → recipe, or null. Never throws. */
export function decode(data) {
  try {
    return sanitize(JSON.parse(unb64u(String(data).trim())));
  } catch {
    return null;
  }
}
