# QA report Q4: re-QA on the live GitHub Pages deploy

Persona: a 60-year-old with no technical experience, on an iPad, who has never seen the app.
Run: 2026-12-23 against **https://barneyrabble.github.io/mum-menu/** (live `app.js`/`strings.js` match
commit 75e2a3c; SW `v5`). Playwright 1.66.1 WebKit, `hasTouch`, 1024×1366 and 1366×1024.
All `https://ebag.bg/**` requests were aborted, so eBag was never contacted; every popup URL was captured.
Picks: `demo-studena-supa-ot-tsveklo` (real eBag list), `pileshko-s-limon-i-oriz`, `kyufteta-ot-pueshko-s-dzhadzhik`.

## Sub-path check (/mum-menu/)
- Every request got a status below 400: shell, data, images, icons and manifest, in both sizes. Nothing was requested outside `/mum-menu/`, and nothing went to a third-party origin other than eBag (blocked).
- SW scope: `https://barneyrabble.github.io/mum-menu/`; script: `…/mum-menu/sw.js`.
- Manifest: `start_url` and `scope` both resolve to `…/mum-menu/`. Icons 192 and 512, `icon-180.png` and `icon.svg` all return 200.
- Caches after a warm load: `kg-shell-v5` (13), `kg-data-v5` (16), `kg-img-v5` (14). No v4 caches are left.

## Q3 items re-verified
| Q3 item | Q4 result |
|---|---|
| B1: circles reach "All done" without eBag | **Fixed.** An unticked row circle sits inside the link: tapping it opened the right eBag search and ticked the row (5/5 rows tapped by circle). A ticked circle only undoes the tick and opens nothing (0 eBag requests). |
| S2: iPad app hand-off unverified | Still open (Ryan/H4, below). |
| S3: done banner had no button | **Fixed.** "Go to my eBag basket →" opens `https://ebag.bg/cart/`. |
| S4: "Start a new week" wiped everything at once | **Fixed.** A quiet text button, shown only when done. First tap → "Tap again to clear your list"; it resets after 4 s; the second tap clears and goes home. |
| S5: "✓ Added" shown too early | **Fixed.** Now "✓ Done". |
| S6: hint too small | **Fixed.** 16px, ink colour, bold label. |
| S7: Bulgarian-style letter shapes | **Fixed.** The label is inside `<span lang="ru">` and renders "Купи всички" in standard letter shapes (`qa-shots/q4-hint-crop.jpg`). |
| S8: 10 eBag searches for recipes without lists | Still open (Ryan/H2, below). |
| S9: ingredient links on the sheet | **Fixed.** Ingredients are plain text; the sheet has 0 eBag links. |
| S10: placeholder photos | Accepted. 2 remain on this week's menu (kyufteta, praz-s-oriz). |
| N11–N14 | Still open (below). |

## Cold loop (both sizes, live)
1. Home: the hint "Tap ＋ on the dinners you'd like this week." is shown. 3 picks → the bar reads "3 recipes · Shopping list →" and opens the list.
2. List card: "Open on eBag →" opened `https://ebag.bg/lists/public/p7grkz2wf78hxku59j5huhned9tsvtfm`. The card shows "✓ Done" and progress reads 1 of 11.
3. Rows: 10 of 10 opened `https://ebag.bg/search/?products%5Bquery%5D=…`. Each decoded term equalled the ingredient's `ebag_query` (пилешко филе, ориз басмати, лимон, чесън, магданоз, пуешка кайма, червен лук, кисело мляко, краставица, питки). Each ticked and progress climbed to 11 of 11. Undo, then re-open, re-ticks.
4. Done state appears. The basket link opens `https://ebag.bg/cart/`. A reload keeps the done state. The two-tap clear works.
5. Cook: "Let's cook!" leads through 6 steps to "Enjoy your meal!". ✕ returns to the sheet. ✕, browser back and Esc close the sheet.
6. Reload keeps the 3 picks. Offline reload shows all 15 cards with 0 broken images, plus the shopping list (1 card, 10 rows) and cook mode.
- Console errors: 0. Tap targets under 44px: none in the flow (only the photo-credit link). No page overflow. The only Cyrillic is the `lang="ru"` hint.

Not testable here:
- Swipe-down to close the sheet: WebKit in Playwright has no `Touch` constructor.
- A live v4→v5 cache upgrade. Q3 proved this on a local copy (1 reload, automatic).

## Blockers
None.

## Should-fix

1. **The list card's empty circle looks tappable but does nothing.**
   - Repro: Shopping list → tap the circle left of "Cold beetroot soup…". Nothing happens: no eBag, no tick.
   - The row circles open eBag, so the card circle should too: put it inside the card's link, or make it open the list.
   - Shot: `qa-shots/q4-03-list-1024x1366.jpg`. Owner: **builder**.

## Nits

2. **"One-tap recipes" is jargon.**
   - Repro: Shopping list heading. "Whole recipe in one go" would be clearer.
   - Shot: `qa-shots/q4-03-list-full-1366x1024.jpg`. Owner: **builder**.
3. **The progress bar stays paprika in the done state.**
   - Repro: tick everything. The banner and ticks are herb green but the bar stays paprika.
   - Shot: `qa-shots/q4-06-done-1024x1366.jpg`. Owner: **builder**.
4. **The cook-mode end screen has no clear way out.**
   - Repro: go to the last step → next. There's no "Done" button, only ✕ top-left and a lone ‹.
   - Shot: `qa-shots/q4-10-cook-end-1366x1024.jpg`. Owner: **builder**.
5. **Some styles drift from the DESIGN tokens.**
   - Hard-coded `#B44A34`, `#335A41`, `#E3B3A6`.
   - Radii of 12, 14, 22 and 28px, outside the 20/16/999 set.
   - Shot: `qa-shots/q4-09-cook-1-1024x1366.jpg`. Owner: **builder**.
6. **The photo-credit link on the sheet is 311×16, under 44px.**
   - Repro: recipe sheet → scroll to the bottom.
   - Shot: `qa-shots/q4-08-sheet-1366x1024.jpg`. Owner: **builder**.

## Open, depends on Ryan (H tasks). Not counted as blockers

7. **The hand-off to the eBag app on a real iPad is unverified (H4).**
   - Do `https://ebag.bg/...` links from the home-screen web app open the eBag app where she's logged in, or an in-app Safari sheet where she's logged out?
   - Also check that `https://ebag.bg/cart/` is her basket in that context.
   - Shot: `qa-shots/q4-06-done-1024x1366.jpg`. Owner: **Ryan/H4**.
8. **Most recipes have no eBag public list (H2).**
   - Repro: pick 2 recipes without a list → 10 separate eBag searches, where she picks the product and pack size herself.
   - Shot: `qa-shots/q4-05-rows-midway-1024x1366.jpg`. Owner: **Ryan/H2**.

Context shots: `q4-01-home-1024x1366`, `q4-02-picked-1366x1024`, `q4-04-card-ticked-1366x1024`,
`q4-07-clear-armed-1366x1024`, `q4-11-offline-home-1024x1366`, `q4-12-offline-list-1366x1024` (all `.jpg` in `qa-shots/`).

## Verdict
**Could a zero-tech user complete pick → shop on eBag → cook without help? Yes.** Every tick now has to go through a real eBag link, the done state hands her straight to her basket, and pick and cook are obvious. The remaining risk is outside the app: whether eBag links open the eBag app on her iPad (H4) and how many searches she faces until the lists exist (H2).
