import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/** Ricrea da zero lo schema del DB di test e applica le migrazioni reali. */
export default async function setup() {
  config({ path: ".env.local", quiet: true });
  config({ path: ".env", quiet: true });
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    console.warn("\n⚠ TEST_DATABASE_URL non impostata: i test di integrazione vengono saltati.\n");
    return;
  }
  if (url === process.env.DATABASE_URL) {
    throw new Error("TEST_DATABASE_URL coincide con DATABASE_URL: rifiuto di svuotare il DB principale.");
  }
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;");
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  } finally {
    await pool.end();
  }
}
