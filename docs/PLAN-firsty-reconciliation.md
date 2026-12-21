# Rencana: Firsty webhook, rekonsiliasi, dan biaya bulanan eSIM

Status: **rencana, belum ada kode**. Dibuat 2026-12-21 dari audit `firsty-order.ts`,
`firsty-webhook(.server).ts`, `esim-reconciliation.ts`, `travel-finance-reconcile.server.ts`,
`firsty-catalog.ts`. Aturan `AGENTS.md` berlaku (end-to-end pelanggan + Admin, uang ditentukan server).

## Hasil audit

| Cek                                                       | Hasil                                                    |
| --------------------------------------------------------- | -------------------------------------------------------- |
| `externalProfileId` unik per order                        | OK: `transactionId`                                      |
| `X-Idempotency-Key` pada order                            | OK: `firstyPost` mewajibkan key, diisi `transactionId`   |
| `externalTransactionId` pada paket                        | OK                                                       |
| Tanda tangan webhook, batas ukuran, dedupe `webhook-id`   | OK                                                       |
| Event hanya sebagai pemicu, data dibaca ulang dari Firsty | OK                                                       |
| Pencocokan event ke order                                 | **BUG** (lihat A)                                        |
| Event datang sebelum order tersimpan                      | **Hilang** (lihat B)                                     |
| Rekonsiliasi terjadwal untuk Firsty                       | **Tidak ada** (lihat C)                                  |
| Biaya order €0.75                                         | Sudah masuk modal paket (`esim.order`), ikut kena markup |
| Biaya bulanan €0.66 (`esim.recurring`)                    | **Belum masuk harga** (lihat D)                          |

`travel-finance-reconcile.server.ts` adalah rekonsiliasi buku Mayar, bukan Firsty. `esim-reconciliation.ts`
masih bentuk eSIM Access (injeksi `query`, tanpa pemanggil Firsty).

## Tugas

### A. Perbaiki pencocokan event ke order (risiko: rendah, size: S)

`findOrderId` membandingkan `provider_order_no = esimReference`, padahal yang tersimpan adalah
`profileReference:esimReference` (`firstyOrderNo`). Jadi hanya cocok lewat ICCID, dan event paket
(tanpa ICCID) tidak pernah cocok.

- Cocokkan `split_part(provider_order_no, ':', 2) = esimReference` atau `provider_order_no like '%:' || esimReference`.
- Terima juga `externalTransactionId` / `externalProfileId` dari payload (sama dengan id order Djiwa).
- Acceptance: tes unit untuk event `package.activated` tanpa ICCID yang menemukan order.
- files_hint: `src/lib/firsty-webhook.server.ts`, `src/lib/firsty-webhook.ts`, `src/test/`.

### B. Jangan buang event yang datang lebih dulu dari order (risiko: sedang, size: S, depends_on: A)

Saat ini event tak cocok dijawab 200 dan fingerprint-nya disimpan, jadi retry dari Firsty tidak
pernah diproses ulang. Aturan dokumen: jika `externalTransactionId` adalah milik kita tapi belum
tersimpan, jawab 503 agar Firsty mengirim ulang. Event tanpa id milik kita cukup di-ack.

- Acceptance: tes: event dengan id Djiwa yang belum ada order dijawab 503 dan tidak menyimpan fingerprint.

### C. Rekonsiliasi terjadwal order Firsty (risiko: sedang, size: M, depends_on: A)

Firsty berhenti retry setelah jendela retry. Tambah job periodik untuk order `PROVISIONING`/`READY`
yang belum final: `fetchFirstyEsim` (sudah ada) lalu `refreshTravelOrderProvisioning`.

- Ganti/singkirkan `esim-reconciliation.ts` bila tak ada pemanggil lain (cek `esim-operational-lifecycle.test.ts`).
- Admin: tampilkan jumlah order yang diperbaiki rekonsiliasi di panel Firsty (end-to-end).
- Acceptance: order yang webhook-nya terlewat berubah ke READY setelah job berjalan; ada tes.

### D. Biaya bulanan eSIM aktif ke harga produk (risiko: tinggi karena uang, requires_approval: true, size: M)

`/billing/prices` mengembalikan `esim.order` 75 sen dan `esim.recurring` 66 sen. `firstyPlanCostEur`
hanya memakai yang pertama.

- Tambah `firstyRecurringFeeEur(priceList)` di `firsty-catalog.ts` dan masukkan ke `FirstyPlanCost`
  sebagai `recurringFeeEur` dan `recurringMonths`.
- Modal paket = GB × tarif + biaya order + `recurringFeeEur × recurringMonths`.
- Admin (`admin-firsty.server.ts`, `admin.catalog.tsx`): tampilkan rincian modal (data, order, bulanan).
- Acceptance: tes harga untuk paket 7, 30, dan 90 hari; rincian tampil di Admin.
- **Belum diputuskan:** definisi "active" dan jumlah bulan (lihat pertanyaan di bawah).

### E. Langganan eSIM Firsty (opsional, fase 2, risiko: tinggi)

API masih eksperimental. Tidak dikerjakan sebelum produk Djiwa Plus (`docs/PLAN-pricing-langganan.md`)
memutuskan butuh paket yang memperpanjang sendiri.

## Pertanyaan terbuka

Dokumen publik tidak menjelaskan kapan biaya `esim.recurring` mulai dan berhenti dihitung.
Asumsi yang disarankan: satu kali per 30 hari masa berlaku paket, minimal 1 bulan, dihitung sejak
eSIM aktif. Perlu konfirmasi dengan invoice bulan pertama atau sales Firsty sebelum D dikerjakan.

---

# Bagian 2: Kesesuaian aplikasi dengan seluruh dokumen Firsty (2026-12-21)

Dibanding seluruh dokumen (concepts, getting-started, API reference). Yang dipakai kode sekarang hanya:
`POST /auth/token`, `GET /catalog/packages`, `GET /billing/prices`, `GET /billing`, `POST` order eSIM,
`GET` eSIM dan `GET` paket eSIM, plus penerima webhook. Selebihnya belum ada.

## Matriks fitur

| Fitur Firsty                                                                                     | Di aplikasi                                           | Status                                 |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | -------------------------------------- |
| Token cache 24 jam, retry 401 sekali                                                             | `firsty.ts`                                           | Sesuai                                 |
| Order eSIM + paket, idempotency, external ids                                                    | `firsty-order.ts`                                     | Sesuai                                 |
| Katalog + harga + saldo + FX                                                                     | `firsty.ts`, `firsty-catalog.ts`                      | Sesuai (fee bulanan belum, lihat D)    |
| Webhook: tanda tangan, dedupe                                                                    | `firsty-webhook*.ts`                                  | Sesuai                                 |
| Webhook: pencocokan, event lebih dulu dari order                                                 |                                                       | Bug (A, B)                             |
| Webhook: event paket (`package.usage`, `.usage.threshold`, `.throttled`, `.exhausted`, `.ended`) | hanya `esim.faulted`/`terminated` ditangani           | **Kurang**                             |
| Pemakaian data (get usage, history, sessions)                                                    | `esim-stored-usage` hanya baca notifikasi eSIM Access | **Kurang** untuk Firsty                |
| Top-up data = order paket baru di eSIM yang sama                                                 | belum ada jalur Firsty                                | **Kurang**                             |
| Penanganan 402, 409, 423, 429                                                                    | hanya 401                                             | **Kurang**                             |
| Pemasangan: deep link, QR, manual                                                                | `esim-install-link.ts`                                | Perlu dicek terhadap format LPA Firsty |
| Lifecycle (suspend/resume/terminate), swap, ganti layanan                                        | tidak ada                                             | Belum (opsional)                       |
| Aktivasi tertunda (`on_country_entry`, `on_esim_install`, `on_request`)                          | tidak ada                                             | Belum (eksperimental)                  |
| Subscriptions                                                                                    | tidak ada                                             | Belum (eksperimental)                  |
| Number porting, registrasi nomor, SMS/suara                                                      | tidak ada                                             | Di luar lingkup (hanya lewat sales)    |
| Manajemen webhook via API (`/management/webhooks`, rotate secret)                                | manual di partner area                                | Belum                                  |
| Rekonsiliasi terjadwal                                                                           | tidak ada                                             | Belum (C)                              |

## Tugas tambahan (urutan prioritas)

Semua tugas wajib end-to-end: sisi pelanggan dan sisi Admin (AGENTS.md).

- **F. Pemakaian data Firsty** (M, risiko rendah, depends_on A). Baca `GET .../usage` untuk "sisa data" dan
  `usage/history` untuk grafik. Simpan snapshot di `esim_stored_usage` dengan provider `firsty`. Tangani webhook
  `package.usage` (total berjalan, bukan delta) dan `package.usage.threshold`.
  Admin: kolom pemakaian di detail order. Acceptance: kartu eSIM pelanggan menampilkan sisa data Firsty.
- **G. Status paket lewat webhook** (S, depends_on A). Petakan `package.activated/throttled/exhausted/ended`
  ke status order dan tawarkan top-up saat `throttled`/`exhausted`. Admin: status paket tampil di detail order.
- **H. Top-up Firsty** (M, risiko sedang, depends_on G). Order paket kedua di eSIM yang sama
  (`POST .../packages`), dengan idempotency key dan `externalTransactionId` baru. Akses saldo Firsty wajib dicek
  dulu (402). Admin: top-up muncul sebagai pesanan sendiri. requires_approval untuk uji dengan `travel_ota`.
- **I. Klien API yang tahan error** (S). Satu pembungkus di `firsty.ts`: 429 hormati `Retry-After` plus jitter,
  423 coba lagi dengan key sama, 402 jadi status "saldo Firsty kurang" di Admin tanpa retry, 409 baca `code`.
  Acceptance: tes unit per kode.
- **J. Verifikasi instalasi** (S). Cocokkan `activationCode` Firsty ke QR, deep link iOS 17.4+/Android 10+, dan
  petunjuk manual (SM-DP+ dan kode). Admin: tampilkan kode aktivasi dan status `esim.installed`.
- **K. Rekonsiliasi terjadwal** (M) = tugas C di Bagian 1; cakup juga paket dan pemakaian.
- **L. Webhook sebagai kode** (S, opsional). Daftarkan endpoint lewat `/management/webhooks` dan
  `GET /catalog/webhook-event-types` agar langganan event tidak tergantung klik manual. Rotate secret dari Admin.
- **M. Fase 2, tidak sekarang:** lifecycle (suspend/terminate), swap eSIM, aktivasi tertunda, subscriptions.
  Mulai hanya bila ada kebutuhan produk (mis. Djiwa Plus). Porting dan SMS/suara di luar lingkup.

## Urutan kerja

A → B → I → F+G → H → K/C → D (fee, butuh persetujuan) → J → L. M ditunda.
Tiap tugas: tes unit, lalu uji di akun test dengan `esimVariant: sandbox` (`firsty sandbox install/usage`),
dan satu uji `travel_ota` hanya atas izin pemilik karena memotong saldo.

## Status aktivasi (2026-12-21)

- **K/C (rekonsiliasi terjadwal): aktif.** Unit `djiwatravel-firsty-reconcile.{service,timer}` terpasang di
  VPS dan `enabled`. Timer 15 menit berjalan sendiri (run 18:51:01, `firsty_reconcile_runs` bertambah).
  Secret `FIRSTY_RECONCILE_TASK_SECRET` ada di `/etc/djiwatravel.env` dan `/etc/djiwatravel-task.env`.
  Endpoint `/api/tasks/firsty-reconcile` diikuti `djiwa status`.
- **Bentuk respons Firsty terbukti pada data nyata.** Satu order Firsty production
  (`provider_order_no = 6335770000000002:633577000000000002`) tersinkron: `firsty_packages` 1 baris
  (`active`, allowance 500 MB) dan `firsty_package_usage` 1 baris. `/packages` dan `/usage` cocok dengan
  `mapFirstyPackages`.
- **D (fee bulanan):** sudah masuk modal (`firstyActiveFeeEur`, 1 bulan fee per eSIM). Cocokkan dengan
  invoice Firsty bulan pertama; kalau beda, ubah `FIRSTY_ACTIVE_FEE_MONTHS`.
- **F, G:** jalur pelanggan dan Admin sudah live (commit `0282a51`), dan data nyata sekarang ada.

## Keputusan yang dibutuhkan untuk H (top-up) sebelum implementasi

H bukan sekadar menambah endpoint. `esim_provisioning_orders` punya `provider_order_no text unique`, jadi
dua order tidak bisa memakai `profile:esim` yang sama. Dan `firsty_packages.package_reference` unik
global, sehingga package top-up dimiliki oleh order mana pun yang lebih dulu menyinkronnya. Karena itu
pilihan model produk harus ditentukan dulu:

1. **Top-up sebagai order terpisah, eSIM di-merge (usul).** `customer_orders` baru + `topup_for_order_id`
   menunjuk order asal. Tidak ada `esim_profiles` baru. Penempatan paket memakai `profileReference` dan
   `esimReference` dari `provider_order_no` order asal lewat `POST .../packages`. Sisi pelanggan: detail
   eSIM asal menampilkan sisa gabungan dan tombol "Tambah data". Sisi Admin: order top-up tampil sebagai
   pesanan sendiri, tertaut ke order asal.
2. **Top-up sebagai eSIM baru.** Tidak masuk akal karena top-up memakai eSIM yang sudah ada.

Yang perlu disetujui: model 1 (dan apakah CTA muncul untuk pelanggan tamu juga, bukan hanya member).
Uji `travel_ota` tetap tidak dijalankan tanpa izin, jadi tidak ada biaya.
