const PALETTE = [
  ["#1f2a6b", "#ffffff"],
  ["#ffd84d", "#171c3a"],
  ["#17693f", "#ffffff"],
  ["#8a2f5b", "#ffffff"],
  ["#0f5c73", "#ffffff"],
  ["#b4541a", "#ffffff"],
] as const;

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

/** Avatar con iniziali e colore deterministico dal nome (nessuna immagine da caricare). */
export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const [bg, fg] = PALETTE[hash % PALETTE.length];
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold"
      style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.38 }}
    >
      {initialsOf(name)}
    </span>
  );
}
