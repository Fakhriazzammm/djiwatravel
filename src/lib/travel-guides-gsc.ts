import type { TravelGuide } from "./travel-guides";

/**
 * Ten guides planned from the Search Console export of 2026-11-29: each targets a query that
 * already earned impressions (eSIM traveling, KLIA, kartu Visa, Taoyuan, brand "djiwa", oleh-oleh)
 * or a destination page Google already shows (cn, hk, eu). Images reuse existing illustrations and
 * every alt text describes the picture actually shown.
 */
const DATE = "2026-11-29";

export const gscGuides: readonly TravelGuide[] = [
  {
    slug: "esim-traveling-cara-kerja-harga-cara-beli",
    title: "eSIM Traveling: Cara Kerja, Cara Beli, dan Cara Memilih Paket",
    description:
      "Panduan eSIM traveling untuk orang Indonesia: cara kerjanya, cara membeli dan membayar dalam Rupiah, cara memilih kuota dan masa aktif, serta kapan memasangnya.",
    eyebrow: "ESIM",
    heading: "eSIM traveling: dari memilih paket sampai internet menyala di tujuan",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "7 menit baca",
    image: "/assets/guides/pasang-esim-perjalanan.jpg",
    imageAlt: "Ilustrasi traveler memasang eSIM di ponsel sebelum berangkat",
    summary:
      "eSIM traveling adalah paket data digital yang dipasang lewat kode QR atau tautan, tanpa kartu fisik. Di Djiwa Travel kamu memilih negara, kuota, dan masa aktif, membayar dalam Rupiah lewat QRIS atau virtual account, lalu memasang eSIM sebelum berangkat dan menyalakannya setelah mendarat.",
    paragraphs: [
      "eSIM bekerja seperti SIM card biasa, hanya saja profilnya diunduh ke chip di dalam ponsel. Nomor Indonesia tetap bisa aktif di slot lain, jadi SMS OTP bank tetap masuk, sementara data internet memakai eSIM perjalanan.",
      "Hal pertama yang perlu dicek adalah apakah ponselmu mendukung eSIM dan tidak terkunci operator. Setelah itu, pilih paket berdasarkan jumlah hari dan kebiasaan pemakaian: peta dan chat cukup hemat, sedangkan video call dan unggah video membutuhkan kuota jauh lebih besar.",
      "Untuk perjalanan ke beberapa negara sekaligus, paket regional seperti Asia atau Eropa sering lebih praktis daripada membeli satu eSIM per negara. Periksa daftar negara di halaman paket sebelum membayar.",
      "Cara memperkirakan kuota sebenarnya sederhana. Navigasi peta selama beberapa jam, chat, dan membuka email biasanya hanya memakai ratusan megabyte per hari. Media sosial dengan banyak video, video call keluarga, dan unggahan foto resolusi tinggi bisa menghabiskan beberapa gigabyte. Hitung hari perjalanan, lalu tambahkan cadangan untuk hari pertama dan terakhir yang sering lebih boros karena mencari rute bandara dan hotel.",
      "Masa aktif sama pentingnya dengan kuota. Paket 5 hari tidak cocok untuk perjalanan 7 hari walaupun kuotanya besar, karena eSIM akan berhenti sebelum kamu pulang. Pilih paket yang masa aktifnya menutup seluruh tanggal perjalanan, termasuk hari kedatangan malam dan hari keberangkatan pagi.",
      "Satu hal yang sering terlupa adalah pengaturan setelah tiba. Banyak pengguna sudah memasang eSIM tetapi lupa menyalakan data roaming untuk eSIM tersebut, sehingga ponsel terlihat tersambung tanpa internet. Pastikan juga data seluler dialihkan ke eSIM perjalanan, dan matikan peralihan data otomatis ke nomor Indonesia supaya tidak terkena tarif roaming operator.",
      "Dibandingkan roaming operator Indonesia, eSIM perjalanan biasanya memberi kuota lebih besar dengan harga yang lebih mudah dikontrol karena dibayar di muka. Dibandingkan SIM card lokal, eSIM tidak perlu antre di bandara dan tidak perlu mencabut SIM fisik yang berisiko hilang. Untuk kebutuhan telepon lokal, paket data biasanya tidak menyertakan nomor telepon, jadi gunakan aplikasi pesan untuk panggilan.",
    ],
    steps: [
      {
        title: "Cek kompatibilitas",
        body: "Buka pengaturan seluler dan cari opsi menambah eSIM. Kalau tidak ada, ponsel belum mendukung eSIM atau masih terkunci operator.",
      },
      {
        title: "Pilih negara dan kuota",
        body: "Cari negara tujuan di katalog, bandingkan kuota dan masa aktif, lalu pilih paket yang menutup seluruh hari perjalanan.",
      },
      {
        title: "Bayar dan pasang",
        body: "Bayar lewat QRIS atau virtual account. Pasang eSIM saat masih ada WiFi di rumah, lalu nyalakan data roaming untuk eSIM itu setelah tiba.",
      },
      {
        title: "Simpan kode pemasangan",
        body: "Simpan kode QR atau detail pemasangan di tempat aman. Jangan menghapus profil eSIM yang masih aktif karena umumnya tidak bisa dipasang ulang.",
      },
      {
        title: "Pantau sisa kuota",
        body: "Cek sisa kuota di halaman My eSIM secara berkala, terutama sebelum hari terakhir perjalanan.",
      },
    ],
    faqs: [
      {
        question: "Apakah nomor Indonesia hilang kalau memakai eSIM traveling?",
        answer:
          "Tidak. Nomor Indonesia tetap tersimpan di SIM fisik atau eSIM lain. Kamu cukup memilih eSIM perjalanan sebagai jalur data seluler.",
      },
      {
        question: "Kapan sebaiknya eSIM dipasang?",
        answer:
          "Pasang satu atau dua hari sebelum berangkat saat ada WiFi stabil. Masa aktif biasanya mulai dihitung saat eSIM pertama kali tersambung ke jaringan di negara tujuan; cek ketentuan di halaman paket.",
      },
      {
        question: "Bagaimana cara membayar eSIM di Djiwa Travel?",
        answer:
          "Pembayaran dalam Rupiah lewat QRIS atau virtual account bank. eSIM dikirim secara digital setelah pembayaran terkonfirmasi.",
      },
    ],
    keywords: ["esim traveling", "esim luar negeri", "cara beli esim", "esim murah traveling"],
    sources: [
      { label: "GSMA — eSIM", url: "https://www.gsma.com/solutions-and-impact/technologies/esim/" },
      { label: "Apple — Tentang eSIM di iPhone", url: "https://support.apple.com/id-id/118669" },
    ],
    relatedDestinations: [
      { code: "asia", label: "Lihat paket eSIM Asia" },
      { code: "jp", label: "Lihat paket eSIM Jepang" },
    ],
    relatedLinks: [
      { guide: "cara-cek-hp-kompatibel-esim", label: "Cek HP kompatibel eSIM" },
      { guide: "cara-memasang-esim-sebelum-berangkat", label: "Cara memasang eSIM" },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "itinerary-tokyo-4-hari-pertama-kali",
    title: "Itinerary Tokyo 4 Hari untuk Pertama Kali ke Jepang",
    description:
      "Contoh itinerary Tokyo 4 hari: Asakusa, Ueno, Shibuya, Shinjuku, dan satu hari fleksibel, lengkap dengan tips transportasi, internet, dan template agenda siap salin.",
    eyebrow: "ITINERARY",
    heading: "Itinerary Tokyo 4 hari: rute per kawasan supaya tidak bolak-balik",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "7 menit baca",
    image: "/assets/guides/tokyo-hujan-itinerary-ueno-sehari.jpg",
    imageAlt: "Ilustrasi traveler berpayung berjalan di kawasan Ueno, Tokyo",
    summary:
      "Untuk 4 hari di Tokyo, kelompokkan tempat per kawasan: hari pertama Asakusa dan Ueno, hari kedua Shibuya dan Harajuku, hari ketiga Shinjuku atau day trip, dan hari keempat untuk belanja serta cadangan cuaca. Pakai kartu IC seperti Suica untuk kereta dan aktifkan eSIM supaya peta bisa dipakai sejak bandara.",
    paragraphs: [
      "Tokyo luas, dan waktu paling banyak terbuang saat berpindah kawasan. Menyusun hari per wilayah membuat perjalanan kereta lebih pendek dan memberi ruang untuk istirahat.",
      "Hari pertama cocok untuk kawasan timur: kuil Senso-ji di Asakusa, lalu taman dan museum di Ueno. Hari kedua ke barat: Shibuya Crossing, Harajuku, dan Meiji Jingu. Hari ketiga bisa untuk Shinjuku dan pemandangan kota dari gedung tinggi, atau day trip ke Kamakura atau Nikko bila ingin suasana berbeda.",
      "Sisakan hari keempat untuk belanja, oleh-oleh, dan rencana cadangan bila hujan. Jadwal operasional dan harga tiket atraksi bisa berubah, jadi cek situs resmi masing-masing tempat sebelum berangkat.",
      "Hari pertama sebaiknya tidak terlalu padat karena kamu baru mendarat. Dari Narita atau Haneda, pastikan eSIM menyala lalu beli atau isi kartu IC. Setelah check-in, jalan sore di Asakusa cukup ringan: Kaminarimon, Nakamise-dori, dan Senso-ji terasa berbeda saat lampu mulai menyala. Bila masih ada tenaga, lanjut ke Ueno untuk makan malam di sekitar Ameyoko.",
      "Hari kedua fokus ke sisi barat kota. Mulai pagi di Meiji Jingu sebelum ramai, lalu berjalan ke Harajuku dan Omotesando. Siang sampai sore bisa dipakai menjelajah Shibuya, termasuk menyeberangi Shibuya Crossing dan menikmati pemandangan dari dek observasi bila tiketnya sudah dipesan. Area ini padat, jadi siapkan waktu istirahat di kafe.",
      "Hari ketiga memberi dua pilihan. Untuk tetap di kota, kombinasikan Shinjuku Gyoen, kawasan Shinjuku, dan malam di sekitar Omoide Yokocho. Untuk suasana berbeda, day trip ke Kamakura memberi pantai dan Daibutsu, sedangkan Nikko menawarkan kuil di pegunungan. Day trip memakan waktu perjalanan cukup panjang, jadi berangkat pagi.",
      "Hari keempat sengaja dibuat fleksibel. Pakai untuk belanja di Ginza atau Akihabara, membeli oleh-oleh, atau mengganti rencana yang batal karena hujan. Hitung waktu ke bandara dengan longgar, terutama bila penerbangan pulang di sore hari. Sebelum belanja banyak, cek juga aturan tax refund terbaru dan batas barang bawaan saat masuk Indonesia.",
    ],
    steps: [
      {
        title: "Kelompokkan per kawasan",
        body: "Tandai tempat incaran di peta, lalu bagi menjadi kelompok timur, barat, dan tengah kota.",
      },
      {
        title: "Siapkan transportasi",
        body: "Kartu IC seperti Suica atau PASMO cukup untuk kereta dan bus dalam kota. Hitung ulang sebelum membeli pass harian.",
      },
      {
        title: "Salin ke agenda",
        body: "Pakai template Travo Jepang lalu sesuaikan hari dan jamnya supaya rencana dan anggaran ada di satu tempat.",
      },
      {
        title: "Pesan atraksi populer",
        body: "Dek observasi dan museum tertentu sering memakai tiket berjadwal. Pesan dari jauh hari untuk akhir pekan dan musim liburan.",
      },
      {
        title: "Siapkan rencana hujan",
        body: "Catat satu tempat indoor per kawasan, misalnya museum di Ueno atau pusat perbelanjaan di Shibuya, supaya hari tidak terbuang.",
      },
    ],
    faqs: [
      {
        question: "Apakah 4 hari cukup untuk Tokyo?",
        answer:
          "Cukup untuk kawasan utama bila disusun per wilayah. Bila ingin ke Kyoto dan Osaka juga, pertimbangkan itinerary 7 hari.",
      },
      {
        question: "Perlu JR Pass kalau hanya di Tokyo?",
        answer:
          "Umumnya tidak. Untuk perjalanan dalam kota, kartu IC biasanya lebih praktis. JR Pass baru layak dihitung bila ada perjalanan Shinkansen jauh.",
      },
      {
        question: "Bagaimana cara menyusun rute agar tidak bolak-balik di Tokyo?",
        answer:
          "Kelompokkan tempat berdasarkan kawasan, misalnya timur, barat, dan tengah kota. Rute per wilayah membuat perjalanan kereta lebih pendek dan menyisakan waktu untuk istirahat.",
      },
    ],
    keywords: ["itinerary tokyo 4 hari", "itinerary jepang pertama kali", "rute wisata tokyo"],
    sources: [
      { label: "GO TOKYO — situs resmi pariwisata Tokyo", url: "https://www.gotokyo.org/en/" },
      { label: "JR East — Suica", url: "https://www.jreast.co.jp/multi/en/pass/suica.html" },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      { template: "travo-jepang-7-hari-tokyo-kyoto-osaka", label: "Pakai template Jepang 7 hari" },
      { guide: "itinerary-jepang-7-hari-tokyo-kyoto-osaka", label: "Itinerary Jepang 7 hari" },
      { guide: "suica-vs-icoca-kartu-transportasi-jepang", label: "Suica atau ICOCA?" },
    ],
  },
  {
    slug: "klia2-ke-kl-sentral-cara-dan-pilihan",
    title: "Dari KLIA2 ke KL Sentral: KLIA Ekspres, KLIA Transit, atau Bus?",
    description:
      "Cara ke KL Sentral dari Terminal 2 KLIA (klia2): beda KLIA Ekspres dan KLIA Transit, kapan bus lebih hemat, dan cara bayar tiket dengan kartu contactless.",
    eyebrow: "TRANSPORTASI MALAYSIA",
    heading: "KLIA2 ke KL Sentral: pilih kereta atau bus sesuai jadwalmu",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "6 menit baca",
    image: "/assets/guides/klia-ke-kuala-lumpur.jpg",
    imageAlt: "Ilustrasi kereta ekspres di jalur layang Kuala Lumpur menjelang malam",
    summary:
      "Dari Terminal 2 KLIA, cara tercepat ke KL Sentral adalah KLIA Ekspres yang berjalan langsung tanpa berhenti. KLIA Transit melewati jalur yang sama tetapi berhenti di beberapa stasiun antara. Bus bandara biasanya lebih murah tetapi lebih lama dan bergantung lalu lintas. Cek tarif dan jadwal terbaru di situs resmi KLIA Ekspres.",
    paragraphs: [
      "Penerbangan murah dari Indonesia banyak mendarat di Terminal 2 KLIA, yang dulu dikenal sebagai klia2. Stasiun keretanya terhubung ke gedung terminal, jadi kamu bisa berjalan langsung dari area kedatangan.",
      "KLIA Ekspres cocok bila mengejar waktu atau membawa koper besar. KLIA Transit lebih pas bila hotelmu dekat salah satu stasiun antara, misalnya kawasan Putrajaya. Bus cocok bila ingin hemat dan tidak terburu-buru.",
      "Gerbang KLIA Ekspres menerima kartu contactless untuk pembayaran. Pastikan kartumu mendukung transaksi luar negeri sebelum berangkat.",
      "Bila tiba larut malam, cek jam operasional kereta pertama dan terakhir sebelum berangkat. Kereta bandara memiliki jadwal operasional, sedangkan taksi daring dan taksi resmi tetap tersedia di luar jam tersebut. Untuk penerbangan yang mendarat dekat tengah malam, menginap di hotel dekat bandara kadang lebih nyaman daripada mengejar kereta terakhir.",
      "Saat membeli tiket, bandingkan tiket di loket, mesin tiket, aplikasi, dan tap kartu contactless. Promo tertentu kadang hanya berlaku di kanal pembelian tertentu, misalnya untuk tiket pulang-pergi atau rombongan. Tiket pulang-pergi bisa menghemat waktu antre saat kembali ke bandara.",
      "Untuk kembali ke bandara, fasilitas check-in kota di KL Sentral pernah tersedia untuk maskapai tertentu, tetapi ketersediaannya berubah. Jangan mengandalkannya tanpa mengecek situs resmi maskapai dan KLIA Ekspres sebelum hari keberangkatan.",
      "Pastikan juga terminal keberangkatanmu. KLIA Terminal 1 dan Terminal 2 adalah dua gedung berbeda dengan stasiun berbeda di jalur yang sama. Salah turun stasiun bisa membuat kamu perlu kembali naik kereta atau shuttle, jadi cocokkan terminal di tiket pesawat sebelum naik kereta.",
    ],
    steps: [
      {
        title: "Ikuti tanda kereta",
        body: "Setelah imigrasi dan bagasi, ikuti papan KLIA Ekspres/KLIA Transit menuju stasiun di gedung Gateway@klia2.",
      },
      {
        title: "Pilih layanan",
        body: "Untuk KL Sentral tanpa berhenti pilih KLIA Ekspres; untuk stasiun antara pilih KLIA Transit.",
      },
      {
        title: "Lanjut dari KL Sentral",
        body: "Dari KL Sentral, lanjutkan dengan LRT, MRT, monorel, atau taksi daring ke hotel.",
      },
      {
        title: "Cek terminal pulang",
        body: "Lihat tiket pesawat apakah berangkat dari Terminal 1 atau Terminal 2, lalu turun di stasiun yang sesuai.",
      },
      {
        title: "Siapkan internet sejak mendarat",
        body: "Aktifkan eSIM Malaysia di area kedatangan agar bisa memesan taksi daring dan membuka peta dari KL Sentral.",
      },
    ],
    faqs: [
      {
        question: "Apa beda KLIA Transit dan KLIA Ekspres?",
        answer:
          "Keduanya memakai jalur yang sama. KLIA Ekspres langsung ke KL Sentral, sedangkan KLIA Transit berhenti di beberapa stasiun antara sehingga lebih lama.",
      },
      {
        question: "Apakah bisa bayar dengan kartu bank Indonesia?",
        answer:
          "Kartu Visa atau Mastercard contactless yang mendukung transaksi luar negeri umumnya bisa dipakai di gerbang. Cek dulu ke bank soal biaya transaksi luar negeri.",
      },
      {
        question: "Bagaimana kalau pesawat mendarat larut malam?",
        answer:
          "Cek jam operasional kereta pertama dan terakhir sebelum berangkat, karena kereta bandara mengikuti jadwal. Di luar jam itu, taksi daring dan taksi resmi tetap tersedia, atau menginap dekat bandara bisa lebih nyaman.",
      },
    ],
    keywords: [
      "klia2 ke kl sentral",
      "klia transit vs klia ekspres",
      "apa beza klia transit dan klia ekspres",
    ],
    sources: [{ label: "KLIA Ekspres — situs resmi", url: "https://www.kliaekspres.com/" }],
    relatedDestinations: [{ code: "my", label: "Lihat paket eSIM Malaysia" }],
    relatedLinks: [
      { guide: "klia-ke-kuala-lumpur-ekspres-atau-transit", label: "KLIA Ekspres atau Transit" },
      { guide: "tips-internet-traveling-ke-singapura-dan-malaysia", label: "Internet di Malaysia" },
      { template: "travo-malaysia-5-hari-kuala-lumpur-penang", label: "Pakai template Malaysia" },
    ],
  },
  {
    slug: "kartu-atm-visa-mastercard-di-luar-negeri",
    title: "Kartu ATM Berlogo Visa atau Mastercard: Bisa Dipakai di Luar Negeri?",
    description:
      "Cara mengecek apakah kartu ATM atau debit berlogo Visa/Mastercard bisa dipakai di luar negeri: aktivasi transaksi internasional, contactless, tarik tunai, dan biaya yang perlu ditanyakan ke bank.",
    eyebrow: "UANG SAAT TRAVELING",
    heading: "Kartu ATM berlogo Visa atau Mastercard saat di luar negeri",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "6 menit baca",
    image: "/assets/guides/singapura-mrt.jpg",
    imageAlt: "Ilustrasi traveler menempelkan kartu bank ke gerbang MRT Singapura",
    summary:
      "Kartu ATM atau debit berlogo Visa atau Mastercard umumnya bisa dipakai di luar negeri untuk belanja, tarik tunai, dan di beberapa negara untuk naik transportasi umum dengan tap contactless. Sebelum berangkat, pastikan transaksi luar negeri sudah aktif di aplikasi bank dan tanyakan biaya konversi serta biaya tarik tunai.",
    paragraphs: [
      "Logo Visa atau Mastercard menandakan kartu bisa diproses di jaringan internasional. Namun banyak bank Indonesia menonaktifkan transaksi luar negeri atau online secara bawaan untuk keamanan, sehingga kartu perlu diaktifkan dulu.",
      "Simbol gelombang contactless di kartu menandakan kartu bisa ditempel. Di kota seperti Singapura dan beberapa jalur kereta bandara, kartu contactless bisa langsung dipakai sebagai tiket transportasi.",
      "Bawa dua kartu dari bank atau jaringan berbeda. Bila satu kartu ditolak, kamu masih punya cadangan tanpa perlu menelepon bank dari luar negeri.",
      "Biaya kartu di luar negeri biasanya terdiri dari beberapa komponen: kurs konversi jaringan kartu, biaya transaksi luar negeri dari bank, dan untuk tarik tunai, biaya bank penerbit ditambah kemungkinan biaya dari pemilik ATM di negara tujuan. Satu transaksi kecil bisa terasa mahal bila dihitung biaya tetapnya, jadi tarik tunai dalam jumlah yang wajar sekaligus daripada sering.",
      "Saat membayar di mesin EDC atau ATM, kadang muncul pilihan membayar dalam Rupiah atau mata uang lokal. Ini disebut dynamic currency conversion. Memilih mata uang lokal umumnya memberi kurs yang lebih jelas, karena konversi dilakukan oleh jaringan kartu dan bank, bukan oleh pedagang. Baca layar dengan teliti sebelum menekan tombol.",
      "Untuk transportasi, beberapa kota menerima tap kartu contactless langsung di gerbang. Pastikan memakai kartu yang sama untuk tap masuk dan keluar, karena sistem menghitung tarif berdasarkan pasangan tap. Bila menyimpan beberapa kartu dalam satu dompet, keluarkan satu kartu saja agar pembaca tidak memilih kartu yang salah.",
      "Simpan nomor darurat bank di catatan offline, bukan hanya di aplikasi. Bila kartu hilang, blokir segera lewat aplikasi bank lalu gunakan kartu cadangan. Jangan menyimpan PIN bersama kartu, dan gunakan ATM di dalam bank atau pusat perbelanjaan yang ramai.",
    ],
    steps: [
      {
        title: "Aktifkan transaksi luar negeri",
        body: "Cek menu pengaturan kartu di aplikasi bank, lalu aktifkan transaksi internasional atau luar negeri untuk periode perjalanan.",
      },
      {
        title: "Tanyakan biayanya",
        body: "Tanyakan biaya konversi mata uang, biaya tarik tunai di ATM luar negeri, dan batas transaksi harian.",
      },
      {
        title: "Pastikan OTP bisa diterima",
        body: "Transaksi online bisa meminta OTP lewat SMS. Biarkan nomor Indonesia aktif di slot SIM lain saat memakai eSIM data.",
      },
      {
        title: "Pilih mata uang lokal",
        body: "Saat ditawari konversi ke Rupiah di mesin pembayaran, pilih mata uang lokal agar kurs lebih transparan.",
      },
      {
        title: "Siapkan kartu cadangan",
        body: "Simpan kartu kedua di tas terpisah dan catat nomor darurat bank secara offline.",
      },
    ],
    faqs: [
      {
        question: "Apakah kartu GPN tanpa logo Visa/Mastercard bisa dipakai di luar negeri?",
        answer:
          "Umumnya tidak, karena GPN adalah jaringan domestik. Untuk luar negeri, gunakan kartu yang berlogo jaringan internasional.",
      },
      {
        question: "Kenapa kartu ditolak padahal saldo cukup?",
        answer:
          "Penyebab umum adalah transaksi luar negeri belum aktif, batas harian tercapai, atau sistem bank memblokir sementara karena transaksi dianggap tidak biasa. Hubungi bank lewat aplikasi atau WhatsApp resminya.",
      },
      {
        question: "Apa yang dimaksud dynamic currency conversion saat membayar di luar negeri?",
        answer:
          "Itu pilihan membayar dalam Rupiah atau mata uang lokal di mesin pembayaran. Memilih mata uang lokal umumnya memberi kurs lebih jelas karena konversi dilakukan jaringan kartu dan bank, bukan pedagang.",
      },
    ],
    keywords: ["kartu atm berlogo visa", "kartu debit luar negeri", "tap kartu visa transportasi"],
    sources: [
      { label: "Visa Indonesia — Tips bepergian", url: "https://www.visa.co.id/" },
      { label: "Mastercard Indonesia", url: "https://www.mastercard.co.id/" },
    ],
    relatedDestinations: [{ code: "sg", label: "Lihat paket eSIM Singapura" }],
    relatedLinks: [
      { guide: "cara-naik-mrt-singapura-kartu-contactless-ez-link", label: "Biaya MRT Singapura" },
      {
        guide: "cara-menerima-otp-dan-whatsapp-saat-di-luar-negeri",
        label: "Terima OTP di luar negeri",
      },
    ],
  },
  {
    slug: "easycard-taiwan-cara-beli-dan-pakai",
    title: "EasyCard Taiwan: Cara Beli, Top Up, dan Pakai dari Bandara Taoyuan",
    description:
      "Panduan EasyCard Taiwan untuk turis Indonesia: tempat membeli di Bandara Taoyuan, cara top up, dipakai untuk Airport MRT, metro Taipei, bus, dan minimarket.",
    eyebrow: "TRANSPORTASI TAIWAN",
    heading: "EasyCard Taiwan: satu kartu untuk MRT, bus, dan belanja kecil",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "6 menit baca",
    image: "/assets/guides/taoyuan-airport-mrt.jpg",
    imageAlt: "Ilustrasi kereta melintas di jalur layang Taiwan saat matahari terbit",
    summary:
      "EasyCard adalah kartu transportasi isi ulang di Taiwan yang bisa dipakai untuk Taoyuan Airport MRT, Taipei Metro, bus, dan pembayaran di banyak minimarket. Kartu bisa dibeli dan diisi ulang di bandara, stasiun MRT, atau minimarket. Isi secukupnya, karena saldo tidak selalu mudah dikembalikan dalam bentuk tunai.",
    paragraphs: [
      "Setibanya di Bandara Taoyuan, kamu bisa membeli EasyCard di stasiun Airport MRT atau minimarket di terminal. Kartu yang sama langsung dipakai untuk kereta ke Taipei Main Station.",
      "Di dalam kota, EasyCard menghemat waktu antre tiket karena cukup ditempel di gerbang MRT dan pembaca kartu bus. Banyak minimarket juga menerima pembayaran dengan EasyCard dan menyediakan top up di kasir.",
      "Selain EasyCard ada iPASS yang fungsinya mirip. Untuk wisatawan, cukup pilih salah satu dan pastikan logonya tersedia di tempat yang akan sering kamu pakai.",
      "Dari Bandara Taoyuan, Airport MRT memiliki layanan ekspres dan komuter. Layanan ekspres berhenti di lebih sedikit stasiun sehingga lebih cepat ke Taipei Main Station. Bila hotelmu dekat stasiun antara, layanan komuter bisa lebih praktis. Kedua layanan menerima EasyCard di gerbang.",
      "Di Taipei, MRT adalah cara paling mudah berkeliling. Jalurnya diberi warna dan nomor stasiun, dan petunjuk tersedia dalam bahasa Inggris. Dengan EasyCard kamu cukup tap tanpa memikirkan tiket untuk setiap perjalanan, sehingga lebih leluasa mampir ke beberapa tempat dalam satu hari.",
      "Untuk perjalanan ke luar Taipei, misalnya ke Jiufen atau Tamsui, bus dan kereta lokal juga banyak yang menerima EasyCard. Untuk kereta jarak jauh seperti High Speed Rail, cek ketentuan pembayaran terlebih dahulu karena biasanya memakai tiket terpisah dengan kursi.",
      "Di akhir perjalanan, sisakan sedikit saldo untuk perjalanan kembali ke bandara. Simpan kartu bila ada rencana kembali ke Taiwan, atau tanyakan proses pengembalian saldo di loket bila tidak akan dipakai lagi. Ketentuan pengembalian dapat berubah, jadi cek di situs resmi EasyCard.",
    ],
    steps: [
      {
        title: "Beli di bandara",
        body: "Cari loket atau mesin di stasiun Airport MRT, atau minimarket di area kedatangan Terminal 1 dan 2.",
      },
      {
        title: "Isi saldo secukupnya",
        body: "Perkirakan perjalanan harian. Top up bisa dilakukan lagi di mesin stasiun atau kasir minimarket.",
      },
      {
        title: "Tap masuk dan keluar",
        body: "Tempel kartu saat masuk dan keluar gerbang MRT. Untuk bus, ikuti petunjuk tap di dalam bus.",
      },
      {
        title: "Pilih layanan Airport MRT",
        body: "Gunakan layanan ekspres ke Taipei Main Station, atau komuter bila hotel dekat stasiun antara.",
      },
      {
        title: "Sisakan saldo pulang",
        body: "Pastikan saldo cukup untuk Airport MRT di hari kepulangan agar tidak perlu antre top up.",
      },
    ],
    faqs: [
      {
        question: "Apakah EasyCard bisa dipakai di Taoyuan Airport MRT?",
        answer:
          "Bisa. EasyCard diterima di gerbang Taoyuan Airport MRT menuju Taipei Main Station.",
      },
      {
        question: "Apa beda EasyCard dan iPASS?",
        answer:
          "Keduanya kartu stored-value dengan fungsi serupa untuk transportasi dan belanja kecil. Pilih salah satu saja.",
      },
      {
        question: "Di mana saja EasyCard bisa diisi ulang?",
        answer:
          "Top up bisa dilakukan di mesin stasiun MRT dan kasir minimarket yang memasang logo EasyCard. Isi secukupnya, lalu sisakan saldo untuk perjalanan kembali ke bandara.",
      },
    ],
    keywords: ["easycard taiwan", "mrt taoyuan airport", "kartu transportasi taiwan"],
    sources: [
      { label: "EasyCard Corporation", url: "https://www.easycard.com.tw/en/" },
      { label: "Taoyuan Airport MRT", url: "https://www.tymetro.com.tw/tymetro-new/en/" },
    ],
    relatedDestinations: [{ code: "tw", label: "Lihat paket eSIM Taiwan" }],
    relatedLinks: [
      {
        guide: "taoyuan-airport-ke-taipei-main-station-mrt",
        label: "Taoyuan ke Taipei dengan MRT",
      },
      { template: "travo-taiwan-5-hari-taipei-dan-sekitarnya", label: "Pakai template Taiwan" },
    ],
  },
  {
    slug: "apa-itu-djiwa-travel",
    title: "Apa Itu Djiwa Travel? eSIM, Agenda Perjalanan, dan Titip Belanja",
    description:
      "Djiwa Travel adalah layanan perjalanan untuk traveler Indonesia: eSIM internasional dibayar Rupiah, Agenda dan template itinerary Travo, Titip Belanja, Kirim Barang, serta panduan perjalanan.",
    eyebrow: "TENTANG KAMI",
    heading: "Djiwa Travel: satu tempat untuk internet, rencana, dan belanja perjalanan",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/pilih-kuota-traveling.jpg",
    imageAlt: "Ilustrasi traveler merencanakan rute perjalanan sambil memeriksa ponsel",
    summary:
      "Djiwa Travel (djiwatravel.com) adalah layanan perjalanan untuk traveler Indonesia. Fitur utamanya: eSIM internasional untuk lebih dari 100 tujuan yang dibayar dalam Rupiah lewat QRIS atau virtual account, Agenda perjalanan dengan template itinerary Travo, Titip Belanja dari luar negeri, Kirim Barang, dan panduan perjalanan gratis.",
    paragraphs: [
      "Djiwa Travel berawal dari kebutuhan sederhana: internet yang langsung menyala saat mendarat, tanpa antre SIM card di bandara. eSIM dibeli dari ponsel, dibayar dalam Rupiah, lalu dipasang sebelum berangkat.",
      "Di luar eSIM, Agenda membantu menyusun rencana per hari beserta anggaran. Template Travo menyediakan itinerary siap salin untuk tujuan populer seperti Jepang, Korea Selatan, Thailand, dan Singapura.",
      "Titip Belanja menghubungkan pembeli dengan shopper yang sedang berada di luar negeri, sedangkan Kirim Barang membantu pengiriman antarnegara. Semua panduan di /panduan dapat dibaca gratis tanpa akun.",
      "Semua harga eSIM ditampilkan dalam Rupiah, sehingga kamu tidak perlu memikirkan kurs atau kartu kredit internasional. Setelah pembayaran terkonfirmasi, detail pemasangan eSIM bisa dibuka di halaman My eSIM, lengkap dengan panduan pemasangan untuk iPhone dan Android.",
      "Agenda perjalanan memudahkan menyusun rencana per hari: jam, lokasi, kategori kegiatan, dan anggaran. Agenda bisa dibagikan ke teman satu rombongan, dan template Travo dari tim Djiwa Travel bisa disalin lalu disesuaikan dengan tanggal dan gaya perjalananmu sendiri.",
      "Titip Belanja dibuat untuk orang yang ingin membeli barang dari luar negeri lewat shopper yang sedang bepergian, misalnya tas, kosmetik, atau oleh-oleh dari Jepang. Panduan di Djiwa Travel juga membahas aturan bea cukai dan tax refund agar belanja tetap aman dan jelas biayanya.",
      "Panduan perjalanan ditulis untuk pertanyaan praktis yang sering muncul: cara dari bandara ke kota, kartu transportasi, cara memilih kuota, dan internet saat umrah. Setiap panduan menyertakan sumber resmi supaya kamu bisa memeriksa informasi terbaru langsung ke penyedia layanannya.",
    ],
    steps: [
      {
        title: "Cari eSIM tujuan",
        body: "Buka katalog, ketik negara tujuan, lalu bandingkan kuota dan masa aktif.",
      },
      {
        title: "Susun agenda",
        body: "Buat Agenda baru atau salin template Travo, lalu sesuaikan dengan tanggal perjalananmu.",
      },
      {
        title: "Baca panduan",
        body: "Panduan transportasi bandara, kartu transit, dan internet tersedia per negara.",
      },
      {
        title: "Cek pesanan",
        body: "Lihat status pesanan eSIM dan detail pemasangan di halaman My eSIM setelah masuk.",
      },
      {
        title: "Hubungi dukungan",
        body: "Bila ada kendala pemasangan atau pembayaran, buka halaman dukungan dari menu akun.",
      },
    ],
    faqs: [
      {
        question: "Apakah Djiwa Travel sama dengan Villa Djiwa atau Djiwa Djawa?",
        answer:
          "Bukan. Djiwa Travel (djiwatravel.com) adalah layanan eSIM dan perencanaan perjalanan, tidak terkait dengan penginapan atau usaha lain yang memakai nama serupa.",
      },
      {
        question: "Bagaimana cara membayar di Djiwa Travel?",
        answer: "Pembayaran dalam Rupiah lewat QRIS atau virtual account bank.",
      },
      {
        question: "Apakah perlu akun untuk memakai Djiwa Travel?",
        answer:
          "Panduan dan katalog bisa dibuka tanpa akun. Untuk membeli eSIM, menyimpan agenda, atau menyalin template, kamu perlu masuk.",
      },
    ],
    keywords: ["djiwa travel", "djiwa", "djiwatravel", "esim djiwa travel"],
    sources: [{ label: "Djiwa Travel", url: "https://djiwatravel.com/" }],
    relatedDestinations: [{ code: "asia", label: "Lihat paket eSIM Asia" }],
    relatedLinks: [
      { to: "/catalog", label: "Buka katalog eSIM" },
      { to: "/template", label: "Template itinerary Travo" },
      { to: "/titip-belanja", label: "Titip Belanja" },
    ],
  },
  {
    slug: "internet-di-china-untuk-turis",
    title: "Internet di China untuk Turis: eSIM, WhatsApp, Google, dan Aplikasi Lokal",
    description:
      "Persiapan internet ke China daratan: kenapa WhatsApp dan Google bisa tidak terbuka di jaringan lokal, cara kerja eSIM roaming, dan aplikasi lokal yang perlu dipasang sebelum berangkat.",
    eyebrow: "ESIM CHINA",
    heading: "Internet di China: siapkan eSIM dan aplikasi sebelum berangkat",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "7 menit baca",
    image: "/assets/guides/esim-vs-roaming.jpg",
    imageAlt: "Ilustrasi perbandingan eSIM dan roaming di ponsel traveler",
    summary:
      "Di China daratan, banyak layanan seperti Google, WhatsApp, dan Instagram tidak dapat diakses lewat jaringan lokal. eSIM roaming internasional umumnya merutekan data lewat operator di luar China sehingga layanan tersebut biasanya tetap bisa dipakai. Pasang juga aplikasi lokal untuk peta, pembayaran, dan transportasi sebelum berangkat, dan cek detail paket sebelum membeli.",
    paragraphs: [
      "WiFi hotel dan SIM card lokal di China daratan mengikuti pembatasan internet setempat, sehingga aplikasi yang biasa dipakai di Indonesia bisa tidak terbuka. Ini sering baru disadari setelah mendarat.",
      "Paket eSIM roaming internasional bekerja dengan merutekan data melalui jaringan mitra. Pada banyak paket, rute ini membuat aplikasi luar tetap bisa dipakai, tetapi tidak ada jaminan untuk semua layanan. Baca keterangan paket dan coba aplikasi penting segera setelah tiba.",
      "Hong Kong dan Makau memiliki aturan internet yang berbeda dari China daratan. Bila rute perjalananmu melewati beberapa wilayah, pastikan paket mencakup semuanya.",
      "Pembayaran di China daratan sangat bergantung pada dompet digital. Banyak toko kecil, restoran, dan transportasi lebih nyaman dibayar lewat aplikasi. Beberapa aplikasi pembayaran besar sudah mendukung kartu asing untuk turis, tetapi proses verifikasinya bisa memakan waktu, jadi daftar dan uji sebelum berangkat. Tetap bawa sedikit uang tunai sebagai cadangan.",
      "Untuk navigasi, peta global bisa kurang akurat atau tidak lengkap di China. Aplikasi peta lokal biasanya lebih tepat untuk alamat, transportasi umum, dan jam buka. Simpan alamat hotel dalam aksara Mandarin agar mudah ditunjukkan ke sopir taksi.",
      "Jangan mengandalkan WiFi hotel untuk aplikasi yang biasa dipakai di Indonesia. Bila eSIM menjadi satu-satunya jalur ke layanan tersebut, pilih kuota yang cukup longgar dan hindari membagikan hotspot ke banyak perangkat tanpa perhitungan. Unduh juga musik, film, dan dokumen penting sebelum berangkat.",
      "Bila bepergian dengan rombongan atau orang tua, tentukan satu aplikasi komunikasi cadangan dan titik temu bila sinyal hilang. Catat juga nomor kedutaan atau konsulat Indonesia dan kontak hotel secara offline.",
    ],
    steps: [
      {
        title: "Pasang aplikasi lokal",
        body: "Unduh aplikasi peta, transportasi, dan pembayaran yang umum dipakai di China selagi masih di Indonesia.",
      },
      {
        title: "Simpan dokumen offline",
        body: "Simpan tiket, alamat hotel dalam aksara Mandarin, dan kontak darurat dalam bentuk file offline.",
      },
      {
        title: "Uji setelah mendarat",
        body: "Nyalakan eSIM, lalu uji pesan, peta, dan email sebelum meninggalkan bandara.",
      },
      {
        title: "Daftarkan pembayaran digital",
        body: "Pasang aplikasi pembayaran yang mendukung kartu asing dan selesaikan verifikasi sebelum berangkat.",
      },
      {
        title: "Tentukan komunikasi cadangan",
        body: "Sepakati titik temu dan aplikasi cadangan dengan rombongan bila salah satu layanan tidak terbuka.",
      },
    ],
    faqs: [
      {
        question: "Apakah WhatsApp bisa dipakai di China?",
        answer:
          "Lewat jaringan lokal biasanya tidak. Dengan eSIM roaming internasional sering kali bisa, tetapi tetap siapkan cara komunikasi cadangan.",
      },
      {
        question: "Apakah eSIM China juga berlaku di Hong Kong?",
        answer:
          "Tergantung paket. Hong Kong dan Makau sering dihitung terpisah, jadi cek daftar wilayah di halaman paket.",
      },
      {
        question: "Aplikasi apa yang sebaiknya dipasang sebelum berangkat ke China?",
        answer:
          "Pasang aplikasi lokal untuk peta, transportasi, dan pembayaran selagi masih di Indonesia. Simpan juga alamat hotel dalam aksara Mandarin agar mudah ditunjukkan ke sopir taksi.",
      },
    ],
    keywords: ["internet di china", "esim china", "whatsapp di china", "esim tiongkok"],
    sources: [
      {
        label: "Travel China Guide — Internet Access",
        url: "https://www.travelchinaguide.com/essential/internet.htm",
      },
    ],
    relatedDestinations: [
      { code: "cn", label: "Lihat paket eSIM China" },
      { code: "hk", label: "Lihat paket eSIM Hong Kong" },
    ],
    relatedLinks: [
      {
        guide: "cara-menerima-otp-dan-whatsapp-saat-di-luar-negeri",
        label: "OTP dan WhatsApp di luar negeri",
      },
      { guide: "keamanan-data-wifi-publik-saat-traveling", label: "Aman memakai WiFi publik" },
    ],
  },
  {
    slug: "batas-barang-bawaan-luar-negeri-bea-cukai",
    title: "Batas Barang Bawaan dari Luar Negeri ke Indonesia: Aturan Bea Cukai",
    description:
      "Aturan bea cukai untuk barang bawaan penumpang dari luar negeri: batas pembebasan USD 500 per orang, cara mengisi e-CD, barang yang dibatasi, dan cara menghitung bea bila melebihi batas.",
    eyebrow: "BEA CUKAI",
    heading: "Pulang dari luar negeri: cek batas barang bawaan sebelum belanja",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "7 menit baca",
    image: "/assets/guides/oleh-oleh-jepang.jpg",
    imageAlt: "Ilustrasi oleh-oleh dan tas belanja yang disiapkan sebelum pulang",
    summary:
      "Barang pribadi penumpang dari luar negeri dibebaskan bea masuk sampai nilai USD 500 per orang per kedatangan. Nilai di atasnya dikenakan bea masuk dan pajak atas selisihnya. Isi deklarasi elektronik e-CD sebelum mendarat, simpan struk belanja, dan cek daftar barang larangan atau pembatasan di situs resmi Bea Cukai.",
    paragraphs: [
      "Batas USD 500 berlaku per orang, bukan per keluarga yang digabung begitu saja. Nilai dihitung dari harga barang, jadi struk belanja membantu petugas menilai dengan cepat.",
      "Beberapa barang memiliki aturan khusus terlepas dari nilainya, misalnya obat dalam jumlah besar, tumbuhan, hewan, makanan tertentu, serta ponsel yang perlu didaftarkan IMEI-nya agar bisa memakai jaringan seluler Indonesia.",
      "Bila belanja dalam jumlah banyak untuk dijual kembali, barang tersebut tidak lagi dianggap barang pribadi. Untuk kebutuhan seperti itu, pertimbangkan jalur pengiriman resmi.",
      "Cara menghitungnya: bila total nilai barang pribadi melebihi USD 500, pembebasan diberikan untuk USD 500 pertama, lalu bea masuk dan pajak dihitung dari selisihnya. Tarif dan komponen pajaknya mengikuti ketentuan yang berlaku dan dapat berubah, jadi gunakan informasi resmi Bea Cukai untuk perhitungan terbaru.",
      "Barang yang dibawa harus wajar untuk keperluan pribadi. Puluhan barang yang sama, misalnya banyak tas dengan model identik, bisa dianggap bukan barang pribadi. Untuk belanja titipan dalam jumlah besar, jalur pengiriman atau impor resmi lebih aman dibanding memasukkan semuanya ke koper.",
      "Beberapa kategori memerlukan perhatian khusus. Obat-obatan sebaiknya dibawa sesuai kebutuhan pribadi dengan resep atau keterangan dokter. Produk hewan, tumbuhan, benih, dan buah segar berhubungan dengan karantina. Uang tunai dalam jumlah tertentu wajib dilaporkan. Barang larangan seperti narkotika dan senjata tentu tidak boleh dibawa.",
      "Untuk ponsel dan tablet, pendaftaran IMEI berkaitan dengan penggunaan jaringan seluler di Indonesia. Perangkat yang tidak didaftarkan bisa tetap memakai WiFi, tetapi tidak dapat memakai sinyal operator Indonesia setelah masa tertentu. Cek ketentuan dan batas jumlah perangkat di situs resmi Bea Cukai.",
    ],
    steps: [
      {
        title: "Isi e-CD",
        body: "Isi Electronic Customs Declaration paling cepat beberapa hari sebelum tiba, lalu simpan kode QR-nya.",
      },
      {
        title: "Simpan struk",
        body: "Kumpulkan struk barang bernilai besar di satu amplop atau foto di ponsel.",
      },
      {
        title: "Daftarkan IMEI bila perlu",
        body: "Ponsel atau tablet yang dibeli di luar negeri dan akan dipakai dengan SIM Indonesia perlu didaftarkan IMEI-nya sesuai ketentuan.",
      },
      {
        title: "Pisahkan barang titipan",
        body: "Bila membawa titipan, catat pemilik dan nilainya. Jumlah besar sebaiknya dikirim lewat jalur resmi.",
      },
      {
        title: "Laporkan bila ragu",
        body: "Bila tidak yakin, gunakan jalur merah atau tanyakan petugas. Melapor lebih aman daripada barang ditahan.",
      },
    ],
    faqs: [
      {
        question: "Berapa batas bebas bea barang bawaan dari luar negeri?",
        answer:
          "USD 500 per orang per kedatangan untuk barang pribadi penumpang. Kelebihannya dikenakan bea masuk dan pajak.",
      },
      {
        question: "Apakah oleh-oleh makanan boleh dibawa?",
        answer:
          "Banyak makanan kemasan boleh dibawa, tetapi produk hewani dan tumbuhan tertentu dapat dibatasi karantina. Cek daftar terbaru sebelum membeli.",
      },
      {
        question: "Kapan sebaiknya mengisi deklarasi e-CD?",
        answer:
          "Isi Electronic Customs Declaration paling cepat beberapa hari sebelum tiba, lalu simpan kode QR-nya. Simpan juga struk belanja bernilai besar untuk mempercepat pemeriksaan.",
      },
    ],
    keywords: [
      "batas barang bawaan luar negeri",
      "bea cukai usd 500",
      "e-cd bea cukai",
      "aturan oleh-oleh luar negeri",
    ],
    sources: [
      {
        label: "Bea Cukai — Barang Bawaan Penumpang",
        url: "https://www.beacukai.go.id/barang-bawaan-penumpang.html",
      },
      { label: "e-CD Bea Cukai", url: "https://ecd.beacukai.go.id/" },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      { guide: "oleh-oleh-jepang-boleh-dibawa-ke-indonesia", label: "Oleh-oleh dari Jepang" },
      { guide: "tax-refund-jepang-2026", label: "Tax refund Jepang 2026" },
      { to: "/titip-belanja", label: "Titip Belanja" },
    ],
  },
  {
    slug: "octopus-card-hong-kong-cara-pakai",
    title: "Octopus Card Hong Kong: Cara Beli, Top Up, dan Alternatif Kartu Bank",
    description:
      "Panduan Octopus Card untuk turis Indonesia di Hong Kong: tempat membeli di bandara, top up, dipakai di MTR, bus, ferry, dan minimarket, serta kapan kartu bank contactless cukup.",
    eyebrow: "TRANSPORTASI HONG KONG",
    heading: "Octopus Card Hong Kong: satu kartu untuk MTR, bus, dan ferry",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "6 menit baca",
    image: "/assets/guides/hong-kong-airport-express.jpg",
    imageAlt: "Ilustrasi traveler dengan koper di peron kereta Hong Kong",
    summary:
      "Octopus adalah kartu isi ulang Hong Kong untuk MTR, bus, tram, ferry, dan pembayaran di banyak toko. Turis bisa membelinya di Bandara Hong Kong dan stasiun MTR, lalu top up di stasiun atau minimarket. Sebagian gerbang MTR juga menerima kartu bank contactless, tetapi Octopus tetap lebih luas diterima di bus dan toko kecil.",
    paragraphs: [
      "Setibanya di Bandara Hong Kong, kamu bisa membeli Octopus di loket layanan pelanggan Airport Express atau toko di area kedatangan, lalu langsung memakainya untuk kereta atau bus ke kota.",
      "Octopus diterima di hampir semua transportasi umum dan banyak minimarket, kedai, serta mesin penjual otomatis. Ini memudahkan bila kamu tidak ingin menyimpan banyak uang tunai.",
      "Ketentuan deposit, saldo minimum, dan pengembalian kartu dapat berubah. Cek situs resmi Octopus untuk detail terbaru sebelum membeli.",
      "Dari bandara ke kota, Airport Express adalah pilihan cepat menuju Kowloon dan Hong Kong Station. Bus bandara lebih hemat dan cocok bila hotelmu dekat rute bus tertentu. Keduanya bisa dibayar dengan Octopus, sehingga kamu tidak perlu menukar uang kecil saat baru tiba.",
      "Di dalam kota, Octopus memudahkan berpindah moda: MTR untuk jarak jauh, tram di Pulau Hong Kong untuk perjalanan santai, dan Star Ferry untuk menyeberang Victoria Harbour. Tarif dipotong otomatis sesuai moda dan jarak.",
      "Selain transportasi, Octopus diterima di banyak minimarket, kedai makanan, dan mesin penjual otomatis. Ini membantu bila kamu ingin membeli minum atau camilan tanpa mengeluarkan kartu bank berkali-kali.",
      "Bila rute juga ke Makau atau Shenzhen, ingat bahwa sistem pembayaran di sana berbeda. Siapkan metode pembayaran yang sesuai dan pastikan paket eSIM mencakup semua wilayah yang dikunjungi.",
    ],
    steps: [
      {
        title: "Beli di bandara",
        body: "Cari loket Airport Express atau toko di area kedatangan yang menjual Octopus.",
      },
      {
        title: "Top up di stasiun atau toko",
        body: "Isi ulang di mesin stasiun MTR atau kasir minimarket yang memasang logo Octopus.",
      },
      {
        title: "Kembalikan bila perlu",
        body: "Bila tidak akan kembali ke Hong Kong, tanyakan proses pengembalian kartu dan saldo di loket MTR.",
      },
      {
        title: "Cek saldo",
        body: "Saldo terlihat di layar gerbang MTR setelah tap, atau di mesin top up stasiun.",
      },
      {
        title: "Siapkan perjalanan lintas wilayah",
        body: "Bila ke Makau atau China daratan, siapkan metode pembayaran dan cakupan eSIM terpisah.",
      },
    ],
    faqs: [
      {
        question: "Apakah perlu Octopus kalau sudah punya kartu Visa contactless?",
        answer:
          "Untuk MTR sebagian gerbang menerima kartu bank, tetapi Octopus lebih luas diterima di bus, ferry, dan toko kecil. Untuk perjalanan beberapa hari, Octopus tetap praktis.",
      },
      {
        question: "Apakah Octopus bisa dipakai untuk Airport Express?",
        answer: "Bisa, Octopus diterima di Airport Express.",
      },
      {
        question: "Bagaimana cara mengetahui sisa saldo Octopus?",
        answer:
          "Saldo terlihat di layar gerbang MTR setelah tap, atau bisa dicek di mesin top up di stasiun. Isi ulang di mesin stasiun atau kasir minimarket yang memasang logo Octopus.",
      },
    ],
    keywords: ["octopus card hong kong", "kartu transportasi hong kong", "cara top up octopus"],
    sources: [
      { label: "Octopus — Tourist", url: "https://www.octopus.com.hk/en/consumer/index.html" },
      {
        label: "MTR — Airport Express",
        url: "https://www.mtr.com.hk/en/customer/services/airport_express.html",
      },
    ],
    relatedDestinations: [{ code: "hk", label: "Lihat paket eSIM Hong Kong" }],
    relatedLinks: [
      {
        guide: "bandara-hong-kong-ke-kota-airport-express-atau-bus",
        label: "Bandara Hong Kong ke kota",
      },
      { template: "travo-hong-kong-4-hari-kota-dan-pulau", label: "Pakai template Hong Kong" },
    ],
  },
  {
    slug: "esim-eropa-satu-paket-banyak-negara",
    title: "eSIM Eropa: Satu Paket untuk Banyak Negara Schengen",
    description:
      "Cara memilih eSIM Eropa untuk liburan ke beberapa negara: cek daftar negara, kuota untuk perjalanan lintas kota, masa aktif, dan tips saat berpindah negara dengan kereta.",
    eyebrow: "ESIM EROPA",
    heading: "eSIM Eropa: internet tetap jalan saat pindah negara",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "6 menit baca",
    image: "/assets/guides/cek-kompatibilitas-esim.jpg",
    imageAlt: "Ilustrasi traveler memeriksa pengaturan eSIM di ponsel",
    summary:
      "Untuk liburan ke beberapa negara Eropa, eSIM regional Eropa biasanya lebih praktis daripada membeli SIM di setiap negara. Pastikan semua negara di rute tercantum di paket, pilih kuota sesuai total hari, dan aktifkan data roaming untuk eSIM itu. Saat menyeberang perbatasan, ponsel biasanya otomatis berpindah ke jaringan mitra.",
    paragraphs: [
      "Rute Eropa sering melewati tiga sampai lima negara dalam satu perjalanan. Dengan eSIM regional, kamu tidak perlu mencari toko SIM di setiap kota dan nomor Indonesia tetap aktif untuk OTP.",
      "Tidak semua paket Eropa mencakup negara yang sama. Swiss, Turki, dan beberapa negara Balkan kadang tidak termasuk, jadi cocokkan daftar negara dengan rute sebelum membeli.",
      "Di kereta antarnegara, sinyal bisa hilang sebentar saat melewati terowongan atau perbatasan. Unduh peta offline dan tiket ke ponsel sebelum berangkat dari stasiun.",
      "Kuota untuk Eropa sering lebih boros dari perkiraan karena banyak kegiatan bergantung pada ponsel: tiket kereta digital, reservasi museum, peta di kota lama yang berliku, dan penerjemah menu. Untuk perjalanan 7 sampai 10 hari dengan banyak perpindahan kota, siapkan cadangan kuota yang cukup.",
      "Pilih masa aktif yang menutup seluruh perjalanan, termasuk hari terbang dari Indonesia dan hari kembali. Penerbangan ke Eropa sering transit di Timur Tengah atau Asia, sehingga periksa apakah kamu juga butuh internet di negara transit.",
      "Beberapa negara memakai frekuensi jaringan yang berbeda di daerah pedesaan atau pegunungan. Di area wisata alam, sinyal bisa lebih lemah dibanding di kota. Simpan tiket, alamat penginapan, dan peta offline untuk jaga-jaga.",
      "Bila bepergian bersama keluarga, pertimbangkan satu eSIM per orang daripada berbagi hotspot dari satu ponsel. Rombongan sering berpencar di stasiun atau museum, dan setiap orang tetap perlu peta serta pesan sendiri.",
    ],
    steps: [
      {
        title: "Cocokkan daftar negara",
        body: "Tulis semua negara di rute, termasuk transit, lalu cocokkan dengan cakupan paket.",
      },
      {
        title: "Hitung kuota",
        body: "Perjalanan lintas kota banyak memakai peta dan tiket digital. Pilih kuota dengan cadangan untuk hari terakhir.",
      },
      {
        title: "Aktifkan data roaming",
        body: "Setelah tiba, pilih eSIM Eropa sebagai data seluler dan nyalakan data roaming untuk eSIM tersebut.",
      },
      {
        title: "Unduh tiket dan peta offline",
        body: "Simpan tiket kereta, reservasi, dan peta kota di ponsel sebelum berangkat dari stasiun.",
      },
      {
        title: "Cek kebutuhan transit",
        body: "Bila transit di luar Eropa, pastikan ada internet atau WiFi bandara untuk koordinasi.",
      },
    ],
    faqs: [
      {
        question: "Apakah eSIM Eropa berlaku di Swiss?",
        answer:
          "Tergantung paket. Swiss bukan anggota Uni Eropa sehingga tidak selalu tercakup. Cek daftar negara di halaman paket.",
      },
      {
        question: "Apakah eSIM Eropa bisa dipakai di Turki?",
        answer:
          "Banyak paket Eropa tidak mencakup Turki. Bila Turki ada di rute, cek cakupan paket atau gunakan paket Turki terpisah.",
      },
      {
        question: "Bagaimana persiapan internet saat menyeberang perbatasan dengan kereta?",
        answer:
          "Unduh peta offline, tiket kereta, dan reservasi ke ponsel sebelum berangkat dari stasiun, karena sinyal bisa hilang sebentar di terowongan atau perbatasan. Pastikan juga data roaming untuk eSIM Eropa tetap menyala.",
      },
    ],
    keywords: ["esim eropa", "esim schengen", "internet liburan eropa"],
    sources: [
      {
        label: "Komisi Eropa — Roaming di UE",
        url: "https://digital-strategy.ec.europa.eu/en/policies/roaming",
      },
    ],
    relatedDestinations: [{ code: "eu", label: "Lihat paket eSIM Eropa" }],
    relatedLinks: [
      { template: "travo-italia-7-hari-roma-florence-venesia", label: "Pakai template Italia" },
      { guide: "esim-traveling-cara-kerja-harga-cara-beli", label: "Cara kerja eSIM traveling" },
    ],
  },
];
