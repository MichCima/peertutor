import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
/** Tipo della transazione passato a `db.transaction(async (tx) => ...)`. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

type Globals = { __ripassoPool?: Pool; __ripassoDb?: Db };
const globals = globalThis as unknown as Globals;

export function createPool(connectionString: string): Pool {
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  const pool = new Pool({
    connectionString,
    max: Number(process.env.DB_POOL_MAX ?? 10),
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl:
      isLocal || /sslmode=disable/.test(connectionString)
        ? undefined
        : { rejectUnauthorized: false },
  });
  // Un errore su una connessione idle non deve far crashare il processo.
  pool.on("error", (err) => console.error("[db] pool error:", err.message));
  return pool;
}

/** Pool e client condivisi (riusati tra hot-reload e invocazioni serverless calde). */
export function getDb(): Db {
  if (!globals.__ripassoDb) {
    globals.__ripassoPool = createPool(env.databaseUrl);
    globals.__ripassoDb = drizzle(globals.__ripassoPool, { schema });
  }
  return globals.__ripassoDb;
}

export async function closeDb(): Promise<void> {
  await globals.__ripassoPool?.end();
  globals.__ripassoPool = undefined;
  globals.__ripassoDb = undefined;
}

/** Proxy comodo: `db.select()...` senza chiamare getDb() ovunque. */
export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const value = real[prop];
    return typeof value === "function"
      ? (value as (...a: unknown[]) => unknown).bind(real)
      : value;
  },
});

export { schema };

/** Estrae il codice SQLSTATE da un errore pg (anche se incapsulato da Drizzle). */
export function pgErrorCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let i = 0; i < 5 && current && typeof current === "object"; i++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export const PG_UNIQUE_VIOLATION = "23505";
export const PG_EXCLUSION_VIOLATION = "23P01";
export const PG_SERIALIZATION_FAILURE = "40001";
export const PG_DEADLOCK = "40P01";
