/** Shared lit-studio class recipes from design/COMMIT-SHEET.md */

export const studioFocus =
  'studio-focus outline-none transition motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-focus/80 focus-visible:ring-offset-2 focus-visible:ring-offset-paper';

export const btnPrimary = `${studioFocus} inline-flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:cursor-not-allowed disabled:bg-paper-2 disabled:text-ink-muted`;

export const btnGhost = `${studioFocus} inline-flex items-center justify-center gap-2 rounded-md border border-line bg-transparent px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper-2 disabled:cursor-not-allowed disabled:text-ink-muted`;

export const btnDanger = `${studioFocus} inline-flex items-center justify-center gap-2 rounded-md border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger-soft/80 disabled:cursor-not-allowed disabled:opacity-60`;

export const surfacePanel =
  'rounded-lg border border-line bg-white/70 text-ink shadow-[0_18px_40px_-28px_oklch(0.35_0.04_255_/_0.35)]';

export const statusError =
  'rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger';

export const statusInfo =
  'rounded-lg border border-accent/25 bg-accent-soft px-4 py-3 text-sm text-ink';

export const inputField = `${studioFocus} mt-2 w-full rounded-md border border-line bg-white px-4 py-3 text-sm text-ink placeholder:text-ink-muted/80 focus:border-accent`;
