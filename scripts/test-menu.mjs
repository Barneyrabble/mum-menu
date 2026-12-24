#!/usr/bin/env node
// Tests for menu.js (the "Show me different dishes" picker). Zero deps.
// Usage: node scripts/test-menu.mjs   (exit 1 on any failure)
import { join } from 'node:path';
import { DATA, readJson, listJson } from './lib.mjs';
import { pickMenu, seeded, mainProtein, hasPhoto } from '../menu.js';

let failed = 0;
const check = (ok, msg) => {
  if (!ok) {
    failed++;
    if (failed <= 20) console.error(`✗ ${msg}`);
  }
};

const index = readJson(join(DATA, 'index.json')).recipes;
const byId = new Map(index.map((r) => [r.id, r]));
const week = readJson(listJson(join(DATA, 'weeks')).at(-1));
const current = [...week.weekly, ...week.inspiration];
const W = week.weekly.length;
const I = week.inspiration.length;

// 1. Real data, 200 seeded runs: counts, no repeats, excludes current, balance, photos, no protein twice in a row.
const pool = index.filter((r) => !current.includes(r.id));
const photoPool = pool.filter(hasPhoto);
const fishAvailable = photoPool.some((r) => mainProtein(r) === 'fish');
for (let seed = 1; seed <= 200; seed++) {
  const m = pickMenu(index, { weeklyCount: W, inspirationCount: I, exclude: current, rng: seeded(seed) });
  const all = [...m.weekly, ...m.inspiration];
  const wk = m.weekly.map((id) => byId.get(id));
  const n = (f) => wk.filter(f).length;
  check(m.weekly.length === W && m.inspiration.length === I, `seed ${seed}: counts ${m.weekly.length}+${m.inspiration.length}`);
  check(new Set(all).size === all.length, `seed ${seed}: a recipe repeats`);
  check(all.every((id) => byId.has(id)), `seed ${seed}: unknown id`);
  check(!all.some((id) => current.includes(id)), `seed ${seed}: shows a dish from the current menu`);
  check(n((r) => r.time_min <= 25) >= 4, `seed ${seed}: fewer than 4 quick`);
  check(n((r) => r.tags.includes('vegetarian')) >= 2, `seed ${seed}: fewer than 2 vegetarian`);
  check(n((r) => r.tags.includes('protein')) >= 3, `seed ${seed}: fewer than 3 protein`);
  if (fishAvailable) check(n((r) => mainProtein(r) === 'fish') >= 1, `seed ${seed}: no fish`);
  if (photoPool.length >= W + I) check(all.every((id) => hasPhoto(byId.get(id))), `seed ${seed}: placeholder used although photos were enough`);
  wk.forEach((r, i) => {
    const p = mainProtein(r);
    if (i && p) check(p !== mainProtein(wk[i - 1]), `seed ${seed}: two ${p} dishes in a row`);
  });
}
// different seeds give different menus
const a = pickMenu(index, { exclude: current, rng: seeded(1) }).weekly.join();
const b = pickMenu(index, { exclude: current, rng: seeded(2) }).weekly.join();
check(a !== b, 'seeds 1 and 2 gave the same menu');
// same seed, same menu
check(a === pickMenu(index, { exclude: current, rng: seeded(1) }).weekly.join(), 'seed 1 is not repeatable');

// 2. Placeholder fallback: only 8 photos for 15 slots → all 8 photos used, then placeholders.
const fake = Array.from({ length: 30 }, (_, i) => ({
  id: `r${i}`,
  title: `R${i}`,
  image: i < 8 ? `images/r${i}.jpg` : 'images/placeholder.svg',
  tags: i % 3 === 0 ? ['vegetarian'] : ['protein'],
  time_min: i % 2 ? 20 : 40,
  ing: [i % 3 === 0 ? 'lentils / леща' : i % 3 === 1 ? 'chicken / пиле' : 'salmon / сьомга'],
}));
for (let seed = 1; seed <= 50; seed++) {
  const m = pickMenu(fake, { weeklyCount: 10, inspirationCount: 5, rng: seeded(seed) });
  const all = [...m.weekly, ...m.inspiration];
  check(all.length === 15 && new Set(all).size === 15, `fallback seed ${seed}: wrong count`);
  const photos = all.filter((id) => Number(id.slice(1)) < 8);
  check(photos.length === 8, `fallback seed ${seed}: used ${photos.length} of 8 photos`);
}
// 3. Tiny pool: never crashes, returns what exists.
const tiny = pickMenu(fake.slice(0, 3), { rng: seeded(7) });
check(tiny.weekly.length === 3 && tiny.inspiration.length === 0, 'tiny pool: should return the 3 that exist');

if (failed) {
  console.error(`✗ ${failed} check(s) failed`);
  process.exit(1);
}
console.log(`✓ menu picker: 200 seeded runs on ${index.length} recipes + fallback cases pass`);
