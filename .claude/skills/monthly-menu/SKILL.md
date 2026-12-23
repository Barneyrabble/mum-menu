---
name: monthly-menu
description: Generates next month's weekly menus and new recipes for the "Какво готвим?" app, tidies mum's draft recipes, and opens a PR with a checklist of eBag lists for Ryan to create. Use when asked to run the monthly menu, or by the monthly scheduled task.
---

# Monthly menu run (DRAFT, finish in TASKS G5)

Context: read CLAUDE.md and docs/SPEC.md §5, §7, §8 in this repo first.

## Inputs
- `data/weeks/*.json`: the last 8 weeks (avoid repeats).
- `data/recipes/*.json`: the existing library.
- `data/user/favourites.json`, `data/user/ratings.json` (may be missing in Phase 1).
- Recipes with `status: "draft"` (mum's own).
- Today's date → the next 4 ISO weeks that don't have a file yet.

## Steps
1. **Tidy drafts.** For each `added_by: "mum"` draft: structure the ingredients/steps, fix
   quantities to 2 servings, add tags, set `pantry`, keep her wording and title where
   possible, set `status: "live"`. Never delete her text; if unsure, leave it as draft and
   note it in the PR.
2. **Plan 4 weeks.** Each week: 10 weekly + 5–10 inspiration.
   - ≥ 60% of weekly recipes use produce in season (SPEC §8) for that month.
   - Balance per week: ≥ 4 `бързо`, ≥ 3 `протеин`, ≥ 2 `фибри`, ≥ 2 `вегетарианско`.
   - Reuse liked/favourited recipes (≤ 3 per week); never reuse 👎 recipes; no other repeats
     within 6 weeks.
   - Aim for ~8–12 new recipes per month in total, "neighbours" of favourites (same cuisine
     or main ingredient, different dish) plus some genuinely new directions.
3. **Write recipes** following `.claude/agents/recipe-curator.md` rules. Delegate images
   to the `image-sourcer` agent.
4. **Validate**: `node scripts/validate.mjs && node scripts/build-index.mjs`.
5. **Checklist for Ryan**: regenerate `docs/ebag-list-checklist.md` (new recipes needing lists) and
   append a "Check these lists still work" section with every live list used in the next 4 weeks.
6. **Open a PR** titled `Menu: <month> <year>`. The body has the 4 weeks as a table (title, tags),
   new recipes, drafts tidied, and the eBag checklist. Do not merge.

## Never
Scrape eBag, log into eBag, copy recipe text or photos, or touch files outside `data/`,
`images/` and `docs/ebag-list-checklist.md`.
