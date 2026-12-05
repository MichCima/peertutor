"use client";

import { CalendarCheck, ChevronDown, LayoutDashboard, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { hardNavigate } from "@/lib/api-client";
import { Avatar } from "./avatar";

export function UserMenu({ name, isTutor }: { name: string; isTutor: boolean }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function logout() {
    setLeaving(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    // Navigazione completa: azzera ogni stato lato client legato alla sessione.
    hardNavigate("/");
  }

  const go = (href: string) => () => {
    setOpen(false);
    router.push(href);
  };

  return (
    <div className="relative" ref={ref}>
      {isTutor && (
        <Link href="/dashboard" className="btn btn-ghost btn-sm mr-1 hidden sm:inline-flex">
          Dashboard
        </Link>
      )}
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full py-1 pr-2 pl-1 hover:bg-primary-soft"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menu di ${name}`}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar name={name} size={34} />
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="card absolute right-0 mt-2 w-60 overflow-hidden p-1.5 shadow-(--shadow-pop)"
        >
          <p className="truncate px-3 py-2 text-sm font-semibold">{name}</p>
          <button role="menuitem" className="menu-item" onClick={go("/bookings")}>
            <CalendarCheck size={17} aria-hidden="true" /> Le mie prenotazioni
          </button>
          <button role="menuitem" className="menu-item" onClick={go("/dashboard")}>
            <LayoutDashboard size={17} aria-hidden="true" />
            {isTutor ? "Dashboard tutor" : "Diventa tutor"}
          </button>
          <button role="menuitem" className="menu-item" onClick={go("/profile")}>
            <UserRound size={17} aria-hidden="true" /> Profilo e notifiche
          </button>
          <button role="menuitem" className="menu-item text-danger" onClick={logout} disabled={leaving}>
            <LogOut size={17} aria-hidden="true" /> {leaving ? "Uscita…" : "Esci"}
          </button>
        </div>
      )}
    </div>
  );
}
