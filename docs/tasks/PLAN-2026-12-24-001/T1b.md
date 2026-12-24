# T1b — 18 artikel: tambah FAQ agar setiap artikel punya ≥3 FAQ

**Branch:** `feat/seo-geo-2026-12` (sudah ada, jangan pindah branch/worktree).

## Latar
Setelah T1, masih ada **18 artikel** yang hanya punya **2** `faqs` (mereka sudah punya `summary` dan
`keywords`, jadi jangan diubah). Tujuannya: setiap artikel di `travelGuides` punya **minimal 3 `faqs`**,
supaya permukaan jawaban yang bisa dikutip mesin AI seragam.

## Daftar 18 slug dan lokasi file
Ada di `src/lib/travel-guides.ts`:
- `anello-dan-legato-largo-apakah-sama`
- `ukuran-ransel-anello-untuk-laptop`
- `kode-model-warna-tas-jepang-jastip`
- `itinerary-kansai-7-hari-dengan-anak`
- `menginap-kyoto-atau-osaka-itinerary-jepang`
- `tokyo-hujan-itinerary-ueno-sehari`
- `internet-umrah-orang-tua-titik-temu`
- `peta-offline-makkah-madinah-umrah`
- `esim-arab-saudi-nomor-lokal-atau-data`
- `pindah-esim-travel-ke-hp-baru`
- `itinerary-tokyo-4-hari-pertama-kali`
- `klia2-ke-kl-sentral-cara-dan-pilihan`
- `kartu-atm-visa-mastercard-di-luar-negeri`
- `easycard-taiwan-cara-beli-dan-pakai`
- `internet-di-china-untuk-turis`
- `batas-barang-bawaan-luar-negeri-bea-cukai`
- `octopus-card-hong-kong-cara-pakai`
- `esim-eropa-satu-paket-banyak-negara`

## Yang dikerjakan
- Untuk setiap slug di atas: tambahkan **1 FAQ baru** (boleh 2 bila ingin) sehingga `faqs.length >= 3`.
- Pertanyaan baru **tidak boleh mengulang** pertanyaan yang sudah ada di artikel itu, dan jawabannya
  harus konsisten dengan isi `paragraphs`/`steps` artikel tersebut. Bahasa Indonesia, 1–3 kalimat,
  bentuk pertanyaan sehari-hari.
- Jangan mengubah `summary`, `keywords`, `paragraphs`, `steps`, `sources`, `image`, `imageAlt`,
  `publishedAt`. Jangan mengubah `updatedAt` (biarkan seperti sekarang).
- Jangan menyebut angka harga, jangan mengarang fakta/URL baru.
- Sentuh HANYA file `src/lib/travel-guides.ts`.

## Bukti
```bash
export PATH="$HOME/.bun/bin:$PATH"
bunx vitest run src/test/travel-guides.test.ts
```
Tulis `docs/reports/PLAN-2026-12-24-001-T1b.md` (daftar 18 slug + jumlah faqs setelah perubahan).
