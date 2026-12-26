import { z } from "zod";

export const NOTIFY_AUDIENCES = [
  "custom",
  "members",
  "push",
  "not_installed",
  "all_buyers",
] as const;
export type NotifyAudience = (typeof NOTIFY_AUDIENCES)[number];

export const NOTIFY_AUDIENCE_INFO: Record<NotifyAudience, { label: string; detail: string }> = {
  custom: { label: "Perorangan", detail: "Tempel email pelanggan yang sudah punya akun." },
  members: { label: "Semua member", detail: "Semua pelanggan yang punya akun." },
  push: { label: "Push aktif", detail: "Pelanggan dengan perangkat yang mengizinkan push." },
  not_installed: { label: "Belum install eSIM", detail: "eSIM siap tetapi belum dipasang." },
  all_buyers: { label: "Semua pembeli", detail: "Semua pembeli eSIM yang punya akun." },
};

export const NOTIFY_DESTINATIONS = [
  { href: "/", label: "Beranda" },
  { href: "/my-esim", label: "eSIM Saya" },
  { href: "/my-orders", label: "Pesanan" },
  { href: "/kirim-barang", label: "Kirim Barang" },
  { href: "/support", label: "Dukungan" },
] as const;

export const TITLE_MAX = 60;
export const BODY_MAX = 180;

export type NotifyDraft = { title: string; body: string; href: string };

export const NOTIFY_TEMPLATES: ReadonlyArray<{
  id: string;
  name: string;
  icon: string;
  draft: NotifyDraft;
}> = [
  { id: "kosong", name: "Kosong", icon: "✏️", draft: { title: "", body: "", href: "/" } },
  {
    id: "pasang-esim",
    name: "Ingat pasang eSIM",
    icon: "📲",
    draft: {
      title: "eSIM kamu belum dipasang",
      body: "Pasang sekarang lewat WiFi supaya langsung online begitu mendarat.",
      href: "/my-esim",
    },
  },
  {
    id: "kuota",
    name: "Tambah kuota",
    icon: "📶",
    draft: {
      title: "Kuota eSIM hampir habis",
      body: "Tambah kuota tanpa pasang ulang, langsung masuk ke eSIM yang sama.",
      href: "/my-esim",
    },
  },
  {
    id: "promo",
    name: "Promo",
    icon: "🎁",
    draft: {
      title: "Promo spesial untukmu",
      body: "Ada voucher terbatas untuk eSIM. Cek sekarang sebelum habis.",
      href: "/my-esim",
    },
  },
  {
    id: "info",
    name: "Info layanan",
    icon: "📣",
    draft: {
      title: "Ada yang baru di Djiwa Travel",
      body: "Kami menambahkan fitur baru. Buka aplikasi untuk melihatnya.",
      href: "/",
    },
  },
  {
    id: "maaf",
    name: "Maaf / gangguan",
    icon: "🙏",
    draft: {
      title: "Mohon maaf atas gangguannya",
      body: "Kami sudah menanganinya. Hubungi dukungan kalau masih ada kendala.",
      href: "/support",
    },
  },
  {
    id: "kirim-barang",
    name: "Kirim Barang",
    icon: "📦",
    draft: {
      title: "Update pengiriman barangmu",
      body: "Ada perkembangan baru untuk pengirimanmu. Lacak sekarang.",
      href: "/kirim-barang",
    },
  },
];

/** Notifications deep-link inside the app only: a path, never an external URL. */
export const isSafeNotifyHref = (href: string) => /^\/(?!\/)[^\s]*$/.test(href.trim());

export const notifyDraftSchema = z.object({
  title: z.string().trim().min(3).max(TITLE_MAX),
  body: z.string().trim().min(5).max(BODY_MAX),
  href: z.string().trim().max(200).refine(isSafeNotifyHref, "Tautan harus berupa /halaman."),
});
