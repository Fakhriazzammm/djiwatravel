import { searchGuides } from "./travel-guides-search";
import { esimExplainerGuides } from "./travel-guides-esim";
import { itineraryGuides } from "./travel-guides-itinerary";
import { transitGuides } from "./travel-guides-transit";
import { gscGuides } from "./travel-guides-gsc";
import { esimDeepGuides } from "./travel-guides-esim-deep";
import { growthGuides } from "./travel-guides-growth";
import { japanDemandGuides } from "./travel-guides-japan-demand";

export type GuideLink =
  | { to: "/titip-belanja" | "/my-trips/new" | "/catalog" | "/template"; label: string }
  | { guide: string; label: string }
  | { template: string; label: string };

export type TravelGuide = {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  heading: string;
  publishedAt: string;
  updatedAt: string;
  readTime: string;
  image?: string;
  imageAlt?: string;
  sources?: readonly { label: string; url: string }[];
  /** Answer-first summary (40–60 words): shown at the top, used as the Article `abstract` and speakable text. */
  summary?: string;
  /** Visible Q&A rendered on the page and emitted as FAQPage JSON-LD (same text, so they cannot drift). */
  faqs?: readonly { question: string; answer: string }[];
  /** Search topics for Article `keywords`. */
  keywords?: readonly string[];
  paragraphs: readonly string[];
  steps: readonly { title: string; body: string }[];
  /** Set true only when `steps` is a real procedure (not a packing/preparation list). */
  howTo?: boolean;
  relatedDestinations: readonly { code: string; label: string }[];
  /** Internal links to other guides or product pages, shown beside the destinations. */
  relatedLinks?: readonly GuideLink[];
};

/** Curated guides are intentionally versioned in source so every indexed page stays useful. */
export const travelGuides: readonly TravelGuide[] = [
  ...gscGuides,
  ...searchGuides,
  ...transitGuides,
  ...itineraryGuides,
  ...esimExplainerGuides,
  ...esimDeepGuides,
  ...growthGuides,
  ...japanDemandGuides,
  {
    slug: "tax-refund-jepang-2026",
    title: "Tax Refund Jepang 2026: Cara Kerja Aturan Baru",
    description:
      "Mulai 1 November 2026, belanja tax-free di Jepang memakai sistem refund. Pahami proses toko, batas 90 hari, pemeriksaan bea cukai, dan cara menerima pengembalian.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Cara mengurus refund pajak setelah belanja di Jepang",
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-24",
    readTime: "4 menit baca",
    image: "/assets/guides/tax-refund-jepang-2026.jpg",
    imageAlt:
      "Traveler menyiapkan paspor dan tas belanja di dekat kios bea cukai di bandara Jepang",
    summary:
      "Tax refund Jepang adalah pengembalian pajak konsumsi untuk belanja tax-free oleh wisatawan non-residen. Kamu membayar harga termasuk pajak di toko, lalu setelah bea cukai mengonfirmasi barang dibawa keluar Jepang, toko atau penyedia refund memproses pengembalian. Simpan struk, bawa semua barang, dan selesaikan konfirmasi sebelum menyerahkan bagasi tercatat.",
    faqs: [
      {
        question: "Bagaimana cara kerja tax refund di Jepang?",
        answer:
          "Kamu membayar harga termasuk pajak di toko tax-free, lalu setelah bea cukai mengonfirmasi barang dibawa keluar Jepang, toko atau penyedia refund memproses pengembalian melalui metode yang didaftarkan saat pembelian.",
      },
      {
        question: "Kapan dan di mana prosedur refund dilakukan?",
        answer:
          "Lakukan konfirmasi bea cukai di bandara atau pelabuhan tempat kamu benar-benar keluar dari Jepang, dalam 90 hari sejak pembelian, dan sebelum menyerahkan bagasi tercatat.",
      },
      {
        question: "Apa yang terjadi jika satu barang dalam nota tidak dibawa?",
        answer:
          "Bea cukai memeriksa barang per transaksi atau nota. Jika satu barang tidak dibawa saat pemeriksaan, barang lain dalam nota yang sama juga tidak bisa mendapat konfirmasi refund.",
      },
      {
        question: "Apakah barang habis pakai bisa direfund jika sudah dipakai?",
        answer:
          "Tidak. Makanan, kosmetik, obat-obatan, dan barang habis pakai lain tidak bisa mendapat refund jika dikonsumsi di Jepang.",
      },
    ],
    keywords: ["tax refund jepang", "pajak jepang", "belanja bebas pajak jepang"],
    paragraphs: [
      "Mulai 1 November 2026, Jepang memakai sistem refund untuk pembelian tax-free. Fasilitas ini hanya berlaku bagi pembeli non-residen dengan status dan dokumen yang memenuhi syarat; status short-term stay termasuk kategori umum untuk wisatawan asing. Tunjukkan paspor dan ikuti pemeriksaan toko untuk mendaftarkan pembelian serta metode refund. Kamu membayar harga termasuk pajak di toko; setelah bea cukai mengonfirmasi barang akan dibawa keluar Jepang, toko atau penyedia refund memproses pengembalian pajak. Tanggal pembelian menentukan sistem yang berlaku.",
      "Umumnya, total belanja perlu mencapai ¥5.000 sebelum pajak per hari di toko yang sama. Pemisahan barang umum dan barang habis pakai, batas ¥500.000 untuk barang habis pakai, serta kemasan khusus barang habis pakai telah dihapus. Namun, barang tax-free tetap harus dibawa keluar Jepang. Makanan, kosmetik, obat-obatan, dan barang habis pakai lain tidak bisa mendapat refund jika dikonsumsi di Jepang.",
      "Lakukan konfirmasi di bandara atau pelabuhan tempat kamu benar-benar keluar dari Jepang, dalam 90 hari sejak pembelian. Pindai paspor di kios atau terminal bea cukai sebelum menyerahkan bagasi tercatat. Jika kamu transit dengan penerbangan domestik, lakukan prosedur di bandara terakhir sebelum terbang ke luar Jepang. Sistem dapat meminta pemeriksaan barang oleh petugas, jadi sisihkan waktu yang cukup.",
      "Bawa semua barang tax-free agar siap diperiksa dan jangan masukkan ke bagasi tercatat lebih dulu. Bea cukai memeriksa barang per transaksi atau nota. Jika satu barang dalam nota tidak kamu bawa saat pemeriksaan, barang lain dalam nota yang sama juga tidak bisa mendapat konfirmasi refund.",
      "Refund diproses setelah konfirmasi bea cukai oleh toko atau penyedia refund yang ditunjuk, memakai metode yang didaftarkan saat pembelian. Prosesnya tidak selalu berupa pembayaran tunai di bandara; cara dan waktunya dapat berbeda antar toko. Tanyakan metode, biaya, dan perkiraan waktu refund saat berbelanja, lalu simpan struk serta petunjuk refund.",
      "Untuk pembeli yang memenuhi kategori penggunaan Visit Japan Web—termasuk wisatawan dengan status short-term stay—konfirmasi daring tersedia di Narita, Haneda, Kansai, Chubu, New Chitose, Fukuoka, dan Naha. Selesaikan di area Wi-Fi khusus pada lobi keberangkatan internasional sebelum pemeriksaan keamanan; warga negara Jepang tidak dapat memakai prosedur daring ini. Cek petunjuk bandara keberangkatanmu sebelum berangkat.",
    ],
    steps: [
      {
        title: "Daftar saat berbelanja",
        body: "Pilih toko tax-free, tunjukkan paspor, dan ikuti petunjuk toko untuk mendaftarkan pembelian serta metode refund. Pembayaran di toko tetap mencakup pajak.",
      },
      {
        title: "Simpan barang tax-free agar mudah dijangkau",
        body: "Jangan masukkan barang tax-free ke bagasi tercatat sebelum prosedur bea cukai. Pastikan semua barang dari setiap nota tetap bersama kamu; barang habis pakai jangan dikonsumsi di Jepang.",
      },
      {
        title: "Konfirmasi sebelum bagasi diserahkan",
        body: "Dalam 90 hari sejak pembelian, pindai paspor di kios atau terminal bea cukai di bandara atau pelabuhan keberangkatan terakhir dari Jepang. Tunjukkan barang kepada petugas jika pemeriksaan diminta.",
      },
      {
        title: "Ikuti petunjuk refund dari toko",
        body: "Setelah bea cukai mengonfirmasi barang, toko atau penyedia refund memproses pengembalian melalui metode terdaftar. Tanyakan biaya dan waktu proses sebelum meninggalkan toko.",
      },
    ],
    sources: [
      {
        label: "Japan Tourism Agency: informasi sistem refund untuk wisatawan",
        url: "https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00021.html",
      },
      {
        label: "Japan Tourism Agency: prosedur keberangkatan dan konfirmasi bea cukai",
        url: "https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00050.html",
      },
      {
        label: "Japan Tourism Agency: metode dan waktu refund",
        url: "https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00051.html",
      },
      {
        label: "Japan Tourism Agency: daftar status pembeli yang memenuhi syarat",
        url: "https://www.mlit.go.jp/kankocho/tax-free/content/001981481.pdf",
      },
      {
        label: "Japan Customs: detail prosedur refund di bea cukai (bahasa Inggris)",
        url: "https://www.customs.go.jp/kaigairyoko/taxrefund/C-details.html",
      },
      {
        label: "Japan Tourism Agency: leaflet resmi sistem refund (bahasa Inggris)",
        url: "https://www.mlit.go.jp/kankocho/tax-free/content/002028626.pdf",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      { guide: "cara-memilih-esim-untuk-liburan-ke-jepang", label: "Baca panduan eSIM Jepang" },
    ],
  },
  {
    slug: "cara-memilih-esim-untuk-liburan-ke-jepang",
    title: "Cara Memilih eSIM untuk Liburan ke Jepang",
    description:
      "Cara membandingkan paket eSIM Jepang berdasarkan rute, kebiasaan internet, masa aktif, dan aturan aktivasi sebelum berangkat.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Pilih eSIM Jepang berdasarkan rute dan kebiasaan internetmu",
    publishedAt: "2026-10-15",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/esim-jepang-kuota.jpg",
    imageAlt: "Traveler merencanakan penggunaan eSIM untuk perjalanan di Jepang",
    summary:
      "Tidak ada satu paket eSIM Jepang yang paling cocok untuk semua orang. Mulai dari rencana perjalanan dan kebiasaan internetmu, lalu bandingkan paket dengan tiga syarat yang sama: cakupan negara, jumlah hari, dan kuota berkecepatan penuh. Periksa juga batas pemakaian wajar, hotspot, isi ulang, dan kapan masa aktif dimulai.",
    faqs: [
      {
        question: "Bagaimana cara memilih eSIM untuk liburan ke Jepang?",
        answer:
          "Mulai dari rencana perjalanan dan kebiasaan internetmu, lalu samakan cakupan negara, jumlah hari, dan kuota berkecepatan penuh sebelum membandingkan ketentuan lain.",
      },
      {
        question: "Apakah kuota yang sama berarti pengalaman yang sama?",
        answer:
          "Belum tentu. Dua paket dengan kuota tertulis sama bisa berbeda jika batas pemakaian wajar, penurunan kecepatan, atau aturan hotspotnya berbeda.",
      },
      {
        question: "Kapan sebaiknya memasang eSIM Jepang?",
        answer:
          "Ikuti aturan aktivasi paketmu. Ada paket yang mulai dihitung saat profil dipasang, ada yang baru mulai ketika tersambung ke jaringan tujuan.",
      },
      {
        question: "Apa yang perlu disiapkan sebelum terbang?",
        answer:
          "Pastikan ponsel kompatibel dan tidak terkunci operator, unduh peta offline, simpan alamat dan tiket, lalu ikuti waktu aktivasi yang ditetapkan penyedia.",
      },
    ],
    keywords: ["esim jepang", "memilih esim liburan", "paket data jepang"],
    paragraphs: [
      "Tidak ada satu paket eSIM Jepang yang paling cocok untuk semua perjalanan. Rute beberapa hari di Tokyo dengan Wi-Fi hotel akan berbeda kebutuhannya dari perjalanan panjang yang berpindah kota, sering membuka peta, menerjemahkan informasi, mengunggah foto, atau berbagi koneksi ke laptop. Mulailah dari rencana perjalanan dan kebiasaanmu sendiri, bukan dari label “paket terbaik” atau kuota terbesar.",
      "Buat daftar aktivitas yang kemungkinan memakai data seluler: mencari rute dan jam operasional, memesan kendaraan, mengirim pesan, membuka media sosial, menonton video, atau menggunakan hotspot. Video, unggahan otomatis, dan hotspot dapat menghabiskan kuota lebih cepat daripada pesan teks. Jika ponselmu menampilkan pemakaian data per aplikasi, gunakan riwayat perjalanan serupa sebagai patokan; angka pemakaian akan berbeda menurut aplikasi, kualitas media, dan setelan otomatis.",
      "Saat membandingkan paket, samakan dulu tiga hal: negara yang dicakup, jumlah hari, dan kuota berkecepatan penuh. Setelah itu periksa apakah ada batas pemakaian wajar, penurunan kecepatan setelah kuota tertentu, larangan hotspot, atau pilihan isi ulang. Dua paket dengan kuota yang tertulis sama belum tentu memberi pengalaman yang sama jika ketentuan kecepatannya berbeda.",
      "Pastikan masa aktif sesuai dengan tanggal penggunaan yang tertulis pada paket. Ada paket yang mulai dihitung saat profil dipasang, ada yang baru mulai ketika tersambung ke jaringan tujuan, dan ada pula ketentuan lain. Jangan menyimpulkan aturan aktivasi dari paket eSIM lain. Baca detail produk sebelum membeli, terutama bila kamu akan transit atau tiba larut malam.",
      "Sebelum terbang, unduh peta area yang akan dikunjungi, simpan alamat penginapan dan tiket agar bisa dibuka tanpa koneksi, lalu pasang eSIM hanya pada waktu yang diizinkan petunjuk paket. Peta offline punya batas fitur: Google Maps, misalnya, tidak menyediakan petunjuk arah transportasi umum, berjalan kaki, atau bersepeda saat offline. Simpan rute penting ketika masih online dan cek fitur aplikasi peta yang kamu pakai. Periksa pengaturan roaming SIM utama agar tidak terkena biaya yang tidak direncanakan.",
    ],
    steps: [
      {
        title: "Petakan aktivitas yang perlu internet",
        body: "Tandai kapan kamu memakai peta, pesan, media sosial, video, dan hotspot. Pisahkan aktivitas penting dari hiburan yang bisa dilakukan melalui Wi-Fi.",
      },
      {
        title: "Cocokkan cakupan dan masa aktif",
        body: "Pastikan paket mencakup Jepang dan aktif selama hari yang kamu perlukan. Periksa kapan masa aktif mulai dihitung, termasuk jika ada transit atau kedatangan larut.",
      },
      {
        title: "Bandingkan ketentuan, bukan kuota saja",
        body: "Periksa batas kecepatan, hotspot, isi ulang, dan apakah paket hanya menyediakan data. Syarat ini menentukan apakah paket sesuai dengan cara kamu bepergian.",
      },
      {
        title: "Siapkan ponsel sebelum terbang",
        body: "Pastikan perangkat kompatibel dan tidak terkunci operator. Baca petunjuk pemasangan paket, unduh peta offline, lalu ikuti waktu aktivasi yang ditetapkan penyedia.",
      },
    ],
    sources: [
      {
        label: "Apple: menggunakan eSIM saat bepergian internasional",
        url: "https://support.apple.com/en-us/118227",
      },
      {
        label: "Google Maps: mengunduh peta dan batas penggunaan offline",
        url: "https://support.google.com/maps/answer/6291838?co=GENIE.Platform%3DiOS&hl=en",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Lihat paket eSIM Jepang" },
      { code: "asia", label: "Bandingkan paket Asia" },
    ],
    relatedLinks: [
      {
        guide: "jr-pass-jepang-worth-it-tokyo-kyoto-osaka",
        label: "Hitung JR Pass untuk rute Jepangmu",
      },
      {
        guide: "suica-vs-icoca-kartu-transportasi-jepang",
        label: "Siapkan kartu Suica atau ICOCA",
      },
    ],
  },
  {
    slug: "internet-saat-umrah-dan-perjalanan-ke-arab-saudi",
    title: "Internet di Arab Saudi Saat Umrah: eSIM, Roaming, atau SIM Lokal?",
    description:
      "Pilihan internet di Arab Saudi untuk umrah dan liburan: cek perangkat, koordinasi rombongan, simpan informasi penting, dan pahami aktivasi paket.",
    eyebrow: "PANDUAN UMRAH",
    heading: "Siapkan koneksi untuk perjalanan umrah dari bandara hingga hotel",
    publishedAt: "2026-10-15",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/esim-umrah-arab-saudi.jpg",
    imageAlt: "Jemaah umrah memeriksa ponsel bersama rombongan di area Masjidil Haram",
    summary:
      "Untuk umrah, siapkan koneksi data sebagai pendukung, bukan satu-satunya tempat menyimpan informasi penting. Simpan alamat hotel, nomor pembimbing, titik temu, dan tiket agar bisa dibuka tanpa internet. Pastikan ponsel mendukung eSIM dan tidak terkunci, lalu pilih paket yang mencakup Arab Saudi dengan masa aktif sesuai perjalanan.",
    faqs: [
      {
        question: "Apakah eSIM cukup untuk internet saat umrah?",
        answer:
          "eSIM perjalanan dapat menjadi jalur data tambahan, tetapi periksa dulu cakupan Arab Saudi, masa aktif, dan apakah kuotanya hanya untuk data.",
      },
      {
        question: "Bagaimana tetap bisa dihubungi saat umrah?",
        answer:
          "Jika ingin menerima panggilan atau SMS di nomor Indonesia, tanyakan biaya dan pengaturan roaming ke operator sebelum berangkat.",
      },
      {
        question: "Apakah peta offline bisa menggantikan internet?",
        answer:
          "Tidak. Peta offline membantu untuk area yang sudah diunduh, tetapi Google Maps tidak memberi petunjuk arah transportasi umum atau berjalan kaki saat offline.",
      },
      {
        question: "Apa yang harus disimpan secara offline?",
        answer:
          "Catat nomor pembimbing, kontak darurat, alamat penginapan, titik temu, tiket, dan jadwal agar tetap bisa dibuka saat koneksi tidak tersedia.",
      },
    ],
    keywords: ["internet umrah", "esim arab saudi", "data saat umrah"],
    paragraphs: [
      "Saat umrah, ponsel sering dipakai untuk membuka alamat hotel, mencari rute, menghubungi keluarga, dan berkoordinasi dengan rombongan. Koneksi data dapat membantu ketika Wi-Fi belum tersedia, tetapi jangan jadikan internet sebagai satu-satunya tempat menyimpan informasi penting. Simpan alamat hotel, nomor pembimbing, titik temu, dan tiket agar tetap bisa dibuka saat koneksi internet tidak tersedia. Untuk keadaan darurat, catat nomor dan alamat penting di kertas atau berikan salinannya kepada pendamping, karena ponsel yang mati tidak dapat membuka dokumen digital.",
      "Mulai dengan memastikan ponsel mendukung eSIM pada varian model yang kamu miliki dan tidak terkunci ke operator tertentu. Cek juga apakah paket yang dipilih mencakup Arab Saudi, berapa lama masa aktifnya, kapan hitungan dimulai, dan apakah kuotanya hanya untuk data. Nama model saja belum cukup untuk memastikan kompatibilitas; cocokkan nomor model dengan informasi resmi produsen dan petunjuk paket.",
      "Rencanakan penggunaan untuk fase perjalanan yang berbeda: keluar dari bandara, menuju penginapan, berpindah antara lokasi, dan kembali ke bandara. Catat titik temu yang mudah dijelaskan kepada anggota rombongan. Unduh peta area dan simpan alamat serta petunjuk penting sebelum berangkat. Fitur offline bergantung pada aplikasi; Google Maps tidak memberi petunjuk arah transportasi umum atau berjalan kaki saat offline. Jangan jadikan peta offline sebagai satu-satunya cara mencari rute rombongan.",
      "Jika ingin tetap menerima panggilan atau SMS pada nomor Indonesia, tanyakan kepada operator mengenai biaya dan pengaturan roaming sebelum berangkat. Paket eSIM perjalanan dapat menjadi jalur data tambahan, tetapi tidak otomatis menyediakan nomor telepon atau SMS biasa. Periksa pengaturan SIM utama dan jalur data pada ponsel agar layanan tidak berpindah ke SIM yang menimbulkan biaya di luar rencana.",
      "Sebelum membeli, bandingkan cakupan, kuota, masa aktif, batas kecepatan, kebijakan hotspot, serta cara menghubungi bantuan jika pemasangan gagal. Simpan bukti pembelian dan instruksi aktivasi di tempat yang aman. Jangan mengirim kode QR aktivasi ke grup umum, karena kode itu dapat memberi akses untuk memasang profil eSIM.",
    ],
    steps: [
      {
        title: "Simpan informasi yang tidak boleh hilang",
        body: "Catat nomor pembimbing, kontak darurat, alamat penginapan, dan titik temu secara offline. Pastikan anggota keluarga tahu cara menghubungi rombongan bila ada perubahan rencana.",
      },
      {
        title: "Tentukan peran SIM utama dan eSIM",
        body: "Pilih jalur data yang akan digunakan dan periksa tarif roaming SIM Indonesia. Jika ingin menerima panggilan atau SMS di nomor utama, pastikan operator dan perangkat mendukung pengaturan yang kamu perlukan.",
      },
      {
        title: "Siapkan peta dan dokumen offline",
        body: "Unduh peta area perjalanan dan simpan tiket, alamat, serta jadwal sebelum meninggalkan Wi-Fi. Peta offline membantu untuk area yang sudah diunduh, tetapi tidak menggantikan layanan daring.",
      },
      {
        title: "Pastikan paket sesuai rute dan tanggal",
        body: "Periksa Arab Saudi tercantum dalam cakupan, masa aktif meliputi seluruh perjalanan, dan pahami kapan masa aktif dimulai serta batas kecepatan atau hotspot.",
      },
    ],
    sources: [
      {
        label: "Apple: menggunakan eSIM saat bepergian internasional",
        url: "https://support.apple.com/en-us/118227",
      },
      {
        label: "Google Maps: mengunduh peta dan batas penggunaan offline",
        url: "https://support.google.com/maps/answer/6291838?co=GENIE.Platform%3DiOS&hl=en",
      },
    ],
    relatedDestinations: [
      { code: "sa", label: "Lihat paket eSIM Arab Saudi" },
      { code: "asia", label: "Lihat paket regional" },
    ],
    relatedLinks: [
      {
        guide: "esim-arab-saudi-nomor-lokal-atau-data",
        label: "Perlu nomor Saudi atau cukup data?",
      },
    ],
  },
  {
    slug: "tips-internet-traveling-ke-singapura-dan-malaysia",
    title: "Tips Internet Traveling ke Singapura dan Malaysia",
    description:
      "Cara memilih paket data untuk rute Singapura–Malaysia, memeriksa cakupan lintas negara, dan menyiapkan koneksi sebelum berangkat.",
    eyebrow: "PANDUAN ASIA",
    heading: "Pastikan paket internet mengikuti rute Singapura dan Malaysia",
    publishedAt: "2026-10-15",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/internet-singapura-malaysia.jpg",
    imageAlt:
      "Traveler melintasi Singapura dan Malaysia dengan kereta sambil memeriksa peta di ponsel",
    summary:
      "Untuk rute Singapura dan Malaysia, tulis negara yang benar-benar akan dikunjungi dan tanggal kamu perlu data. Jangan menganggap paket berlabel Asia otomatis mencakup setiap negara; buka daftar cakupan dan pastikan keduanya tercantum. Bandingkan paket negara tunggal dan regional dengan masa aktif, kuota, serta harga yang sebanding.",
    faqs: [
      {
        question: "Apakah paket Asia otomatis mencakup Singapura dan Malaysia?",
        answer:
          "Tidak selalu. Buka daftar cakupan paket dan pastikan Singapura serta Malaysia benar-benar tercantum, jangan menyimpulkan dari nama kawasan pemasarannya.",
      },
      {
        question: "Apa yang harus diperiksa saat berpindah negara?",
        answer:
          "Perhatikan apakah masa aktif berjalan terus, apakah jaringan perlu dipilih manual, dan apakah ada batas hotspot atau penurunan kecepatan.",
      },
      {
        question: "Apakah peta offline cukup untuk mencari rute?",
        answer:
          "Peta offline membantu untuk area yang sudah diunduh, tetapi rute transportasi umum dan berjalan kaki di Google Maps tidak tersedia saat offline.",
      },
      {
        question: "Bagaimana jika perlu nomor Indonesia?",
        answer:
          "Tanyakan biaya roaming kepada operator. Banyak paket eSIM perjalanan berfokus pada data dan tidak menyertakan nomor lokal.",
      },
    ],
    keywords: ["internet singapura malaysia", "esim asia", "paket data singapura malaysia"],
    paragraphs: [
      "Rute Singapura–Malaysia bisa berarti beberapa hari di satu negara, perjalanan darat lintas perbatasan, atau transit singkat sebelum melanjutkan perjalanan. Sebelum membeli eSIM, tulis negara yang benar-benar akan dikunjungi dan tanggal kamu perlu memakai data. Jangan menganggap paket yang menyebut “Asia” otomatis mencakup setiap negara dalam itinerary; buka daftar cakupan dan pastikan Singapura serta Malaysia sama-sama tercantum.",
      "Bandingkan paket negara tunggal dengan paket regional menggunakan masa aktif, kuota, dan harga yang sebanding. Paket regional hanya praktis jika negara yang dicakup cocok dengan rute dan aturan aktivasinya sesuai. Periksa apakah masa aktif berjalan terus saat berpindah negara, apakah paket perlu memilih jaringan secara manual, dan apakah ada batas hotspot atau penurunan kecepatan.",
      "Pikirkan kapan kamu paling membutuhkan koneksi: mencari transportasi setelah tiba, membuka alamat penginapan, menggunakan peta ketika berpindah area, atau menghubungi keluarga. Simpan tiket, alamat, dan area peta secara offline sebelum perjalanan. Untuk Google Maps, rute transportasi umum dan berjalan kaki tidak tersedia saat offline, jadi simpan petunjuk penting ketika masih tersambung. Pembayaran atau pemesanan daring tetap membutuhkan koneksi, jadi siapkan metode cadangan dan jangan hanya mengandalkan Wi-Fi umum.",
      "Saat menyeberang perbatasan, ikuti petunjuk paket dan perhatikan indikator jaringan serta jalur data yang aktif. Perpindahan jaringan dapat memerlukan waktu atau pengaturan tambahan, dan prosesnya bergantung pada perangkat serta penyedia. Jika layanan tidak tersambung, gunakan panduan resmi paket sebelum menghapus profil atau memasang ulang eSIM.",
      "Bila kamu perlu mempertahankan nomor Indonesia untuk panggilan atau SMS, tanyakan biaya roaming kepada operator. Banyak paket eSIM perjalanan berfokus pada data dan tidak menyertakan nomor lokal; pastikan fitur panggilan, SMS, dan hotspot yang kamu butuhkan memang tersedia sebelum membayar.",
    ],
    steps: [
      {
        title: "Cocokkan daftar negara dengan itinerary",
        body: "Pastikan Singapura dan Malaysia benar-benar tercantum pada cakupan paket. Jangan menyimpulkan cakupan dari nama paket atau kawasan pemasarannya saja.",
      },
      {
        title: "Bandingkan paket dengan syarat yang sama",
        body: "Samakan hari penggunaan dan kuota, lalu periksa kecepatan, hotspot, cara isi ulang, dan kapan masa aktif mulai dihitung.",
      },
      {
        title: "Siapkan informasi untuk kondisi offline",
        body: "Unduh peta jika tersedia, simpan tiket dan alamat, lalu pastikan ponsel mendukung eSIM serta tidak terkunci operator sebelum berangkat.",
      },
      {
        title: "Rencanakan perpindahan jaringan",
        body: "Ikuti langkah penyedia saat tiba di negara berikutnya. Periksa jalur data dan status koneksi, lalu hubungi bantuan paket jika perlu konfigurasi tambahan.",
      },
    ],
    sources: [
      {
        label: "Apple: menggunakan eSIM saat bepergian internasional",
        url: "https://support.apple.com/en-us/118227",
      },
      {
        label: "Google Maps: mengunduh peta dan batas penggunaan offline",
        url: "https://support.google.com/maps/answer/6291838?co=GENIE.Platform%3DiOS&hl=en",
      },
    ],
    relatedDestinations: [
      { code: "sg", label: "Lihat paket eSIM Singapura" },
      { code: "my", label: "Lihat paket eSIM Malaysia" },
    ],
    relatedLinks: [
      {
        guide: "cara-naik-mrt-singapura-kartu-contactless-ez-link",
        label: "Cara bayar MRT Singapura dari Changi",
      },
      {
        guide: "klia-ke-kuala-lumpur-ekspres-atau-transit",
        label: "Pilih kereta dari KLIA ke Kuala Lumpur",
      },
    ],
  },
  {
    slug: "cara-memasang-esim-sebelum-berangkat",
    howTo: true,
    title: "Cara Memasang eSIM Sebelum Berangkat",
    description:
      "Panduan memasang eSIM perjalanan dengan aman: cek ponsel, siapkan Wi-Fi, pahami QR, dan ikuti instruksi aktivasi paket.",
    eyebrow: "PANDUAN eSIM",
    heading: "Pasang eSIM perjalanan tanpa kehilangan akses ke SIM utama",
    publishedAt: "2026-10-30",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/pasang-esim-perjalanan.jpg",
    imageAlt: "Traveler memasang eSIM di ponsel saat menunggu keberangkatan di bandara",
    summary:
      "Untuk memasang eSIM sebelum berangkat, siapkan ponsel yang mendukung eSIM, koneksi Wi-Fi stabil, dan instruksi dari penyedia paket. Cocokkan nomor model lengkap dan pastikan perangkat tidak terkunci operator. Ikuti alur di layar untuk memindai QR, beri nama profil, lalu ikuti petunjuk paket tentang kapan masa aktif dimulai.",
    faqs: [
      {
        question: "Kapan sebaiknya eSIM dipasang?",
        answer:
          "Jika paket mengizinkan pemasangan sebelum perjalanan, kamu bisa menyelesaikan langkah instalasi saat masih tersambung ke Wi-Fi. Ikuti detail paket untuk waktu yang tepat.",
      },
      {
        question: "Apa yang dibutuhkan sebelum memasang eSIM?",
        answer:
          "Ponsel yang mendukung eSIM dan tidak terkunci operator, koneksi Wi-Fi stabil, instruksi penyedia, serta bukti pembelian.",
      },
      {
        question: "Bagaimana cara memasang eSIM di iPhone?",
        answer:
          "Buka Pengaturan > Seluler, pilih Atur Seluler atau Tambah eSIM, lalu pilih Gunakan Kode QR jika penyedia memberikan QR dan ikuti instruksi di layar.",
      },
      {
        question: "Apa yang harus dilakukan jika QR tidak terbaca?",
        answer:
          "Jangan menghapus profil atau mencoba ulang sendiri. Simpan pesan kesalahan, lalu hubungi dukungan resmi dengan nomor pesanan dan jenis ponsel.",
      },
    ],
    keywords: ["cara memasang esim", "pasang esim iphone", "aktivasi esim"],
    paragraphs: [
      "Sebelum memasang, siapkan ponsel yang mendukung eSIM, koneksi Wi-Fi yang stabil, dan instruksi dari penyedia paket. Cocokkan nomor model lengkap dengan panduan produsen dan pastikan perangkat tidak terkunci operator. Menu dapat berbeda menurut model, wilayah penjualan, dan versi sistem, jadi gunakan langkah berikut sebagai orientasi lalu ikuti layar ponsel serta petunjuk paketmu.",
      "Di iPhone, buka Pengaturan > Seluler, pilih Atur Seluler atau Tambah eSIM, lalu pilih Gunakan Kode QR jika penyedia memberikan QR. Ikuti instruksi di layar sampai profil ditambahkan. Pada beberapa versi iOS, kamera juga dapat membaca QR dari penyedia; jika instruksi paket meminta cara lain seperti aplikasi atau aktivasi operator, ikuti metode tersebut.",
      "Di Samsung Galaxy yang mendukung eSIM, buka Pengaturan > Koneksi > Manajer SIM > Tambah eSIM, lalu pindai QR dari penyedia atau masukkan kode aktivasi bila opsi itu tersedia. Samsung menjelaskan bahwa paket tertentu juga dapat diunduh lewat pengaturan sederhana, tetapi dukungannya bergantung pada perangkat dan operator. Pada Android merek lain, cari panduan resmi untuk modelmu.",
      "Setelah profil ditambahkan, beri nama jalur eSIM agar mudah dibedakan dari SIM utama dan pastikan profil terlihat pada daftar SIM. Jika paket mengizinkan pemasangan sebelum perjalanan, kamu dapat menyelesaikan langkah instalasi saat masih tersambung ke Wi-Fi. Untuk menentukan kapan paket mulai berlaku dan kapan jalur data perlu dipilih, ikuti detail paket—kedua hal itu tidak sama untuk semua penyedia.",
      "Jika QR tidak terbaca, periksa apakah layar kode cukup terang dan kamera fokus; jangan bagikan gambar QR ke ruang publik. Bila QR hanya dapat dipasang sekali atau kode tidak berfungsi, jangan menghapus profil lalu mencoba ulang sendiri. Minta langkah berikutnya kepada penyedia dengan menyertakan nomor pesanan dan jenis ponsel. Jangan kirim IMEI, EID, atau kode aktivasi kecuali dukungan resmi memerlukannya melalui kanal yang sesuai.",
    ],
    steps: [
      {
        title: "Cek kompatibilitas model dan kunci operator",
        body: "Cari nomor model lengkap di pengaturan ponsel dan cocokkan dengan panduan produsen. Pastikan operator tidak membatasi penggunaan jaringan lain.",
      },
      {
        title: "Siapkan koneksi dan instruksi",
        body: "Gunakan Wi-Fi stabil dan pastikan paket menyediakan langkah pemasangan untuk model ponselmu. Siapkan bukti pembelian sebelum memulai.",
      },
      {
        title: "Ikuti alur pada perangkat",
        body: "iPhone: Pengaturan > Seluler > Atur Seluler atau Tambah eSIM > Gunakan Kode QR. Galaxy: Pengaturan > Koneksi > Manajer SIM > Tambah eSIM. Nama menu dapat berbeda menurut model dan versi.",
      },
      {
        title: "Pastikan profil terpasang dan beri label",
        body: "Periksa daftar SIM untuk memastikan profil sudah muncul, lalu beri nama yang mudah dikenali. Tentukan kapan paket mulai aktif dan jalur data yang dipakai dengan mengikuti petunjuk produk.",
      },
      {
        title: "Minta bantuan dengan aman",
        body: "Jaga QR dan kode aktivasi agar tidak tersebar. Jika pemasangan gagal, simpan pesan kesalahan dan hubungi dukungan resmi sebelum menghapus profil atau mencoba ulang.",
      },
    ],
    sources: [
      { label: "Apple: mengatur eSIM di iPhone", url: "https://support.apple.com/en-us/118669" },
      {
        label: "Apple: menggunakan eSIM saat bepergian internasional",
        url: "https://support.apple.com/en-us/118227",
      },
      {
        label: "Samsung: Galaxy eSIM dan perangkat yang didukung",
        url: "https://www.samsung.com/sg/support/mobile-devices/galaxy-esim-and-supported-network-carriers/",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Paket eSIM Jepang" },
      { code: "sg", label: "Paket eSIM Singapura" },
    ],
    relatedLinks: [
      {
        guide: "kapan-memasang-dan-mengaktifkan-esim",
        label: "Kapan memasang dan mengaktifkan eSIM",
      },
      { guide: "cara-cek-hp-kompatibel-esim", label: "Cek HP kompatibel eSIM" },
      { to: "/catalog", label: "Lihat paket eSIM" },
    ],
  },
  {
    slug: "cara-memilih-kuota-internet-saat-traveling",
    title: "Cara Memilih Kuota Internet untuk Traveling",
    description:
      "Cara memperkirakan kebutuhan kuota eSIM dari pola aplikasi, hotspot, lama perjalanan, dan akses Wi-Fi tanpa menebak angka.",
    eyebrow: "PANDUAN KUOTA",
    heading: "Perkirakan kuota dari cara kamu memakai ponsel saat bepergian",
    publishedAt: "2026-10-30",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/pilih-kuota-traveling.jpg",
    imageAlt: "Traveler memperkirakan kebutuhan kuota sambil merencanakan rute perjalanan",
    summary:
      "Kebutuhan kuota internet berbeda untuk setiap orang, jadi jangan memakai angka orang lain sebagai patokan pasti. Ukur pemakaian satu hari yang mewakili kebiasaanmu, lalu kalikan dengan jumlah hari perjalanan. Setelah itu cocokkan hasilnya dengan kuota, masa aktif, batas kecepatan, dan dukungan hotspot pada paket.",
    faqs: [
      {
        question: "Bagaimana cara memperkirakan kebutuhan kuota saat traveling?",
        answer:
          "Gunakan perjalanan serupa sebagai patokan atau ukur satu hari: catat angka pemakaian awal dan akhir, lalu kalikan pemakaian harian dengan jumlah hari perjalanan.",
      },
      {
        question: "Mengapa kuota orang lain tidak bisa dijadikan patokan?",
        answer:
          "Pemakaian berbeda menurut aplikasi, kualitas video, unggahan otomatis, panggilan video, dan hotspot, jadi kebutuhan setiap orang bisa berbeda.",
      },
      {
        question: "Bagaimana menghemat kuota selama perjalanan?",
        answer:
          "Unduh peta dan dokumen lewat Wi-Fi, matikan pemutaran video otomatis, dan tunda pembaruan aplikasi atau pencadangan foto sampai tersambung Wi-Fi.",
      },
      {
        question: "Apakah paket unlimited benar-benar tanpa batas?",
        answer:
          "Baca ketentuannya. Paket bertuliskan unlimited tetap bisa membatasi kecepatan atau penggunaan hotspot setelah batas tertentu.",
      },
    ],
    keywords: [
      "pilih kuota internet traveling",
      "kebutuhan kuota esim",
      "hemat kuota saat traveling",
    ],
    paragraphs: [
      "Kuota yang terasa cukup bagi satu orang bisa cepat habis bagi orang lain. Membuka peta dan mengirim pesan tidak sama dengan menonton video, mengunggah banyak foto, melakukan panggilan video, atau membagikan hotspot ke perangkat lain. Karena pemakaian tiap aplikasi dan kualitas media berbeda-beda, hindari memakai angka kebutuhan orang lain sebagai patokan pasti.",
      "Mulailah dengan mengingat perjalanan terakhir yang durasi dan kebiasaan internetnya mirip. Periksa pemakaian data per aplikasi di pengaturan ponsel jika tersedia, lalu tentukan aplikasi mana yang akan memakai data seluler saat bepergian. Jika belum punya catatan perjalanan, ukur satu hari yang mewakili kebiasaanmu: catat angka awal, gunakan ponsel seperti biasa, lalu catat lagi setelah sehari dan hitung selisihnya. Di iPhone, statistik penggunaan dihitung sejak terakhir direset; lihat Pengaturan > Seluler dan pastikan jalur data yang dipilih sesuai. Nama menu pada ponsel lain bisa berbeda.",
      "Gunakan hitungan sederhana: pemakaian harian terukur × jumlah hari perjalanan = perkiraan dasar. Contoh ilustrasi, bukan patokan umum: jika selisih catatan menunjukkan 0,8 GB untuk satu hari yang mewakili perjalanan, tujuh hari menghasilkan perkiraan dasar 5,6 GB. Sesuaikan hitungan bila tujuan punya lebih banyak penggunaan peta, video, unggahan, panggilan video, atau hotspot daripada hari pengukuran. Setelah itu pilih paket yang memenuhi perkiraan dan cek batas kecepatan serta aturan pemakaian wajarnya.",
      "Kurangi kebutuhan yang tidak perlu sebelum berangkat. Unduh peta dan dokumen melalui Wi-Fi, matikan pemutaran video otomatis bila tersedia, dan tunda pembaruan aplikasi atau pencadangan foto sampai tersambung ke Wi-Fi. Persiapan offline membantu menghemat kuota, tetapi jangan menganggap semua fitur navigasi, pencarian, atau pembayaran akan berfungsi tanpa koneksi.",
      "Setelah memperkirakan pola pemakaian, cocokkan dengan isi paket: jumlah kuota, masa aktif, negara cakupan, batas kecepatan, kebijakan pemakaian wajar, dan dukungan hotspot. Cek pula apakah penyedia menawarkan isi ulang sebelum kuota habis. Paket bertuliskan “unlimited” tetap perlu dibaca ketentuannya agar kamu tahu apakah kecepatan atau penggunaan hotspot dibatasi.",
      "Saat perjalanan berlangsung, lihat pemakaian di pengaturan ponsel atau aplikasi penyedia jika tersedia. Angka pada perangkat mungkin tidak sama persis dengan pencatatan operator; gunakan sebagai indikator untuk mengatur kebiasaan, bukan sebagai jaminan saldo tersisa. Jika kuota mulai menipis, hentikan unduhan besar, gunakan Wi-Fi tepercaya bila ada, dan periksa pilihan isi ulang resmi.",
    ],
    steps: [
      {
        title: "Gunakan perjalanan serupa sebagai patokan",
        body: "Cek perjalanan serupa atau ukur satu hari: catat angka pemakaian awal dan akhir, lalu hitung selisihnya pada jalur data yang sama.",
      },
      {
        title: "Pisahkan kebutuhan penting dan aktivitas berat",
        body: "Peta, pesan, video, unggahan otomatis, panggilan video, dan hotspot memakai kuota dengan pola berbeda. Unduh peta dan dokumen melalui Wi-Fi sebelum berangkat.",
      },
      {
        title: "Cocokkan paket dan siapkan pengendalian",
        body: "Bandingkan kuota, masa aktif, negara, batas kecepatan, hotspot, dan isi ulang. Pantau penggunaan selama trip dan tunda unduhan besar saat memakai data seluler.",
      },
      {
        title: "Pahami batas estimasi",
        body: "Pemakaian berbeda menurut aplikasi, kualitas video, dan sinkronisasi latar belakang. Periksa statistik perangkat secara berkala dan gunakan angka itu sebagai panduan, bukan kepastian.",
      },
    ],
    sources: [
      {
        label: "Apple: melihat dan mengatur penggunaan data seluler",
        url: "https://support.apple.com/en-us/109323",
      },
      {
        label: "Google Maps: mengunduh peta dan batas penggunaan offline",
        url: "https://support.google.com/maps/answer/6291838?co=GENIE.Platform%3DiOS&hl=en",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Paket eSIM Jepang" },
      { code: "asia", label: "Paket eSIM Asia" },
    ],
    relatedLinks: [
      {
        guide: "cara-memilih-esim-untuk-liburan-ke-jepang",
        label: "Cara memilih eSIM untuk liburan",
      },
      { guide: "cara-cek-hp-kompatibel-esim", label: "Cek HP kompatibel eSIM" },
      { to: "/catalog", label: "Bandingkan paket data" },
    ],
  },
  {
    slug: "cara-cek-hp-kompatibel-esim",
    title: "Cara Cek HP Kompatibel eSIM Sebelum Membeli",
    description:
      "Langkah memeriksa eSIM pada model ponsel yang tepat, status kunci operator, dan syarat paket sebelum membeli.",
    eyebrow: "PANDUAN PERANGKAT",
    heading: "Cek model ponsel dan kunci operator sebelum membeli eSIM",
    publishedAt: "2026-10-30",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/cek-kompatibilitas-esim.jpg",
    imageAlt: "Traveler memeriksa ikon eSIM dan tanda kompatibilitas pada ponsel di bandara",
    summary:
      "Untuk cek kompatibel eSIM, jangan hanya mengandalkan nama keluarga perangkat. Temukan nomor model lengkap pada menu informasi perangkat, cocokkan dengan daftar dukungan resmi produsen, dan pastikan ponsel tidak terkunci operator. Setelah itu cocokkan cakupan paket, jenis layanan, hotspot, dan instruksi aktivasinya.",
    faqs: [
      {
        question: "Bagaimana cara cek apakah HP kompatibel eSIM?",
        answer:
          "Buka informasi perangkat, catat nomor model lengkapnya, lalu cocokkan dengan daftar dukungan resmi produsen untuk model dan wilayahmu.",
      },
      {
        question: "Bagaimana cek status kunci operator di iPhone?",
        answer:
          "Buka Pengaturan > Umum > Mengenai, lalu lihat bagian Kunci Operator. Keterangan tanpa pembatasan SIM berarti perangkat tidak terkunci.",
      },
      {
        question: "Apakah HP yang mendukung eSIM pasti bisa memakai semua paket?",
        answer:
          "Belum tentu. Cocokkan juga negara tujuan, cakupan, masa aktif, jenis layanan, hotspot, dan instruksi aktivasi paket.",
      },
      {
        question: "Apakah aman mengirim IMEI atau EID?",
        answer:
          "Jangan mengirim IMEI atau EID ke komentar publik, grup, atau percakapan tidak resmi. Berikan hanya jika dukungan resmi memintanya melalui saluran yang sesuai.",
      },
    ],
    keywords: ["cek hp kompatibel esim", "hp yang mendukung esim", "esim iphone"],
    paragraphs: [
      "Jangan hanya mengandalkan nama keluarga perangkat seperti “iPhone”, “Galaxy”, atau nomor seri. Dukungan eSIM bisa berbeda menurut nomor model, wilayah tempat perangkat dijual, perangkat lunak, dan operator. Sebelum membayar, temukan nomor model lengkap pada menu informasi perangkat lalu cocokkan dengan daftar dukungan resmi produsen dan syarat eSIM yang akan dibeli.",
      "Periksa juga apakah perangkat terkunci ke operator. Pada iPhone, Apple mengarahkan pengguna ke Pengaturan > Umum > Mengenai, lalu melihat bagian Kunci Operator; keterangan “Tidak ada pembatasan SIM” berarti perangkat tidak terkunci. Nama dan letak menu dapat berubah menurut versi sistem operasi. Untuk perangkat Android, gunakan panduan resmi produsen bagi model dan wilayahmu, lalu konfirmasikan kepada operator jika status kunci tidak terlihat jelas.",
      "Kompatibilitas perangkat saja belum memastikan paket akan berfungsi. Cocokkan negara tujuan, cakupan paket, masa aktif, jenis layanan (data saja atau juga panggilan/SMS), ketentuan hotspot, serta instruksi aktivasi. Jika perjalanan melintasi beberapa negara, pastikan semuanya ada dalam daftar cakupan paket. Jangan menyamakan dukungan eSIM dengan dukungan setiap jaringan atau paket tertentu.",
      "Bila masih ragu, hubungi produsen atau operator sebelum membeli dan tanyakan menggunakan nomor model yang tepat. Jangan mengirim IMEI atau EID pada komentar publik, grup, atau percakapan yang tidak resmi. Informasi identitas perangkat hanya perlu diberikan jika dukungan resmi memintanya melalui saluran yang sesuai.",
      "Sebelum berangkat, pastikan ponsel dapat terhubung ke Wi-Fi dan ikuti instruksi pemasangan penyedia. Simpan akses ke bukti pembelian serta cara menghubungi bantuan di tempat yang berbeda dari kode QR. Dengan begitu, kamu masih dapat menemukan petunjuk jika proses pemasangan memerlukan bantuan.",
    ],
    steps: [
      {
        title: "Catat nomor model lengkap",
        body: "Buka informasi perangkat dan salin model lengkapnya. Nama seri saja belum cukup karena dukungan bisa berbeda antarvarian dan wilayah penjualan.",
      },
      {
        title: "Konfirmasi eSIM dan status kunci",
        body: "Ikuti panduan produsen untuk mengecek eSIM dan pastikan operator tidak membatasi penggunaan jaringan lain. Hubungi operator jika statusnya tidak jelas.",
      },
      {
        title: "Cocokkan syarat paket dengan rute",
        body: "Pastikan semua negara tujuan tercakup, pahami kuota dan masa aktif, lalu cek jenis layanan, hotspot, dan aktivasi. Tanyakan melalui dukungan resmi bila belum yakin.",
      },
    ],
    sources: [
      {
        label: "Apple: menggunakan eSIM saat bepergian internasional",
        url: "https://support.apple.com/en-us/118227",
      },
      { label: "Apple: mengatur eSIM di iPhone", url: "https://support.apple.com/en-us/118669" },
      {
        label: "Samsung: eSIM dan perangkat Galaxy yang didukung",
        url: "https://www.samsung.com/sg/support/mobile-devices/galaxy-esim-and-supported-network-carriers/",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Paket eSIM Jepang" },
      { code: "sg", label: "Paket eSIM Singapura" },
    ],
    relatedLinks: [
      { guide: "cara-memasang-esim-sebelum-berangkat", label: "Cara memasang eSIM" },
      { guide: "esim-atau-roaming-saat-liburan", label: "eSIM atau roaming saat liburan" },
      { to: "/catalog", label: "Lihat paket eSIM" },
    ],
  },
  {
    slug: "esim-atau-roaming-saat-liburan",
    title: "eSIM atau Roaming: Mana yang Cocok untuk Liburan?",
    description:
      "Perbandingan eSIM perjalanan dan roaming operator untuk memilih cara internet yang sesuai dengan nomor utama, rute, dan biaya.",
    eyebrow: "PANDUAN KONEKSI",
    heading: "Bandingkan eSIM dan roaming sebelum berangkat ke luar negeri",
    publishedAt: "2026-10-30",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/esim-vs-roaming.jpg",
    imageAlt: "Traveler membandingkan simbol eSIM dan jaringan roaming pada ponsel di bandara",
    summary:
      "Roaming memakai layanan operator nomor utamamu di jaringan mitra, sedangkan eSIM perjalanan menambahkan profil dari penyedia lain yang banyak berfokus pada data. Pilih roaming bila paket operator rumahmu sudah mencakup negara tujuan. Pilih eSIM bila kamu ingin membandingkan paket data khusus tujuan dan tidak memerlukan nomor lokal.",
    faqs: [
      {
        question: "Apa bedanya eSIM dan roaming?",
        answer:
          "Roaming memakai layanan operator nomor utamamu di jaringan mitra, sedangkan eSIM perjalanan menambahkan profil penyedia lain yang biasanya berfokus pada data.",
      },
      {
        question: "Kapan roaming lebih praktis?",
        answer:
          "Roaming bisa lebih sederhana jika paket operator rumahmu sudah mencakup negara tujuan, masa berlaku, dan pemakaian yang kamu perlukan.",
      },
      {
        question: "Apakah eSIM perjalanan menyediakan nomor telepon?",
        answer:
          "Banyak paket eSIM perjalanan hanya menyediakan data dan tidak otomatis memberi nomor untuk panggilan atau SMS biasa.",
      },
      {
        question: "Bagaimana membandingkan biaya dengan adil?",
        answer:
          "Samakan negara, durasi, dan jumlah data, lalu periksa pajak, batas kecepatan, hotspot, isi ulang, dan biaya setelah kuota habis.",
      },
    ],
    keywords: ["esim atau roaming", "roaming saat liburan", "perbandingan esim dan roaming"],
    paragraphs: [
      "Roaming dan eSIM perjalanan sama-sama dapat memberi akses seluler saat kamu berada di luar negeri, tetapi cara kerja dan tagihannya berbeda. Roaming memakai layanan operator nomor utamamu di jaringan mitra. eSIM perjalanan menambahkan profil dari penyedia lain; banyak paketnya berfokus pada data dan tidak otomatis menyediakan nomor untuk panggilan atau SMS biasa.",
      "Roaming mungkin paling sederhana jika paket operator rumahmu sudah mencakup negara tujuan, masa berlaku, dan pemakaian yang kamu perlukan. Sebelum berangkat, periksa batas kuota, biaya jika jatah habis, tarif panggilan dan SMS, serta apakah layanan aktif otomatis. Jangan berasumsi bahwa paket domestik mencakup roaming internasional.",
      "eSIM perjalanan dapat cocok jika kamu ingin membandingkan paket data khusus tujuan atau kawasan. Periksa cakupan setiap negara, jumlah kuota, masa aktif, batas kecepatan, hotspot, isi ulang, dan pemicu aktivasi. Jika ingin memakai nomor Indonesia untuk OTP, panggilan, atau SMS, pastikan operator dan ponsel mendukung pengaturan yang dibutuhkan serta pahami biaya yang mungkin berlaku.",
      "Agar perbandingannya adil, hitung biaya untuk durasi dan jumlah data yang sebanding. Perhatikan pula biaya tambahan, pajak, kebijakan penggunaan wajar, dan apa yang terjadi setelah kuota habis. Jika kamu akan bekerja dari laptop, pastikan hotspot diperbolehkan. Jika hanya memerlukan pesan, peta, dan pemesanan, lihat apakah paket data saja sudah mencukupi.",
      "Kedua pilihan membutuhkan ponsel dan setelan yang sesuai. Perangkat harus mendukung eSIM dan tidak terkunci untuk memakai penyedia lain. Kamu dapat mempertahankan profil SIM utama, tetapi tentukan jalur data yang aktif dan atur data roaming dengan hati-hati. Pada iPhone, pengaturan serta statistik penggunaan tersedia di bagian Seluler; menu berbeda di perangkat lain. Unduh peta dan dokumen melalui Wi-Fi sebagai cadangan.",
    ],
    steps: [
      {
        title: "Tentukan kebutuhan nomor dan pesan",
        body: "Jika nomor Indonesia dibutuhkan untuk OTP, telepon, atau SMS, cek tarif roaming dan kemampuan ponsel. Pastikan apakah eSIM perjalanan hanya menyediakan data.",
      },
      {
        title: "Bandingkan harga pada durasi yang sama",
        body: "Samakan negara, hari penggunaan, dan kuota. Periksa juga pajak, batas kecepatan, hotspot, isi ulang, biaya di luar paket, serta masa aktif.",
      },
      {
        title: "Cek aktivasi dan pengaturan ponsel",
        body: "Pastikan ponsel kompatibel dan tidak terkunci. Pahami pemicu masa aktif, pilih jalur data yang benar, dan atur roaming SIM utama sesuai tarif operator.",
      },
      {
        title: "Siapkan akses tanpa internet",
        body: "Simpan tiket, alamat, dan peta offline sebelum berangkat. Ini membantu saat koneksi belum tersambung, tetapi tidak menggantikan layanan daring.",
      },
    ],
    sources: [
      {
        label: "Apple: menggunakan eSIM saat bepergian internasional",
        url: "https://support.apple.com/en-us/118227",
      },
      {
        label: "Apple: melihat dan mengatur penggunaan data seluler",
        url: "https://support.apple.com/en-us/109323",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Paket eSIM Jepang" },
      { code: "asia", label: "Paket eSIM Asia" },
    ],
    relatedLinks: [
      {
        guide: "cara-memilih-esim-untuk-liburan-ke-jepang",
        label: "Cara memilih eSIM untuk liburan",
      },
      { guide: "cara-memasang-esim-sebelum-berangkat", label: "Cara memasang eSIM" },
      { to: "/catalog", label: "Lihat paket eSIM" },
    ],
  },
  {
    slug: "kapan-memasang-dan-mengaktifkan-esim",
    howTo: true,
    title: "Kapan Memasang dan Mengaktifkan eSIM Perjalanan?",
    description:
      "Ketahui kapan memasang profil eSIM dan kapan masa aktif paket dimulai agar koneksi siap tanpa menghabiskan masa berlaku terlalu awal.",
    eyebrow: "PANDUAN AKTIVASI",
    heading: "Tentukan waktu memasang eSIM dari aturan paket, bukan tebakan",
    publishedAt: "2026-10-30",
    updatedAt: "2026-12-24",
    readTime: "3 menit baca",
    image: "/assets/guides/waktu-aktivasi-esim.jpg",
    imageAlt:
      "Traveler memasang eSIM pada malam sebelum keberangkatan dengan koper yang sudah disiapkan",
    summary:
      "Pemasangan profil eSIM belum tentu langsung memulai masa aktif. Setiap paket menentukan apakah hitungan dimulai saat profil dipasang, ketika tersambung ke jaringan tujuan, atau pada kondisi lain. Cari keterangan validity atau activation pada halaman produk dan instruksi pesanan, lalu cocokkan waktu pemasangan dengan tanggal perjalananmu.",
    faqs: [
      {
        question: "Apakah memasang eSIM langsung mengaktifkan paket?",
        answer:
          "Belum tentu. Sebagian paket mulai dihitung saat profil dipasang, sebagian baru mulai ketika tersambung ke jaringan tujuan.",
      },
      {
        question: "Di mana saya bisa menemukan aturan aktivasi?",
        answer:
          "Cari kalimat yang menyebut validity atau activation pada halaman produk dan instruksi pesanan, atau tanyakan langsung ke penyedia.",
      },
      {
        question: "Kapan sebaiknya memasang eSIM jika masa aktif mulai saat pemasangan?",
        answer:
          "Jangan memasang jauh sebelum perjalanan kecuali penyedia menyatakan periode tunggunya cukup. Ikuti ketentuan tertulis paket.",
      },
      {
        question: "Apa yang harus dilakukan jika layanan belum aktif saat tiba?",
        answer:
          "Periksa apakah perangkat sudah berada di negara cakupan dan syarat pemicu terpenuhi. Jika tetap gagal, hubungi dukungan sebelum menghapus profil.",
      },
    ],
    keywords: ["kapan memasang esim", "mengaktifkan esim", "masa aktif esim"],
    paragraphs: [
      "Pemasangan profil eSIM belum tentu langsung memulai masa aktif. Setiap paket punya aturan sendiri: hitungan dapat dimulai saat profil dipasang, ketika perangkat pertama kali terhubung ke jaringan tujuan, atau pada kondisi lain yang disebutkan penyedia. Perbedaan ini penting karena menentukan kapan kamu perlu memasang profil dan berapa lama paket tersedia untuk perjalanan.",
      "Sebelum membeli atau memindai QR, cari kalimat yang menjelaskan “validity”, “activation”, atau masa berlaku pada halaman produk dan instruksi pesanan. Catat peristiwa yang memulai hitungan hari, apakah profil boleh dipasang lebih awal, dan apakah ada tenggat setelah profil diunduh. Jika aturan hanya menyebut “aktif setelah instalasi” atau tidak jelas, tanyakan ke penyedia kapan sebaiknya memasang paket berdasarkan tanggal perjalananmu.",
      "Gunakan aturan itu untuk memilih waktu. Bila hitungan dimulai saat pemasangan, jangan memasang jauh sebelum perjalanan kecuali penyedia menyatakan periode tunggunya cukup. Bila paket memperbolehkan pemasangan awal dan masa aktif menunggu sambungan ke jaringan tujuan, kamu bisa menyiapkan profil lebih awal di tempat dengan Wi-Fi stabil. Tetap ikuti ketentuan tertulis karena istilah dan proses berbeda antarproduk.",
      "Sebelum berangkat, simpan jadwal penerbangan, bukti pembelian, petunjuk aktivasi, dan cara menghubungi bantuan. Sesampainya di tujuan, ikuti instruksi paket untuk memilih jalur data dan menyalakan layanan. Jika penerbangan berubah atau kamu transit lebih lama dari rencana, jangan menebak dampaknya pada masa aktif; tanyakan kepada penyedia apakah aturan paket berubah karena waktu kedatangan.",
      "Jika profil sudah dipasang tetapi layanan belum dimulai, periksa apakah perangkat sudah berada di negara cakupan dan apakah syarat pemicu paket terpenuhi. Bila tetap gagal, simpan pesan kesalahan dan hubungi dukungan. Jangan menghapus profil atau memindai ulang QR sebelum mendapat arahan, sebab sebagian kode aktivasi tidak dapat digunakan berulang.",
    ],
    steps: [
      {
        title: "Temukan aturan mulai masa berlaku",
        body: "Cari keterangan validity atau activation pada halaman paket dan instruksi pesanan. Catat peristiwa yang memulai hitungan hari serta batas waktu pemasangan awal.",
      },
      {
        title: "Cocokkan aturan dengan tanggal perjalanan",
        body: "Jika masa aktif mulai saat pemasangan, jangan memasang terlalu dini. Jika paket mengizinkan persiapan awal, pastikan masa aktif baru berjalan sesuai pemicu yang tertulis.",
      },
      {
        title: "Tanyakan bila jadwal berubah atau aturannya kabur",
        body: "Hubungi penyedia sebelum memasang jika pemicu aktivasi tidak jelas atau jadwal penerbangan berubah. Simpan jawaban dan bukti pembelian.",
      },
      {
        title: "Siapkan langkah saat tiba",
        body: "Simpan instruksi dan kontak bantuan. Ikuti petunjuk paket untuk memilih jalur data; jika layanan belum muncul, minta bantuan sebelum menghapus profil atau memasang ulang.",
      },
    ],
    sources: [
      { label: "Apple: mengatur eSIM di iPhone", url: "https://support.apple.com/en-us/118669" },
      {
        label: "Apple: jika tidak dapat mengatur eSIM di iPhone",
        url: "https://support.apple.com/en-us/102478",
      },
      {
        label: "Samsung: eSIM dan perangkat Galaxy yang didukung",
        url: "https://www.samsung.com/sg/support/mobile-devices/galaxy-esim-and-supported-network-carriers/",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Paket eSIM Jepang" },
      { code: "sg", label: "Paket eSIM Singapura" },
    ],
    relatedLinks: [
      { guide: "pindah-esim-travel-ke-hp-baru", label: "Memindahkan eSIM ke HP baru" },
    ],
  },
  {
    slug: "checklist-persiapan-ke-jepang",
    title: "Checklist Persiapan ke Jepang: Visa, Imigrasi, eSIM, dan Belanja Bebas Pajak",
    description:
      "Daftar persiapan sebelum ke Jepang untuk WNI: cek visa atau registrasi e-paspor, isi Visit Japan Web, siapkan eSIM, dan pahami aturan bebas pajak terbaru.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Checklist ke Jepang: dokumen, koneksi, dan belanja dalam satu daftar",
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-24",
    readTime: "4 menit baca",
    image: "/assets/guides/checklist-persiapan-ke-jepang.jpg",
    imageAlt:
      "Traveler menulis checklist persiapan ke Jepang dengan paspor, tiket, dan ponsel di meja hotel",
    summary:
      "Persiapan ke Jepang paling aman dikerjakan berurutan: pastikan status masuk dan visa atau registrasi bebas visa lebih dulu, lalu isi Visit Japan Web, siapkan eSIM, dan rencanakan belanja. Pemegang e-paspor dapat mendaftar skema bebas visa kunjungan singkat, sementara pemegang paspor biasa tetap memerlukan visa.",
    faqs: [
      {
        question: "Apa saja yang harus disiapkan sebelum ke Jepang?",
        answer:
          "Pastikan status masuk, isi Visit Japan Web, cek kompatibilitas eSIM, simpan akses offline, dan rencanakan belanja bebas pajak dengan struk yang rapi.",
      },
      {
        question: "Apakah WNI perlu visa ke Jepang?",
        answer:
          "Menurut Kedutaan Besar Jepang di Jakarta, pemegang paspor biasa tetap memerlukan visa, sedangkan pemegang e-paspor dapat mendaftar skema bebas visa kunjungan singkat maksimal 15 hari.",
      },
      {
        question: "Apa itu Visit Japan Web?",
        answer:
          "Visit Japan Web adalah layanan resmi pemerintah Jepang untuk prosedur imigrasi dan bea cukai secara daring. Isi sebelum terbang, simpan kode QR, dan simpan akunmu sampai pulang.",
      },
      {
        question: "Apa yang berubah pada belanja bebas pajak Jepang?",
        answer:
          "Wisatawan membayar harga penuh termasuk pajak, lalu menerima pengembalian setelah barang diperiksa bea cukai saat keluar dari Jepang. Prosedurnya dilakukan sebelum check-in bagasi.",
      },
    ],
    keywords: ["checklist persiapan jepang", "visit japan web", "syarat masuk jepang"],
    sources: [
      {
        label:
          "Kedutaan Besar Jepang: bebas visa dengan registrasi pra-keberangkatan bagi pemegang e-paspor",
        url: "https://www.id.emb-japan.go.jp/visa_waiver2018.html",
      },
      {
        label: "Kedutaan Besar Jepang: informasi visa",
        url: "https://www.id.emb-japan.go.jp/visa.html",
      },
      {
        label: "Digital Agency Jepang: Visit Japan Web",
        url: "https://services.digital.go.jp/en/visit-japan-web/",
      },
      {
        label: "JNTO: sistem belanja bebas pajak baru mulai 1 November 2026",
        url: "https://www.japan.travel/en/us/blog/everything-you-need-to-know-japans-new-tax-free-shopping-system/",
      },
    ],
    paragraphs: [
      "Persiapan ke Jepang paling aman dikerjakan berurutan: dokumen masuk lebih dulu, lalu koneksi dan pembayaran, terakhir hal-hal kecil seperti belanja dan oleh-oleh. Mulailah beberapa minggu sebelum berangkat, karena sebagian urusan, terutama visa atau registrasi paspor, tidak bisa diselesaikan dalam sehari.",
      "Langkah pertama adalah memastikan status masuk. Menurut Kedutaan Besar Jepang di Jakarta, WNI pemegang paspor biasa tetap memerlukan visa, sedangkan pemegang e-paspor dapat mendaftar untuk skema bebas visa kunjungan singkat selama maksimal 15 hari. Registrasi itu wajib dilakukan sebelum berangkat, dan keputusan akhir untuk masuk tetap ada pada petugas imigrasi saat kamu tiba. Aturan bisa berubah, jadi cek halaman visa Kedutaan Besar Jepang dan jangan mengandalkan unggahan media sosial.",
      "Berikutnya, daftar di Visit Japan Web, layanan resmi pemerintah Jepang untuk prosedur imigrasi dan bea cukai secara daring. Isi data sebelum terbang agar mendapat kode QR yang dipindai saat tiba. Layanan ini juga dipakai untuk prosedur belanja bebas pajak, jadi simpan akunmu sampai pulang.",
      "Soal koneksi, tentukan apakah kamu memakai eSIM atau roaming, lalu cocokkan cakupan, masa aktif, dan aturan aktivasi paketnya. Cek dulu apakah ponselmu mendukung eSIM dan tidak terkunci operator. Pasang profil hanya pada waktu yang diizinkan petunjuk paket, dan unduh peta serta simpan alamat penginapan agar bisa dibuka tanpa internet. Kami menulis panduan terpisah untuk setiap langkah ini, tertaut di bawah.",
      "Jika berencana berbelanja, ketahui bahwa sistem bebas pajak Jepang berubah mulai 1 November 2026. Wisatawan kini membayar harga penuh termasuk pajak konsumsi, lalu menerima pengembalian setelah barang diperiksa bea cukai saat keluar dari Jepang. Pembelian harus mencapai 5.000 yen atau lebih (sebelum pajak) per toko per hari, harus dibawa pulang sendiri, dan prosedurnya dilakukan sebelum check-in bagasi. Sisakan waktu ekstra di bandara untuk ini.",
      "Terakhir, ingat aturan sisi Indonesia. Barang pribadi penumpang dibebaskan dari bea masuk sampai nilai pabean USD 500 per orang untuk setiap kedatangan; kelebihannya dikenai bea masuk dan pajak. Kami menjelaskan lebih lengkap di panduan oleh-oleh dan titip beli.",
    ],
    steps: [
      {
        title: "Pastikan status masuk",
        body: "Cek apakah paspormu perlu visa atau bisa memakai registrasi bebas visa e-paspor, dan lakukan sebelum berangkat. Periksa juga masa berlaku paspor.",
      },
      {
        title: "Isi Visit Japan Web",
        body: "Daftarkan data imigrasi dan bea cukai secara daring, simpan kode QR, dan simpan akunmu untuk prosedur bebas pajak saat pulang.",
      },
      {
        title: "Siapkan eSIM dan akses offline",
        body: "Cek kompatibilitas ponsel, pilih paket sesuai rute, lalu simpan peta, tiket, dan alamat penginapan agar tetap bisa dibuka tanpa koneksi.",
      },
      {
        title: "Rencanakan belanja dan kepulangan",
        body: "Simpan struk, ketahui batas 5.000 yen per toko per hari, dan selesaikan prosedur bebas pajak sebelum check-in bagasi dengan waktu yang cukup.",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Lihat paket eSIM Jepang" },
      { code: "asia", label: "Bandingkan paket Asia" },
    ],
    relatedLinks: [
      { guide: "cara-memilih-esim-untuk-liburan-ke-jepang", label: "Panduan memilih eSIM Jepang" },
      { guide: "cara-memasang-esim-sebelum-berangkat", label: "Cara memasang eSIM" },
      {
        guide: "jr-pass-jepang-worth-it-tokyo-kyoto-osaka",
        label: "Hitung JR Pass sebelum berangkat",
      },
      {
        guide: "suica-vs-icoca-kartu-transportasi-jepang",
        label: "Pilih kartu transportasi Jepang",
      },
      { to: "/my-trips/new", label: "Susun agenda perjalanan" },
    ],
  },
  {
    slug: "titip-beli-barang-dari-jepang",
    title: "Titip Beli (Jastip) Barang dari Jepang: Cara Kerja dan Biaya",
    description:
      "Titip beli (jastip) barang dari Jepang: cara kerja, apa yang bisa dititip, komponen biaya, barang yang tidak diterima, dan aturan bea cukai Indonesia.",
    eyebrow: "PANDUAN TITIP BELANJA",
    heading: "Titip beli dari Jepang: apa yang dibayar dan apa yang perlu kamu tahu",
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-24",
    readTime: "4 menit baca",
    image: "/assets/guides/titip-beli-barang-jepang.jpg",
    imageAlt:
      "Pembeli memeriksa barang di toko Jepang sambil memakai ponsel untuk memesan titip beli",
    summary:
      "Titip beli adalah layanan membelikan barang di Jepang lalu mengirimkannya kepadamu karena barang tidak dijual resmi di Indonesia, edisinya terbatas, atau harganya lebih baik. Alurnya: pilih dan bayar barang, tim membeli di toko resmi dan memeriksa kondisi, barang dikirim dengan nomor resi. Perhatikan komponen biaya dan barang yang tidak diterima.",
    faqs: [
      {
        question: "Bagaimana cara kerja titip beli dari Jepang?",
        answer:
          "Kamu memilih dan membayar barang, tim membelinya di toko di Jepang dan memeriksa kondisinya, lalu barang dikirim ke Indonesia dengan nomor resi sampai tiba di alamatmu.",
      },
      {
        question: "Biaya apa saja yang perlu dihitung?",
        answer:
          "Harga barang dalam yen yang dikonversi ke rupiah, biaya jasa titip, ongkos kirim dalam Jepang bila perlu, dan ongkos kirim ke Indonesia.",
      },
      {
        question: "Barang apa yang tidak bisa dititip?",
        answer:
          "Makanan dan minuman segar, obat dan suplemen, rokok, vape, minuman beralkohol, baterai lithium lepasan, dan barang tiruan umumnya tidak diterima.",
      },
      {
        question: "Siapa yang menanggung bea masuk dan pajak?",
        answer:
          "Tanyakan kepada penyedia jasa sebelum membayar. Untuk barang yang dikirim, tarif dan prosedurnya mengikuti ketentuan Bea Cukai untuk kiriman.",
      },
    ],
    keywords: ["titip beli jepang", "jastip jepang", "jasa titip barang jepang"],
    sources: [
      {
        label: "Bea Cukai: ketentuan barang penumpang",
        url: "https://www.beacukai.go.id/barang-penumpang",
      },
      {
        label: "Bea Cukai: FAQ barang penumpang",
        url: "https://www.beacukai.go.id/faq-barang-penumpang",
      },
      {
        label: "Kemenkeu: ketentuan barang bawaan pribadi penumpang dan jasa titipan",
        url: "https://klc2.kemenkeu.go.id/kms/faq/ketentuan-barang-bawaan-pribadi-penumpang-dan-jasa-titipan-jastip-8e8fdff3/detail/",
      },
    ],
    paragraphs: [
      "Titip beli berarti kamu meminta orang lain membelikan barang di tempat yang sulit kamu jangkau, lalu mengirimkannya kepadamu. Untuk Jepang, alasannya biasanya sama: barang tidak dijual resmi di Indonesia, edisinya terbatas, atau harganya lebih baik di sana. Risiko terbesarnya juga sama, yaitu barang yang berbeda dari yang kamu mau, biaya tersembunyi, dan tidak jelas siapa yang bertanggung jawab. Karena itu pahami dulu cara kerjanya sebelum memesan.",
      "Alur yang rapi kurang lebih begini: kamu memilih barang dan membayar, tim membelinya langsung di toko di Jepang dan memeriksa kondisinya, barang dikirim ke Indonesia dengan nomor resi, lalu tiba di alamatmu. Di Titip Belanja Djiwa Travel, katalog Uniqlo, GU, Legato Largo, anello, dan Longchamp diambil dari toko resminya, dan harga serta stok dicek lagi saat barang dibeli. Untuk barang dari toko lain, kamu bisa mengirim foto atau tautan, dan tim akan memeriksanya lalu mengirim penawaran.",
      "Perhatikan komponen biaya, bukan hanya harga barang. Biasanya ada harga barang dalam yen yang dikonversi ke rupiah dengan kurs yang berlaku saat memesan, biaya jasa titip sebagai persentase dari harga barang, ongkos kirim dalam Jepang bila barang berasal dari penjual marketplace, dan ongkos kirim ke Indonesia. Di keranjang Djiwa Travel, semua komponen ini ditampilkan sebelum kamu membayar, termasuk berapa persen biaya jasa dan untuk apa. Bandingkan total akhirnya, bukan harga satuan, dengan harga di toko resmi atau marketplace lokal.",
      "Tidak semua barang bisa dititip. Makanan dan minuman segar, obat dan suplemen, rokok, vape, minuman beralkohol, baterai lithium lepasan, dan barang tiruan umumnya tidak diterima karena aturan pengiriman dan bea cukai. Daftar yang berlaku ditampilkan di aplikasi, jadi cek sebelum memesan.",
      "Soal bea cukai, aturan Indonesia membedakan barang pribadi penumpang dan barang lainnya. Untuk barang pribadi yang dibawa penumpang, ada pembebasan bea masuk sampai nilai pabean USD 500 per orang untuk setiap kedatangan. Kemenkeu dan Bea Cukai menyatakan barang titipan yang bukan untuk pemakaian pribadi penumpang diperlakukan sebagai barang impor biasa, dengan bea masuk 10%, PPN 12%, dan PPh 5% sesuai FAQ Bea Cukai. Aturan ini berlaku untuk barang yang dibawa penumpang; untuk barang yang dikirim, tarif dan prosedurnya mengikuti ketentuan Bea Cukai untuk kiriman. Tanyakan kepada penyedia jasa siapa yang menanggung bea dan pajak sebelum membayar, dan baca ketentuan resmi karena angkanya dapat berubah.",
      "Terakhir, pilih layanan yang menyediakan jejak yang jelas: pesanan tercatat di akunmu, ada nomor resi, dan ada kontak jika barang tidak sesuai. Waspada pada penawaran tanpa rincian biaya atau yang meminta pembayaran di luar aplikasi.",
    ],
    steps: [
      {
        title: "Tentukan barang dan cek apakah boleh dititip",
        body: "Pastikan barangnya tidak termasuk daftar yang tidak diterima, lalu cek varian, ukuran, dan warna yang kamu mau.",
      },
      {
        title: "Bandingkan total biaya",
        body: "Hitung harga barang, biaya jasa, ongkos kirim dalam Jepang dan ke Indonesia. Bandingkan total akhir dengan alternatif lokal.",
      },
      {
        title: "Tanyakan soal bea dan pajak",
        body: "Pastikan siapa yang menanggung bea masuk dan pajak bila ada, dan baca ketentuan resmi Bea Cukai untuk nilai barangmu.",
      },
      {
        title: "Pantau pesanan sampai tiba",
        body: "Simpan bukti pesanan dan nomor resi, periksa barang saat diterima, dan hubungi layanan segera bila ada yang tidak sesuai.",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      { to: "/titip-belanja", label: "Buka Titip Belanja" },
      { guide: "tas-jepang-anello-legato-largo-longchamp", label: "Panduan tas Jepang" },
    ],
  },
  {
    slug: "tas-jepang-anello-legato-largo-longchamp",
    title: "anello vs Legato Largo vs Longchamp: Apakah Sama? Bedanya",
    description:
      "anello, Legato Largo, dan Longchamp: apakah sama dan apa bedanya? Kenali tiga merek tas populer titipan dari Jepang dan cara memilih sesuai kebutuhan sebelum membeli.",
    eyebrow: "PANDUAN TITIP BELANJA",
    heading: "anello, Legato Largo, atau Longchamp: pilih tas Jepang sesuai kebutuhanmu",
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-24",
    readTime: "4 menit baca",
    image: "/assets/guides/tas-jepang.jpg",
    imageAlt: "Perempuan memilih tas ransel, tote, dan tas bahu di butik bergaya Jepang",
    summary:
      "anello, Legato Largo, dan Longchamp adalah tiga merek tas Jepang yang sering dititip karena praktis, ringan, dan punya banyak pilihan warna. anello dikenal lewat ransel serbaguna, Legato Largo menghadirkan tas ringan bergaya santai, sedangkan Longchamp terkenal dengan tas lipat Le Pliage. Pilih sesuai fungsi, bukan sekadar nama merek.",
    faqs: [
      {
        question: "Apa perbedaan anello, Legato Largo, dan Longchamp?",
        answer:
          "anello dikenal lewat ransel serbaguna dengan banyak kantong, Legato Largo menawarkan tas ringan bergaya santai, dan Longchamp terkenal dengan tas lipat Le Pliage.",
      },
      {
        question: "Bagaimana memilih tas Jepang yang tepat?",
        answer:
          "Mulai dari fungsi utama tas, lalu bandingkan ukuran dan kapasitas, bobot kosong, jumlah dan letak kantong, bahan, serta kemudahan perawatan.",
      },
      {
        question: "Mengapa harga tas di Jepang bisa berbeda?",
        answer:
          "Model, warna, dan koleksi di Jepang tidak selalu sama dengan yang tersedia di Indonesia. Hitung total dalam rupiah termasuk biaya jasa dan ongkir sebelum membandingkan.",
      },
      {
        question: "Apakah tas bisa dibeli bebas pajak di Jepang?",
        answer:
          "Turis dapat membeli tanpa pajak konsumsi di toko yang berpartisipasi, dengan prosedur pengembalian yang berlaku. Untuk sisi Indonesia, ada pembebasan bea masuk sampai batas nilai pabean tertentu.",
      },
    ],
    keywords: ["tas jepang", "anello legato largo", "longchamp jepang"],
    sources: [
      { label: "Longchamp Jepang", url: "https://www.longchamp.com/jp/ja" },
      {
        label: "Bea Cukai: ketentuan barang penumpang",
        url: "https://www.beacukai.go.id/barang-penumpang",
      },
    ],
    paragraphs: [
      "Tas dari Jepang sering diburu karena modelnya praktis, bahannya ringan, dan pilihan warnanya banyak. Tiga merek yang paling sering ditanyakan di Titip Belanja Djiwa Travel adalah anello, Legato Largo, dan Longchamp. Ketiganya melayani kebutuhan yang berbeda, jadi memilih lebih mudah bila kamu mulai dari cara memakainya, bukan dari nama mereknya.",
      "anello dikenal lewat tas ransel dan tas serbaguna sehari-hari dengan banyak kantong. Merek ini cocok bila kamu butuh tas kerja, kuliah, atau perjalanan yang ringan dan rapi. Legato Largo, yang di Jepang banyak dijual lewat toko seperti Carrot Online, menawarkan tas ringan bergaya santai dengan harga umumnya lebih terjangkau. Longchamp, merek Prancis yang terkenal dengan tas lipat Le Pliage, punya toko dan situs resmi Jepang dengan katalog dan harga dalam yen yang bisa berbeda dari negara lain.",
      "Sebelum memutuskan, bandingkan beberapa hal yang sama untuk ketiganya: ukuran dan kapasitas (apakah muat laptop atau botol minum), bobot kosong tas, jumlah dan letak kantong, bahan, serta kemudahan perawatan. Untuk tas yang sering dibawa bepergian, kantong tersembunyi dan resleting yang mudah dijangkau bisa lebih berguna daripada tampilan.",
      "Soal harga, jangan hanya membandingkan label yen. Hitung total dalam rupiah dengan kurs yang berlaku, biaya jasa titip, dan ongkos kirim, lalu bandingkan dengan harga di toko resmi Indonesia bila ada. Model, warna, dan koleksi yang dijual di Jepang tidak selalu sama dengan yang tersedia di sini, dan itu sering menjadi alasan utama titip beli. Katalog di Titip Belanja menampilkan model dan warna dari toko resminya, dan stok serta harga dicek saat barang dibeli.",
      "Jika kamu sendiri akan ke Jepang, ingat bahwa turis dapat membeli tanpa pajak konsumsi di toko yang berpartisipasi, dengan prosedur pengembalian yang berubah sejak 1 November 2026. Untuk sisi Indonesia, barang pribadi penumpang dibebaskan dari bea masuk sampai nilai pabean USD 500 per orang untuk setiap kedatangan. Bila membeli beberapa tas sekaligus, hitung totalnya.",
    ],
    steps: [
      {
        title: "Tentukan fungsi utama tas",
        body: "Pilih apakah untuk kerja, kuliah, perjalanan, atau sehari-hari, lalu catat ukuran minimum yang kamu perlukan.",
      },
      {
        title: "Cocokkan merek dengan kebutuhan",
        body: "Bandingkan anello, Legato Largo, dan Longchamp berdasarkan kapasitas, bobot, bahan, dan kantong, bukan hanya nama merek.",
      },
      {
        title: "Hitung total, bukan harga yen",
        body: "Konversi ke rupiah, tambahkan biaya jasa dan ongkir, lalu bandingkan dengan harga lokal bila modelnya tersedia.",
      },
      {
        title: "Pilih warna dan pesan",
        body: "Periksa warna dan varian di katalog, lalu pesan lewat Titip Belanja. Stok dan harga dicek ulang saat barang dibeli.",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "anello-dan-legato-largo-apakah-sama",
        label: "Apakah anello dan Legato Largo merek yang sama?",
      },
      { to: "/titip-belanja", label: "Lihat katalog tas di Titip Belanja" },
      { guide: "titip-beli-barang-dari-jepang", label: "Cara kerja titip beli" },
    ],
  },
  {
    slug: "itinerary-jepang-7-hari-tokyo-kyoto-osaka",
    title: "Itinerary Jepang 7 Hari Tokyo–Kyoto–Osaka untuk Pemula (+ Template Siap Salin)",
    description:
      "Contoh itinerary Jepang 7 hari untuk pertama kali: pembagian hari di Tokyo, Kyoto, dan Osaka, pengaturan transportasi, dan komponen biaya yang perlu dihitung.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Itinerary Jepang 7 hari: Tokyo, Kyoto, dan Osaka tanpa terburu-buru",
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-24",
    readTime: "5 menit baca",
    image: "/assets/guides/itinerary-jepang-7-hari.jpg",
    imageAlt: "Traveler membuka peta di jalan tua Kyoto dengan pagoda saat matahari terbenam",
    summary:
      "Itinerary Jepang 7 hari untuk pemula biasanya membagi waktu tiga hari di Tokyo, dua hari di Kyoto, dan satu hari di Osaka, dengan satu hari untuk datang dan pulang. Ketiga kota terhubung kereta cepat Shinkansen. Susun tempat per area agar tidak bolak-balik, dan hitung anggaran per komponen, bukan angka tetap.",
    faqs: [
      {
        question: "Berapa hari ideal untuk Tokyo, Kyoto, dan Osaka?",
        answer:
          "Contoh kerangka tujuh hari membagi tiga hari di Tokyo, dua hari di Kyoto, satu hari di Osaka, dan satu hari untuk datang dan pulang.",
      },
      {
        question: "Berapa lama perjalanan Tokyo ke Kyoto?",
        answer:
          "Dengan Shinkansen, perjalanan Tokyo ke Kyoto memakan waktu sekitar dua sampai tiga jam tergantung jenis kereta.",
      },
      {
        question: "Bagaimana cara mengatur kunjungan agar tidak melelahkan?",
        answer:
          "Kelompokkan tempat berdasarkan area dalam satu hari agar tidak banyak waktu habis di kereta, dan jangan memadatkan jadwal.",
      },
      {
        question: "Apa yang perlu disiapkan selain itinerary?",
        answer:
          "Pastikan status masuk Jepang beres, isi Visit Japan Web, pilih eSIM sesuai rute, dan simpan peta offline serta tiket.",
      },
    ],
    keywords: ["itinerary jepang 7 hari", "tokyo kyoto osaka", "rencana perjalanan jepang"],
    sources: [
      {
        label: "JNTO: informasi resmi wisata Jepang",
        url: "https://www.japan.travel/en/",
      },
      {
        label: "Digital Agency Jepang: Visit Japan Web",
        url: "https://services.digital.go.jp/en/visit-japan-web/",
      },
    ],
    paragraphs: [
      "Rute Tokyo, Kyoto, dan Osaka sering dipilih untuk perjalanan pertama ke Jepang karena ketiganya terhubung kereta cepat Shinkansen dan menawarkan kombinasi kota modern, kuil, dan kuliner. Tujuh hari cukup untuk menikmatinya bila kamu tidak memadatkan jadwal. Contoh di bawah adalah kerangka, bukan aturan; sesuaikan dengan musim, minat, dan kecepatan jalanmu.",
      "Hari 1 sampai 3 di Tokyo. Hari pertama biasanya habis untuk perjalanan dan check-in, jadi cukup jalan santai di sekitar penginapan. Hari kedua bisa untuk kawasan tradisional seperti Asakusa lalu area modern seperti Shibuya dan Shinjuku. Hari ketiga sisakan untuk minatmu sendiri, misalnya museum, belanja, atau perjalanan sehari ke luar kota. Menginap di dekat stasiun besar akan mengurangi waktu berpindah.",
      "Hari 4 pindah ke Kyoto dengan Shinkansen. Perjalanan Tokyo ke Kyoto memakan waktu sekitar dua sampai tiga jam tergantung jenis kereta. Hari 4 dan 5 cocok untuk kuil dan kawasan lama; kelompokkan tempat berdasarkan area agar tidak bolak-balik. Kuil populer ramai di pagi dan sore, jadi atur waktu kunjungan bila ingin lebih tenang.",
      "Hari 6 ke Osaka, yang dari Kyoto hanya sekitar belasan menit dengan Shinkansen atau lebih lama dengan kereta biasa. Osaka cocok untuk kuliner dan suasana malam. Hari 7 digunakan untuk kembali ke bandara. Dari Osaka biasanya lewat Kansai, tetapi bila tiketmu dari Tokyo, perhitungkan waktu kembali dan jangan menjadwalkan acara padat di hari kepulangan.",
      "Untuk anggaran, hitung per komponen: tiket pesawat, penginapan per malam, kereta antarkota, transportasi lokal harian, makan, tiket masuk, belanja, eSIM, dan cadangan. Pesan penginapan dan tiket kereta antarkota dengan memeriksa harga terbaru di situs resmi atau agen pilihanmu, karena harga berubah menurut musim dan hari. Kami sengaja tidak menulis angka tetap di sini.",
      "Susun juga dokumen dan koneksi: pastikan status masuk Jepang beres, isi Visit Japan Web, pilih eSIM sesuai rute, dan simpan peta offline. Di Djiwa Travel, kamu bisa menyusun agenda per hari dan mencari ide tempat di fitur Agenda, sehingga rencana dan tiketmu ada di satu tempat.",
    ],
    steps: [
      {
        title: "Bagi hari berdasarkan kota",
        body: "Tokyo tiga hari, Kyoto dua hari, Osaka satu hari, dan satu hari untuk datang dan pulang. Ubah porsinya sesuai minat.",
      },
      {
        title: "Kelompokkan tempat per area",
        body: "Dalam satu hari, kunjungi tempat yang berdekatan agar tidak banyak waktu habis di kereta.",
      },
      {
        title: "Hitung anggaran per komponen",
        body: "Daftar pesawat, penginapan, kereta, makan, tiket masuk, belanja, eSIM, dan cadangan, lalu isi dengan harga terbaru.",
      },
      {
        title: "Simpan rencana di satu tempat",
        body: "Susun agenda, tiket, dan alamat penginapan di Agenda agar mudah dibuka saat di perjalanan.",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Lihat paket eSIM Jepang" },
      { code: "asia", label: "Bandingkan paket Asia" },
    ],
    relatedLinks: [
      {
        guide: "menginap-kyoto-atau-osaka-itinerary-jepang",
        label: "Memilih hotel di Kyoto atau Osaka",
      },
      { template: "travo-jepang-7-hari-tokyo-kyoto-osaka", label: "Pakai template Jepang 7 hari" },
      { to: "/my-trips/new", label: "Susun agenda perjalanan" },
      { guide: "checklist-persiapan-ke-jepang", label: "Checklist persiapan ke Jepang" },
      {
        guide: "jr-pass-jepang-worth-it-tokyo-kyoto-osaka",
        label: "Hitung JR Pass untuk rute ini",
      },
      {
        guide: "suica-vs-icoca-kartu-transportasi-jepang",
        label: "Pilih Suica atau ICOCA untuk kereta lokal",
      },
      {
        guide: "kansai-airport-ke-osaka-nankai-rapit-haruka",
        label: "Pilih kereta dari Bandara Kansai ke Osaka",
      },
    ],
  },
  {
    slug: "oleh-oleh-jepang-boleh-dibawa-ke-indonesia",
    title: "Oleh-oleh dari Jepang: Boleh Dibawa ke Indonesia? Batas USD 500",
    description:
      "Apa saja oleh-oleh Jepang yang boleh dibawa ke Indonesia? Batas USD 500 per orang, barang yang dibatasi, tips bebas pajak Jepang, dan alternatif titip beli.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Oleh-oleh dari Jepang: apa yang boleh dibawa pulang dan apa yang dibatasi",
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-24",
    readTime: "4 menit baca",
    image: "/assets/guides/oleh-oleh-jepang.jpg",
    imageAlt: "Traveler menata kotak oleh-oleh dan paspor ke dalam koper di bandara Jepang",
    summary:
      "Oleh-oleh dari Jepang boleh dibawa ke Indonesia selama memenuhi aturan bea cukai. Barang pribadi penumpang dibebaskan dari bea masuk sampai nilai pabean USD 500 per orang untuk setiap kedatangan, dan kelebihannya dikenai bea masuk serta pajak. Ada juga barang yang dilarang atau dibatasi, seperti alkohol dan rokok.",
    faqs: [
      {
        question: "Berapa batas oleh-oleh dari Jepang yang bebas bea masuk?",
        answer:
          "Barang pribadi penumpang dibebaskan dari bea masuk sampai nilai pabean USD 500 per orang untuk setiap kedatangan. Kelebihannya dikenai bea masuk dan pajak.",
      },
      {
        question: "Barang apa yang dibatasi dibawa ke Indonesia?",
        answer:
          "Minuman beralkohol, rokok, dan produk tembakau dibatasi jumlah dan nilainya. Narkotika, senjata, dan barang berbahaya dilarang.",
      },
      {
        question: "Apakah makanan boleh dibawa sebagai oleh-oleh?",
        answer:
          "Untuk produk hewan dan tumbuhan, persyaratan karantina dapat berlaku. Pilih oleh-oleh kemasan olahan yang lazim dan cek aturan karantina bila ragu.",
      },
      {
        question: "Bagaimana prosedur bebas pajak di Jepang?",
        answer:
          "Simpan struk, jangan membuka kemasan sebelum prosedur selesai, bawa barang, dan proses di terminal bandara sebelum check-in bagasi dengan waktu yang cukup.",
      },
    ],
    keywords: ["oleh-oleh jepang", "aturan bawa barang dari jepang", "bea cukai oleh-oleh"],
    sources: [
      {
        label: "Bea Cukai: ketentuan barang penumpang",
        url: "https://www.beacukai.go.id/barang-penumpang",
      },
      {
        label: "Bea Cukai: FAQ barang penumpang",
        url: "https://www.beacukai.go.id/faq-barang-penumpang",
      },
      {
        label: "JNTO: sistem belanja bebas pajak baru mulai 1 November 2026",
        url: "https://www.japan.travel/en/us/blog/everything-you-need-to-know-japans-new-tax-free-shopping-system/",
      },
    ],
    paragraphs: [
      "Oleh-oleh adalah bagian yang sulit dilewatkan dari liburan ke Jepang, tetapi ada dua sisi aturan yang perlu diketahui: pajak dan syarat ekspor dari Jepang, serta ketentuan bea cukai saat tiba di Indonesia. Memahami keduanya mencegah kejutan di bandara.",
      "Dari sisi Indonesia, Bea Cukai memberikan pembebasan bea masuk untuk barang pribadi penumpang sampai nilai pabean USD 500 per orang untuk setiap kedatangan. Jika nilainya melebihi batas itu, kelebihannya dikenai bea masuk dan pajak sesuai ketentuan; FAQ Bea Cukai menyebut tarif bea masuk 10% dan PPN 12% untuk kelebihan barang pribadi penumpang. Barang yang jelas bukan untuk pemakaian pribadi, misalnya dalam jumlah besar untuk dijual, diperlakukan berbeda dan dikenai tarif yang lebih tinggi. Selalu cek ketentuan terbaru di situs Bea Cukai sebelum pulang.",
      "Ada juga barang yang dilarang atau dibatasi. Narkotika, senjata, dan barang berbahaya dilarang. Minuman beralkohol, rokok, dan produk tembakau dibatasi jumlah dan nilainya. Barang lain dapat dibatasi oleh kementerian atau lembaga terkait untuk melindungi kesehatan, lingkungan, atau industri dalam negeri. Untuk makanan, terutama produk hewan dan tumbuhan, persyaratan karantina dapat berlaku, jadi pilih oleh-oleh kemasan olahan yang lazim dan cek aturan karantina bila ragu.",
      "Dari sisi Jepang, belanja bebas pajak berubah sejak 1 November 2026. Kini kamu membayar harga penuh termasuk pajak konsumsi dan menerima pengembalian setelah barang diperiksa bea cukai saat keluar dari Jepang. Syaratnya: belanja minimal 5.000 yen (sebelum pajak) per toko per hari, barang dibawa sendiri keluar Jepang, dan prosedur dilakukan di terminal bandara sebelum check-in bagasi dalam waktu 90 hari sejak pembelian. Barang konsumsi seperti makanan tidak boleh sudah dimakan atau dipakai di Jepang bila ingin direfund.",
      "Praktisnya, simpan struk dan jangan membuka kemasan sebelum prosedur selesai. Pisahkan oleh-oleh yang akan didaftarkan agar mudah dikeluarkan dari koper untuk pemeriksaan, dan sisakan waktu ekstra di bandara.",
      "Jika koper sudah penuh atau kamu tidak sempat berbelanja, titip beli bisa menjadi pilihan untuk barang tertentu seperti pakaian atau tas dari toko resmi. Ingat bahwa tidak semua barang dapat dititip, dan makanan segar, obat, serta barang yang dibatasi bea cukai umumnya tidak diterima.",
    ],
    steps: [
      {
        title: "Hitung nilai oleh-oleh",
        body: "Jumlahkan nilai barang pribadi yang kamu bawa dan bandingkan dengan batas USD 500 per orang untuk setiap kedatangan.",
      },
      {
        title: "Cek barang yang dibatasi",
        body: "Hindari barang terlarang, dan cek batas serta aturan untuk alkohol, rokok, dan makanan sebelum membeli.",
      },
      {
        title: "Selesaikan prosedur bebas pajak",
        body: "Simpan struk, bawa barang, dan proses di terminal bandara sebelum check-in bagasi dengan waktu yang cukup.",
      },
      {
        title: "Pertimbangkan titip beli",
        body: "Untuk barang yang tidak muat atau tidak sempat dibeli, gunakan layanan titip beli dengan rincian biaya yang jelas.",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      { to: "/titip-belanja", label: "Buka Titip Belanja" },
      { guide: "checklist-persiapan-ke-jepang", label: "Checklist persiapan ke Jepang" },
    ],
  },
];

export function getTravelGuide(slug: string): TravelGuide | undefined {
  return travelGuides.find((guide) => guide.slug === slug);
}

export function getNewestTravelGuides(limit?: number): TravelGuide[] {
  const newestFirst = [...travelGuides].sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
  return limit === undefined ? newestFirst : newestFirst.slice(0, limit);
}

export function formatTravelGuideDate(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export const travelGuideSlugs = travelGuides.map(({ slug }) => slug);
