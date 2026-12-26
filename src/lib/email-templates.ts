import { renderEmail, type EmailHero, type RenderedEmail } from "./email-render";

/** Illustrations are existing brand PNGs (email clients cannot show SVG; WebP is not universal). */
export const EMAIL_IMAGES = [
  { id: "ready", label: "eSIM siap", path: "/assets/esim/mascot-ready-v1.png" },
  { id: "processing", label: "Sedang diproses", path: "/assets/esim/mascot-processing-v1.png" },
  { id: "active", label: "Sedang dipakai", path: "/assets/esim/mascot-active-v1.png" },
  { id: "low", label: "Kuota menipis", path: "/assets/esim/mascot-low-v1.png" },
  { id: "expired", label: "Kedaluwarsa", path: "/assets/esim/mascot-expired-v1.png" },
  { id: "hero", label: "Maskot Djiwa", path: "/assets/home-hero/mascot-v6.png" },
  { id: "think", label: "Maskot berpikir", path: "/assets/home-hero/mascot-ai-think-v1.png" },
  { id: "map", label: "Maskot dan peta", path: "/assets/home-hero/mascot-map-v1.png" },
] as const;
export type EmailImageId = (typeof EMAIL_IMAGES)[number]["id"];
export const NO_IMAGE = "none" as const;
export type EmailImageChoice = EmailImageId | typeof NO_IMAGE;

export function emailHero(origin: string, id: EmailImageChoice): EmailHero | null {
  const image = EMAIL_IMAGES.find((i) => i.id === id);
  return image ? { src: `${origin}${image.path}`, alt: image.label } : null;
}

export type EmailDraft = {
  subject: string;
  preheader: string;
  title: string;
  body: string;
  image: EmailImageChoice;
  ctaLabel: string;
  ctaHref: string;
  accent: string;
};

export type EmailTemplate = {
  id: string;
  name: string;
  category: "Pelanggan" | "Promo" | "Layanan" | "Pesanan";
  description: string;
  draft: EmailDraft;
};

const BRAND = "#b4232f";

export const BLANK_DRAFT: EmailDraft = {
  subject: "",
  preheader: "",
  title: "",
  body: "",
  image: "hero",
  ctaLabel: "Buka Djiwa Travel",
  ctaHref: "/",
  accent: BRAND,
};

export const EMAIL_TEMPLATES: readonly EmailTemplate[] = [
  {
    id: "kosong",
    name: "Kosong",
    category: "Pelanggan",
    description: "Mulai dari halaman kosong dengan maskot Djiwa.",
    draft: BLANK_DRAFT,
  },
  {
    id: "selamat-datang",
    name: "Selamat datang",
    category: "Pelanggan",
    description: "Sapaan untuk pelanggan baru.",
    draft: {
      subject: "Selamat datang di Djiwa Travel",
      preheader: "eSIM, Titip Belanja, dan Kirim Barang dalam satu aplikasi.",
      title: "Selamat datang di Djiwa Travel!",
      body: "Terima kasih sudah bergabung. Dari eSIM sebelum berangkat sampai belanja dan kirim barang dari Jepang, semuanya bisa diurus di sini.\n\nMulai dari eSIM untuk tujuanmu, aktif dalam hitungan menit.",
      image: "hero",
      ctaLabel: "Lihat eSIM",
      ctaHref: "/my-esim",
      accent: BRAND,
    },
  },
  {
    id: "pasang-esim",
    name: "Ingat pasang eSIM",
    category: "Pelanggan",
    description: "Dorong pelanggan yang belum memasang eSIM.",
    draft: {
      subject: "eSIM kamu sudah siap, ayo pasang sekarang",
      preheader: "Pasang sebelum berangkat supaya langsung online begitu mendarat.",
      title: "eSIM kamu menunggu dipasang",
      body: "Kami lihat eSIM kamu sudah siap tetapi belum dipasang. Pasang sekarang lewat Wi-Fi supaya begitu mendarat kamu langsung online.\n\nButuh bantuan? Balas email ini atau buka halaman eSIM Saya.",
      image: "ready",
      ctaLabel: "Pasang eSIM",
      ctaHref: "/my-esim",
      accent: BRAND,
    },
  },
  {
    id: "kuota-menipis",
    name: "Kuota menipis",
    category: "Layanan",
    description: "Ajak pelanggan menambah kuota.",
    draft: {
      subject: "Kuota eSIM kamu hampir habis",
      preheader: "Tambah kuota tanpa pasang ulang eSIM.",
      title: "Kuota eSIM tinggal sedikit",
      body: "Tambah kuota sekarang, langsung masuk ke eSIM yang sama tanpa pasang ulang.",
      image: "low",
      ctaLabel: "Tambah kuota",
      ctaHref: "/my-esim",
      accent: "#c2570c",
    },
  },
  {
    id: "promo",
    name: "Promo / diskon",
    category: "Promo",
    description: "Kabar promo atau voucher terbatas.",
    draft: {
      subject: "Promo spesial untukmu",
      preheader: "Berlaku terbatas, jangan sampai terlewat.",
      title: "Promo spesial untukmu",
      body: "Tulis detail promo di sini: apa yang didapat, kodenya, dan sampai kapan berlaku.\n\nSyarat dan ketentuan berlaku.",
      image: "map",
      ctaLabel: "Pakai promo",
      ctaHref: "/my-esim",
      accent: "#0f766e",
    },
  },
  {
    id: "info-layanan",
    name: "Info layanan",
    category: "Layanan",
    description: "Pengumuman fitur baru atau perubahan layanan.",
    draft: {
      subject: "Kabar terbaru dari Djiwa Travel",
      preheader: "Ada yang baru di Djiwa Travel.",
      title: "Ada yang baru di Djiwa Travel",
      body: "Ceritakan perubahan atau fitur baru secara singkat. Jelaskan apa manfaatnya untuk pelanggan.",
      image: "think",
      ctaLabel: "Lihat selengkapnya",
      ctaHref: "/",
      accent: "#1d4ed8",
    },
  },
  {
    id: "gangguan",
    name: "Maaf / gangguan",
    category: "Layanan",
    description: "Permintaan maaf dan langkah penyelesaian.",
    draft: {
      subject: "Mohon maaf atas ketidaknyamanannya",
      preheader: "Kami sedang menanganinya.",
      title: "Mohon maaf atas ketidaknyamanannya",
      body: "Jelaskan apa yang terjadi, apa dampaknya, dan apa yang sedang kami lakukan.\n\nTim kami siap membantu kalau kamu masih mengalami kendala.",
      image: "expired",
      ctaLabel: "Hubungi dukungan",
      ctaHref: "/support",
      accent: "#475569",
    },
  },
  {
    id: "titip-belanja",
    name: "Update Titip Belanja",
    category: "Pesanan",
    description: "Kabar progres pesanan Titip Belanja.",
    draft: {
      subject: "Update pesanan Titip Belanja kamu",
      preheader: "Ada perkembangan baru untuk pesananmu.",
      title: "Pesanan Titip Belanja kamu diperbarui",
      body: "Tulis status terbaru pesanan: sudah dibeli, dalam pengiriman, atau tiba.",
      image: "active",
      ctaLabel: "Lihat pesanan",
      ctaHref: "/my-orders",
      accent: BRAND,
    },
  },
  {
    id: "kirim-barang",
    name: "Update Kirim Barang",
    category: "Pesanan",
    description: "Kabar progres pengiriman barang dari Jepang.",
    draft: {
      subject: "Update pengiriman barang kamu",
      preheader: "Paketmu sedang dalam perjalanan.",
      title: "Pengiriman barang kamu diperbarui",
      body: "Tulis status terbaru pengiriman: diterima gudang, dikirim, atau tiba.",
      image: "processing",
      ctaLabel: "Lacak pengiriman",
      ctaHref: "/kirim-barang",
      accent: BRAND,
    },
  },
  {
    id: "terima-kasih",
    name: "Terima kasih",
    category: "Pelanggan",
    description: "Ucapan terima kasih dan ajakan memberi ulasan.",
    draft: {
      subject: "Terima kasih sudah memakai Djiwa Travel",
      preheader: "Cerita perjalananmu berarti bagi kami.",
      title: "Terima kasih!",
      body: "Semoga perjalananmu menyenangkan. Kalau ada masukan, balas email ini, kami senang mendengarnya.",
      image: "ready",
      ctaLabel: "Kembali ke Djiwa Travel",
      ctaHref: "/",
      accent: "#15803d",
    },
  },
];

export const EMAIL_CATEGORIES = ["Pelanggan", "Promo", "Layanan", "Pesanan"] as const;

/** Relative links resolve against the site origin; anything else must be http(s). */
export function resolveCtaHref(origin: string, href: string): string | null {
  const value = href.trim();
  if (value.startsWith("/") && !value.startsWith("//")) return `${origin}${value}`;
  return /^https?:\/\/[^\s]+$/i.test(value) ? value : null;
}

export function renderDraft(
  draft: EmailDraft,
  origin: string,
  unsubscribeHref: string | null,
): RenderedEmail {
  const href = draft.ctaLabel.trim() ? resolveCtaHref(origin, draft.ctaHref) : null;
  return renderEmail({
    title: draft.title || draft.subject,
    paragraphs: draft.body
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean),
    ...(href ? { cta: { label: draft.ctaLabel.trim(), href } } : {}),
    hero: emailHero(origin, draft.image),
    accent: draft.accent,
    ...(draft.preheader.trim() ? { preheader: draft.preheader.trim() } : {}),
    unsubscribeHref,
  });
}

/** Parses pasted recipients (comma, semicolon, space or newline separated) into unique emails. */
export function parseRecipientEmails(raw: string) {
  const seen = new Set<string>();
  const invalid: string[] = [];
  for (const token of raw.split(/[\s,;]+/).filter(Boolean)) {
    const email = token.toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 200) seen.add(email);
    else invalid.push(token);
  }
  return { emails: [...seen], invalid };
}
