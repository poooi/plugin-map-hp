# Map HP (`poi-plugin-map-hp`)

[![npm package][npm-badge]][npm]

Show map HP gauges, last-dance threshold alerts, and debuff notifications for [poi](https://github.com/poooi/poi).

Originally created by [Chiba](https://github.com/Chibaheit).

## Features

- Modern Blueprint v6 + styled-components v6 UI matching poi's dark, light, and vibrant themes.
- Displays Event, Extra Operation, SP Normal (`7-2`, `7-3`, `7-4`), and uncleared Normal map gauges with clear type, difficulty rank, transport (`TP`), phase (`P2`/`P3`...), and cleared indicators.
- Toggle to show or hide cleared EO/SP Normal maps (`plugin.maphp.clearedVisible`).
- Per-map last-dance HP threshold settings with visual gauge markers and warning toasts (`plugin.maphp.limits.<mapId>`).
- Debuff detection notifications for port, battle result, and air defense responses.
- Last update timestamp with safe timezone fallback.
- Five locales: `en-US`, `ja-JP`, `ko-KR`, `zh-CN`, and `zh-TW`.

## Installation in poi

Open **Settings → Plugins** in poi, find **Map HP**, and click **Install**.
For manual installation, use **Install directly from npm** with `poi-plugin-map-hp`.

## Development

Use the Node.js version in `.node-version` and the pnpm version pinned in `package.json`:

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run lint
pnpm test
pnpm run pack
pnpm run verify:package
pnpm run storybook        # interactive preview at http://localhost:6006
pnpm run build-storybook
pnpm run test:browser     # Playwright Chromium story suite
```

See [docs/browser-testing.md](docs/browser-testing.md) and [docs/releases.md](docs/releases.md) for testing and release details.

## Releases

Releases use pnpm 11.20's native versioning and lanes (`main` and `beta`). Record changes with `pnpm change`, run **Prepare release**, merge the validated Release PR, and let **Publish release** publish via npm trusted publishing (OIDC).

[npm-badge]: https://img.shields.io/npm/v/poi-plugin-map-hp.svg?style=flat-square
[npm]: https://www.npmjs.org/package/poi-plugin-map-hp
