import {
  CalendarPlus,
  CheckCircle2,
  CircleAlert,
  Clock,
  Download,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { SessionUser } from "@/lib/auth";
import { FREE_CANCELLATION_HOURS, type BookingDetails } from "@/lib/bookings";
import { googleCalendarTemplateUrl } from "@/lib/calendar";
import { integrations } from "@/lib/env";
import { formatEur, tutorNetCents } from "@/lib/money";
import { calendarEventFor } from "@/lib/notifications";
import { durationMinutes, formatDay, formatDuration, formatTimeRange } from "@/lib/time";
import { Avatar } from "./avatar";
import {
  CancelBookingButton,
  HoldCountdown,
  PayButton,
  TelegramConnectButton,
} from "./booking-actions";

function Summary({ details, viewer }: { details: BookingDetails; viewer: "student" | "tutor" }) {
  const { booking, slot, tutor, student } = details;
  const other = viewer === "student" ? tutor : student;
  return (
    <div className="card p-5">
      <div className="flex items-center gap-3.5">
        <Avatar name={other.name} size={52} />
        <div className="min-w-0">
          <p className="text-sm text-muted">{viewer === "student" ? "Il tuo tutor" : "Studente"}</p>
          <p className="truncate font-display text-lg font-bold">{other.name}</p>
        </div>
      </div>
      <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-[15px]">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Quando</dt>
          <dd className="text-right font-semibold">
            {formatDay(slot.startsAt)}
            <span className="block tabular-nums">{formatTimeRange(slot.startsAt, slot.endsAt)}</span>
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Durata</dt>
          <dd className="font-semibold">{formatDuration(durationMinutes(slot.startsAt, slot.endsAt))}</dd>
        </div>
        {slot.subject && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Materia</dt>
            <dd className="font-semibold">{slot.subject}</dd>
          </div>
        )}
        {viewer === "student" ? (
          <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="text-muted">Totale, tutto incluso</dt>
            <dd className="font-display text-xl font-bold">{formatEur(booking.amountCents)}</dd>
          </div>
        ) : (
          <>
            <div className="flex justify-between gap-4 border-t border-line pt-3">
              <dt className="text-muted">Pagato dallo studente</dt>
              <dd className="font-semibold">{formatEur(booking.amountCents)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Commissione Ripasso</dt>
              <dd className="font-semibold">− {formatEur(booking.platformFeeCents)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Il tuo incasso</dt>
              <dd className="font-display text-xl font-bold">
                {formatEur(tutorNetCents(booking.amountCents, booking.platformFeeCents))}
              </dd>
            </div>
          </>
        )}
      </dl>
    </div>
  );
}

function StatusHeader({
  tone,
  icon,
  title,
  children,
}: {
  tone: "success" | "warning" | "danger" | "neutral";
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  const color = {
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
    neutral: "text-muted",
  }[tone];
  return (
    <div className="mb-6">
      <span className={color}>{icon}</span>
      <h1 className="mt-3 text-3xl font-extrabold">{title}</h1>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </div>
  );
}

export function BookingView({
  details,
  user,
  now,
  celebrate = false,
  paymentCancelled = false,
}: {
  details: BookingDetails;
  user: SessionUser;
  /** Istante della richiesta (ms), passato dalla pagina. */
  now: number;
  /** Pagina di successo dopo il pagamento. */
  celebrate?: boolean;
  /** L'utente è tornato da Stripe senza pagare. */
  paymentCancelled?: boolean;
}) {
  const { booking, slot, tutor } = details;
  const viewer = booking.studentId === user.id ? "student" : "tutor";
  const tutorFirst = tutor.name.split(" ")[0];
  const rebookHref = `/tutors/${tutor.id}`;
  const hoursLeft = (slot.startsAt.getTime() - now) / 3_600_000;
  const isPast = slot.endsAt.getTime() < now;

  let header: ReactNode;
  let actions: ReactNode = null;

  if (booking.status === "pending_payment") {
    header = (
      <StatusHeader tone="warning" icon={<Clock size={40} aria-hidden="true" />} title="Completa il pagamento">
        <p>
          Lo slot è riservato a te per altri{" "}
          {slot.heldUntil ? <HoldCountdown heldUntil={slot.heldUntil.toISOString()} /> : "pochi"} minuti.
          Poi torna disponibile per gli altri.
        </p>
      </StatusHeader>
    );
    actions =
      viewer === "student" ? (
        <div className="space-y-3">
          {booking.lastPaymentError ? (
            <p role="alert" className="alert alert-danger">
              <CircleAlert size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{booking.lastPaymentError} Il tuo slot è ancora riservato: puoi riprovare subito.</span>
            </p>
          ) : paymentCancelled ? (
            <p role="status" className="alert alert-warning">
              <CircleAlert size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>Il pagamento non è stato completato e non ti è stato addebitato nulla. Il tuo slot è ancora riservato.</span>
            </p>
          ) : null}
          <PayButton
            bookingId={booking.id}
            label={
              booking.lastPaymentError || paymentCancelled
                ? `Riprova il pagamento · ${formatEur(booking.amountCents)}`
                : `Paga ora · ${formatEur(booking.amountCents)}`
            }
          />
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
            <ShieldCheck size={15} className="text-success" aria-hidden="true" /> Pagamento sicuro con Stripe
          </p>
          <CancelBookingButton
            bookingId={booking.id}
            label="Non mi serve più, libera lo slot"
            confirmText="Liberiamo lo slot? Non ti verrà addebitato nulla."
          />
        </div>
      ) : (
        <p className="alert alert-info">Lo studente sta completando il pagamento. Ti avvisiamo appena è confermato.</p>
      );
  } else if (booking.status === "confirmed") {
    const event = calendarEventFor(details, viewer);
    header = celebrate ? (
      <StatusHeader tone="success" icon={<CheckCircle2 size={44} aria-hidden="true" />} title="Prenotazione confermata!">
        <p>
          Pagamento ricevuto. {tutorFirst} ti aspetta: ti abbiamo inviato la conferma e ti ricordiamo
          la sessione 24 ore e 1 ora prima.
        </p>
      </StatusHeader>
    ) : (
      <StatusHeader
        tone="success"
        icon={<CheckCircle2 size={40} aria-hidden="true" />}
        title={isPast ? "Sessione conclusa" : "Sessione confermata"}
      >
        <p>{isPast ? "Questa sessione si è già svolta." : "Pagamento ricevuto, è tutto pronto."}</p>
      </StatusHeader>
    );
    actions = !isPast && (
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-semibold">Aggiungi al calendario</p>
          <div className="grid gap-2">
            <a className="btn btn-secondary" href={googleCalendarTemplateUrl(event)} target="_blank" rel="noopener noreferrer">
              <CalendarPlus size={17} aria-hidden="true" /> Google Calendar
            </a>
            <a className="btn btn-secondary" href={`/api/bookings/${booking.id}/ics`} download>
              <Download size={17} aria-hidden="true" /> Apple / Outlook (.ics)
            </a>
          </div>
          {booking.googleEventId && (
            <p className="hint">Già aggiunta in automatico al Google Calendar collegato.</p>
          )}
        </div>
        {!user.telegramLinked && integrations.telegram && (
          <div className="rounded-xl border border-line bg-paper p-4">
            <p className="font-semibold">Vuoi i promemoria su Telegram?</p>
            <p className="mt-0.5 mb-3 text-sm text-muted">
              Un messaggio 24 ore e 1 ora prima, così non te la dimentichi.
            </p>
            <TelegramConnectButton />
          </div>
        )}
        {viewer === "student" ? (
          hoursLeft >= FREE_CANCELLATION_HOURS ? (
            <CancelBookingButton
              bookingId={booking.id}
              confirmText={`Annulliamo la sessione? Ti rimborsiamo ${formatEur(booking.amountCents)} per intero.`}
            />
          ) : (
            <p className="text-sm text-muted">
              Mancano meno di {FREE_CANCELLATION_HOURS} ore: l&apos;annullamento gratuito non è più disponibile.
            </p>
          )
        ) : (
          <CancelBookingButton
            bookingId={booking.id}
            label="Annulla la sessione"
            confirmText="Annulliamo la sessione? Lo studente viene avvisato e rimborsato per intero."
          />
        )}
      </div>
    );
  } else if (booking.status === "expired") {
    header = (
      <StatusHeader tone="neutral" icon={<Clock size={40} aria-hidden="true" />} title="Il tempo per pagare è scaduto">
        <p>Non ti è stato addebitato nulla. Lo slot è tornato disponibile: se è ancora libero puoi prenotarlo di nuovo.</p>
      </StatusHeader>
    );
    actions = viewer === "student" && (
      <Link href={`${rebookHref}?slot=${slot.id}`} className="btn btn-primary btn-lg w-full">
        <RotateCcw size={17} aria-hidden="true" /> Scegli di nuovo un orario
      </Link>
    );
  } else {
    const refunded = booking.status === "refunded";
    header = (
      <StatusHeader
        tone="danger"
        icon={<XCircle size={40} aria-hidden="true" />}
        title={refunded ? "Sessione annullata e rimborsata" : "Prenotazione annullata"}
      >
        <p>
          {refunded
            ? viewer === "student"
              ? `Ti abbiamo rimborsato ${formatEur(booking.amountCents)}: l'accredito arriva sulla carta in 5–10 giorni lavorativi.`
              : "Lo studente è stato rimborsato per intero."
            : "Nessun addebito è stato effettuato."}
        </p>
      </StatusHeader>
    );
    actions = viewer === "student" && (
      <Link href={rebookHref} className="btn btn-primary btn-lg w-full">
        Vedi gli orari di {tutorFirst}
      </Link>
    );
  }

  return (
    <div>
      {header}
      <div className="grid gap-5 md:grid-cols-2 md:items-start">
        <Summary details={details} viewer={viewer} />
        {actions && <div className="card p-5">{actions}</div>}
      </div>
    </div>
  );
}
