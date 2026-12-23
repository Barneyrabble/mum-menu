# Task board

Tick `[x]` when the acceptance criteria are met. **H** = human task (Ryan). Agents must not
attempt H tasks; they only prepare inputs for them.

## Dependency graph

```
A0 schema+validator ──┬─► A1 UI shell ──► A2 recipe sheet ──► A3 cook mode ──┐
                      ├─► B1 recipe content (20) ──► B2 week file ───────────┤
                      ├─► D1 images ─────────────────────────────────────────┤
                      └─► E1 PWA/deploy files ───────────────────────────────┤
H2 eBag lists (needs B1) ──► C1 merge list URLs ─────────────────────────────┤
                                                              F1 QA ◄────────┘
H1 iPad checks (anytime, ASAP)        H3 GitHub repo + Pages (before E2)
```
Parallel after A0: **A1, B1, D1, E1**.

---

## Phase 1: Christmas MVP (target: 24 Dec night)

### Human
- [ ] **H1. Answer/test on her iPad:** iPadOS version · does she order in the eBag app or
  Safari · does she cook with the iPad in the kitchen · does an `https://ebag.bg/lists/public/...`
  link open the app · does "Купи всички" let you untick items · can Ryan's account make a
  list public. Record answers at the bottom of this file.
- [ ] **H2. Create eBag lists** for each Phase-1 recipe from `docs/ebag-list-checklist.md`
  (generated in B1). Make each public, paste the URL into `data/ebag_lists.csv`
  (`recipe_id,list_url`). ~3–5 min per recipe.
- [ ] **H3. Create GitHub repo, enable Pages** (Settings → Pages → deploy from `main`, root).
- [ ] **H4. Install on her iPad** (Safari → Share → Add to Home Screen → "Какво готвим?" →
  Dock). Test one full flow: pick → buy on eBag → cook mode.
- [ ] **H5. Optional:** photograph ~5 of her favourite cookbook recipes for B1 to modernise.

### A: App (agent: `ui-builder`)
- [ ] **A0. Schema validator.** `scripts/validate.mjs` (Node ≥ 20, no deps: hand-rolled
  checks against `data/schema/*.json` are fine) validates every recipe/week file, checks
  week ids reference existing recipes, and fails loudly. `scripts/build-index.mjs` writes
  `data/index.json`. **AC:** both run clean on the example; a broken file produces a clear error.
- [ ] **A1. Home screen.** `index.html`, `app.js`, `styles.css`. Loads the current week + index,
  renders the two sections and filter chips per SPEC §3.1. Hearts in localStorage. Warm,
  food-forward look: cream background, one accent colour, generous whitespace, rounded
  photos. Not a Gousto clone (no red/purple Gousto palette, no logo-like elements).
  **AC:** 3-col landscape / 2-col portrait at iPad sizes; filters work; hearts persist on reload;
  a missing image shows the placeholder; zero console errors.
- [ ] **A2. Recipe sheet** per SPEC §3.2. eBag button hidden when `ebag_list_url` is null; links
  open outside the web app. **AC:** opens/closes smoothly (button + swipe down), deep-linkable
  via `#/r/<id>` so the back gesture works.
- [ ] **A3. Cook mode** per SPEC §3.3 with Wake Lock attempt. **AC:** usable with wet fingers:
  huge targets, swipe works, can exit at any step.

### B: Content (agent: `recipe-curator`)
- [ ] **B1. 20 recipes** in Bulgarian, for 2 servings, winter-seasonal (Dec–Jan). Mix: ~8 quick
  (≤25 min), ~5 high-protein, ~4 high-fibre (tags may overlap), ~6 "inspiration" (other
  cuisines: Korean, Mexican, Thai, Middle Eastern...). Include H5 recipes if provided
  (`source.type: "mum"`). Adapt well-known dishes in your own words; no copied text.
  Also generate `docs/ebag-list-checklist.md`: per recipe, the eBag products to add (generic
  name + amount, e.g. "Пилешко филе ~400 г"), pantry items excluded.
  **AC:** all pass validation; times realistic; every step actionable; no ingredient missing
  from the list that a step uses.
- [ ] **B2. Week file** `data/weeks/2026-W52.json` (starts 2026-12-21) and `2027-W01.json`
  (starts 2026-12-28): 10 weekly + 5–10 inspiration from B1, no overlap within a week.

### C: eBag merge (agent: `ui-builder` or main)
- [ ] **C1.** Script `scripts/merge-ebag-lists.mjs` reads `data/ebag_lists.csv` and writes
  `ebag_list_url` into the recipes; validates the URL pattern
  `^https://(www\.)?ebag\.bg/lists/public/[a-z0-9]+$`. **AC:** idempotent; reports recipes
  still missing a list.

### D: Images (agent: `image-sourcer`)
- [ ] **D1.** For each B1 recipe find a permissively licensed photo (Unsplash/Pexels) that
  honestly matches the dish. Download it to `images/<id>.jpg`, ≤ 1600px wide, ≤ 300 KB. Fill in
  `image.credit/license/source_url`. Also create `images/placeholder.svg` (neutral plate
  illustration). **AC:** no unlicensed images; every recipe has an image or the placeholder.

### E: Install/deploy (agent: `ui-builder`)
- [ ] **E1.** `manifest.webmanifest` (name "Какво готвим?", `display: standalone`, theme
  colour), icons 180/192/512 + `apple-touch-icon`, meta tags for older iPadOS, a minimal
  service worker caching the app shell and the current week (network-first for `data/`).
  **AC:** looks like an app when added to the home screen; works offline for the current week.
- [ ] **E2.** README with the 4-step "install on iPad" instructions (Bulgarian + English).

### F: QA (agent: `qa-ipad`)
- [ ] **F1.** Run through every screen at 1024×1366 and 1366×1024 in a headless browser
  (Playwright via `npx`, dev-only). Check: no console errors, no truncated titles, tap targets ≥ 44px,
  null eBag URLs handled, offline reload works. Write `docs/qa-report.md`. **AC:** report
  lists zero blockers.

---

## Phase 2: January

- [ ] **G1. Cloudflare Worker** (`worker/`): `POST /favourite`, `/rating`, `/recipe`, shared-secret
  header, commits via the GitHub contents API using a repo-scoped fine-grained token
  (Cloudflare secret). Rate-limit per IP. **H:** Ryan creates the token + deploys with `wrangler`.
- [ ] **G2. App sync**: favourites/ratings POST to the Worker; merge with repo state; one-time
  `?key=` setup link.
- [ ] **G3. "+ Моя рецепта"** form per SPEC §3.5 with client-side photo resize.
- [ ] **G4. "Snap what you cooked"**: after cook mode, optional photo replaces the stock image.
- [ ] **G5. Monthly skill**: finish `.claude/skills/monthly-menu/SKILL.md`, dry-run it once
  locally, then Ryan sets up a monthly scheduled task that opens a PR.
- [ ] **G6. List health check**: in the monthly run, give Ryan a checklist to confirm each
  live recipe's eBag list still works (products get delisted). Human checks, no scraping.

---

## H1 answers (fill in)
- iPadOS version: latest (iPadOS 26), assumed by Ryan 2026-12-23
- eBag app or Safari on iPad: **eBag app**
- Cooks with iPad in kitchen: **yes**, so cook mode (A3) stays in Phase 1 and is a priority
- ebag.bg link opens app?: untested. Because she uses the app, A2 must also show a fallback: under the eBag button, a small "Отвори в приложението" link using `ebagbg:///lists/public/<token>` (unverified scheme, test in H4)
- "Купи всички" can untick?:
- Lists can be made public?:
