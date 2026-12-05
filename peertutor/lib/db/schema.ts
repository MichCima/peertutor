import { sql } from "drizzle-orm";
import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const tstz = (name: string) => timestamp(name, { withTimezone: true });

export const slotStatus = pgEnum("slot_status", [
  "open",
  "held",
  "booked",
  "cancelled",
]);

export const bookingStatus = pgEnum("booking_status", [
  "pending_payment",
  "confirmed",
  "cancelled",
  "expired",
  "refunded",
]);

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  avatarUrl: text("avatar_url"),
  telegramChatId: text("telegram_chat_id"),
  /** Token monouso per il deep link t.me/<bot>?start=<token>. */
  telegramLinkToken: text("telegram_link_token").unique(),
  /** Refresh token OAuth Google, cifrato AES-256-GCM (vedi lib/crypto.ts). */
  googleRefreshToken: text("google_refresh_token"),
  createdAt: createdAt(),
});

export const tutorProfiles = pgTable("tutor_profiles", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  headline: text("headline").notNull().default(""),
  bio: text("bio").notNull().default(""),
  subjects: text("subjects")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  university: text("university").notNull().default(""),
  course: text("course").notNull().default(""),
  hourlyRateCents: integer("hourly_rate_cents").notNull(),
  currency: text("currency").notNull().default("eur"),
  createdAt: createdAt(),
});

/**
 * Oltre agli indici qui sotto, la migrazione 0001 aggiunge un vincolo
 * EXCLUDE USING gist che impedisce slot sovrapposti per lo stesso tutor.
 */
export const slots = pgTable(
  "slots",
  {
    id: id(),
    tutorId: uuid("tutor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subject: text("subject"),
    startsAt: tstz("starts_at").notNull(),
    endsAt: tstz("ends_at").notNull(),
    priceCents: integer("price_cents").notNull(),
    status: slotStatus("status").notNull().default("open"),
    heldUntil: tstz("held_until"),
    createdAt: createdAt(),
  },
  (t) => [
    index("slots_tutor_starts_idx").on(t.tutorId, t.startsAt),
    index("slots_status_starts_idx").on(t.status, t.startsAt),
  ],
);

export const bookings = pgTable(
  "bookings",
  {
    id: id(),
    slotId: uuid("slot_id")
      .notNull()
      .references(() => slots.id, { onDelete: "restrict" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: bookingStatus("status").notNull().default("pending_payment"),
    stripeCheckoutSessionId: text("stripe_checkout_session_id").unique(),
    stripeCheckoutUrl: text("stripe_checkout_url"),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    amountCents: integer("amount_cents").notNull(),
    platformFeeCents: integer("platform_fee_cents").notNull(),
    lastPaymentError: text("last_payment_error"),
    googleEventId: text("google_event_id"),
    confirmedAt: tstz("confirmed_at"),
    cancelledAt: tstz("cancelled_at"),
    reminder24hSentAt: tstz("reminder_24h_sent_at"),
    reminder1hSentAt: tstz("reminder_1h_sent_at"),
    createdAt: createdAt(),
  },
  (t) => [
    // Rete di sicurezza finale contro il double-booking:
    // al massimo UNA prenotazione attiva per slot.
    uniqueIndex("bookings_one_active_per_slot")
      .on(t.slotId)
      .where(sql`${t.status} in ('pending_payment', 'confirmed')`),
    index("bookings_student_idx").on(t.studentId),
  ],
);

/** Idempotenza dei webhook Stripe: un evento viene elaborato una sola volta. */
export const stripeEvents = pgTable("stripe_events", {
  eventId: text("event_id").primaryKey(),
  type: text("type").notNull(),
  processedAt: tstz("processed_at").notNull().defaultNow(),
});

export const notificationsLog = pgTable("notifications_log", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  bookingId: uuid("booking_id"),
  channel: text("channel").notNull(),
  kind: text("kind").notNull(),
  status: text("status").notNull(),
  detail: text("detail"),
  createdAt: createdAt(),
});

export type User = typeof users.$inferSelect;
export type TutorProfile = typeof tutorProfiles.$inferSelect;
export type Slot = typeof slots.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
