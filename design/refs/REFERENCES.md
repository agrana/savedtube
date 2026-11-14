# REFERENCES — SavedTube system redesign

Bounded product-UI recon (system register). Full `refscout.mjs` / `moodboard.mjs` runs need Playwright + Chromium — **not installed** in this repo yet; proposed before install. Manual notes below feed the commit-sheet.

## Recon status
| leg | status |
|---|---|
| `refscout.mjs` | skipped — Playwright not in `package.json`; propose `npm i -D playwright` + `npx playwright install chromium` before QA gates |
| `moodboard.mjs` | skipped — same dependency |
| Manual product references | filled |

## Product references (mechanics, not skins)

### Linear (app.linear.app) — density & quiet chrome
- **steal:** One dense primary surface; chrome stays thin; current item reads by weight and a thin accent edge, not by card chrome everywhere.

### Arc / browser sidebars — progressive hierarchy
- **steal:** Secondary structure (spaces/folders) stays visually quieter than the active document — maps to stages-as-background vs lessons-as-foreground.

### Notion learning / docs apps — typographic lists
- **steal:** Prefer typographic rows over icon+title+blurb card grids for inventories (paths list, lesson spine).

### studio hint (studio-hint.com) — Berlin product posture
- **steal:** Expert-software calm: generous margin, restrained accent, product UI that feels industrial rather than playful EdTech.

### Current SavedTube (anti-reference)
- Dark `#080806` + amber pills + Inter + stage bands competing with lessons.
- **steal (negative):** Do not carry amber glow, mono uppercase stage chrome, or equal-weight lesson cards into the redesign.

## Commit-sheet feed
- Reflex (6a) = dark amber study app (current + category).  
- Steal for mockup = Linear quiet current-item + Arc hierarchy (stages quiet) + Berlin lit paper.

## Licence
No downloaded assets in this slice. Mockup uses placeholder rectangles + clearly labeled SAMPLE titles; optional YouTube thumbnail URLs are public CDN previews used only as design evidence in a local throwaway file.
