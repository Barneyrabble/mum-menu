# QA report Q3: zero-tech walk of pick → shopping list → eBag → cook

Persona: a 60-year-old with no technical experience, on an iPad, who has never seen the app.
Run: 2026-12-23, `python3 -m http.server 8704`, Playwright 1.66.1 WebKit, `hasTouch`, 1024×1366 and
1366×1024. All `https://ebag.bg/**` requests were aborted, so eBag was never contacted; popups and their URLs were captured.
Picks: `demo-studena-supa-ot-tsveklo` (real eBag list) plus `pileshko-s-limon-i-oriz` and
`kyufteta-ot-pueshko-s-dzhadzhik` (no list).

**What passed**
- Home: the "Tap ＋ on the dinners you'd like this week." hint and the ＋ buttons make the first step clear. The box bar reads "3 recipes · Shopping list →" and opens `#/order`.
- List card: "Open on eBag →" opened exactly `https://ebag.bg/lists/public/p7grkz2wf78hxku59j5huhned9tsvtfm` (`target=_blank`) and the card ticked itself. Progress went 0 → 1 of 11.
- Item rows: all 10 opened `https://ebag.bg/search/?products%5Bquery%5D=…`. Each decoded term matched the ingredient's `ebag_query` (пилешко филе, ориз басмати, лимон, чесън, магданоз, пуешка кайма, червен лук, кисело мляко, краставица, питки). Each row ticked and progress counted up to 11 of 11. Untick and retick work.
- Done state shows. Ticks survive a reload. "Start a new week" empties the box, hides the bar and returns home.
- Cook mode: "Let's cook!" leads through 6 steps to "Enjoy your meal!". ✕ returns to the sheet. ✕ on the sheet, browser back and Esc all close it.
- Persistence and offline: the box survives a reload. With the SW active, an offline reload shows all 15 cards with photos, and the offline list works.
- Stale-cache healing, tested on a copy served on :8705:
  - A shell-only edit appeared after 1 reload.
  - Bumping `sw.js` from v4 to v5 (plus a string and CSS edit) showed the new version after 1 reload, through the automatic `controllerchange` reload. Caches became `kg-*-v5` only, and the new version also showed offline and in a new tab.
- Console errors: none. No other external requests. No page overflow, no truncated titles, no text under 14px.
- Language: no Cyrillic in the UI except the deliberate `Купи всички` hint.

**Not testable here:** swipe-down to close the sheet. WebKit in Playwright has no `Touch` constructor, so it needs a check on the iPad.

## Blockers

1. **The tick circles look like a checklist. Tapping them gives "All done!" without ever opening eBag.**
   - Repro: pick 3 dinners → Shopping list → tap the 11 circles. Result: "All done! 🎉 Now open the eBag app and check out", 0 eBag requests, empty basket.
   - Why it blocks: a first-time user's instinct on a list of circles is to tick them.
   - Suggested fix: make the circle open eBag like the rest of the row. Undo only on an already-ticked circle.
   - Shot: `qa-shots/q3-13-circles-only-done-1024x1366.jpg`. Owner: **builder**.

## Should-fix

2. **The hand-off to the eBag app on a real iPad is unverified (SPEC H4).**
   - Repro: from the home-screen web app, tap "Open on eBag →".
   - Risk: it may open an in-app Safari sheet where she isn't logged in, instead of the eBag app. Playwright can't check this, and Ryan's brief ("actually route to eBag") depends on it.
   - Shot: `qa-shots/q3-03-list-1024x1366.jpg`. Owner: **builder** (verify on device with Ryan).
3. **The done banner says "Now open the eBag app and check out" but has no button.**
   - Repro: tick everything.
   - Problem: at the moment that matters most, the only eBag mention on screen can't be tapped.
   - Suggested fix: add an "Open eBag" button to the banner.
   - Shot: `qa-shots/q3-06-done-1024x1366.jpg`. Owner: **builder**.
4. **"Start a new week" sits in the done banner and wipes everything at once.**
   - Repro: finish the list → tap "Start a new week". The box and all ticks are cleared with no confirmation, while she still has these dinners to cook this week.
   - Suggested fix: move it out of the banner or ask "Are you sure?".
   - Shot: `qa-shots/q3-06-done-1024x1366.jpg`. Owner: **builder**.
5. **"✓ Added" appears before anything has been added.**
   - Repro: tap "Open on eBag →". After 300 ms the card says "✓ Added", before she has tapped "Купи всички" on eBag.
   - Suggested fix: change the copy to "Opened on eBag".
   - Shot: `qa-shots/q3-04-list-card-ticked-1366x1024.jpg`. Owner: **builder**.
6. **The most important instruction is the smallest text on the screen.**
   - Repro: open the shopping list. 'On eBag, tap the green "Купи всички" button.' is 14px, ink-2 and centred under a big button, so it's easy to miss.
   - Suggested fix: 18px ink, above the button.
   - Shot: `qa-shots/q3-hint-crop.jpg`. Owner: **builder**.
7. **Yes, `Купи всички` renders in Bulgarian-style letterforms.**
   - Repro: open the shopping list. With `lang="en"` or `"bg"`, the system font draws the Bulgarian cursive-style shapes ("Кuпu 8сuчкu"). eBag's green button uses its own web font with standard shapes, so the two may not look like the same words.
   - Suggested fix: wrap it in `<span lang="ru">`, which gives the standard shapes (see test grid).
   - Shots: `qa-shots/q3-hint-crop.jpg`, `qa-shots/q3-cyr-test.jpg`. Owner: **builder**.
8. **Recipes without a list mean 10 trips to eBag.**
   - Repro: two recipes without a list → 10 separate eBag round-trips. Each lands on a search results page where she has to choose a product and pack size herself ("3 cloves", "2 bunches" don't map to packs).
   - This is the opposite of "brutally simple". Making public lists for every weekly recipe (H2) is the real fix.
   - Shot: `qa-shots/q3-03-list-full-1024x1366.jpg`. Owner: **curator**.
9. **Ingredient names on the recipe sheet are hidden eBag links with small tap targets.**
   - Repro: open the soup sheet → tap "Garlic". Each link is 21px tall (46–142 × 21) and opens eBag unexpectedly while she is reading or cooking.
   - The photo credit link is 311×16.
   - Shot: `qa-shots/q3-08-sheet-1024x1366.jpg`. Owner: **builder**.
10. **Two weekly recipes show the plate placeholder instead of a photo.**
    - Repro: home → "Turkey meatballs…" (`kyufteta-ot-pueshko-s-dzhadzhik`) and `praz-s-oriz-i-maslini`.
    - Shot: `qa-shots/q3-01-home-1024x1366.jpg`. Owner: **curator**.

## Nits

11. **"One-tap recipes" is jargon.**
    - Repro: open the shopping list. Something like "Whole recipe in one go" would be clearer.
    - Shot: `qa-shots/q3-03-list-1024x1366.jpg`. Owner: **builder**.
12. **The cook-mode end screen has no clear way out.**
    - Repro: go to the last step → next. There is no "Done" button, only ✕ top-left and a lone ‹.
    - Shot: `qa-shots/q3-10-cook-end-1024x1366.jpg`. Owner: **builder**.
13. **The progress bar stays paprika when everything is done.**
    - Repro: in the done state, all ticks and the banner turn herb green but the progress bar stays paprika, which is a mixed signal.
    - Shot: `qa-shots/q3-06-done-1024x1366.jpg`. Owner: **builder**.
14. **Some styles drift from the DESIGN tokens.**
    - Hard-coded colours `#B44A34`, `#335A41`, `#E3B3A6`.
    - Radii of 12, 14, 22 and 28px, outside the 20/16/999 token set (sthumb, thumbs, cook buttons, sheet).
    - The `--accent-text` token isn't documented in DESIGN.md.
    - Shot: `qa-shots/q3-09-cook-1-1366x1024.jpg`. Owner: **builder**.

Context shots: `qa-shots/q3-02-picked-1366x1024.jpg` (box bar), `qa-shots/q3-12b-offline-list-1024x1366.jpg` (offline list).

## Verdict
**Could a zero-tech user complete pick → shop on eBag → cook without help? No.** Picking and cooking are effortless and every eBag link goes to the right place. But the checklist circles let her reach "All done!" without ever opening eBag, and the final "check out" step gives her nothing to tap.
