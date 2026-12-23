#!/usr/bin/env node
// Merges data/ebag_lists.csv (recipe_id,list_url) into data/recipes/*.json → ebag_list_url.
// Idempotent. Rejects bad URLs / unknown ids. Prints recipes still missing a list.
// Usage: node scripts/merge-ebag-lists.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, readJson, listJson } from './lib.mjs';

const URL_RE = /^https:\/\/(www\.)?ebag\.bg\/lists\/public\/[a-z0-9]+$/;
const csvPath = join(DATA, 'ebag_lists.csv');
const rows = existsSync(csvPath)
  ? readFileSync(csvPath, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  : [];
if (rows[0]?.toLowerCase().startsWith('recipe_id')) rows.shift();

const files = new Map(listJson(join(DATA, 'recipes')).map((f) => [readJson(f).id, f]));
const errors = [];
let changed = 0;

rows.forEach((line, i) => {
  const [id, url] = line.split(',').map((s) => s?.trim());
  const where = `ebag_lists.csv line ${i + 2}`;
  if (!files.has(id)) return errors.push(`${where}: unknown recipe_id "${id}"`);
  if (!URL_RE.test(url || '')) return errors.push(`${where}: list_url "${url}" is not https://ebag.bg/lists/public/<token>`);
  const file = files.get(id);
  const r = readJson(file);
  if (r.ebag_list_url !== url) {
    r.ebag_list_url = url;
    writeFileSync(file, JSON.stringify(r, null, 2) + '\n');
    changed++;
  }
});

if (errors.length) {
  console.error(`✗ ${errors.length} error(s):\n` + errors.map((e) => `  ${e}`).join('\n'));
  process.exit(1);
}
const missing = [...files.keys()].filter((id) => !readJson(files.get(id)).ebag_list_url);
console.log(`✓ merged ${rows.length} row(s), ${changed} recipe(s) updated`);
console.log(missing.length ? `Still missing a list (${missing.length}):\n  ${missing.join('\n  ')}` : 'All recipes have a list.');
