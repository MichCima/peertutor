import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";

/** Formato unico degli errori API: `{ error: CODICE, message: testo in italiano }`. */
export function apiError(
  status: number,
  error: string,
  message: string,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json({ error, message, ...extra }, { status });
}

export const errors = {
  unauthorized: () =>
    apiError(401, "UNAUTHORIZED", "Devi accedere per continuare."),
  forbidden: (message = "Non hai i permessi per questa operazione.") =>
    apiError(403, "FORBIDDEN", message),
  notFound: (message = "Risorsa non trovata.") =>
    apiError(404, "NOT_FOUND", message),
  rateLimited: (retryAfterS: number) =>
    NextResponse.json(
      {
        error: "RATE_LIMITED",
        message: "Troppe richieste in poco tempo. Riprova tra qualche secondo.",
      },
      { status: 429, headers: { "Retry-After": String(retryAfterS) } },
    ),
  internal: () =>
    apiError(500, "INTERNAL_ERROR", "Qualcosa è andato storto. Riprova tra poco."),
};

type Parsed<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

/** Legge e valida il body JSON con zod; in caso di errore restituisce un 400 leggibile. */
export async function parseJson<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<Parsed<z.infer<S>>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: apiError(400, "INVALID_JSON", "Il corpo della richiesta non è JSON valido."),
    };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    return {
      ok: false,
      response: apiError(
        400,
        "VALIDATION_ERROR",
        first?.message ?? "Dati non validi.",
        { field: first?.path.join(".") || undefined },
      ),
    };
  }
  return { ok: true, data: result.data };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

/** Avvolge un route handler: qualsiasi eccezione non gestita diventa un 500 JSON pulito. */
export function handle<A extends unknown[]>(
  name: string,
  fn: (...args: A) => Promise<Response>,
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err) {
      // Gli errori di controllo di Next (redirect, bail-out del prerender…) devono risalire.
      unstable_rethrow(err);
      console.error(`[api] ${name} failed:`, err instanceof Error ? err.stack : err);
      return errors.internal();
    }
  };
}

export const uuidSchema = z.uuid({ message: "Identificativo non valido." });
