# Rencana migrasi eSIM ke IAK (provider ketiga)

Status: rencana, belum ada kode. Sumber: https://api.iak.id/developer/getting-started

## Prinsip
Sama seperti TripoSIM: IAK ditambah sebagai provider ketiga di `src/lib/esim-provider.ts`.
Order lama (eSIM Access, TripoSIM) tetap dibaca dari kolom `esim_provisioning_orders.provider`
dan data tersimpan. `ESIM_PROVIDER=iak` hanya memilih provider untuk penjualan baru.

## Fakta API IAK
- Auth: `username` (nomor HP akun) + `sign = md5(username + api_key + <kunci>)`.
  Kunci: `ref_id` untuk top-up/check-status, `'pl'` pricelist, `'esim-inter'` daftar negara.
- Base: production `https://prepaid.iak.id`, sandbox `https://prepaid.iak.dev`. Wajib whitelist IP server.
- Katalog: `POST /api/pricelist` (product_code, product_nominal, product_price IDR, status),
  `POST /api/esiminternationallist/:type` (negara per local/regional/global).
- Order: `POST /api/top-up` {username, ref_id, customer_id, product_code, sign}. Respons awal selalu PROCESS (rc 39).
  `customer_id` untuk eSIM = nomor acak format 08xxx (12 digit). Top-up ulang dengan `ref_id` sama = check-status (idempoten).
- Hasil: callback ke URL kita (status 1 sukses / 2 gagal) atau `POST /api/check-status`.
  Sukses membawa `sn` dan `activation_code` (`LPA:1$host$kode`). Tidak ada QR; QR dibuat dari string LPA.
- Callback `sign = md5(username+api_key+ref_id)`; tanpa HMAC dan tanpa timestamp (replay tidak terlindungi).
- Sandbox: 8 digit terakhir `customer_id` 11111111 = sukses, 22222222 = gagal, lainnya = pending.
- Kode error penting: 17 deposit kurang, 18/19 nomor eSIM tidak tersedia/terpakai, 102 IP belum di-whitelist,
  106 produk nonaktif, 301 batas kirim email.
- Harga IDR, dipotong dari deposit IAK.

## Hal yang belum diketahui (blocker, perlu dites di sandbox)
1. Pemetaan produk: pricelist hanya punya `product_code` + teks `product_nominal`/`product_details`.
   Negara, kuota, dan masa berlaku harus diurai dari teks atau dari `esiminternationallist`. Perlu contoh data nyata.
2. Arti `customer_id` eSIM: acak bebas, atau harus dipilih dari `esimlist` (kode 18 menyebut "E-SIM List API")?
3. Usage/sisa kuota: tidak ada di dokumentasi. eSIM IAK kemungkinan tanpa bar usage.
4. Tidak ada top-up kuota, cancel, atau refund di dokumentasi.
5. Minimal deposit production dan syarat aktivasi akun (sudah dicek pemilik: hasil belum dicatat di sini).

## Fase
1. Sandbox: akun IAK, `username` + API key sandbox, whitelist IP VPS Travel. Skrip uji katalog, order, check-status. Isi bagian "belum diketahui".
2. `src/lib/iak.ts`: klien (sign, pricelist, top-up, check-status, balance), kunci idempotensi dari `ref_id` = id transaksi.
3. `esim-provider.ts`: `EsimProviderName` tambah `"iak"`. Provider dari kode paket: prefix `iak:`. Konversi harga IDR ke satuan internal pakai kurs tetap yang dikonfigurasi.
4. `mayar-provisioning.server.ts`: cabang order IAK. Karena hasil asinkron, status order tetap PENDING sampai callback atau polling check-status.
5. `src/routes/api.webhooks.iak.ts`: verifikasi `sign`, dedupe per `ref_id`+status, selalu re-baca lewat check-status sebelum percaya, balas sesuai kebutuhan IAK.
6. Refresh/usage: eSIM IAK tanpa usage. Halaman pelanggan dan admin menyembunyikan bar usage untuk provider `iak`, tidak menampilkan angka palsu.
7. Admin: pil "IAK" di `ProviderPill`, saldo deposit IAK di preorders/dashboard, readiness `IAK_*`.
8. Env: `IAK_USERNAME`, `IAK_API_KEY`, `IAK_BASE_URL`, `IAK_CALLBACK_SECRET` bila ada. Hanya di server.
9. Peluncuran: tes sandbox penuh, deposit kecil, satu pembelian nyata, lalu `ESIM_PROVIDER=iak`. Rollback = kembalikan nilai env.

## Tidak boleh diubah
`ESIM_ACCESS_SECRET_KEY`, kunci enkripsi profil eSIM, kredensial/route/token eSIM Access dan TripoSIM selama eSIM lama masih ada.
