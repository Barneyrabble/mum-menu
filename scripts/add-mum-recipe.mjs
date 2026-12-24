#!/usr/bin/env node
// Turns a recipe Mum sent from the app ("Send to Ryan") into data/recipes/<id>.json,
// then validates and rebuilds the index. Keeps her words and units.
// Usage: node scripts/add-mum-recipe.mjs '<import link | base64url | JSON>' [--force]
import { existsSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, DATA, readJson } from './lib.mjs';

const args = process.argv.slice(2);
const force = args.includes('--force');
const input = args.filter((a) => a !== '--force').join(' ').trim();
const die = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};
if (!input) die("usage: node scripts/add-mum-recipe.mjs '<link from Mum>'");

// ---------- decode (mirrors mine.js) ----------
function decode(s) {
  if (s.startsWith('{')) return JSON.parse(s);
  const data = s.includes('/import/') ? s.split('/import/').pop() : s;
  let b = decodeURIComponent(data).trim().replace(/-/g, '+').replace(/_/g, '/');
  while (b.length % 4) b += '=';
  return JSON.parse(Buffer.from(b, 'base64').toString('utf8'));
}

let raw;
try {
  raw = decode(input);
} catch {
  die('could not read that link: is it the whole thing, starting with https:// ?');
}

const schema = readJson(join(DATA, 'schema/recipe.schema.json'));
const UNITS = schema.properties.ingredients.items.properties.unit.enum;
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

const id = str(raw?.id);
const title = str(raw?.title);
if (!id || !/^mine-[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) die(`not one of Mum's recipes (id "${raw?.id}")`);
if (!title) die('recipe has no title');
if (!Array.isArray(raw.ingredients) || !raw.ingredients.length) die('recipe has no ingredients');
if (!Array.isArray(raw.steps) || !raw.steps.length) die('recipe has no steps');

const ingredients = raw.ingredients.map((i, k) => {
  let name = str(i?.name);
  if (!name) die(`ingredient ${k + 1} has no name`);
  let qty = typeof i.qty === 'number' && i.qty > 0 ? i.qty : str(i.qty);
  let unit = i.unit;
  if (!UNITS.includes(unit)) {
    // unknown unit: keep her words in the name
    name = [qty, unit, name].filter((x) => x != null && x !== '').join(' ');
    qty = null;
    unit = 'to taste';
  }
  const pantry = i.pantry === true;
  const out = { name, qty: qty ?? null, unit, pantry };
  if (!pantry) out.ebag_query = str(i.ebag_query) || name;
  return out;
});
const steps = raw.steps.map((s, k) => {
  const text = str(s?.text);
  if (!text) die(`step ${k + 1} is empty`);
  return { text };
});
const time = Number.isInteger(raw.time_min) ? Math.min(240, Math.max(5, raw.time_min)) : 30;
const created = typeof raw.created === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.created) ? raw.created : new Date().toISOString().slice(0, 10);

const recipe = {
  id,
  title,
  time_min: time,
  difficulty: 'easy',
  servings: 2,
  tags: time <= 25 ? ['quick'] : [],
  image: { src: 'images/placeholder.svg', credit: null, license: null, source_url: null },
  ingredients,
  steps,
  ebag_list_url: null,
  source: { type: 'mum' },
  status: 'live',
  added_by: 'mum',
  created,
};

const file = join(DATA, 'recipes', `${id}.json`);
if (existsSync(file) && !force) die(`${relative(ROOT, file)} already exists (add --force to replace it)`);
writeFileSync(file, JSON.stringify(recipe, null, 2) + '\n');
console.log(`✓ wrote ${relative(ROOT, file)}: "${title}", ${ingredients.length} ingredients, ${steps.length} steps`);

const run = (script) => execFileSync(process.execPath, [join(ROOT, 'scripts', script)], { stdio: 'inherit' });
try {
  run('validate.mjs');
  run('build-index.mjs');
} catch {
  die(`validation failed: fix ${relative(ROOT, file)} and run node scripts/validate.mjs`);
}

console.log(`
Next steps:
  1. Optional: add a photo (images/${id}.jpg + credit) or put it in a week file.
  2. git add ${relative(ROOT, file)} data/index.json
  3. git commit -m "Mum's recipe: ${title.replace(/"/g, "'")}"
  4. git push
It stays in Mum's "My recipes" on the iPad; the app now shows the repo copy.`);
