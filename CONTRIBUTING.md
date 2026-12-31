# Contributing to Unstash

Thanks for wanting to improve Unstash.

## Local Setup

Requires Node.js 22+ (uses native TypeScript stripping for tests and CLI scripts).

```bash
npm install
npm run dev
```

## Checks Before Opening a PR

```bash
npm test
npm run build
node scripts/render-video.mjs --help
```

## Notes

- Keep changes focused and free of hardcoded personal GitHub data or secrets.
- Follow the palette, typography, and contrast standards documented in `DESIGN.md`.
- Do not commit generated artifacts (`.unstash-build/`, `out/`, `dist/`, `.env`).
