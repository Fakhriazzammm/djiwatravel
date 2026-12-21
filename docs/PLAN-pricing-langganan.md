# Rencana: Djiwa Plus — freemium, harga, dan langganan

Status: **rencana, belum ada kode**. Dibuat 2026-12-16 dari permintaan pemilik produk.
Aturan repo (`AGENTS.md`) berlaku: setiap tahap dikirim end-to-end (UI pelanggan, kontrol Admin,
server, migrasi, tes), uang dan kepemilikan ditentukan server, dan tidak ada fitur yang memaywall
jalur pembelian.

## 1. Tujuan

- Pendapatan berulang kecil tapi lebar untuk pasar Indonesia, tanpa menaikkan harga eSIM,
  tiket, Titip Belanja, atau Kirim Barang.
- **Gratis tetap berguna untuk satu perjalanan.** Plus untuk orang yang sering jalan, membuat
  konten, atau ingin Travo dan struk bekerja lebih banyak.
- Harga terasa "satu kopi", transparan, tanpa jebakan perpanjangan otomatis.
- Biaya AI dijaga di server, bukan dijanjikan "tanpa batas" yang bisa merugi.

## 2. Rekomendasi harga

Semua harga **gross, sudah termasuk pajak** (perlu konfirmasi finance; lihat §11), dibulatkan ke
ribuan yang lazim di Indonesia (`…900` untuk paket pendek, `…000` untuk paket panjang).

| Paket | Harga | Setara/bulan | Setara/hari | Hemat vs bulanan |
| --- | ---: | ---: | ---: | ---: |
| Gratis | Rp0 | — | — | — |
| Mingguan | **Rp9.900** | Rp42.900 | Rp1.414 | — (acuan) |
| Bulanan | **Rp24.900** | Rp24.900 | Rp830 | — |
| 3 bulan | **Rp59.000** | Rp19.667 | Rp655 | 21% |
| 6 bulan | **Rp99.000** | Rp16.500 | Rp550 | 34% |
| Tahunan | **Rp159.000** | Rp13.250 | Rp436 | 47% |

Durasi memakai hari tetap: **7 / 30 / 90 / 180 / 365 hari**, bukan bulan kalender, supaya
tanggal mulai dan berakhir mudah dijelaskan dan diuji.

Rasional:

- **Mingguan** adalah harga coba-coba dan perjalanan pendek. Empat minggu (Rp39.600) sengaja
  lebih mahal dari bulanan supaya bulanan jadi pilihan alami.
- **Bulanan Rp24.900** berada di bawah garis psikologis Rp25.000 dan masih di bawah satu
  kopi + parkir di Jakarta. Ini juga anchor untuk semua paket panjang.
- **3/6/tahunan** memberi diskon yang jelas (21/34/47%) dan uang masuk di depan untuk
  akuisisi. Tahunan Rp159.000 = Rp13.250/bulan, sangat mudah di-*yes*-kan.
- Harga per hari ditampilkan di kartu paket supaya bisa dibandingkan dengan pengeluaran harian,
  bukan dengan langganan aplikasi luar negeri.

Alternatif konservatif (kalau margin ingin lebih longgar): bulanan Rp29.000, 3 bulan Rp69.000,
6 bulan Rp119.000, tahunan Rp189.000. Struktur dan diskonnya sama; hanya harga naik ±16%.
Rekomendasi tetap yang di atas karena permintaan eksplisit: **sangat murah**.

### 2.1 Prepaid, bukan auto-renew

- Setiap pembelian = **satu masa aktif** (pass). Tidak ada kartu tersimpan, tidak ada
  pemotongan otomatis, tidak ada kejutan di rekening.
- Perpanjangan memperpanjang dari **akhir masa aktif yang tersisa** (`max(now, ends_at)`),
  jadi hari yang belum terpakai tidak hilang.
- Alasan: Mayar v2 membuat invoice satu kali; QRIS/e-wallet lebih dipercaya tanpa mandate;
  komplain "kenapa terpotong lagi" lebih mahal daripada churn satu paket.
- Perpanjangan satu tombol dari halaman status dan pengingat H-3. Auto-renew bisa
  dipertimbangkan nanti setelah ada kontrak recurring yang jelas, bukan di v1.

### 2.2 Promo peluncuran (opsional, fase 2)

- Bulan pertama Rp19.900 untuk 1.000 pembeli pertama, atau tambahan 30 hari untuk pembelian
  tahunan pertama. Batas waktu dan kuota diatur Admin, bukan hard-code.
- Jangan jadikan harga tetap. Harga perkenalan harus punya tanggal berakhir dan tercatat di
  audit log.
- Pengguna lama mempertahankan harga yang mereka bayar lewat `plan_snapshot` di pass.

## 3. Freemium: apa yang gratis, apa yang Plus

Prinsip:

1. **Semua jalur belanja gratis selamanya**: cari/beli/pasang eSIM, cari tiket, Titip Belanja,
   Kirim Barang, wallet/top-up. Jangan pernah memaywall checkout.
2. **Gratis cukup untuk satu trip**: itinerary manual, anggaran, checklist, dokumen, PDF,
   template dilihat, Travo dasar, scan struk dasar.
3. **Plus = frekuensi + otomasi**: kuota AI lebih besar, rencana lengkap, scan struk,
   pantau harga, dukungan prioritas.
4. **Batas biaya variabel**: setiap fitur berbiaya AI punya kuota harian dan per-periode.
5. **Satu sumber kebenaran di server.** UI hanya menampilkan sisa kuota; tidak ada
   `localStorage` yang menentukan akses.

### 3.1 Matriks fitur

| Fitur | Gratis (member) | Plus | Catatan |
| --- | --- | --- | --- |
| eSIM, tiket, Titip Belanja, Kirim Barang, wallet | Penuh | Penuh | Jalur pendapatan, tidak pernah dibatasi |
| Trip, agenda, anggaran, checklist, dokumen, PDF | Penuh | Penuh | Data traveler tidak pernah dikunci |
| Feeds, template dilihat, panduan | Penuh | Penuh | Konten komunitas |
| Travo chat | 20 pesan/hari, 150/bulan | 50/hari, 500/paket bulanan | Kuota per pass untuk paket panjang |
| Rencana lengkap | 3/bulan | 10/bulan (proporsional per paket) | Memakai `travel_assistant_runs` |
| Scan struk | 5/hari, 50/bulan | 30/hari, 200/paket bulanan | Biaya AI per scan |
| Pantau harga | 5 rute aktif | 20 rute aktif | Sweep 6 jam |
| Google Sheets/Drive | Tetap seperti sekarang | Tetap seperti sekarang | Kandidat Plus fase 3, bukan v1 |
| Pengingat trip, memori Travo | Tetap seperti sekarang | Tetap seperti sekarang | Jangan turunkan fitur yang sudah ada |
| Dukungan prioritas | — | Ya | Operasional, bukan AI |
| Badge Plus di profil | — | Ya | Status, bukan iklan |

Catatan perubahan dari kondisi sekarang (perlu dikomunikasikan):

- Member gratis sekarang 30 pesan/hari; usulan menjadi 20/hari + 150/bulan.
- Scan struk sekarang 30/hari; usulan gratis 5/hari + 50/bulan.
- Pantau harga sekarang 5; gratis tetap 5, Plus 20.
- Salin template tetap seperti sekarang (20/hari); bukan fitur Plus.
- Untuk meredam gejolak: **member aktif saat peluncuran mendapat 30 hari Plus gratis**
  (sekali, kuota terbatas, diatur Admin). Ini juga jadi demo nilai Plus.

Tamu (belum punya akun) tetap seperti sekarang: 10 pesan/hari, 1 rencana lengkap seumur hidup,
dan tidak bisa membeli Plus. Login adalah langkah pertama untuk berlangganan.

### 3.2 Kuota per paket

Angka di bawah adalah **batas fair use**, bukan janji pemakaian. Batas Plus disimpan di baris
paket; batas gratis harian tetap di setting fitur masing-masing (`tripAssistant`, `receiptScan`,
`flights`) dan batas gratis bulanan di kartu Djiwa Plus. Semua bisa diubah Admin tanpa deploy.

| Kuota | Gratis | Mingguan | Bulanan | 3 bulan | 6 bulan | Tahunan |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pesan Travo / hari | 20 | 50 | 50 | 50 | 50 | 50 |
| Pesan Travo / periode | 150/bln | 150 | 500 | 1.500 | 3.000 | 6.000 |
| Rencana lengkap / periode | 3/bln | 3 | 10 | 30 | 60 | 120 |
| Scan struk / hari | 5 | 30 | 30 | 30 | 30 | 30 |
| Scan struk / periode | 50/bln | 50 | 200 | 600 | 1.200 | 2.400 |
| Pantau harga aktif | 5 | 20 | 20 | 20 | 20 | 20 |

Periode gratis = bulan kalender Asia/Jakarta (`jakartaDayStart` sudah ada; tambah awal bulan).
Periode Plus = `starts_at` sampai `ends_at` pass. Kuota tidak hangus di tengah jalan kecuali
masa aktif berakhir.

Dua hal yang harus jelas di UI:

- Pemakaian gratis sebelum membeli Plus **tidak** mengurangi kuota Plus; pass mulai dengan
  kuota penuh. Setelah pass berakhir, sisa kuota gratis bulan itu dihitung dari pemakaian
  gratis sebelum pass.
- Membeli pass baru saat masih aktif hanya **menambah hari**; kuota pass baru baru bisa dipakai
  saat masa aktifnya mulai. Jangan tampilkan "kuota bertambah sekarang" kalau belum.

Kalau kuota habis: Travo/scan berhenti dengan pesan jelas + tombol perpanjang; data dan trip
tetap bisa dibuka. Jangan menurunkan batas diam-diam.

## 4. Unit economics dan pagar biaya

Biaya AI sudah dicatat per panggilan di `travel_assistant_runs.cost_idr` dan
`travel_receipt_scans.cost_idr`. Harga model ada di `MODEL_PRICES` (`receipt-scan.ts`):
`glm-5.3-flash` input Rp2.670/juta token, output Rp8.900/juta token. Satu giliran chat
kira-kira Rp10–15; satu rencana lengkap Rp40–80; satu scan struk Rp7–15 (tergantung gambar
dan eskalasi model). Scan adalah angka paling tidak pasti: ukur dulu sebelum mengunci kuota.

Perkiraan biaya terburuk (semua kuota dipakai penuh):

| Paket | Pesan | Rencana | Scan | Estimasi biaya AI | % dari harga |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mingguan | 150 | 3 | 50 | ±Rp2.500 | 25% |
| Bulanan | 500 | 10 | 200 | ±Rp8.600 | 35% |
| 3 bulan | 1.500 | 30 | 600 | ±Rp25.800 | 44% |
| 6 bulan | 3.000 | 60 | 1.200 | ±Rp51.600 | 52% |
| Tahunan | 6.000 | 120 | 2.400 | ±Rp103.200 | 65% |

Angka di atas memakai asumsi pesimistis Rp12/pesan, Rp60/rencana, dan **Rp10/scan**. Kalau scan
ternyata Rp30 (gambar besar + eskalasi model), paket tahunan menyentuh ±95% harga dan kuota scan
harus diturunkan sebelum diluncurkan. Karena itu, scan wajib diukur lebih dulu. Pemakaian nyata
biasanya jauh di bawah kuota (perkiraan P75 < 15%), jadi margin sehat. Pagar yang wajib:

- **Ukur dulu, jangan menebak.** Sebelum menetapkan angka final, jalankan query read-only
  ke produksi: P50/P75/P95 `cost_idr` per pengguna aktif 30 hari, jumlah pesan/rencana/scan
  per pengguna, dan distribusi pemakaian. Kalau P95 chat > Rp20, turunkan kuota atau pilih
  model yang lebih murah.
- **Anggaran AI global** per hari/bulan di Admin. Kalau terlampaui: matikan fitur AI baru,
  bukan menghentikan trip yang sudah ada.
- **Kill switch** per fitur (sudah ada) + kill switch langganan.
- **Model default tetap `glm-5.3-flash`**; model mahal hanya untuk kasus yang memang perlu.
- **Dashboard biaya per paket** di Admin: pendapatan, biaya AI, fee pembayaran, margin.
- **Target:** biaya variabel ≤ 30% pendapatan pada P90; worst case (semua kuota habis) tetap
  di bawah 70%.
- **Free tier juga berbiaya.** Pemakaian penuh gratis (150 pesan + 3 rencana + 50 scan) sekitar
  Rp2.500/pengguna/bulan. Pantau berapa banyak pengguna gratis yang menembus 80% kuota; kalau
  angkanya besar, turunkan batas gratis atau percepat momen upgrade — jangan biarkan gratis
  menjadi "Plus tanpa bayar".
- Fee pembayaran memakai `pricingConfig.paymentFeePct` (0,7%) + biaya provider; refund
  reserve 2%.

Kalau angka produksi berbeda jauh, ubah kuota (bukan harga) lebih dulu. Harga yang sudah
dibayar tidak boleh dinaikkan di tengah masa aktif.

## 5. Perjalanan pelanggan

Titik masuk:

- Profil → kartu **Djiwa Plus** (status, sisa hari, tombol perpanjang).
- Chip sisa kuota di Travo, scan struk, dan pantau harga.
- Saat kuota habis: sheet lembut "Kuota bulan ini habis" dengan sisa hari dan pilihan paket.
  Tidak menutup fitur gratis lain dan tidak muncul di checkout commerce.
- `/plus` adalah halaman harga publik (bisa dibuka tanpa login; membeli perlu login).

Alur beli:

1. Pilih paket di `/plus` → login (kalau tamu, kembali ke paket yang dipilih).
2. Konfirmasi email/WhatsApp dari profil (Mayar membutuhkan keduanya).
3. Server membuat invoice Mayar dengan deskripsi `DJIWA-PLUS <pass-id>`.
4. Pelanggan membayar (QRIS/VA/e-wallet) lalu kembali ke `/plus/status/<pass-id>`.
5. Server membaca ulang transaksi dari Mayar; hanya `paid` dengan nominal yang sama yang
   mengaktifkan pass. Sukses → notifikasi + status aktif.
6. Perpanjangan: tombol "Perpanjang" membuat pass baru yang mulai dari akhir pass lama.

Halaman `/langganan` (ditautkan dari profil):

- Status (aktif sampai tanggal, paket, sisa kuota ringkas).
- Riwayat pembelian + tautan invoice/kuitansi Mayar.
- Perpanjang, ganti paket (paket baru mulai setelah yang lama), dan bantuan refund.
- Setelah kedaluwarsa: turun ke batas gratis, semua trip/rencana/struk tetap ada.

Status yang harus terlihat jelas: menunggu pembayaran, dibayar, aktif, kedaluwarsa, dicabut
(refund), gagal (nominal tidak cocok). Tidak ada spinner tanpa akhir: halaman status melakukan
poll beberapa kali lalu menyediakan "Cek lagi".

Copy harga (contoh):

> **Djiwa Plus — Rp24.900/bulan**
> Travo 500 pesan, 10 rencana lengkap, scan 30 struk/hari.
> Tanpa perpanjangan otomatis. Paket berhenti sendiri di akhir masa aktif — tanpa perlu
> membatalkan apa pun, dan bisa diperpanjang kapan saja.

## 6. Perjalanan Admin

Halaman baru `/admin/memberships` (di nav grup "Pelanggan" atau "Keuangan"):

| Tab | Isi |
| --- | --- |
| Ringkasan | Pass aktif, pendapatan bulan ini, konversi, perpanjangan, kedaluwarsa 7 hari, biaya AI per pass, margin |
| Paket | Daftar 5 paket, edit harga/hari/kuota/badge/urutan/aktif, pratinjau harga pelanggan; setiap simpan tercatat di audit log |
| Pembeli | Cari nama/email/subject, status pass, tanggal, invoice; grant manual, extend, refund/revoke, kirim ulang notifikasi |
| Pembayaran | Invoice pending, tombol rekonsiliasi ke Mayar, alasan gagal, nominal tidak cocok |

Di `/admin/settings`, satu kartu **Djiwa Plus**:

- master switch `membership.enabled` (kill switch),
- batas gratis bulanan (pesan, rencana, scan),
- jendela pembayaran (menit) dan jumlah hari pengingat sebelum kedaluwarsa,
- semua perubahan memakai pola settings yang sudah ada: validasi, versi, audit, alasan.

Aturan Admin:

- Harga tidak pernah datang dari browser; server membaca `membership_plans.price_idr`.
- Grant manual dan refund wajib alasan + `recordAdminAction` (audit).
- Refund uang dilakukan manual di dashboard Mayar; Travel hanya menandai pass `refunded`
  dan mencabut akses. Tidak ada tombol refund otomatis di v1.
- Admin tidak bisa melihat isi percakapan Travo; hanya hitungan dan biaya (pola yang sudah ada).

## 7. Matriks permukaan (wajib per `AGENTS.md`)

| Permukaan | Titik masuk / hasil | Sumber kebenaran | Izin | Status kosong/error | Bukti |
| --- | --- | --- | --- | --- | --- |
| Pelanggan | `/plus`, `/plus/status/<id>`, `/langganan`, chip kuota | `membership_passes` + tabel pemakaian yang ada | Sesi Better Auth; tamu diarahkan login | Pending, gagal bayar, nominal salah, kedaluwarsa, refund | Tes pure + integrasi + uji Mayar |
| Admin | `/admin/memberships`, kartu settings | `membership_plans`, `membership_passes`, `admin_settings` | Guard admin + audit | Tidak ada pass, invoice pending, provider error | Tes admin + audit |
| Kontrak bersama | Kuota dan status dibaca server; UI hanya menampilkan | Server | Pemilik dari sesi, bukan browser | Fallback ke batas gratis | Tes kuota per fitur |

## 8. Rancangan teknis

### 8.1 Modul dan route

| File | Isi |
| --- | --- |
| `src/lib/membership.ts` | Pure: katalog default 5 paket, validasi paket/kuota, durasi, `nextPassWindow`, awal bulan Jakarta, resolusi kuota, format harga, aturan fair use |
| `src/lib/membership.server.ts` | Baca pass aktif, daftar paket (cache 60 detik), buat pembelian idempotent, verifikasi & settle, sweep pembayaran, expire/reminder, grant/refund, query metrik |
| `src/lib/membership-quota.server.ts` | Hitung pemakaian dari `travel_assistant_runs`, `travel_receipt_scans`, `travel_flight_alerts`; kembalikan limit + sisa |
| `src/lib/membership.fn.ts` | Server function pelanggan (status, mulai beli, cek pembayaran) dan Admin (simpan paket, grant, refund, daftar) |
| `src/routes/plus.tsx` | Halaman harga + FAQ + pilihan paket |
| `src/routes/plus_.status.$passId.tsx` | Status pembayaran/aktif, poll terbatas, CTA perpanjang. Awalan `plus_` supaya tidak memaksa `plus.tsx` menjadi layout ber-`<Outlet />` |
| `src/routes/langganan.tsx` | Status, riwayat, perpanjang; halaman berdiri sendiri supaya bisa ditautkan dari profil dan notifikasi |
| `src/routes/admin.memberships.tsx` | Empat tab Admin |
| `src/components/plus/*` | Kartu paket, tabel perbandingan, chip kuota, upgrade sheet, kartu status, panel Admin |
| `migrations/093_membership.sql` | Dua tabel + seed paket + grant |
| `src/lib/admin-settings.ts` | Kunci `membership` + `parseMembershipConfig` |
| `src/lib/mayar-gateway.ts` | Ekstrak pembuat invoice mentah agar bisa dipakai pass, tanpa mengubah alur order |

### 8.2 Skema database (migrasi 093)

```sql
create table membership_plans (
  code text primary key,                 -- weekly | monthly | quarterly | semiannual | annual
  name text not null,
  days integer not null check (days between 1 and 400),
  price_idr integer not null check (price_idr > 0),
  compare_at_idr integer,
  limits jsonb not null default '{}'::jsonb,
  badge text,
  sort integer not null default 0,
  active boolean not null default true,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table membership_passes (
  id uuid primary key default gen_random_uuid(),
  customer_auth_subject text not null,
  plan_code text not null references membership_plans(code),
  plan_snapshot jsonb not null,          -- harga + kuota saat dibeli
  price_idr integer not null check (price_idr > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  paid_at timestamptz,
  provider text not null default 'mayar',
  provider_invoice_id text,
  provider_transaction_id text,
  payment_url text,
  idempotency_key text not null,
  granted_by text,                       -- admin, null = dibeli sendiri
  note text,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create unique index membership_passes_idem_idx on membership_passes (provider, idempotency_key);
create unique index membership_passes_txn_idx on membership_passes (provider, provider_transaction_id)
  where provider_transaction_id is not null;
create index membership_passes_owner_idx
  on membership_passes (customer_auth_subject, ends_at desc);
create index membership_passes_expiry_idx on membership_passes (ends_at)
  where paid_at is not null and refunded_at is null;
create index membership_passes_pending_idx on membership_passes (paid_at, created_at)
  where paid_at is null;

-- Aplikasi berjalan sebagai djiwatravel_app; tanpa grant ini route akan gagal membaca.
grant select, insert, update on membership_plans to djiwatravel_app;
grant select, insert, update on membership_passes to djiwatravel_app;
```

Seed 5 paket dengan harga dan kuota di §2/§3.2. Seed hanya jika tabel kosong supaya edit Admin
tidak tertimpa saat migrasi berikutnya. Tidak ada perubahan pada tabel pemakaian yang sudah ada.

`plan_snapshot` membekukan harga dan kuota selama pass aktif: perubahan paket di Admin hanya
berlaku untuk pembelian berikutnya. Ini melindungi pelanggan dari kenaikan harga di tengah masa
aktif dan membuat biaya bisa diprediksi.

Kode paket (`weekly`, `monthly`, …) tidak diubah setelah ada pembeli. Paket yang tidak dijual lagi
dinonaktifkan dengan `active = false`, bukan dihapus, supaya riwayat pass dan invoice tetap utuh.

Entitlement:

- Pass aktif = `paid_at is not null and refunded_at is null and starts_at <= now() and ends_at > now()`.
- Tidak boleh ada dua pass yang tumpang tindih per subject. Saat settle, kunci per subject
  (`pg_advisory_xact_lock(hashtext(subject))`), lalu `starts_at = max(now(), max(ends_at))`.
- Grant manual membuat pass yang sama dengan `provider = 'grant'`, `granted_by` terisi,
  `idempotency_key = 'grant:<uuid>'`, tanpa invoice dan tanpa `payment_url`.

### 8.3 Alur pembayaran

```
Pelanggan ──pilih paket──▶ startMembershipPurchase(planCode)
                              │  sesi → subject; paket aktif & harga dari DB
                              │  pass PENDING + idempotency key
                              ▼
                         invoice Mayar (deskripsi DJIWA-PLUS <pass-id>)
                              │
                  ┌───────────┴────────────┐
                  ▼                        ▼
        kembali ke /plus/status     webhook forward / sweep 1 menit
                  │                        │
                  └────────► verifikasi ulang ke Mayar ◄──────┘
                              │  status=paid dan nominal sama
                              ▼
                    settle pass (sekali, row lock)
                    starts_at = max(now, ends_at lama)
                    notifikasi + status aktif
```

Aturan uang (sama seperti order):

- Jangan percaya sinyal `mayar-forward`; itu hanya pemicu. Selalu baca transaksi dari Mayar.
- Settle hanya bila `status = paid` **dan** nominal provider = `price_idr` pass. Kalau tidak,
  biarkan PENDING dan tampilkan "Nominal tidak cocok, hubungi kami".
- Idempotent: satu transaksi hanya boleh settle satu pass; settle kedua tidak menambah hari.
- Invoice pending dipakai ulang maksimal 30 menit supaya double-tap tidak membuat dua invoice;
  invoice itu sendiri kedaluwarsa mengikuti jendela pembayaran di Admin.
- Pass kedaluwarsa memburuk ke gratis; tidak ada penagihan ulang.
- Sweep ditempel di dua tempat yang sudah ada: `api.webhooks.mayar-forward.ts` (setelah
  shopping/shipping) dan `api.tasks.esim-sync.ts` (timer 1 menit). Tidak ada cron baru.
- Reuse `decidePendingSettlement` dari `mayar-settlement-sweep.server.ts` supaya aturan
  "paid + nominal sama + waktu valid" tidak ditulis dua kali.
- Posting pendapatan langganan ke finance Tentram **tidak** termasuk v1; Admin Travel punya
  laporan sendiri. Kalau finance pusat harus melihatnya, buat kontrak baru dengan Tentram —
  jangan menulis ledger kedua di repo ini.

### 8.4 Penegakan kuota (titik integrasi)

| Fitur | Lokasi sekarang | Perubahan |
| --- | --- | --- |
| Travo harian | `trip-assistant.server.ts` (fungsi kuota di sekitar baris 124) | Limit dari `membership-quota.server.ts`: guest → config tamu; gratis → config member; Plus → `plan_snapshot.limits.assistantDaily` |
| Travo per periode | belum ada | Hitung `travel_assistant_runs` dalam window pass (atau bulan Jakarta untuk gratis) dan tolak sebelum panggilan AI |
| Rencana lengkap | hitungan `full_plan` di sekitar baris 1096 | Tambah batas per periode; guest tetap 1 seumur hidup |
| Scan struk | `receipt-scan.server.ts` (`usedToday`, `scanStatus`) | Limit harian dari pass/config + batas per periode |
| Pantau harga | `flight-features.server.ts` (hitungan alert aktif) | Batas dari pass/config |
| Sheets/Drive, pengingat, memori, salin template | modul yang ada | **Tidak diubah di v1** |

Semua pengecekan di server function/route server; tidak ada nilai limit yang dikirim browser.
Kuota dihitung dari tabel yang sudah ada, jadi tidak ada tabel pemakaian baru dan tidak ada
ledger kedua.

### 8.5 Notifikasi

- `membership_active` — "Djiwa Plus aktif sampai <tanggal>", tautan `/langganan`.
- `membership_expiring` — H-3, sekali per pass (`eventKey = membership:<pass-id>:expiring`).
- `membership_expired` — in-app saja, ajakan perpanjang.
- Semua lewat `createCustomerNotification` (inbox + push) yang sudah idempotent.
- Pengingat dijalankan di timer yang sama, bukan worker baru.

### 8.6 Keamanan dan kepemilikan

- Subjek dari sesi Better Auth; tamu tidak bisa membuat pass.
- Admin memakai guard yang ada; setiap mutasi paket/grant/refund diaudit.
- Harga dan kuota dibaca dari DB; client hanya mengirim kode paket.
- Deskripsi invoice hanya berisi id pass (UUID), tanpa email/nomor HP.
- Jangan mencatat email/nomor HP di log; ikuti pola redaksi yang ada.
- Rate limit pembuatan invoice per subject (mis. 5/menit, satu pending aktif).
- Refund mencabut akses seketika; uang tetap manual di Mayar.

## 9. Rencana pengiriman

### Fase 0 — Ukur (½–1 hari, tanpa kode produk)

- Query read-only: P50/P75/P95 biaya AI per pengguna aktif, pemakaian pesan/rencana/scan,
  jumlah member yang menembus 20/hari, fee Mayar aktual.
- Putuskan angka final kuota dan harga berdasarkan data, bukan tabel estimasi di §4.
- Keluaran: catatan angka + keputusan pemilik produk.

### Fase 1 — MVP (flag off sampai siap)

- Migrasi 093 + `membership.ts` + server + fn.
- `/plus`, status, `/langganan` + riwayat.
- Mayar invoice + verify + sweep + notifikasi aktif.
- Kuota Travo, rencana lengkap, scan struk, pantau harga.
- `/admin/memberships` (Ringkasan, Paket, Pembeli, Pembayaran) + settings.
- Grant manual dan refund revoke.
- Tes pure + integrasi + update tes fitur yang tersentuh.
- Nyalakan untuk tim internal dengan grant manual, lalu pembelian nyata nominal kecil.

### Fase 2 — Tumbuh

- Pengingat kedaluwarsa H-3 dan H+0.
- Promo perkenalan + dashboard margin per paket.
- Eksperimen harga (hanya lewat Admin, dengan tanggal berakhir).

### Fase 3 — Opsional (butuh keputusan terpisah)

- Bayar dari saldo Djiwa Pay (kontrak baru dengan Tentram; jangan kerjakan di repo ini
  tanpa kesepakatan).
- Otomasi Sheets/Drive sebagai fitur Plus.
- Perk commerce: voucher eSIM / potongan fee Titip Belanja (hati-hati margin; baru setelah
  data retensi ada).
- Auto-renew kalau provider mendukung mandate dan secara hukum jelas.

## 10. Tes dan bukti

Pure (`src/test/membership.test.ts`):

- validasi paket: harga > 0, hari 1–400, kuota integer, kode unik;
- harga per hari dan diskon sesuai tabel;
- `nextPassWindow`: mulai sekarang kalau tidak ada pass, mulai dari akhir pass kalau ada,
  tidak pernah tumpang tindih;
- resolusi kuota: guest/gratis/Plus, paket tidak dikenal → gratis, pass refund → tidak aktif;
- awal bulan Jakarta dan window pass.

Integrasi (`src/test/membership.integration.test.ts`, hanya dengan `TEST_DATABASE_URL`):

- settle dua kali untuk satu transaksi tidak menambah hari;
- nominal provider beda → tidak settle;
- perpanjangan menambah dari akhir pass lama;
- refund mencabut akses;
- grant manual tercatat dan tidak punya invoice;
- admin non-authorized ditolak.

Tes yang harus diperbarui: `trip-assistant.test.ts`, `trip-assistant.integration.test.ts`,
`receipt-scan.server.test.ts`, `flight-features-server.test.ts`,
`admin-settings-migration.test.ts` (kunci baru), `app-routing.test.tsx` (route baru).

Bukti rilis:

- `scripts/djiwa gate --full` (eslint + tsc + vitest).
- Uji manual satu pembelian nyata nominal terkecil di production; refund manual setelahnya.
- `scripts/djiwa ship` lalu `scripts/djiwa verify`; cek `/plus`, status, kuota, dan Admin.
- Tidak push/deploy sebelum pemilik produk menyetujui harga dan kuota.

## 11. Risiko

| Risiko | Mitigasi |
| --- | --- |
| Biaya AI membengkak karena pemakaian berat | Kuota harian + per periode, anggaran global, dashboard, kill switch, ukur P95 dulu |
| Member lama merasa dibatasi | 30 hari Plus gratis untuk member aktif, pengumuman jelas, fitur inti tetap gratis |
| Pembayaran ganda / hari hilang | Idempotency, row lock per subject, mulai dari akhir pass lama, unique transaksi |
| Webhook bersama Mayar (satu slot) | Sinyal hanya pemicu, verifikasi ulang, sweep 1 menit, deskripsi tag, cocokkan nominal |
| Refund/chargeback | Manual di Mayar, revoke pass, audit; kebijakan refund jelas |
| Pajak/PPN | Harga gross, konsultasi finance; invoice menampilkan DPP/PPN bila PKP |
| Paket panjang dibayar di depan | Pisahkan "uang diterima" dan "pendapatan diakui" di laporan Admin; finance memutuskan perlakuan deferred revenue |
| Paywall tidak sengaja di commerce | Daftar fitur yang tidak boleh digate + tes rute checkout |
| Abuse akun ganda untuk kuota gratis | Monitor pola; jangan bangun device fingerprint di v1 |
| Scope creep (perk commerce, auto-renew) | Ditahan di fase 3 dengan keputusan terpisah |

## 12. Keputusan yang perlu dikonfirmasi

1. **Harga**: pakai tabel §2 (bulanan Rp24.900, tahunan Rp159.000) atau alternatif konservatif
   (Rp29.000 / Rp189.000)?
2. **Batas gratis**: setuju menurunkan member dari 30 pesan/hari menjadi 20/hari + 150/bulan,
   dan scan dari 30/hari menjadi 5/hari + 50/bulan?
3. **Cakupan Plus v1**: AI + scan + pantau harga (rekomendasi), atau langsung termasuk otomasi
   Sheets/Drive?
4. **Kebijakan refund**: 3 hari pertama dan pemakaian <10% (rekomendasi), atau kebijakan lain?
5. **Nama**: "Djiwa Plus" (rekomendasi) atau nama lain?

Setelah lima keputusan ini, fase 1 bisa dikerjakan tanpa mengubah arsitektur di atas.

---

# Addendum 2026-12-22: Djiwa Plus dan Firsty Subscriptions adalah dua hal berbeda

## Keputusan

1. **Djiwa Plus tidak memakai Firsty Subscriptions.** Plus adalah pass prepaid untuk fitur aplikasi
   (kuota AI, rencana, scan struk), dibayar lewat Mayar. Tidak ada eSIM atau data yang diperpanjang.
   Bagian 1 sampai 11 di atas tetap berlaku.
2. **Firsty Subscriptions** (paket data berulang di satu eSIM) adalah produk lain. Jangan dibuat
   sebelum pemilik produk memutuskan menjual "data bulanan". Detail dan prasyaratnya di bagian bawah.

## Koreksi atas rencana lama

- **Nomor migrasi 093 sudah terpakai.** Migrasi terakhir yang terpasang adalah 097
  (`097_firsty_topup_orders.sql`). Skema Plus di 8.2 harus memakai **098** dan seterusnya.
- Grant untuk `djiwatravel_app` harus ada di migrasi yang sama. Pelajaran dari 095 yang terbit tanpa grant
  (diperbaiki di 096): tabel baru tanpa grant memberi "permission denied", bukan error yang bisa dilewati.
- Timer yang ada: `djiwatravel-esim-sync`, `affiliate-sweep`, `firsty-reconcile`. Sweep Plus (pembayaran
  pending dan pengingat H-3) cukup memakai satu timer baru dengan pola `scripts/systemd/*.service`
  dan env `/etc/djiwatravel-task.env`, bukan worker baru.

## Tugas yang bisa dikerjakan sekarang (Plus, tanpa Firsty)

Mengikuti Fase 0 dan Fase 1 di bagian 9. Pecahan kecil dan berurutan:

| # | Tugas | files_hint | depends_on | size | risk |
| --- | --- | --- | --- | --- | --- |
| P0 | Ukur pemakaian AI nyata sebelum menetapkan harga dan batas gratis | `docs/PLAN-pricing-langganan.md` bagian 4 | - | S | low |
| P1 | Migrasi 098: `membership_plans`, `membership_passes`, grant, seed 5 paket, flag `membership.enabled` off | `migrations/098_*.sql`, `drizzle/schema.ts` | P0 | M | medium |
| P2 | `membership.ts` (aturan murni) dan tes | `src/lib/membership.ts`, `src/test/membership.test.ts` | P1 | S | low |
| P3 | Server: mulai beli, invoice Mayar `DJIWA-PLUS <pass-id>`, verifikasi, sweep | `src/lib/membership.server.ts`, `src/lib/membership.fn.ts` | P2 | L | high (uang) |
| P4 | Penegakan kuota di Travo, rencana, scan struk, pantau harga | titik di 8.4 | P3 | M | medium |
| P5 | Pelanggan: `/plus`, `/plus/status/$id`, `/langganan`, kartu profil | `src/routes/plus*.tsx` | P3 | M | low |
| P6 | Admin: `/admin/memberships`, kartu settings, grant, extend, refund revoke, audit | `src/routes/admin.memberships.tsx` | P3 | L | medium |
| P7 | Notifikasi aktif, H-3, kedaluwarsa, timer sweep | `scripts/systemd`, `src/routes/api.tasks.*` | P3 | S | low |
| P8 | Nyalakan internal lewat grant manual, lalu satu pembelian nyata nominal kecil | - | P4, P5, P6, P7 | S | `requires_approval: true` (uang nyata) |

Setiap tugas wajib lengkap di sisi pelanggan dan Admin sesuai `AGENTS.md`.

## Firsty Subscriptions: ditunda, dengan prasyarat

Hanya dikerjakan bila pemilik produk memutuskan menjual data bulanan. Fakta dari dokumen Firsty:
eksperimental, jadwal plan tidak bisa diubah, sisa data tidak dibawa ke periode berikutnya, satu
profil hanya boleh satu langganan aktif, `change_plan` tidak diprorata, suspend eSIM menangguhkan
langganan dan reaktivasi tidak otomatis me-resume.

Keputusan produk yang dibutuhkan lebih dulu:
1. Harga per periode, dan siapa yang menagih. Firsty tidak menagih pelanggan kita. Penagihan berulang
   lewat Mayar belum ada di aplikasi, jadi ini fitur besar tersendiri.
2. Biaya modal: tiap periode memesan paket baru, ditambah fee `esim.recurring` €0.66 per bulan
   dan penahanan saldo. Margin harus dihitung ulang dari tarif nyata, bukan dari asumsi satu bulan.
3. Perilaku saat pelanggan telat bayar: suspend, lalu `resume` manual karena tidak otomatis.

Jika disetujui, pecahannya: S1 skema `firsty_subscriptions` dan plan, S2 klien API plan dan aksi
(`create`, `suspend`, `resume`, `terminate`, `change_plan`), S3 webhook `subscription.*` dan
rekonsiliasi, S4 checkout dan penagihan berulang, S5 Admin dan pelanggan. S4 `requires_approval: true`.
