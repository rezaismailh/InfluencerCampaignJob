# Setup

Tali sourcing needs a new Supabase project, a Resend API key, a Google service account, and an admin allowlist. Do not point this app at the old campaign database. The schema replaces that product.

## 1. Supabase

1. Create a project in the Singapore region.
2. Run `supabase/migrations/20261206000000_sourcing.sql` once in the SQL editor, or `npx supabase db push` after linking.
3. In **Project Settings → API**, copy the project URL, the anon key, and the service role key into the environment.
4. Authentication providers can stay off. Admins do not use Supabase Auth. The service role key is used only on the server.
5. The migration creates a public Storage bucket named `submissions` (5 MB, jpeg/png/webp/pdf/mp4) and a read policy so sheet links keep working. Uploads happen with the service role, under a random path.

Tables: `jobs`, `subscribers`, `responses`, `notification_queue`, `admin_codes`. Row level security is on and there are no policies for the anon key. Visitors can only call `list_open_jobs`, `get_open_job`, and `submit_response`.

## 2. Admin allowlist and sessions

Set `ADMIN_EMAILS` to the team addresses, separated by commas. A person not on that list can submit the login form and will see the same “check your email” screen, but no code is sent.

Set `SESSION_SECRET` (16+ characters). It signs the admin cookie and the unsubscribe links in every email. Rotating it signs everyone out and invalidates old unsubscribe links.

Admin login is a 6-digit code emailed by Resend. It lasts 10 minutes. There is no Google login and no public signup.

## 3. Email (Resend)

1. Verify the domain in Resend.
2. Set `RESEND_API_KEY` and `EMAIL_FROM` (`Tali <notifikasi@your-domain>`).
3. The app sends confirmation, edit codes, admin codes, and job alerts. Each message includes an unsubscribe link. Confirmation and unsubscribe do not run on a bare GET, so mail scanners that prefetch links do not subscribe or unsubscribe anyone. The recipient presses a button on the page.

## 4. Google Sheets

1. In Google Cloud, create a service account.
2. Enable the **Google Sheets API** and the **Google Drive API**.
3. Create a JSON key. Put `client_email` in `GOOGLE_SERVICE_ACCOUNT_EMAIL`. Put `private_key` in `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` with newlines escaped as `\n`.
4. Set `GOOGLE_SHEET_SHARE_WITH` to the inboxes that should open every new sheet. The admin who publishes is added as well.

Publishing a job creates a spreadsheet owned by the service account, writes a header row from the form fields, and shares it. Each application is stored in `responses` first. The sheet append is then attempted. If Google errors, the row stays `failed` and `POST /api/cron/deliver` retries it. New form fields are added as columns at the end so older rows do not shift.

## 5. App host

Railway (or anything that runs `npm run build` and `npm start`) in a region close to Singapore.

| Variable | Required |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Yes |
| `NEXT_PUBLIC_SITE_URL` | Yes, no trailing slash. Used in email links. |
| `SESSION_SECRET` | Yes |
| `ADMIN_EMAILS` | Yes |
| `EMAIL_FROM`, `RESEND_API_KEY` | Yes, or no email is sent |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Yes, or applications stay in the database only |
| `GOOGLE_SHEET_SHARE_WITH` | Recommended |
| `CRON_SECRET` | Yes, if you run the cron |
| `ENABLE_PWA` | No. Leave unset |

Cron, every few minutes:

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/deliver
```

That call sends the next batch of job emails (25) and retries failed sheet rows.

## 6. Local

```bash
npm install
cp .env.example .env.local
npm run dev
```

`DATA_DRIVER=memory` runs the UI with seed data and no Supabase. It is for local preview and Playwright. Do not set it in production.

## 7. Bot keys and MCP

A human admin creates a key at **Admin → Bots**. The secret is shown once and looks like `tali_…`. Tali stores only its hash. Revoking a key cuts it off immediately.

Send it as `Authorization: Bearer tali_…`.

- REST: `https://<domain>/api/admin/…` (see [`docs/api.md`](api.md))
- MCP (Streamable HTTP): `https://<domain>/api/mcp`

The same key works for both. Read is always on. Write covers creating and editing jobs. Notify is required to send subscriber email. Deleting a job and sending email also need `"confirm": true`. Publishing a job that targets everyone needs `"confirmAll": true`.

For a Grok bot or any MCP client, add a Streamable HTTP connector:

| Field | Value |
| --- | --- |
| URL | `https://<domain>/api/mcp` |
| Header | `Authorization: Bearer tali_…` |

There is no browser login on this path. The bot does not receive subscriber email addresses. Every call is listed under **Admin → Audit**. Keys are limited to 60 requests a minute per app process.

Checks:

```bash
npm run lint && npm run typecheck && npm test && npm run i18n && npm run build
npm run db:test
npm run test:e2e   # after a production build; starts the app itself
```
