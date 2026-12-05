/**
 * Accesso centralizzato alle variabili d'ambiente.
 * Tutto è letto in modo lazy così che build e test non richiedano segreti,
 * e ogni integrazione opzionale possa degradare in silenzio.
 */

function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== "" ? value.trim() : undefined;
}

export const env = {
  get databaseUrl(): string {
    const url = read("DATABASE_URL");
    if (!url) throw new Error("DATABASE_URL non impostata");
    return url;
  },
  get appUrl(): string {
    const explicit = read("APP_URL");
    if (explicit) return explicit.replace(/\/$/, "");
    const vercel = read("VERCEL_PROJECT_PRODUCTION_URL") ?? read("VERCEL_URL");
    if (vercel) return `https://${vercel}`;
    return "http://localhost:3000";
  },
  get authSecret(): string {
    const secret = read("AUTH_SECRET");
    if (secret) return secret;
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET non impostata");
    }
    return "dev-only-insecure-secret-change-me-please";
  },
  get demoMode(): boolean {
    return read("DEMO_MODE") === "true";
  },
  get platformFeePercent(): number {
    const raw = Number(read("PLATFORM_FEE_PERCENT") ?? "12");
    return Number.isFinite(raw) && raw >= 0 && raw <= 50 ? raw : 12;
  },
  get stripeSecretKey() {
    return read("STRIPE_SECRET_KEY");
  },
  get stripeWebhookSecret() {
    return read("STRIPE_WEBHOOK_SECRET");
  },
  get telegramBotToken() {
    return read("TELEGRAM_BOT_TOKEN");
  },
  get telegramBotUsername() {
    return read("TELEGRAM_BOT_USERNAME")?.replace(/^@/, "");
  },
  get telegramWebhookSecret() {
    return read("TELEGRAM_WEBHOOK_SECRET");
  },
  get googleClientId() {
    return read("GOOGLE_CLIENT_ID");
  },
  get googleClientSecret() {
    return read("GOOGLE_CLIENT_SECRET");
  },
  get resendApiKey() {
    return read("RESEND_API_KEY");
  },
  get emailFrom(): string {
    return read("EMAIL_FROM") ?? "Ripasso <onboarding@resend.dev>";
  },
  get cronSecret() {
    return read("CRON_SECRET");
  },
};

export const integrations = {
  get stripe() {
    return Boolean(env.stripeSecretKey);
  },
  /** Checkout simulato: solo se Stripe non è configurato E siamo in demo. */
  get mockPayments() {
    return !env.stripeSecretKey && env.demoMode;
  },
  get telegram() {
    return Boolean(env.telegramBotToken && env.telegramBotUsername);
  },
  get google() {
    return Boolean(env.googleClientId && env.googleClientSecret);
  },
  get email() {
    return Boolean(env.resendApiKey);
  },
};
