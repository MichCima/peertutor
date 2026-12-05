import { env } from "@/lib/env";

const eur = new Intl.NumberFormat("it-IT", {
  style: "currency",
  currency: "EUR",
});
const eurCompact = new Intl.NumberFormat("it-IT", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

/** 1800 → "18,00 €" */
export function formatEur(cents: number): string {
  return eur.format(cents / 100);
}

/** 1800 → "18 €"; 1850 → "18,50 €" */
export function formatEurShort(cents: number): string {
  return cents % 100 === 0 ? eurCompact.format(cents / 100) : eur.format(cents / 100);
}

/** Commissione di piattaforma (default 12%), arrotondata al centesimo. */
export function platformFeeCents(
  amountCents: number,
  percent: number = env.platformFeePercent,
): number {
  return Math.round((amountCents * percent) / 100);
}

/** Quanto incassa il tutor al netto della commissione. */
export function tutorNetCents(amountCents: number, feeCents: number): number {
  return amountCents - feeCents;
}

/** Prezzo di uno slot dalla tariffa oraria e dalla durata. */
export function priceForDuration(hourlyRateCents: number, minutes: number): number {
  return Math.round((hourlyRateCents * minutes) / 60);
}
