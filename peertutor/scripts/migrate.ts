import "./load-env";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createPool } from "../lib/db";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL non impostata: crea .env.local partendo da .env.example");
    process.exit(1);
  }
  const pool = createPool(url);
  try {
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    console.log("✓ Migrazioni applicate");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Migrazione fallita:", err);
  process.exit(1);
});
