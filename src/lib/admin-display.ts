export type AdminCustomer = {
  label: "Customer — email masked" | "Nama belum tersedia" | "Pembeli";
  email: string | null;
  whatsapp: string | null;
};

export function maskEmail(value: string | null | undefined): string | null {
  if (!value) return null;
  const at = value.indexOf("@");
  if (at <= 0 || at === value.length - 1) return "••••••";
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  return `${local.slice(0, 1)}${"•".repeat(Math.min(5, Math.max(3, local.length)))}@${domain}`;
}

export function maskWhatsapp(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  if (digits.length < 4) return "••••";
  return `${"•".repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

/** Order screens show the real buyer contact so Admin can reach the customer; other lists stay masked. */
export function toAdminBuyer(
  email: string | null | undefined,
  whatsapp: string | null | undefined,
): AdminCustomer {
  const cleanEmail = email?.trim() || null;
  const cleanWhatsapp = whatsapp?.trim() || null;
  return {
    label: cleanEmail || cleanWhatsapp ? "Pembeli" : "Nama belum tersedia",
    email: cleanEmail,
    whatsapp: cleanWhatsapp,
  };
}

export function toAdminCustomer(
  email: string | null | undefined,
  whatsapp: string | null | undefined,
): AdminCustomer {
  const maskedEmail = maskEmail(email);
  const maskedWhatsapp = maskWhatsapp(whatsapp);
  return {
    label: maskedEmail || maskedWhatsapp ? "Customer — email masked" : "Nama belum tersedia",
    email: maskedEmail,
    whatsapp: maskedWhatsapp,
  };
}

export function humanizeAdminStatus(status: string | null | undefined): string {
  if (!status) return "Status belum tersedia";
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatAdminDateTime(value: string | null | undefined): string {
  if (!value) return "Waktu belum tersedia";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Waktu belum tersedia"
    : date.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
}

export function maskSensitiveValue(
  value: string | number | null | undefined,
  hidden: boolean,
): string {
  if (!hidden) return value === null || value === undefined ? "—" : String(value);
  return "••••";
}

export function projectAdminPrivacy(
  value: string | number | null | undefined,
  hidden: boolean,
): string {
  return hidden ? "••••" : value === null || value === undefined ? "—" : String(value);
}

export function projectAdminIdentifier(value: string | null | undefined, hidden: boolean): string {
  return hidden ? "••••" : (value ?? "—");
}

export function projectAdminTitle(
  value: string | null | undefined,
  hidden: boolean,
): string | undefined {
  return hidden ? undefined : (value ?? undefined);
}

export function projectAdminCustomer(customer: AdminCustomer, hidden: boolean): AdminCustomer {
  if (!hidden) return customer;
  return {
    label: "Customer — email masked",
    email: customer.email ? "••••" : null,
    whatsapp: customer.whatsapp ? "••••" : null,
  };
}

export function projectAdminCount(value: number | null | undefined, hidden: boolean): string {
  return hidden ? "••••" : value === null || value === undefined ? "—" : String(value);
}

export function projectAdminAmount(
  amount: number | null | undefined,
  currency: string | null | undefined,
  hidden: boolean,
): string {
  if (amount === null || amount === undefined || !currency) return "—";
  return hidden ? `${currency} ••••` : `${currency} ${amount.toLocaleString("id-ID")}`;
}

export function ageFrom(value: string | null | undefined, now = Date.now()): string {
  if (!value) return "Usia tidak tersedia";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Usia tidak tersedia";
  const minutes = Math.max(0, Math.floor((now - timestamp) / 60000));
  if (minutes < 60) return `${minutes} mnt`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam`;
  return `${Math.floor(hours / 24)} hari`;
}

export type AdminPeriod = "daily" | "weekly" | "monthly";

export function maskReference(value: string | null | undefined): string | null {
  if (!value) return null;
  return `••••${value.slice(-4)}`;
}

export type AdminErrorCategory =
  | "provider_timeout"
  | "provider_unavailable"
  | "provider_rejected"
  | "validation_failed"
  | "duplicate_event"
  | "expired"
  | "processing_failed"
  | "unknown";

export function classifyAdminError(value: string | null | undefined): AdminErrorCategory | null {
  if (!value) return null;
  const error = value.toLowerCase();
  if (/timeout|timed out|deadline/.test(error)) return "provider_timeout";
  if (/unavailable|econn|connection|network|503|502|429/.test(error)) return "provider_unavailable";
  if (/reject|declin|invalid.*provider|provider.*error|4\d\d/.test(error))
    return "provider_rejected";
  if (/valid|schema|missing|required|format/.test(error)) return "validation_failed";
  if (/duplicate|already processed|idempot/.test(error)) return "duplicate_event";
  if (/expir/.test(error)) return "expired";
  return "processing_failed";
}
