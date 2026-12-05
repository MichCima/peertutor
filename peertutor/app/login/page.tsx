import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Accedi" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function LoginContent({ searchParams }: Props) {
  const query = await searchParams;
  const next = safeNextPath(typeof query.next === "string" ? query.next : undefined);
  const user = await getCurrentUser();
  if (user) redirect(next);
  const resuming = next.includes("prenota=1");

  return (
    <>
      <h1 className="text-3xl font-extrabold">
        {resuming ? "Ultimo passo prima di pagare" : "Entra in Ripasso"}
      </h1>
      <p className="mt-2 mb-6 text-muted">
        {resuming
          ? "Ci serve solo sapere a chi confermare la prenotazione. L'orario che hai scelto ti aspetta: dopo l'accesso vai dritto al pagamento."
          : "Un solo account per prenotare sessioni e, se vuoi, per offrirle come tutor."}
      </p>
      <LoginForm next={next} demoMode={env.demoMode} resuming={resuming} />
    </>
  );
}

export default function LoginPage(props: Props) {
  return (
    <div className="container-page max-w-md py-10 sm:py-14">
      <Suspense fallback={<div className="skeleton h-96 w-full" aria-busy="true" />}>
        <LoginContent {...props} />
      </Suspense>
    </div>
  );
}
