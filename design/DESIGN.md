# DESIGN — SavedTube

> Component contract for the lit-studio system. Read before any visual edit.

## Identity
- **The one feeling:** calm Berlin-studio desk — clear next lesson, quiet structure
- **Signature / moment of care:** current lesson reads unmistakable on the path map (scale + accent-soft + primary Continue); stages stay compact background organization
- **Register:** system

## Tokens (verbatim from shipped CSS)
```css
:root {
  --paper: oklch(0.93 0.006 250);
  --paper-2: oklch(0.9 0.008 250);
  --ink: oklch(0.28 0.025 255);
  --ink-muted: oklch(0.4 0.022 255);
  --line: oklch(0.82 0.01 250);
  --accent: oklch(0.48 0.09 235);
  --accent-soft: oklch(0.92 0.03 235);
  --success: oklch(0.42 0.08 155);
  --danger: oklch(0.48 0.14 25);
  --danger-soft: oklch(0.94 0.03 25);
  --focus: oklch(0.55 0.12 235);
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-control: 140ms;
  --dur-emphasis: 180ms;
}
```

Tailwind theme mirrors these as `paper`, `paper-2`, `ink`, `ink-muted`, `line`, `accent`, `accent-soft`, `success`, `danger`, `danger-soft`, `focus`.

## Typography
- **Display:** Syne (`font-display`) — path goals, page titles, lesson titles where emphasized; tracking ≈ −0.03em to −0.04em
- **Text:** Source Sans 3 (`font-sans`) — UI, meta, body; measure ~65–75ch on prose
- **Numerals/mono:** none as chrome; avoid mono service labels
- Pairing: geometric display × humanist text (COMMIT-SHEET). No Inter.

## Color rules
- Commitment tier: **restrained** — accent ≤10% surface; YouTube stills supply chroma
- Roles: ink = primary text/actions; accent = current/focus; success = finished/practiced; danger = destructive/errors only
- Forbidden: near-black body, amber glow, purple→blue gradients, cream wellness paper, glassmorphism cards as default

## Motion vocabulary
1. Control hover/focus/press: 140ms ease-out; `transform` + `opacity` (+ color/border)
2. Current-lesson emphasis: ≤180ms opacity/scale(0.98→1)
- No scroll choreography. `prefers-reduced-motion` → near-instant / opacity-only
- Focus-visible: 2px `focus` ring, offset on paper

## Layout patterns
- Shell: sticky top bar — wordmark · Paths / New path / Playlists · account
- Grid break: vertical lesson spine (desktop + mobile); stages are compact headings above each group; lesson rows carry full title width (~560px desktop)
- Path list: typographic rows, not card grids
- Surfaces: `border-line` + white/paper panels; radius `rounded-md` / `rounded-lg` / `rounded-xl` only
- Buttons: primary (`bg-ink text-paper`) / ghost (`border-line`) / danger (`danger-soft`) — see `src/lib/studio-ui.ts`

## Copy voice
- Calm, concrete, present-tense. Buttons name the action (“Create a path”, “Continue lesson”).
- Banned: Revolutionize / Seamless / Effortless / Unleash / Elevate; mono uppercase kicker strips

## Project ban additions
- No new button or lesson-card painted variants without editing `design/SYSTEM-SHEET.md` first
- Do not reintroduce amber accents or dark `#080806` product chrome

## Rejected

| What was tried | Why it lost | What is there instead |
|---|---|---|
| Near-black + amber “focus mode” | Category/house tell; competed with video stills | Lit paper L≈0.93 + steel-blue accent |
| Equal-weight lesson cards + loud stage bands | “Where am I?” unclear | Quiet stages; current lesson amplified |
| Mono uppercase service labels | House tell / technical chrome noise | Source Sans semibold meta |
| Identical card grid for path list | Slop ban #5 | Typographic list rows |

## Editing protocol
1. Read this file fully before touching visuals.
2. New UI → reuse `studio-ui.ts` recipes + tokens; no new fonts/colors.
3. After edit: `node .cursor/skills/auteur/scripts/slopscan.mjs src` and re-shoot affected routes.
4. New component variant → update SYSTEM-SHEET + this file first.
5. Do not “fix” rows in Rejected without arguing here first.
