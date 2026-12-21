import { pool } from "@/db/client.server";
import { escapeEmailHtml } from "./esim-preorder-email";

/**
 * Supplier-wallet shortage alerts. Raised when a customer tries to buy something the supplier wallet
 * cannot cover. One row per (kind, ref, reason) tracks the demand for Admin; an email to the ops
 * address is queued at most once per six hours per row through the durable email outbox.
 */

const EMAIL_WINDOW_MS = 6 * 60 * 60 * 1_000;
const DEFAULT_ALERT_EMAIL = "fakhriazzamm@gmail.com";

export type ProviderShortage = {
  /** Product line, e.g. "esim". Other lines (titip belanja, ...) reuse the same alert. */
  kind: string;
  /** Stable item reference, e.g. the package code. */
  ref: string;
  label: string;
  reason: "unaffordable" | "balance_unknown";
  requiredUnits: number | null;
  balanceUnits: number | null;
};

export function adminAlertEmail(): string {
  return process.env["ADMIN_ALERT_EMAIL"]?.trim() || DEFAULT_ALERT_EMAIL;
}

function usd(units: number | null): string {
  return units === null ? "tidak terbaca" : `USD ${(units / 10_000).toFixed(2)}`;
}

export function buildShortageEmail(shortage: ProviderShortage, attempts: number) {
  const headline =
    shortage.reason === "balance_unknown"
      ? "Saldo provider tidak terbaca saat pelanggan mau membeli"
      : "Saldo provider kurang, pelanggan mau membeli";
  const lines = [
    `Produk: ${shortage.label} (${shortage.kind})`,
    `Kode: ${shortage.ref}`,
    `Saldo provider: ${usd(shortage.balanceUnits)}`,
    `Saldo dibutuhkan: ${usd(shortage.requiredUnits)}`,
    `Percobaan beli sejak alert dibuka: ${attempts}`,
    "Top up saldo eSIM Access agar penjualan tidak tertahan.",
  ];
  return {
    subject: `[Djiwa Travel] ${headline}`,
    text: `${headline}\n\n${lines.join("\n")}`,
    html: `<p><strong>${escapeEmailHtml(headline)}</strong></p><ul>${lines
      .map((line) => `<li>${escapeEmailHtml(line)}</li>`)
      .join("")}</ul>`,
  };
}

/** Never throws: an alert failure must not change the customer-facing outcome of checkout. */
export async function reportProviderShortage(shortage: ProviderShortage): Promise<void> {
  try {
    const dedupeKey = `${shortage.kind}:${shortage.ref}:${shortage.reason}`;
    const upserted = await pool.query(
      `insert into public.provider_shortage_alerts
         (dedupe_key, kind, ref, label, reason, required_units, balance_units)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (dedupe_key) do update
         set attempts = provider_shortage_alerts.attempts + 1, last_seen_at = now(),
             label = excluded.label, required_units = excluded.required_units,
             balance_units = excluded.balance_units, resolved_at = null
       returning attempts`,
      [
        dedupeKey,
        shortage.kind,
        shortage.ref.slice(0, 160),
        shortage.label.slice(0, 200),
        shortage.reason,
        shortage.requiredUnits,
        shortage.balanceUnits,
      ],
    );
    const attempts = Number(upserted.rows[0]?.attempts ?? 1);
    const email = buildShortageEmail(shortage, attempts);
    const bucket = Math.floor(Date.now() / EMAIL_WINDOW_MS);
    await pool.query(
      `insert into public.travel_email_outbox
         (idempotency_key, order_id, recipient_email, subject, html_body, text_body)
       values ($1, null, $2, $3, $4, $5)
       on conflict (idempotency_key) do nothing`,
      [`shortage:${dedupeKey}:${bucket}`, adminAlertEmail(), email.subject, email.html, email.text],
    );
  } catch (error) {
    console.error("[travel] alert saldo provider gagal dicatat", {
      reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
    });
  }
}

export type OpenShortageAlert = {
  id: string;
  kind: string;
  ref: string;
  label: string;
  reason: "unaffordable" | "balance_unknown";
  requiredUnits: number | null;
  balanceUnits: number | null;
  attempts: number;
  lastSeenAt: string;
};

export async function listOpenShortageAlerts(limit = 20): Promise<OpenShortageAlert[]> {
  const result = await pool.query(
    `select id, kind, ref, label, reason, required_units, balance_units, attempts, last_seen_at
       from public.provider_shortage_alerts where resolved_at is null
      order by last_seen_at desc limit $1`,
    [limit],
  );
  return result.rows.map((row) => ({
    id: String(row.id),
    kind: String(row.kind),
    ref: String(row.ref),
    label: String(row.label),
    reason: row.reason === "balance_unknown" ? "balance_unknown" : "unaffordable",
    requiredUnits: row.required_units === null ? null : Number(row.required_units),
    balanceUnits: row.balance_units === null ? null : Number(row.balance_units),
    attempts: Number(row.attempts),
    lastSeenAt: new Date(row.last_seen_at).toISOString(),
  }));
}

/**
 * Closes alerts the current balance now covers; they reopen by themselves if the shortage recurs.
 * An alert about a package of a retired provider can never be covered by the Firsty balance and
 * the package is no longer for sale, so it closes too.
 */
export async function resolveCoveredShortageAlerts(balanceUnits: number | null): Promise<void> {
  if (balanceUnits === null || !Number.isFinite(balanceUnits)) return;
  await pool.query(
    `update public.provider_shortage_alerts set resolved_at = now()
      where resolved_at is null
        and (reason = 'balance_unknown' or required_units is null or required_units <= $1
             or (kind = 'esim' and ref !~ '^firsty:'))`,
    [balanceUnits],
  );
}
