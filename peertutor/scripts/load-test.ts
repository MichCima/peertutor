/**
 * Test di concorrenza anti double-booking — `npm run test:concurrency`
 *
 * Solo HTTP, quindi gira sia in locale sia contro il deploy:
 *   BASE_URL=https://tuo-deploy.vercel.app npm run test:concurrency
 *
 * 1. entra come tutor demo e crea uno slot nuovo;
 * 2. prepara 20 client: 10 studenti appena registrati (sessioni diverse),
 *    5 con la sessione dello studente demo, 5 senza alcuna sessione;
 * 3. lancia 20 POST /api/bookings in parallelo sullo STESSO slot;
 * 4. esce con codice 1 se i successi non sono esattamente 1, se c'è un 5xx
 *    o se i rifiuti non sono 409 SLOT_ALREADY_TAKEN.
 *
 * Richiede DEMO_MODE=true sul server e `npm run db:seed` eseguito.
 */
const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PARALLEL = Number(process.env.PARALLEL ?? 20);
const ROUNDS = Number(process.env.ROUNDS ?? 1);

type Json = Record<string, unknown>;

async function call(
  path: string,
  init: { method?: string; body?: Json; cookie?: string } = {},
): Promise<{ status: number; json: Json; cookie?: string }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "content-type": "application/json",
      ...(init.cookie ? { cookie: init.cookie } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let json: Json = {};
  try {
    json = JSON.parse(text) as Json;
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  const cookie = res.headers.getSetCookie?.()[0]?.split(";")[0];
  return { status: res.status, json, cookie };
}

function fail(message: string): never {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

async function demoLogin(role: "tutor" | "student"): Promise<string> {
  const res = await call("/api/auth/demo", { method: "POST", body: { role } });
  if (res.status !== 200 || !res.cookie) {
    fail(
      `Accesso demo (${role}) fallito: HTTP ${res.status} ${JSON.stringify(res.json)}\n` +
        "  Serve DEMO_MODE=true sul server e `npm run db:seed`.",
    );
  }
  return res.cookie;
}

async function round(n: number, tutorCookie: string, studentCookies: Array<string | undefined>) {
  // Slot lontano nel futuro e a un orario casuale, per non sovrapporsi agli slot reali del tutor.
  const start = new Date(Date.now() + (60 + Math.floor(Math.random() * 300)) * 86_400_000);
  start.setUTCHours(2, Math.floor(Math.random() * 12) * 5, 0, 0);
  const end = new Date(start.getTime() + 30 * 60_000);
  const created = await call("/api/slots", {
    method: "POST",
    cookie: tutorCookie,
    body: { startsAt: start.toISOString(), endsAt: end.toISOString(), priceCents: 1500 },
  });
  const slotId = (created.json.slot as { id?: string } | undefined)?.id;
  if (created.status !== 201 || !slotId) {
    fail(`Creazione slot fallita: HTTP ${created.status} ${JSON.stringify(created.json)}`);
  }

  const startedAt = performance.now();
  const results = await Promise.all(
    studentCookies.map((cookie) =>
      call("/api/bookings", { method: "POST", cookie, body: { slotId } }),
    ),
  );
  const elapsed = Math.round(performance.now() - startedAt);

  const byStatus = new Map<number, number>();
  for (const r of results) byStatus.set(r.status, (byStatus.get(r.status) ?? 0) + 1);
  const success = results.filter((r) => r.status >= 200 && r.status < 300);
  const conflicts = results.filter(
    (r) => r.status === 409 && r.json.error === "SLOT_ALREADY_TAKEN",
  );
  const serverErrors = results.filter((r) => r.status >= 500);
  const other = results.length - success.length - conflicts.length - serverErrors.length;

  console.log(
    `Round ${n}: ${results.length} richieste parallele in ${elapsed} ms → ` +
      `${success.length} × 2xx, ${conflicts.length} × 409 SLOT_ALREADY_TAKEN, ` +
      `${serverErrors.length} × 5xx, ${other} altro  ` +
      `[${[...byStatus].map(([s, c]) => `${s}:${c}`).join(" ")}]`,
  );

  // Pulizia: annulla la prenotazione vincente e ritira lo slot di test.
  const winner = success[0];
  const bookingId = (winner?.json.booking as { id?: string } | undefined)?.id;
  if (bookingId) {
    const winnerCookie = studentCookies[results.indexOf(winner)] ?? studentCookies.find(Boolean);
    const cancel = await call(`/api/bookings/${bookingId}/cancel`, {
      method: "POST",
      cookie: winnerCookie ?? (await demoLogin("student")),
    });
    if (cancel.status === 200) {
      await call(`/api/slots/${slotId}`, { method: "DELETE", cookie: tutorCookie });
    }
  }

  if (serverErrors.length > 0) {
    fail(`${serverErrors.length} richieste hanno prodotto un 5xx: ${JSON.stringify(serverErrors[0].json)}`);
  }
  if (success.length !== 1) {
    fail(`Attesa ESATTAMENTE 1 prenotazione riuscita, ottenute ${success.length}.`);
  }
  if (conflicts.length !== results.length - 1) {
    const odd = results.find((r) => r !== winner && !conflicts.includes(r));
    fail(`Le richieste perdenti devono essere tutte 409 SLOT_ALREADY_TAKEN. Esempio anomalo: HTTP ${odd?.status} ${JSON.stringify(odd?.json)}`);
  }
}

async function main() {
  console.log(`Test di concorrenza su ${BASE_URL} — ${PARALLEL} richieste parallele × ${ROUNDS} round\n`);

  const tutorCookie = await demoLogin("tutor");
  const demoStudentCookie = await demoLogin("student");

  const freshStudents = Math.min(10, Math.floor(PARALLEL / 2));
  const run = Date.now().toString(36);
  const cookies: Array<string | undefined> = [];
  for (let i = 0; i < freshStudents; i++) {
    const res = await call("/api/auth/register", {
      method: "POST",
      body: {
        name: `Load Test ${i + 1}`,
        email: `loadtest-${run}-${i}@example.com`,
        password: `pw-${run}-${Math.random().toString(36).slice(2)}`,
      },
    });
    // Se la registrazione è limitata (429) ripieghiamo sullo studente demo.
    cookies.push(res.status === 201 && res.cookie ? res.cookie : demoStudentCookie);
  }
  while (cookies.length < PARALLEL) {
    // Metà dei restanti con sessione demo, metà senza sessione (fallback DEMO_MODE).
    cookies.push(cookies.length % 2 === 0 ? demoStudentCookie : undefined);
  }

  for (let n = 1; n <= ROUNDS; n++) await round(n, tutorCookie, cookies);

  console.log("\n✓ Nessun double-booking: una sola prenotazione per slot, zero 5xx.");
}

main().catch((err) => {
  console.error("Errore inatteso nel load test:", err);
  process.exit(1);
});
