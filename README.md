# What's for dinner?

A weekly dinner menu that fills an eBag basket.

## Инсталиране на iPad (ако iPad-ът е на български)

1. Отвори адреса на приложението в **Safari**.
2. Натисни бутона **Сподели** (квадратче със стрелка нагоре).
3. Избери **Добави към началния екран** и натисни **Добави**.
4. Отвори **What's for dinner?** от началния екран (можеш да го плъзнеш в Dock-а).

## Install on iPad

1. Open the app's URL in **Safari**.
2. Tap the **Share** button (square with an up arrow).
3. Choose **Add to Home Screen**, then tap **Add**.
4. Open **What's for dinner?** from the Home Screen (drag it into the Dock if you like).

## Development

Static site, no build step. Serve the repo root (`python3 -m http.server`) and open
`http://localhost:8000`. Data lives in `data/`; check it with `node scripts/validate.mjs`.

## Adding Mum's recipes

When Mum taps **Send to Ryan** on one of her recipes, you get a link like
`https://barneyrabble.github.io/mum-menu/#/import/eyJ2Ijo…`. Opening it saves the recipe in your
browser's "My recipes". To put it in the repo for good:

```sh
node scripts/add-mum-recipe.mjs '<the whole link>'   # writes data/recipes/mine-….json, validates, rebuilds the index
git add data/recipes/mine-*.json data/index.json && git commit -m "Mum's recipe: …"
```

Her words and units are kept (units the schema doesn't know move into the name). Add a photo or
put it in a week file like any other recipe.
