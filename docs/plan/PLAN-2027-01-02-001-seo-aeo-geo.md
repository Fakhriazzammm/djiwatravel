# PLAN-2027-01-02-001 — Peningkatan SEO, AEO, GEO

Status: RENCANA. Audit baca-saja terhadap produksi `djiwatravel.com` (2 Januari 2027). Tidak ada kode, DNS, atau deploy yang diubah.

## Ringkasan

Fondasi teknis sudah baik. Yang lemah: **otoritas dan jangkauan** (kita belum muncul untuk kata kunci non-merek), **sisa indeks di domain asing**, dan **pengukuran**.

## Kondisi sekarang

### Sudah baik
- `robots.txt`, `sitemap.xml`, `llms.txt`, `llms-full.txt`, dan `llms/esim/<kode>.txt` hidup. IndexNow jalan otomatis tiap deploy (5.092 URL, HTTP 200).
- Halaman sampel dirender di server: deskripsi meta, canonical, dan OG ada; tanpa `noindex`.
- JSON-LD: Organization, WebSite, Product/AggregateOffer, FAQPage, Article, HowTo, BreadcrumbList.
- GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended, Bingbot tidak diblokir (HTTP 200).
- `/esim/finder` menautkan 218 halaman negara. Server MCP publik + `/untuk-ai`.

### Isi sitemap
| Bagian | URL |
|---|---|
| `/plan/*` | 4.530 (±89%) |
| `/destination/*` | 217 |
| `/llms/esim/*.txt` | 217 |
| `/panduan/*` | 93 |
| lainnya | ±35 |

### Data 30 hari (DB produksi; bot tercatat sejak awal Desember)
- Crawler: GPTBot 15.627, Google 7.927, Apple 7.099, Meta AI 5.613, Bing 778.
- Dipakai untuk menjawab pengguna AI: ChatGPT 9, Claude 1 (salah satunya probe `/.git/HEAD`).
- Sesi: langsung 257, Instagram/Threads/Facebook ±60, **Google 15**, Bing 2, dari AI 0.

### Masalah
1. **Tidak muncul untuk kata kunci non-merek.** Sampel "beli eSIM Jepang murah bayar QRIS", "eSIM Korea Selatan harga rupiah", "eSIM luar negeri terbaik": `djiwatravel.com` tidak ada di 10 besar. Pencarian merek "Djiwa Travel" ada.
2. **Konten lama kita terindeks di `miftahululum.com`.** Di sampel Jepang, `miftahululum.com/destination/jp` (judul "— Djiwa Travel") ada di posisi 1; `/sa`, `/sg`, `/th`, `/cn`, `/panduan`, `/my-trips` juga terindeks. URL itu kini 404, dan beranda domain itu situs pondok pesantren. Sampel diambil lewat TinyFish Search, bukan Google langsung.
3. **Tidak ada `aggregateRating`/ulasan** di JSON-LD halaman negara.
4. **Gambar OG generik** (`icon-512.png`) di 212 dari 216 halaman negara yang di-crawl, juga beranda, tiket, titip belanja.
5. **Judul terlalu panjang** (>60 karakter): panduan 81/93, negara 114/216.
6. **Beranda dan `/explore` tidak menautkan halaman negara** di HTML server; hanya lewat `/esim/finder`.
7. **`/titip-belanja*` berat**: ±1,4 MB HTML (±250 KB terkompresi).
8. **Tidak ada halaman tentang/perusahaan** (`/about`, `/tentang` 404). `sameAs` hanya Instagram.
9. Kecil: `/tiket` tipis (±98 kata) dan ada halaman dengan jumlah H1 bukan satu (`/tiket`, `/template`); `/destination/ve` sempat 404 lalu 200.

Belum diukur: Core Web Vitals (kuota PageSpeed API habis), data Google Search Console (tidak ada akses), dan jawaban langsung ChatGPT/Perplexity/Gemini. 502 yang muncul saat crawl berasal dari restart autodeploy, bukan masalah tetap; tetapi restart itu membuat situs menolak koneksi beberapa detik.

## Rencana

Ukuran: S ≤ setengah hari, M 1–2 hari, L > 2 hari.

### Fase 0 — ukur dan bersihkan (minggu 1)
| ID | Tugas | Kriteria selesai | files_hint | depends_on | size | risk | Persetujuan |
|---|---|---|---|---|---|---|---|
| S1 | Pasang Google Search Console + Bing Webmaster, kirim sitemap | Properti terverifikasi (TXT DNS), sitemap "berhasil", baseline query/klik/indeks dicatat | DNS saja | – | S | rendah | pemilik (akun & DNS) |
| S2 | Hapus sisa indeks di `miftahululum.com` (domain pihak lain, tidak bisa kita redirect) | Permintaan di Google "Refresh Outdated Content" dan Bing "Content Removal" terkirim; pengelola domain dihubungi; tidak ada URL Djiwa di hasil | lihat "Lampiran S2" | – | S | sedang | pemilik (akun Google/Microsoft, kirim pesan) |
| S3 | Baseline GEO: 20 pertanyaan pembeli di ChatGPT, Gemini, Perplexity, Google AI | Tabel per pertanyaan: disebut/dikutip, pesaing yang dikutip, tanggal | `docs/plan/` | – | S | rendah | – |

### Fase 1 — perbaikan on-page (minggu 1–2)
| ID | Tugas | Kriteria selesai | files_hint | depends_on | size | risk | Persetujuan |
|---|---|---|---|---|---|---|---|
| S4 | Judul ≤60 karakter untuk negara, panduan, plan, template | Tes gagal bila judul hasil generator >60 | `src/routes/destination.$code.tsx`, `src/routes/panduan.$slug.tsx`, `src/lib/seo.ts`, `src/test/seo-product-ranking.test.ts` | – | S | rendah | – |
| S5 | Gambar OG per negara dan per layanan | Semua negara berpaket punya OG sendiri; URL gambar HTTP 200 | `public/og/`, helper `destinationOgImage` | – | M | rendah | bila pakai generator berbayar |
| S6 | Tautan negara populer di beranda/`/explore`, dan "negara terkait" antar halaman negara | ≥12 tautan `<a href="/destination/…">` di HTML server beranda; tiap halaman negara menaut ≥6 negara; lolos standar mobile padat | `src/components/home-hero.tsx`, `src/routes/explore.tsx`, `src/routes/destination.$code.tsx` | – | M | rendah | – |
| S7 | Perkecil payload `/titip-belanja` | HTML mentah <300 KB, fungsi sama | `src/routes/titip-belanja*` | – | M | sedang | – |
| S8 | Rapikan sitemap: prioritaskan `/plan` yang layak, keluarkan `llms/esim/*.txt` (tetap ditautkan dari `llms.txt`) | Aturan di satu tempat dengan tes; jumlah sebelum/sesudah dicatat | `src/routes/sitemap[.]xml.ts`, `src/lib/seo-indexability.server.ts` | S1 (pakai data indeks) | M | sedang | – |

### Fase 2 — kepercayaan dan jawaban (minggu 3–6)
| ID | Tugas | Kriteria selesai | files_hint | depends_on | size | risk | Persetujuan |
|---|---|---|---|---|---|---|---|
| S9 | Halaman `/tentang`: badan usaha, kontak, jaringan/provider, kebijakan refund; Organization lengkap | HTTP 200, ada di sitemap dan `llms.txt`; `sameAs` berisi akun resmi yang nyata; Admin bisa mengubah kontak bila sudah ada pengaturannya | `src/routes/`, `src/lib/seo.ts`, `src/lib/public-search-pages.ts` | – | M | rendah | teks dari pemilik |
| S10 | Ulasan pembeli asli: minta setelah eSIM aktif, moderasi di Admin, tampil di halaman negara + `aggregateRating` | Hanya ulasan dari order nyata; skema hanya muncul bila ada ulasan; moderasi Admin jalan end-to-end | migrasi baru, `src/routes/destination.$code.tsx`, Admin | – | L | sedang | migrasi |
| S11 | Blok jawaban singkat + tabel perbandingan di negara teratas (Jepang, Korea, Singapura, Thailand, Malaysia, Saudi, Tiongkok, Eropa) | Jawaban 40–60 kata di atas, angka dari data harga nyata, tanggal diperbarui tampil | `src/lib/geo.ts`, `src/routes/destination.$code.tsx` | S3 | M | rendah | – |
| S12 | Panduan pembanding & masalah ("eSIM vs roaming Telkomsel/XL ke Jepang", "eSIM umroh", "eSIM tidak aktif") | 10 artikel dengan sumber resmi bertanggal dan tautan ke halaman negara | `src/lib/travel-guides*` | S1, S3 | L | rendah | review pemilik |

### Fase 3 — otoritas di luar situs (berjalan terus)
| ID | Tugas | Kriteria selesai | depends_on | size | risk | Persetujuan |
|---|---|---|---|---|---|---|
| S13 | Profil resmi: Google Business, TikTok, YouTube, LinkedIn, direktori MCP | ≥5 profil aktif dan masuk `sameAs` | S9 | M | rendah | pemilik |
| S14 | Penyebutan pihak ketiga: blog travel, komunitas umroh/Jepang, ulasan | ≥10 tautan/penyebutan nyata, tanpa beli tautan | S9 | L | sedang | biaya apa pun |

## Target 90 hari (ditinjau ulang setelah baseline S1)
- Sesi organik: 15 → ≥300 per 30 hari.
- ≥20 kata kunci non-merek di 20 besar.
- Disebut/dikutip di ≥5 dari 20 pertanyaan GEO.
- Nol URL Djiwa di domain asing.

## Urutan kerja yang disarankan
S2 → S1 → S3 → S4 → S6 → S5 → S9, lalu sisanya.

## Lampiran S2 — `miftahululum.com`

Bukan domain kita (dikonfirmasi pemilik). Terdaftar 4 September 2026, di Cloudflare. Log nginx Travel VPS menunjukkan PetalBot pernah mengambil aset kita dengan referer domain itu (20 dan 29 Desember), dan indeks pencari memuat salinan halaman Djiwa bertanggal 9–12 November. Dugaan (belum terbukti): domain itu dulu mengarah ke server kita. Sekarang tidak: halaman Djiwa di sana 404 dan server kita menjawab 404 untuk host asing.

**Tidak bisa:** 301 dari domain itu ke `djiwatravel.com`; hanya pengelolanya yang bisa.

**Langkah:**
1. Google: <https://search.google.com/search-console/remove-outdated-content> — kirim per URL (berlaku untuk halaman yang sudah 404, tanpa harus memiliki domain).
2. Bing: <https://www.bing.com/webmasters/tools/contentremoval> — sama, per URL.
3. Cek `site:miftahululum.com Djiwa` di Google untuk URL tambahan.

URL yang terlihat di sampel (semua 404 saat dicek):
- https://miftahululum.com/destination/jp
- https://miftahululum.com/destination/sa
- https://miftahululum.com/destination/sg
- https://miftahululum.com/destination/th
- https://miftahululum.com/destination/cn
- https://miftahululum.com/panduan
- https://miftahululum.com/my-trips
- https://miftahululum.com/panduan/tas-jepang-anello-legato-largo-longchamp

**Pesan untuk pengelola domain (opsional, lebih kuat daripada penghapusan):**

> Assalamu'alaikum. Kami dari Djiwa Travel (djiwatravel.com). Mesin pencari masih menampilkan halaman lama kami di alamat miftahululum.com. Mohon bantuannya memasang pengalihan 301 untuk `/destination/*`, `/panduan*`, `/plan/*`, dan `/my-trips` ke alamat yang sama di https://djiwatravel.com. Halaman pesantren tidak terpengaruh. Terima kasih.
