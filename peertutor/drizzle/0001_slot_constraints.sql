-- Vincoli che Drizzle non sa esprimere nello schema TypeScript.

CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint

-- Uno slot deve finire dopo l'inizio e avere un prezzo sensato.
ALTER TABLE "slots" ADD CONSTRAINT "slots_time_order" CHECK ("ends_at" > "starts_at");--> statement-breakpoint
ALTER TABLE "slots" ADD CONSTRAINT "slots_price_positive" CHECK ("price_cents" >= 100);--> statement-breakpoint

-- Uno slot "held" deve sempre avere una scadenza.
ALTER TABLE "slots" ADD CONSTRAINT "slots_held_has_deadline" CHECK ("status" <> 'held' OR "held_until" IS NOT NULL);--> statement-breakpoint

-- Nessuna sovrapposizione di slot per lo stesso tutor (esclusi gli annullati).
ALTER TABLE "slots" ADD CONSTRAINT "slots_no_overlap_per_tutor"
  EXCLUDE USING gist (
    "tutor_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  ) WHERE ("status" <> 'cancelled');
