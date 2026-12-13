/** Shared class recipes so Hero, HoverPreview and DetailModal stay consistent. */

const buttonBase =
  'inline-flex items-center justify-center gap-2 rounded-[4px] font-semibold no-underline transition-[filter,background-color,opacity] duration-200 disabled:pointer-events-none disabled:opacity-50'

/** Filled accent button for the primary action (Play). */
export const primaryButton = `${buttonBase} bg-[var(--brand)] text-[var(--brand-ink)] hover:brightness-110 active:brightness-95`

/** Translucent grey button that sits over artwork (More Info). */
export const translucentButton = `${buttonBase} bg-[rgba(109,109,110,0.7)] text-white hover:bg-[rgba(109,109,110,0.45)]`

/** Round outlined icon button (add to list, like, more info). */
export const roundButton =
  'inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white/50 bg-[rgba(42,42,42,0.6)] text-white transition-colors duration-200 hover:border-white hover:bg-white/10 disabled:pointer-events-none disabled:opacity-50'

/** Page heading on screens without a hero. */
export const pageTitle =
  'm-0 text-[clamp(1.75rem,3vw,2.75rem)] font-bold leading-tight tracking-[-0.02em] text-white'

/** Section heading inside pages and the detail modal. */
export const sectionTitle = 'm-0 text-xl font-bold leading-tight text-white sm:text-2xl'

/** Dark native select used for filters and the season picker. */
export const selectField =
  'min-h-10 rounded-[4px] border border-white/35 bg-[#1b1b1b] px-3 py-1.5 text-sm font-medium text-white transition-colors duration-200 hover:border-white'

/** Plain text link in the accent colour. */
export const textLink =
  'rounded-sm font-medium text-[var(--brand)] underline-offset-4 hover:underline'

/** Round filled icon button for Play inside compact surfaces. */
export const roundPlayButton =
  'inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-[var(--brand-ink)] no-underline transition-[filter] duration-200 hover:brightness-110'
