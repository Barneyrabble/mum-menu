#!/usr/bin/env node
// Writes data/index.json: every live recipe's card fields, plus the list of week ids.
// `ing` feeds the offline finder (#/find): one string per non-pantry ingredient,
// "<english name> / <ebag_query>", lower-case. No steps, so the file stays small.
// Usage: node scripts/build-index.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, readJson, listJson, stem } from './lib.mjs';

const ingOf = (r) => [
  ...new Set(
    (r.ingredients || [])
      .filter((i) => !i.pantry)
      .map((i) => [i.name, i.ebag_query].filter(Boolean).join(' / ').toLowerCase().trim())
      .filter(Boolean)
  ),
];

const recipes = listJson(join(DATA, 'recipes'))
  .map(readJson)
  .filter((r) => r.status === 'live')
  .map((r) => ({ id: r.id, title: r.title, image: r.image.src, tags: r.tags, time_min: r.time_min, ing: ingOf(r) }));
const weeks = listJson(join(DATA, 'weeks')).map(stem);

// One recipe per line: small, and diffs stay readable.
const body = `{\n"weeks": ${JSON.stringify(weeks)},\n"recipes": [\n${recipes.map((r) => JSON.stringify(r)).join(',\n')}\n]\n}\n`;
writeFileSync(join(DATA, 'index.json'), body);
console.log(`✓ data/index.json: ${recipes.length} recipes, ${weeks.length} weeks, ${(body.length / 1024).toFixed(1)} KB`);
