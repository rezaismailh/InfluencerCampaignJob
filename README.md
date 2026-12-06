# Tali

Sourcing app for creator jobs. The Tali team publishes a brief with its own form. People subscribe without an account and get an email when a job matches their niche, platform, follower tier, gender, and country. Applications are saved in the database and appended to that job's Google Sheet.

Brand: [`BRAND.md`](BRAND.md). Setup: [`docs/setup.md`](docs/setup.md). How it fits together: [`docs/architecture.md`](docs/architecture.md).

## Stack

- Next.js 16 (App Router, Server Actions) + TypeScript
- Tailwind CSS v4, tokens in `styles/tokens.css`
- Supabase Postgres, RLS, and Storage. Admin login is a one-time code via Resend, not Supabase Auth
- next-intl (`id` default, `en`), Zod, react-hook-form
- Google Sheets API with a service account
- Optional service worker. It does not intercept requests and stays off unless `ENABLE_PWA=1`

## Local

```bash
npm install
cp .env.example .env.local
npm run dev
```

`DATA_DRIVER=memory` previews the UI without Supabase. Do not use it in production.

```bash
npm run lint && npm run typecheck && npm test && npm run i18n && npm run build
npm run db:test
npm run test:e2e
```

`npm run db:test` applies `supabase/migrations` on a throwaway Postgres and runs `supabase/tests/rls_and_rules.sql`.
