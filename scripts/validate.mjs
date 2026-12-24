#!/usr/bin/env node
// Validates data/: recipe + week schemas, id = filename, week → recipe refs,
// 'quick' ⇔ time_min ≤ 25, step `uses` in range, non-pantry ingredients have ebag_query, image file exists.
// Usage: node scripts/validate.mjs   (exit 1 on any error)
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT, DATA, readJson, listJson, stem, validateSchema } from './lib.mjs';

const recipeSchema = readJson(join(DATA, 'schema/recipe.schema.json'));
const weekSchema = readJson(join(DATA, 'schema/week.schema.json'));
// Mum's own recipes (added_by "mum", via scripts/add-mum-recipe.mjs) keep her words:
// short titles/steps, one ingredient or step, and short eBag queries are fine.
const mumSchema = structuredClone(recipeSchema);
{
  const p = mumSchema.properties;
  delete p.title.minLength;
  delete p.title.maxLength;
  delete p.ingredients.minItems;
  delete p.steps.minItems;
  delete p.steps.items.properties.text.minLength;
  delete p.ingredients.items.properties.ebag_query.minLength;
}
const errors = [];
const fail = (file, field, reason) => errors.push(`${relative(ROOT, file)}: ${field}: ${reason}`);

function load(file) {
  try {
    return readJson(file);
  } catch (e) {
    fail(file, '(file)', `invalid JSON: ${e.message}`);
    return null;
  }
}

// Recipes
const recipes = new Map();
for (const file of listJson(join(DATA, 'recipes'))) {
  const r = load(file);
  if (!r) continue;
  for (const e of validateSchema(r.added_by === 'mum' ? mumSchema : recipeSchema, r)) fail(file, e.path, e.reason);
  if (r.id !== stem(file)) fail(file, 'id', `"${r.id}" must equal filename "${stem(file)}"`);
  if (Array.isArray(r.tags) && typeof r.time_min === 'number') {
    const quick = r.time_min <= 25;
    if (quick && !r.tags.includes('quick')) fail(file, 'tags', `time_min ${r.time_min} ≤ 25 so "quick" is required`);
    if (!quick && r.tags.includes('quick')) fail(file, 'tags', `"quick" requires time_min ≤ 25 (is ${r.time_min})`);
  }
  if (Array.isArray(r.ingredients)) {
    r.ingredients.forEach((ing, i) => {
      if (ing && ing.pantry === false && !(typeof ing.ebag_query === 'string' && ing.ebag_query.trim()))
        fail(file, `ingredients[${i}].ebag_query`, `required for non-pantry ingredient "${ing.name}"`);
    });
  }
  if (Array.isArray(r.steps) && Array.isArray(r.ingredients)) {
    r.steps.forEach((s, i) =>
      (s.uses || []).forEach((u, j) => {
        if (u >= r.ingredients.length)
          fail(file, `steps[${i}].uses[${j}]`, `index ${u} out of range (${r.ingredients.length} ingredients)`);
      })
    );
  }
  if (r.image?.src && !existsSync(join(ROOT, r.image.src))) fail(file, 'image.src', `file ${r.image.src} not found`);
  if (r.image?.src && !r.image.src.endsWith('placeholder.svg') && !(r.image.credit && r.image.license && r.image.source_url))
    fail(file, 'image', 'photo needs credit, license and source_url');
  if (r.id) recipes.set(r.id, r);
}

// Weeks
const weeks = listJson(join(DATA, 'weeks'));
for (const file of weeks) {
  const w = load(file);
  if (!w) continue;
  for (const e of validateSchema(weekSchema, w)) fail(file, e.path, e.reason);
  if (w.id !== stem(file)) fail(file, 'id', `"${w.id}" must equal filename "${stem(file)}"`);
  if (w.starts && new Date(`${w.starts}T00:00:00Z`).getUTCDay() !== 1) fail(file, 'starts', `${w.starts} is not a Monday`);
  const seen = new Set();
  for (const key of ['weekly', 'inspiration']) {
    (w[key] || []).forEach((id, i) => {
      if (!recipes.has(id)) fail(file, `${key}[${i}]`, `unknown recipe "${id}"`);
      if (seen.has(id)) fail(file, `${key}[${i}]`, `"${id}" appears twice in this week`);
      seen.add(id);
    });
  }
}

if (errors.length) {
  console.error(`✗ ${errors.length} error(s):\n` + errors.map((e) => `  ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ ${recipes.size} recipes, ${weeks.length} weeks valid`);
