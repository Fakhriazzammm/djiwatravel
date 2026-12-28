import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { BackBar, Page, group } from "@/components/shell";

/**
 * Halaman publik "Hubungkan ke AI": tutorial langkah demi langkah untuk memasang MCP server Djiwa
 * Travel di ChatGPT, Claude, Gemini, dan klien MCP lain. Ditautkan dari halaman Profil.
 *
 * Semua yang ditulis di sini adalah fakta produk yang bisa diverifikasi dari halaman itu sendiri:
 * URL server, nama tool, dan alur bayar (checkout QRIS/Djiwa Pay milik kita). Tidak ada klaim
 * "satukan pembayaran di dalam chat" — karena pembayaran memang terjadi di halaman checkout kami.
 */
const MCP_URL = "https://djiwatravel.com/mcp";
const TOOLS = [
  ["search_packages", "Cari paket: negara, ukuran GB, harga maksimum, masa aktif."],
  ["get_price", "Harga & detail satu paket berdasarkan package_code."],
  ["create_checkout_link", "Tautan checkout siap bayar (QRIS / Djiwa Pay)."],
  [
    "create_checkout_order",
    "Buat pesanan tamu (email + WhatsApp) dan kembalikan tautan bayar QRIS — asisten bisa langsung membuatkan pesanan.",
  ],
  ["order_status", "Status pesanan dari kode pesanan publik."],
  ["my_orders", "Pesanan milikmu (butuh akun tersambung, scope orders:read)."],
  ["my_esims", "eSIM milikmu (butuh akun tersambung, scope esim:read)."],
  ["my_quota", "Sisa kuota & pemakaian eSIM-mu (butuh akun tersambung, scope esim:read)."],
] as const;

const PROMPTS = [
  "Cari eSIM Jepang 10 GB di Djiwa Travel, lalu buatkan tautan bayarnya.",
  "Bandingkan eSIM Jepang 10 GB dan 20 GB di Djiwa Travel. Harga Rupiah.",
  "Carikan eSIM Asia di bawah Rp300.000 untuk 7 hari, dari Djiwa Travel.",
];

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl bg-surface p-3">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="truncate font-mono text-[13px]">{value}</p>
      </div>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(
            () => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            },
            () => undefined,
          );
        }}
        className="tap flex shrink-0 items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[12px] font-semibold"
        aria-label={`Salin ${label}`}
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
        {copied ? "Tersalin" : "Salin"}
      </button>
    </div>
  );
}

export const Route = createFileRoute("/untuk-ai")({
  head: () => ({
    meta: [
      { title: "Hubungkan Djiwa Travel ke ChatGPT, Claude & Gemini (MCP) | Djiwa Travel" },
      {
        name: "description",
        content:
          "Panduan memasang MCP server Djiwa Travel di ChatGPT, Claude, dan Gemini: cari paket eSIM, lihat harga Rupiah, dan buat tautan pembayaran QRIS langsung dari chat.",
      },
      { name: "robots", content: "index,follow" },
    ],
    links: [{ rel: "canonical", href: "https://djiwatravel.com/untuk-ai" }],
  }),
  component: UntukAi,
});

function UntukAi() {
  return (
    <Page>
      <BackBar title="Hubungkan ke AI" />
      <article className="pb-10">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-red">
          Untuk asisten AI
        </p>
        <h1 className="mt-2 text-[22px] font-bold leading-tight tracking-tight">
          Beli eSIM Djiwa Travel langsung dari ChatGPT, Claude, atau Gemini
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-muted-foreground">
          Djiwa Travel punya <b>MCP server</b> publik: asisten AI bisa mencari paket, membaca harga
          Rupiah, lalu memberi kamu tautan pembayaran. Kamu membayar lewat QRIS atau Djiwa Pay di
          halaman checkout kami — nomor WhatsApp dan pembayaran tidak pernah melewati chat.
        </p>
        <section className="mt-3 rounded-xl bg-brand-red-soft px-3 py-2.5 text-[13px] leading-snug text-brand-red">
          <p className="font-bold">Tamu atau akun? Ini bedanya.</p>
          <p className="mt-1 font-semibold">
            Tanpa akun (checkout tamu): cukup email + nomor WhatsApp, bayar QRIS. Tapi eSIM dan
            riwayat <b>tidak tersimpan</b> — pesanan hanya bisa dibuka dari tautan dan email yang
            kamu pakai saat membeli, dan tidak bisa dipulihkan kalau tautannya hilang.
          </p>
          <p className="mt-1.5 font-bold">Dengan akun gratis, kamu bisa:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 font-semibold">
            <li>
              Cek sisa kuota &amp; pemakaian eSIM kapan saja, lengkap dengan waktu pembaruan
              terakhir.
            </li>
            <li>
              Buka eSIM dan riwayat pesanan dari perangkat lain — QR &amp; panduan pemasangan tidak
              hilang.
            </li>
            <li>Tambah kuota ke eSIM yang sama tanpa pasang ulang.</li>
            <li>Terima notifikasi status pesanan, kuota menipis, dan pengingat masa aktif.</li>
            <li>Simpan saldo Djiwa Pay dan bayar lebih cepat.</li>
            <li>Unduh struk kapan pun untuk reimburse atau klaim.</li>
          </ul>
          <p className="mt-1.5 font-semibold">
            Sebagai tamu, semuanya tetap bisa dibeli — hanya tidak tersimpan di akun dan tidak bisa
            dipantau setelah tautannya ditutup.
          </p>
        </section>

        <div className="mt-4">
          <CopyField label="URL MCP server" value={MCP_URL} />
        </div>

        <section className="mt-6" aria-labelledby="langkah-claude">
          <h2 id="langkah-claude" className="text-[16px] font-bold">
            Claude (bisa sekarang)
          </h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[14px] leading-6 text-muted-foreground">
            <li>
              Buka aplikasi Claude → <b>Settings</b> → <b>Connectors</b>.
            </li>
            <li>
              Pilih <b>Add custom connector</b>, tempel URL MCP di atas.
            </li>
            <li>Simpan, lalu mulai chat dan minta paket eSIM seperti contoh di bawah.</li>
          </ol>
        </section>

        <section className="mt-6" aria-labelledby="langkah-chatgpt">
          <h2 id="langkah-chatgpt" className="text-[16px] font-bold">
            ChatGPT
          </h2>
          <p className="mt-1 text-[14px] leading-6 text-muted-foreground">
            ChatGPT memakai app (Apps SDK) yang dibangun di atas MCP yang sama. Selama app Djiwa
            Travel belum terpasang di akunmu, ChatGPT tetap bisa menjawab harga dari halaman publik
            kami; untuk transaksi, gunakan tautan checkout yang kami sediakan di{" "}
            <a className="font-semibold text-brand-red" href="/prices.json">
              /prices.json
            </a>
            .
          </p>
        </section>

        <section className="mt-6" aria-labelledby="langkah-gemini">
          <h2 id="langkah-gemini" className="text-[16px] font-bold">
            Gemini &amp; klien MCP lain
          </h2>
          <p className="mt-1 text-[14px] leading-6 text-muted-foreground">
            Gemini AI Mode untuk pembelian langsung baru tersedia untuk produk di Amerika Serikat,
            Kanada, dan Australia. Gemini Enterprise dan Gemini CLI bisa memakai URL yang sama.
          </p>
          <ul className="mt-2 space-y-1 text-[13.5px] leading-6 text-muted-foreground">
            <li>
              <b>Tempel URL saja:</b> Claude, Cursor, Windsurf, Zed, n8n, Hermes, Grok/xAI (lewat
              klien MCP), dan agent buatan sendiri.
            </li>
            <li>
              <b>Butuh app/resmi:</b> ChatGPT (Apps SDK) dan Meta Muse — keduanya memakai MCP yang
              sama, tapi harus didaftarkan sebagai app di platform masing-masing.
            </li>
            <li>
              <b>Akun tersambung (aktif):</b> dengan OAuth, asisten bisa membuka{" "}
              <b>my_orders, my_esims, my_quota</b> — pesanan, eSIM, dan sisa kuotamu sendiri. Masuk
              dengan Google, setujui scope-nya, dan cabut kapan saja dari <b>Profil → Akses AI</b>.
            </li>
            <li>
              <b>Tanpa menyambungkan akun:</b> asisten tetap bisa mencari paket, membaca harga,
              membuat tautan checkout, dan membuat pesanan tamu. Tapi sisa kuota, eSIM terpasang,
              riwayat pesanan, dan tambah kuota <b>tidak bisa dilihat</b> — asisten akan bilang
              begitu saat menawarkan beli.
            </li>
          </ul>
        </section>

        <section className="mt-6" aria-labelledby="contoh">
          <h2 id="contoh" className="text-[16px] font-bold">
            Contoh perintah
          </h2>
          <ul className="mt-2 space-y-1.5 text-[14px] leading-6 text-muted-foreground">
            {PROMPTS.map((prompt) => (
              <li key={prompt} className="rounded-xl bg-surface p-3">
                “{prompt}”
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6" aria-labelledby="tool">
          <h2 id="tool" className="text-[16px] font-bold">
            Yang bisa dipanggil asisten
          </h2>
          <ul className={`${group} mt-2 divide-y divide-border/70 overflow-hidden`}>
            {TOOLS.map(([name, description]) => (
              <li key={name} className="px-3.5 py-2.5">
                <p className="font-mono text-[13px] font-semibold">{name}</p>
                <p className="text-[13px] text-muted-foreground">{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6" aria-labelledby="data">
          <h2 id="data" className="text-[16px] font-bold">
            Data publik untuk asisten
          </h2>
          <ul className="mt-2 space-y-1 text-[14px] text-muted-foreground">
            <li>
              <a className="font-semibold text-brand-red" href="/prices.json">
                /prices.json
              </a>{" "}
              — harga semua paket (IDR) + waktu sinkron katalog.
            </li>
            <li>
              <a className="font-semibold text-brand-red" href="/llms.txt">
                /llms.txt
              </a>{" "}
              — ringkasan layanan dan daftar halaman penting.
            </li>
            <li>
              <a className="font-semibold text-brand-red" href="/.well-known/mcp.json">
                /.well-known/mcp.json
              </a>{" "}
              — metadata server MCP.
            </li>
          </ul>
        </section>

        <p className="mt-6 text-[12.5px] leading-6 text-muted-foreground">
          Catatan keamanan: server MCP kami hanya membaca katalog publik dan membuat tautan
          checkout. Tidak ada data pribadi yang dibuka, dan tidak ada pembayaran yang diproses di
          dalam chat.
        </p>
      </article>
    </Page>
  );
}
