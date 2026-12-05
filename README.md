# Ripasso

**Prepara l'esame con chi l'ha appena passato.** Piattaforma di tutoring peer-to-peer tra studenti
universitari: il tutor pubblica i suoi slot, lo studente prenota e paga, conferma e promemoria
arrivano in automatico.

Progetto per JESAP Hackathon 2026. Nome di lavoro del repo: `peertutor` (il brand è *Ripasso*, vedi
[`docs/BRAND.md`](docs/BRAND.md)).

| Cosa | Dove |
|---|---|
| App Next.js | [`peertutor/`](peertutor/) |
| Passi di deploy | [`DEPLOY_CHECKLIST.md`](DEPLOY_CHECKLIST.md) |
| Brand, go-to-market, pitch | [`docs/`](docs/) |
| Log attività del team | [`docs/ACTIVITY_LOG.md`](docs/ACTIVITY_LOG.md) |

## Setup in locale (8 comandi)

Serve Node 22+ e un Postgres (locale, Neon o Supabase).

```bash
cd peertutor
npm install
cp .env.example .env.local        # poi imposta almeno DATABASE_URL e AUTH_SECRET
npm run db:migrate
npm run db:seed
npm run dev                       # http://localhost:3000
npm test                          # richiede TEST_DATABASE_URL (un DB separato, viene svuotato)
npm run test:concurrency          # con l'app avviata e DEMO_MODE=true
```

Senza chiavi Stripe e con `DEMO_MODE=true` l'app usa un **checkout simulato dichiarato** (pagina
`/pay/mock/…`), così tutto il flusso è provabile subito. Con `STRIPE_SECRET_KEY` si passa a
Stripe Checkout vero in test mode (carta `4242 4242 4242 4242`, rifiutata `4000 0000 0000 0002`).

Webhook Stripe in locale:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript strict · Postgres + Drizzle ORM ·
Stripe Checkout + webhook · Tailwind 4 · Vitest · bot Telegram e Google Calendar via `fetch`
(nessun SDK) · Vercel Cron.

## Come è garantito che non esista double-booking

La fonte di verità è **Postgres**, non Redis né la memoria dell'app. `POST /api/bookings`
esegue una sola transazione ([`peertutor/lib/bookings.ts`](peertutor/lib/bookings.ts)):

1. `UPDATE slots SET status='held', held_until=now()+35min WHERE id=$1 AND (status='open' OR hold
   scaduto) RETURNING *` — l'UPDATE prende il lock di riga: di N richieste concorrenti una trova lo
   slot libero, le altre attendono il commit, rivalutano il `WHERE` e ottengono 0 righe → **409
   `SLOT_ALREADY_TAKEN`**.
2. `INSERT` della prenotazione `pending_payment`.
3. Rete di sicurezza: indice unico parziale `bookings(slot_id) WHERE status IN
   ('pending_payment','confirmed')`. Una violazione (`23505`) viene mappata su 409, mai su 500.

In più un vincolo `EXCLUDE USING gist` impedisce a un tutor di pubblicare slot sovrapposti.

Verifica: `npm run test:concurrency` lancia 20 `POST` paralleli sullo stesso slot (10 studenti
diversi, 5 con la stessa sessione, 5 senza sessione) ed esce con errore se i successi non sono
esattamente 1 o se compare un 5xx. Lo stesso scenario è coperto da Vitest sul DB reale.

```
Round 1: 20 richieste parallele in 171 ms → 1 × 2xx, 19 × 409 SLOT_ALREADY_TAKEN, 0 × 5xx
```

## Flusso di pagamento

```
Prenota ──► slot "held" 35 min + booking pending ──► Stripe Checkout (scade a 31 min)
   webhook checkout.session.completed ──► booking confirmed + slot booked ──► notifiche + calendario
   webhook checkout.session.expired / hold scaduto ──► booking expired + slot di nuovo open
   pagamento arrivato tardi e slot ormai di un altro ──► rimborso automatico + avviso
```

- **Webhook idempotente**: l'`event.id` è inserito in `stripe_events` nella *stessa transazione*
  che applica l'effetto; un duplicato non fa nulla. Le notifiche partono solo sulla transizione
  reale `pending → confirmed`, quindi nemmeno due eventi diversi producono doppi messaggi.
- **Firma** verificata sul raw body (`400 INVALID_SIGNATURE`).
- La pagina di successo verifica la sessione direttamente con Stripe se il webhook è in ritardo
  (stessa funzione idempotente), quindi la demo non dipende dalla latenza del webhook.
- Carta rifiutata o pagamento annullato: lo slot resta riservato e si può riprovare.

## API principali

| Metodo e path | Descrizione |
|---|---|
| `POST /api/bookings` `{ slotId }` | 201 con `checkoutUrl`, oppure 409 `SLOT_ALREADY_TAKEN` |
| `GET /api/slots?tutorId=&from=&to=` | Slot aperti (pubblico) |
| `POST /api/slots` | Crea slot (tutor). `{date,startTime,endTime,repeatWeeks}` o `{startsAt,endsAt}` ISO |
| `DELETE /api/slots/:id` | Ritira uno slot libero (solo proprietario) |
| `POST /api/bookings/:id/checkout` · `/cancel` | Riprova pagamento · annulla (rimborso se pagata) |
| `GET /api/bookings/:id/ics` | Evento `.ics` |
| `POST /api/stripe/webhook` · `/api/telegram/webhook` | Webhook |
| `GET /api/cron/reminders` | Promemoria 24h/1h + rilascio hold (`Authorization: Bearer $CRON_SECRET`) |
| `GET /api/health` | Stato DB e integrazioni attive |

Errori sempre nel formato `{ "error": "CODICE", "message": "testo in italiano" }`.

## Decisioni prese (e perché)

- **Auth custom con cookie firmato** (HMAC-SHA256, password con scrypt) invece di Auth.js: zero
  dipendenze da provider email, niente magic link che in demo live può non arrivare. Un solo
  account fa sia lo studente sia il tutor.
- **`DEMO_MODE=true`** abilita: pulsanti di accesso demo, checkout simulato se manca Stripe, e
  l'attribuzione allo *studente demo* delle `POST /api/bookings` senza sessione (così un test di
  carico esterno non autenticato funziona). In produzione reale va tenuto `false`.
- **Hold di 35 minuti**: Stripe impone almeno 30 minuti di vita alla Checkout Session; la sessione
  scade a 31 minuti, quindi muore sempre prima che lo slot torni libero.
- **Redis non usato**: la correttezza poggia sul DB. Il rate limiting è in memoria per istanza
  (best effort); con più traffico va spostato su Upstash.
- **Cache Components lasciato attivo**: ogni pagina con dati personali o di disponibilità legge a
  request time dentro `<Suspense>`; nessuna query viene eseguita in fase di build.
- **Commissione 12%** registrata su ogni prenotazione (`platform_fee_cents`,
  `PLATFORM_FEE_PERCENT`). L'incasso va per ora al conto della piattaforma: il payout ai tutor con
  **Stripe Connect** è l'evoluzione prevista, tenuta fuori per non mettere a rischio il core.
- **Cron**: `vercel.json` usa schedule giornalieri (limite del piano Hobby). I promemoria «1 ora
  prima» sono coperti dal workflow GitHub Actions `.github/workflows/cron.yml` (ogni 10 minuti).
- **`@types/node` portato a ^22**: richiesto da Vitest 5 (il runtime era già Node 22).

## Limiti noti

- Il percorso Stripe reale è implementato e coperto da test con webhook firmati, ma **non è stato
  provato contro Stripe in questo ambiente** (nessuna chiave disponibile): va fatto un giro di
  prova dopo aver impostato le chiavi (vedi checklist).
- Telegram e Google Calendar sono implementati ma non provati contro i servizi reali per lo stesso
  motivo; senza variabili degradano in silenzio (i link «Aggiungi al calendario» e il file `.ics`
  funzionano sempre).
- Il rimborso dopo un annullamento usa Stripe Refunds; in modalità simulata viene solo registrato.
