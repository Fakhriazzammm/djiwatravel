import type { TravelGuide } from "./travel-guides";

/**
 * Five long-form eSIM guides that answer questions the first explainer batch does not: how to read
 * plan names (daily quota, FUP, unlimited), regional vs per-country plans, what to do when an eSIM
 * or phone is lost, a digital pre-departure checklist, and layovers. Like the earlier batches they
 * state no prices, operator names, speeds or coverage claims (those live on the live catalogue
 * pages) and cite only vendor or official pages. Rules that change (arrival cards, validity of QR
 * codes) are worded as "check the official page" instead of promised facts.
 */
const APPLE_TRAVEL = {
  label: "Apple: menggunakan eSIM saat bepergian internasional",
  url: "https://support.apple.com/en-us/118227",
};
const APPLE_SETUP = {
  label: "Apple: mengatur eSIM di iPhone",
  url: "https://support.apple.com/en-us/118669",
};
const APPLE_TROUBLE = {
  label: "Apple: jika tidak dapat mengatur eSIM di iPhone",
  url: "https://support.apple.com/en-us/102478",
};
const APPLE_DATA = {
  label: "Apple: melihat dan mengatur penggunaan data seluler",
  url: "https://support.apple.com/en-us/109323",
};
const SAMSUNG_ESIM = {
  label: "Samsung: Galaxy eSIM dan perangkat yang didukung",
  url: "https://www.samsung.com/sg/support/mobile-devices/galaxy-esim-and-supported-network-carriers/",
};
const MAPS_OFFLINE = {
  label: "Google Maps: mengunduh peta dan batas penggunaan offline",
  url: "https://support.google.com/maps/answer/6291838?hl=id",
};
const ANDROID_LOST = {
  label: "Android Help: menemukan, mengamankan, atau menghapus perangkat Android yang hilang",
  url: "https://support.google.com/android/answer/6160491",
};
const SG_ARRIVAL = {
  label: "ICA Singapura: SG Arrival Card",
  url: "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/sg-arrival-card",
};
const MY_MDAC = {
  label: "Imigresen Malaysia: Malaysia Digital Arrival Card (MDAC)",
  url: "https://imigresen-online.imi.gov.my/mdac/main",
};

const PUBLISHED = "2026-12-14";

export const esimDeepGuides: readonly TravelGuide[] = [
  {
    slug: "arti-kuota-harian-fup-unlimited-paket-esim",
    title: "Kuota Harian, FUP, dan Unlimited di Paket eSIM: Cara Membacanya",
    description:
      "Penjelasan istilah di nama paket eSIM seperti 1GB/Day, FUP, dan unlimited: apa bedanya dengan kuota total, kapan kuota harian reset, dan cara memilih yang pas.",
    eyebrow: "PANDUAN eSIM",
    heading: "Membaca nama paket eSIM: kuota harian, FUP, kuota total, dan unlimited",
    publishedAt: PUBLISHED,
    updatedAt: PUBLISHED,
    readTime: "8 menit baca",
    image: "/assets/guides/pilih-kuota-traveling.jpg",
    imageAlt: "Traveler membandingkan beberapa paket kuota eSIM di layar ponsel sebelum membeli",
    keywords: [
      "arti FUP eSIM",
      "kuota harian eSIM",
      "eSIM unlimited",
      "1GB per day eSIM",
      "kuota total vs harian",
    ],
    summary:
      "Nama paket eSIM biasanya memuat tiga hal: besar kuota, cara kuota dihitung (total atau per hari), dan aturan setelah kuota habis, yang disebut FUP. Paket harian memberi jatah baru tiap hari lalu menurunkan kecepatan saat jatah habis, sedangkan paket total memakai satu kuota untuk seluruh masa aktif. Baca ketiganya sebelum membeli.",
    paragraphs: [
      "Saat membuka daftar paket eSIM, kamu akan menemui nama seperti “1GB/Day”, “5GB 15 hari”, atau “Unlimited FUP”. Sekilas terlihat teknis, padahal nama itu merangkum tiga keputusan penting: seberapa banyak data yang kamu dapat, bagaimana data itu dibagi selama perjalanan, dan apa yang terjadi saat jatahmu habis. Memahami ketiganya mencegah dua kesalahan yang paling sering terjadi, yaitu membeli paket terlalu kecil sehingga internet melambat di hari kelima, atau membeli paket terlalu besar untuk perjalanan yang sebagian besar waktunya kamu habiskan di Wi-Fi hotel.",
      "Mulai dari kuota total. Paket seperti “10 GB, 15 hari” memberi satu wadah data yang boleh kamu habiskan kapan saja selama masa aktif. Kalau hari pertama kamu banyak mengunggah foto dan hari berikutnya hampir tidak memakai data, wadah itu tetap utuh sampai kamu memakainya atau masa aktif berakhir. Model ini cocok untuk perjalanan dengan pola pemakaian tidak merata, misalnya beberapa hari di kota besar yang penuh navigasi dan beberapa hari di penginapan yang tenang. Risikonya ada di akhir: sisa kuota yang tidak terpakai hangus bersama masa aktif.",
      "Paket kuota harian bekerja berbeda. Pada paket “1GB/Day”, kamu mendapat jatah data baru setiap hari selama masa aktif. Jatah yang tidak terpakai pada suatu hari umumnya tidak menumpuk ke hari berikutnya. Model ini cocok untuk traveler yang pemakaiannya stabil, seperti pengguna peta dan pesan singkat setiap hari, dan untuk perjalanan panjang yang ingin menghindari satu hari boros menghabiskan seluruh paket. Kelemahannya, hari dengan kebutuhan besar, misalnya unggah video atau panggilan video panjang, bisa melewati jatah sementara hari lain jatahnya tidak terpakai.",
      "Lalu apa itu FUP? FUP adalah singkatan dari Fair Usage Policy, kebijakan pemakaian wajar. Pada paket harian, FUP biasanya berarti ini: setelah jatah kecepatan penuh hari itu habis, koneksimu tidak diputus, melainkan diturunkan ke kecepatan terbatas sampai jatah baru datang. Angka seperti “FUP 1Mbps” menunjukkan batas kecepatan setelah jatah habis. Kecepatan serendah itu masih cukup untuk pesan teks dan membuka peta sederhana, tetapi berat untuk video atau unggahan besar. Karena aturan ini ditetapkan oleh penyedia paket, selalu baca keterangan pada halaman paket, bukan menebak dari namanya.",
      "Kata “unlimited” paling sering disalahpahami. Pada banyak paket wisata, unlimited berarti tidak ada batas jumlah data yang boleh dipakai, tetapi tetap ada aturan kecepatan atau pemakaian wajar. Misalnya, kecepatan turun setelah pemakaian tertentu dalam sehari, atau fitur seperti hotspot dibatasi. Unlimited bukan berarti kecepatan penuh tanpa batas, dan bukan jaminan hotspot untuk laptop atau perangkat lain. Kalau kamu butuh hotspot untuk bekerja, cari keterangan hotspot secara eksplisit pada paket, dan baca panduan kami tentang berbagi hotspot dari eSIM.",
      "Kapan kuota harian “reset”? Inilah detail yang jarang dijelaskan dan sering membuat bingung. Ada penyedia yang menghitung hari kalender pada zona waktu tertentu, ada yang menghitung 24 jam sejak kamu mulai memakai data. Dua cara itu memberi pengalaman berbeda ketika kamu terbang lintas zona waktu. Hal yang sama berlaku untuk masa aktif: sebagian paket mulai menghitung begitu profil terpasang dan tersambung ke jaringan, sebagian lain menghitung sejak jadwal yang kamu pilih. Karena aturan ini berbeda antarpaket, cek bagian ketentuan dan baca panduan kapan memasang dan mengaktifkan eSIM supaya hari pertamamu tidak terbuang.",
      "Bagaimana memperkirakan kebutuhan? Mulai dari kebiasaanmu sendiri, bukan angka orang lain. Di iPhone, menu data seluler menampilkan pemakaian per aplikasi, dan di Android ada pengatur data yang serupa. Lihat pemakaian selama beberapa hari biasa tanpa Wi-Fi untuk mendapat gambaran kasar. Perjalanan biasanya lebih boros dari keseharian, karena peta, penerjemah, dan unggahan foto aktif sepanjang hari. Bila ragu, pilih satu tingkat di atas perkiraanmu, dan unduh peta serta playlist lewat Wi-Fi hotel supaya data eSIM dipakai untuk hal yang benar-benar perlu.",
      "Ada juga pertanyaan praktis soal jumlah orang. Satu paket eSIM terpasang pada satu perangkat, sehingga berdua tidak bisa berbagi kuota kecuali satu orang membagikan hotspot, dan itu pun tergantung ketentuan paket. Untuk keluarga atau grup, membeli paket terpisah per ponsel sering lebih sederhana daripada mengandalkan satu hotspot yang cepat menguras baterai. Panduan kami untuk liburan keluarga dan grup membahas pilihan ini lebih jauh.",
      "Terakhir, jangan lupa cara kerja kuota saat kamu memakai dua SIM. Pastikan data seluler diarahkan ke profil eSIM, bukan SIM utama dari Indonesia, dan matikan roaming data pada SIM utama agar tidak ada tagihan tak terduga. Kesalahan ini jauh lebih sering membuat kuota terasa “tidak jalan” daripada masalah pada paketnya sendiri. Dengan membaca tiga komponen di atas dan memeriksa pengaturan dua SIM, kamu sudah menghindari sebagian besar keluhan soal kuota eSIM.",
    ],
    steps: [
      {
        title: "Bedakan kuota total dan kuota harian",
        body: "Lihat apakah nama paket memuat “/Day” atau “per hari”. Kuota total satu wadah untuk seluruh masa aktif, kuota harian mendapat jatah baru setiap hari.",
      },
      {
        title: "Baca aturan FUP dan kecepatan setelah jatah habis",
        body: "Cari keterangan kecepatan setelah kuota terpakai. Putuskan apakah kecepatan itu cukup untuk peta dan pesan, atau kamu butuh paket lebih besar.",
      },
      {
        title: "Periksa ketentuan unlimited dan hotspot",
        body: "Unlimited tidak otomatis berarti kecepatan penuh atau hotspot diizinkan. Baca ketentuan paket sebelum membeli bila hotspot penting bagimu.",
      },
      {
        title: "Hitung kebutuhan dari kebiasaan sendiri",
        body: "Cek pemakaian data seluler di ponsel selama beberapa hari tanpa Wi-Fi, lalu tambahkan cadangan untuk peta, penerjemah, dan unggahan foto saat bepergian.",
      },
      {
        title: "Arahkan data ke eSIM dan matikan roaming SIM utama",
        body: "Setelah tiba, pilih eSIM sebagai jalur data seluler dan matikan roaming data pada SIM utama supaya kuota dan biaya tidak salah jalur.",
      },
    ],
    faqs: [
      {
        question: "Apa arti FUP pada paket eSIM?",
        answer:
          "FUP berarti Fair Usage Policy, kebijakan pemakaian wajar. Biasanya setelah jatah kecepatan penuh habis, koneksi diturunkan ke kecepatan terbatas, bukan diputus. Batas pastinya tertulis pada keterangan paket.",
      },
      {
        question: "Apakah sisa kuota harian terbawa ke hari berikutnya?",
        answer:
          "Umumnya tidak. Jatah harian dihitung ulang tiap hari. Kalau ingin kuota yang bisa dipakai fleksibel selama perjalanan, pilih paket kuota total.",
      },
      {
        question: "Apakah paket unlimited berarti kecepatan penuh sepanjang hari?",
        answer:
          "Belum tentu. Banyak paket unlimited tetap punya aturan kecepatan atau pemakaian wajar, dan hotspot bisa dibatasi. Baca ketentuan paket sebelum membeli.",
      },
      {
        question: "Kapan kuota harian eSIM reset?",
        answer:
          "Tergantung penyedia: ada yang memakai hari kalender pada zona waktu tertentu, ada yang menghitung 24 jam sejak pemakaian. Cek ketentuan pada halaman paket.",
      },
      {
        question: "Lebih baik paket harian atau total untuk liburan 7 hari?",
        answer:
          "Pemakaian stabil cocok dengan paket harian, sedangkan pola tidak merata cocok dengan paket total. Lihat kebiasaan data seluler sendiri, lalu pilih satu tingkat di atas perkiraan bila ragu.",
      },
    ],
    sources: [APPLE_DATA, APPLE_TRAVEL, SAMSUNG_ESIM],
    relatedDestinations: [
      { code: "jp", label: "Lihat paket eSIM Jepang" },
      { code: "kr", label: "Lihat paket eSIM Korea Selatan" },
    ],
    relatedLinks: [
      { guide: "cara-memilih-kuota-internet-saat-traveling", label: "Cara memilih kuota internet" },
      { guide: "cara-berbagi-hotspot-dari-esim-saat-traveling", label: "Berbagi hotspot dari eSIM" },
      { guide: "kapan-memasang-dan-mengaktifkan-esim", label: "Kapan memasang dan mengaktifkan eSIM" },
    ],
  },
  {
    slug: "esim-regional-atau-per-negara-trip-multi-negara",
    title: "eSIM Regional atau Per Negara untuk Trip Multi-Negara: Mana yang Cocok?",
    description:
      "Bandingkan paket eSIM regional dan paket per negara untuk perjalanan ke beberapa negara: cakupan, kuota bersama, batas masa aktif, dan cara memeriksa daftar negaranya.",
    eyebrow: "PANDUAN eSIM",
    heading: "Satu paket regional atau beberapa paket per negara untuk perjalanan lintas negara",
    publishedAt: PUBLISHED,
    updatedAt: PUBLISHED,
    readTime: "8 menit baca",
    image: "/assets/guides/internet-singapura-malaysia.jpg",
    imageAlt: "Peta rute perjalanan lintas beberapa negara dengan ponsel yang menampilkan eSIM",
    keywords: [
      "eSIM regional",
      "eSIM beberapa negara",
      "eSIM multi negara",
      "eSIM Asia Tenggara",
      "eSIM per negara atau regional",
    ],
    summary:
      "Paket eSIM per negara hanya berlaku di satu negara dengan kuota khusus untuknya. Paket regional mencakup beberapa negara sekaligus dalam satu kuota bersama. Regional praktis untuk rute yang melintasi banyak negara dalam waktu singkat, sedangkan paket per negara lebih tepat bila sebagian besar waktumu di satu negara. Periksa daftar negara tiap paket.",
    paragraphs: [
      "Perjalanan yang menyinggung lebih dari satu negara memunculkan pertanyaan yang tidak ada pada liburan ke satu tujuan: beli satu paket eSIM yang berlaku di semuanya, atau beli satu paket untuk tiap negara? Tidak ada jawaban tunggal, karena pilihan yang tepat bergantung pada rute, lama tinggal di tiap negara, dan seberapa sering kamu berpindah. Panduan ini membantu kamu memutuskan dengan pertanyaan yang konkret, tanpa mengandalkan angka yang cepat basi seperti harga atau kecepatan.",
      "Mari mulai dari definisi. Paket per negara adalah paket yang cakupannya hanya satu negara. Kamu memilih Jepang, Korea Selatan, atau Thailand, dan kuota serta masa aktifnya dirancang untuk tujuan itu. Paket regional mencakup sekumpulan negara dalam satu kuota, misalnya beberapa negara Asia Tenggara atau beberapa negara Eropa. Satu profil eSIM dipasang sekali, lalu kamu bisa berpindah negara tanpa memasang ulang selama negara itu termasuk dalam daftar cakupan paket.",
      "Kelebihan paket regional jelas pada rute yang padat. Bayangkan perjalanan beberapa hari yang melewati Singapura, Malaysia, dan Thailand. Dengan satu paket regional kamu cukup memasang profil sekali, tidak perlu mencari QR code berikutnya di bandara, dan tidak perlu mengatur ulang jalur data setiap kali melintasi perbatasan. Untuk rute Eropa dengan banyak negara dalam satu minggu, kenyamanan itu terasa lebih besar lagi. Panduan kami tentang eSIM Eropa satu paket untuk banyak negara membahas contoh rute seperti itu.",
      "Kelebihan paket per negara muncul ketika sebagian besar waktumu di satu tempat. Paket yang dirancang untuk satu negara kerap menawarkan pilihan kuota dan masa aktif yang lebih beragam untuk negara itu. Ketika kamu hanya singgah sehari di negara kedua, membeli paket kecil terpisah untuk singgahan itu bisa lebih masuk akal daripada membayar paket regional besar yang sebagian besar cakupannya tidak kamu pakai. Pertimbangkan juga bahwa pada paket regional kuota dibagi untuk seluruh perjalanan, sehingga satu hari boros di negara pertama mengurangi jatah negara berikutnya.",
      "Hal terpenting yang wajib kamu periksa adalah daftar negara. Nama paket seperti “Asia” atau “Eropa” tidak menjamin semua negara di benua itu tercakup. Beberapa negara yang tampak berdekatan bisa saja tidak termasuk, dan cakupan bisa berubah. Karena itu, buka halaman paket dan baca daftar negara satu per satu sesuai rutemu, termasuk negara tempat kamu hanya transit. Kebiasaan ini mengurangi risiko mendarat di negara yang ternyata tidak tercakup dan harus mencari Wi-Fi untuk membeli paket baru.",
      "Perhatikan juga masa aktif dan cara penghitungannya. Pada rute lintas negara, perjalanan sering lebih panjang dari satu paket tunggal. Periksa apakah paket regional mulai menghitung masa aktif sejak tersambung pertama kali di salah satu negara cakupan, dan apa yang terjadi bila kamu memasang profil di Indonesia sebelum berangkat. Ketentuan ini sama dengan yang dibahas pada panduan kapan memasang dan mengaktifkan eSIM, tetapi dampaknya lebih besar pada rute panjang karena satu kesalahan waktu memotong jatah beberapa negara sekaligus.",
      "Ada tiga pola rute yang membantu keputusan. Pertama, rute pendek dan padat, yaitu tiga negara atau lebih dalam seminggu: paket regional hampir selalu lebih sederhana. Kedua, rute dengan satu negara utama dan satu singgahan singkat: paket per negara untuk negara utama, ditambah paket kecil atau Wi-Fi untuk singgahan. Ketiga, rute panjang dengan beberapa negara yang masing-masing dihuni berhari-hari: bandingkan paket regional dengan kombinasi paket per negara sesuai jatah malam di tiap negara, lalu pilih yang paling sedikit meninggalkan kuota tersisa.",
      "Satu hal lagi: tidak semua kebutuhan harus dipenuhi paket data. Untuk panggilan telepon biasa, aplikasi pesan dengan data tetap lebih lazim dipakai, dan SIM utama dari Indonesia dapat tetap aktif untuk menerima pesan penting. Panduan kami tentang menerima OTP dan WhatsApp di luar negeri menjelaskan pengaturan dua SIM yang aman. Dengan begitu paket eSIM, regional maupun per negara, cukup berfokus pada data.",
      "Jika masih ragu, gunakan aturan sederhana ini: hitung berapa malam kamu menginap di tiap negara. Bila tidak ada negara yang mendominasi, regional biasanya lebih praktis. Bila satu negara mendominasi, ambil paket per negara untuknya dan tangani singgahan dengan cara paling murah, misalnya Wi-Fi bandara atau paket kecil. Setelah memilih, simpan QR code dan petunjuk di tempat yang bisa dibuka tanpa koneksi, lalu pasang profil lewat Wi-Fi sebelum meninggalkan Indonesia atau sesuai waktu yang disarankan paket.",
    ],
    steps: [
      {
        title: "Tulis rute dan jumlah malam di tiap negara",
        body: "Catat negara yang kamu kunjungi, termasuk singgahan, beserta jumlah malam. Ini dasar untuk membandingkan satu paket regional dengan beberapa paket per negara.",
      },
      {
        title: "Periksa daftar negara pada tiap paket",
        body: "Jangan hanya percaya nama paket. Baca daftar negara satu per satu dan pastikan setiap negara di rutemu, termasuk transit, tercakup.",
      },
      {
        title: "Pahami kuota bersama pada paket regional",
        body: "Pada paket regional kuota dipakai untuk seluruh perjalanan. Perkirakan kebutuhan total, bukan per negara, lalu tambahkan cadangan.",
      },
      {
        title: "Cek masa aktif dan waktu mulai dihitung",
        body: "Pastikan masa aktif cukup untuk seluruh rute dan pahami kapan penghitungan dimulai, terutama bila kamu memasang profil sebelum berangkat.",
      },
      {
        title: "Pasang lewat Wi-Fi dan simpan petunjuk offline",
        body: "Pasang profil saat tersambung Wi-Fi, beri nama yang jelas, dan simpan QR code serta petunjuk di tempat yang bisa dibuka tanpa koneksi.",
      },
    ],
    faqs: [
      {
        question: "Apa bedanya eSIM regional dan eSIM per negara?",
        answer:
          "eSIM per negara hanya berlaku di satu negara. eSIM regional berlaku di beberapa negara dalam satu paket dengan kuota bersama, sehingga kamu cukup memasang satu profil untuk seluruh rute.",
      },
      {
        question: "Apakah eSIM regional cocok untuk trip ke tiga negara dalam seminggu?",
        answer:
          "Biasanya ya, karena tidak perlu memasang profil baru di tiap negara. Pastikan ketiga negara ada dalam daftar cakupan paket.",
      },
      {
        question: "Apakah nama paket ‘Asia’ atau ‘Eropa’ mencakup semua negara di benua itu?",
        answer:
          "Tidak selalu. Cakupan ditentukan daftar negara pada halaman paket. Periksa setiap negara di rutemu, termasuk negara transit.",
      },
      {
        question: "Bagaimana jika saya hanya singgah sehari di negara kedua?",
        answer:
          "Pertimbangkan paket per negara untuk negara utama, lalu gunakan Wi-Fi atau paket kecil untuk singgahan singkat, dibanding membeli paket regional besar.",
      },
      {
        question: "Apakah kuota regional dibagi antarnegara?",
        answer:
          "Umumnya satu kuota dipakai untuk semua negara cakupan selama masa aktif. Jadi pemakaian boros di satu negara mengurangi jatah negara berikutnya.",
      },
    ],
    sources: [APPLE_TRAVEL, APPLE_SETUP, SAMSUNG_ESIM],
    relatedDestinations: [
      { code: "sg", label: "Lihat paket eSIM Singapura" },
      { code: "th", label: "Lihat paket eSIM Thailand" },
    ],
    relatedLinks: [
      { guide: "esim-eropa-satu-paket-banyak-negara", label: "eSIM Eropa satu paket banyak negara" },
      { guide: "tips-internet-traveling-ke-singapura-dan-malaysia", label: "Internet di Singapura dan Malaysia" },
      { guide: "cara-menerima-otp-dan-whatsapp-saat-di-luar-negeri", label: "OTP dan WhatsApp di luar negeri" },
    ],
  },
  {
    slug: "esim-terhapus-atau-hp-hilang-saat-traveling",
    title: "eSIM Terhapus atau HP Hilang Saat Traveling: Langkah yang Bisa Diambil",
    description:
      "Apa yang perlu dilakukan jika eSIM travel terhapus tidak sengaja, ponsel hilang, atau rusak di luar negeri: mengamankan perangkat, menghubungi penjual, dan mencegah kejadian ulang.",
    eyebrow: "PANDUAN MASALAH",
    heading: "Saat eSIM terhapus atau ponsel hilang di perjalanan: urutan tindakan yang aman",
    publishedAt: PUBLISHED,
    updatedAt: PUBLISHED,
    readTime: "8 menit baca",
    image: "/assets/guides/pindah-esim-travel-ke-hp-baru.jpg",
    imageAlt: "Traveler memeriksa ponsel yang hilang dan menyiapkan langkah pengamanan akun di luar negeri",
    keywords: [
      "eSIM terhapus",
      "HP hilang di luar negeri",
      "pasang ulang eSIM",
      "QR code eSIM hanya sekali",
      "amankan akun saat HP hilang",
    ],
    summary:
      "Jika eSIM travel terhapus, QR code yang sama umumnya tidak bisa dipakai lagi, jadi hubungi penjual untuk opsi pengganti secepatnya. Jika ponsel hilang, utamakan mengamankan perangkat dan akun, memblokir SIM utama lewat operator, lalu urus paket data. Cadangan petunjuk dan akses akun mencegah masalah menjadi berlarut.",
    paragraphs: [
      "Ponsel yang hilang atau eSIM yang terhapus di negara orang jarang terjadi, tetapi dampaknya besar karena ponsel menyimpan tiket, peta, pembayaran, dan akun penting. Kabar baiknya, sebagian besar kerugian bisa dibatasi bila kamu tahu urutan tindakan sebelum kejadian. Panduan ini memisahkan dua skenario yang sering tertukar: eSIM travel yang terhapus dari ponsel yang masih ada, dan ponsel yang hilang, dicuri, atau rusak. Tiap skenario butuh langkah yang berbeda.",
      "Skenario pertama: eSIM terhapus tidak sengaja. Ini bisa terjadi saat kamu merapikan daftar profil seluler, mengatur ulang pengaturan jaringan, atau mereset ponsel. Pada banyak eSIM, profil yang sudah dihapus tidak bisa dipasang lagi memakai QR code yang sama, karena kode itu dirancang untuk sekali pasang. Jangan terus mencoba memindai ulang. Pertama, periksa dulu apakah profil benar-benar hilang atau hanya nonaktif, karena kadang eSIM masih ada tetapi data seluler diarahkan ke SIM lain. Bila profil memang hilang, hubungi penjual paket dengan menyertakan nomor pesanan agar mereka memeriksa opsi penggantian sesuai ketentuan.",
      "Untuk mengurangi risiko ini, biasakan dua hal sejak awal. Beri nama profil yang jelas, misalnya “Jepang travel”, supaya tidak tertukar saat membersihkan daftar. Lalu simpan tangkapan layar atau email berisi QR code dan petunjuk di tempat yang bisa dibuka tanpa koneksi, tetapi jangan membagikannya kepada orang lain karena QR code itu sama saja dengan akses ke paketmu. Setelah profil terpasang, jangan reset jaringan atau ponsel di tengah perjalanan kecuali benar-benar perlu.",
      "Skenario kedua: ponsel hilang atau dicuri. Urutan prioritasnya adalah keselamatan, lalu perangkat, lalu akun, baru kemudian paket data. Jika kamu merasa tidak aman, utamakan tempat aman dulu. Setelah itu, gunakan perangkat lain untuk melacak, mengunci, atau menghapus ponsel lewat layanan resmi pembuat sistemnya. Untuk Android, Google menyediakan layanan menemukan, mengamankan, dan menghapus perangkat yang hilang. Apple menyediakan layanan serupa untuk iPhone. Aktifkan fitur ini sebelum berangkat, karena kebanyakan hanya bekerja bila sudah dinyalakan di ponsel itu.",
      "Berikutnya amankan akun. Ubah kata sandi akun email utama, akun cloud, dan akun yang tersambung ke aplikasi pembayaran dari perangkat lain. Kalau kamu memakai aplikasi perbankan, hubungi bank agar akses dari perangkat itu diblokir atau dinonaktifkan, dan laporkan kartu bila ponselmu tersambung ke dompet digital. Ingat bahwa kode OTP sering dikirim ke SIM utama dari Indonesia, sehingga ponsel yang jatuh ke tangan orang lain bisa menjadi pintu masuk akun. Panduan kami tentang OTP dan WhatsApp di luar negeri menjelaskan cara menyiapkan cadangan sebelum berangkat.",
      "Lalu urus nomor dan SIM utama. Hubungi operator kartu Indonesia untuk memblokir SIM bila ponsel dicuri, atau minta pemindahan nomor ke kartu baru bila kamu masih membutuhkannya. Untuk eSIM travel yang hanya berisi data, risikonya lebih kecil karena umumnya tidak ada nomor telepon yang terhubung, tetapi paket data di dalamnya bisa dipakai orang yang menguasai ponsel. Beri tahu penjual paket tentang kehilangan itu dan tanyakan apakah ada langkah yang bisa diambil sesuai ketentuan mereka. Jangan menjanjikan diri bahwa pengembalian atau penggantian pasti ada; itu tergantung kebijakan penjual.",
      "Bagaimana tetap terhubung sementara ponsel pengganti belum ada? Gunakan Wi-Fi hotel atau tempat umum yang aman untuk hal penting saja, hindari login ke akun sensitif di jaringan terbuka, dan baca panduan kami tentang keamanan data di Wi-Fi publik. Pinjam ponsel teman seperjalanan hanya untuk kebutuhan mendesak, dan keluar dari akun setelah selesai. Jika kamu perlu membeli ponsel baru, pastikan model itu mendukung eSIM dan tidak terkunci operator sebelum merencanakan paket data baru.",
      "Setelah memegang ponsel pengganti, urutkan pemulihan: masuk ke akun cloud, pulihkan cadangan, aktifkan ulang aplikasi pembayaran dengan verifikasi ulang, dan pasang eSIM baru sesuai petunjuk penjual. Bila sebelumnya kamu sudah menyiapkan tiket dan dokumen dalam bentuk cadangan di email atau penyimpanan cloud, proses ini cepat. Panduan kami tentang memindahkan eSIM travel ke ponsel baru menjelaskan batasannya, terutama bahwa pemindahan tidak selalu tersedia untuk setiap penyedia eSIM.",
      "Pencegahan paling efektif sederhana: aktifkan fitur pelacak perangkat, kunci layar dengan kode yang kuat, siapkan satu akun email cadangan, simpan foto paspor dan tiket di penyimpanan cloud yang terlindungi, dan catat nomor layanan bank serta operator di tempat terpisah dari ponsel. Kebiasaan lima menit sebelum berangkat ini menentukan apakah kehilangan ponsel hanya merepotkan atau benar-benar merusak perjalananmu.",
    ],
    steps: [
      {
        title: "Pastikan apakah eSIM benar-benar terhapus",
        body: "Periksa daftar profil seluler. Kadang eSIM masih ada tetapi data diarahkan ke SIM lain atau profil dinonaktifkan. Jangan memindai ulang QR code lama berulang kali.",
      },
      {
        title: "Hubungi penjual dengan nomor pesanan",
        body: "Jelaskan kejadiannya dan tanyakan opsi penggantian sesuai ketentuan. Jangan membagikan QR code atau data pribadi lebih dari yang diminta.",
      },
      {
        title: "Jika ponsel hilang, amankan perangkat dulu",
        body: "Lacak, kunci, atau hapus ponsel lewat layanan resmi pembuat sistem dari perangkat lain, dan utamakan keselamatan pribadi.",
      },
      {
        title: "Amankan akun dan blokir SIM utama",
        body: "Ubah kata sandi email dan akun cloud, hubungi bank untuk memblokir akses perangkat, dan minta operator memblokir atau memindahkan SIM utama.",
      },
      {
        title: "Pulihkan ke ponsel pengganti",
        body: "Masuk ke akun cloud, verifikasi ulang aplikasi pembayaran, lalu pasang eSIM baru sesuai petunjuk penjual setelah memastikan ponsel pengganti mendukung eSIM.",
      },
    ],
    faqs: [
      {
        question: "Apakah eSIM yang terhapus bisa dipasang ulang dengan QR code yang sama?",
        answer:
          "Umumnya tidak, karena QR code eSIM biasanya dirancang untuk sekali pasang. Hubungi penjual dengan nomor pesanan untuk menanyakan opsi penggantian sesuai ketentuan.",
      },
      {
        question: "Apa yang harus dilakukan pertama kali jika HP hilang di luar negeri?",
        answer:
          "Utamakan keselamatan, lalu lacak atau kunci perangkat dari perangkat lain, amankan akun email dan perbankan, dan blokir SIM utama lewat operator.",
      },
      {
        question: "Apakah eSIM travel yang hilang bisa disalahgunakan orang lain?",
        answer:
          "Paket data pada ponsel itu bisa dipakai orang yang menguasainya. Kunci ponsel, beri tahu penjual, dan tanyakan langkah yang tersedia sesuai ketentuan mereka.",
      },
      {
        question: "Bagaimana menyiapkan diri sebelum berangkat?",
        answer:
          "Aktifkan fitur pelacak perangkat, pakai kunci layar kuat, simpan dokumen penting di cloud, dan catat nomor bantuan bank dan operator di tempat terpisah.",
      },
      {
        question: "Apakah pembelian paket eSIM dikembalikan jika ponsel hilang?",
        answer:
          "Tergantung kebijakan penjual dan penyedia paket. Hubungi penjual dan jangan berasumsi ada pengembalian otomatis.",
      },
    ],
    sources: [APPLE_TROUBLE, APPLE_SETUP, ANDROID_LOST],
    relatedDestinations: [
      { code: "jp", label: "Lihat paket eSIM Jepang" },
      { code: "sg", label: "Lihat paket eSIM Singapura" },
    ],
    relatedLinks: [
      { guide: "pindah-esim-travel-ke-hp-baru", label: "Pindah eSIM travel ke HP baru" },
      { guide: "keamanan-data-wifi-publik-saat-traveling", label: "Keamanan data Wi-Fi publik" },
      { guide: "cara-menerima-otp-dan-whatsapp-saat-di-luar-negeri", label: "OTP dan WhatsApp di luar negeri" },
    ],
  },
  {
    slug: "checklist-digital-sebelum-ke-luar-negeri",
    title: "Checklist Digital Sebelum ke Luar Negeri: eSIM, Peta, Dokumen, Pembayaran",
    description:
      "Daftar persiapan digital sebelum berangkat ke luar negeri: eSIM, peta offline, dokumen dan tiket cadangan, kartu kedatangan digital, pembayaran, dan keamanan akun.",
    eyebrow: "PERSIAPAN PERJALANAN",
    heading: "Persiapan digital sebelum berangkat: dari eSIM sampai kartu kedatangan",
    publishedAt: PUBLISHED,
    updatedAt: PUBLISHED,
    readTime: "9 menit baca",
    image: "/assets/guides/checklist-persiapan-ke-jepang.jpg",
    imageAlt: "Checklist persiapan digital perjalanan di ponsel dengan paspor dan tiket di meja",
    keywords: [
      "checklist sebelum ke luar negeri",
      "persiapan digital traveling",
      "kartu kedatangan digital",
      "peta offline",
      "persiapan eSIM sebelum berangkat",
    ],
    summary:
      "Persiapan digital yang paling menentukan sebelum ke luar negeri meliputi: eSIM yang sudah dicek kompatibilitasnya, peta offline, cadangan tiket dan dokumen, kartu kedatangan digital bila diwajibkan negara tujuan, metode pembayaran cadangan, serta pengamanan akun. Kerjakan semuanya beberapa hari sebelum berangkat, bukan di bandara.",
    paragraphs: [
      "Persiapan perjalanan ke luar negeri dulu identik dengan koper dan paspor. Sekarang separuh keberhasilan perjalanan bergantung pada ponsel: tiket, peta, penerjemah, pembayaran, bahkan formulir imigrasi bisa ada di sana. Itu praktis, tetapi juga berarti satu ponsel yang bermasalah dapat menghentikan banyak hal sekaligus. Panduan ini merangkum persiapan digital dalam urutan yang bisa kamu kerjakan satu per satu dalam satu minggu sebelum berangkat, dengan penekanan pada langkah yang memberi manfaat paling besar.",
      "Mulai dari konektivitas, karena banyak langkah lain bergantung padanya. Cek dulu apakah ponselmu mendukung eSIM dan tidak terkunci operator; panduan kami tentang cek HP kompatibel eSIM menjelaskan caranya untuk iPhone dan Android. Pilih paket sesuai negara, lama perjalanan, dan pola pemakaianmu, lalu pasang profil lewat Wi-Fi pada waktu yang disarankan paket. Simpan petunjuk dan QR code di tempat yang bisa dibuka tanpa koneksi, dan pastikan kamu tahu cara mengarahkan data ke eSIM saat tiba, sambil mematikan roaming data pada SIM utama.",
      "Lanjut ke navigasi. Unduh peta offline untuk kota yang akan kamu kunjungi selagi tersambung Wi-Fi. Google Maps menyediakan fitur unduh area dengan batas ukuran dan masa berlaku yang dijelaskan pada halaman bantuannya, jadi periksa itu sebelum bergantung padanya. Peta offline tidak menggantikan data seluler untuk lalu lintas atau jadwal transportasi langsung, tetapi menyelamatkanmu saat sinyal lemah di stasiun bawah tanah atau area terpencil. Simpan juga alamat hotel dalam huruf lokal di catatan, karena sopir taksi sering lebih mudah membaca nama tempat dalam aksara setempat.",
      "Dokumen dan tiket adalah bagian yang paling sering menyelamatkan perjalanan. Simpan foto atau pindaian paspor, visa bila ada, tiket pesawat, reservasi hotel, dan asuransi perjalanan di penyimpanan cloud yang terlindungi kata sandi kuat, lalu unduh salinan ke ponsel supaya terbuka tanpa koneksi. Banyak negara mensyaratkan paspor yang masih berlaku untuk jangka tertentu sejak tanggal kedatangan, jadi periksa aturan negara tujuan pada situs resmi, bukan dari ingatan. Cetak satu salinan kertas untuk dokumen kunci sebagai cadangan terakhir bila baterai ponsel habis.",
      "Selanjutnya periksa apakah negara tujuan mewajibkan pendaftaran kedatangan digital. Beberapa negara meminta wisatawan mengisi kartu kedatangan atau deklarasi secara daring sebelum tiba; contohnya Singapura dengan SG Arrival Card dan Malaysia dengan Malaysia Digital Arrival Card. Aturan semacam ini bisa berubah, termasuk jendela waktu pengisian, sehingga bukalah halaman resmi imigrasi negara tujuan beberapa hari sebelum berangkat dan ikuti ketentuan terbarunya. Hindari situs perantara yang tidak resmi, karena formulir imigrasi tidak seharusnya mengharuskanmu membayar kepada pihak ketiga yang tidak jelas.",
      "Berikutnya pembayaran. Siapkan lebih dari satu cara bayar: kartu debit atau kredit yang diterima internasional, sedikit uang tunai mata uang tujuan, dan satu kartu cadangan yang disimpan terpisah dari dompet utama. Beri tahu bank bila perlu, aktifkan notifikasi transaksi, dan pahami biaya transaksi luar negeri. Panduan kami tentang kartu ATM Visa dan Mastercard di luar negeri membahas hal ini lebih rinci. Untuk transportasi, banyak kota punya kartu transit atau pembayaran nirsentuh; cek juga panduan kami tentang kartu transportasi di tujuanmu.",
      "Soal akun dan OTP, persiapan ini sering terlewat dan baru terasa saat kode verifikasi tidak masuk. Kode OTP sering dikirim ke SIM utama dari Indonesia, sehingga kamu perlu menentukan apakah SIM itu tetap aktif untuk menerima pesan, atau memindahkan verifikasi ke aplikasi autentikator. Siapkan kode cadangan akun penting, dan pastikan aplikasi pesan sudah login sebelum berangkat. Panduan kami tentang OTP dan WhatsApp di luar negeri menjelaskan pengaturan dua SIM yang aman.",
      "Terakhir, daya dan keamanan. Bawa power bank yang sesuai aturan maskapai, kabel cadangan, dan adaptor colokan yang cocok dengan negara tujuan, karena bentuk colokan berbeda di tiap negara. Aktifkan fitur pelacak perangkat, kunci layar yang kuat, dan pembaruan sistem sebelum berangkat, bukan di hotel. Hindari melakukan transaksi sensitif di Wi-Fi terbuka; pelajari risikonya pada panduan kami tentang keamanan data Wi-Fi publik. Dengan checklist ini, kamu berangkat dengan ponsel yang siap, bukan sekadar terisi penuh baterainya.",
    ],
    steps: [
      {
        title: "H-7: cek ponsel dan pilih eSIM",
        body: "Pastikan ponsel mendukung eSIM dan tidak terkunci operator, lalu pilih paket sesuai negara, lama perjalanan, dan pola pemakaian.",
      },
      {
        title: "H-5: unduh peta offline dan simpan alamat",
        body: "Unduh area peta kota tujuan lewat Wi-Fi, dan catat alamat hotel dalam huruf lokal di catatan ponsel.",
      },
      {
        title: "H-4: cadangkan dokumen dan tiket",
        body: "Simpan paspor, tiket, reservasi, dan asuransi di cloud terlindungi, unduh salinan ke ponsel, dan cetak dokumen kunci.",
      },
      {
        title: "H-3: periksa kartu kedatangan digital",
        body: "Buka situs resmi imigrasi negara tujuan untuk mengecek kewajiban pendaftaran digital dan jendela waktu pengisiannya.",
      },
      {
        title: "H-2: siapkan pembayaran dan akun",
        body: "Siapkan beberapa cara bayar, aktifkan notifikasi transaksi, dan atur OTP serta autentikator sebelum meninggalkan Indonesia.",
      },
      {
        title: "H-1: pasang eSIM, isi daya, aktifkan pelacak",
        body: "Pasang profil sesuai petunjuk, isi daya ponsel dan power bank, bawa adaptor, lalu aktifkan fitur pelacak perangkat dan kunci layar.",
      },
    ],
    faqs: [
      {
        question: "Apa saja persiapan digital sebelum ke luar negeri?",
        answer:
          "eSIM yang sudah dicek kompatibilitasnya, peta offline, cadangan tiket dan dokumen, kartu kedatangan digital bila diwajibkan, cara bayar cadangan, pengaturan OTP, serta pengamanan akun dan perangkat.",
      },
      {
        question: "Kapan sebaiknya memasang eSIM sebelum berangkat?",
        answer:
          "Pasang lewat Wi-Fi saat ada waktu tenang, sesuai petunjuk waktu aktivasi pada paket. Panduan kapan memasang dan mengaktifkan eSIM membahas detailnya.",
      },
      {
        question: "Apakah semua negara mewajibkan kartu kedatangan digital?",
        answer:
          "Tidak. Beberapa negara mewajibkannya, contohnya Singapura dan Malaysia, dan aturannya dapat berubah. Cek situs resmi imigrasi negara tujuan beberapa hari sebelum berangkat.",
      },
      {
        question: "Apakah peta offline cukup tanpa data seluler?",
        answer:
          "Cukup untuk melihat rute dasar, tetapi lalu lintas dan jadwal transportasi langsung tetap butuh koneksi. Gunakan peta offline sebagai cadangan.",
      },
      {
        question: "Dokumen apa yang sebaiknya dicadangkan?",
        answer:
          "Paspor, visa bila ada, tiket, reservasi hotel, asuransi perjalanan, dan nomor bantuan bank. Simpan di cloud terlindungi, unduh ke ponsel, dan cetak dokumen kunci.",
      },
    ],
    sources: [MAPS_OFFLINE, SG_ARRIVAL, MY_MDAC, APPLE_TRAVEL],
    relatedDestinations: [
      { code: "sg", label: "Lihat paket eSIM Singapura" },
      { code: "my", label: "Lihat paket eSIM Malaysia" },
    ],
    relatedLinks: [
      { guide: "cara-cek-hp-kompatibel-esim", label: "Cek HP kompatibel eSIM" },
      { guide: "kartu-atm-visa-mastercard-di-luar-negeri", label: "Kartu ATM di luar negeri" },
      { guide: "batas-barang-bawaan-luar-negeri-bea-cukai", label: "Batas barang bawaan dan bea cukai" },
    ],
  },
  {
    slug: "esim-saat-transit-dan-layover-bandara",
    title: "eSIM Saat Transit dan Layover: Perlu Paket Khusus atau Cukup Satu?",
    description:
      "Panduan memakai eSIM saat transit atau layover: apakah negara transit perlu masuk cakupan paket, kapan cukup memakai Wi-Fi bandara, dan cara mengatur waktu aktivasi.",
    eyebrow: "PANDUAN eSIM",
    heading: "Transit dan layover: kapan eSIM perlu mencakup negara singgahan",
    publishedAt: PUBLISHED,
    updatedAt: PUBLISHED,
    readTime: "7 menit baca",
    image: "/assets/guides/waktu-aktivasi-esim.jpg",
    imageAlt: "Traveler menunggu di ruang transit bandara sambil memeriksa pengaturan eSIM di ponsel",
    keywords: [
      "eSIM transit",
      "eSIM layover",
      "internet saat transit bandara",
      "eSIM untuk penerbangan transit",
      "aktivasi eSIM saat transit",
    ],
    summary:
      "Untuk transit singkat di bandara, Wi-Fi bandara biasanya cukup dan paket eSIM tidak perlu mencakup negara singgahan. Paket tambahan masuk akal bila transit panjang, kamu keluar bandara, atau butuh koneksi tanpa Wi-Fi. Periksa daftar negara pada paket dan atur waktu aktivasi agar masa aktif tidak terbuang saat transit.",
    paragraphs: [
      "Penerbangan dengan transit sudah menjadi hal biasa, terutama untuk rute jauh ke Eropa, Timur Tengah, atau antarbenua. Pertanyaannya sederhana tetapi sering membingungkan: apakah eSIM yang kamu beli untuk negara tujuan juga perlu berlaku di negara tempat kamu transit? Jawaban yang jujur adalah tergantung seberapa lama kamu singgah dan apa yang kamu lakukan selama itu. Panduan ini membantu kamu memutuskan tanpa membeli lebih dari yang perlu.",
      "Mulai dari transit singkat, yaitu beberapa jam di dalam area bandara tanpa keluar. Pada situasi ini, kebutuhan data biasanya kecil: memeriksa pintu keberangkatan, mengabari keluarga, atau mengunduh sesuatu. Banyak bandara besar menyediakan Wi-Fi untuk penumpang, sehingga paket tambahan sering tidak diperlukan. Tetapi jangan menganggap Wi-Fi bandara pasti ada, cepat, dan aman, karena kualitasnya berbeda-beda. Karena itu, siapkan hal penting secara offline: boarding pass, kode pemesanan, dan peta bandara bila tersedia.",
      "Transit panjang berbeda. Bila jeda cukup lama dan kamu berencana keluar bandara untuk menjelajah kota, kebutuhan koneksi meningkat tajam: peta, transportasi, pembayaran, dan komunikasi. Pada kondisi ini, ada dua pilihan umum. Pertama, beli paket eSIM kecil khusus negara singgahan sehingga kamu tidak bergantung pada Wi-Fi. Kedua, bila negara singgahan kebetulan tercakup dalam paket regional atau paket perjalananmu, pakai itu. Periksa daftar negara pada halaman paket satu per satu; jangan mengandalkan nama paket saja.",
      "Hal teknis yang perlu diperhatikan adalah waktu aktivasi. Banyak paket menghitung masa aktif sejak profil tersambung ke jaringan pertama kali di negara cakupan, sehingga memasang profil lalu menyalakan data di bandara transit bisa memulai hitungan masa aktif lebih awal dari yang kamu kira, terutama bila negara transit termasuk cakupan paket. Bila negara transit tidak tercakup, profil biasanya tidak tersambung di sana dan masa aktif baru berjalan setelah kamu tiba di negara tujuan. Baca ketentuan paket dan panduan kami tentang kapan memasang dan mengaktifkan eSIM supaya hari pertamamu tidak terbuang.",
      "Atur juga pengaturan ponsel agar tidak ada kejutan. Saat transit, pastikan roaming data pada SIM utama dari Indonesia dimatikan jika kamu tidak ingin ada biaya roaming, dan pilih jalur data seluler secara sadar. Bila eSIM tujuan sudah terpasang tetapi belum ingin diaktifkan, matikan data untuk profil itu sampai tiba. Mode pesawat selama penerbangan tidak mengubah pengaturan profil, tetapi setelah mendarat, nyalakan data pada profil yang kamu inginkan dan tunggu beberapa saat sampai ponsel mendeteksi jaringan.",
      "Bagaimana dengan komunikasi? Untuk memberi kabar singkat, aplikasi pesan lewat Wi-Fi bandara biasanya cukup. Untuk verifikasi seperti OTP, ingat bahwa kode sering dikirim ke SIM utama; jika SIM itu tidak aktif menerima pesan di luar negeri, kode tidak akan masuk. Panduan kami tentang OTP dan WhatsApp di luar negeri menjelaskan cara menyiapkannya. Selesaikan verifikasi penting sebelum berangkat supaya tidak tertahan saat transit.",
      "Pertimbangkan juga aturan keimigrasian saat keluar bandara. Beberapa negara mengharuskan visa atau pendaftaran khusus untuk transit yang melibatkan keluar dari area internasional, dan aturan ini berbeda per negara dan kewarganegaraan. Periksa situs resmi imigrasi negara singgahan sebelum memutuskan keluar bandara, termasuk waktu minimum transit yang aman agar tidak tertinggal penerbangan lanjutan. Memutuskan keluar bandara sebaiknya didasarkan pada jeda yang benar-benar longgar, bukan sekadar niat.",
      "Ringkasnya: transit singkat cukup dengan Wi-Fi dan dokumen offline, transit panjang dengan keluar bandara layak ditopang paket data, dan setiap keputusan harus disertai pemeriksaan daftar negara serta waktu aktivasi. Dengan begitu, paket eSIM untuk negara tujuan tetap utuh sampai kamu benar-benar membutuhkannya.",
    ],
    steps: [
      {
        title: "Tentukan lama dan jenis transit",
        body: "Bedakan transit singkat di area bandara dengan transit panjang yang memungkinkanmu keluar. Kebutuhan data keduanya sangat berbeda.",
      },
      {
        title: "Siapkan dokumen dan peta bandara offline",
        body: "Simpan boarding pass, kode pemesanan, dan informasi pintu keberangkatan dalam bentuk offline sebelum berangkat, sebagai cadangan bila Wi-Fi bandara bermasalah.",
      },
      {
        title: "Periksa apakah negara transit tercakup paket",
        body: "Buka daftar negara pada halaman paket. Bila tidak tercakup dan kamu butuh data, pertimbangkan paket kecil khusus negara singgahan.",
      },
      {
        title: "Atur waktu aktivasi dan jalur data",
        body: "Pahami kapan masa aktif mulai dihitung. Matikan data untuk profil yang belum ingin diaktifkan dan matikan roaming pada SIM utama bila tidak diperlukan.",
      },
      {
        title: "Cek aturan imigrasi sebelum keluar bandara",
        body: "Bila ingin keluar bandara, pastikan syarat visa dan waktu minimum transit pada situs resmi imigrasi negara singgahan sebelum memutuskan.",
      },
    ],
    faqs: [
      {
        question: "Apakah eSIM perlu berlaku di negara transit?",
        answer:
          "Untuk transit singkat di area bandara, biasanya tidak perlu karena Wi-Fi bandara cukup. Untuk transit panjang dengan keluar bandara, paket yang mencakup negara singgahan lebih nyaman.",
      },
      {
        question: "Apakah masa aktif eSIM bisa terpakai saat transit?",
        answer:
          "Bisa, bila negara transit termasuk cakupan paket dan profil tersambung di sana. Baca ketentuan penghitungan masa aktif dan atur data sebelum mendarat.",
      },
      {
        question: "Apakah Wi-Fi bandara cukup aman dan cepat?",
        answer:
          "Kualitasnya berbeda-beda. Siapkan dokumen dan peta offline, dan hindari transaksi sensitif di jaringan terbuka.",
      },
      {
        question: "Bagaimana agar OTP tetap masuk saat transit?",
        answer:
          "Pastikan SIM utama bisa menerima pesan di luar negeri atau pindahkan verifikasi ke aplikasi autentikator, dan selesaikan verifikasi penting sebelum berangkat.",
      },
      {
        question: "Apakah saya boleh keluar bandara saat transit?",
        answer:
          "Tergantung aturan imigrasi negara singgahan dan kewarganegaraanmu. Periksa situs resmi imigrasi dan pastikan waktu transit cukup sebelum keluar.",
      },
    ],
    sources: [APPLE_TRAVEL, APPLE_SETUP, SAMSUNG_ESIM],
    relatedDestinations: [
      { code: "sa", label: "Lihat paket eSIM Arab Saudi" },
      { code: "th", label: "Lihat paket eSIM Thailand" },
    ],
    relatedLinks: [
      { guide: "kapan-memasang-dan-mengaktifkan-esim", label: "Kapan memasang dan mengaktifkan eSIM" },
      { guide: "keamanan-data-wifi-publik-saat-traveling", label: "Keamanan data Wi-Fi publik" },
      { guide: "esim-eropa-satu-paket-banyak-negara", label: "eSIM Eropa satu paket banyak negara" },
    ],
  },
];
