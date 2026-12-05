import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "./logo";
import { UserMenu } from "./user-menu";

async function HeaderNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <Link href="/profile?tutor=1" className="btn btn-ghost btn-sm hidden sm:inline-flex">
          Diventa tutor
        </Link>
        <Link href="/login" className="btn btn-secondary btn-sm">
          Accedi
        </Link>
      </>
    );
  }
  return <UserMenu name={user.name} isTutor={user.isTutor} />;
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <Logo />
        <nav aria-label="Navigazione principale" className="flex items-center gap-1.5 sm:gap-2">
          <Link href="/tutors" className="btn btn-ghost btn-sm">
            Trova un tutor
          </Link>
          <Suspense fallback={<span className="skeleton h-9 w-20" />}>
            <HeaderNav />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
