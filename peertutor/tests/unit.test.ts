import { describe, expect, it } from "vitest";
import { buildIcs, googleCalendarTemplateUrl } from "@/lib/calendar";
import { decrypt, encrypt, hashPassword, verifyPassword } from "@/lib/crypto";
import { formatEurShort, platformFeeCents, priceForDuration, tutorNetCents } from "@/lib/money";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";
import { createSessionToken, verifySessionToken } from "@/lib/session";
import { addDaysToDateKey, dateKey, formatTimeRange, romeToUtc } from "@/lib/time";

describe("orari Europe/Rome", () => {
  it("converte l'ora solare (UTC+1)", () => {
    expect(romeToUtc("2026-12-14", "16:00").toISOString()).toBe("2026-12-14T15:00:00.000Z");
  });
  it("converte l'ora legale (UTC+2)", () => {
    expect(romeToUtc("2026-07-01", "16:00").toISOString()).toBe("2026-07-01T14:00:00.000Z");
  });
  it("gestisce il giorno del cambio d'ora", () => {
    expect(romeToUtc("2026-03-29", "10:00").toISOString()).toBe("2026-03-29T08:00:00.000Z");
    expect(romeToUtc("2026-10-25", "10:00").toISOString()).toBe("2026-10-25T09:00:00.000Z");
  });
  it("mostra gli orari nel fuso di Roma, non in UTC", () => {
    const a = new Date("2026-12-14T15:00:00Z");
    expect(formatTimeRange(a, new Date("2026-12-14T16:30:00Z"))).toBe("16:00–17:30");
    expect(dateKey(new Date("2026-12-14T23:30:00Z"))).toBe("2026-12-15");
  });
  it("somma i giorni a cavallo del mese", () => {
    expect(addDaysToDateKey("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("prezzi e commissione", () => {
  it("applica il 12% e calcola il netto del tutor", () => {
    expect(platformFeeCents(1800, 12)).toBe(216);
    expect(tutorNetCents(1800, 216)).toBe(1584);
  });
  it("arrotonda al centesimo", () => {
    expect(platformFeeCents(1555, 12)).toBe(187);
  });
  it("calcola il prezzo dalla durata", () => {
    expect(priceForDuration(1800, 90)).toBe(2700);
  });
  it("formatta gli euro", () => {
    expect(formatEurShort(1800).replace(/\s/g, " ")).toBe("18 €");
  });
});

describe("sessione e crittografia", () => {
  it("accetta un token valido e rifiuta quelli manomessi o scaduti", () => {
    const token = createSessionToken("user-1");
    expect(verifySessionToken(token)).toBe("user-1");
    expect(verifySessionToken(token.slice(0, -2) + "xx")).toBeNull();
    expect(verifySessionToken("a.b")).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();
    const forged = Buffer.from(JSON.stringify({ uid: "admin", exp: Date.now() + 1e9 })).toString("base64url");
    expect(verifySessionToken(`${forged}.${token.split(".")[1]}`)).toBeNull();
    expect(verifySessionToken(token, Date.now() + 40 * 86_400_000)).toBeNull();
  });
  it("verifica le password con scrypt", async () => {
    const hash = await hashPassword("corretta-123");
    expect(await verifyPassword("corretta-123", hash)).toBe(true);
    expect(await verifyPassword("sbagliata", hash)).toBe(false);
    expect(await verifyPassword("qualsiasi", null)).toBe(false);
  });
  it("cifra e decifra il refresh token; rifiuta i dati alterati", () => {
    const secret = encrypt("refresh-token-google");
    expect(secret).not.toContain("refresh-token-google");
    expect(decrypt(secret)).toBe("refresh-token-google");
    expect(decrypt(secret.slice(0, -3) + "abc")).toBeNull();
  });
});

describe("rate limit", () => {
  it("blocca oltre la soglia e si azzera a fine finestra", () => {
    resetRateLimits();
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000, 0).ok).toBe(true);
    expect(rateLimit("k", 3, 1000, 10).ok).toBe(false);
    expect(rateLimit("k", 3, 1000, 1001).ok).toBe(true);
  });
});

describe("calendario", () => {
  const event = {
    uid: "abc",
    title: "Ripasso: Analisi 1, con Giulia",
    description: "Riga 1\nRiga 2",
    startsAt: new Date("2026-12-14T15:00:00Z"),
    endsAt: new Date("2026-12-14T16:00:00Z"),
  };
  it("genera un .ics valido", () => {
    const ics = buildIcs(event);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20261214T150000Z");
    expect(ics).toContain("DTEND:20261214T160000Z");
    expect(ics).toContain("SUMMARY:Ripasso: Analisi 1\\, con Giulia");
    expect(ics).toContain("DESCRIPTION:Riga 1\\nRiga 2");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("genera il link Google Calendar", () => {
    const url = new URL(googleCalendarTemplateUrl(event));
    expect(url.searchParams.get("dates")).toBe("20261214T150000Z/20261214T160000Z");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
  });
});
