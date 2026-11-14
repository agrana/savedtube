# Mockup QA — learning-path throwaway

Date: 2026-11-14

## Gates that ran
| gate | result |
|---|---|
| `node .cursor/skills/auteur/scripts/slopscan.mjs design/mockups/learning-path.html` | **PASS** — 0 fails, 0 warns |
| Firefox headless screenshots 1440×900 + 390×844 | **RAN** — see `design/shots/` |
| Visual review of ready desktop + phone + empty | **RAN** (eyes on PNG) |
| Control exercise (state toggles + lesson click) | **manual via script** — state query params + click handler present |
| Contrast (approx L-based) | ink/paper ~8:1; muted/paper after darken ~4.5+ target |
| `prefers-reduced-motion` CSS | present (opacity/instant; no scroll choreography) |
| Playwright `shoot.mjs` / `motionqa` / `systemscan` / `refscout` / `moodboard` | **NOT RUN** — Playwright not installed |

## Findings fixed before pause
- Phone shell overflow (nav + account on one row) → stacked nav, hide account name & brand subtitle under 720px.
- Empty state still showed path chrome → hide `.path-head` in empty/loading/error.
- Muted ink L 0.48 was ~3.6:1 on paper → darkened to L 0.4.

## Live implementation (2026-11-14)
| gate | result |
|---|---|
| Playwright installed (`devDependency` + chromium) | done |
| `slopscan` on `src/` | PASS |
| `tsc --noEmit` | PASS |
| `npm test` | PASS (393) |
| `shoot.mjs http://127.0.0.1:3456` | 21 frames in `design/shots/live/` (public landing) |
| `systemscan` across authenticated routes | deferred — needs signed-in session (backlog) |

## Remaining notes
- Design-controls dashed box remains on the throwaway HTML mock only.
- YouTube thumbnail URLs in the throwaway mock are SAMPLE evidence only.
- Legal pages (`/privacy`, `/terms`) still use gray-50 prose styling; optional follow-up to align with paper tokens.

## Screenshot paths
- `design/shots/ready-1440.png`
- `design/shots/ready-390.png`
- `design/shots/empty-1440.png`
- `design/shots/error-1440.png`
- `design/shots/loading-1440.png`
