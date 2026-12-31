# Unstash

`git stash pop --year`

A GitHub year-in-review toolkit built for **any GitHub profile**:
1. **Web App**: 7-chapter editorial Story Mode, Overview mode, light/dark themes (`Paper Archive` / `Darkroom Film`), bilingual UI (`EN / ID`), and `1080x1350` PNG poster export.
2. **Terminal CLI**: zero-dependency summary directly in your terminal.
3. **IG Story Video Generator**: renders a `28s`, `9:16` (`1080x1920`) dark-mode MP4 with a deterministic WebGL GLSL sky shader, crescent moon, falling comet, GitHub contribution graph, and Octocat mark using [HyperFrames](https://github.com/heygen-com/hyperframes).

## Quickstart

Requires **Node.js 22+**. Video rendering also requires **FFmpeg** on `PATH`.

```bash
git clone https://github.com/madnaen/unstash.git
cd unstash
npm install
```

### 1. Web App

```bash
npm run dev
```

Open `http://localhost:5173` and enter any public GitHub username.

- **Zero-login REST mode** works out of the box for profiles, active/new repositories, top languages, project categories, PRs, issues, and stars.
- **Optional GraphQL token** (`read:user`, stored only in browser `sessionStorage`) unlocks full 365-day contribution heatmaps, exact streaks, code reviews, and private contribution counts.

### 2. Terminal CLI

```bash
# Public REST mode
node cli/unstash.mjs torvalds --year 2026

# Full GraphQL mode (streaks + monthly sparkline)
GITHUB_TOKEN=ghp_xxx node cli/unstash.mjs <username> --year 2026

# Machine-readable JSON output
GITHUB_TOKEN=ghp_xxx node cli/unstash.mjs <username> --json
```

### 3. IG Story MP4 Video Generator (28s, 9:16)

Works for **any GitHub username**. If `GITHUB_TOKEN` is not set, the script automatically tries your authenticated `gh` CLI session, then falls back cleanly to the public REST API.

```bash
# Generate and render out/unstash-<username>-2026.mp4
npm run video -- <username> --year 2026

# Explicit token and custom output path
GITHUB_TOKEN=ghp_xxx npm run video -- <username> --year 2026 --out ./my-rewind.mp4

# Preview/edit the generated HyperFrames project without rendering yet
npm run video -- <username> --year 2026 --skip-render
```

Generated working files live in `.unstash-build/` and rendered MP4s live in `out/` (both git-ignored).

## Deploy Web App to Cloudflare Pages

This repo ships an optional Pages Function at `functions/api/unstash.ts` so visitors do not need to enter their own token to view public GraphQL heatmaps and streaks:

1. Connect the repository to Cloudflare Pages.
2. Set build command to `npm run build` and output directory to `dist`.
3. Add a read-only `GITHUB_TOKEN` secret in Pages environment settings.

## Project Structure

```text
unstash/
├── cli/unstash.mjs          # Zero-dependency terminal CLI
├── functions/api/unstash.ts # Optional Cloudflare Pages GraphQL proxy
├── scripts/render-video.mjs # One-command 28s 9:16 HyperFrames MP4 generator
├── src/
│   ├── components/          # Story chapters, heatmap, token modal, poster preview
│   ├── lib/                 # GitHub client, analytics, i18n, Canvas PNG exporter
│   ├── App.tsx
│   └── index.css
├── tests/analytics.test.mjs # Unit tests for streaks, languages, categories, persona
├── CONTRIBUTING.md
├── DESIGN.md
└── LICENSE
```

## Tests & Build

```bash
npm test
npm run build
```

## License

[MIT](LICENSE)
