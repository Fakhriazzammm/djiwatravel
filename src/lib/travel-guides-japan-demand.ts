import type { TravelGuide } from "./travel-guides";

/**
 * Ten guides for the 2026-12-25 batch, chosen from measurable demand around Japan travel:
 * airport transit (Narita and Haneda), customs and shipping, eSIM quota and comparison,
 * the end-to-end purchase flow, flight-schedule selection, and winter preparation.
 *
 * Every source is an official airport, transport, government, payment, or platform page.
 * The copy is written in plain Indonesian, without prices, vendor brands, or stale figures.
 */
const DATE = "2026-12-25";

export const japanDemandGuides: readonly TravelGuide[] = [
  {
    slug: "narita-ke-tokyo-kereta-bus-dan-taksi",
    howTo: true,
    title: "Narita ke Tokyo: Kereta, Bus, dan Taksi",
    description:
      "Pilih transportasi dari Narita ke Tokyo dengan sadar: kereta ekspres, bus limusin, atau taksi. Bandingkan waktu tempuh, ruang koper, dan waktu tunggu sebelum mendarat.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Cara memilih kereta, bus, atau taksi dari Narita ke Tokyo",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/narita-ke-tokyo-kereta-bus-dan-taksi.jpg",
    imageAlt: "Traveler menarik koper menuju peron kereta bandara Narita setelah mendarat",
    summary:
      "Narita berada jauh di luar pusat Tokyo, jadi pilihan transportasi ke kota sangat menentukan hari pertamamu. Kereta ekspres bandara paling cepat menuju stasiun besar, bus limusin nyaman untuk koper besar, dan taksi cocok saat tiba tengah malam. Bandingkan waktu, perpindahan, dan tarif yang berlaku, lalu siapkan eSIM agar langsung online saat mendarat.",
    paragraphs: [
      "Narita terletak jauh di luar pusat Tokyo, jadi cara kamu berpindah dari bandara ke kota menentukan seberapa lelah hari pertama. Ada tiga pilihan utama: kereta ekspres bandara, bus limusin, dan taksi atau shuttle resmi. Bandingkan waktu tempuh, jumlah perpindahan, dan tarif yang berlaku saat kamu tiba. Halaman akses resmi bandara adalah tempat paling akurat untuk mengecek jadwal terkini sebelum berangkat.",
      "Kereta ekspres bandara biasanya menjadi pilihan tercepat bila tujuanmu dekat dengan stasiun besar. Kereta ini berhenti di sejumlah stasiun utama sehingga kamu tidak perlu banyak berpindah dengan koper. Bila penginapanmu jauh dari stasiun, sambungkan dengan kereta lokal atau taksi jarak pendek dari stasiun terakhir. Cek juga apakah kereta terakhir masih beroperasi ketika penerbanganmu mendarat malam.",
      "Bus limusin menghubungkan bandara dengan banyak hotel dan terminal utama. Bus ini cocok untuk penumpang dengan koper besar karena bagasi ditangani di kompartemen bawah. Waktu tempuh bisa berubah mengikuti lalu lintas, terutama pada jam sibuk pagi dan sore. Karena setiap jalur punya halte berbeda, pastikan halte tujuanmu memang dekat dengan penginapan.",
      "Taksi resmi dan layanan shuttle menjemput langsung dari terminal tempat kamu keluar. Pilihan ini paling nyaman saat tiba tengah malam, membawa banyak barang, atau bepergian berkelompok. Biayanya umumnya paling tinggi, jadi pakailah bila waktu dan kenyamanan lebih penting daripada penghematan. Gunakan konter resmi di dalam terminal, bukan tawaran pengemudi tak dikenal di luar pintu.",
      "Ruang bagasi adalah pertimbangan yang sering diabaikan. Kereta punya rak dan ruang terbatas, bus limusin menyediakan kompartemen bawah, sedangkan taksi menampung koper sesuai jumlah penumpang. Pilih koper yang mudah digenggam dan tidak menghalangi lorong saat ramai. Bila membawa barang besar, pesan kursi atau kendaraan yang sesuai sejak jauh hari.",
      "Sebelum antre di konter atau menunggu bus, siapkan eSIM agar bisa langsung online begitu mendarat. Unduh peta offline dan simpan nomor penting sebelum berangkat. Waktu menunggu di bandara adalah momen tepat untuk mengaktifkan jalur data tanpa bergantung pada Wi-Fi publik yang terbatas.",
    ],
    steps: [
      {
        title: "Cek terminal kedatangan",
        body: "Tentukan terminal tempat kamu mendarat, karena peron kereta dan halte bus berbeda antar terminal di Narita.",
      },
      {
        title: "Bandingkan waktu dan perpindahan",
        body: "Catat waktu tempuh, jumlah perpindahan, dan stasiun atau halte terdekat dari penginapan sebelum memilih moda.",
      },
      {
        title: "Siapkan koper dan bagasi",
        body: "Pilih koper yang mudah digenggam, dan pastikan ukurannya sesuai aturan bagasi kereta maupun bus limusin.",
      },
      {
        title: "Aktifkan eSIM dan peta offline",
        body: "Pasang eSIM sebelum berangkat, lalu unduh peta offline dan simpan alamat penginapan dalam bahasa Jepang.",
      },
      {
        title: "Simpan rencana cadangan",
        body: "Catat jadwal kereta atau bus terakhir dan nomor konter resmi, agar tetap punya pilihan bila penerbangan tertunda.",
      },
    ],
    faqs: [
      {
        question: "Mana yang paling cepat dari Narita ke pusat Tokyo?",
        answer:
          "Kereta ekspres bandara umumnya paling cepat bila tujuanmu dekat stasiun besar. Namun bila hotelmu jauh dari stasiun, total waktu bisa bertambah karena masih perlu sambungan.",
      },
      {
        question: "Apakah bus limusin cocok untuk penumpang dengan koper besar?",
        answer:
          "Cocok. Bagasi ditangani di kompartemen bawah sehingga kabin tetap lega. Kekurangannya, waktu tempuh lebih dipengaruhi lalu lintas dibanding kereta.",
      },
      {
        question: "Kapan taksi masuk akal dipakai?",
        answer:
          "Saat tiba tengah malam, membawa banyak barang, atau bepergian berkelompok. Pastikan memakai taksi atau shuttle resmi dari konter di dalam terminal.",
      },
      {
        question: "Apa yang sebaiknya disiapkan sebelum menunggu di bandara?",
        answer:
          "Aktifkan eSIM, unduh peta offline, dan simpan alamat penginapan. Dengan begitu kamu tidak bergantung pada Wi-Fi bandara yang bisa lambat.",
      },
    ],
    keywords: [
      "narita ke tokyo",
      "transportasi bandara narita",
      "kereta bus taksi narita",
      "akses narita ke pusat kota",
    ],
    sources: [
      {
        label: "Narita International Airport: akses bandara",
        url: "https://www.narita-airport.jp/en/access/",
      },
      {
        label: "Narita International Airport: akses dengan kereta",
        url: "https://www.narita-airport.jp/en/access/train/",
      },
      {
        label: "Narita International Airport: akses dengan bus",
        url: "https://www.narita-airport.jp/en/access/bus/",
      },
      {
        label: "Japan Travel: panduan akses bandara",
        url: "https://www.japan.travel/en/plan/airport-access/",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "esim-saat-transit-dan-layover-bandara",
        label: "Tetap online saat transit dan layover bandara",
      },
      {
        guide: "jr-pass-jepang-worth-it-tokyo-kyoto-osaka",
        label: "Apakah JR Pass layak untuk Tokyo, Kyoto, Osaka",
      },
    ],
  },
  {
    slug: "haneda-ke-tokyo-monorail-dan-kereta",
    howTo: true,
    title: "Haneda ke Tokyo: Monorail dan Kereta",
    description:
      "Haneda dekat ke pusat Tokyo. Pahami perbedaan monorail dan jalur kereta, terminal mana menuju arah mana, serta kapan taksi lebih masuk akal saat tiba larut.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Cara memilih monorail atau kereta dari Haneda ke Tokyo",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/haneda-ke-tokyo-monorail-dan-kereta.jpg",
    imageAlt: "Traveler menaiki monorail bandara Haneda menuju pusat kota Tokyo",
    summary:
      "Haneda lebih dekat ke pusat Tokyo daripada Narita, dengan monorail dan jalur kereta sebagai pilihan utama. Keduanya terhubung ke terminal berbeda, jadi arah dan stasiun akhirmu menentukan rute terbaik. Kartu transportasi yang kompatibel mempercepat perpindahan, sedangkan taksi masuk akal untuk kedatangan tengah malam.",
    paragraphs: [
      "Haneda berada jauh lebih dekat ke pusat Tokyo dibanding Narita, sehingga perjalanan ke kota biasanya lebih singkat. Dua pilihan utamanya adalah monorail bandara dan jalur kereta. Keduanya melayani terminal yang berbeda, jadi langkah pertama adalah memastikan terminal mana kamu mendarat. Setelah itu, tentukan stasiun atau kawasan yang paling dekat dengan penginapan.",
      "Monorail bandara menghubungkan terminal dengan beberapa stasiun besar di sisi selatan kota. Jalurnya relatif bebas dari macet sehingga waktu tempuh cukup dapat diprediksi. Perhatikan nama stasiun akhir, karena sebagian kereta melayani rute cepat dan sebagian berhenti di lebih banyak stasiun. Bila tujuanmu persis di jalur ini, monorail sering menjadi pilihan paling lancar.",
      "Jalur kereta lain juga terhubung langsung dari bandara ke jaringan kota dan ke stasiun besar. Pilihan ini berguna bila penginapanmu berada di jalur yang tidak dilalui monorail. Periksa apakah kamu perlu berpindah jalur atau cukup satu kali naik. Sambungan yang lebih sedikit biasanya lebih nyaman ketika membawa koper.",
      "Kartu transportasi yang dapat dipakai berulang membuat perpindahan lebih cepat. Banyak kartu mendukung kereta, bus, dan sebagian mesin penjual, sehingga kamu tidak perlu membeli tiket setiap kali. Cek apakah kartu yang kamu bawa kompatibel dengan jalur yang akan dipakai. Simpan saldo cadangan sebelum jam sibuk agar tidak mengantre di mesin pengisian.",
      "Taksi masuk akal bila kamu tiba sangat larut, membawa banyak bagasi, atau menginap di kawasan yang tidak dilayani kereta malam. Saat kereta dan monorail berhenti beroperasi, taksi resmi adalah pilihan paling aman. Gunakan antrean resmi dan konter bandara, bukan tawaran di luar terminal. Perjalanan singkat ke kota biasanya tetap jauh lebih murah daripada dari Narita.",
      "Apa pun moda yang kamu pilih, pastikan ponsel sudah online sebelum keluar dari terminal. Peta offline dan alamat penginapan dalam bahasa Jepang akan sangat membantu bila jaringan padat. Aktifkan eSIM sebelum berangkat agar tidak perlu mencari Wi-Fi saat mengantre tiket.",
    ],
    steps: [
      {
        title: "Pastikan terminal pendaratan",
        body: "Cek terminal Haneda tempat kamu mendarat, lalu bandingkan jalur monorail dan kereta yang melayaninya.",
      },
      {
        title: "Pilih rute satu kali naik",
        body: "Utamakan rute dengan perpindahan paling sedikit menuju stasiun atau halte terdekat dari penginapan.",
      },
      {
        title: "Siapkan kartu transportasi",
        body: "Pastikan kartu kompatibel untuk kereta dan bus, lalu isi saldo cadangan agar tidak mengantre di mesin.",
      },
      {
        title: "Aktifkan eSIM sebelum keluar",
        body: "Nyalakan eSIM dan unduh peta offline supaya tetap bisa bernavigasi bila jaringan bandara padat.",
      },
      {
        title: "Tentukan rencana larut malam",
        body: "Catat jam operasi terakhir kereta dan monorail, lalu siapkan anggaran taksi resmi bila butuh tiba tengah malam.",
      },
    ],
    faqs: [
      {
        question: "Apakah monorail lebih cepat daripada kereta dari Haneda?",
        answer:
          "Monorail sering lebih dapat diprediksi karena jalurnya bebas macet. Namun pilihannya bergantung pada tujuan: kereta lebih tepat bila penginapanmu ada di jalur kereta lain.",
      },
      {
        question: "Bagaimana cara tahu terminal mana yang harus saya tuju?",
        answer:
          "Cek nomor terminal pada tiket dan papan informasi bandara. Monorail dan beberapa jalur kereta melayani terminal yang berbeda, jadi arah serta stasiun akhirnya ikut berbeda.",
      },
      {
        question: "Apakah kartu transportasi bisa dipakai untuk semua moda?",
        answer:
          "Tidak selalu. Sebagian kartu berlaku untuk kereta dan bus, sebagian terbatas. Periksa logo dan aturan pemakaian di mesin atau loket sebelum mengandalkannya.",
      },
      {
        question: "Kapan taksi sebaiknya dipakai di Haneda?",
        answer:
          "Saat tiba setelah kereta dan monorail berhenti, atau ketika membawa banyak bagasi. Pakailah antrean taksi resmi di dalam terminal.",
      },
    ],
    keywords: [
      "haneda ke tokyo",
      "monorail haneda",
      "kereta bandara haneda",
      "transportasi haneda ke pusat kota",
    ],
    sources: [
      {
        label: "Tokyo Monorail: informasi resmi dalam bahasa Inggris",
        url: "https://www.tokyo-monorail.co.jp/english/",
      },
      {
        label: "Japan Travel: panduan akses bandara",
        url: "https://www.japan.travel/en/plan/airport-access/",
      },
      {
        label: "Japan Travel: destinasi Tokyo dan wilayah Kanto",
        url: "https://www.japan.travel/en/destinations/kanto/tokyo/",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "cara-mengaktifkan-esim-setelah-mendarat",
        label: "Cara mengaktifkan eSIM setelah mendarat",
      },
      {
        guide: "esim-saat-transit-dan-layover-bandara",
        label: "Tetap online saat transit dan layover bandara",
      },
    ],
  },
  {
    slug: "barang-yang-dilarang-dan-dibatasi-dibawa-dari-jepang-ke-indonesia",
    title: "Barang yang Dilarang dan Dibatasi dari Jepang",
    description:
      "Apa yang tidak boleh masuk Indonesia saat pulang dari Jepang: produk hewani dan tumbuhan, obat keras, barang bajakan, batas bebas bea, dan kewajiban deklarasi.",
    eyebrow: "PANDUAN BEA CUKAI",
    heading: "Apa saja yang perlu dicek sebelum membawa barang dari Jepang",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/barang-yang-dilarang-dan-dibatasi-dibawa-dari-jepang-ke-indonesia.jpg",
    imageAlt: "Traveler memeriksa label barang belanjaan sebelum mengisi deklarasi bea cukai",
    summary:
      "Artikel oleh-oleh sering membahas apa yang boleh dibawa, tetapi batasannya justru lebih penting. Produk hewani dan tumbuhan tertentu, obat keras, serta barang bajakan tidak boleh masuk Indonesia. Selain itu ada batas bebas bea dan kewajiban deklarasi. Periksa daftar resmi bea cukai sebelum berbelanja agar tidak kena sita.",
    paragraphs: [
      "Banyak traveler hanya mencari oleh-oleh favorit dan lupa memeriksa aturan masuk. Padahal beberapa barang yang tampak wajar di toko Jepang bisa dilarang atau dibatasi di Indonesia. Karena aturan barang penumpang dapat berubah, sumber paling aman adalah halaman resmi bea cukai kedua negara. Cek jenis barangmu sebelum berbelanja, bukan sesudah koper penuh.",
      "Produk hewani dan tumbuhan sering menjadi sumber masalah. Daging, produk susu tertentu, serta barang berbahan hewan dapat dibatasi karena alasan kesehatan. Bibit tanaman, buah, dan bahan tanaman segar juga biasanya butuh izin khusus. Bila ragu, tanyakan di halaman resmi atau konter bea cukai sebelum membeli dalam jumlah besar.",
      "Obat keras dan produk farmasi punya perlakuan berbeda dari suplemen biasa. Membawa obat resep dalam jumlah wajar untuk pemakaian pribadi umumnya perlu disertai dokumen yang jelas. Obat yang tidak disetujui, termasuk sebagian produk yang berlabel asing, dapat ditahan. Jangan memborong obat untuk dijual kembali tanpa memahami aturannya.",
      "Barang bajakan dan tiruan adalah masalah tersendiri. Menjual barang bermerek palsu bisa melanggar hukum di Indonesia maupun di Jepang. Begitu pula dengan salinan media dan perangkat yang diproduksi tanpa izin. Untuk pemakaian pribadi sekali pun, waspadai jumlah yang tidak wajar sehingga bisa disangka untuk diperdagangkan.",
      "Setiap penumpang punya batas nilai bebas bea untuk barang pribadi, dan angka pastinya selalu bisa berubah. Barang di atas ambang itu harus dideklarasikan dan diproses sesuai aturan yang berlaku. Deklarasi dilakukan secara elektronik atau di bandara dengan mengisi daftar barang yang kamu bawa. Simpan struk bila nilainya perlu dibuktikan.",
      "Konsekuensi tidak mendeklarasikan barang bisa berat. Barang bisa ditahan, dikenakan sanksi, hingga dimusnahkan. Jika kamu bekerja sama dengan layanan kirim atau titip belanja, pastikan pihak itu menjelaskan kewajiban deklarasi dengan jujur. Tanpa deklarasi yang benar, seluruh rencana membawa hadiah bisa gagal di bandara.",
    ],
    steps: [
      {
        title: "Cek daftar barang sebelum belanja",
        body: "Baca daftar barang dilarang dan dibatasi di halaman resmi bea cukai Indonesia dan Jepang sebelum memasukkan barang ke koper.",
      },
      {
        title: "Pisahkan barang yang butuh izin",
        body: "Sisihkan produk hewani, tumbuhan, dan obat dengan dokumen pendukungnya agar mudah diperiksa bila petugas meminta.",
      },
      {
        title: "Simpan struk belanja",
        body: "Simpan struk atau bukti nilai barang untuk menunjukkan kewajaran jumlah dan keperluan pemakaian pribadi.",
      },
      {
        title: "Isi deklarasi dengan jujur",
        body: "Deklarasikan barang yang nilainya melewati ambang bebas bea, dan jangan menyembunyikan barang di koper tercatat.",
      },
      {
        title: "Tanyakan bila ragu",
        body: "Bila yakin barangmu terbatas, tanyakan lewat kanal resmi bea cukai atau konter bandara sebelum berangkat.",
      },
    ],
    faqs: [
      {
        question: "Apakah semua oleh-oleh makanan Jepang boleh dibawa?",
        answer:
          "Tidak semua. Produk hewani dan tumbuhan tertentu dibatasi karena alasan kesehatan. Makanan kemasan yang tahan lama umumnya lebih aman, tetapi tetap periksa halaman resmi bea cukai.",
      },
      {
        question: "Bagaimana dengan obat yang saya beli untuk pemakaian sendiri?",
        answer:
          "Obat untuk pemakaian pribadi dalam jumlah wajar biasanya diperbolehkan dengan dokumen yang jelas. Obat yang tidak disetujui dapat ditahan, jadi bawa resep atau keterangan dokter bila perlu.",
      },
      {
        question: "Apa itu batas bebas bea?",
        answer:
          "Batas nilai barang pribadi yang tidak dikenakan pungutan. Angkanya dapat berubah, jadi rujuk halaman resmi dan deklarasikan barang di atas ambang tersebut.",
      },
      {
        question: "Apa risiko bila tidak mendeklarasikan barang?",
        answer:
          "Barang bisa ditahan, dikenakan sanksi, atau dimusnahkan. Mendeklarasikan dengan jujur jauh lebih murah daripada kehilangan barang di bandara.",
      },
    ],
    keywords: [
      "barang dilarang dibawa dari jepang",
      "barang dibatasi indonesia",
      "deklarasi bea cukai penumpang",
      "batas bebas bea",
    ],
    sources: [
      {
        label: "Bea Cukai Indonesia: layanan barang penumpang",
        url: "https://www.beacukai.go.id/barang-penumpang",
      },
      {
        label: "Japan Customs: panduan penumpang berbahasa Inggris",
        url: "https://www.customs.go.jp/english/",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "oleh-oleh-jepang-boleh-dibawa-ke-indonesia",
        label: "Oleh-oleh Jepang yang boleh dibawa ke Indonesia",
      },
      {
        guide: "batas-barang-bawaan-luar-negeri-bea-cukai",
        label: "Batas barang bawaan dari luar negeri",
      },
    ],
  },
  {
    slug: "cara-menghitung-biaya-titip-belanja-dari-jepang",
    title: "Cara Menghitung Biaya Titip Belanja dari Jepang",
    description:
      "Hitung total titip belanja dari Jepang dengan jujur: harga barang, kurs, jasa, kemasan, dan ongkir sampai rumah. Bandingkan harga toko dengan total akhir.",
    eyebrow: "PANDUAN TITIP BELANJA",
    heading: "Komponen biaya titip belanja dan cara membandingkannya",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/cara-menghitung-biaya-titip-belanja-dari-jepang.jpg",
    imageAlt: "Traveler menghitung total belanjaan Jepang dengan kalkulator dan daftar pesanan",
    summary:
      "Biaya titip belanja bukan hanya harga di toko. Ada kurs saat pembayaran, jasa titip, pengemasan, dan ongkir sampai rumah. Cara paling jujur adalah membandingkan total sampai rumah dengan harga yang kamu bayar sendiri. Simpan struk dan dokumen transaksi; tarif yang berlaku selalu dirujuk ke halaman layanan.",
    paragraphs: [
      "Harga di rak toko Jepang bukan angka akhir yang kamu bayar. Ada beberapa komponen yang menumpuk sebelum barang sampai ke rumahmu. Memahami komponen ini membuat perbandingan harga jadi lebih masuk akal. Tanpa itu, mudah merasa tertipu padahal selisihnya berasal dari kurs dan pengiriman.",
      "Komponen pertama adalah harga barang itu sendiri dalam yen. Komponen kedua adalah kurs yang dipakai saat pembayaran, karena nilai tukar bergerak setiap hari. Komponen ketiga adalah jasa titip atau layanan perantara bila kamu tidak membeli langsung. Ketiganya harus dicatat terpisah agar kamu tahu bagian mana yang sebenarnya mahal.",
      "Komponen berikutnya adalah pengemasan dan ongkir sampai Indonesia. Barang yang mudah pecah butuh kemasan tambahan, dan barang berat atau besar memakan biaya kirim lebih tinggi. Biaya lokal di Indonesia, misalnya pengiriman dari gudang ke rumahmu, juga bisa muncul di akhir. Semua ini membuat total akhir berbeda dari harga yang tertera di toko.",
      "Cara paling jujur adalah membandingkan total sampai rumah dengan biaya membeli sendiri. Bila kamu kebetulan sedang di Jepang, hitung juga waktu dan ongkos perjalanan ke toko. Bila kamu memakai jasa titip, bandingkan totalnya dengan harga yang sama di toko daring. Selisih yang wajar biasanya mencerminkan jasa, kurs, dan risiko pengiriman.",
      "Simpan seluruh dokumen transaksi sejak awal. Struk toko, bukti pembayaran, catatan kurs, dan rincian ongkir berguna bila ada selisih atau barang bermasalah. Dokumen ini juga membantu saat barang perlu dideklarasikan di bea cukai. Foto barang sebelum dikemas bisa menghindari perdebatan bila terjadi kerusakan.",
      "Untuk tarif yang berlaku, selalu rujuk ke halaman layanan, bukan ke perkiraan lama. Tarif bisa berubah mengikuti kurs dan rute pengiriman. Sebelum menitip, minta rincian yang jelas: berapa harga barang, jasa, kemasan, dan ongkir. Dengan begitu keputusanmu didasarkan pada angka nyata, bukan tebakan.",
    ],
    steps: [
      {
        title: "Catat harga barang terpisah",
        body: "Tulis harga setiap barang dalam yen dan simpan struknya, agar bisa dibandingkan dengan harga lokal.",
      },
      {
        title: "Tanyakan kurs yang dipakai",
        body: "Minta perantara menjelaskan kurs saat pembayaran, karena nilai tukar harian memengaruhi total akhir.",
      },
      {
        title: "Minta rincian jasa dan kemasan",
        body: "Pisahkan biaya jasa titip dari biaya kemasan agar kamu tahu komponen mana yang menaikkan harga.",
      },
      {
        title: "Hitung ongkir sampai rumah",
        body: "Masukkan ongkir ke Indonesia dan biaya pengiriman lokal, bukan hanya tarif dari Jepang.",
      },
      {
        title: "Simpan dokumen transaksi",
        body: "Kumpulkan struk, bukti bayar, dan rincian ongkir untuk keperluan selisih, klaim, atau deklarasi bea cukai.",
      },
    ],
    faqs: [
      {
        question: "Mengapa total titip belanja lebih mahal dari harga toko?",
        answer:
          "Karena ada kurs pembayaran, jasa titip, kemasan, dan ongkir. Selisih yang wajar biasanya mencerminkan jasa serta risiko pengiriman, bukan keuntungan yang tidak dijelaskan.",
      },
      {
        question: "Apakah saya perlu membandingkan harga lebih dari satu tempat?",
        answer:
          "Iya, terutama bila barangnya mudah ditemukan. Bandingkan harga toko, harga daring, dan total sampai rumah agar tahu selisih sebenarnya.",
      },
      {
        question: "Dokumen apa yang sebaiknya disimpan?",
        answer:
          "Simpan struk toko, bukti pembayaran, catatan kurs, rincian ongkir, dan foto barang sebelum dikemas. Dokumen ini membantu bila ada selisih atau kerusakan.",
      },
      {
        question: "Di mana saya bisa melihat tarif yang berlaku?",
        answer:
          "Tarif yang berlaku selalu dirujuk ke halaman layanan titip belanja, karena angka dapat berubah mengikuti kurs dan rute pengiriman.",
      },
    ],
    keywords: [
      "biaya titip belanja jepang",
      "menghitung ongkir titip beli",
      "jasa titip belanja jepang",
      "total sampai rumah titip belanja",
    ],
    sources: [
      {
        label: "Bea Cukai Indonesia: layanan barang penumpang",
        url: "https://www.beacukai.go.id/barang-penumpang",
      },
      {
        label: "Japan Customs: panduan penumpang berbahasa Inggris",
        url: "https://www.customs.go.jp/english/",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "titip-beli-barang-dari-jepang",
        label: "Titip beli barang dari Jepang",
      },
      { to: "/titip-belanja", label: "Buka halaman titip belanja" },
    ],
  },
  {
    slug: "ongkir-kirim-barang-ke-jepang-cara-menghitung-berat-dan-biaya",
    title: "Ongkir Kirim Barang ke Jepang: Berat dan Biaya",
    description:
      "Ongkir kiriman ke Jepang dihitung dari berat aktual atau berat volumetrik, mana yang lebih besar. Pahami kemasan, dokumen, dan hal yang menaikkan biaya.",
    eyebrow: "PANDUAN KIRIM BARANG",
    heading: "Cara menghitung berat dan biaya kirim barang ke Jepang",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/ongkir-kirim-barang-ke-jepang-cara-menghitung-berat-dan-biaya.jpg",
    imageAlt: "Petugas menimbang dan mengukur kardus kiriman internasional ke Jepang",
    summary:
      "Ongkir kiriman internasional dihitung dari berat yang lebih besar antara berat aktual dan berat volumetrik. Kemasan besar tetapi ringan tetap dihitung seperti memakan ruang. Dokumen kiriman dan aturan bea cukai kedua negara juga menentukan proses. Cek tarif per kilogram di halaman layanan sebelum mengirim.",
    paragraphs: [
      "Biaya kirim barang ke Jepang tidak hanya ditentukan oleh berat timbangan. Penyedia kiriman membandingkan berat aktual dengan berat volumetrik, lalu memakai angka yang lebih besar. Berat volumetrik dihitung dari ukuran panjang, lebar, dan tinggi kemasan. Karena itu kardus besar yang isinya ringan tetap bisa terasa mahal.",
      "Berat aktual adalah hasil timbangan barang beserta kemasannya. Berat volumetrik muncul karena barang memakan ruang pesawat atau kendaraan, bukan karena bobotnya. Bila kemasanmu besar dan berongga, berat volumetrik sering jauh lebih tinggi. Padatkan isi dan kurangi ruang kosong agar keduanya mendekati angka yang sama.",
      "Pemilihan kemasan berpengaruh langsung pada biaya. Gunakan kardus yang pas dengan ukuran isi, beri lapisan pelindung secukupnya, dan hindari kemasan berlapis yang membengkakkan dimensi. Barang rapuh perlu perlindungan tambahan, tetapi jangan sampai dimensi ikut membengkak tanpa perlu. Timbang dan ukur kemasan sebelum membawanya ke layanan kiriman.",
      "Dokumen kiriman internasional juga menentukan kelancaran proses. Kamu biasanya perlu mengisi daftar isi barang beserta nilai dan keperluan pengiriman. Untuk barang tertentu, sertakan keterangan tambahan yang diminta layanan. Data yang tidak lengkap atau tidak konsisten bisa membuat kiriman tertahan di bea cukai.",
      "Beberapa hal paling sering membuat biaya naik. Dimensi yang tidak efisien, isi yang tidak padat, kemasan berlapis, serta barang yang masuk kategori khusus. Mengirim beberapa barang kecil dalam satu kemasan yang rapi biasanya lebih hemat daripada banyak paket terpisah. Hindari juga mencampur barang yang butuh penanganan berbeda.",
      "Sebelum mengirim, cek tarif per kilogram di halaman layanan yang berlaku. Tarif dapat berbeda menurut tujuan, jenis barang, dan waktu pengiriman. Bandingkan total biaya, bukan hanya tarif dasar, termasuk biaya penanganan bila ada. Dengan begitu keputusanmu berdasarkan angka terkini, bukan perkiraan.",
    ],
    steps: [
      {
        title: "Timbang berat aktual",
        body: "Timbang barang beserta kemasannya, catat hasilnya, dan simpan angkanya untuk dibandingkan dengan berat volumetrik.",
      },
      {
        title: "Hitung berat volumetrik",
        body: "Ukur panjang, lebar, dan tinggi kemasan, lalu bandingkan hasilnya dengan berat aktual untuk mencari angka yang lebih besar.",
      },
      {
        title: "Rapatkan kemasan",
        body: "Pilih kardus yang sesuai ukuran isi dan kurangi ruang kosong agar berat volumetrik tidak membengkak.",
      },
      {
        title: "Siapkan dokumen kiriman",
        body: "Isi daftar isi barang dengan lengkap, konsisten, dan sesuai nilai yang sebenarnya sebelum menyerahkan paket.",
      },
      {
        title: "Cek tarif terbaru",
        body: "Lihat tarif per kilogram di halaman layanan, lalu bandingkan total biaya termasuk penanganan sebelum mengirim.",
      },
    ],
    faqs: [
      {
        question: "Apa itu berat volumetrik?",
        answer:
          "Berat yang dihitung dari ukuran kemasan, bukan dari timbangan. Penyedia kiriman memakai angka terbesar antara berat aktual dan berat volumetrik.",
      },
      {
        question: "Mengapa kemasan besar bisa lebih mahal walau isinya ringan?",
        answer:
          "Karena barang memakan ruang pengiriman. Berat volumetrik yang besar membuat biaya dihitung seolah-olah barang lebih berat.",
      },
      {
        question: "Dokumen apa yang perlu disiapkan untuk kiriman ke Jepang?",
        answer:
          "Umumnya daftar isi barang beserta nilai dan keperluan pengiriman. Untuk barang tertentu, layanan dapat meminta keterangan tambahan.",
      },
      {
        question: "Di mana saya bisa melihat tarif per kilogram?",
        answer:
          "Tarif yang berlaku ditampilkan di halaman layanan kirim barang. Cek di sana sebelum mengirim karena tarif dapat berubah menurut tujuan dan jenis barang.",
      },
    ],
    keywords: [
      "ongkir kirim barang ke jepang",
      "berat volumetrik kiriman",
      "cara menghitung ongkir internasional",
      "kirim barang ke jepang",
    ],
    sources: [
      {
        label: "Bea Cukai Indonesia: layanan barang penumpang",
        url: "https://www.beacukai.go.id/barang-penumpang",
      },
      {
        label: "Japan Customs: panduan penumpang berbahasa Inggris",
        url: "https://www.customs.go.jp/english/",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Lihat paket eSIM Jepang" },
      { code: "asia", label: "Lihat paket eSIM Asia" },
    ],
    relatedLinks: [
      {
        guide: "batas-barang-bawaan-luar-negeri-bea-cukai",
        label: "Batas barang bawaan dari luar negeri",
      },
      { to: "/titip-belanja", label: "Buka halaman titip belanja" },
    ],
  },
  {
    slug: "esim-jepang-berapa-kuota-untuk-7-hari",
    title: "eSIM Jepang: Berapa Kuota untuk 7 Hari?",
    description:
      "Hitung kuota eSIM Jepang untuk tujuh hari dari kebiasaan: peta, chat, unggah foto, dan video. Pahami kuota harian, FUP, dan kapan paket lebih besar lebih hemat.",
    eyebrow: "PANDUAN eSIM",
    heading: "Cara menaksir kuota eSIM Jepang untuk perjalanan tujuh hari",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/esim-jepang-berapa-kuota-untuk-7-hari.jpg",
    imageAlt: "Traveler memantau pemakaian data eSIM di ponsel selama perjalanan tujuh hari",
    summary:
      "Kuota tujuh hari sebaiknya dihitung dari kebiasaan, bukan ditebak. Peta dan navigasi memakai data terus-menerus, chat ringan, sedangkan unggah foto dan video paling boros. Pahami arti kuota harian dan FUP agar tidak salah pilih paket. Bila sering memakai peta dan video, pilih paket dengan ruang lebih.",
    paragraphs: [
      "Menentukan kuota untuk tujuh hari lebih mudah bila dimulai dari kebiasaan, bukan angka tebakan. Pikirkan apa yang paling sering kamu pakai: peta, chat, unggah foto, atau menonton. Setiap aktivitas memakai data dengan pola berbeda. Dengan menaksir pemakaian harian, kamu bisa memilih paket yang tidak kehabisan di hari ketiga.",
      "Peta dan navigasi adalah pemakaian yang paling terus-menerus. Saat berjalan di kota, ponsel memuat ulang peta, mencari rute, dan membaca posisi. Aplikasi peta juga mengunduh informasi tempat serta ulasan. Inilah sebabnya pemakaian peta sering lebih besar daripada perkiraan banyak orang.",
      "Chat dan pesan biasanya ringan karena teksnya kecil. Namun kiriman foto dan video di grup bisa cepat menambah pemakaian. Bila kamu sering mengunggah foto resolusi tinggi, hitung itu sebagai beban besar. Menunda unggah besar sampai tersambung Wi-Fi penginapan bisa menghemat kuota.",
      "Kuota harian dan FUP adalah dua cara penyedia mengatur pemakaian. Kuota harian biasanya diisi ulang tiap hari, sedangkan FUP membatasi kecepatan setelah ambang tertentu. Paket yang tampak besar belum tentu sesuai bila kamu butuh data sepanjang hari. Baca keterangan paket dengan cermat sebelum membeli.",
      "Pilih paket lebih besar bila perjalananmu padat dan kamu bergantung pada peta harian. Pilih paket lebih kecil bila sebagian besar waktu dihabiskan di tempat yang punya Wi-Fi. Pertimbangkan juga apakah kamu perlu membagikan data ke perangkat lain. Rencana perjalanan yang jelas membuat perkiraan kuota lebih akurat.",
      "Sebagai kebiasaan aman, pantau pemakaian data setiap hari lewat pengaturan ponsel. Batasi unggah otomatis aplikasi foto agar tidak berjalan diam-diam. Unduh peta offline sebagai cadangan saat sinyal melemah. Dengan begitu kuota tujuh hari terpakai merata dan tidak habis di awal.",
    ],
    steps: [
      {
        title: "Hitung pemakaian harian",
        body: "Catat aktivitas utama seperti peta, chat, foto, dan video, lalu taksir pemakaian harian setiap aktivitas tersebut.",
      },
      {
        title: "Pahami kuota harian dan FUP",
        body: "Baca keterangan paket tentang kuota harian dan pembatasan kecepatan setelah ambang pemakaian tertentu.",
      },
      {
        title: "Batasi unggah besar",
        body: "Matikan unggah otomatis foto dan video, lalu tunda kiriman besar sampai perangkat tersambung Wi-Fi.",
      },
      {
        title: "Unduh peta offline",
        body: "Simpan peta area yang akan dikunjungi agar navigasi dasar tetap berjalan ketika kuota mulai menipis.",
      },
      {
        title: "Pantau pemakaian harian",
        body: "Periksa pemakaian data setiap hari dan sesuaikan kebiasaan supaya kuota tidak habis di awal perjalanan.",
      },
    ],
    faqs: [
      {
        question: "Berapa kuota yang cukup untuk tujuh hari di Jepang?",
        answer:
          "Jawabannya bergantung pada kebiasaan. Bila kamu memakai peta setiap hari dan mengunggah video, butuh lebih banyak. Bila sebagian besar dihabiskan dekat Wi-Fi, paket lebih kecil bisa cukup.",
      },
      {
        question: "Apakah aplikasi peta benar-benar boros data?",
        answer:
          "Iya, karena peta memuat ulang gambar dan mengunduh informasi lokasi terus-menerus. Setelah peta tersimpan untuk beberapa area, pemakaiannya bisa lebih hemat.",
      },
      {
        question: "Apa arti FUP pada paket data?",
        answer:
          "FUP adalah batas pemakaian wajar. Setelah ambang tertentu, kecepatan dapat diturunkan. Karena itu paket bertuliskan besar tetap perlu dibaca detailnya.",
      },
      {
        question: "Kapan sebaiknya memilih paket kuota lebih besar?",
        answer:
          "Saat rencanamu padat, sering memakai peta, atau perlu mengunggah foto dan video. Selisih harga biasanya lebih kecil daripada risiko kehabisan data di tengah perjalanan.",
      },
    ],
    keywords: [
      "kuota esim jepang 7 hari",
      "berapa kuota internet jepang",
      "pemakaian data peta navigasi",
      "kuota harian fup",
    ],
    sources: [
      {
        label: "Apple: memeriksa dan mengelola pemakaian data seluler",
        url: "https://support.apple.com/en-us/109323",
      },
      {
        label: "Google: mengelola pemakaian data di Android",
        url: "https://support.google.com/pixelphone/answer/9449293",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "cara-memilih-kuota-internet-saat-traveling",
        label: "Cara memilih kuota internet saat traveling",
      },
      {
        guide: "arti-kuota-harian-fup-unlimited-paket-esim",
        label: "Arti kuota harian, FUP, dan paket unlimited",
      },
    ],
  },
  {
    slug: "harga-esim-jepang-cara-membandingkan-paket",
    title: "Harga eSIM Jepang: Cara Membandingkan Paket",
    description:
      "Bandingkan paket eSIM Jepang dengan syarat yang sama: cakupan, hari, jenis kuota, hotspot, isi ulang, dan harga per gigabyte. Hindari jebakan kata unlimited.",
    eyebrow: "PANDUAN eSIM",
    heading: "Cara membandingkan paket eSIM Jepang dengan adil",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/harga-esim-jepang-cara-membandingkan-paket.jpg",
    imageAlt: "Traveler membandingkan beberapa penawaran paket eSIM Jepang di layar ponsel",
    summary:
      "Membandingkan paket eSIM tidak cukup melihat tulisan unlimited. Samakan dulu cakupan, jumlah hari, kuota penuh, dukungan hotspot, dan kemungkinan isi ulang. Hitung harga per gigabyte agar perbandingan adil, lalu cek jaringan yang dipakai dan kompatibilitas perangkatmu. Paket termurah belum tentu paling hemat setelah semua syarat dibandingkan.",
    paragraphs: [
      "Harga paket eSIM terdengar sederhana, tetapi perbandingannya sering menipu. Paket yang lebih murah bisa terlihat lebih baik hanya karena tulisannya lebih menarik. Agar adil, bandingkan beberapa syarat sekaligus, bukan hanya angka di depan. Mulailah dari kebutuhanmu, lalu cari paket yang benar-benar memenuhinya.",
      "Cakupan dan jumlah hari harus disamakan lebih dulu. Paket murah untuk lebih sedikit hari belum tentu lebih hemat bila kamu membutuhkan hari yang sama. Periksa apakah paket berlaku di seluruh Jepang atau hanya sebagian wilayah. Perbedaan cakupan bisa membuat paket murah tidak berguna di daerah tujuanmu.",
      "Perhatikan jenis kuotanya. Paket berkuota harian, paket kuota penuh, dan paket yang membatasi kecepatan setelah ambang tertentu adalah tiga hal berbeda. Kata unlimited sering disertai batas pemakaian wajar atau penurunan kecepatan. Jangan membandingkan paket kuota penuh dengan paket harian tanpa menyamakan syaratnya.",
      "Dukungan hotspot dan isi ulang juga memengaruhi nilai. Bila kamu ingin membagikan data ke laptop atau perangkat keluarga, pastikan paket mengizinkannya. Kemampuan isi ulang penting untuk perjalanan panjang atau pemakaian tak terduga. Tanpa keduanya, paket murah bisa memaksa pembelian ulang di tengah perjalanan.",
      "Cara paling adil adalah menghitung harga per gigabyte. Bagi harga paket dengan jumlah data yang benar-benar bisa dipakai, lalu bandingkan angka itu antar paket. Perhitungkan juga masa berlaku, karena kuota besar yang hangus cepat belum tentu menguntungkan. Kesimpulannya bisa berbeda dari yang terlihat di iklan.",
      "Terakhir, cek jaringan yang dipakai dan kompatibilitas perangkat. Pastikan ponselmu mendukung eSIM dan pita frekuensi jaringan setempat. Baca catatan cakupan pada halaman resmi operator untuk memahami wilayah yang terlayani. Paket yang tepat bukan yang termurah, melainkan yang paling sesuai dengan pola perjalananmu.",
    ],
    steps: [
      {
        title: "Samakan cakupan dan hari",
        body: "Pilih paket dengan cakupan wilayah dan jumlah hari yang setara sebelum membandingkan harga maupun kuota.",
      },
      {
        title: "Bandingkan jenis kuota",
        body: "Bedakan paket kuota penuh, kuota harian, dan paket dengan pembatasan kecepatan setelah ambang tertentu.",
      },
      {
        title: "Cek hotspot dan isi ulang",
        body: "Pastikan paket mendukung berbagi data dan bisa diisi ulang bila perjalananmu panjang atau pemakaian tak terduga.",
      },
      {
        title: "Hitung harga per gigabyte",
        body: "Bagi harga paket dengan data yang benar-benar bisa dipakai, lalu bandingkan angka itu antar paket.",
      },
      {
        title: "Cek jaringan dan perangkat",
        body: "Pastikan ponsel mendukung eSIM dan cocok dengan jaringan operator yang dipakai paket tersebut.",
      },
    ],
    faqs: [
      {
        question: "Apakah paket unlimited selalu lebih baik?",
        answer:
          "Belum tentu. Banyak paket unlimited disertai batas pemakaian wajar atau penurunan kecepatan. Bandingkan syaratnya dengan paket berkuota penuh sebelum menyimpulkan.",
      },
      {
        question: "Mengapa harga per gigabyte lebih adil?",
        answer:
          "Karena harga di depan bisa menyesatkan. Menghitung harga per gigabyte menyamakan satuan sehingga paket dengan kuota berbeda bisa dibandingkan setara.",
      },
      {
        question: "Apakah semua paket eSIM mendukung hotspot?",
        answer:
          "Tidak. Sebagian paket membatasi berbagi data. Bila kamu perlu membagikan koneksi ke laptop atau perangkat lain, periksa keterangannya lebih dulu.",
      },
      {
        question: "Bagaimana memastikan ponsel saya kompatibel?",
        answer:
          "Cek daftar perangkat yang mendukung eSIM dari pembuat ponsel, lalu pastikan operator paket memakai pita frekuensi yang didukung perangkatmu.",
      },
    ],
    keywords: [
      "harga esim jepang",
      "membandingkan paket esim",
      "harga per gigabyte esim",
      "paket unlimited esim",
    ],
    sources: [
      {
        label: "Operator jaringan Jepang: informasi jaringan dan layanan (Inggris)",
        url: "https://www.docomo.ne.jp/english/",
      },
      {
        label: "Apple: dukungan eSIM pada iPhone",
        url: "https://support.apple.com/en-us/118227",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "cara-memilih-esim-untuk-liburan-ke-jepang",
        label: "Cara memilih eSIM untuk liburan ke Jepang",
      },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "cara-membeli-dan-memasang-esim-di-djiwatravel",
    howTo: true,
    title: "Cara Membeli dan Memasang eSIM di Djiwa Travel",
    description:
      "Alur lengkap membeli eSIM di Djiwa Travel: pilih destinasi dan paket, bayar dengan QRIS atau saldo Djiwa Pay, pasang sebelum berangkat, aktifkan saat mendarat.",
    eyebrow: "PANDUAN eSIM",
    heading: "Langkah membeli hingga memasang eSIM di Djiwa Travel",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/cara-membeli-dan-memasang-esim-di-djiwatravel.jpg",
    imageAlt: "Traveler memasang eSIM dari halaman pesanan Djiwa Travel di ponsel",
    summary:
      "Di Djiwa Travel, eSIM dibeli sepenuhnya dari aplikasi: pilih destinasi, pilih paket, lalu bayar dengan QRIS atau saldo Djiwa Pay. Setelah pembayaran terkonfirmasi, eSIM dikirim secara digital beserta panduan pemasangan. Pasang sebelum berangkat, aktifkan saat mendarat, dan pilih jalur data yang benar agar tidak kena roaming.",
    paragraphs: [
      "Membeli dan memasang eSIM di Djiwa Travel dirancang sebagai satu alur digital. Kamu memilih destinasi, memilih paket, lalu menyelesaikan pembayaran di dalam aplikasi. Tidak ada kartu fisik yang harus diambil di bandara. Setelah pembayaran terkonfirmasi, eSIM dikirim ke akunmu beserta panduan pemasangan.",
      "Langkah pertama adalah memilih destinasi dan paket yang sesuai kebutuhan. Perhatikan cakupan, jumlah hari, dan besar kuota sebelum menekan tombol beli. Bila ragu, bandingkan paket dengan syarat yang sama agar penilaiannya adil. Katalog dan halaman paket bisa dibuka langsung dari menu aplikasi.",
      "Pembayaran bisa dilakukan dengan QRIS atau saldo Djiwa Pay. Keduanya tercatat otomatis sehingga kamu tidak perlu mengunggah bukti transfer secara manual. Setelah pembayaran terkonfirmasi, sistem mengirim eSIM secara digital. Simpan email atau halaman pesanan karena di situlah letak kode pemasangan.",
      "Pasang eSIM sebelum berangkat, saat kamu masih tersambung Wi-Fi rumah yang stabil. Proses pemasangan umumnya memindai kode dari halaman pesanan. Beri nama profilnya dengan jelas, misalnya sesuai negara tujuan, agar mudah dibedakan dari SIM utama. Jangan menyalakan data seluler untuk profil ini sebelum tiba di tujuan.",
      "Aktifkan eSIM saat mendarat dengan mengubah jalur data seluler ke profil tersebut. Nyalakan roaming data hanya untuk eSIM perjalanan, bukan untuk SIM Indonesia. Tetapkan SIM Indonesia untuk panggilan dan SMS agar kode penting tetap diterima. Uji koneksi dengan membuka peta atau mengirim pesan singkat.",
      "Dua kesalahan umum adalah memasang terlalu lama sebelum waktu pemakaian dan salah memilih jalur data. Memasang profil lebih awal boleh, tetapi paket sebaiknya diaktifkan saat sudah tiba. Pastikan juga jalur data tidak tetap mengarah ke SIM utama. Bila sinyal tidak muncul, periksa pengaturan jalur data sebelum menghubungi dukungan.",
    ],
    steps: [
      {
        title: "Pilih destinasi dan paket",
        body: "Buka katalog, pilih negara tujuan, lalu bandingkan paket berdasarkan cakupan, jumlah hari, dan besar kuota.",
      },
      {
        title: "Selesaikan pembayaran",
        body: "Bayar dengan QRIS atau saldo Djiwa Pay. Tunggu konfirmasi pembayaran sebelum melanjutkan ke pemasangan.",
      },
      {
        title: "Pasang eSIM sebelum berangkat",
        body: "Pindai kode pemasangan dari halaman pesanan saat masih tersambung Wi-Fi, lalu beri nama profilnya.",
      },
      {
        title: "Aktifkan saat mendarat",
        body: "Ubah jalur data seluler ke eSIM perjalanan dan nyalakan roaming data khusus untuk profil itu.",
      },
      {
        title: "Uji koneksi",
        body: "Buka peta atau kirim pesan untuk memastikan internet berjalan, dan pastikan jalur data tidak kembali ke SIM utama.",
      },
    ],
    faqs: [
      {
        question: "Apakah eSIM dikirim sebagai kartu fisik?",
        answer:
          "Tidak. Setelah pembayaran terkonfirmasi, eSIM dikirim secara digital ke akun atau halaman pesananmu beserta panduan pemasangan.",
      },
      {
        question: "Metode pembayaran apa saja yang tersedia?",
        answer:
          "Kamu bisa membayar dengan QRIS atau saldo Djiwa Pay. Keduanya tercatat otomatis sehingga tidak perlu mengunggah bukti transfer manual.",
      },
      {
        question: "Kapan waktu terbaik memasang eSIM?",
        answer:
          "Sebelum berangkat, saat masih tersambung Wi-Fi yang stabil. Memasang profil terlalu dekat dengan keberangkatan bisa terasa terburu-buru.",
      },
      {
        question: "Apa kesalahan yang paling sering terjadi?",
        answer:
          "Salah memilih jalur data dan menyalakan roaming pada SIM utama. Pastikan jalur data mengarah ke eSIM perjalanan saat mendarat.",
      },
    ],
    keywords: [
      "beli esim djiwatravel",
      "cara memasang esim",
      "bayar esim pakai qris",
      "aktifkan esim saat mendarat",
    ],
    sources: [
      {
        label: "Bank Indonesia: informasi kanal pembayaran QRIS",
        url: "https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx",
      },
      {
        label: "Apple: memasang eSIM di iPhone",
        url: "https://support.apple.com/en-us/118669",
      },
    ],
    relatedDestinations: [
      { code: "asia", label: "Lihat paket eSIM Asia" },
      { code: "jp", label: "Lihat paket eSIM Jepang" },
    ],
    relatedLinks: [
      {
        guide: "cara-memasang-esim-sebelum-berangkat",
        label: "Cara memasang eSIM sebelum berangkat",
      },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "tiket-pesawat-jakarta-ke-jepang-tips-memilih-jadwal",
    title: "Tiket ke Jepang dari Jakarta: Cara Memilih Jadwal",
    description:
      "Pilih tiket ke Jepang dari Jakarta dengan melihat jam keberangkatan, koneksi, waktu tiba, harga indikatif, dan bagasi. Jadwal menentukan biaya transport bandara.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Memilih jadwal penerbangan dari Jakarta ke Jepang",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/tiket-pesawat-jakarta-ke-jepang-tips-memilih-jadwal.jpg",
    imageAlt: "Traveler membandingkan jadwal penerbangan Jakarta ke Jepang di layar ponsel",
    summary:
      "Memilih jadwal penerbangan ke Jepang bukan sekadar harga termurah. Jam keberangkatan menentukan koneksi di jam sibuk, sementara waktu tiba memengaruhi pilihan transportasi bandara. Harga yang ditampilkan bersifat indikatif dan harus dicek ulang sebelum memesan. Sesuaikan juga bagasi dengan rencana belanja.",
    paragraphs: [
      "Memilih tiket ke Jepang dari Jakarta bukan hanya soal harga termurah. Jam keberangkatan menentukan koneksi di bandara transit yang bisa sangat sibuk. Waktu tiba memengaruhi pilihan transportasi menuju kota. Karena itu bandingkan jadwal dan total waktu perjalanan, bukan hanya angka tiket.",
      "Keberangkatan larut malam sering terasa lebih tenang karena bandara lebih lengang. Namun koneksi pada jam sibuk pagi bisa membuat transfer terasa mepet. Beri waktu cukup bila harus berpindah terminal atau melewati pemeriksaan imigrasi. Penerbangan langsung mengurangi risiko kehilangan koneksi dan bagasi.",
      "Waktu tiba menentukan apakah kamu masih bisa memakai kereta dan bus, atau harus menyiapkan taksi. Tiba pagi memberi ruang untuk mengejar kereta pertama dan menghindari antrean panjang. Tiba malam bisa terasa lebih hemat, tetapi biaya transportasi bandara cenderung lebih tinggi. Sesuaikan dengan rencana hari pertamamu.",
      "Harga yang ditampilkan di halaman pencarian biasanya bersifat indikatif. Artinya, angka itu perkiraan dan bisa berubah saat kamu melanjutkan ke pemesanan. Kurs, pajak, dan bagasi sering mengubah total akhir. Selalu cek ulang harga final sebelum menekan tombol bayar.",
      "Bagasi adalah komponen yang sering terlupakan. Tiket murah kadang tidak menyertakan bagasi tercatat sehingga kamu perlu menambahkannya. Bila berencana membeli banyak oleh-oleh, pilih tarif yang sejak awal mencakup bagasi. Timbang juga berat dan ukuran tas kabin agar tidak bermasalah di gerbang.",
      "Setelah jadwal dipilih, siapkan hal-hal kecil yang membuat perjalanan lancar. Unduh aplikasi maskapai, simpan tiket secara offline, dan aktifkan eSIM sebelum berangkat. Catat jadwal transportasi bandara tujuan sebagai rencana cadangan. Dengan begitu keputusan tiketmu langsung tersambung ke rencana di darat.",
    ],
    steps: [
      {
        title: "Bandingkan total waktu",
        body: "Hitung total waktu dari rumah hingga penginapan, termasuk lama transit, bukan hanya durasi penerbangan.",
      },
      {
        title: "Pertimbangkan jam koneksi",
        body: "Hindari koneksi mepet pada jam sibuk, dan beri waktu ekstra bila harus berpindah terminal.",
      },
      {
        title: "Sesuaikan waktu tiba",
        body: "Cek apakah kereta dan bus bandara masih beroperasi saat kamu tiba, atau siapkan anggaran taksi resmi.",
      },
      {
        title: "Cek harga final",
        body: "Perlakukan harga di halaman pencarian sebagai indikatif, lalu cek ulang total termasuk pajak dan bagasi.",
      },
      {
        title: "Pastikan bagasi",
        body: "Pilih tarif yang mencakup bagasi tercatat bila berencana membeli banyak oleh-oleh, dan cek ukuran tas kabin.",
      },
    ],
    faqs: [
      {
        question: "Apakah harga tiket yang ditampilkan sudah final?",
        answer:
          "Umumnya tidak. Harga di halaman pencarian bersifat indikatif dan dapat berubah karena kurs, pajak, serta tambahan bagasi. Cek ulang sebelum memesan.",
      },
      {
        question: "Apakah tiba pagi selalu lebih baik?",
        answer:
          "Tiba pagi memberi lebih banyak pilihan kereta dan bus, serta waktu untuk beristirahat. Namun pilihan terbaik tetap bergantung pada rencana harimu.",
      },
      {
        question: "Kapan sebaiknya memesan tiket?",
        answer:
          "Tidak ada satu waktu yang pasti. Bandingkan beberapa jadwal dan pastikan total biaya, bagasi, dan waktu transit sudah sesuai kebutuhanmu.",
      },
      {
        question: "Apakah bagasi selalu termasuk dalam harga tiket?",
        answer:
          "Tidak selalu. Sebagian tarif murah hanya mencakup bagasi kabin, sehingga bagasi tercatat perlu ditambahkan dengan biaya tambahan.",
      },
    ],
    keywords: [
      "tiket jakarta ke jepang",
      "memilih jadwal penerbangan",
      "harga indikatif tiket",
      "transportasi bandara jepang",
    ],
    sources: [
      {
        label: "Maskapai Jepang: informasi penerbangan dari Indonesia (Inggris)",
        url: "https://www.ana.co.jp/en/id/",
      },
      {
        label: "Japan Travel: panduan akses bandara",
        url: "https://www.japan.travel/en/plan/airport-access/",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "narita-ke-tokyo-kereta-bus-dan-taksi",
        label: "Narita ke Tokyo: kereta, bus, dan taksi",
      },
      {
        guide: "cara-memilih-kuota-internet-saat-traveling",
        label: "Cara memilih kuota internet saat traveling",
      },
    ],
  },
  {
    slug: "musim-dingin-di-jepang-persiapan-dan-aplikasi",
    title: "Musim Dingin di Jepang: Persiapan dan Aplikasi",
    description:
      "Persiapan musim dingin di Jepang: pakaian berlapis, sarung tangan, alas kaki anti licin, menjaga baterai ponsel, aplikasi cuaca, dan peta offline.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Persiapan musim dingin di Jepang dan aplikasi yang membantu",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/musim-dingin-di-jepang-persiapan-dan-aplikasi.jpg",
    imageAlt: "Traveler berpakaian berlapis memeriksa aplikasi cuaca di jalan bersalju Jepang",
    summary:
      "Musim dingin membawa suhu rendah, angin, dan matahari yang cepat terbenam. Pakaian berlapis, sarung tangan, serta alas kaki anti licin membuat hari lebih nyaman. Baterai ponsel cepat terkuras di suhu dingin, jadi bawa power bank dan simpan peta offline. Aplikasi cuaca resmi membantu menyesuaikan rencana harian.",
    paragraphs: [
      "Musim dingin di Jepang membawa suhu rendah, angin kencang, dan matahari yang cepat terbenam. Hari terasa lebih pendek sehingga waktu untuk mengunjungi tempat terbuka berkurang. Persiapan yang tepat membuat perjalanan tetap nyaman dan aman. Mulailah dari pakaian berlapis, lalu siapkan ponsel dan aplikasi pendukung.",
      "Pakaian berlapis adalah prinsip utama. Lapisan dalam menjaga kehangatan, lapisan tengah menahan panas, dan lapisan luar melindungi dari angin serta hujan salju. Bahan cepat kering lebih nyaman daripada kapas yang lembap. Lepas atau tambah lapisan sesuai kondisi agar tidak kepanasan di dalam ruangan.",
      "Sarung tangan, topi, syal, dan alas kaki anti licin melengkapi lapisan tersebut. Sepatu dengan sol bercorok lebih aman di trotoar yang membeku. Bawa kaus kaki cadangan karena kaki yang basah membuat badan cepat kedinginan. Kaus kaki berbahan wol membantu menjaga hangat saat berjalan jauh.",
      "Suhu dingin membuat baterai ponsel lebih cepat terkuras. Simpan ponsel di kantong dalam yang hangat, bukan di tas luar yang terbuka. Bawa power bank dan kabel yang tahan dingin. Bila ponsel mati mendadak, hangatkan sebentar di dalam jaket sebelum menyalakannya kembali.",
      "Aplikasi cuaca resmi membantu membaca prakiraan, peringatan, dan jam matahari terbit serta terbenam. Aplikasi peta offline berguna saat salju atau hujan mengganggu sinyal. Simpan juga informasi transportasi yang berubah karena cuaca. Dengan begitu rencana harian bisa disesuaikan tanpa panik.",
      "Atur rencana harian mengikuti matahari yang cepat terbenam. Mulai aktivitas luar ruang lebih pagi dan sisakan sore untuk tempat dalam ruangan. Periksa prakiraan setiap malam untuk menentukan pakaian esok hari. Kombinasi persiapan dan aplikasi yang baik membuat musim dingin tetap menyenangkan.",
    ],
    steps: [
      {
        title: "Siapkan pakaian berlapis",
        body: "Susun lapisan dalam, tengah, dan luar dengan bahan cepat kering agar tetap hangat dan tidak lembap.",
      },
      {
        title: "Lengkapi aksesori dingin",
        body: "Bawa sarung tangan, topi, syal, kaus kaki wol, dan sepatu bersol bercorok untuk trotoar yang membeku.",
      },
      {
        title: "Jaga baterai ponsel",
        body: "Simpan ponsel di kantong dalam yang hangat, bawa power bank, dan hindari membiarkannya di udara dingin terbuka.",
      },
      {
        title: "Pasang aplikasi cuaca dan peta offline",
        body: "Siapkan aplikasi cuaca resmi dan simpan peta area yang dikunjungi agar navigasi tetap jalan saat sinyal melemah.",
      },
      {
        title: "Ikuti jam matahari",
        body: "Jadwalkan aktivitas luar ruang lebih pagi dan sesuaikan rencana dengan waktu terbenam serta prakiraan malam.",
      },
    ],
    faqs: [
      {
        question: "Berapa lapisan pakaian yang cukup untuk musim dingin?",
        answer:
          "Umumnya tiga lapisan: dasar, penahan panas, dan pelindung angin. Sesuaikan jumlah lapisan dengan suhu dan aktivitas, lalu lepas seperlunya di dalam ruangan.",
      },
      {
        question: "Bagaimana menjaga ponsel tetap hidup di suhu dingin?",
        answer:
          "Simpan ponsel di kantong dalam yang hangat, bawa power bank, dan hindari memakainya berlama-lama di udara terbuka. Hangatkan ponsel sebelum menyalakannya bila mati mendadak.",
      },
      {
        question: "Aplikasi apa yang perlu disiapkan sebelum ke Jepang?",
        answer:
          "Aplikasi cuaca resmi untuk prakiraan dan peringatan, serta peta offline sebagai cadangan saat sinyal melemah di tengah cuaca buruk.",
      },
      {
        question: "Kapan waktu terbaik beraktivitas pada musim dingin?",
        answer:
          "Mulai aktivitas luar ruang lebih pagi karena matahari cepat terbenam, dan sisakan sore untuk tempat dalam ruangan atau perjalanan kembali.",
      },
    ],
    keywords: [
      "musim dingin di jepang",
      "persiapan pakaian musim dingin",
      "aplikasi cuaca jepang",
      "peta offline jepang",
    ],
    sources: [
      {
        label: "Japan Travel: cuaca dan musim di Jepang",
        url: "https://www.japan.travel/en/plan/weather/",
      },
      {
        label: "Badan Meteorologi Jepang: informasi cuaca (Inggris)",
        url: "https://www.data.jma.go.jp/mscweb/en/",
      },
      {
        label: "Japan Travel: destinasi Tokyo dan wilayah Kanto",
        url: "https://www.japan.travel/en/destinations/kanto/tokyo/",
      },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "checklist-persiapan-ke-jepang",
        label: "Checklist persiapan ke Jepang",
      },
      {
        guide: "cara-memilih-kuota-internet-saat-traveling",
        label: "Cara memilih kuota internet saat traveling",
      },
    ],
  },
];
