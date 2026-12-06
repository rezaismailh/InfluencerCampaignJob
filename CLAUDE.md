# CLAUDE.md — Tali

Tali adalah aplikasi **sourcing** lowongan kreator. Bukan alat eksekusi campaign.
**Baca `BRAND.md` sebelum membuat UI, copy, atau aset.** Warna, font, logo, dan nada mengikuti dokumen itu.
**Cara sistem bekerja ada di `docs/architecture.md`. Setup ada di `docs/setup.md`.**

## Keputusan produk yang memengaruhi kode

- Tidak ada akun publik. Admin masuk dengan kode email sekali pakai, hanya jika emailnya ada di `ADMIN_EMAILS`. Tidak ada login Google.
- Satu lowongan punya formulir sendiri (JSON di `jobs.form`) dan target notifikasi (niche, platform, tier, gender, negara).
- Pelanggan mengisi formulir publik tanpa akun: email, negara, wilayah, niche, username per platform, tier, gender, plus persetujuan UU PDP. Konfirmasi lewat email (double opt-in). Ubah data pakai kode 6 digit, bukan cookie dari magic link.
- Tier followers didefinisikan sekali di `lib/tiers.ts`. Pencocokan ada di `lib/match.ts` dan punya tes.
- Setiap lowongan punya Google Sheet sendiri. Lamaran tetap disimpan di `responses` kalau penulisan sheet gagal, lalu dicoba lagi lewat cron.
- Halaman publik harus jalan di browser dalam aplikasi (Instagram, Threads, Facebook, TikTok) dan WebView lama. Service worker tidak boleh menghalangi halaman.
- WhatsApp Cloud API dan OAuth resmi TikTok/Instagram adalah fase 2. Ada titik ekstensi, jangan membangunnya diam-diam.

## Stack

| Lapisan | Pilihan |
|---|---|
| Framework | **Next.js 16** (App Router, Server Actions) + **TypeScript**. Middleware bernama `proxy.ts` |
| Styling | **Tailwind CSS v4** + `styles/tokens.css` |
| Komponen UI | `components/ui` + ikon **Lucide** |
| Backend | **Supabase** Postgres, RLS, Storage. Bukan Supabase Auth |
| Form | Server Actions + **Zod** + react-hook-form di klien |
| i18n | **next-intl** tanpa prefix URL. `id` default, `en` |
| Email | **Resend** lewat `lib/email` |
| Sheet | Google Sheets API, service account, `lib/sheets` |
| Hosting | **Railway**, cron memanggil `/api/cron/deliver` |

## Konvensi

- Mobile-first. Uji di lebar 360px.
- Semua warna dari token. Jangan menulis hex di komponen. Email boleh memakai hex karena klien email tidak membaca variabel CSS.
- Semua teks UI lewat `messages/id.json` dan `messages/en.json`. Jalankan `npm run i18n`.
- Semua tabel memakai RLS. Kunci anon tidak boleh membaca tabel.
- Jangan mengandalkan cookie pihak ketiga atau `localStorage`. `?lang=` harus tetap bekerja.
- Aset logo ada di `public/brand/` dan `public/icons/`. Pakai SVG, jangan menggambar ulang wordmark dengan teks.

## Pemeriksaan sebelum commit

```bash
npm run lint && npm run typecheck && npm test && npm run i18n && npm run build && npm run db:test
```

## Struktur

```
app/                  daftar lowongan, formulir, langganan, admin
app/api/cron/deliver  antrean email + ulang sheet yang gagal
components/ui/        komponen berbrand
lib/                  pencocokan, tier, sheet, email, store
messages/             id.json, en.json
supabase/migrations/  skema sourcing + RLS
tests/                unit (vitest) dan e2e (playwright)
```
