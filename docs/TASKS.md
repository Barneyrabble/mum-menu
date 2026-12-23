# Tasks: Phase 1 (ship by 24 Dec night)

Agents: `builder` · `curator` · `photos` · `qa`. **H** = Ryan only; agents prepare inputs, never do H.

```
A0 ──┬─► A1 home+box ─► A2 recipe sheet ─► A3 order ─► A4 cook ─► A5 install/offline ─┐
     ├─► B1 recipes (20) ─► B2 weeks ─────────────────────────────────────────────────┼─► Q1 QA ─► FIX ─► Q2 re-QA
     └─► (B1 ≥ 6 done) ─► P1 photos ──────────────────────────────────────────────────┘
H2 eBag lists (after B1) ─► C1 merge                                   H4 install on iPad
```

## A: App (`builder`)
- [x] **A0 Foundation.** `scripts/validate.mjs` (schemas + week→recipe refs + `бързо`↔time rule +
  step `uses` in range), `scripts/build-index.mjs`, `scripts/merge-ebag-lists.mjs` (idempotent,
  validates URL pattern, prints recipes still missing a list). Seed `data/recipes/` with the
  example + `images/placeholder.svg` (plate line illustration in `--line`/`--ink-2`) + a temporary
  `data/weeks/2026-W52.json` so A1 can start before B1.
  **AC:** all three scripts run clean; a corrupted file fails with file + field + reason.
- [x] **A1 Home + box bar.** Per DESIGN Home/Box bar. `index.html`, `styles.css` (tokens as CSS
  vars), `app.js`, `strings.js` (all UI copy), `store.js` (localStorage), `router.js`.
  **AC:** ＋/− toggles with selected state; box bar appears/updates/persists on reload; filters work
  and hide empty sections; 3/2 columns; titles never truncated mid-word.
- [x] **A2 Recipe sheet.** Per DESIGN. Add/remove from box, ♥, Готвя!, ingredient product links when present.
  **AC:** opens via card and via URL; ✕, swipe-down and back-swipe all close it.
- [ ] **A3 Order screen.** Per DESIGN. **AC:** tap → eBag opens in new tab and the row can be ticked ✓;
  null list → "Списъкът идва скоро"; done state; "изчисти" empties the box; demo recipe's real list opens.
- [ ] **A4 Cook mode.** Per DESIGN. **AC:** ‹ › and swipe; ingredient chips from `uses`; Wake Lock
  requested (silent fail); exit from any step; last-step screen.
- [ ] **A5 Install + offline.** `manifest.webmanifest` (name/short_name "Какво готвим?", standalone,
  `--bg` colours), icons 180/192/512 (cream bg, paprika pot or fork motif, no Gousto resemblance),
  `apple-touch-icon`, legacy apple meta tags, `sw.js` (cache shell; network-first for `data/`, then cache).
  `README.md`: 4-step iPad install in Bulgarian + English.
  **AC:** offline reload shows the current week with images.

## B: Content (`curator`)
- [x] **B1 20 demo recipes**, winter-seasonal, 2 servings, Bulgarian, own wording:
  - 1× `demo-studena-supa-ot-tsveklo` (cold beetroot soup) with eBag's real list (SPEC § Demo data)
  - 7× quick weeknight (≤ 25 мин), at least 3 of them `протеин`
  - 4× high-fibre (lentils, beans, chickpeas, whole grains)
  - 3× Bulgarian classics made lighter/faster (e.g. sauerkraut with pork, leek & rice, bob chorba shortcut)
  - 5× `вдъхновение`: Gousto-style global dishes (Korean, Thai, Mexican, Middle Eastern, Indian),
    max 1 specialty ingredient each
  - ≥ 4 vegetarian overall
  Then generate `docs/ebag-list-checklist.md` (per recipe: checkbox list of non-pantry products with pack size).
  **AC:** validates; honest times; every step's ingredients are listed; Gousto-style titles: dish name
  plus one hook ("Пилешко с лимон и чесън, ориз с магданоз"), ≤ 60 chars.
- [x] **B2 Weeks.** `2026-W52` (starts 2026-12-21) and `2027-W01` (starts 2026-12-28): 10 weekly +
  5 inspiration each, demo soup in both, balanced per week (≥ 4 бързо, ≥ 3 протеин, ≥ 2 фибри, ≥ 2 вег).
  Replace A0's temporary week. **AC:** validates; no duplicates within a week.

## P: Photos (`photos`)
- [ ] **P1** One honest, permissively licensed photo per recipe → `images/<id>.jpg` (4:3, ≤ 1600px,
  ≤ 300 KB), credit/licence/source filled. No match → placeholder. **AC:** zero unlicensed images.

## Q: QA (`qa`)
- [ ] **Q1** Full walkthrough per `.claude/agents/qa.md` → `docs/qa-report.md` + screenshots.
- [ ] **Q2** Re-run after fixes. **AC:** zero blockers, zero should-fix on the core loop.

## H: Ryan
- [ ] **H2** Make a public eBag list per recipe from `docs/ebag-list-checklist.md` → paste into
  `data/ebag_lists.csv` → tell Claude Code "run C1".
- [ ] **C1** (`builder`) run merge, validate, rebuild index, commit, push.
- [ ] **H3** Repo Settings → Pages → Deploy from branch `main` / root.
- [ ] **H4** On her iPad: Safari → URL → Share → Add to Home Screen → Dock. Test: pick 3 → order →
  "Купи всички" adds to her eBag app cart? Fallback link works? Cook mode stays awake? Note results here.

## H4 results
- https link opens eBag app:
- `ebagbg://` fallback works:
- Купи всички can untick:
- Screen stays awake in cook mode:
