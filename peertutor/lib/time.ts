/** Tutto è salvato in UTC; l'interfaccia mostra e accetta orari Europe/Rome. */
export const APP_TZ = "Europe/Rome";

const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("it-IT", { timeZone: APP_TZ, ...opts });

const dayFmt = fmt({ weekday: "long", day: "numeric", month: "long" });
const dayShortFmt = fmt({ weekday: "short", day: "numeric", month: "short" });
const timeFmt = fmt({ hour: "2-digit", minute: "2-digit" });
const dateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const monthFmt = fmt({ month: "short" });

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Lunedì 14 dicembre" */
export const formatDay = (d: Date) => capitalize(dayFmt.format(d));
/** "lun 14 dic" */
export const formatDayShort = (d: Date) => dayShortFmt.format(d);
/** "16:00" */
export const formatTime = (d: Date) => timeFmt.format(d);
/** "16:00–17:00" */
export const formatTimeRange = (a: Date, b: Date) =>
  `${formatTime(a)}–${formatTime(b)}`;
/** "Lunedì 14 dicembre, 16:00–17:00" */
export const formatSlot = (a: Date, b: Date) =>
  `${formatDay(a)}, ${formatTimeRange(a, b)}`;
/** "2026-12-14" nel fuso di Roma: utile per raggruppare per giorno. */
export const dateKey = (d: Date) => dateKeyFmt.format(d);
export const formatMonthShort = (d: Date) => monthFmt.format(d);

export function durationMinutes(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 60_000);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Offset (ms) di Europe/Rome rispetto a UTC nell'istante dato. */
function tzOffsetMs(instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(instant);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Converte data ("2026-12-14") e ora ("16:00") espresse in Europe/Rome
 * nell'istante UTC corrispondente (gestisce ora legale/solare).
 */
export function romeToUtc(date: string, time: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const naive = Date.UTC(y, mo - 1, d, h, mi, 0);
  // Due passate: la prima stima l'offset, la seconda lo corregge a cavallo del cambio d'ora.
  let utc = naive - tzOffsetMs(new Date(naive));
  utc = naive - tzOffsetMs(new Date(utc));
  return new Date(utc);
}

/** Aggiunge giorni di calendario a una data "YYYY-MM-DD". */
export function addDaysToDateKey(date: string, days: number): string {
  const [y, mo, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, mo - 1, d + days));
  return next.toISOString().slice(0, 10);
}

/** "tra 3 ore", "tra 2 giorni", "tra 20 minuti". */
export function formatRelative(target: Date, now: Date = new Date()): string {
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60_000);
  if (diffMin <= 0) return "adesso";
  if (diffMin < 60) return `tra ${diffMin} minut${diffMin === 1 ? "o" : "i"}`;
  const hours = Math.round(diffMin / 60);
  if (hours < 24) return `tra ${hours} or${hours === 1 ? "a" : "e"}`;
  const days = Math.round(hours / 24);
  return `tra ${days} giorn${days === 1 ? "o" : "i"}`;
}
