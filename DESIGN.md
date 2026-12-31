# DESIGN.md: Unstash

## Identity
- **Product:** Unstash, a year-in-review reader and archive slip for GitHub profiles.
- **Personality:** Tactile editorial print almanac. Direct, calm, data-honest, distinctly built for developers who care about their craft.
- **Visual Metaphor:** Popping an annual stash out of an archive box, printed as a numbered index edition (`VOL. 2026`).

## Design Read & Dials
Reading this as: an interactive year-in-review story app and developer yearbook for GitHub builders, in an editorial print-zine / archive-index visual language, dial `ENERGY 2 / RHYTHM 3 / MOTION 2`.

- **ENERGY 2:** Confident editorial scale (oversized serif year and streak numerals) grounded by generous warm paper whitespace.
- **RHYTHM 3:** Every story slide and overview section uses a distinct layout (split hero cover, full-bleed ledger metrics, contribution calendar strip, horizontal weighted language bars, ranked project index, stamp poster export).
- **MOTION 2:** Deliberate chapter cross-fade, subtle progress bar scrubbing, and bar fill reveal on slide mount. Zero endless pulses, zero floating loops. Honors `prefers-reduced-motion`.

## Palette (3 core neutrals + 1 accent)
### Light Mode (Paper Archive, default)
- Canvas: `#F4F1EA` (warm uncoated paper)
- Surface: `#FBF9F4` (cotton card sheet)
- Ink primary: `#171614` (charcoal ink, 16.03:1 on canvas)
- Ink secondary: `#524E46` (warm graphite, 7.34:1 on canvas)
- Hairline rule: `#D6CFC2` (subtle divider)
- Interactive border: `#8E8678` (3.19:1 on canvas, WCAG 1.4.11)
- Accent: `#B93818` (vermilion archive stamp, 5.11:1 on canvas, white text 5.77:1 on accent)

### Dark Mode (Darkroom Film)
- Canvas: `#141311` (matte film base)
- Surface: `#1E1C19` (warm charcoal)
- Ink primary: `#F3EFE6` (cream paper ink, 16.18:1 on canvas)
- Ink secondary: `#B5AEA0` (warm pewter, 8.42:1 on canvas)
- Hairline rule: `#322F29` (subtle divider)
- Interactive border: `#746D61` (3.63:1 on canvas, WCAG 1.4.11)
- Accent: `#EE724A` (warm vermilion, 6.31:1 on canvas, dark ink 6.31:1 on accent)

### Contribution Graph Semantics
Used exclusively inside the 53-week heatmap grid so developers instantly recognize it as GitHub activity:
- Light: `#E9E3D7`, `#B8CEB6`, `#73A576`, `#387846`, `#194B27`
- Dark: `#25231E`, `#1D3B26`, `#2C623B`, `#4A9859`, `#7BC883`

## Typography
- **Display (`Instrument Serif`):** Annual headlines, chapter titles, persona stamp, oversized focal metrics. Gives an editorial yearbook character distinct from generic tech sans templates.
- **UI & Body (`Plus Jakarta Sans`):** Clean humanist proportions that read smoothly in both Indonesian and English.
- **Data (`IBM Plex Mono`):** Tabular numerals for commit totals, streaks, percentages, repository slugs, and dates only. Never used for giant display headlines.

## Component Rules
- Radius scale: `2px` (heatmap cells, stamp tags), `6px` (buttons, inputs), `12px` (story deck frame). No uniform pill-everything UI.
- Elevation: flat `1px` keyline rules by default; single subtle frame shadow only on the downloadable poster preview card to separate it from the paper desk.
- Glassmorphism: none.
- Copy: zero em dashes, zero decorative emojis, zero marketing buzzwords, zero fake metrics.
