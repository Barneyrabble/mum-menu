# Design spec

Gousto-inspired, not Gousto-branded. Feel: a warm, appetising food magazine that works like
an app. Photos sell the food; chrome stays quiet.

## Patterns taken from Gousto (do these)
1. **The photo is the card.** Large 4:3 image, rounded corners, food fills the frame.
2. **Title wins.** Bold, 2 lines max, never truncated mid-word. Gousto's research found the title
   is a top decision factor.
3. **Minimal metadata.** `⏱ 25 мин` + max 2 pills. No ratings, no kcal on the card.
4. **＋ on the card** adds to the box without opening the recipe. The card shows its selected state
   (accent ring + ✓ badge, ＋ turns into −).
5. **Persistent box bar** at the bottom once ≥ 1 pick: count, small thumbnails, one CTA.
6. **Small curated menu, weekly rotation.** Never more than ~20 cards on Home.
7. **Step-by-step cook mode** with large type.

## Tokens
```
--bg:        #FBF7F1   warm cream page
--surface:   #FFFFFF   cards, sheets
--ink:       #1F1B16   text
--ink-2:     #6B6259   secondary text
--line:      #ECE4D9   hairlines
--accent:    #C8553D   paprika: CTAs, selected state
--accent-ink:#FFFFFF
--herb:      #3F6B4E   pills: сезонно/фибри/вегетарианско
--herb-bg:   #E7EFE8
--warm-bg:   #FBE9E2   pills: бързо/протеин (accent-tinted)
--radius-card: 20px  --radius-pill: 999px  --radius-btn: 16px
--shadow: 0 1px 2px rgba(31,27,22,.06), 0 8px 24px rgba(31,27,22,.06)
```
Type: `font-family: ui-rounded, "SF Pro Rounded", system-ui, sans-serif` for headings/titles;
`system-ui` for body. Scale: card title 20/26 semibold · section heading 28/34 bold · body 18/28 ·
cook-mode step 30/42 · pills 14/18 semibold. Never below 14px. Respect Dynamic Type via `rem`.

Spacing: 8px grid. Page padding 32px landscape / 24px portrait. Grid gap 24px.

## Layout
- **Home:** sticky top bar (week range "22 – 28 дек" left, ♥ right) → filter pills (horizontal
  scroll) → "Менюто тази седмица" grid → "Вдъхновение" grid. 3 columns landscape, 2 portrait.
- **Box bar:** fixed bottom, 88px, surface + shadow, safe-area aware. Left: thumbnails (max 5,
  overlapping). Centre: "3 рецепти". Right: accent button "Поръчай в eBag →".
- **Recipe sheet:** slides up full height. Hero image (top 40%), ✕ top-left on a blurred chip,
  ♥ top-right. Below: title, meta row, primary CTA "＋ Добави в кошницата" (or "✓ В кошницата").
  Secondary "👩‍🍳 Готвя!". Ingredients (two columns in landscape), "Имаш ли у дома?" collapsed,
  steps. Photo credit tiny at bottom.
- **Shopping list (`#/order`):** title "Your shopping list". Ink-2 intro line, "3 of 12 done" + thin
  accent progress bar. "One-tap recipes" (recipes with an eBag list): card with thumb, title, big
  accent link "Open on eBag →" (≥ 64px), hint 'tap the green "Купи всички" button'; tapping opens
  eBag and ticks the card after 300 ms. "Everything else": ONE list merged by `ebag_query` across the
  other picked recipes; each row ≥ 64px is ONE link (circle, name, qty, "for …", "eBag ↗") to the
  eBag search; only opening eBag ticks a row or card. A ticked row's circle becomes an undo button.
  Ticked rows strike through, say "✓ Done", and stay in place. Footer: pantry note. All ticked →
  "All done! 🎉 Now check out in your eBag basket." + accent link "Go to my eBag basket →"
  (`https://ebag.bg/cart/`) + quiet text button "Start a new week" (two-tap confirm, resets after 4 s).
  The recipe sheet's ingredients are plain text: shopping happens only on this list.
  Box bar CTA reads "Shopping list →". Home shows a one-line ink-2 hint while the box is empty.
- **Show me different dishes (Home):** under this week's menu, one centred 64px surface button
  "↻ Show me different dishes" (no accent, so it never reads as box/ordering). Tap → new dishes, scroll
  to the menu, toast "New dishes for this week" with an "Undo" action (7 s). While an override is on, a
  quiet text link "Back to Ryan's picks" sits under the button.
- **Finder entry (Home):** a calm surface card above the filters (search icon in a warm circle,
  "What can I make?" + ink-2 "Tell me what's in your fridge", chevron) → `#/find`. The top bar also
  has a search icon button left of ♥.
- **Finder (`#/find`):** title "What can I make?". One big field (64px, 20px text) where words become
  ink chips with a 44px ✕ (comma or Enter). "Popular ingredients": filter-style pills that toggle a
  term. Results update as she types, no search button: the normal card grid plus one ink-2 line
  "Uses: chicken, leek · +3 more to buy", grouped "Best matches" / "Also good". Never empty.
- **My recipes (Home):** a section after Inspiration with her cards (normal card, placeholder photo)
  and always a last tile "Add my own recipe": dashed `#D9CBB8` border, card-sized, a warm ＋ circle.
- **Recipe form (`#/new`):** one narrow column, no jargon. Four questions in 22px bold: name (64px
  field), time as filter-style pills (15 min · 30 min · 45 min · 1 hour · 1½ hours+, default 30),
  ingredients and method as tall textareas (one per line, examples in the placeholder). One full-width
  72px "Save my recipe"; disabled (line bg) until it has a name, an ingredient and a step, with an
  ink-2 hint below naming what's missing. No photo, tags or servings.
- **Her recipe's sheet:** under the CTAs: "Edit" and "Send to Ryan" (secondary buttons) and a quiet
  "Delete" text button (two-tap confirm, like "Start a new week"). No macros row.
- **Toast:** short messages ("Saved in My recipes", "Link copied…") in an ink pill above the box bar,
  4 s, `role="status"`. Never a modal.
- **Cook mode:** full-screen, cream bg. Top: ✕, recipe title, "Стъпка 3 от 7" + progress dots.
  Centre: step text 30px. Above it, chips for the ingredients this step uses. Bottom: big ‹ ›
  buttons (≥ 72px tall) + swipe. Last step → "Добър апетит!" + ♥. Screen stays awake (Wake Lock).

## Motion
150–250ms ease-out. Sheet slides up; ＋ pops (scale 1→1.15→1); box bar rises in. Respect
`prefers-reduced-motion`. No spinners on content that's already cached.

## Empty / edge states
No `ebag_list_url` → hide the eBag buttons; on the order screen show "Списъкът идва скоро"
in ink-2. No image → `images/placeholder.svg` on `--line` bg. No week file → latest earlier week.

## Quality bar
Screenshots should look like a premium food app on first glance. Generic Bootstrap/Material
look = fail. Misaligned grids, orphan words in titles, inconsistent radii = fail.
