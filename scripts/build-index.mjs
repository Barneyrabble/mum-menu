#!/usr/bin/env node
// Writes data/index.json: every live recipe's card fields, plus the list of week ids.
// Usage: node scripts/build-index.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, readJson, listJson, stem } from './lib.mjs';

const recipes = listJson(join(DATA, 'recipes'))
  .map(readJson)
  .filter((r) => r.status === 'live')
  .map(({ id, title, image, tags, time_min }) => ({ id, title, image: image.src, tags, time_min }));
const weeks = listJson(join(DATA, 'weeks')).map(stem);

writeFileSync(join(DATA, 'index.json'), JSON.stringify({ weeks, recipes }, null, 2) + '\n');
console.log(`✓ data/index.json: ${recipes.length} recipes, ${weeks.length} weeks`);
