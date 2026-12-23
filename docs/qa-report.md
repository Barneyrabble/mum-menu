# QA report: Q2 re-run (2026-12-23, after a85a182 "QA1 fixes")

Playwright WebKit 1.66.1, touch contexts at 1024×1366 and 1366×1024, served locally, SW active.
I re-walked the full core loop at both sizes: home → filters → ＋ ×3 → box bar → sheet (card, back-swipe, ✕) →
order → demo eBag tap → ✓/untick → done → cook mode, every step (‹ › and swipe) → reload → offline reload.
`node scripts/validate.mjs` passes.

## Q1 fixes re-verified
- **Photos refresh (was Should-fix 1): fixed.** I ran this on a scratch copy of the site: replace
  `images/limets-s-gabi.jpg` under the same name, then reload. The cached copy and the photo on screen switch
  to the new file on the first reload (224 081 → 160 465 bytes), and offline still shows every photo.
  Leftover v1 caches (`kg-img`, `kg-data`, `kg-shell-v1`) are deleted on activate; only `kg-*-v2` remain.
  On GitHub Pages the browser's ~10 min HTTP cache can add a short delay. That's fine.
- **Done state (was Should-fix 2): fixed.** Demo + 2 null-list recipes with the demo ticked: no "Готово!"
  (`qa-shots/07-order-partial-1024x1366.jpg`). Demo alone, ticked: "Готово! Приятно готвене 🍽" + "Изчисти
  кошницата" (`qa-shots/07-order-done-*.jpg`).
- **Landscape hero (was Should-fix 3): fixed.** At 1366×1024 the hero is 1366×471 (46%), the photo
  707×471 (3:2), centred over a blurred copy. The soup and spoon now read clearly. Portrait is unchanged:
  full-bleed 1024×546 (`qa-shots/04-sheet-demo-*.jpg`).

**No regressions:** zero console errors in both orientations · no external requests (the only off-origin
request is the eBag tab she taps) · the demo button is a plain
`<a href="https://ebag.bg/lists/public/p7grkz2wf78hxku59j5huhned9tsvtfm" target="_blank" rel="noopener">`;
tapping it auto-ticks the row and ✓ unticks it · null-list rows show "Списъкът идва скоро" with no eBag/app
links, and null-list sheets have 0 eBag links · photo credit shown on every photographed sheet, none on
placeholders · no Latin text in UI/aria apart from "eBag" · type sizes 14–36 on scale, radii and colours on
tokens · no overflow, truncated or orphaned titles · box persists on reload · offline reload shows the week
with all 13 photos, and the order screen works offline.

## Blockers
None.

## Should-fix
None.

## Nits
1. **Two placeholder plates on this week's grid** (Кюфтенца, Праз с ориз). They're tidy, but they break the
   "photo is the card" feel. Shot: `qa-shots/01-home-full-1024x1366.jpg`. Owner: **curator** (photos).
2. **Cook end screen has no obvious way out.** After "Добър апетит!" the only exits are the small ✕ and a lone
   ‹ bottom-left that looks orphaned. Mum will hesitate. Put a big "Готово" button where › was.
   Shot: `qa-shots/09-cook-end-1024x1366.jpg`. Owner: **builder**.
3. **Photo credit link is a 16px-tall tap target** (325×16). Give it ≥ 44px of hit area.
   Shot: `qa-shots/04b-sheet-demo-bottom-1024x1366.jpg`. Owner: **builder**.
4. **Next week's photos aren't pre-warmed.** `warmCache` only fetches the current week, so the first launch on
   28 Dec without a connection shows placeholders for W53's new recipes. Shot: `qa-shots/11-offline-1366x1024.jpg`.
   Owner: **builder**.
5. **Picks made on Sunday vanish on Monday** (fixed clock 28 Dec with a W52 box → box empty). This is what the
   SPEC says, but weekend planning loses her picks. Flag for Ryan; don't build now.
   Shot: `qa-shots/03-picked-1366x1024.jpg`. Owner: **builder** (decision: Ryan).

## Verdict
**Yes.** With the landscape hero fixed, cream, paprika, big photos and calm rounded type read as a premium
food app throughout. The two placeholder cards are the only thing that breaks the illusion.
