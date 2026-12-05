/**
 * Navigazione con ricaricamento completo. Usata SOLO quando cambia la sessione
 * (login, logout) o lo stato di pagamento: garantisce che header e pagine
 * ripartano dal server con i cookie nuovi, senza cache client residue.
 */
export function hardNavigate(path: string): void {
  window.location.href = path;
}

/** Helper lato client: chiama le API e restituisce sempre un esito tipizzato, mai un'eccezione. */
export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; message: string; data: Record<string, unknown> };

export async function api<T = Record<string, unknown>>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: init.body ? { "content-type": "application/json" } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.ok) return { ok: true, status: res.status, data: data as T };
    return {
      ok: false,
      status: res.status,
      error: typeof data.error === "string" ? data.error : "UNKNOWN",
      message:
        typeof data.message === "string"
          ? data.message
          : "Qualcosa è andato storto. Riprova tra poco.",
      data,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "NETWORK",
      message: "Connessione assente o instabile. Controlla la rete e riprova.",
      data: {},
    };
  }
}
