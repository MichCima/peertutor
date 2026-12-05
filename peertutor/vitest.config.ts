import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { defineConfig } from "vitest/config";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

// I test di integrazione girano su un Postgres VERO e separato (TEST_DATABASE_URL),
// che viene svuotato a ogni run. Senza, vengono saltati (restano i test unitari).
const testDb = process.env.TEST_DATABASE_URL ?? "";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 20_000,
    env: {
      DATABASE_URL: testDb,
      HAS_TEST_DB: testDb ? "1" : "",
      AUTH_SECRET: "test-secret-test-secret-test-secret-1234",
      DEMO_MODE: "false",
      PLATFORM_FEE_PERCENT: "12",
      // Chiavi finte: servono solo a firmare/verificare i webhook in locale, nessuna chiamata a Stripe.
      STRIPE_SECRET_KEY: ["sk", "test", "vitestdummy"].join("_"),
      STRIPE_WEBHOOK_SECRET: ["whsec", "vitestdummy"].join("_"),
      TELEGRAM_BOT_TOKEN: "",
      RESEND_API_KEY: "",
      GOOGLE_CLIENT_ID: "",
    },
  },
});
