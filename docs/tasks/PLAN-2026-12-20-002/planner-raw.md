## PLAN

```markdown
# PLAN-2026-12-20-002 — Tangkap perangkat pelanggan per order (dukungan eSIM)

Planner: claude-code · Tanggal: 2026-12-20 · Target VPS: djiwatravel (Travel). Gateway Tentram dan integrasi penyedia eSIM TIDAK diubah.

## Context
Insiden eSIM "Kode ini tidak lagi sah" hanya terjadi di iOS. Saat ini support tidak bisa melihat platform yang dipakai
pelanggan saat order dibuat, sehingga panduan pemasangan sulit dibuat tepat. Fitur ini menyimpan tanda tangan perangkat
yang kasar dan bukan PII (platform, browser, model bila tersedia) pada baris order, lalu menampilkannya hanya di admin.

Hasil verifikasi repo (read-only):
- Migrasi terakhir adalah `migrations/093_esim_iak_reissue_telemetry.sql`, jadi nomor berikutnya **094**. Gaya rumah: komentar
  header berisi nomor plan dan task, `add column if not exists`, tanpa drop/rename. Tes statis memakai pola
  `src/test/esim-iak-reissue-migration.test.ts`.
- Tabel `public.customer_orders` didefinisikan di `drizzle/schema.ts:218` (`customerOrders`).
- Hanya ada **dua** titik `insert(customerOrders)`: `src/lib/customer-orders.server.ts:129` (member) dan
  `src/lib/guest-orders.server.ts:166` (guest). Tidak ada insert lain di `src/` atau `scripts/`.
- Hanya ada **satu** pemanggil sisi klien: `createOrder()` di `src/lib/orders.ts:303`, yang dipanggil dari
  `src/components/checkout-form.tsx:160`. `CheckoutForm` dipakai oleh `src/components/esim-checkout-sheet.tsx` (sheet dari
  quick-buy / `esim-quick-buy-panel.tsx`) dan `src/routes/checkout.$id.tsx`. Jadi satu helper mencakup instant, preorder,
  guest, dan Djiwa Pay.
- Djiwa Pay bukan jalur pembuatan order tersendiri: order dibuat dulu (member), lalu `chargeTravelOrderWithDjiwaPay`
  mengenakan saldo. Preorder adalah flag `preorderRequested` pada dua handler yang sama.
- Recovery order (`src/lib/customer-order-recovery.server.ts`, `src/routes/api.order-recovery.ts`) hanya membaca/menautkan
  order guest yang sudah ada dan tidak membuat order. Tidak diubah (perangkat saat recovery bukan perangkat saat membeli).
- Admin detail: `getAdminOrderDetailHandler` di `src/lib/admin-read-model.server.ts:276` (raw SQL `from public.customer_orders o`)
  dirender oleh `src/routes/admin.orders.$id.tsx` (panel "Read model", `<dt>/<dd>` dengan `rowCls`).

## Keputusan desain (ADR-ish)
- D1 **Opsi A, logging fungsional/dukungan.** Tidak ada purpose consent baru, tidak ada cookie pelacak, tidak ada
  fingerprinting UA, tidak ada SDK analitik. Hanya tiga nilai kasar per order, dikirim sekali saat order dibuat.
- D2 **Skema (094):** tiga kolom nullable `text` di `public.customer_orders`: `device_platform`, `device_browser`,
  `device_model`. Tanpa default, tanpa backfill, tanpa CHECK (enum dijaga di sanitiser agar migrasi tidak bisa menggagalkan
  deploy). Tanpa index (tidak ada query berdasarkan perangkat). Order lama tetap null.
- D3 **Helper klien murni dan SSR-safe:** `src/lib/device-signature.ts`. Fungsi inti sinkron dan tanpa efek samping
  (`deriveDeviceSignature(env)` menerima objek mirip `navigator`) ditambah pembungkus async `collectDeviceSignature()` yang
  memanggil `navigator.userAgentData.getHighEntropyValues(['model','platformVersion'])` bila ada (Chromium/Android), dibatasi
  timeout kecil (mis. 300 ms), dibungkus try/catch, dan jatuh ke `{platform:'other'}`. Guard `typeof navigator === 'undefined'`.
  Urutan: client hints dulu; fallback parse `navigator.userAgent` untuk iOS (iPhone/iPad, termasuk iPadOS yang menyamar Mac
  via `maxTouchPoints > 1`), Safari, Firefox (Firefox/Safari tidak punya userAgentData). Tidak pernah melempar error.
  Model hanya dari client hints Android; iOS selalu null (UA tidak memuat model), dan itu normal.
- D4 **Payload:** field opsional `deviceSignature: {platform, browser?, model?}` ditambahkan ke input kedua server fn.
  Karena opsional dan sanitiser tidak pernah melempar, order tidak pernah gagal karena data perangkat.
- D5 **Sanitiser server (`src/lib/device-signature.server.ts`, murni):** hanya dari objek yang dikirim. `platform` dijepit ke
  enum `ios|android|desktop|tablet|other` (di luar enum -> `other`; objek/tipe salah -> semua null). `browser` dan `model`:
  string, trim, hapus karakter kontrol, whitelist karakter `[A-Za-z0-9 ._()+\-/]`, truncate 40 (browser) dan 60 (model),
  string kosong -> null. Tidak pernah dipakai untuk identitas pelanggan, kepemilikan order, idempotency, atau pricing.
  Server TIDAK membaca header User-Agent sebagai sumber (sesuai instruksi: hanya dari signature yang dikirim).
- D6 **Idempotensi:** pada retry dengan idempotency key sama, order yang ada dikembalikan dan signature tidak ditimpa
  (tidak ada update). Cocok dengan "dicatat sekali saat dibuat".
- D7 **Admin saja.** Ditampilkan sebagai satu baris "Perangkat" di panel Read model admin. Tidak masuk `orderSummaryColumns`,
  `toClientOrder`, tipe `Order` klien, receipt, halaman order, email/WA. Boleh menyebut iOS/Android/Safari/Chrome (nama OS dan
  browser, bukan vendor host). Order lama menampilkan "—".
- D8 **Batas lingkup:** tidak menyentuh integrasi IAK, `esim_profiles`, skrip deploy, maupun berkas milik pekerjaan esim-iak-fix
  (mis. `esim-provider.ts`, `esim-provisioning-refresh.server.ts`). Tidak ada dependensi baru.
- D9 **Deploy:** target VPS **djiwatravel**, autodeploy saat push ke `main`. Rencana: branch + review/PR, tidak push langsung.
  Build di mesin koding. Migrasi 094 dijalankan `scripts/apply-migrations.sh` (satu transaksi per file); karena statement
  tunggal `add column if not exists`, risikonya rendah. Kolom ditambahkan lebih dulu oleh migrasi sebelum kode baru berjalan
  karena deploy menerapkan migrasi sebelum restart; kode lama tidak menyentuh kolom baru.

## Matriks permukaan (customer/admin)
| Permukaan | Perubahan | Berkas |
|---|---|---|
| DB | +3 kolom nullable di `customer_orders` | `migrations/094_customer_order_device_signature.sql`, `drizzle/schema.ts` |
| Klien: tangkap | helper deteksi + kirim di payload `createOrder` | `src/lib/device-signature.ts`, `src/lib/orders.ts` |
| Server: member | schema Zod + insert | `src/lib/customer-orders.server.ts` |
| Server: guest | schema Zod + insert | `src/lib/guest-orders.server.ts` |
| Server: sanitiser | fungsi murni bersama | `src/lib/device-signature.server.ts` |
| Admin: baca | kolom di SELECT + field `device` pada hasil | `src/lib/admin-read-model.server.ts` |
| Admin: tampil | baris "Perangkat" | `src/routes/admin.orders.$id.tsx` |
| Customer-facing | **tidak ada** (receipt, order, email, WA tidak berubah) | — |
| Recovery order | tidak berubah (tidak membuat order) | — |

Catatan white-label: tidak ada string baru untuk pelanggan. Label admin: "Perangkat", nilai mis. "iOS · Safari 18".

## Urutan task & dependensi
- T1 (DB: migrasi 094 + `drizzle/schema.ts` + tes statis) — tanpa dependensi, `requires_approval: true` karena menyentuh skema produksi.
- T2 (helper klien `device-signature.ts` + tes parser) — tanpa dependensi, paralel dengan T1.
- T3 (sanitiser server + penulisan di dua insert + kirim dari `orders.ts` + admin read/tampil + tes sanitiser) — bergantung T1, T2.
- T4 (release/deploy: branch, review, merge ke `main`, verifikasi migrasi dan health di djiwatravel) — bergantung T3, executor human, `requires_approval: true`.

Gerbang kualitas: tidak ada kegagalan tes BARU dibanding baseline (~5 berkas gagal yang sudah ada di `main` tidak diperbaiki).
Jalankan `npx vitest run` sebelum dan sesudah, bandingkan daftar berkas gagal.
```

## TASKS.json

```json
{
  "plan_id": "PLAN-2026-12-20-002",
  "goal": "Simpan tanda tangan perangkat kasar non-PII (platform, browser, model) per order eSIM dan tampilkan hanya di admin agar support bisa memberi panduan pemasangan iOS vs Android yang tepat",
  "created_by": "claude-code",
  "tasks": [
    {
      "id": "T1",
      "title": "Migrasi 094: kolom device_platform/device_browser/device_model di customer_orders",
      "type": "db",
      "spec_file": "docs/tasks/T1.md",
      "acceptance": [
        "migrations/094_customer_order_device_signature.sql aditif dan idempoten (add column if not exists), tanpa drop/rename/truncate/delete",
        "customer_orders punya device_platform, device_browser, device_model bertipe text nullable tanpa default/check",
        "drizzle/schema.ts customerOrders memuat tiga kolom baru (devicePlatform, deviceBrowser, deviceModel)",
        "tes statis menegaskan tidak ada statement destruktif dan semua add column memakai if not exists"
      ],
      "files_hint": [
        "migrations/094_customer_order_device_signature.sql",
        "migrations/093_esim_iak_reissue_telemetry.sql",
        "drizzle/schema.ts",
        "src/test/customer-order-device-migration.test.ts",
        "src/test/esim-iak-reissue-migration.test.ts"
      ],
      "depends_on": [],
      "size": "S",
      "risk": "med",
      "requires_approval": true,
      "executor": "pi",
      "status": "todo"
    },
    {
      "id": "T2",
      "title": "Helper klien device-signature.ts (client hints + fallback UA) dan tes parser",
      "type": "feature",
      "spec_file": "docs/tasks/T2.md",
      "acceptance": [
        "src/lib/device-signature.ts mengekspor tipe DeviceSignature, deriveDeviceSignature(env) sinkron-murni, dan collectDeviceSignature() async",
        "SSR-safe: typeof navigator === 'undefined' mengembalikan {platform:'other', browser:null, model:null}; tidak pernah melempar",
        "client hints (brands, mobile, platform, model via getHighEntropyValues) dipakai lebih dulu; fallback parse userAgent untuk iOS/Safari/Firefox",
        "iPadOS yang menyamar Mac terdeteksi sebagai tablet/ios lewat maxTouchPoints; platform tak dikenal = 'other'",
        "tes mencakup iOS Safari UA, Android Chrome client-hints, desktop, unknown, SSR, dan getHighEntropyValues yang gagal/timeout"
      ],
      "files_hint": [
        "src/lib/device-signature.ts",
        "src/test/device-signature.test.ts"
      ],
      "depends_on": [],
      "size": "S",
      "risk": "low",
      "requires_approval": false,
      "executor": "pi",
      "status": "todo"
    },
    {
      "id": "T3",
      "title": "Sanitiser server, kirim signature dari createOrder, simpan di kedua insert order, tampil di admin",
      "type": "feature",
      "spec_file": "docs/tasks/T3.md",
      "acceptance": [
        "src/lib/device-signature.server.ts mengekspor sanitizeDeviceSignature(input: unknown) murni: platform dijepit ke ios|android|desktop|tablet|other, browser<=40 dan model<=60 karakter, karakter di luar whitelist dibuang, tipe salah menjadi null, tidak pernah melempar",
        "createOrder() di src/lib/orders.ts menyertakan deviceSignature ke createGuestOrderDraft dan createAuthenticatedOrder; kegagalan deteksi tidak menggagalkan order",
        "createGuestOrderSchema dan createAuthenticatedOrderSchema menerima deviceSignature opsional; kedua insert(customerOrders) menulis hasil sanitiser; retry idempotent tidak menimpa",
        "signature tidak dipakai untuk identitas pelanggan, kepemilikan, idempotency, atau harga",
        "getAdminOrderDetailHandler mengembalikan field device dan admin.orders.$id.tsx menampilkan baris Perangkat (mis. 'iOS · Safari 18'); order lama menampilkan '—'",
        "tidak ada perubahan pada orderSummaryColumns, toClientOrder, tipe Order klien, receipt, atau halaman order pelanggan",
        "tes sanitiser lulus; tidak ada kegagalan tes baru dibanding baseline"
      ],
      "files_hint": [
        "src/lib/device-signature.server.ts",
        "src/lib/orders.ts",
        "src/lib/customer-orders.server.ts",
        "src/lib/guest-orders.server.ts",
        "src/lib/admin-read-model.server.ts",
        "src/routes/admin.orders.$id.tsx",
        "src/test/device-signature-server.test.ts",
        "src/test/customer-orders-auth.test.ts"
      ],
      "depends_on": ["T1", "T2"],
      "size": "M",
      "risk": "med",
      "requires_approval": false,
      "executor": "pi",
      "status": "todo"
    },
    {
      "id": "T4",
      "title": "Release: branch + review, merge ke main, verifikasi migrasi 094 dan health di djiwatravel",
      "type": "ops",
      "spec_file": "docs/tasks/T4.md",
      "acceptance": [
        "perubahan masuk lewat branch dan review, bukan push langsung ke main",
        "npx vitest run: tidak ada berkas gagal baru dibanding baseline sebelum perubahan",
        "autodeploy djiwatravel menerapkan 094 tanpa error; deploy_schema_migrations mencatat 094_customer_order_device_signature.sql",
        "order uji baru (guest dan member) memiliki device_platform terisi dan tampil di admin; halaman pelanggan tidak menampilkannya",
        "status local/commit/push/deploy/health dilaporkan terpisah sesuai AGENTS.md"
      ],
      "files_hint": [
        "scripts/apply-migrations.sh",
        "migrations/094_customer_order_device_signature.sql"
      ],
      "depends_on": ["T3"],
      "size": "S",
      "risk": "med",
      "requires_approval": true,
      "executor": "human",
      "status": "todo"
    }
  ]
}
```

## SPEC T1

```markdown
### T1.md — Migrasi 094: kolom perangkat di customer_orders
- **Tujuan:** Menyediakan tiga kolom nullable untuk tanda tangan perangkat kasar per order (PLAN-2026-12-20-002).
- **Target VPS:** djiwatravel (diterapkan autodeploy lewat `scripts/apply-migrations.sh`; jangan dijalankan manual di produksi oleh executor).
- **File:**
  - `migrations/094_customer_order_device_signature.sql` (baru)
  - `drizzle/schema.ts` (tabel `customerOrders`, sekitar baris 218)
  - `src/test/customer-order-device-migration.test.ts` (baru)
- **Langkah:**
  1. Konfirmasi `ls migrations | tail -1` masih `093_esim_iak_reissue_telemetry.sql`. Jika sudah ada 094 dari pekerjaan lain, STOP dan lapor (jangan menimpa).
  2. Salin gaya header dari `migrations/093_esim_iak_reissue_telemetry.sql`: komentar yang menyebut PLAN-2026-12-20-002 task T1, bahwa semua statement aditif/idempoten, dan bahwa rollback = abaikan kolom.
  3. Tulis tepat satu statement:
     ```sql
     alter table public.customer_orders
       add column if not exists device_platform text,
       add column if not exists device_browser text,
       add column if not exists device_model text;
     ```
     Tanpa CHECK, default, index, drop, rename, atau backfill. Tanpa blok grant/RLS (tabel sudah punya hak akses).
  4. Di `drizzle/schema.ts`, tambahkan di `customerOrders` (setelah `refundedAt`): `devicePlatform: text("device_platform")`, `deviceBrowser: text("device_browser")`, `deviceModel: text("device_model")`.
  5. Tes statis (pola `src/test/esim-iak-reissue-migration.test.ts`): file ada; setelah membuang komentar tidak ada `drop`, `rename`, `truncate`, `delete`, `update`; setiap `add column` memakai `if not exists`; ketiga nama kolom ada. Opsional (opt-in `TEST_DATABASE_URL`, seperti tes 093): terapkan dua kali pada skema yang punya `customer_orders` dan pastikan tidak error.
- **Kriteria terima:**
  - [ ] File 094 aditif dan idempoten, tanpa statement destruktif
  - [ ] Tiga kolom nullable `text` ada di `customer_orders`
  - [ ] `drizzle/schema.ts` memuat tiga kolom
  - [ ] Tes statis lulus
  - [ ] Tidak menyentuh `esim_profiles`, berkas IAK, atau skrip deploy
- **Cara uji:** `npx vitest run src/test/customer-order-device-migration.test.ts` lalu `npx tsc --noEmit` (atau perintah typecheck repo). Bandingkan `npx vitest run` penuh dengan baseline: tidak boleh ada kegagalan baru.
- **Approval:** `requires_approval: true`. Penerapan ke produksi hanya lewat autodeploy di T4.
```

## SPEC T2

```markdown
### T2.md — Helper klien device-signature
- **Tujuan:** Menurunkan `{platform, browser, model}` dari `navigator` secara aman dan tanpa efek samping.
- **File:**
  - `src/lib/device-signature.ts` (baru)
  - `src/test/device-signature.test.ts` (baru)
- **Langkah:**
  1. Ekspor `type DevicePlatform = "ios" | "android" | "desktop" | "tablet" | "other"` dan `type DeviceSignature = { platform: DevicePlatform; browser: string | null; model: string | null }`.
  2. Ekspor `deriveDeviceSignature(env, highEntropy?)` — sinkron, murni. `env` adalah objek mirip navigator (`userAgent`, `userAgentData?: {brands, mobile, platform}`, `maxTouchPoints?`, `platform?`). `highEntropy` opsional `{model?, platformVersion?}`.
     - `env` undefined atau tanpa data -> `{platform:"other", browser:null, model:null}`.
     - Client hints: `userAgentData.platform` ("Android" -> android; "Windows"/"macOS"/"Linux"/"Chrome OS" -> desktop; mobile=true tanpa platform dikenal -> other). Browser dari `brands` dengan mengabaikan brand "Not A Brand"/"Not)A;Brand"/"Chromium" bila ada brand lebih spesifik (Google Chrome, Microsoft Edge, Opera, Samsung Internet); format "Chrome 131" dari versi mayor. Model dari `highEntropy.model` (kosong -> null).
     - Fallback UA: iPhone/iPod -> ios; iPad -> tablet (platform ios-family; pilih `tablet` sesuai enum, dan tetap beri browser Safari); Macintosh + `maxTouchPoints > 1` -> tablet (iPadOS menyamar Mac); Android -> android (UA "Mobile" ada) atau tablet (tanpa "Mobile"); Windows/Macintosh/X11/CrOS -> desktop. Browser: CriOS -> Chrome, FxiOS/Firefox -> Firefox, EdgiOS/Edg -> Edge, OPiOS/OPR -> Opera, SamsungBrowser -> Samsung Internet, Version/x + Safari -> Safari; versi mayor saja. Model iOS selalu null.
     - Bungkus seluruh isi di try/catch -> kembalikan nilai "other" bila ada error.
  3. Ekspor `async collectDeviceSignature(): Promise<DeviceSignature>`: guard `typeof navigator === "undefined"` -> nilai "other"; bila `navigator.userAgentData?.getHighEntropyValues` ada, panggil dengan `["model","platformVersion"]` dibalap dengan timeout 300 ms (`Promise.race`), tangkap semua error; lalu panggil `deriveDeviceSignature(navigator, highEntropy)`. Tidak pernah melempar.
  4. Jangan memakai localStorage/cookie, jangan menyimpan apa pun, jangan ada dependensi baru, tanpa `window` di level modul (SSR-safe).
  5. Tes (vitest, tanpa jsdom): iOS Safari UA iPhone -> `{ios, "Safari 18", null}` (gunakan UA nyata); iPadOS menyamar Mac dengan maxTouchPoints 5 -> tablet; Android Chrome client-hints + highEntropy `{model:"Pixel 8"}` -> `{android, "Chrome 131", "Pixel 8"}`; Android tanpa highEntropy -> model null; desktop Windows Chrome -> desktop; Firefox desktop UA; UA kosong/tak dikenal -> other; `env` undefined (SSR) -> other; `collectDeviceSignature` dengan `getHighEntropyValues` yang reject dan yang tidak pernah resolve (fake timers) -> tidak melempar, model null.
- **Kriteria terima:**
  - [ ] Fungsi murni, SSR-safe, tidak pernah melempar
  - [ ] Client hints diutamakan; fallback UA untuk iOS/Safari/Firefox
  - [ ] Tidak ada cookie/storage/dependensi baru
  - [ ] Semua kasus tes di atas lulus
- **Cara uji:** `npx vitest run src/test/device-signature.test.ts`; lalu `npx vitest run` penuh dan bandingkan dengan baseline (tidak ada kegagalan baru).
```

## SPEC T3

```markdown
### T3.md — Sanitiser server, kirim signature, simpan, tampil di admin
- **Tujuan:** Membawa signature dari klien ke kolom order dan menampilkannya hanya di admin.
- **Target VPS:** djiwatravel (kode ini baru live setelah T4).
- **Daftar lengkap jalur pembuatan order (hasil verifikasi repo):**
  1. Klien: `src/components/checkout-form.tsx:160` -> `createOrder()` di `src/lib/orders.ts:303`. Satu-satunya pemanggil; dipakai `src/components/esim-checkout-sheet.tsx` (quick-buy) dan `src/routes/checkout.$id.tsx`. Mencakup instant, preorder (`preorderRequested`), guest, member, dan Djiwa Pay (order dibuat dulu, lalu `chargeTravelOrderWithDjiwaPay`).
  2. Titik tambah payload: di `orders.ts` tepat sebelum `createGuestOrderDraft({data})` (sekitar baris 352) dan `createAuthenticatedOrder({data})` (sekitar baris 363). Panggil `await collectDeviceSignature()` SEKALI sebelum cabang `guestCheckout` (di luar `nextPending`/sessionStorage; jangan masukkan ke kunci idempotency), lalu sertakan `deviceSignature` di kedua objek `data`.
  3. Server member: `createAuthenticatedOrderSchema` (`src/lib/customer-orders.server.ts:24`) + `tx.insert(customerOrders).values({...})` (baris ~129).
  4. Server guest: `createGuestOrderSchema` (`src/lib/guest-orders.server.ts:~55`) + `tx.insert(customerOrders).values({...})` (baris ~166).
  5. Tidak ada insert lain; recovery (`customer-order-recovery.server.ts`, `api.order-recovery.ts`) tidak membuat order dan tidak diubah. Jalur retry idempotent (order sudah ada) mengembalikan sebelum insert, jadi signature tidak ditimpa.
- **File:**
  - `src/lib/device-signature.server.ts` (baru)
  - `src/lib/orders.ts`, `src/lib/customer-orders.server.ts`, `src/lib/guest-orders.server.ts`
  - `src/lib/admin-read-model.server.ts`, `src/routes/admin.orders.$id.tsx`
  - `src/test/device-signature-server.test.ts` (baru); tambahkan satu asersi ke tes order yang ada hanya bila murah dan tidak merusak baseline
- **Langkah:**
  1. `device-signature.server.ts`: ekspor `DEVICE_PLATFORMS = ["ios","android","desktop","tablet","other"] as const`, `deviceSignatureInputSchema = z.unknown().optional()` (jangan menolak input; sanitiser yang menjinakkan), dan `sanitizeDeviceSignature(input: unknown): {devicePlatform: string|null; deviceBrowser: string|null; deviceModel: string|null}`:
     - bukan objek biasa/null/undefined -> semua null.
     - `platform`: string, trim, lowercase; dalam enum -> itu; selain itu -> `"other"`; bila objek ada tapi platform bukan string -> `"other"`.
     - `browser` maks 40, `model` maks 60: harus string; buang karakter kontrol; sisakan hanya `[A-Za-z0-9 ._()+\-/]`; rapikan spasi; truncate; kosong -> null.
     - Tidak pernah melempar; tidak membaca header request; tidak menghasilkan nilai selain tiga field itu.
  2. Di kedua schema Zod tambahkan `deviceSignature: z.unknown().optional()` (jangan `.strict()` yang bisa menolak order). Di kedua insert, `...sanitizeDeviceSignature(data.deviceSignature)` ke `values({...})` (nama field Drizzle: `devicePlatform`, `deviceBrowser`, `deviceModel`; tergantung T1).
  3. `orders.ts`: impor `collectDeviceSignature`, bungkus pemanggilan dengan try/catch sehingga kegagalan -> `undefined`. Sertakan di payload; JANGAN simpan di `djiwa.pending-order` dan jangan ubah tipe `Order`/`PendingOrder`.
  4. Admin read: tambahkan `o.device_platform, o.device_browser, o.device_model` ke SELECT di `getAdminOrderDetailHandler` (baris ~284) dan field `device: { platform: text(row,"device_platform"), browser: text(row,"device_browser"), model: text(row,"device_model") }` pada objek hasil. Jangan ubah `orderSummaryColumns`, `toClientOrder`, receipt, atau halaman order.
  5. Admin tampil: di panel "Read model" `src/routes/admin.orders.$id.tsx` (setelah baris "Provisioning") tambah `<div className={rowCls}><dt>Perangkat</dt><dd>…</dd></div>`. Format: label platform (iOS/Android/Desktop/Tablet/Lainnya) + " · " + browser + (model ? " · " + model : ""); bila `platform` null -> "—". Teks admin boleh menyebut iOS/Android. Tidak ada nama vendor penyedia.
  6. Tes `device-signature-server.test.ts`: platform valid lolos (case-insensitive); platform `"windows"`/`"<script>"`/angka/objek -> `other`; browser 200 karakter terpotong 40; model dengan karakter kontrol, `<`, `>`, emoji, newline dibersihkan; string kosong/spasi -> null; input `undefined`, `null`, string, array, angka -> semua null; objek dengan field ekstra (`email`, `userId`) -> field ekstra diabaikan (hasil hanya tiga key). Jika ada tes handler order yang ada, tambah satu kasus bahwa `deviceSignature` mentah tidak mengubah `customerAuthSubject`.
- **Kriteria terima:**
  - [ ] Sanitiser murni, tidak pernah melempar, enum dijepit, panjang dibatasi, junk dibuang
  - [ ] Dua insert menulis tiga kolom; payload dikirim dari satu tempat di `createOrder`
  - [ ] Tidak ada perubahan pada permukaan pelanggan (receipt/order/email/WA) atau tipe `Order`
  - [ ] Admin detail menampilkan "Perangkat"; order lama menampilkan "—"
  - [ ] Tidak menyentuh integrasi IAK, `esim_profiles`, `esim-provider.ts`, `esim-provisioning-refresh.server.ts`, skrip deploy
  - [ ] Typecheck lulus; tidak ada kegagalan tes baru vs baseline (~5 berkas gagal lama tidak diperbaiki)
- **Cara uji:** `npx vitest run src/test/device-signature-server.test.ts src/test/device-signature.test.ts`; `npx vitest run` penuh vs baseline; lalu uji manual lokal: buat order guest dari browser, cek `select device_platform, device_browser, device_model from customer_orders order by created_at desc limit 1`, buka `/admin/orders/<id>`, pastikan baris Perangkat muncul dan halaman `/order/<id>` tidak memuatnya.
```

## SPEC T4

```markdown
### T4.md — Release ke djiwatravel (human, perlu approval)
- **Tujuan:** Mengirim T1–T3 ke produksi dengan aman.
- **Target VPS:** djiwatravel. Autodeploy berjalan saat push ke `main`; jangan push langsung dan jangan build di worktree produksi.
- **Langkah:**
  1. Pastikan T1–T3 selesai di branch (mis. `feat/order-device-info`), `npx vitest run` penuh sama dengan baseline (daftar berkas gagal tidak bertambah), typecheck dan lint lulus.
  2. Buka PR dan minta review; pastikan diff hanya berisi: migrasi 094, `drizzle/schema.ts`, helper klien, sanitiser server, `orders.ts`, dua server order, admin read model + halaman admin, dan tes.
  3. Pastikan tidak ada migrasi bernomor 094 lain di `main` (rebase bila perlu); migrasi harus tetap statement `add column if not exists` tunggal.
  4. Setelah approval, merge ke `main`. Pantau autodeploy: `scripts/apply-migrations.sh` harus menerapkan 094 (cek `deploy_schema_migrations`), lalu health check hijau.
  5. Verifikasi: buat satu order guest dan satu order member (QRIS, tanpa perlu membayar penuh bila order draft cukup); cek `device_platform` terisi, baris "Perangkat" tampil di admin, dan tidak ada tanda perangkat di halaman pelanggan/receipt.
  6. Laporkan terpisah: local / commit / push / deploy / health sesuai `AGENTS.md`.
- **Kriteria terima:**
  - [ ] Masuk lewat branch + review
  - [ ] 094 tercatat sukses, deploy tidak aborsi
  - [ ] Order uji baru memiliki signature dan tampil di admin saja
  - [ ] Status lima tahap dilaporkan terpisah
- **Rollback:** Kode baru bisa di-revert tanpa menyentuh DB; kolom nullable dibiarkan (tidak ada kode lama yang bergantung padanya, tidak ada drop).
- **Approval:** `requires_approval: true`, executor human.
```
