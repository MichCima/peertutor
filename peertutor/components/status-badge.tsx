import type { Booking } from "@/lib/db/schema";

const MAP: Record<Booking["status"], { label: string; className: string }> = {
  pending_payment: { label: "In attesa di pagamento", className: "badge-warning" },
  confirmed: { label: "Confermata", className: "badge-success" },
  cancelled: { label: "Annullata", className: "badge-danger" },
  refunded: { label: "Rimborsata", className: "badge-danger" },
  expired: { label: "Scaduta", className: "badge-neutral" },
};

export function BookingStatusBadge({ status }: { status: Booking["status"] }) {
  const { label, className } = MAP[status];
  return <span className={`badge ${className}`}>{label}</span>;
}
