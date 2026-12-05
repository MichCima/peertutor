import Link from "next/link";

/** Marchio: la "R" su inchiostro blu, sottolineata dall'evidenziatore. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#1f2a6b" />
      <rect x="12" y="44" width="40" height="9" rx="2" fill="#ffd84d" />
      <path
        d="M21 48V15h13.5c7 0 11.5 4.2 11.5 10.4 0 4.8-2.7 8.3-7.2 9.7L47 48h-8l-7.2-11.8H28V48zm7-17.8h5.8c3.2 0 5.1-1.8 5.1-4.6s-1.9-4.5-5.1-4.5H28z"
        fill="#fff"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2" aria-label="Ripasso — home">
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight text-ink">Ripasso</span>
    </Link>
  );
}
