# browser-extension-starter

Browser extension starter with full runtime control.

## Requirements

- Node.js 20+
- pnpm 10+

## Setup

```bash
pnpm install
```

## Scripts

- `pnpm build` bundles the extension into `dist/`
- `pnpm dev` runs esbuild in watch mode
- `pnpm check` runs TypeScript type-checking

## Load In Chrome

1. Run `pnpm build`.
2. Open `chrome://extensions`.
3. Enable Developer mode.
4. Click Load unpacked and select this project folder.
