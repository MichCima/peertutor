export type ChartDay = { key: string; label: string; booked: number; open: number };

/**
 * Barre impilate in SVG puro: per ogni giorno, slot prenotati (blu) e ancora liberi (giallo).
 * Il grafico è decorativo per gli screen reader: gli stessi numeri sono nella tabella nascosta.
 */
export function WeekChart({ days }: { days: ChartDay[] }) {
  const max = Math.max(1, ...days.map((d) => d.booked + d.open));
  const W = 560;
  const H = 150;
  const band = W / days.length;
  const barW = Math.min(26, band * 0.6);
  const unit = (H - 8) / max;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full" role="img" aria-label="Slot prenotati e liberi nei prossimi 14 giorni">
        <line x1="0" y1={H} x2={W} y2={H} stroke="var(--color-line-strong)" strokeWidth="1" />
        {days.map((d, i) => {
          const x = i * band + (band - barW) / 2;
          const bookedH = d.booked * unit;
          const openH = d.open * unit;
          return (
            <g key={d.key}>
              {d.open > 0 && (
                <rect x={x} y={H - bookedH - openH} width={barW} height={openH - (d.booked > 0 ? 2 : 0)} rx="4" fill="var(--color-marker)">
                  <title>{`${d.label}: ${d.open} liber${d.open === 1 ? "o" : "i"}`}</title>
                </rect>
              )}
              {d.booked > 0 && (
                <rect x={x} y={H - bookedH} width={barW} height={bookedH} rx="4" fill="var(--color-primary)">
                  <title>{`${d.label}: ${d.booked} prenotat${d.booked === 1 ? "o" : "i"}`}</title>
                </rect>
              )}
              {d.booked + d.open === 0 && <rect x={x} y={H - 3} width={barW} height="3" rx="1.5" fill="var(--color-line)" />}
              <text x={x + barW / 2} y={H + 16} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-4 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm bg-primary" aria-hidden="true" /> Prenotati</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm bg-marker" aria-hidden="true" /> Ancora liberi</span>
      </figcaption>
      <table className="sr-only">
        <caption>Slot per giorno</caption>
        <thead><tr><th>Giorno</th><th>Prenotati</th><th>Liberi</th></tr></thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.key}><td>{d.label}</td><td>{d.booked}</td><td>{d.open}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
