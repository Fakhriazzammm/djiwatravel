/**
 * Helipod Domain API client (server only). The key lives in HELIPOD_API_KEY (whole-account key with the
 * Domain API) and is never sent to the browser. Without it every call reports "not configured".
 */
const BASE = "https://api.helipod.io/api";

export class HelipodNotConfigured extends Error {
  constructor() {
    super("Pembelian domain belum diaktifkan.");
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const key = process.env["HELIPOD_API_KEY"]?.trim();
  if (!key) throw new HelipodNotConfigured();
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      ...init?.headers,
    },
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: string;
    code?: string;
  } | null;
  if (!res.ok || body?.success === false) {
    throw new Error(
      `Helipod ${res.status}${body?.code ? ` ${body.code}` : ""}: ${body?.error ?? "gagal"}`,
    );
  }
  return (body && "data" in body ? body.data : body) as T;
}

export function helipodConfigured() {
  return Boolean(process.env["HELIPOD_API_KEY"]?.trim());
}

/** Selling price = cost + 30%, at least +Rp20.000, rounded up to Rp1.000. */
export function domainSellPrice(costIdr: number) {
  const raw = Math.max(costIdr * 1.3, costIdr + 20_000);
  return Math.ceil(raw / 1000) * 1000;
}

export function splitDomain(domain: string) {
  const d = domain.trim().toLowerCase();
  const parts = d.split(".");
  // .co.id / .web.id style endings are two labels; everything else is one.
  const ext =
    parts.length >= 3 && parts[parts.length - 2]!.length <= 3
      ? parts.slice(-2).join(".")
      : parts.slice(-1)[0]!;
  return { domain: d, ext: `.${ext}` };
}

type PriceRow = {
  domain_extension: { extension: string };
  registration: Record<string, number>;
};

export async function quoteDomain(domain: string) {
  const { domain: d, ext } = splitDomain(domain);
  const found = await call<{ available?: number | boolean; name?: string }>(
    `/domains/search?domain=${encodeURIComponent(d)}`,
  );
  const raw = await call<PriceRow[] | { data?: PriceRow[] }>("/domains/prices");
  const prices = Array.isArray(raw) ? raw : (raw.data ?? []);
  const row = prices.find((p) => p.domain_extension.extension === ext);
  const cost = row?.registration["1"];
  const available = Boolean(found.available);
  if (!row || !cost)
    return { domain: d, available: false as const, reason: "Ekstensi tidak dijual." };
  return { domain: d, available, costIdr: cost, priceIdr: domainSellPrice(cost) };
}

export async function registerDomain(domain: string) {
  const r = await call<{ id?: number | string }>("/domains/register", {
    method: "POST",
    body: JSON.stringify({ domain, years: 1, whoisProtection: false }),
  });
  return { id: r?.id != null ? String(r.id) : null };
}

/** Point root + www at the Travel VPS. New domain has no records, so nothing existing is replaced. */
export async function pointDomainAt(helipodId: string, ip: string) {
  const existing = await call<{ type: string; name: string; value: string }[]>(
    `/domains/${helipodId}/dns`,
  );
  const keep = Array.isArray(existing) ? existing : [];
  const records = [
    ...keep.filter((r) => !(r.type === "A" && (r.name === "@" || r.name === "www"))),
    { type: "A", name: "@", value: ip, ttl: 300 },
    { type: "A", name: "www", value: ip, ttl: 300 },
  ];
  await call(`/domains/${helipodId}/dns`, { method: "PUT", body: JSON.stringify({ records }) });
}
