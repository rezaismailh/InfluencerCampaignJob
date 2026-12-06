# Architecture

Tali is a sourcing app. Creators do not have accounts. The internal team publishes a job, builds a form for it, and emails confirmed subscribers who match the job's target. Applications are backed up in Postgres and appended to that job's Google Sheet.

## Request paths

Public pages are server-rendered. The forms POST to normal route handlers (`/api/apply`, `/api/subscribe`, and the confirm, edit, and unsubscribe routes), then the handler redirects. That still works when a WebView sends `Origin: null`, which Next.js rejects for Server Actions. Client script validates with Zod and react-hook-form and only stops the submit when the input is wrong. Admin forms stay Server Actions; those are used from a normal browser.

`?lang=id` or `?lang=en` selects the language for that request and, when the browser accepts it, stores it in the first-party `NEXT_LOCALE` cookie. If cookies are blocked, the query parameter still works. There is no locale prefix in the URL.

In-app browsers (Instagram, Threads, Facebook, TikTok, LINE, and generic Android WebViews) get a hint with an “open in browser” link. The hint does not cover the page and the script does not redirect. The service worker is unregistered unless `ENABLE_PWA=1`, and it is never registered in those browsers. The worker does not intercept fetches.

## Data

`DATA_DRIVER=memory` keeps everything in the Node process (preview and tests). Otherwise the server uses the Supabase service role. The anon key cannot read tables. RLS is enabled with no anon policies. Three security-definer functions are granted to anon: list open jobs (no sheet id, no form), get one published job (includes the form, not the sheet), and submit a response for a job that is still open.

Matching lives in `lib/match.ts`, not in SQL, so there is one definition:

- The subscriber must be confirmed and not unsubscribed.
- Empty criterion means “no filter on this dimension”.
- Country, tier, and gender must be in the job's list when that list is non-empty.
- Niche and platform match when there is any overlap.
- A job with every dimension empty matches every confirmed subscriber. Publishing that job requires an explicit checkbox.

Follower tiers are defined only in `lib/tiers.ts` (nano under 10k, micro 10k–99,999, macro 100k–999,999, mega 1M and above). The form stores the tier the person picked. It does not store a follower count, because the app does not read platform APIs yet.

Region is collected and shown to admins. It is not part of matching. Country is an ISO code.

## Jobs, sheets, mail

A job stores bilingual title, description, and compensation, plus the form JSON and the target JSON. Compensation is free text, not integer rupiah, because a job may not be priced in IDR.

On publish the app creates the spreadsheet if Google is configured, enqueues one email row per matching subscriber (`notification_queue`, unique per job, subscriber, and channel), and sends the first batch of 25. The cron route sends the rest and retries sheet writes. A subscriber who unsubscribes or no longer matches is skipped at send time.

File fields go to the `submissions` bucket. The sheet cell is the public URL. The database row is written before the sheet call.

Channels: `lib/channels/types.ts` describes email and WhatsApp. Only email is implemented. The queue already allows `channel = 'whatsapp'`. `lib/social-connect.ts` is the placeholder for TikTok Login Kit and the Instagram API (creator and business accounts). Neither is wired to a route.

Bots use a bearer key (`bot_keys`, hash only) on `/api/admin/*` and on the Streamable HTTP MCP endpoint `/api/mcp`. Both call `lib/bot/ops.ts`, which validates jobs with `lib/job-schema.ts` — the same function the admin screen uses. Deletes and notification sends require `confirm: true`. Each accepted key's calls are appended to `audit_events`.

## Phase 2 (not built)

- WhatsApp Cloud API notifications, using the official business platform. Implement `lib/channels/whatsapp.ts` and enqueue `channel = 'whatsapp'` from the same matcher.
- Official OAuth: TikTok Login Kit and Instagram API for creator/business accounts, behind `SocialConnectProvider`. No scrapers.

## Decisions worth a second look

- 100,000 followers is macro and 1,000,000 is mega. Change `lib/tiers.ts` if the bands should differ.
- People self-report a tier. Changing the bands later does not reclassify existing rows.
- Duplicate applications are allowed. There is no account to dedupe against.
- Admin auth is an app-issued code via Resend, not Supabase Auth, so there is no public signup path and the allowlist is checked before a code is sent.
