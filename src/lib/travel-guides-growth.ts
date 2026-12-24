import type { TravelGuide } from "./travel-guides";

/**
 * Ten growth guides published in the 2026-12-24 batch: each targets a question travelers ask
 * before, during, or after a trip (WhatsApp numbers, prepaid plans, top-ups, landing steps,
 * destination networks, payments, and remote work). Every source is an official provider or
 * government page, and the copy is written in plain Indonesian without prices or stale dates.
 */
const DATE = "2026-12-24";

export const growthGuides: readonly TravelGuide[] = [
  {
    slug: "apakah-esim-mengubah-nomor-whatsapp",
    howTo: true,
    title: "Apakah eSIM Mengubah Nomor WhatsApp? Ini Jawabannya",
    description:
      "Memasang eSIM perjalanan tidak mengubah nomor atau akun WhatsApp. Akun terikat pada nomor, bukan pada kartu. Begini cara memastikan WhatsApp tetap aktif saat ke luar negeri.",
    eyebrow: "PANDUAN eSIM",
    heading: "Apakah eSIM mengubah nomor WhatsApp? Ini yang perlu dipahami",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "4 menit baca",
    image: "/assets/guides/apakah-esim-mengubah-nomor-whatsapp.jpg",
    imageAlt: "Ilustrasi traveler memeriksa nomor WhatsApp sambil mengganti eSIM di ponsel",
    summary:
      "Akun WhatsApp terikat pada nomor teleponmu, bukan pada kartu SIM. Memasang eSIM perjalanan sebagai jalur data tidak mengubah nomor WhatsApp yang sudah terdaftar. Biarkan SIM Indonesia tetap aktif untuk SMS dan kode OTP, dan jangan menekan opsi Ganti Nomor kecuali kamu memang ingin memindahkan akun ke nomor lain.",
    paragraphs: [
      "Akun WhatsApp tidak disimpan di dalam kartu SIM. Saat kamu mendaftar, WhatsApp mengikat akun pada nomor telepon yang kamu verifikasi. Selama nomor itu masih aktif dan kode verifikasi bisa diterima, akunmu tetap bisa dibuka, bahkan ketika kamu berada di luar negeri dan memakai data internet dari eSIM perjalanan.",
      "eSIM perjalanan adalah profil data tambahan, bukan pengganti nomor telepon. Paket data untuk turis umumnya tidak menyertakan nomor telepon atau SMS, jadi eSIM ini tidak bisa dipakai untuk mengubah nomor WhatsApp. Ponselmu hanya memakai eSIM tersebut sebagai jalur internet, sementara SIM Indonesia tetap menyimpan nomor asli.",
      "Karena akun terikat pada nomor, langkah paling penting adalah menjaga nomor Indonesia tetap dapat menerima SMS. Bila ponselmu mendukung dua kartu aktif, biarkan SIM Indonesia berada di slot lain dengan SMS tetap menyala. Jika nomor tersebut dinonaktifkan, tidak terjangkau jaringan, atau profilnya dihapus, verifikasi ulang bisa menjadi sulit saat kamu berada jauh dari rumah.",
      "Di aplikasi WhatsApp ada menu untuk memindahkan akun ke nomor baru. Menu ini memang mengubah nomor yang terdaftar pada akunmu. Jangan menekan opsi Ganti Nomor hanya karena kamu memasang eSIM perjalanan. Selama kamu tidak memilih menu itu dan tidak mendaftar ulang dengan nomor baru, nomor WhatsApp-mu tidak berubah.",
      "Pada iPhone yang mendukung dua nomor, kamu bisa mengatur nomor mana yang dipakai untuk data, panggilan, dan pesan. Manfaatkan pengaturan itu agar data seluler mengarah ke eSIM perjalanan, sedangkan nomor Indonesia tetap dipakai untuk panggilan dan SMS penting. Dengan pemisahan ini, WhatsApp tetap bekerja lewat internet eSIM tanpa mengubah identitas akun.",
      "Setelah tiba di tujuan, uji kirim pesan ke keluarga atau ke dirimu sendiri untuk memastikan koneksi berjalan. Bila pesan tidak terkirim, periksa jalur data dan status eSIM sebelum menyimpulkan masalah pada akun. Hindari keluar dari akun atau memasang ulang WhatsApp kecuali benar-benar diperlukan, karena proses verifikasi ulang membutuhkan nomor yang aktif.",
    ],
    steps: [
      {
        title: "Cek jalur data eSIM",
        body: "Buka pengaturan seluler, pilih eSIM perjalanan sebagai jalur data, lalu nyalakan roaming data untuk profil itu.",
      },
      {
        title: "Biarkan nomor Indonesia aktif",
        body: "Pertahankan SIM Indonesia di slot lain dengan SMS menyala agar kode OTP bank dan layanan tetap bisa diterima.",
      },
      {
        title: "Jangan tekan Ganti Nomor",
        body: "Menu Ganti Nomor di WhatsApp memang mengganti nomor akun. Lewati menu itu selama eSIM perjalanan hanya dipakai sebagai data.",
      },
      {
        title: "Uji pesan setelah tiba",
        body: "Kirim pesan percobaan untuk memastikan internet eSIM bekerja. Bila gagal, periksa jalur data sebelum mengubah apa pun di akun.",
      },
      {
        title: "Simpan akses verifikasi",
        body: "Pastikan nomor dan kata sandi akun bisa diakses dari jauh, agar pemulihan akun tidak bergantung pada satu perangkat.",
      },
    ],
    faqs: [
      {
        question: "Apakah nomor WhatsApp berubah kalau saya memasang eSIM perjalanan?",
        answer:
          "Tidak. eSIM perjalanan hanya menjadi jalur data internet. Nomor WhatsApp tetap terikat pada nomor yang kamu verifikasi saat mendaftar, biasanya nomor SIM Indonesia.",
      },
      {
        question: "Bagaimana WhatsApp tetap bisa dipakai di luar negeri?",
        answer:
          "WhatsApp bekerja lewat koneksi internet. Selama eSIM perjalanan aktif sebagai jalur data, pesan dan panggilan aplikasi tetap berjalan tanpa mengubah nomor akun.",
      },
      {
        question: "Apa yang harus dihindari agar nomor tidak berubah?",
        answer:
          "Jangan menekan opsi Ganti Nomor dan jangan mendaftar ulang dengan nomor baru. Cukup pilih eSIM sebagai jalur data dan biarkan nomor Indonesia menerima SMS.",
      },
      {
        question: "Perlukah SIM Indonesia tetap dipasang?",
        answer:
          "Sangat disarankan. Nomor Indonesia dibutuhkan untuk kode OTP dan verifikasi layanan. Biarkan tetap aktif di slot lain selagi eSIM perjalanan dipakai untuk data.",
      },
    ],
    keywords: [
      "apakah esim mengubah nomor whatsapp",
      "esim dan whatsapp",
      "nomor whatsapp saat di luar negeri",
      "whatsapp tetap aktif pakai esim",
    ],
    sources: [
      {
        label: "WhatsApp Help Center: nomor telepon dan akun",
        url: "https://faq.whatsapp.com/1068436057886812",
      },
      {
        label: "Apple: memakai dua nomor pada satu iPhone",
        url: "https://support.apple.com/en-us/109317",
      },
    ],
    relatedDestinations: [
      { code: "asia", label: "Lihat paket eSIM Asia" },
      { code: "jp", label: "Lihat paket eSIM Jepang" },
    ],
    relatedLinks: [
      {
        guide: "cara-menerima-otp-dan-whatsapp-saat-di-luar-negeri",
        label: "Terima OTP dan WhatsApp di luar negeri",
      },
      {
        guide: "apa-itu-esim-panduan-lengkap-traveler",
        label: "Apa itu eSIM, panduan lengkap",
      },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "esim-amerika-serikat-panduan-traveler-indonesia",
    title: "eSIM Amerika Serikat untuk Traveler Indonesia: Panduan Lengkap",
    description:
      "Panduan eSIM Amerika Serikat untuk traveler Indonesia: syarat perangkat, perbedaan jaringan antarnegara bagian, waktu pemasangan, dan dokumen masuk yang perlu disiapkan.",
    eyebrow: "PANDUAN AMERIKA",
    heading: "eSIM Amerika Serikat: siapkan perangkat dan jaringan sebelum berangkat",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/esim-amerika-serikat-panduan-traveler-indonesia.jpg",
    imageAlt: "Ilustrasi traveler Indonesia memasang eSIM sebelum perjalanan ke Amerika Serikat",
    summary:
      "Ponsel harus mendukung eSIM dan tidak terkunci operator sebelum memakai eSIM Amerika Serikat. Amerika Serikat sangat luas dan jaringan antarnegara bagian bisa berbeda, jadi cocokkan pita jaringan perangkatmu dengan operator yang dipakai paket. Siapkan dan pasang eSIM sebelum berangkat, dan urus dokumen masuk bila memakai ESTA.",
    paragraphs: [
      "Memakai eSIM Amerika Serikat memerlukan dua syarat di sisi perangkat: ponsel mendukung eSIM dan tidak terkunci operator. Perangkat yang terkunci hanya menerima profil dari operator tertentu, sehingga eSIM perjalanan tidak bisa dipasang. Cek nomor model lengkap dan status kunci operator sebelum membeli paket.",
      "Amerika Serikat sangat luas, dan jaringan tidak seragam antarnegara bagian. Operator besar punya peta cakupan yang berbeda, terutama di kota kecil, jalur pegunungan, dan taman nasional. Cocokkan pita jaringan perangkatmu dengan operator yang dipakai paket; ponsel yang mendukung pita lebih banyak biasanya lebih luwes di berbagai wilayah.",
      "Karena jangkauan berbeda antarwilayah, jangan hanya berpatokan pada peta cakupan kota besar. Bila rute mencakup pedesaan atau taman nasional, siapkan rencana cadangan: unduh peta offline, simpan alamat dalam teks, dan catat nomor penting. Ini membantu saat sinyal melemah atau hilang di jalan.",
      "Pasang eSIM sebelum berangkat saat masih ada WiFi rumah. Setelah mendarat, pilih eSIM sebagai jalur data dan nyalakan roaming data untuk profil itu. Jangan mengandalkan WiFi bandara untuk pemasangan karena koneksi publik kadang meminta halaman masuk dan bisa lambat.",
      "Dokumen masuk juga perlu disiapkan dari jauh hari. Untuk pemegang paspor Indonesia yang memenuhi syarat program tertentu, dokumen bisa diurus lewat ESTA resmi. Pastikan hanya memakai situs resmi, dan bila belum memenuhi syarat, ikuti prosedur visa yang berlaku.",
      "Selama perjalanan, pantau pemakaian data karena banyak aktivitas bergantung pada ponsel: peta, pesan, pemesanan tiket, dan mencari tempat makan. Simpan bukti pesanan dan instruksi paket di tempat aman agar bisa diakses bila butuh bantuan. Bila ada kendala, hubungi dukungan resmi sebelum menghapus profil eSIM.",
    ],
    steps: [
      {
        title: "Cek perangkat dan kunci operator",
        body: "Pastikan ponsel mendukung eSIM dan tidak terkunci ke operator tertentu. Cek nomor model lengkap bila perlu menghubungi produsen.",
      },
      {
        title: "Cocokkan pita jaringan dan operator",
        body: "Bandingkan pita jaringan perangkatmu dengan operator yang dipakai paket, terutama bila rute mencakup kota kecil atau taman nasional.",
      },
      {
        title: "Pasang eSIM sebelum berangkat",
        body: "Selesaikan pemasangan saat masih ada WiFi stabil. Setelah tiba, pilih eSIM sebagai jalur data dan nyalakan roaming data untuk profil itu.",
      },
      {
        title: "Siapkan dokumen masuk",
        body: "Urus dokumen perjalanan lebih awal. Bila memenuhi syarat, gunakan situs ESTA resmi; bila tidak, ikuti prosedur visa yang berlaku.",
      },
      {
        title: "Unduh peta offline",
        body: "Simpan peta area yang akan dikunjungi agar tetap bisa dibuka saat sinyal lemah. Simpan juga alamat penginapan dan rute penting.",
      },
    ],
    faqs: [
      {
        question: "Apakah semua ponsel bisa memakai eSIM Amerika Serikat?",
        answer:
          "Tidak. Ponsel harus mendukung eSIM dan tidak terkunci operator. Perangkat yang terkunci hanya menerima profil dari operator tertentu, sehingga eSIM perjalanan tidak dapat dipasang.",
      },
      {
        question: "Mengapa jaringan di Amerika Serikat terasa berbeda antarnegara bagian?",
        answer:
          "Negara bagian yang luas memiliki cakupan operator yang tidak seragam. Kota besar biasanya kuat, sedangkan pedesaan, pegunungan, dan taman nasional bisa lemah. Cocokkan pita jaringan perangkat dengan paket yang dipilih.",
      },
      {
        question: "Kapan sebaiknya eSIM Amerika Serikat dipasang?",
        answer:
          "Pasang saat masih ada WiFi stabil, idealnya sebelum berangkat. Setelah tiba, cukup pilih eSIM sebagai jalur data dan nyalakan roaming data untuk profil tersebut.",
      },
      {
        question: "Apakah ESTA wajib untuk semua traveler Indonesia?",
        answer:
          "Tidak. ESTA hanya untuk yang memenuhi syarat program terkait. Bila tidak memenuhi syarat, dokumen masuk diurus lewat prosedur visa yang berlaku. Selalu gunakan situs resmi.",
      },
    ],
    keywords: [
      "esim amerika serikat",
      "esim as untuk traveler indonesia",
      "internet di amerika serikat",
      "panduan esim amerika",
    ],
    sources: [
      {
        label: "CBP: pendaftaran ESTA resmi Amerika Serikat",
        url: "https://esta.cbp.dhs.gov/",
      },
      {
        label: "Apple: memakai eSIM saat bepergian",
        url: "https://support.apple.com/en-us/118227",
      },
      {
        label: "Google: dukungan eSIM di ponsel Pixel",
        url: "https://support.google.com/pixelphone/answer/9449293",
      },
    ],
    relatedDestinations: [{ code: "us", label: "Lihat paket eSIM Amerika Serikat" }],
    relatedLinks: [
      { guide: "cara-cek-hp-kompatibel-esim", label: "Cek HP kompatibel eSIM" },
      { guide: "cara-memasang-esim-sebelum-berangkat", label: "Cara memasang eSIM" },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "cara-isi-ulang-dan-perpanjang-esim",
    howTo: true,
    title: "Cara Isi Ulang dan Perpanjang eSIM Saat Traveling",
    description:
      "Cara membedakan paket eSIM sekali habis dan yang bisa diisi ulang, memeriksa masa aktif saat menambah kuota, serta membaca sisa kuota dari pengaturan ponsel.",
    eyebrow: "PANDUAN eSIM",
    heading: "Isi ulang dan perpanjang eSIM: bedakan paket sekali habis dan paket refill",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "4 menit baca",
    image: "/assets/guides/cara-isi-ulang-dan-perpanjang-esim.jpg",
    imageAlt: "Ilustrasi traveler memeriksa sisa kuota eSIM sebelum melakukan isi ulang",
    summary:
      "Paket eSIM ada yang sekali habis dan ada yang bisa diisi ulang. Cek masa aktif dan apakah isi ulang menambah hari, bukan hanya kuota. Sisa kuota bisa diperkirakan dari pengaturan data ponsel, walau angkanya tidak sama persis dengan catatan operator. Bila paket tidak bisa diisi ulang, beli paket baru dengan hati-hati agar tidak dobel.",
    paragraphs: [
      "Paket eSIM tidak semuanya sama. Sebagian paket sekali habis: begitu kuota terpakai, paket tidak bisa ditambah dan kamu perlu membeli paket baru. Sebagian lain bisa diisi ulang, sehingga kuota bertambah tanpa memasang profil baru. Ketahui jenis paketmu sebelum berangkat agar tidak bingung di tengah perjalanan.",
      "Untuk paket yang bisa diisi ulang, periksa dua hal: apakah isi ulang hanya menambah kuota atau juga memperpanjang masa aktif. Sebagian paket memperpanjang jumlah hari, sebagian menambah kuota saja. Keduanya berbeda, jadi baca detail produk dan simpan ketentuannya.",
      "Cek sisa kuota dari pengaturan ponsel. Angka pemakaian pada perangkat adalah perkiraan, bukan catatan resmi operator, sehingga bisa berbeda dengan sisa kuota sebenarnya. Gunakan angka itu sebagai indikator untuk mengatur kebiasaan, bukan sebagai jaminan saldo tersisa.",
      "Bila paketmu tidak bisa diisi ulang, beli paket baru sebelum kuota benar-benar habis. Catat kapan paket lama berakhir agar tidak memasang dua paket yang tumpang tindih. Bila paket lama masih aktif, tentukan jalur data yang dipakai supaya tidak dobel.",
      "Simpan bukti pesanan, kode aktivasi, dan petunjuk paket di tempat aman. Saat meminta bantuan, sertakan nomor pesanan dan jenis ponsel. Jangan menghapus profil yang masih aktif dan jangan mengirim kode QR, IMEI, atau EID ke saluran tidak resmi.",
      "Sebelum memperpanjang, perkirakan sisa hari perjalanan dan pola pemakaianmu. Bila kuota menipis karena video atau hotspot, pertimbangkan mengurangi aktivitas berat atau menunggu WiFi. Isi ulang yang terencana lebih hemat daripada membeli paket baru karena panik di hari terakhir.",
    ],
    steps: [
      {
        title: "Kenali jenis paketmu",
        body: "Baca detail produk untuk tahu apakah paket sekali habis atau bisa diisi ulang. Simpan ketentuan masa aktif dan kuota sebelum berangkat.",
      },
      {
        title: "Cek sisa kuota di ponsel",
        body: "Buka pengaturan data seluler dan lihat pemakaian pada jalur eSIM. Angka perangkat adalah perkiraan, jadi gunakan sebagai indikator.",
      },
      {
        title: "Periksa apakah isi ulang memperpanjang hari",
        body: "Sebagian isi ulang hanya menambah kuota, sebagian menambah masa aktif. Pastikan pilihanmu menutup sisa hari perjalanan.",
      },
      {
        title: "Beli paket baru bila tidak bisa diisi ulang",
        body: "Lakukan sebelum kuota habis, lalu tentukan jalur data aktif agar paket lama dan baru tidak tumpang tindih.",
      },
      {
        title: "Simpan bukti pesanan",
        body: "Simpan kode aktivasi dan bukti pembelian terpisah dari kode QR, agar bisa diberikan ke dukungan resmi saat diperlukan.",
      },
    ],
    faqs: [
      {
        question: "Bagaimana tahu paket eSIM saya bisa diisi ulang?",
        answer:
          "Periksa detail produk di halaman paket. Sebagian paket menyebut bisa diisi ulang, sebagian bersifat sekali habis dan memerlukan pembelian paket baru.",
      },
      {
        question: "Apakah isi ulang selalu memperpanjang masa aktif?",
        answer:
          "Tidak selalu. Sebagian isi ulang hanya menambah kuota tanpa menambah hari. Baca ketentuan paket agar masa aktif tetap menutup seluruh perjalanan.",
      },
      {
        question: "Apakah angka pemakaian di ponsel pasti sama dengan sisa kuota?",
        answer:
          "Tidak. Angka pada perangkat adalah perkiraan karena perhitungan operator bisa berbeda. Gunakan sebagai indikator untuk mengatur pemakaian.",
      },
      {
        question: "Apa yang harus disimpan untuk berjaga-jaga?",
        answer:
          "Simpan bukti pesanan, kode aktivasi, dan petunjuk paket. Jangan menghapus profil aktif dan jangan membagikan kode QR atau identitas perangkat ke saluran tidak resmi.",
      },
    ],
    keywords: [
      "cara isi ulang esim",
      "perpanjang masa aktif esim",
      "esim sekali habis atau bisa diisi ulang",
      "top up esim traveling",
    ],
    sources: [
      {
        label: "Apple: melihat dan mengatur penggunaan data seluler",
        url: "https://support.apple.com/en-us/109323",
      },
      {
        label: "Google: dukungan eSIM di ponsel Pixel",
        url: "https://support.google.com/pixelphone/answer/9449293",
      },
    ],
    relatedDestinations: [
      { code: "asia", label: "Lihat paket eSIM Asia" },
      { code: "jp", label: "Lihat paket eSIM Jepang" },
    ],
    relatedLinks: [
      {
        guide: "kuota-esim-habis-saat-di-luar-negeri-apa-yang-dilakukan",
        label: "Kuota eSIM habis, apa yang dilakukan",
      },
      {
        guide: "arti-kuota-harian-fup-unlimited-paket-esim",
        label: "Arti kuota harian, FUP, dan unlimited",
      },
      { to: "/catalog", label: "Bandingkan paket eSIM" },
    ],
  },
  {
    slug: "cara-mengaktifkan-esim-setelah-mendarat",
    howTo: true,
    title: "Cara Mengaktifkan eSIM Setelah Mendarat di Bandara",
    description:
      "Urutan mengaktifkan eSIM setelah mendarat: matikan mode pesawat, arahkan jalur data, cek daftar SIM, tunggu pendaftaran jaringan, dan simpan kode pengaktifan.",
    eyebrow: "PANDUAN eSIM",
    heading: "Mengaktifkan eSIM setelah mendarat: urutan yang menghindari koneksi gagal",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "4 menit baca",
    image: "/assets/guides/cara-mengaktifkan-esim-setelah-mendarat.jpg",
    imageAlt: "Ilustrasi traveler menyalakan eSIM tepat setelah mendarat di bandara tujuan",
    summary:
      "Setelah mendarat, matikan mode pesawat, pastikan jalur data seluler mengarah ke eSIM perjalanan, lalu tunggu ponsel mendaftar ke jaringan setempat. Jangan menghapus profil eSIM bila belum tersambung; simpan kode QR atau kode aktivasi. Unduh peta offline sebelum berangkat karena rute transportasi umum tidak tersedia saat peta offline.",
    paragraphs: [
      "Setelah mendarat, matikan mode pesawat. Mode pesawat memutus semua radio, jadi eSIM tidak bisa mendaftar jaringan selama masih aktif. Tunggu hingga layar menampilkan nama operator atau indikator sinyal, lalu lanjutkan ke pengaturan.",
      "Pastikan jalur data seluler mengarah ke eSIM perjalanan. Buka daftar SIM, pilih eSIM tersebut, dan nyalakan roaming data untuk profil itu. Bila jalur data masih mengarah ke SIM Indonesia, ponsel bisa mencoba roaming operator rumah dan menimbulkan biaya tak terduga.",
      "Periksa apakah profil eSIM benar-benar terdaftar di daftar SIM. Profil yang sudah dipasang tetapi tidak muncul biasanya perlu dipasang ulang dengan kode dari penyedia. Bila eSIM belum tersambung, bersabar sebentar karena pendaftaran jaringan bisa memerlukan waktu beberapa menit.",
      "Jangan menghapus profil eSIM hanya karena belum tersambung. Banyak profil hanya bisa dipasang sekali, sehingga menghapusnya bisa membuatmu kehilangan paket. Simpan kode QR atau kode aktivasi sejak awal, dan simpan juga bukti pesanan di tempat aman.",
      "Selagi menunggu koneksi, gunakan peta offline yang sudah diunduh sebelum berangkat. Peta offline membantu untuk area yang sudah diunduh, tetapi beberapa fitur seperti rute transportasi umum tidak tersedia. Karena itu, simpan rute penting saat masih tersambung internet.",
      "Bila setelah beberapa menit tetap tidak ada sinyal, coba pindah ke area terbuka, aktifkan lalu matikan mode pesawat sekali, atau mulai ulang ponsel. Jika masih gagal, hubungi dukungan resmi dengan menyertakan nomor pesanan, jenis ponsel, dan pesan kesalahan. Jangan menghapus profil sebelum mendapat instruksi.",
    ],
    steps: [
      {
        title: "Matikan mode pesawat",
        body: "Setelah mendarat, matikan mode pesawat agar eSIM bisa mencari jaringan. Tunggu indikator sinyal atau nama operator muncul.",
      },
      {
        title: "Arahkan jalur data ke eSIM",
        body: "Buka daftar SIM, pilih eSIM perjalanan, lalu nyalakan roaming data untuk profil tersebut agar internet aktif.",
      },
      {
        title: "Cek daftar SIM",
        body: "Pastikan profil eSIM terdaftar. Bila tidak muncul, gunakan kode dari penyedia untuk memasang ulang, bukan menghapus sembarang profil.",
      },
      {
        title: "Tunggu pendaftaran jaringan",
        body: "Pendaftaran bisa memakan waktu beberapa menit. Bila tetap gagal, coba pindah lokasi atau mulai ulang ponsel.",
      },
      {
        title: "Simpan kode pengaktifan",
        body: "Simpan kode QR atau kode aktivasi sejak awal. Jangan menghapus profil yang belum tersambung karena banyak eSIM hanya bisa dipasang sekali.",
      },
    ],
    faqs: [
      {
        question: "Mengapa eSIM tidak langsung tersambung setelah mendarat?",
        answer:
          "Pendaftaran jaringan bisa memerlukan beberapa menit, terutama saat bandara sibuk. Pastikan mode pesawat dimatikan, jalur data mengarah ke eSIM, dan roaming data untuk profil itu menyala.",
      },
      {
        question: "Apakah profil eSIM boleh dihapus bila tidak tersambung?",
        answer:
          "Jangan terburu-buru menghapus. Banyak profil hanya bisa dipasang sekali, sehingga menghapusnya bisa membuat paket hilang. Hubungi dukungan resmi bila pemasangan bermasalah.",
      },
      {
        question: "Bisakah peta offline menggantikan internet?",
        answer:
          "Tidak sepenuhnya. Peta offline membantu untuk area yang sudah diunduh, tetapi fitur seperti rute transportasi umum tidak tersedia. Simpan rute penting saat masih online.",
      },
      {
        question: "Apa yang perlu disiapkan sebelum berangkat?",
        answer:
          "Simpan kode QR atau kode aktivasi, unduh peta offline, dan simpan alamat penginapan serta rute penting. Dengan begitu, saat baru mendarat kamu tidak bergantung pada koneksi.",
      },
    ],
    keywords: [
      "cara mengaktifkan esim setelah mendarat",
      "esim tidak tersambung di bandara",
      "aktifkan esim di luar negeri",
      "langkah aktivasi esim",
    ],
    sources: [
      {
        label: "Apple: memakai eSIM saat bepergian",
        url: "https://support.apple.com/en-us/118227",
      },
      { label: "Apple: mengatur eSIM di iPhone", url: "https://support.apple.com/en-us/118669" },
      {
        label: "Google Maps: mengunduh peta offline",
        url: "https://support.google.com/maps/answer/6291838",
      },
    ],
    relatedDestinations: [
      { code: "jp", label: "Lihat paket eSIM Jepang" },
      { code: "sg", label: "Lihat paket eSIM Singapura" },
      { code: "asia", label: "Lihat paket eSIM Asia" },
    ],
    relatedLinks: [
      {
        guide: "kapan-memasang-dan-mengaktifkan-esim",
        label: "Kapan memasang dan mengaktifkan eSIM",
      },
      {
        guide: "esim-tidak-ada-sinyal-cara-mengatasi",
        label: "eSIM tidak ada sinyal, cara mengatasi",
      },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "esim-turki-istanbul-kapadokia",
    title: "eSIM Turki: Istanbul, Kapadokia dan Aturan IMEI Ponsel",
    description:
      "Panduan eSIM Turki untuk traveler Indonesia: aturan IMEI ponsel bagi perangkat dari luar negeri, cakupan jaringan di Istanbul dan Anatolia, serta tips sebelum berangkat.",
    eyebrow: "PANDUAN TURKI",
    heading: "eSIM Turki: pahami aturan IMEI, cakupan jaringan, dan waktu tinggal",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/esim-turki-istanbul-kapadokia.jpg",
    imageAlt:
      "Traveler berdiri di teras batu menghadap lembah berbatu khas Kapadokia sambil memegang ponsel dengan eSIM Turki",
    summary:
      "Ponsel dari luar negeri umumnya bisa dipakai di Turki hingga 120 hari tanpa registrasi IMEI. Setelah jendela itu lewat, IMEI perlu didaftarkan lewat sistem resmi agar tetap tersambung. Paket data untuk turis tidak memperpanjang batas waktu tersebut. Cakupan jaringan kuat di Istanbul dan merata di kota besar Anatolia.",
    paragraphs: [
      "Ponsel yang dibeli di luar Turki bisa dipakai dengan jaringan setempat sampai jangka waktu tertentu tanpa registrasi IMEI. Setelah masa itu lewat, ponsel bisa kehilangan akses ke jaringan seluler Turki kecuali IMEI-nya didaftarkan. Karena itu, pahami aturan ini sebelum merencanakan perjalanan panjang.",
      "Registrasi IMEI dilakukan lewat sistem resmi e-Devlet. Prosedurnya ditujukan terutama bagi penduduk dan pemilik dokumen Turki, sehingga wisatawan biasanya tidak bisa menyelesaikannya dengan mudah. Untuk kunjungan singkat, jendela waktu sebelum registrasi umumnya masih cukup.",
      "Paket data untuk turis tidak memperpanjang jendela waktu tersebut. Mengganti eSIM atau membeli paket baru tidak mereset hitungan; batas waktu mengikuti perangkat dan kebijakan otoritas. Jangan berasumsi bahwa paket data baru akan memperpanjang masa pakai ponsel.",
      "Cakupan jaringan di Istanbul umumnya kuat, termasuk area wisata populer. Di Kapadokia dan kota besar Anatolia, sinyal biasanya masih memadai, tetapi di jalur pedesaan atau area terbuka bisa lebih lemah. Simpan peta offline untuk perjalanan darat antarkota.",
      "Sebelum berangkat, pasang eSIM dan pastikan perangkat mendukung serta tidak terkunci operator. Setelah tiba, pilih eSIM sebagai jalur data dan nyalakan roaming untuk profil itu. Bila berencana tinggal lebih lama, cek ketentuan resmi terbaru tentang batas waktu dan registrasi IMEI.",
      "Catat tanggal kedatanganmu bila akan tinggal mendekati batas waktu. Bila masa pakai ponsel berakhir di tengah perjalanan, rencanakan cara tetap terhubung, misalnya memakai perangkat lain atau WiFi. Untuk keputusan penting, selalu ikuti informasi resmi otoritas telekomunikasi Turki.",
    ],
    steps: [
      {
        title: "Hitung lama tinggal dan batas waktu",
        body: "Perkirakan lama perjalanan terhadap batas waktu pemakaian ponsel asing. Rencanakan lebih awal bila tinggal mendekati batas itu.",
      },
      {
        title: "Siapkan perangkat yang tepat",
        body: "Pastikan ponsel mendukung eSIM dan tidak terkunci operator. Pasang eSIM sebelum berangkat saat masih ada WiFi stabil.",
      },
      {
        title: "Pilih eSIM sebagai jalur data",
        body: "Setelah tiba, arahkan data seluler ke eSIM Turki dan nyalakan roaming untuk profil itu agar internet aktif.",
      },
      {
        title: "Unduh peta offline",
        body: "Simpan peta Istanbul dan rute Kapadokia untuk perjalanan darat. Peta offline membantu saat sinyal melemah di jalur pedesaan.",
      },
      {
        title: "Cek ketentuan resmi",
        body: "Bila berencana tinggal lama, ikuti informasi resmi otoritas telekomunikasi Turki tentang batas waktu dan registrasi IMEI.",
      },
    ],
    faqs: [
      {
        question: "Berapa lama ponsel asing bisa dipakai di Turki tanpa registrasi IMEI?",
        answer:
          "Umumnya hingga 120 hari. Setelah jendela waktu itu lewat, ponsel perlu IMEI terdaftar lewat sistem resmi agar tetap bisa memakai jaringan setempat. Cek ketentuan terbaru karena aturan dapat berubah.",
      },
      {
        question: "Apakah paket data baru memperpanjang batas waktu IMEI?",
        answer:
          "Tidak. Mengganti eSIM atau membeli paket data baru tidak memperpanjang jendela waktu pemakaian ponsel asing. Batas waktu mengikuti perangkat dan kebijakan otoritas.",
      },
      {
        question: "Bagaimana registrasi IMEI dilakukan?",
        answer:
          "Registrasi dilakukan lewat sistem resmi e-Devlet. Prosedurnya terutama untuk penduduk dengan dokumen Turki, sehingga wisatawan biasanya tidak dapat menyelesaikannya dengan mudah.",
      },
      {
        question: "Bagaimana cakupan jaringan di Kapadokia?",
        answer:
          "Di kota besar dan area wisata, sinyal umumnya memadai. Di jalur pedesaan atau area terbuka bisa lebih lemah, jadi simpan peta offline dan rencana cadangan.",
      },
    ],
    keywords: [
      "esim turki",
      "aturan imei turki",
      "esim istanbul kapadokia",
      "internet di turki untuk turis",
    ],
    sources: [
      {
        label: "BTK: otoritas teknologi dan komunikasi Turki",
        url: "https://www.btk.gov.tr/",
      },
      {
        label: "e-Devlet: layanan IMEI Kaydet (registrasi IMEI)",
        url: "https://www.turkiye.gov.tr/btk-imei-kaydet",
      },
      {
        label: "Apple: memakai eSIM saat bepergian",
        url: "https://support.apple.com/en-us/118227",
      },
    ],
    relatedDestinations: [{ code: "tr", label: "Lihat paket eSIM Turki" }],
    relatedLinks: [
      {
        guide: "esim-regional-atau-per-negara-trip-multi-negara",
        label: "eSIM regional atau per negara",
      },
      { guide: "itinerary-turki-7-hari-istanbul-kapadokia", label: "Itinerary Turki 7 hari" },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "esim-vietnam-hanoi-da-nang-ho-chi-minh",
    title: "eSIM Vietnam: Hanoi, Da Nang dan Ho Chi Minh",
    description:
      "Panduan eSIM Vietnam untuk rute Hanoi, Da Nang, dan Ho Chi Minh: paket lintas wilayah, masa aktif, dokumen e-visa resmi, dan persiapan peta offline.",
    eyebrow: "PANDUAN VIETNAM",
    heading: "eSIM Vietnam: satu paket untuk rute utara, tengah, dan selatan",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "4 menit baca",
    image: "/assets/guides/esim-vietnam-hanoi-da-nang-ho-chi-minh.jpg",
    imageAlt: "Ilustrasi traveler menyusuri Vietnam dari Hanoi hingga Ho Chi Minh dengan eSIM",
    summary:
      "Rute Vietnam dari Hanoi ke Da Nang lalu Ho Chi Minh menuntut paket yang mencakup seluruh Vietnam. Pastikan masa aktif mengikuti lama tinggal, bukan hanya kuota besar. Urus dokumen masuk lewat portal e-visa resmi sebelum berangkat dan simpan salinannya. Siapkan peta offline untuk saat koneksi belum tersambung.",
    paragraphs: [
      "Vietnam membentang dari utara ke selatan, dan rute Hanoi, Da Nang, lalu Ho Chi Minh City biasanya memerlukan penerbangan domestik antarkota. Untuk perjalanan seperti ini, pilih paket yang mencakup seluruh Vietnam, bukan paket yang hanya berlaku di satu wilayah. Bila cakupan paket tidak jelas, buka daftar negara atau wilayahnya sebelum membayar.",
      "Penerbangan domestik dan perpindahan antarkota banyak bergantung pada ponsel: tiket digital, aplikasi pemesanan, peta, dan pesan ke penginapan. Karena itu, koneksi sejak mendarat di bandara pertama membantu kelancaran hari pertama. Simpan salinan tiket dan alamat penginapan yang bisa dibuka tanpa internet.",
      "Pastikan masa aktif paket mengikuti lama tinggal, bukan hanya kuota besar. Enam hari perjalanan dengan perpindahan kota membutuhkan paket yang tetap aktif sampai hari kepulangan. Periksa kapan masa aktif mulai dihitung karena paket berbeda cara aktivasinya.",
      "Dokumen masuk diurus lewat portal e-visa resmi Vietnam. Ajukan sebelum berangkat dan simpan salinan digital serta cetak, agar bisa ditunjukkan saat pemeriksaan. Gunakan hanya kanal resmi dan jangan menyerahkan data ke perantara tidak dikenal.",
      "Siapkan peta offline untuk kota tua Hanoi, jalur menuju Hoi An, dan area sekitar Da Nang. Peta offline membantu saat koneksi belum tersambung, tetapi beberapa fitur navigasi tidak tersedia tanpa internet. Simpan rute penting saat masih online.",
      "Selama berpindah kota, periksa jalur data dan sinyal setelah tiba di tempat baru. Bila eSIM tidak tersambung, jangan langsung menghapus profil; coba mulai ulang ponsel atau pindah lokasi. Hubungi dukungan resmi dengan nomor pesanan bila masalah berlanjut.",
    ],
    steps: [
      {
        title: "Pilih paket yang mencakup seluruh Vietnam",
        body: "Pastikan Hanoi, Da Nang, dan Ho Chi Minh masuk dalam cakupan paket, bukan hanya satu wilayah saja.",
      },
      {
        title: "Cocokkan masa aktif dengan lama tinggal",
        body: "Pilih paket yang tetap aktif sampai hari kepulangan. Periksa kapan masa aktif mulai dihitung.",
      },
      {
        title: "Urus e-visa resmi",
        body: "Ajukan dokumen masuk lewat portal e-visa resmi sebelum berangkat, lalu simpan salinan digital dan cetak.",
      },
      {
        title: "Unduh peta dan dokumen offline",
        body: "Simpan peta Hanoi, Hoi An, dan Da Nang, serta tiket dan alamat penginapan agar bisa dibuka tanpa internet.",
      },
      {
        title: "Periksa koneksi setiap pindah kota",
        body: "Setelah tiba di kota baru, cek jalur data dan sinyal eSIM. Bila gagal, mulai ulang ponsel sebelum menghapus profil.",
      },
    ],
    faqs: [
      {
        question: "Apakah satu paket eSIM bisa mencakup Hanoi, Da Nang, dan Ho Chi Minh?",
        answer:
          "Bisa, asalkan cakupan paket mencantumkan seluruh Vietnam. Periksa daftar cakupan di halaman paket sebelum membeli.",
      },
      {
        question: "Bagaimana cara masuk ke Vietnam?",
        answer:
          "Dokumen masuk diurus lewat portal e-visa resmi Vietnam. Ajukan lebih awal dan simpan salinan digital serta cetak.",
      },
      {
        question: "Apakah peta offline cukup untuk berpindah kota?",
        answer:
          "Peta offline membantu untuk area yang sudah diunduh, tetapi beberapa fitur navigasi membutuhkan internet. Simpan rute penting saat masih online.",
      },
      {
        question: "Kapan masa aktif eSIM mulai dihitung?",
        answer:
          "Tergantung paket. Sebagian dihitung saat profil dipasang, sebagian saat tersambung ke jaringan tujuan. Baca petunjuk paket sebelum membeli.",
      },
    ],
    keywords: [
      "esim vietnam",
      "esim hanoi da nang ho chi minh",
      "internet di vietnam untuk turis",
      "panduan esim vietnam",
    ],
    sources: [
      {
        label: "Portal e-visa resmi Vietnam",
        url: "https://evisa.gov.vn/",
      },
      {
        label: "Apple: memakai eSIM saat bepergian",
        url: "https://support.apple.com/en-us/118227",
      },
    ],
    relatedDestinations: [{ code: "vn", label: "Lihat paket eSIM Vietnam" }],
    relatedLinks: [
      {
        guide: "itinerary-vietnam-6-hari-hanoi-da-nang-ho-chi-minh",
        label: "Itinerary Vietnam 6 hari",
      },
      {
        guide: "esim-regional-atau-per-negara-trip-multi-negara",
        label: "eSIM regional atau per negara",
      },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "esim-india-untuk-traveling",
    title: "eSIM India untuk Traveling: Yang Perlu Diketahui Turis",
    description:
      "Panduan eSIM India untuk turis: kenapa SIM lokal butuh verifikasi dokumen yang rumit, cara mengurus e-visa resmi, dan hal yang perlu dicek sebelum berangkat.",
    eyebrow: "PANDUAN INDIA",
    heading: "eSIM India: pilihan praktis untuk kunjungan singkat",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "4 menit baca",
    image: "/assets/guides/esim-india-untuk-traveling.jpg",
    imageAlt: "Ilustrasi traveler menyiapkan eSIM India sebelum menjelajah kota-kota besar",
    summary:
      "Di India, SIM lokal mensyaratkan verifikasi dokumen yang rumit bagi turis, sehingga eSIM data lebih praktis untuk kunjungan singkat. Urus dokumen masuk lewat e-visa resmi sebelum berangkat. Perhatikan cakupan antarnegara bagian karena jarak dan operator bisa berbeda. Simpan bukti pemasangan dan kontak bantuan di tempat aman.",
    paragraphs: [
      "Di India, membeli SIM lokal sebagai turis umumnya memerlukan proses verifikasi dokumen yang lebih rumit dan bisa memakan waktu. Karena itu, untuk kunjungan singkat, eSIM data sering lebih praktis karena bisa disiapkan sebelum berangkat. Ini bukan berarti SIM lokal tidak mungkin, hanya perlu perencanaan lebih.",
      "Dokumen masuk diurus lewat portal e-visa resmi India. Ajukan lebih awal, simpan salinan digital dan cetak, dan pastikan data yang dimasukkan benar. Gunakan hanya situs resmi agar tidak ada masalah saat kedatangan.",
      "India sangat luas dan layanan jaringan bisa berbeda antarnegara bagian. Sebelum memilih paket, cek cakupan untuk kota-kota di rute perjalananmu. Bila rute mencakup daerah yang lebih terpencil, siapkan rencana cadangan.",
      "Perangkat harus mendukung eSIM dan tidak terkunci operator. Periksa nomor model lengkap dan status kunci sebelum membeli paket. Bila perangkat masih terikat operator, eSIM perjalanan tidak bisa dipasang.",
      "Selain data, siapkan peta offline dan alamat dalam teks untuk kota yang akan dikunjungi. Simpan nomor penting dan kontak darurat. Bila memakai WiFi publik, hindari mengakses layanan sensitif tanpa perlindungan.",
      "Selama perjalanan, pantau pemakaian data dan jalur eSIM. Bila koneksi bermasalah, uji di lokasi berbeda sebelum menyimpulkan gangguan paket. Simpan bukti pesanan dan petunjuk paket agar dukungan resmi bisa membantu lebih cepat.",
    ],
    steps: [
      {
        title: "Urus e-visa resmi lebih awal",
        body: "Ajukan dokumen masuk lewat portal e-visa resmi India dan simpan salinan digital serta cetak.",
      },
      {
        title: "Cek perangkat dan kunci operator",
        body: "Pastikan ponsel mendukung eSIM dan tidak terkunci operator. Cek nomor model lengkap bila perlu.",
      },
      {
        title: "Cocokkan cakupan dengan rute",
        body: "Periksa cakupan paket untuk kota-kota di beberapa negara bagian. Rute terpencil perlu rencana cadangan.",
      },
      {
        title: "Unduh peta dan dokumen offline",
        body: "Simpan peta, alamat, tiket, dan nomor penting agar tetap bisa dibuka saat koneksi tidak tersedia.",
      },
      {
        title: "Siapkan cadangan koneksi",
        body: "Catat WiFi terpercaya atau opsi koneksi lain untuk keadaan darurat selama perjalanan.",
      },
    ],
    faqs: [
      {
        question: "Apakah SIM lokal India sulit didapat turis?",
        answer:
          "Umumnya prosesnya memerlukan verifikasi dokumen yang lebih rumit dan bisa memakan waktu. Untuk kunjungan singkat, eSIM data sering lebih praktis karena bisa disiapkan sebelum berangkat.",
      },
      {
        question: "Bagaimana cara masuk ke India?",
        answer:
          "Dokumen masuk diurus lewat portal e-visa resmi India. Ajukan lebih awal dan simpan salinan digital serta cetak.",
      },
      {
        question: "Apakah cakupan jaringan sama di semua negara bagian?",
        answer:
          "Tidak. Cakupan bisa berbeda antarnegara bagian, terutama di daerah terpencil. Cocokkan paket dengan rute perjalananmu.",
      },
      {
        question: "Apa yang perlu disiapkan sebelum berangkat?",
        answer:
          "Urus e-visa, pastikan perangkat kompatibel dan tidak terkunci, unduh peta offline, dan simpan dokumen serta nomor penting.",
      },
    ],
    keywords: [
      "esim india",
      "esim untuk traveling ke india",
      "internet di india untuk turis",
      "sim lokal india untuk turis",
    ],
    sources: [
      {
        label: "e-Visa resmi India",
        url: "https://indianvisaonline.gov.in/evisa/",
      },
      {
        label: "Apple: memakai eSIM saat bepergian",
        url: "https://support.apple.com/en-us/118227",
      },
    ],
    relatedDestinations: [
      { code: "in", label: "Lihat paket eSIM India" },
      { code: "asia", label: "Lihat paket eSIM Asia" },
    ],
    relatedLinks: [
      { guide: "cara-cek-hp-kompatibel-esim", label: "Cek HP kompatibel eSIM" },
      { guide: "esim-vs-sim-lokal-vs-wifi-portabel", label: "eSIM vs SIM lokal vs WiFi" },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "cara-bayar-esim-dengan-qris-dan-virtual-account",
    howTo: true,
    title: "Cara Bayar eSIM dengan QRIS dan Virtual Account",
    description:
      "Alur membayar eSIM dalam Rupiah: pilih destinasi dan paket, selesaikan checkout, lalu bayar lewat QRIS atau metode lain yang tampil di aplikasi. Simpan bukti pembayaran.",
    eyebrow: "PANDUAN PEMBAYARAN",
    heading: "Membayar eSIM dengan QRIS: alur checkout dalam Rupiah",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "4 menit baca",
    image: "/assets/guides/cara-bayar-esim-dengan-qris-dan-virtual-account.jpg",
    imageAlt: "Ilustrasi traveler memindai kode QRIS untuk membayar eSIM di ponsel",
    summary:
      "Pembelian eSIM di Djiwa Travel dilakukan dalam Rupiah lewat checkout aplikasi. QRIS adalah standar kode QR Bank Indonesia yang bisa dibayar dari mobile banking atau e-wallet. Setelah pembayaran terkonfirmasi, eSIM dikirim digital tanpa kartu fisik. Periksa nominal, batas transaksi, dan simpan bukti pembayaran.",
    paragraphs: [
      "Membeli eSIM di Djiwa Travel dilakukan dalam Rupiah lewat checkout aplikasi. Alurnya sederhana: pilih destinasi dan paket, periksa detail kuota serta masa aktif, lalu lanjut ke halaman checkout. Harga yang perlu kamu bayar sudah tampil di layar sehingga tidak ada konversi mata uang yang membingungkan.",
      "QRIS adalah standar kode QR pembayaran yang dikembangkan Bank Indonesia. Karena itu, banyak mobile banking dan e-wallet dapat memindai QR yang sama. Setelah memilih QRIS, ikuti langkah di layar dan selesaikan pembayaran dari aplikasi bank atau dompet digitalmu.",
      "Di aplikasi, checkout menampilkan pilihan pembayaran yang benar-benar aktif untuk pesananmu. Umumnya kamu bisa memilih QRIS, dan member yang sudah masuk bisa memakai saldo Djiwa Pay. Bila penyedia pembayaran menampilkan nomor virtual account, pastikan nomor dan nominalnya sama persis dengan yang tertulis di checkout sebelum mentransfer.",
      "Pastikan nominal pembayaran sama dengan total pesanan dan tidak terpotong biaya tambahan yang tidak diketahui. Perhatikan pula batas transaksi harian akun bank atau e-wallet-mu, terutama untuk paket bernilai lebih besar. Bila nominal tidak cocok, jangan lanjutkan dan ulangi checkout dari awal.",
      "Setelah pembayaran terkonfirmasi, eSIM dikirim secara digital tanpa kartu fisik. Detail pemasangan bisa dibuka di halaman My eSIM setelah kamu masuk. Simpan bukti pembayaran, kode aktivasi, dan nomor pesanan agar mudah ditelusuri bila perlu bantuan.",
      "Bila status pembayaran belum berubah, tunggu beberapa saat sebelum mencoba lagi agar tidak terjadi pembayaran ganda. Jangan membagikan QR pembayaran atau kode aktivasi ke saluran tidak resmi. Untuk kendala yang berlanjut, hubungi dukungan resmi dengan menyertakan nomor pesanan.",
    ],
    steps: [
      {
        title: "Pilih destinasi dan paket",
        body: "Buka katalog, pilih negara atau wilayah tujuan, lalu bandingkan kuota dan masa aktif sebelum checkout.",
      },
      {
        title: "Periksa total di checkout",
        body: "Pastikan harga, paket, dan data pesanan sudah benar. Harga ditampilkan dalam Rupiah tanpa konversi tambahan.",
      },
      {
        title: "Bayar lewat QRIS",
        body: "Pilih QRIS, pindai kode dari aplikasi bank atau e-wallet, lalu selesaikan pembayaran sampai status berubah.",
      },
      {
        title: "Cek virtual account bila tampil",
        body: "Bila penyedia menampilkan nomor virtual account, cocokkan nomor dan nominalnya dengan pesanan sebelum mentransfer.",
      },
      {
        title: "Simpan bukti pembayaran",
        body: "Simpan bukti pembayaran, kode aktivasi, dan nomor pesanan. eSIM dikirim digital, bukan sebagai kartu fisik.",
      },
    ],
    faqs: [
      {
        question: "Bagaimana cara membayar eSIM di Djiwa Travel?",
        answer:
          "Pembayaran dilakukan dalam Rupiah lewat checkout aplikasi. Metode yang tampil mencakup QRIS, dan member yang sudah masuk bisa memakai saldo Djiwa Pay.",
      },
      {
        question: "Apa itu QRIS?",
        answer:
          "QRIS adalah standar kode QR pembayaran yang dikembangkan Bank Indonesia, sehingga dapat dipindai dari banyak mobile banking dan e-wallet.",
      },
      {
        question: "Apakah eSIM dikirim sebagai kartu fisik?",
        answer:
          "Tidak. Setelah pembayaran terkonfirmasi, eSIM dikirim secara digital. Detail pemasangan dapat dibuka di aplikasi tanpa kartu fisik.",
      },
      {
        question: "Apa yang dilakukan bila pembayaran belum terkonfirmasi?",
        answer:
          "Tunggu beberapa saat sebelum mencoba lagi agar tidak terjadi pembayaran ganda. Bila masih bermasalah, hubungi dukungan resmi dengan nomor pesanan.",
      },
    ],
    keywords: [
      "cara bayar esim qris",
      "bayar esim virtual account",
      "qris untuk esim",
      "checkout esim rupiah",
    ],
    sources: [
      {
        label: "Bank Indonesia: QRIS",
        url: "https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx",
      },
      { label: "Apple: mengatur eSIM di iPhone", url: "https://support.apple.com/en-us/118669" },
    ],
    relatedDestinations: [
      { code: "asia", label: "Lihat paket eSIM Asia" },
      { code: "jp", label: "Lihat paket eSIM Jepang" },
    ],
    relatedLinks: [
      {
        guide: "esim-traveling-cara-kerja-harga-cara-beli",
        label: "Cara kerja dan cara beli eSIM",
      },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
  {
    slug: "esim-jaringan-jepang-docomo-softbank-kddi",
    title: "eSIM Jepang: Jaringan Docomo, SoftBank dan KDDI",
    description:
      "Penjelasan jaringan eSIM Jepang: karakter Docomo, SoftBank, dan KDDI antarwilayah, kenapa area pegunungan atau pulau kecil bisa lemah, dan cara memilih jaringan manual.",
    eyebrow: "PANDUAN JEPANG",
    heading: "Jaringan eSIM Jepang: memilih operator sesuai wilayah kunjungan",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "4 menit baca",
    image: "/assets/guides/esim-jaringan-jepang-docomo-softbank-kddi.jpg",
    imageAlt: "Ilustrasi traveler memeriksa jaringan eSIM Jepang di kota dan pegunungan",
    summary:
      "Kualitas jaringan eSIM Jepang bergantung pada wilayah dan operator yang melayani paket. Docomo, SoftBank, dan KDDI punya karakter jaringan yang berbeda, jadi area pegunungan atau pulau kecil bisa lebih lemah. Periksa jalur data di pengaturan ponsel dan pilih jaringan manual bila paket mengizinkannya. Siapkan rencana cadangan saat sinyal hilang.",
    paragraphs: [
      "Jepang memiliki tiga operator besar yang umum dikenal: NTT Docomo, SoftBank, dan KDDI dengan merek au. Masing-masing punya karakter jaringan dan peta cakupan yang berbeda. Paket eSIM bisa terhubung ke salah satu jaringan mitra, sehingga pengalamanmu bergantung pada operator yang melayani paket tersebut.",
      "Jaringan mana yang paling kuat bergantung pada wilayah. Di kota besar, ketiga operator umumnya memberi cakupan yang baik. Di area pegunungan, pulau kecil, atau jalur terpencil, sinyal bisa lebih terbatas dan berbeda antara satu operator dan lainnya.",
      "Bila paket hanya menyediakan satu jaringan, area terpencil bisa terasa lemah. Untuk rute yang banyak berada di luar kota, pertimbangkan paket yang memberi pilihan jaringan atau siapkan rencana cadangan. Ini penting jika kamu bergantung pada peta dan pesan sepanjang hari.",
      "Periksa jalur data di pengaturan ponsel dan lihat operator mana yang sedang tersambung. Bila paket mengizinkan pemilihan jaringan manual, coba pilih operator lain saat sinyal lemah. Tidak semua paket mengizinkan ini, jadi baca petunjuk paket lebih dulu.",
      "Unduh peta offline sebelum berangkat dan simpan rute penting saat masih online. Peta offline membantu saat sinyal hilang, tetapi tidak menyediakan semua fitur navigasi. Simpan juga alamat penginapan dalam teks agar mudah ditunjukkan.",
      "Bila sinyal tetap lemah di lokasi yang seharusnya terjangkau, uji di tempat lain sebelum menyimpulkan masalah paket. Simpan bukti pesanan dan hubungi dukungan resmi bila perlu. Jangan menghapus profil eSIM sebelum mendapat instruksi yang jelas.",
    ],
    steps: [
      {
        title: "Kenali operator yang melayani paket",
        body: "Baca detail paket untuk tahu jaringan mitra yang dipakai. Ini menentukan operator yang akan tersambung di Jepang.",
      },
      {
        title: "Cocokkan dengan wilayah kunjungan",
        body: "Bila rute banyak ke pegunungan atau pulau kecil, pertimbangkan paket dengan pilihan jaringan atau siapkan cadangan.",
      },
      {
        title: "Periksa jalur data dan operator",
        body: "Lihat pengaturan seluler untuk memastikan eSIM aktif dan operator yang tersambung sudah sesuai.",
      },
      {
        title: "Coba pilih jaringan manual",
        body: "Bila paket mengizinkan, pilih operator lain saat sinyal lemah. Tidak semua paket menyediakan opsi ini.",
      },
      {
        title: "Siapkan rencana saat sinyal hilang",
        body: "Simpan peta offline, alamat penginapan, dan rute penting agar tetap bisa melanjutkan perjalanan.",
      },
    ],
    faqs: [
      {
        question: "Operator besar apa saja di Jepang?",
        answer:
          "NTT Docomo, SoftBank, dan KDDI dengan merek au. Masing-masing punya karakter jaringan dan peta cakupan yang berbeda.",
      },
      {
        question: "Apakah jaringan sama kuat di semua wilayah?",
        answer:
          "Tidak. Kota besar umumnya kuat, sedangkan pegunungan, pulau kecil, dan jalur terpencil bisa lebih terbatas dan berbeda antaroperator.",
      },
      {
        question: "Bisakah saya memilih jaringan manual?",
        answer:
          "Tergantung paket. Sebagian paket mengizinkan pemilihan jaringan manual, sebagian tidak. Baca petunjuk paket sebelum mencoba.",
      },
      {
        question: "Apa yang dilakukan bila sinyal lemah?",
        answer:
          "Uji di lokasi lain, coba pilih jaringan manual bila diizinkan, dan gunakan peta offline. Bila tetap bermasalah, hubungi dukungan resmi dengan nomor pesanan.",
      },
    ],
    keywords: [
      "esim jepang docomo softbank kddi",
      "jaringan esim jepang",
      "operator jepang untuk esim",
      "sinyal esim jepang",
    ],
    sources: [
      {
        label: "NTT Docomo: situs resmi (bahasa Inggris)",
        url: "https://www.docomo.ne.jp/english/",
      },
      { label: "SoftBank: situs resmi (bahasa Inggris)", url: "https://www.softbank.jp/en/" },
      { label: "KDDI au: situs resmi (bahasa Inggris)", url: "https://www.au.com/english/" },
    ],
    relatedDestinations: [{ code: "jp", label: "Lihat paket eSIM Jepang" }],
    relatedLinks: [
      {
        guide: "cara-memilih-esim-untuk-liburan-ke-jepang",
        label: "Cara memilih eSIM untuk liburan ke Jepang",
      },
      {
        guide: "esim-tidak-ada-sinyal-cara-mengatasi",
        label: "eSIM tidak ada sinyal, cara mengatasi",
      },
    ],
  },
  {
    slug: "esim-untuk-kerja-remote-dan-digital-nomad",
    title: "eSIM untuk Kerja Remote dan Digital Nomad",
    description:
      "Panduan memilih eSIM untuk kerja remote dan digital nomad: perkiraan data, aturan hotspot, FUP, koneksi cadangan, dan cara menghitung lama tinggal.",
    eyebrow: "PANDUAN NOMAD",
    heading: "eSIM untuk kerja remote: hitung data, FUP, dan koneksi cadangan",
    publishedAt: DATE,
    updatedAt: DATE,
    readTime: "5 menit baca",
    image: "/assets/guides/esim-untuk-kerja-remote-dan-digital-nomad.jpg",
    imageAlt: "Ilustrasi digital nomad mengerjakan video call dengan eSIM di kafe",
    summary:
      "Kerja remote dan digital nomad membutuhkan data jauh lebih besar daripada pola wisata: video call, unggah file, dan sinkronisasi. Perhatikan FUP dan kecepatan setelah kuota habis, serta aturan hotspot paket. Siapkan koneksi cadangan dan hitung lama tinggal agar masa aktif eSIM tidak habis di tengah pekerjaan.",
    paragraphs: [
      "Kerja remote dan gaya hidup digital nomad membutuhkan data jauh lebih besar daripada pola wisata biasa. Video call, unggah file, sinkronisasi penyimpanan awan, dan berbagi hotspot ke laptop termasuk aktivitas berat. Perkirakan kebutuhan ini sejak sebelum memilih paket.",
      "Video call menghabiskan data lebih cepat daripada chatting dan menjelajah teks. Unggahan berkas besar dan pencadangan foto bisa menambah pemakaian dengan cepat. Bila pekerjaanmu bergantung pada koneksi stabil, jangan hanya menghitung kuota, tetapi juga kualitas dan kecepatan jaringan.",
      "Aturan hotspot berbeda antarpaket. Sebagian paket mengizinkan berbagi koneksi, sebagian membatasi jumlah perangkat atau kecepatannya. Periksa kebijakan ini sebelum membeli karena banyak pekerja remote memakai laptop melalui hotspot ponsel.",
      "Perhatikan batas pemakaian wajar dan kecepatan setelah kuota habis. Paket bertuliskan unlimited tetap bisa menurunkan kecepatan setelah batas tertentu. Baca ketentuan dengan teliti agar tidak kaget saat kuota utama habis di tengah pekerjaan.",
      "Siapkan koneksi cadangan. WiFi penginapan, kafe, atau ruang kerja bersama bisa menjadi alternatif saat data seluler menipis. Namun hindari mengakses data sensitif lewat WiFi publik tanpa perlindungan, dan simpan dokumen penting secara offline.",
      "Hitung lama tinggal terhadap masa aktif eSIM. Untuk tinggal panjang, kamu mungkin perlu beberapa paket berurutan atau paket dengan masa aktif lebih panjang. Catat tanggal berakhirnya paket agar tidak kehilangan koneksi di hari kerja penting.",
    ],
    steps: [
      {
        title: "Perkirakan kebutuhan data kerja",
        body: "Hitung video call, unggah file, dan sinkronisasi per hari. Kerja remote umumnya butuh kuota jauh lebih besar daripada wisata.",
      },
      {
        title: "Cek aturan hotspot dan FUP",
        body: "Baca detail paket untuk aturan berbagi koneksi, batas pemakaian wajar, dan kecepatan setelah kuota habis.",
      },
      {
        title: "Hitung lama tinggal vs masa aktif",
        body: "Pastikan masa aktif menutup seluruh periode kerja. Untuk tinggal panjang, rencanakan beberapa paket berurutan.",
      },
      {
        title: "Siapkan koneksi cadangan",
        body: "Catat WiFi penginapan atau ruang kerja bersama untuk keadaan darurat saat data seluler menipis.",
      },
      {
        title: "Amankan data saat memakai WiFi publik",
        body: "Hindari mengakses data sensitif tanpa perlindungan, dan simpan dokumen penting secara offline.",
      },
    ],
    faqs: [
      {
        question: "Berapa kuota yang dibutuhkan untuk kerja remote?",
        answer:
          "Kebutuhannya jauh lebih besar daripada wisata karena video call dan unggah file. Perkirakan pemakaian harian, lalu kalikan dengan lama tinggal.",
      },
      {
        question: "Apakah hotspot diizinkan pada paket eSIM?",
        answer:
          "Tergantung paket. Sebagian mengizinkan berbagi koneksi, sebagian membatasi perangkat atau kecepatannya. Baca detail paket sebelum membeli.",
      },
      {
        question: "Apakah paket unlimited benar-benar tanpa batas?",
        answer:
          "Tidak selalu. Paket unlimited tetap bisa memiliki batas pemakaian wajar dan penurunan kecepatan setelah batas tertentu. Baca ketentuannya.",
      },
      {
        question: "Bagaimana menyiapkan koneksi cadangan?",
        answer:
          "Catat WiFi penginapan atau ruang kerja bersama, simpan dokumen penting offline, dan hindari mengakses data sensitif lewat WiFi publik tanpa perlindungan.",
      },
    ],
    keywords: [
      "esim untuk kerja remote",
      "esim digital nomad",
      "paket data kerja remote",
      "hotspot esim untuk laptop",
    ],
    sources: [
      {
        label: "Apple: melihat dan mengatur penggunaan data seluler",
        url: "https://support.apple.com/en-us/109323",
      },
      {
        label: "Apple: memakai eSIM saat bepergian",
        url: "https://support.apple.com/en-us/118227",
      },
      {
        label: "Google Maps: mengunduh peta offline",
        url: "https://support.google.com/maps/answer/6291838",
      },
    ],
    relatedDestinations: [
      { code: "asia", label: "Lihat paket eSIM Asia" },
      { code: "sg", label: "Lihat paket eSIM Singapura" },
      { code: "my", label: "Lihat paket eSIM Malaysia" },
    ],
    relatedLinks: [
      {
        guide: "cara-berbagi-hotspot-dari-esim-saat-traveling",
        label: "Cara berbagi hotspot dari eSIM",
      },
      {
        guide: "cara-memilih-kuota-internet-saat-traveling",
        label: "Cara memilih kuota internet saat traveling",
      },
      { to: "/catalog", label: "Buka katalog eSIM" },
    ],
  },
];
