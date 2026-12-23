# Research log (verified facts behind decisions)

Gathered 2026-12-18 in planning chat with Ryan. Re-verify anything marked ⚠.

## eBag.bg
- eBag publishes its own recipes (e.g. `ebag.bg/recipes/supa-ot-cherveno-tsveklo`) whose
  page says you can add all products to your cart in one click.
- **Mechanism (inspected live in a browser):** the recipe's "КЪМ ПРОДУКТИТЕ" link goes to
  `/lists/public/p7grkz2wf78hxku59j5huhned9tsvtfm`, a public shopping list. That page has
  buttons **"Сподели"**, **"Купи всички"**, and a per-item **"Добави"**. Products link as
  `/<slug>/<numeric-id>`, e.g. `/kopr-vrzka/641958`.
- Site nav includes `/lists/` (user shopping lists), `/pages/recepti`, `/pages/chef-menu`.
- App deep-link scheme exists: `ebagbg:///recipes/<slug>` (from page metadata).
  ⚠ Unknown whether `ebagbg:///lists/public/<token>` works. Test on her iPad (H1).
- No public API found. Pages are client-rendered (WebFetch gets only metadata).
- ⚠ Unverified: normal users can make lists public; "Купи всички" behaviour (untick
  items? quantities?); whether https ebag.bg links open the app on iPad (universal links).
- The eBag iOS app is iPhone-only per App Store reviews ("why no tablet version"). On iPad
  it may run in iPhone compatibility mode, or she may use Safari. ⚠ Ask Ryan.

## iPad home-screen web apps
- iPadOS/iOS 26: every site added via Share → Add to Home Screen opens as a web app by
  default (toggle "Open as Web App"). Full-screen, no Safari UI, own App Switcher card. No
  manifest or service worker needed for this (we add them anyway for older iPadOS).
- Home-screen web apps are exempt from Safari's 7-day script-storage eviction (WebKit
  "Home Screen Web Application Domain Exempt From ITP"). But their storage is isolated
  from Safari, so state set in Safari is not visible in the web app and vice versa.

## Gousto (design reference)
- Offers 150+ recipes a week with filters (time, lifestyle, goals).
- ~70% of recipes purchased come from the top 15 personalised recommendations, so a
  small curated set beats a big catalogue.
- Their 2023 recipe-card redesign: users said the recipe title is a key decision factor;
  the redesign gave bigger, unobstructed imagery and stopped truncating titles.
- App features worth borrowing: browse weekly dishes, favourites, step-by-step cookbook,
  rate recipes, archive of past recipes.

## Rejected alternatives
- **Mealie / Tandoor** (self-hosted recipe managers): capable, but too much UI for her
  and needs a server to run. Good reference for shopping-list and meal-plan ideas.
- **Native app**: no App Store distribution worth the effort. Web app is enough.
- **eBag cart automation**: no API; reverse-engineering is fragile and likely against ToS.

## Sources
- https://www.ebag.bg/recipes/supa-ot-cherveno-tsveklo
- https://www.ebag.bg/pages/vecheria-za-vseki-den
- https://ebag.bg/lists/public/p7grkz2wf78hxku59j5huhned9tsvtfm (inspected in browser)
- https://apps.apple.com/bg/app/ebag-bg/id1536558679
- https://www.macrumors.com/guide/ios-26-safari-features/
- https://www.macobserver.com/news/your-iphones-home-screen-just-got-a-major-upgrade/
- https://bugs.webkit.org/show_bug.cgi?id=237350
- https://internetretailing.net/?p=69365 (Gousto recommender, 70% stat)
- https://medium.com/gousto-engineering-techbrunch/how-gousto-made-it-easier-to-choose-recipes-by-redesigning-their-digital-recipe-cards-b374b47b6197
- https://www.gousto.co.uk/blog/best-subscription-boxes
- https://github.com/mealie-recipes/mealie
