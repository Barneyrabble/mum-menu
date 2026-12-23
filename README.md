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
