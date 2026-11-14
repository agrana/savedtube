# SYSTEM-SHEET — SavedTube

> Filled BEFORE any markup. Discovery slice only — live routes unchanged.

## Product
- **What it does:** Turns a learning goal into an ordered path of YouTube lessons with progress, practice, and spaced recall.
- **Who uses it, how often:** Solo learners returning several times a week; daily-tool restraint (coherence over personality).
- **Stack / where the markup lands:** Next.js 15 App Router + React 19 + Tailwind 4 + NextAuth (Google). Design layer only in this slice; production routes stay as-is until owner approval.
- **The moment of care:** On the path map, the **current lesson** is unmistakable — large video still, clear “watch next” action, stages stay quiet background organization. Empty path list tells the learner exactly one next step.

## Route map

| route | job (one line) | layout family | in the shell? | traffic | status |
|---|---|---|---|---|---|
| `/` | Public marketing + demo path for signed-out; owned-paths home when signed in | marketing / studio-home | yes | high | existing |
| `/paths` | List owned learning paths + due reviews | studio-home | yes | high | existing |
| `/paths/new` | Create (or regenerate) a path from goal + preferences | form-canvas | yes | medium | existing |
| `/paths/[pathId]` | Inspect path, map, research status, edit/activate, dismissals, quizzes | path-studio | yes | high | existing |
| `/watch/[videoId]` | Focused watch + practice intervals + path resume context | watch-focus | minimal chrome | high | existing |
| `/dashboard` | YouTube playlist browser (legacy supporting surface) | library-grid | yes | low | existing |
| `/p/[playlistId]` | Single playlist editor / practice | playlist-detail | yes | low | existing |
| `/privacy` | Privacy policy | legal-prose | footer only | low | existing |
| `/terms` | Terms of service | legal-prose | footer only | low | existing |

**Existing vs proposed (behavior):** This slice does **not** change auth, APIs, research, dismissal, playback, or progress semantics. Proposed changes are visual/system only unless listed under “Proposed behavior (deferred).”

**Proposed behavior (deferred — not in mockup scope):**
- Unify `/` signed-in and `/paths` into one studio-home shell pattern (same chrome, same density).
- Demote `/dashboard` playlist chrome visually so path studio remains primary.
- No schema/API changes.

**The shell**
- structure: top bar — wordmark left · primary nav (Paths / New path) · account + sign-out right; page frame `max-width` ~72rem with generous outer margin; footer legal links only.
- collapses to (mobile): wordmark + overflow menu; path map becomes a vertical lesson spine (stages as compact labels above each group).
- current-route indicator: text weight + underline offset on nav link (`aria-current="page"`); no status-bar live dot.

**Build order** (by traffic, after approval)
1. Tokens + shell
2. `/paths/[pathId]` path studio (map + states) — sets lesson/stage language
3. `/watch/[videoId]` watch-focus
4. `/` + `/paths` studio-home
5. `/paths/new` form-canvas
6. `/dashboard`, `/p/[playlistId]`, legal

## Component inventory

| component | variants (name them all) | budget | where used |
|---|---|---|---|
| button | primary / ghost / danger | 3 | shell, forms, path actions |
| link-nav | default / current | 2 | shell |
| text-input | default | 1 | path create, search |
| select | default | 1 | learning preferences |
| lesson-card | available / current / finished / practiced | 4 | path map (painted signatures; states also hooked) |
| stage-label | quiet / current-band | 2 | path map background organization |
| status-banner | info / error / success | 3 | research, auth, save feedback |
| icon-button | ghost | 1 | dismiss, overflow |

**Non-control components**

| component | variants | where used |
|---|---|---|
| status pill | idle / researching / failed / ready | path list + detail |
| skeleton block | text / media | loading |
| video still | default / dimmed (unavailable) | lesson cards, watch |
| empty panel | with single CTA | paths list, map without revision |

**Rule:** a variant not on this list does not get built. Edit this file first.

## State matrix

| component | default | hover | focus-visible | active | disabled | loading | empty | error | selected |
|---|---|---|---|---|---|---|---|---|---|
| button | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | n/a | n/a | n/a |
| link-nav | ✓ | ✓ | ✓ | n/a | n/a | n/a | n/a | n/a | current |
| text-input | ✓ | ✓ | ✓ | n/a | ✓ | n/a | n/a | ✓ | n/a |
| select | ✓ | ✓ | ✓ | n/a | ✓ | n/a | n/a | ✓ | n/a |
| lesson-card | ✓ | ✓ | ✓ | ✓ | unavailable→disabled | n/a | n/a | n/a | current |
| stage-label | ✓ | n/a | ✓ (if focusable) | n/a | n/a | n/a | n/a | n/a | current-band |
| status-banner | ✓ | n/a | n/a | n/a | n/a | n/a | n/a | ✓ | n/a |
| icon-button | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | n/a | n/a | n/a |

| state | what it dims | measured contrast after dimming |
|---|---|---|
| disabled / unavailable | lesson title + still overlay | body ink on paper ≥4.5:1; overlay text stays ≥4.5:1 (no opacity-only mute) |
| finished | still desaturates slightly | title remains full ink; checkmark uses success ink ≥3:1 |

**How each state is reachable (mockup):**
- mechanism: query params on the throwaway HTML (`?state=empty|loading|error|ready`) plus in-page toggles; works without JS for `?state=` via CSS `:target` / documented static variants where noted.
- URLs:
  - `design/mockups/learning-path.html?state=ready` (default)
  - `design/mockups/learning-path.html?state=empty`
  - `design/mockups/learning-path.html?state=loading`
  - `design/mockups/learning-path.html?state=error`

| screen | empty state says | the one action that fills it |
|---|---|---|
| Paths list | “No learning paths yet. Start from a goal.” | Create a path |
| Path detail (no revision) | “This goal is saved. Research a video sequence when you are ready.” | Research path |
| Path map (research failed) | Research error copy + “Your saved goal is intact.” | Retry research |
| Watch (missing video) | “This lesson is unavailable.” | Back to path |

## Density
- **Tables:** none on primary path surfaces; path list is a typographic list, not a card grid.
- **charts:** n/a
- **What gets truncated:** lesson titles at 2 lines with full title in `title` / focus announcement; stage titles single line ellipsis, full on focus.

## Gate checklist
- [x] every route has a one-line job and a layout family
- [x] the shell is described, including its mobile collapse and its current-route indicator
- [x] every component has a named, justified variant count
- [x] every interactive component's `focus-visible` is designed (mockup implements ring)
- [x] empty / loading / error are written as real copy
- [x] build order is by traffic
- [x] no peak — moment of care is current-lesson clarity only
