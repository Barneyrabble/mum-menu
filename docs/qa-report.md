# QA report Q5: the finder and My recipes

Persona: a 60-year-old with no technical experience, on an iPad, who has never seen the app.

Setup:
- Run on 2026-12-24 against the local repo at `a3d4bd9`, served on :8707 (SW `v7`, 170 recipes).
- Playwright 1.66.1 WebKit with `hasTouch`, at 1024×1366 and 1366×1024.
- All `https://ebag.bg/**` requests were aborted, so eBag was never contacted. Every popup URL was captured.
- Placeholder photos on library recipes are expected and not reported.

## What passed

**Finder (`#/find`)**
- Both the Home banner ("What can I make? · Tell me what's in your fridge") and the top-bar magnifier open it.
- Results update while she types. A comma or Enter turns each word into a chip with a ✕.
- "Popular ingredients" chips toggle terms.
- Every card has a "Uses: … · +N more to buy" line.

| She typed | Result |
|---|---|
| `chicken, rice` | Best 19 + Also good 5. Top: Lemon and garlic chicken with parsley rice. |
| `кайма` | 18 mince recipes (sarmi, moussaka, tacos, meatballs). |
| `leek` | 7 recipes. |
| `chiken` | 24 chicken recipes (the typo is forgiven). |
| `aubergine` | 2 recipes (ratatouille, gyuvech). These are all the recipes in the index that use aubergine. |
| `salmon` | 6 recipes. |
| `lentils` | 7 recipes. |
| `blorptang` | "No exact match, here are some favourites" plus 6 quick recipes. Never empty. |

- ＋ on a finder result put it in the box, and the box bar appeared.

**My recipes**
- The "Add my own recipe" tile opens the form. "Save my recipe" stays disabled with "Still needed: a name, one ingredient, one step." until she has entered enough.
- A reload halfway through typing kept the draft: name, time and all 12 lines.
- Bullets (•, -, *), "1." and "3)" numbering and blank lines were all stripped.
- `2 с.л. олио` became 2 tbsp of oil and went to "Got these at home?". So did `сол и пипер`.
- Save goes to her sheet with the toast "Saved in My recipes". Her card appears under "My recipes" on Home, and the finder finds it with `мусака`.
- On the sheet, ＋ Add to box works. Her lines become shopping-list rows, each linking to `https://ebag.bg/search/?products%5Bquery%5D=<her text>`.
- Cook mode for her recipe: 4 steps, then "Done, back to the menu".
- Edit opens "Change my recipe" with everything filled in. Saving renames her recipe and keeps its id.
- Delete takes two taps ("Tap again to delete"). It also removes the recipe from the box and the shopping list.
- "Send to Ryan" calls the iPad share sheet (`navigator.share`). The link is about 1.8k characters.

**Import link (`#/import/<data>`)**
- A valid link adds the recipe and opens it, with the toast "Added to My recipes". Opening it again doesn't create a duplicate.
- A truncated link, a link with a trailing dot, or garbage goes home with "That recipe link didn't open. Ask Ryan to send it again."

**Persistence, offline and the core loop**
- After a reload, her recipes and the box are still there.
- Offline, `#/find` loads and searches (`leek, rice` gives 24 results).
- The core loop has not regressed. At both sizes the soup's list opens `…/lists/public/p7grkz2wf78hxku59j5huhned9tsvtfm`. 10 of 10 rows match their `ebag_query`. The done state works, as do the basket link (`/cart/`), the two-tap clear, 6 cook steps, reload and the offline list and cook mode.
- Both Q4 items fixed: the list card's circle now opens the list, and cook mode ends with "Done, back to the menu".

**General**
- Tap targets under 44px: only the photo-credit link.
- No page overflow at either size.
- Cyrillic appears only in her own text and the `lang="ru"` hint "Купи всички".
- Console: clean, apart from the errors listed under items 3 and 4.
- 10 random library sheets checked: no truncated titles, none longer than 2 lines; no absurd quantities; every step's `uses` points to a real ingredient.

## Blockers

None.

## Should-fix

1. **Her own ingredient lines become poor eBag searches.**
   - Repro: in the form, type `2 глави лук`, `1 1/2 ч.ч. мляко`, `1 кофичка кисело мляко`, `2 скилидки чесън`, `2 eggs` and `200 g cheese`.
   - What happens: the shopping list searches eBag for `глави лук`, `ч.ч. мляко`, `кофичка кисело мляко`, `скилидки чесън`, `eggs` and `cheese`.
   - Two causes: Bulgarian unit words (глава/глави, ч.ч., кофичка, скилидка, щипка) aren't recognised, so they stay in the name. English words go unchanged to a Bulgarian catalogue.
   - Shot: `qa-shots/q5-11-list-1366x1024.jpg`. Owner: **builder**.
2. **"Salt to taste" ends up on the shopping list.**
   - Repro: type `сол на вкус`, `1 щипка сол` or `черен пипер на вкус`.
   - What happens: each becomes a row to buy on eBag, right above the footer that says "Salt, oil and spices aren't on the list". Pantry detection only matches the bare word.
   - Shot: `qa-shots/q5-11-list-1366x1024.jpg`. Owner: **builder**.
3. **Offline, tapping a finder result sends her home.**
   - Repro: go offline → `#/find` → `leek, rice` → tap a result she hasn't opened before (`sarmi-cabbage-rolls`).
   - What happens: no sheet opens and the app silently drops her on Home. The recipe JSON isn't cached, so the console shows `FetchEvent.respondWith … Load failed`.
   - The finder offers 170 recipes offline, but only the ones she has already opened can be read.
   - Shots: `qa-shots/q5-20-offline-find-1024x1366.jpg`, `qa-shots/q5-21-offline-result-sheet-1024x1366.jpg`. Owner: **builder**.
4. **A link with a stray `%` leaves the app stuck on an error screen.**
   - Repro: open `#/import/abc%%%`. `router.parse` throws an uncaught `URIError`.
   - What she sees: "The menu didn't load. Check the internet connection…", which is wrong. "Try again" fails again because the hash is unchanged, and so does a reload.
   - Any route with a bad `%` does the same.
   - Shot: `qa-shots/q5-17-bad-import-1024x1366.jpg`. Owner: **builder**.

## Nits

5. **"My recipes" and the "Add my own recipe" tile are at the very bottom of Home.**
   - They come after 15 cards, as DESIGN specifies, so she has to scroll a long way to find her own recipes.
   - Shot: `qa-shots/q5-10-home-mine-1024x1366.jpg`. Owner: **builder**.
6. **Edit rewrites her words.**
   - Repro: Edit her recipe. `2 с.л. олио` comes back as `2 tbsp олио` and `500гр кайма` as `500 g кайма`.
   - Shot: `qa-shots/q5-15-edit-1024x1366.jpg`. Owner: **builder**.
7. **Shortened recipe names read oddly.**
   - Repro: in the shopping list, a row reads "Leeks · 2 · for Leeks". The short title for "Leeks with rice and olives…" is just "Leeks".
   - Shot: `qa-shots/q5-11-list-1366x1024.jpg`. Owner: **builder**.
8. **Small inconsistencies in library quantities.**
   - Both "0.5 bunch" (kyufte-shopska, meatball-soup-topcheta) and "1/2 bunch" (mushroom-barley-soup) appear.
   - Singulars with plural quantities: "2 Carrot", "2 Celery", "2 Vegetable stock cube" (mushroom-barley-soup).
   - "1 Tinned black beans" has no unit (takos-s-kayma-i-cheren-bob).
   - Cyrillic "фиде" appears in English text (quick-chicken-pho step, chicken-shish-garlic-sauce ingredient).
   - Shot: `qa-shots/q5-22-library-0-1024x1366.jpg`. Owner: **curator**.
9. **The photo-credit link on library sheets is 311×16, under 44px.**
   - Shot: `qa-shots/q5-22-library-0-1024x1366.jpg`. Owner: **builder**.

Context shots, all `.jpg` in `qa-shots/`:
- Home: `q5-01-home-1366x1024`.
- Finder: `q5-04-find-kayma-1366x1024`, `q5-04-find-chiken-1024x1366`, `q5-04-find-nonsense-1366x1024`, `q5-05-find-added-1024x1366`.
- My recipes: `q5-07-form-filled-1024x1366`, `q5-08-mine-sheet-1366x1024`, `q5-13-cook-mine-1366x1024`, `q5-16-imported-1024x1366`, `q5-18-delete-armed-1366x1024`.

## Verdict

**Could a zero-tech user find a recipe by what's in her fridge, add her own recipe, and shop and cook it without help? Yes.**
- The finder is forgiving: typos, Bulgarian and nonsense all give useful results.
- The recipe form tolerates messy typing and never loses her draft.
- The main weakness is shopping for her own recipes. Unit words, English names and "to taste" lines turn into eBag searches that won't find the right product.
