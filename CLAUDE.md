# Mum's Menu ("Какво готвим?")

Christmas gift from Ryan to his mum. A Gousto-style weekly menu book that runs as a
home-screen web app on her iPad. It solves two daily frictions:

1. **"What do I cook tonight?"** → a small, curated, seasonal menu (10 weekly picks +
   5–10 "inspiration" picks), big photos, no search box needed.
2. **"What do I buy on eBag?"** → every recipe has one button that opens a public eBag
   shopping list, where "Купи всички" adds every product to her cart.

Inspiration and variety are the third goal: the menu rotates weekly, and a monthly
Claude run writes the next month's menus.

Read `docs/SPEC.md` for the product, `docs/TASKS.md` for the work breakdown,
`docs/RESEARCH.md` for verified facts behind the decisions.

## The user (design for her, not for us)

- Ryan's mum, Sofia, Bulgaria. Cooks for **2 people**. No food restrictions.
- Orders groceries in the **eBag iOS app** on an **Apple iPad Pro** (latest iPadOS). **Cooks with the iPad in the kitchen**, so cook mode matters.
- Not tech-savvy. **If anything feels fiddly, she will stop using it.** Every screen must
  be obvious without explanation. No logins, no settings, no onboarding.
- **All UI text and recipe content in Bulgarian.** Code, comments, docs in English.

## Hard constraints

- **Static site on GitHub Pages.** Vanilla HTML/CSS/JS with ES modules. **No build step,
  no framework, no npm runtime dependencies.** A monthly automated run edits JSON
  files, so the site must work by just changing `data/`.
- Target: iPad Safari as a home-screen web app (iPadOS 26 opens these full-screen by
  default). Also must work on iPadOS 17/18: include `manifest.webmanifest`,
  `apple-touch-icon`, `apple-mobile-web-app-capable` meta. Landscape **and** portrait.
  Touch targets ≥ 44px. Body text ≥ 18px.
- Data lives in `data/` as JSON validated by `data/schema/*.schema.json`.
- Favourites are stored on her iPad (localStorage) in Phase 1. Home-screen web apps
  keep their storage, but it is **isolated from Safari**, so never rely on sharing state
  with Safari. Phase 2 adds a Cloudflare Worker that saves favourites, ratings and her own
  recipes back into the repo (see SPEC §6).

## Never do

- **No eBag scraping, cart automation, or private API use.** No logging into eBag from
  code. The only eBag integration is plain links (public lists and product pages).
  Creating eBag lists is a **human task for Ryan** (TASKS H2).
- **No copying recipe text or photos from other sites.** Adapt proven recipes in your own
  words. Images only with a permissive licence (Unsplash/Pexels or similar), with
  `credit`, `license` and `source_url` filled in. If none fits, use the placeholder.
- **No secrets in the repo.** The Worker's GitHub token lives in Cloudflare secrets only.
- No analytics, trackers, cookies, or third-party scripts. No external fonts. Use the
  system font stack.
- Don't add features outside the current phase in `docs/TASKS.md`. Ryan wants it simple.

## Conventions

- Recipe ids: Latin-transliterated kebab-case of the Bulgarian title, e.g.
  `pileshko-s-limon-i-oriz`. Filename = `data/recipes/<id>.json`.
- Week ids: ISO week, `data/weeks/2027-W01.json`. The app picks the week containing
  today's date, falling back to the latest week ≤ today.
- Quantities are for **2 servings**. Metric units in Bulgarian: `г`, `кг`, `мл`, `л`,
  `ч.л.`, `с.л.`, `бр.`, `скилидка`, `щипка`.
- Ingredients marked `"pantry": true` (salt, pepper, oil, common spices) are shown
  under "Имаш ли у дома?" and are **not** expected in the recipe's eBag list.
- Fields that need a human (eBag list URLs, product URLs) stay `null` until filled.
  The UI must handle `null` gracefully (hide the button, don't show a broken one).

## Definition of done (any task)

1. All JSON in `data/` passes `node scripts/validate.mjs` (writing that script is task A0).
2. The page loads with no console errors and works on a 1024×1366 and a 1366×1024 viewport.
3. Nothing in "Never do" is violated.
4. The acceptance criteria in the task's entry in `docs/TASKS.md` are met. Tick the task there.

## Agents

Subagents are defined in `.claude/agents/`. Workstreams A, B, D and E in Phase 1 can run
in parallel once A0 (schema validator) is done. See the dependency graph in `docs/TASKS.md`.
