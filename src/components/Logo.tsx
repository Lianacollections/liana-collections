/*
 * Liana Collections logo, redrawn from her TikTok profile picture: a black circle with a white "L",
 * and the name stacked beside it ("Liana" heavy, "Collections" lighter underneath), all in black.
 * The mark is vector, so it stays sharp at any size. If she has the original logo file, swap the
 * mark's shapes for it here and in public/brand/.
 */

/** The round "L" mark on its own (also the site icon). */
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="50" fill="#14141F" />
      {/* The L: a tall stem, and its foot as a separate square block */}
      <rect x="33" y="22" width="17" height="56" rx="2.5" fill="#fff" />
      <rect x="54" y="61" width="17" height="17" rx="2.5" fill="#fff" />
    </svg>
  );
}

/** Mark and name together, for the header. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className={compact ? 'h-8 w-8' : 'h-9 w-9 md:h-10 md:w-10'} />
      <span className="flex flex-col leading-none text-ink">
        <span className={`font-extrabold tracking-[-0.03em] ${compact ? 'text-[17px]' : 'text-[19px] md:text-[21px]'}`}>Liana</span>
        <span className={`mt-[3px] font-semibold tracking-[-0.01em] ${compact ? 'text-[11px]' : 'text-[12px] md:text-[13px]'}`}>Collections</span>
      </span>
    </span>
  );
}
