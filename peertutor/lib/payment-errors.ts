/** Traduce i codici di rifiuto Stripe in messaggi che dicono cosa fare. */
export function declineMessage(code: string | null | undefined): string {
  switch (code) {
    case "insufficient_funds":
      return "Pagamento rifiutato: fondi insufficienti. Prova con un'altra carta.";
    case "expired_card":
      return "Pagamento rifiutato: la carta è scaduta. Prova con un'altra carta.";
    case "incorrect_cvc":
      return "Pagamento rifiutato: il codice di sicurezza (CVC) non è corretto.";
    case "lost_card":
    case "stolen_card":
      return "Pagamento rifiutato dalla banca. Usa un'altra carta.";
    case "processing_error":
      return "Errore temporaneo della banca. Riprova tra qualche istante.";
    default:
      return "La carta è stata rifiutata. Controlla i dati o prova con un'altra carta.";
  }
}
