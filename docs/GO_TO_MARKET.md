# Ripasso — Go-to-market: primi 50 tutor, primi 200 studenti

> Tutti i numeri qui sotto sono **obiettivi e ipotesi di lavoro**, non dati misurati.
> Dove serve un dato reale c'è un segnaposto `[DA COMPILARE DAL TEAM]`.

## Principio guida

Un marketplace a due lati muore se parte largo. Partiamo **stretti**: un ateneo, 3 corsi di
laurea, 6 esami-scoglio. Prima l'offerta (tutor), poi la domanda (studenti), sincronizzate sul
calendario degli appelli.

**Cuneo di lancio:** `[DA COMPILARE DAL TEAM: ateneo e 3 corsi di laurea]`
Esami: Analisi 1, Fisica 1, Chimica generale, Statistica, Microeconomia, Fondamenti di informatica.

Regola di liquidità: **non apriamo un esame agli studenti finché non ci sono almeno 4 tutor
attivi con 5+ slot ciascuno nei 7 giorni successivi.** Uno studente che apre la pagina e non
trova orari non torna.

## Fase 1 — I primi 50 tutor (settimane 1–3)

L'offerta si recluta a mano, uno per uno. 50 tutor = ~8 per esame sui 6 esami.

| Canale | Azione concreta | Contatti previsti | Conversione ipotizzata | Tutor attesi |
|---|---|---|---|---|
| Rete personale del team | Ognuno scrive a 10 compagni di magistrale con voto alto nell'esame | 40–50 | 30% | 12–15 |
| Rappresentanti degli studenti | Incontro di 15 minuti con i rappresentanti dei 3 CdL: chiediamo i nomi dei «bravi che già danno ripetizioni» | 3 incontri → 30 nomi | 30% | 9 |
| Tutor d'aula / borsisti di tutorato | Hanno già fatto selezione e sanno spiegare: messaggio diretto | 20 | 35% | 7 |
| Dottorandi del dipartimento | Mail + passaparola nei laboratori | 25 | 20% | 5 |
| Gruppi Telegram/WhatsApp di magistrale | Post «Cerchiamo 10 tutor di Analisi: 0% di commissione per 2 mesi» | 3 gruppi | — | 6–8 |
| Chi già offre ripetizioni (bacheche, gruppi) | Contatto diretto: «porta i tuoi studenti attuali, prenotano e pagano qui» | 20 | 25% | 5 |
| **Totale** | | | | **44–49** |

Il resto arriva dal referral tra tutor (sotto).

**Offerta fondatori (primi 50 tutor):**
- **0% di commissione per le prime 8 settimane**, poi 12%;
- badge «Tutor fondatore» sul profilo;
- onboarding fatto insieme in 10 minuti: profilo + primi 6 slot pubblicati **durante la chiamata**
  (un tutor senza slot non conta).

**Definizione di tutor attivato:** profilo completo + almeno 5 slot nei prossimi 14 giorni.
Obiettivo: 70% dei registrati attivati.

**Qualità:** nella fase di lancio ogni tutor viene approvato a mano: chiediamo voto dell'esame e
uno screenshot del libretto. `[DA COMPILARE DAL TEAM: decidere se e come mostrare «voto
verificato» sul profilo, nel rispetto della privacy]`

## Fase 2 — I primi 200 studenti (settimane 3–6)

La domanda si accende **intorno a un appello**: 3–4 settimane prima.

| Canale | Azione concreta | Portata prevista | Ipotesi | Studenti che prenotano |
|---|---|---|---|---|
| Gruppi di corso (Telegram/WhatsApp) del primo anno | Post scritto dal rappresentante o da un tutor del gruppo, con link diretto alla materia: `/tutors?materia=Analisi%201` | 6 gruppi × ~200 | 3% prenota | 35 |
| Tutor che portano i propri studenti | Ogni tutor invita chi segue già: per loro cambia solo che prenotano online | 50 tutor × 2 | 60% | 60 |
| Volantini con QR in aula studio e biblioteca | «Analisi tra 3 settimane? Ripassa con chi l'ha passata.» QR sulla materia | 300 scansioni | 8% | 24 |
| Presentazione di 2 minuti a inizio lezione | Chiediamo al docente o al tutor d'aula; un membro del team + QR proiettato | 6 lezioni × 150 | 4% | 36 |
| Instagram/TikTok d'ateneo e pagine studentesche | 3 contenuti: «le 5 domande che il prof X fa sempre all'orale» con CTA | — | — | 20 |
| Associazioni studentesche | Co-organizziamo un «ripasso di gruppo» gratuito pre-appello: i tutor si presentano dal vivo | 2 eventi × 40 | 30% | 24 |
| Referral studente → studente | Vedi sotto | — | — | 20+ |
| **Totale** | | | | **~220** |

**Offerta di lancio studenti:** prima sessione a **−50% con il codice `BENVENUTO`**, sconto a
carico della piattaforma (il tutor incassa il pieno). *Nota tecnica: il Checkout accetta già i
codici promozionali di Stripe; il codice `BENVENUTO` va creato nella dashboard Stripe (Coupon 50%,
«solo primo ordine»). Non è stato provato in questo ambiente.*

## Loop di crescita

1. **Referral studente.** Dopo una sessione confermata: «Regala 5 € a un compagno, ne ricevi 5 sul
   prossimo ripasso». Meccanica: link personale → credito applicato al primo pagamento dell'amico.
2. **Tutor → compagni.** Ogni tutor ha un link pubblico al proprio profilo
   (`/tutors/<id>`) da mettere in bio e nei gruppi: porta domanda propria *e* la espone agli altri tutor.
3. **Tutor → tutor.** «Porta un collega tutor: 4 settimane extra senza commissione per entrambi.»
4. **Lo studente di oggi è il tutor di domani.** Chi supera l'esame con ≥27 dopo aver usato
   Ripasso riceve l'invito a diventare tutor per quell'esame nella sessione successiva.
5. **Stagionalità.** Campagna per ogni finestra d'appello (gennaio–febbraio, giugno–luglio,
   settembre): gli stessi gruppi, materiale aggiornato.

## Metriche (e come le leggiamo)

| Metrica | Definizione | Obiettivo settimana 6 |
|---|---|---|
| Tutor attivati | profilo + ≥5 slot nei prossimi 14 giorni | 50 |
| Studenti paganti | almeno 1 prenotazione confermata | 200 |
| Tasso di attivazione studente | registrati che prenotano entro 7 giorni | 35% |
| Prenotazioni per tutor attivo a settimana | confermate / tutor attivi | ≥ 2 |
| Riempimento slot | slot prenotati / slot pubblicati | ≥ 25% |
| Riacquisto a 30 giorni | studenti con ≥2 sessioni | ≥ 30% |
| Tempo «landing → pagato» | mediana, nuovi utenti | < 90 secondi |
| CAC studente | spesa di acquisizione / nuovi paganti | < 4 € |
| Annullamenti e rimborsi | sul totale prenotazioni | < 8% |

**Budget di lancio ipotizzato:** stampa volantini ~60 €; sconti `BENVENUTO` 200 × ~8 € = ~1.600 €
(la voce principale, attivabile a scaglioni); 2 eventi ~100 €. CAC implicito ≈ 8–9 € per studente
con lo sconto pieno, sotto i 4 € limitando lo sconto ai primi 100. `[DA COMPILARE DAL TEAM:
budget reale disponibile e prezzi di stampa verificati]`

Le metriche di prodotto sono già ricavabili dal database (`bookings`, `slots`,
`notifications_log`); la dashboard tutor mostra riempimento e guadagni.

## Calendario delle prime 6 settimane

| Settimana | Obiettivo | Attività | Checkpoint (venerdì) |
|---|---|---|---|
| **1** | Validare e partire dall'offerta | 10 interviste (5 studenti, 5 tutor). Lista di 120 potenziali tutor. Primi 15 onboarding in chiamata. | 15 tutor attivati, 10 interviste trascritte |
| **2** | 35 tutor | Incontri con i rappresentanti. Mail ai dottorandi. Post nei gruppi di magistrale. Offerta fondatori. | 35 tutor attivati, ≥4 per ciascuno dei 6 esami |
| **3** | 50 tutor, prime prenotazioni | Referral tra tutor. I tutor invitano i propri studenti. Si apre agli studenti il primo esame «liquido». | 50 tutor, 30 studenti paganti |
| **4** | 90 studenti | Post nei gruppi del primo anno (uno per esame). Volantini con QR. 3 presentazioni in aula. | 90 studenti paganti, riempimento ≥15% |
| **5** | 150 studenti | Evento «ripasso di gruppo» con un'associazione. Contenuti social. Si attiva il referral studente. | 150 studenti, riacquisto misurato |
| **6** | 200 studenti | Spinta finale pre-appello. Raccolta di recensioni vere. Decisione: secondo ateneo o più esami? | 200 studenti, report metriche, decisione go/no-go |

## Ipotesi da validare (in ordine di rischio)

| # | Ipotesi | Come la verifichiamo | Soglia per andare avanti |
|---|---|---|---|
| 1 | Gli studenti preferiscono un tutor-studente a un docente privato per gli esami-scoglio | Interviste + conversione della landing | ≥6 intervistati su 10 lo dicono senza suggerimento |
| 2 | Sono disposti a **pagare in anticipo** online | Tasso «slot scelto → pagamento completato» | ≥50% |
| 3 | I tutor accettano il 12% in cambio di prenotazioni, pagamento certo e zero buche | Interviste tutor + permanenza dopo il periodo a 0% | ≥60% resta attivo |
| 4 | I tutor non portano i clienti fuori piattaforma dopo la prima sessione | Riacquisto in piattaforma | ≥30% a 30 giorni |
| 5 | I gruppi di corso sono un canale efficace e non ci bannano | Click e prenotazioni per post | ≥3% di chi vede prenota |

## Script per le 10 interviste (15 minuti l'una)

Regole: niente presentazione del prodotto all'inizio, domande sul **passato reale** e non su
ipotesi («l'ultima volta che…» e mai «useresti…?»). Si registra (con consenso) e si trascrive.

**Studenti (5)**
1. Raccontami l'ultimo esame che ti ha messo in difficoltà. Cosa è successo?
2. Come ti sei preparato? Cosa hai provato quando non capivi qualcosa?
3. Hai mai chiesto aiuto a qualcuno? A chi? Come l'hai trovato?
4. Se hai fatto ripetizioni: quanto hai pagato, come, e come vi siete messi d'accordo sull'orario?
5. Cosa è andato storto in quell'esperienza? (buche, prezzo, non era preparato sul programma…)
6. Se non le hai fatte: cosa ti ha fermato?
7. Chi vorresti avere accanto la settimana prima dell'esame?
8. (Solo ora si mostra il prototipo) Prenota una sessione di Analisi 1. *Si osserva e si
   cronometra, senza aiutare.*
9. Cosa ti ha fatto esitare? A che prezzo non lo faresti?
10. Conosci due persone a cui servirebbe? *(misura il passaparola reale)*

**Tutor (5)**
1. Hai mai dato ripetizioni? A chi, e come ti hanno trovato?
2. Come gestisci orari e pagamenti oggi? Cosa ti fa perdere tempo?
3. Ti è mai capitata una buca o un pagamento mai arrivato? Raccontami.
4. Quante ore a settimana vorresti dedicarci, e in che periodi?
5. Quanto chiedi all'ora? Come hai deciso il prezzo?
6. Cosa ti farebbe smettere di usare una piattaforma che ti porta studenti?
7. (Prototipo) Crea il profilo e pubblica 4 slot. *Si osserva e si cronometra.*
8. Una commissione del 12% in cambio di prenotazioni, pagamento anticipato e promemoria: come la vedi?
9. Porteresti qui gli studenti che segui già? Perché sì o no?
10. Conosci altri due che potrebbero fare i tutor?

**Sintesi dopo ogni intervista:** 3 citazioni testuali, 1 sorpresa, 1 obiezione, prezzo citato,
tempo di completamento del compito. `[DA COMPILARE DAL TEAM: risultati delle interviste]`
