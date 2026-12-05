# Log attività del team

Una riga per attività, appena fatta. Serve per il criterio «Coordinamento del team»: lo storico
git copre lo sviluppo, questo file copre marketing, business development e checkpoint.

## Checkpoint

| Ora | Checkpoint | Stato | Note |
|---|---|---|---|
| `[DA COMPILARE]` | Kick-off: ruoli e priorità | ☐ | |
| `[DA COMPILARE]` | Core end-to-end funzionante | ☐ | |
| `[DA COMPILARE]` | Deploy pubblico + Stripe test | ☐ | |
| `[DA COMPILARE]` | Bonus verificati live (Telegram, Calendar, dashboard) | ☐ | |
| `[DA COMPILARE]` | Prova generale del pitch con cronometro | ☐ | |

## Ruoli

| Persona | Ruolo | Responsabilità |
|---|---|---|
| `[DA COMPILARE]` | Tech | Deploy, chiavi, prova generale della demo |
| `[DA COMPILARE]` | Prodotto / UX | Test cronometrato con un utente nuovo |
| `[DA COMPILARE]` | Marketing / BD | Interviste, dati di mercato, concorrenti |
| `[DA COMPILARE]` | Pitch | Slide, narrazione, Q&A |

## Attività marketing e business development

| Ora | Chi | Attività | Risultato / evidenza (link, foto, numero) |
|---|---|---|---|
| | | Intervista studente #1 | |
| | | Intervista tutor #1 | |
| | | Rilevazione prezzi ripetizioni (fonte, data) | |
| | | Analisi concorrenti (nomi, link) | |
| | | Test cronometrato «landing → pagato» con utente nuovo | tempo: |
| | | Verifica disponibilità dominio e handle social | |

## Sviluppo (riassunto, il dettaglio è in `git log`)

| Fase | Contenuto |
|---|---|
| 1 | Schema Postgres, migrazioni, seed |
| 2 | Prenotazione atomica + test di concorrenza |
| 3 | Stripe Checkout, webhook idempotente, rimborsi |
| 4 | Interfaccia: landing, ricerca, prenotazione, conferma |
| 5 | Telegram, Google Calendar, promemoria |
| 6 | Dashboard tutor |
| 7 | Test automatici, documentazione, checklist di deploy |
