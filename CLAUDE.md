# Какво готвим? Gousto-style menu → eBag basket, for Mum's iPad

**Mission:** Mum picks dinners for the week in under a minute, and her eBag basket fills in a
few taps. Gousto's browse-and-pick feel, with eBag as the shop.

**Core loop. Everything serves this, nothing else ships in Phase 1:**
1. Open app → this week's menu (10 + 5–10 inspiration), big photo cards.
2. Tap **＋** on 3–5 recipes → they drop into the box bar ("3 рецепти · Поръчай →").
3. Order screen → one **"Купи всички в eBag"** button per recipe → eBag public list →
   "Купи всички" → back → ✓ → next. Basket done.
4. That evening: open recipe → **Готвя!** → cook mode, one step per screen.

## User
Ryan's mum. Sofia. Cooks for 2, no restrictions. Orders in the **eBag iOS app** on an
**iPad Pro (latest iPadOS)**. **Cooks with the iPad on the counter.** Not tech-savvy: if a
screen needs explaining, it's wrong. **English UI and content** (Ryan's decision, 2026-12-23,
supersedes the Bulgarian copy in DESIGN.md: translate it). Each non-pantry ingredient keeps a
Bulgarian `ebag_query` because eBag's catalogue is Bulgarian.

## Read before working
- `docs/DESIGN.md`: visual + interaction spec. **The UI must match it.**
- `docs/SPEC.md`: screens, data, eBag mechanics.
- `docs/TASKS.md`: your task, its acceptance criteria (AC), dependencies.
- `docs/RESEARCH.md`: only if you need the reasoning or sources.

## Hard constraints
- Static site on GitHub Pages. Vanilla HTML/CSS/JS, ES modules. **No build step, no
  framework, no runtime deps.** `scripts/*.mjs` are dev-only, Node ≥ 20, zero deps.
- Served at `https://barneyrabble.github.io/mum-menu/` (a sub-path). **All URLs relative**
  (`data/...`, `./sw.js`); manifest `start_url` and `scope` = `"./"`. Never a leading `/`.
- Content = JSON in `data/`, validated by `data/schema/`. Changing the menu = editing JSON only.
- Picks, ticks, favourites → `localStorage` (home-screen web apps keep it; it's isolated from Safari).
- eBag integration = **plain links only** (public lists `https://ebag.bg/lists/public/<token>`,
  products `https://ebag.bg/<slug>/<id>`, search `https://ebag.bg/search/?products%5Bquery%5D=<urlencoded ebag_query>`
  as the fallback for recipes without a list).

## Never
- Scrape eBag, automate its cart, call its private endpoints, or log into it.
- Copy recipe text or photos from anywhere. Adapt dishes in your own words; images must be
  permissively licensed with credit recorded, or use the placeholder.
- Copy Gousto's branding (name, logo, red, illustrations, copy). Borrow **patterns**, not assets.
- Add trackers, analytics, external fonts/CDNs, or secrets.
- Build anything outside your assigned task. No extra settings, toggles, onboarding, or "nice to haves".
- Pad output. Reports back to the orchestrator: ≤ 8 lines, what changed + what's blocked.

## Definition of done
`node scripts/validate.mjs` passes · zero console errors · correct at 1024×1366 and 1366×1024 ·
task AC met · task ticked in `docs/TASKS.md` · one focused commit (`A1: home grid + box bar`).
