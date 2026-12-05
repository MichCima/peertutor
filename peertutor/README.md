# Ripasso — app

App Next.js di Ripasso. Setup, architettura e decisioni sono nel [README principale](../README.md);
i passi di deploy in [DEPLOY_CHECKLIST.md](../DEPLOY_CHECKLIST.md).

```bash
npm install
cp .env.example .env.local
npm run db:migrate && npm run db:seed
npm run dev
```

| Script | Cosa fa |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` · `npm run typecheck` | ESLint · `next typegen && tsc --noEmit` |
| `npm run db:migrate` · `db:seed` | Migrazioni Drizzle (`drizzle/`) · dati demo idempotenti |
| `npm run db:generate` | Genera una nuova migrazione dallo schema |
| `npm test` | Vitest (unit + integrazione su `TEST_DATABASE_URL`) |
| `npm run test:concurrency` | 20 prenotazioni parallele sullo stesso slot → deve passarne 1 |
