# Ripasso — Brand

## Nome

**Ripasso.** In italiano universitario è la parola che si usa davvero: «facciamo un ripasso prima
dell'esame?». Contiene anche il gioco su cui si regge la promessa: *ri-passo* → ti aiuta chi
l'esame l'ha **passato**.

Perché non `peertutor` (nome di lavoro del repo):
- *peer tutoring* è gergo didattico, non una parola che uno studente dice a un amico;
- è descrittivo e generico, difficile da ricordare e da distinguere;
- «Ripasso» è una parola sola, tre sillabe, si scrive come si pronuncia, funziona come verbo
  («ripassiamo?») e come sostantivo («ho un Ripasso alle 16»).

Domini plausibili da verificare: `ripasso.app`, `ripasso.study`, `getripasso.it`
`[DA COMPILARE DAL TEAM: verificare disponibilità dominio, handle Instagram/TikTok/Telegram e
eventuali marchi registrati simili]`. Nel codice l'unico riferimento è `APP_URL`.

## Value proposition in una frase

> **Prepara l'esame con chi l'ha appena passato.**

Versione estesa (sotto il titolo): *Su Ripasso trovi studenti che hanno già dato il tuo esame.
Scegli un orario, paghi in un minuto, e conferma e promemoria arrivano da soli.*

Per i tutor: *Hai preso un bel voto? Trasformalo in un lavoretto serio.*

## Target

**Studente (domanda).** Matricole e studenti del secondo anno di corsi con esami-scoglio:
Analisi 1 e 2, Fisica 1, Chimica generale, Statistica, Microeconomia, Diritto privato,
Fondamenti di informatica. Momento del bisogno: le 3–4 settimane prima dell'appello e subito dopo
una bocciatura.

**Tutor (offerta).** Studenti di magistrale, dottorandi e triennali del terzo anno che hanno
superato quell'esame con un buon voto da uno o due anni, nella stessa università (stesso
programma, spesso stesso docente). Cercano un'entrata flessibile e compatibile con lo studio.

`[DA COMPILARE DAL TEAM: ateneo/corso di laurea di lancio, numero di iscritti al primo anno e
tasso di superamento degli esami-scoglio, con fonte]`

## Differenziazione

| | Lezioni private tradizionali | Marketplace generici di ripetizioni | **Ripasso** |
|---|---|---|---|
| Chi insegna | Docenti o laureati da anni | Chiunque, ogni livello e materia | Studenti che hanno dato **quell'esame** di recente |
| Come si prenota | Messaggi, telefonate, «ti faccio sapere» | Richiesta di contatto, poi ci si accorda | Slot visibili, prenotazione immediata |
| Pagamento | Contanti a fine lezione | Varia, spesso fuori piattaforma | Anticipato, con rimborso automatico |
| Buche e ritardi | Frequenti, nessuna tutela | Dipende dalle persone | Conferma e promemoria automatici (Telegram, calendario) |
| Prezzo | Deciso dal docente | Molto variabile | Deciso dal tutor-studente, visibile prima |

Il punto non è «più economico», ma **più pertinente**: stesso programma, stesso prof, stesso tipo
di esercizi, spiegati da chi ci è passato da poco.

`[DA COMPILARE DAL TEAM: nomi dei concorrenti realmente analizzati, prezzi rilevati e data della
rilevazione. Non inserire confronti non verificati.]`

## Tono di voce

Parla come uno studente del terzo anno che ti dà una mano, non come un'azienda.

- **Diretto e concreto.** «Scegli un orario» e non «Seleziona la disponibilità desiderata».
- **Dà del tu**, sempre.
- **Onesto.** Niente superlativi e niente numeri inventati: «siamo appena partiti» si può dire.
- **Rassicurante sugli errori.** Ogni messaggio dice cosa è successo e cosa fare: «Il pagamento
  non è stato completato e non ti è stato addebitato nulla. Il tuo slot è ancora riservato.»
- **Niente gergo tecnico** nell'interfaccia: mai «hold», «checkout», «session».

| Sì | No |
|---|---|
| «Qualcuno ha appena prenotato questo slot. Scegli un altro orario.» | «Errore 409: conflitto» |
| «Prenota e paga» | «Procedi al checkout» |
| «Tieni l'88%» | «Commissioni competitive» |

## Identità visiva

Idea: **l'evidenziatore sul quaderno**. Carta calda, inchiostro blu, una passata di giallo sulla
cosa che conta.

| Token | Valore | Uso |
|---|---|---|
| `paper` | `#faf7f0` | sfondo |
| `surface` | `#ffffff` | card |
| `ink` | `#171c3a` | testo |
| `muted` | `#555a75` | testo secondario |
| `primary` | `#1f2a6b` | azioni principali, link |
| `marker` | `#ffd84d` | evidenziatore: una sola cosa per schermata |
| `success` / `danger` / `warning` | `#17693f` / `#a8261c` / `#8a5300` | stati |

Tutti i token sono definiti una volta in `peertutor/app/globals.css` (`@theme`). Contrasti testo
verificati per AA: `ink` su `paper`, bianco su `primary`, `ink` su `marker`, `muted` su `paper`.

**Tipografia.** Titoli in *Bricolage Grotesque* (carattere con personalità, leggermente
irregolare come una scritta a mano ordinata); testo in *Geist*.

**Logo.** Una «R» bianca su quadrato blu inchiostro con angoli arrotondati, sottolineata da una
passata di evidenziatore giallo. File: `peertutor/public/logo-mark.svg` (usato anche come
favicon, `peertutor/app/icon.svg`).

**Regole d'uso.** Il giallo non è mai sfondo di testo lungo e non compare più di una volta per
schermata (titolo evidenziato *oppure* pulsante giallo). Gli avatar sono iniziali su colore pieno:
niente foto stock.
