# QA report: Q1 (2026-12-23)

Playwright WebKit 1.66.1, touch contexts at 1024×1366 and 1366×1024, served locally, SW active.
Walk: home → filters → ＋ ×3 → box bar → sheet (card, back-swipe, ✕) → order → demo eBag tap →
✓/untick → done → cook mode, every step (‹ › and swipe) → reload → offline reload. Week rollover also
checked with a fixed clock (27 Dec → W52, 28 Dec → W53 with the box reset, 5 Jan → falls back to W53).

**Passed:** zero console errors in both orientations · no external requests (no fonts/CDNs/analytics;
the only off-origin request is the user-tapped eBag tab) · demo button is a plain
`<a href="https://ebag.bg/lists/public/p7grkz2wf78hxku59j5huhned9tsvtfm" target="_blank" rel="noopener">`,
and tapping it auto-ticks the row (✓ unticks it) · null-list rows show "Списъкът идва скоро" with
no eBag/app links · the sheet has no list buttons (0 eBag links on null-list recipes) · photo credit
shown at the bottom of every photographed sheet (14px, links to Pexels), none on placeholders ·
no Latin text in UI or aria-labels apart from "eBag" · font sizes are 14/16/18/20/28/30/36 only; radii are
20/16/999/50% plus 12–14 on thumbs and 28 on the sheet top · colours all tokens (+ `--accent-text`) · no
horizontal overflow · no truncated or orphaned card titles · every tap target ≥ 44px apart from the
credit link · box persists on reload · offline reload shows the week with all 13 photos
(lazy ones load on scroll) and the order screen works.

## Blockers
None.

## Should-fix
1. **Photos never refresh once cached.** Repro: open the app with the SW active, then reload 3×. The server
   log shows **0** image GETs (data/ is refetched every time). `sw.js` `cacheFirst` never revalidates, and
   `activate` only deletes `kg-shell-*`, so bumping `VERSION` won't clear `kg-img` either. A photo replaced
   under the same filename stays old on her iPad forever. Fix: stale-while-revalidate for images, or
   version-bust the filename/query from the JSON. Shot: `qa-shots/11-offline-1366x1024.jpg`. Owner: **builder**.
2. **"Готово! Приятно готвене" shows when only 1 of 3 recipes is bought.** Repro: pick demo + 2 null-list
   recipes → order → tap demo eBag. The done state appears even though two rows still say "Списъкът идва
   скоро" (`allDone` ignores rows with no list). Mum would think the whole week is ordered. Show the done
   state only when every row is ticked, or change the copy while some lists are missing. Shot:
   `qa-shots/07-order-done-1024x1366.jpg`. Owner: **builder**.
3. **Sheet hero crops the photo to a blurry strip in landscape.** Repro: open the demo soup at 1366×1024. The
   hero is 1366×410 (≈3.3:1) from a 4:3 photo, so the centre crop is mostly out-of-focus bokeh. It's the
   first big photo she sees. Cap the hero aspect ratio (e.g. ≤ 2:1 with a max-width) and/or allow a
   per-recipe `object-position`. Shot: `qa-shots/04-sheet-demo-1366x1024.jpg`. Owner: **builder**.

## Nits
4. **Two placeholder plates on this week's grid** (Кюфтенца, Праз с ориз). They're tidy, but they break the
   "photo is the card" feel and one of them sits in the first row when picked. Shot:
   `qa-shots/01-home-full-1024x1366.jpg`. Owner: **curator** (photos).
5. **Cook end screen has no obvious way out.** After "Добър апетит!" the only exits are the small ✕ and a
   lone ‹ in the bottom-left that looks orphaned. Mum will hesitate. Add a big "Готово" button
   (back to the recipe/home) in place of the missing ›. Shot: `qa-shots/09-cook-end-1024x1366.jpg`. Owner: **builder**.
6. **Photo credit link is a 16px-tall tap target** (325×16). Fine as small text, but give it ≥ 44px of hit
   area. Shot: `qa-shots/04b-sheet-demo-bottom-1024x1366.jpg`. Owner: **builder**.
7. **Next week's photos aren't pre-warmed.** `warmCache` only fetches the current week, so the first launch
   on 28 Dec without a connection shows placeholders for W53's new recipes (salmon, carrot soup, minestrone
   and so on). Warming both week files would close that gap. Shot: `qa-shots/11-offline-1366x1024.jpg`. Owner: **builder**.
8. **Picks made on Sunday vanish on Monday.** Repro: fixed clock 28 Dec with a W52 box → box empty. This
   matches the SPEC, but if Mum plans at the weekend she loses her picks and can't preview next week. Flag
   for Ryan, don't build it now. Shot: `qa-shots/03-picked-1366x1024.jpg`. Owner: **builder** (decision: Ryan).

## Verdict
**Yes.** Cream, paprika and big food photos, calm rounded type and a clean order/cook flow read as a premium
food app. The remaining gaps are the blurry landscape hero and the two placeholder cards.
