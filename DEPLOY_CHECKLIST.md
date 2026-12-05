# Deploy checklist

Tempo stimato: 20–30 minuti. Niente di quanto segue è stato eseguito in automatico.

## 0. Push

```bash
git push -u origin claude/youthful-ramanujan-undfus
```

## 1. Database (Neon o Supabase)

1. Crea un progetto Postgres e copia la connection string **pooled** (con `sslmode=require`).
2. Dal tuo computer:

```bash
cd peertutor
npm install
```

```bash
DATABASE_URL="postgres://…" npm run db:migrate
```

```bash
DATABASE_URL="postgres://…" npm run db:seed
```

La migrazione usa l'estensione `btree_gist` (disponibile su Neon e Supabase).

## 2. Vercel

1. Importa il repo. **Root Directory: `peertutor`** (l'app non è nella radice del repo).
2. Imposta le variabili d'ambiente (Production):

| Variabile | Valore |
|---|---|
| `DATABASE_URL` | connection string pooled |
| `APP_URL` | URL pubblico, es. `https://ripasso.vercel.app` (senza slash finale) |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `DEMO_MODE` | `true` per la demo (accesso rapido + test di carico non autenticato) |
| `STRIPE_SECRET_KEY` | `sk_test_…` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` (passo 3) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_…` |
| `PLATFORM_FEE_PERCENT` | `12` |
| `CRON_SECRET` | `openssl rand -hex 24` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | passo 4 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | passo 5 |
| `RESEND_API_KEY`, `EMAIL_FROM` | opzionali |

3. Deploy. Poi controlla: `https://TUO-URL/api/health` deve rispondere `"db":"up"` e
   `"stripe":"configured"`.

## 3. Stripe (test mode)

Dashboard → Developers → Webhooks → *Add endpoint*:

- URL: `https://TUO-URL/api/stripe/webhook`
- Eventi: `checkout.session.completed`, `checkout.session.expired`,
  `checkout.session.async_payment_succeeded`, `payment_intent.payment_failed`
- Copia il *Signing secret* in `STRIPE_WEBHOOK_SECRET` e rifai il deploy.

In locale:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## 4. Telegram

1. `@BotFather` → `/newbot` → copia token e username.
2. Registra il webhook (sostituisci i tre valori):

```bash
curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -d "url=https://TUO-URL/api/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

3. (Facoltativo) `@BotFather` → `/setcommands`: `prossime - Le tue prossime sessioni` e
   `stop - Scollega Telegram`.

## 5. Google Calendar

Google Cloud Console → abilita **Google Calendar API** → *OAuth consent screen* (External, in
testing: aggiungi come *test users* gli account Google che userete in demo) → *Credentials* →
OAuth client ID «Web application»:

- Authorized redirect URI: `https://TUO-URL/api/google/callback`
- Scope richiesto dall'app: `https://www.googleapis.com/auth/calendar.events`

## 6. Promemoria ogni 10 minuti

`vercel.json` contiene cron giornalieri (limite del piano Hobby). Per i promemoria «1 ora prima»:

- GitHub → Settings → Secrets and variables → Actions: aggiungi `APP_URL` e `CRON_SECRET`.
  Il workflow `.github/workflows/cron.yml` chiama l'endpoint ogni 10 minuti.
- Su Vercel Pro puoi invece cambiare lo schedule in `*/10 * * * *`.

Invio manuale (utile in demo):

```bash
curl -H "Authorization: Bearer <CRON_SECRET>" https://TUO-URL/api/cron/reminders
```

## 7. Prova generale prima della demo

- [ ] `/api/health` tutto verde
- [ ] Studente demo: prenota → Stripe `4242 4242 4242 4242` → pagina «Prenotazione confermata!»
- [ ] Carta rifiutata `4000 0000 0000 0002`: errore in Stripe, «Torna indietro» → lo slot è ancora riservato
- [ ] Stripe Dashboard → evento `checkout.session.completed` → *Resend*: risposta `"duplicate":true`, nessun secondo messaggio
- [ ] Profilo → «Collega Telegram» → prenota di nuovo → arriva la conferma nel bot; `/prossime` risponde
- [ ] Profilo → «Collega Google Calendar» (tutor) → nuova prenotazione → evento in calendario
- [ ] Tutor demo: dashboard → pubblica uno slot → compare in `/tutors`
- [ ] Test di carico contro il deploy:

```bash
cd peertutor
```

```bash
BASE_URL=https://TUO-URL npm run test:concurrency
```

- [ ] Rilancia `npm run db:seed` la mattina della demo se servono slot freschi (è idempotente)

## Se qualcosa va storto in demo

- Stripe non risponde: la prenotazione resta valida, dalla pagina «Completa il pagamento» si riprova.
- Webhook non arriva: la pagina di successo verifica il pagamento direttamente con Stripe.
- Telegram/Google non configurati: l'app non mostra errori; restano link calendario e file `.ics`.
