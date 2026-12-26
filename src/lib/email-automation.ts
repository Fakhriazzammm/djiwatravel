import { createHmac, timingSafeEqual } from "node:crypto";

export const AUTOMATION_KINDS = [
  "receipt",
  "install_reminder",
  "shopping_status",
  "shipping_status",
  "low_quota",
] as const;
export type AutomationKind = (typeof AUTOMATION_KINDS)[number];

export const AUTOMATION_INFO: Record<
  AutomationKind,
  { label: string; detail: string; optional: boolean }
> = {
  receipt: {
    label: "Struk pembelian eSIM",
    detail: "Dikirim sekali setelah eSIM siap, berisi paket, total, dan tautan pesanan.",
    optional: false,
  },
  install_reminder: {
    label: "Pengingat pasang eSIM",
    detail:
      "H+1 dan H+3 setelah bayar untuk eSIM yang belum dipasang. Berhenti otomatis setelah pelanggan konfirmasi.",
    optional: true,
  },
  shopping_status: {
    label: "Status Titip Belanja",
    detail: "Email dan push: dibayar, dibeli, dikirim, tiba, dan diterima.",
    optional: false,
  },
  shipping_status: {
    label: "Status Kirim Barang",
    detail: "Email dan push: dibayar, dikirim, tiba, dan diterima.",
    optional: false,
  },
  low_quota: {
    label: "Kuota eSIM menipis",
    detail: "Sekali per ambang kuota rendah, dengan tautan tambah kuota.",
    optional: true,
  },
};

export type BroadcastSegment = "not_installed" | "all_buyers" | "members";
export const SEGMENT_INFO: Record<BroadcastSegment, { label: string; detail: string }> = {
  not_installed: {
    label: "Belum pasang eSIM",
    detail: "Pembeli dengan eSIM siap tetapi belum konfirmasi terpasang.",
  },
  all_buyers: {
    label: "Semua pembeli eSIM",
    detail: "Pembeli dengan pesanan eSIM yang sudah selesai.",
  },
  members: { label: "Semua anggota", detail: "Semua akun terdaftar." },
};

function unsubscribeSecret() {
  return (
    process.env["TRAVEL_UNSUBSCRIBE_SECRET"]?.trim() ||
    process.env["HELIPOD_EMAIL_WEBHOOK_SECRET"]?.trim() ||
    ""
  );
}

export function unsubscribeToken(email: string): string | null {
  const secret = unsubscribeSecret();
  if (!secret) return null;
  return createHmac("sha256", secret).update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
}

export function verifyUnsubscribeToken(email: string, token: string): boolean {
  const expected = unsubscribeToken(email);
  if (!expected || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}

export function unsubscribeUrl(origin: string, email: string): string | null {
  const token = unsubscribeToken(email);
  if (!token) return null;
  return `${origin}/unsubscribe?e=${encodeURIComponent(email.trim().toLowerCase())}&t=${token}`;
}

export { renderEmail, formatIdr, type RenderedEmail } from "./email-render";

/** Install reminder windows in whole days since payment: first nudge at D+1, second at D+3. */
export function installReminderStage(paidAgeDays: number): 1 | 2 | null {
  if (paidAgeDays >= 3 && paidAgeDays < 10) return 2;
  if (paidAgeDays >= 1 && paidAgeDays < 3) return 1;
  return null;
}
