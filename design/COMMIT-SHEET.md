# COMMIT-SHEET — SavedTube (system redesign)

> Seven decisions before production markup. Discovery/mockup slice.

## 1. Peak / Signature
**Moment of care (system — no wow peak):** the current lesson on the path map — oversized video still, one primary “Continue” action, stage bands stay compact and quiet so “where am I?” is answered without a tour.

## 2. Color
- **Primary ink:** `oklch(0.28 0.025 255)` cool studio charcoal  
- **Muted ink:** `oklch(0.4 0.022 255)` (kept dark enough for ≥4.5:1 on paper)  
- **Accent (current / focus):** `oklch(0.48 0.09 235)` restrained steel-blue (≤10% surface)  
- **Success:** `oklch(0.42 0.08 155)` muted green for finished/practiced only  
- **Tier:** restrained  
- **Why not lavender / cream / category reflex:** EdTech defaults to purple gradients or cozy cream paper; SavedTube is a working studio, not a wellness app. Cool neutrals leave chroma for YouTube stills.  
- **Background lightness:** target mean **L ≈ 0.93** — daylit desk paper (`oklch(0.93 0.006 250)`), not near-black “premium.” Drama comes from type scale and the current lesson still, not from a dark void.

## 3. Type
- **Display:** Syne (architectural geometric) for path goals and section titles  
- **Text:** Source Sans 3 (humanist utilitarian UI)  
- **Axis:** geometric display × open humanist text  
- **Why not Inter:** Inter is the current live stack and the 2024–26 AI default; Syne gives Berlin-studio structure; Source Sans keeps dense lesson metadata readable without mono chrome.

## 4. Grid break
Asymmetric **stage rail + lesson spine**: a narrow left column of compact stage labels; the main column stacks lesson rows where the **current** lesson breaks scale (larger still, pulls into the margin) while completed/upcoming stay quieter. Not a symmetric card grid.

## 5. Motion budget
App-scale only — no scroll choreography:
1. Control transitions 120–160ms ease-out (`opacity`, `transform` only)  
2. Current-lesson emphasis: 180ms opacity/scale(0.98→1) on state change  
Nothing else. `prefers-reduced-motion`: shorten to opacity-only / instant.

## 6. Reflex check
a) **Category first-order:** dark “focus mode” + amber glow + Inter + identical lesson cards in a grid (matches current SavedTube / many AI study apps).  
b) **Second-order (avoiding a):** cream paper + terracotta + soft serif “calm learning journal.”  
c) **Deviation:** cool lit paper + steel-blue restraint + Syne/Source Sans; lessons (not stages) carry hierarchy; video stills supply warmth instead of a brand orange.

## 7. House tells broken
1. **Near-black by default** → lit paper L ≈ 0.93  
2. **Amber / acid accent** → steel-blue current/focus; no amber glow  
3. **Mono service labels** → stage labels in Source Sans, not mono corners  
(Optional keep: quiet top shell with wordmark left / actions right — justified for a daily app shell, not a marketing hero status bar.)
