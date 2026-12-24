#!/usr/bin/env node
// Dev-only Pixabay photo helper. Zero deps, Node >= 20, macOS (uses sips).
// Key: PIXABAY_API_KEY or ~/.config/mum-menu/pixabay.env. Never printed (it travels in the query string,
// so URLs are never logged). Pixabay asks that images be downloaded and self-hosted, not hotlinked.
//
//   node scripts/pixabay.mjs search <recipe-id> "<query>" [count]
//       → <out>/<recipe-id>/candidates.json + c<n>.jpg previews (out = PHOTO_WORK or ./.photo-work)
//   node scripts/pixabay.mjs apply <recipe-id> <pixabay-id>
//       → downloads the large image, crops 4:3 (≤ 1200x900), writes images/<id>.jpg and the recipe's image field
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './lib.mjs';

const API = 'https://pixabay.com/api/';
const KEY_FILE = path.join(os.homedir(), '.config/mum-menu/pixabay.env');
const OUT = process.env.PHOTO_WORK || path.join(ROOT, '.photo-work');
const MAX_W = 1200;
const MIN_SOURCE_W = 1200;
const MAX_BYTES = 300 * 1024;
const ID_RE = /^[a-z0-9-]+$/;
const QUALITIES = [80, 72, 64, 56];

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

function apiKey() {
  if (process.env.PIXABAY_API_KEY) return process.env.PIXABAY_API_KEY.trim();
  if (!fs.existsSync(KEY_FILE)) fail(`No key: put PIXABAY_API_KEY=... in ${KEY_FILE}`);
  const line = fs.readFileSync(KEY_FILE, 'utf8').split('\n').find((l) => l.startsWith('PIXABAY_API_KEY='));
  const key = line ? line.slice('PIXABAY_API_KEY='.length).trim() : '';
  if (!key) fail(`PIXABAY_API_KEY is empty in ${KEY_FILE}`);
  return key;
}

async function api(params) {
  const q = new URLSearchParams({ key: apiKey(), image_type: 'photo', safesearch: 'true', ...params });
  const res = await fetch(`${API}?${q}`);
  const left = res.headers.get('x-ratelimit-remaining');
  if (left !== null && Number(left) < 5) console.error(`! Pixabay rate limit low: ${left} left`);
  if (res.status === 429) fail('Pixabay rate limit hit: wait a minute and retry');
  if (!res.ok) fail(`Pixabay API ${res.status}`);
  return res.json();
}

async function download(url, file) {
  const res = await fetch(url);
  if (!res.ok) fail(`Download ${res.status}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

function recipePath(id) {
  if (!ID_RE.test(id)) fail(`Bad recipe id: ${id}`);
  const p = path.join(ROOT, 'data/recipes', `${id}.json`);
  if (!fs.existsSync(p)) fail(`No recipe ${id}`);
  return p;
}

async function search(id, query, count = 12) {
  recipePath(id);
  const data = await api({ q: query, orientation: 'horizontal', per_page: String(Math.max(3, count)), min_width: String(MIN_SOURCE_W) });
  const dir = path.join(OUT, id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const candidates = data.hits.map((h, i) => ({
    n: i + 1,
    pixabay_id: h.id,
    tags: h.tags,
    user: h.user,
    page: h.pageURL,
    width: h.imageWidth,
    height: h.imageHeight,
  }));
  for (const [i, h] of data.hits.entries()) await download(h.webformatURL, path.join(dir, `c${i + 1}.jpg`));
  fs.writeFileSync(path.join(dir, 'candidates.json'), JSON.stringify({ id, query, candidates }, null, 2));
  console.log(`✓ ${id}: ${candidates.length} candidates for "${query}" → ${dir}`);
  for (const c of candidates) console.log(`  c${c.n} ${c.pixabay_id} ${c.width}x${c.height} ${c.tags}`);
}

function dimension(file, key) {
  return Number(execFileSync('sips', ['-g', key, file]).toString().match(/\d+\s*$/)[0]);
}

function cropTo43(src, dest) {
  const w = dimension(src, 'pixelWidth');
  const h = dimension(src, 'pixelHeight');
  const cropH = Math.min(h, Math.round((w * 3) / 4));
  const cropW = Math.min(w, Math.round((cropH * 4) / 3));
  execFileSync('sips', ['-c', String(cropH), String(cropW), src, '--out', dest], { stdio: 'ignore' });
  if (cropW > MAX_W) execFileSync('sips', ['-Z', String(MAX_W), dest], { stdio: 'ignore' });
  for (const quality of QUALITIES) {
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), dest, '--out', dest], { stdio: 'ignore' });
    if (fs.statSync(dest).size <= MAX_BYTES) return;
  }
  fail(`${dest} still over ${MAX_BYTES} bytes`);
}

async function apply(id, pixabayId) {
  const rp = recipePath(id);
  if (!/^\d+$/.test(pixabayId)) fail(`Bad Pixabay id: ${pixabayId}`);
  const data = await api({ id: pixabayId });
  const h = data.hits[0];
  if (!h) fail(`Pixabay photo ${pixabayId} not found`);
  const dir = path.join(OUT, id);
  fs.mkdirSync(dir, { recursive: true });
  const raw = path.join(dir, `full-${pixabayId}.jpg`);
  await download(h.largeImageURL, raw);
  if (dimension(raw, 'pixelWidth') < MIN_SOURCE_W) fail(`Photo only ${dimension(raw, 'pixelWidth')}px wide`);
  const dest = path.join(ROOT, 'images', `${id}.jpg`);
  cropTo43(raw, dest);
  const recipe = JSON.parse(fs.readFileSync(rp, 'utf8'));
  const image = { src: `images/${id}.jpg`, credit: `${h.user} / Pixabay`, license: 'Pixabay Content License', source_url: h.pageURL };
  fs.writeFileSync(rp, JSON.stringify({ ...recipe, image }, null, 2) + '\n');
  console.log(`✓ ${id} ← Pixabay ${pixabayId} by ${h.user} (${dimension(dest, 'pixelWidth')}px, ${fs.statSync(dest).size} bytes)`);
}

const [cmd, id, arg, count] = process.argv.slice(2);
if (cmd === 'search' && id && arg) await search(id, arg, Number(count) || 12);
else if (cmd === 'apply' && id && arg) await apply(id, arg);
else fail('Usage: pixabay.mjs search <id> "<query>" [count] | apply <id> <pixabay-id>');
