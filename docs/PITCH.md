# Ripasso — Pitch (5 minuti, con demo live)

> Regola: nessun numero in slide che non sappiamo difendere. I segnaposto
> `[DA COMPILARE DAL TEAM]` vanno sostituiti con dati **reali e con fonte**, oppure tolti.

## Scaletta

| Tempo | Blocco | Chi | Cosa si vede |
|---|---|---|---|
| 0:00–0:35 | Problema | A | Una slide, una storia |
| 0:35–1:00 | Soluzione | A | Landing: la frase |
| 1:00–3:00 | **Demo live** | B (guida) + A (voce) | Prodotto |
| 3:00–3:35 | Mercato | C | Una slide |
| 3:35–4:15 | Business model | C | Unit economics |
| 4:15–4:40 | Evidenze e go-to-market | A | Una slide |
| 4:40–5:00 | Roadmap e chiusura | A | Una slide |

### 0:00 — Problema (35″)

> «Tre settimane all'appello di Analisi 1. Non ti torna un esercizio su tre. Il prof riceve il
> giovedì alle 9, in fila con altri quaranta. Le ripetizioni "serie" costano
> `[DA COMPILARE: prezzo rilevato]` l'ora e te le fa qualcuno che l'esame l'ha dato vent'anni fa.
> Intanto, nell'aula studio accanto, c'è una ragazza di magistrale che quell'esame l'ha passato
> con 30 un anno fa, con lo stesso prof. Vi separano dieci metri e nessun modo semplice di
> trovarvi, accordarvi e pagarvi.»

Dato di contesto: `[DA COMPILARE DAL TEAM: tasso di superamento/abbandono al primo anno
nell'ateneo o a livello nazionale, con fonte — es. ANVUR, AlmaLaurea, MUR]`.

### 0:35 — Soluzione (25″)

> «**Ripasso: prepara l'esame con chi l'ha appena passato.** Il tutor pubblica i suoi orari. Tu
> ne scegli uno e paghi. Conferma e promemoria arrivano da soli. Ve lo facciamo vedere.»

### 1:00 — Demo live (2′)

Preparazione: due finestre affiancate. **Sinistra** = tutor demo già dentro la dashboard.
**Destra** = finestra in incognito sulla landing. Telegram Web aperto in una terza scheda.

| # | Azione | Frase |
|---|---|---|
| 1 | *(sinistra)* Dashboard → «Pubblica un orario» → domani 16:00–17:00 → **Pubblica slot** | «Giulia, magistrale in Ingegneria, pubblica un'ora. Vede subito quanto incassa: l'88%.» |
| 2 | *(destra)* Landing → **Trova un tutor** → Giulia Moretti | «Luca è una matricola. Non si registra: guarda.» |
| 3 | Tocca lo slot appena creato → **Prenota e paga** → «Entra come studente» | «Solo ora gli chiediamo chi è. E riparte esattamente da dove era.» |
| 4 | Stripe: `4242 4242 4242 4242`, data futura, CVC qualsiasi → Paga | «Pagamento vero su Stripe, in modalità test.» |
| 5 | Pagina **Prenotazione confermata!** → mostra Telegram con il messaggio | «Conferma immediata, a tutti e due. E l'evento è già nel calendario di Giulia.» |
| 6 | *(sinistra)* aggiorna la dashboard: sessione in «Prossime sessioni», guadagno aggiornato | «Giulia non ha scritto un messaggio a nessuno.» |
| 7 | *(terminale, già pronto)* `npm run test:concurrency` | «E se venti persone prenotano lo stesso slot nello stesso istante? Una sola passa. Diciannove ricevono un messaggio chiaro. È garantito dal database, non dalla fortuna.» |

**Piano B** (se la rete cede): il video di backup registrato la mattina `[DA COMPILARE DAL TEAM:
registrare]`. Se cede solo Stripe: la pagina «Completa il pagamento» permette di riprovare, lo
slot resta riservato. Se il webhook ritarda: la pagina di successo verifica da sola il pagamento.

### 3:00 — Mercato (35″)

- Chi: studenti universitari dei primi due anni con esami-scoglio.
- Dimensione: `[DA COMPILARE DAL TEAM: iscritti nell'ateneo di lancio → in Italia, con fonte MUR/USTAT]`.
- Spesa attuale: `[DA COMPILARE DAL TEAM: prezzo medio rilevato delle ripetizioni universitarie
  nella città di lancio, con metodo di rilevazione]`.
- Concorrenti: `[DA COMPILARE DAL TEAM: 2–3 nomi verificati]`. Nessuno parte da «stesso esame,
  stesso ateneo, prenotazione immediata».

### 3:35 — Business model (40″)

**Commissione del 12% su ogni sessione**, trattenuta dal compenso del tutor. Lo studente paga il
prezzo che vede.

Unit economics *illustrative* (prezzo medio del nostro catalogo demo: 18 €/h):

| Voce | Per sessione |
|---|---|
| Prezzo pagato dallo studente | 18,00 € |
| Commissione Ripasso (12%) | 2,16 € |
| Costo Stripe (tariffa carte europee: `[DA VERIFICARE sul listino Stripe corrente]`) | ~0,50 € |
| **Margine di contribuzione** | **~1,65 €** |

Scenario obiettivo a 6 settimane (ipotesi del piano GTM, non dati): 200 studenti × 2 sessioni al
mese = 400 sessioni → ~7.200 € di transato, ~860 € di commissioni mensili su **un solo ateneo e
sei esami**. La leva non è la commissione, è la ripetizione: stesso studente, più esami, più anni.

Evoluzioni di ricavo: pacchetti pre-appello, ripassi di gruppo (1 tutor, 4 studenti),
abbonamento «Pro» per i tutor (visibilità, statistiche), licenze agli atenei per il tutorato.

### 4:15 — Evidenze e go-to-market (25″)

- Interviste: `[DA COMPILARE DAL TEAM: n. interviste svolte, 2 citazioni testuali, % che ha
  completato la prenotazione senza aiuto e tempo mediano]`.
- Lista d'attesa tutor: `[DA COMPILARE DAL TEAM: numero reale]`.
- Piano: un ateneo, sei esami, prima i tutor (50 in 3 settimane, reclutati a mano con 0% di
  commissione per 8 settimane), poi gli studenti (200 in 6 settimane) agganciati al calendario
  degli appelli. Dettaglio in `docs/GO_TO_MARKET.md`.

### 4:40 — Roadmap e chiusura (20″)

- **Ora:** prenotazione, pagamento, conferme, promemoria, dashboard. Funziona, l'avete visto.
- **30 giorni:** recensioni verificate, payout automatico ai tutor (Stripe Connect), referral.
- **90 giorni:** ripassi di gruppo, secondo ateneo, verifica del voto.

> «Ogni anno migliaia di studenti passano un esame difficile e quel sapere, freschissimo, non
> serve più a nessuno. Ripasso lo rimette in circolo. **Prepara l'esame con chi l'ha appena passato.**»

---

## Q&A — 15 domande probabili

**1. Cosa vi distingue dai marketplace di ripetizioni che esistono già?**
Tre cose: (a) verticalità — stesso ateneo, stesso esame, chi l'ha dato da poco; (b) prenotazione
immediata su slot reali, senza trattativa in chat; (c) pagamento anticipato con conferme e
promemoria automatici. Gli altri sono elenchi di contatti; noi siamo un'agenda con la cassa.
`[DA COMPILARE: confronto puntuale con i concorrenti analizzati]`

**2. Come garantite la qualità dei tutor?**
Al lancio approviamo ogni tutor a mano: voto dell'esame e prova dal libretto. Poi recensioni
solo da chi ha davvero pagato una sessione, e rimborso se il tutor non si presenta. La
verifica del voto visibile sul profilo è in roadmap.

**3. Perché un tutor non dovrebbe portare lo studente fuori piattaforma dopo la prima sessione?**
Succederà, in parte. Lo riduciamo rendendo la piattaforma più comoda del nero: agenda,
pagamento certo e anticipato, zero buche, promemoria, storico dei guadagni. E una commissione
bassa (12%) rende poco conveniente lo sforzo di aggirarla. Lo misuriamo con il riacquisto in
piattaforma (ipotesi 4 del piano).

**4. Aspetti fiscali: uno studente può incassare così?**
In Italia esiste la prestazione occasionale; sopra certe soglie servono altri adempimenti.
Noi non facciamo consulenza fiscale: forniamo al tutor il riepilogo annuale degli incassi e
indicazioni generali. `[DA COMPILARE DAL TEAM con un commercialista: soglie vigenti, ritenuta,
obblighi di comunicazione delle piattaforme (DAC7)]`. È un punto che affrontiamo prima del lancio
reale, non dopo.

**5. Chi incassa i soldi oggi? Siete un istituto di pagamento?**
No. I pagamenti passano da Stripe. Oggi, in test, l'incasso va al conto della piattaforma e la
commissione è registrata su ogni prenotazione. Per il lancio usiamo **Stripe Connect**: i fondi
vanno al tutor tramite Stripe, noi tratteniamo solo la commissione e non custodiamo denaro altrui.

**6. Cosa succede se due studenti prenotano lo stesso slot nello stesso istante?**
Ne passa uno. La prenotazione è una transazione Postgres con lock di riga, più un indice unico
come rete di sicurezza. Lo dimostriamo con un test: 20 richieste parallele, 1 successo, 19
risposte «slot già preso», zero errori del server.

**7. E se lo studente non paga dopo aver bloccato lo slot?**
Lo slot è riservato 35 minuti. Se il pagamento non arriva torna disponibile da solo. Se il
pagamento arriva in ritardo e lo slot è già di un altro, rimborsiamo in automatico.

**8. Cosa succede se Stripe invia due volte lo stesso webhook?**
Niente. Ogni evento è registrato nella stessa transazione che ne applica l'effetto: il secondo
viene riconosciuto e ignorato. Nessuna doppia conferma, nessun doppio messaggio.

**9. Annullamenti e no-show?**
Lo studente annulla gratis fino a 24 ore prima, rimborso completo automatico. Se annulla il
tutor, rimborso sempre. Il no-show del tutor oggi si gestisce a mano con rimborso; la
segnalazione in app è in roadmap.

**10. Il 12% basta a sostenere l'azienda?**
Da solo, su un ateneo, no — ed è giusto dirlo. Regge se cresce la frequenza (più esami per
studente, più anni) e se aggiungiamo ricavi a margine più alto: ripassi di gruppo, pacchetti
pre-appello, licenze agli atenei per i loro programmi di tutorato.

**11. Come scalate oltre il primo ateneo?**
Per replica: ogni ateneo è un mercato locale (stessi prof, stessi programmi). Stesso manuale:
rappresentanti, 50 tutor fondatori, campagna sull'appello. La tecnologia non cambia: il costo
marginale di un nuovo ateneo è reclutamento, non sviluppo.

**12. Online o in presenza?**
Entrambe: lo decidono tutor e studente. Stesso ateneo significa che vedersi in aula studio è
facile. Il link per la videochiamata nella conferma è il prossimo sviluppo.

**13. Privacy e dati degli studenti?**
Raccogliamo il minimo: nome, email, prenotazioni. I dati di pagamento non toccano mai i nostri
server (Stripe Checkout). I token Google sono cifrati a riposo. Per il lancio servono
informativa e base giuridica formalizzate `[DA COMPILARE DAL TEAM]`.

**14. Perché questo dovrebbe interessare a un'azienda come Toyota?**
Perché il meccanismo non è «ripetizioni», è **trasferire competenze fresche tra pari con
prenotazione e tracciamento**. In azienda è lo stesso problema: il nuovo assunto impara più in
fretta da chi ha fatto quel percorso un anno prima che da un manuale — onboarding, affiancamento
in linea o in concessionaria, passaggio di competenze tra reparti. Lo stesso motore (chi sa
pubblica disponibilità, chi deve imparare prenota, conferme e promemoria automatici, dashboard
delle ore erogate) funziona come strumento di *peer learning* interno. Inoltre è un canale
diretto verso studenti STEM per employer branding e talent scouting.
`[DA COMPILARE DAL TEAM: collegare a un'iniziativa reale del partner solo se verificata]`

**15. Cosa avete costruito davvero in queste 8 ore e cosa no?**
Costruito e funzionante: ricerca tutor, slot anche ricorrenti, prenotazione anti double-booking,
pagamento Stripe con webhook idempotente, rimborsi, conferme e promemoria via Telegram, Google
Calendar con fallback `.ics`, dashboard tutor, 34 test automatici. Non ancora: payout ai tutor
(Stripe Connect), recensioni, videochiamata integrata. Preferiamo dirvelo noi.
