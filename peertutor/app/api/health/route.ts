import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { integrations } from "@/lib/env";

/** Controllo rapido pre-demo: DB raggiungibile e quali integrazioni sono attive. */
export async function GET() {
  await connection();
  try {
    await db.execute(sql`select 1`);
    return Response.json({
      ok: true,
      db: "up",
      stripe: integrations.stripe ? "configured" : integrations.mockPayments ? "mock" : "missing",
      telegram: integrations.telegram,
      googleCalendar: integrations.google,
      email: integrations.email,
    });
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
}
