/**
 * The mark: an É built from three bars, like boards stacked in a rack, its top corner cut as
 * the corner of a chip is, with the acute accent in the signal colour. `opening` replays the
 * bars sliding into place, for the first screen. Colours come from globals.css.
 */
export function Logo({ size = 28, opening = false }: { size?: number | string; opening?: boolean }) {
  return (
    <svg className={opening ? 'mark mark-opening' : 'mark'} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path className="mark-bar" d="M8 12L12 8H24V12Z" />
      <rect className="mark-bar" x="8" y="12" width="4" height="16" />
      <rect className="mark-bar" x="8" y="16" width="13" height="4" />
      <rect className="mark-bar" x="8" y="24" width="16" height="4" />
      <path className="mark-accent" d="M16 5.2L20.4 1.2H25L20.6 5.2Z" />
    </svg>
  );
}

/** The name written with the mark as its first letter: É + pure. Sized by the font around it. */
export function Wordmark({ opening = false }: { opening?: boolean }) {
  return (
    <span className="wordmark" role="img" aria-label="Épure">
      <Logo size="1.15em" opening={opening} />
      <span aria-hidden="true">pure</span>
    </span>
  );
}
