# Admin API and MCP

Bots call these routes with `Authorization: Bearer tali_…`. Human admins create and revoke keys in the app. The secret is stored only as a hash.

A key always includes `read`. Add `write` to change jobs and `notify` to email subscribers. Requests over 60 per minute from one key receive `429`.

Responses look like `{ "ok": true, ... }` or `{ "ok": false, "error": "<code>" }`. Job bodies use the same schema as the admin form (`lib/job-schema.ts`).

Subscriber payloads never include email addresses. They include country, region, niches, platform usernames, tier, gender, locale, and status.

## Jobs

| Method | Path | Scope | Notes |
| --- | --- | --- | --- |
| GET | `/api/admin/jobs` | read | Every job, including drafts |
| POST | `/api/admin/jobs` | write | JSON job body. Creates a draft |
| GET | `/api/admin/jobs/:id` | read | One job, including `sheetUrl` |
| PATCH | `/api/admin/jobs/:id` | write | Replaces editable fields. Does not publish |
| POST | `/api/admin/jobs/:id/publish` | write | Publishes and emails new matches. Idempotent. Body `{ "confirmAll": true }` when every target dimension is empty |
| POST | `/api/admin/jobs/:id/close` | write | Idempotent |
| DELETE | `/api/admin/jobs/:id` | write | Body `{ "confirm": true }` |
| GET | `/api/admin/jobs/:id/responses` | read | Applications plus the sheet link |
| GET | `/api/admin/jobs/:id/notify` | read | Who would match. Does not send |
| POST | `/api/admin/jobs/:id/notify` | notify | Body `{ "confirm": true }`. People already queued are skipped |

## Other

| Method | Path | Scope |
| --- | --- | --- |
| GET | `/api/admin/subscribers?q=&country=&niche=&platform=&tier=&limit=` | read |
| GET | `/api/admin/stats` | read |

`q` matches username, country, niche, or tier. It does not search email.

## Job body

```json
{
  "title": { "id": "Ulasan", "en": "Review" },
  "description": { "id": "", "en": "" },
  "brand": "Nila Lab",
  "deadline": "2026-12-31",
  "compensation": { "id": "Rp 500.000", "en": "Rp 500,000" },
  "form": [
    {
      "id": "f_name",
      "type": "short_text",
      "label": { "id": "Nama", "en": "Name" },
      "help": { "id": "", "en": "" },
      "required": true,
      "options": []
    }
  ],
  "criteria": {
    "niches": ["beauty"],
    "platforms": ["instagram"],
    "tiers": ["nano"],
    "genders": [],
    "countries": ["ID"]
  }
}
```

Field types: `short_text`, `long_text`, `single_choice`, `multiple_choice`, `dropdown`, `number`, `url`, `email`, `phone`, `file`. Choice types need at least two options, each labeled in both languages. An empty criteria list means “everyone” for that dimension.

## MCP

`POST`, `GET`, and `DELETE` on `/api/mcp` speak Streamable HTTP. Tools: `list_jobs`, `get_job`, `create_job`, `update_job`, `publish_job`, `close_job`, `delete_job`, `list_responses`, `preview_notifications`, `send_notifications`, `list_subscribers`, `stats`.

`delete_job` and `send_notifications` require `confirm: true`. `publish_job` takes optional `confirmAll`. Publishing and sending are idempotent: a second call does not email someone who is already queued for that job.
