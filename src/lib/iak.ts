import { createHash, createHmac } from "node:crypto";
import { RESELLER_CONFIG } from "./reseller-config";
import { iakCountryCode } from "./iak-countries";

/**
 * IAK eSIM International, reached only through Djiwa Tentram's `iak-ppob` gateway. Tentram holds the
 * IAK credentials and deposit; Travel signs each call with HMAC-SHA256(IAK_GATEWAY_SECRET,
 * `${timestamp}.${rawBody}`). Prices are whole rupiah; the app prices in 1/10,000 USD "units", so
 * IAK rupiah are converted through the configured rate and back again without loss of rupiah.
 */
const DEFAULT_GATEWAY = "https://api.djiwatentram.web.id/api/ppob/iak/";
const CATALOG_TTL_MS = 10 * 60_000;

export class IakError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "IakError";
  }
}

type Json = Record<string, unknown>;

export type IakProduct = {
  product_code: string;
  product_description?: string;
  product_nominal?: string;
  product_details?: string;
  product_price: number;
  product_type?: string;
  product_category?: string;
  status?: string;
};

export type IakOrderStatus = "pending" | "success" | "failed";
export type IakOrder = {
  refId: string;
  status: IakOrderStatus;
  /** True only for "TRANSACTION NOT FOUND": the ref_id was never submitted. */
  notFound: boolean;
  message: string;
  activationCode: string | null;
  serialNumber: string | null;
  transactionId: string | null;
  priceIdr: number | null;
};

export function iakUnitsFromIdr(idr: number): number {
  return Math.round((idr * 10_000) / RESELLER_CONFIG.usdToIdr);
}

/**
 * IAK answers `sn` with the real ICCID only once the eSIM has been issued; before that it is empty,
 * a fake placeholder or a non-numeric ref. Only a plain 18-22 digit value is a usable ICCID, and
 * anything else must fall back to a synthetic key instead of pretending to be one.
 */
const REAL_ICCID_RE = /^\d{18,22}$/;
export function isRealIccid(sn: string | null | undefined): boolean {
  return REAL_ICCID_RE.test(String(sn ?? "").trim());
}

async function gateway<T = Json>(body: Json, timeoutMs = 60_000): Promise<T> {
  const secret = process.env["IAK_GATEWAY_SECRET"];
  if (!secret) throw new IakError("IAK belum dikonfigurasi di server", "iak_not_configured");
  const rawBody = JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const response = await fetch(process.env["IAK_GATEWAY_URL"] || DEFAULT_GATEWAY, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-djiwa-source": "djiwa-travel",
      "x-djiwa-timestamp": timestamp,
      "x-djiwa-signature": signature,
    },
    body: rawBody,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    data?: { data?: unknown } & Json;
    error?: { code?: string; message?: string };
  };
  if (!response.ok || payload.success === false) {
    throw new IakError(
      payload.error?.message ?? `IAK gateway ${response.status}`,
      payload.error?.code ?? `http_${response.status}`,
    );
  }
  return payload.data as T;
}

/* ---------------------------------- catalogue ---------------------------------- */

type RegionList = { slug: string; countries: Array<{ name: string }> };
let catalogCache: { at: number; products: IakProduct[]; regions: Map<string, string[]> } | null =
  null;

function regionCountries(regions: RegionList[]) {
  const map = new Map<string, string[]>();
  for (const region of regions) {
    const codes = region.countries
      .map((country) => iakCountryCode(country.name))
      .filter((code): code is string => Boolean(code));
    map.set(region.slug, [...new Set(codes)]);
  }
  return map;
}

async function loadCatalog() {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache;
  const [priceList, regionList] = await Promise.all([
    gateway<{ data?: { pricelist?: IakProduct[] } }>({ action: "price-list" }, 90_000),
    gateway<{ data?: { list?: RegionList[] } }>({ action: "esim-international-list" }),
  ]);
  const products = (priceList.data?.pricelist ?? []).filter(
    (product) => product.product_type === "esiminternational" && product.status === "active",
  );
  catalogCache = {
    at: Date.now(),
    products,
    regions: regionCountries(regionList.data?.list ?? []),
  };
  return catalogCache;
}

const NOMINAL_RE = /(\d+(?:\.\d+)?)\s*(GB|MB)\s+(\d+)\s*days?/i;

/** Resolves a price-list category (`local_japan`, `regional_asia_link`, ...) to ISO country codes. */
export function iakCategoryCountries(category: string, regions: Map<string, string[]>): string[] {
  if (category.startsWith("local_")) {
    const code = iakCountryCode(category.slice("local_".length));
    return code ? [code] : [];
  }
  const key = category.replace(/^(regional|global)_/, "");
  for (const candidate of [key, `global_${key}`]) {
    const exact = regions.get(candidate);
    if (exact?.length) return exact;
  }
  // Category names are cut at 30 characters (`south_america_11_coun`), so also match by prefix.
  for (const [slug, codes] of regions) {
    if (codes.length && (slug.startsWith(key) || key.startsWith(slug))) return codes;
  }
  return [];
}

/** Maps an IAK eSIM product into the catalogue shape the app already normalizes and prices. */
export function iakProductToProviderPackage(product: IakProduct, countries: string[]) {
  const match = NOMINAL_RE.exec(product.product_nominal ?? "");
  if (!match || countries.length === 0 || !(product.product_price > 0)) return null;
  const amount = Number(match[1]);
  const bytes = Math.round(amount * (match[2]!.toUpperCase() === "GB" ? 1024 ** 3 : 1024 ** 2));
  const code = `iak:${product.product_code}`;
  return {
    packageCode: code,
    slug: code,
    name: (product.product_nominal ?? product.product_code).replace(/\s+/g, " ").trim(),
    location: countries.join(","),
    volume: bytes,
    duration: Number(match[3]),
    price: iakUnitsFromIdr(product.product_price),
    speed: "4G/5G",
    supportTopUpType: 1,
    provider: "iak" as const,
    carrier: product.product_description ?? null,
    description: product.product_details ?? null,
  };
}

export async function fetchIakPackages(filter: { country?: string } = {}) {
  const { products, regions } = await loadCatalog();
  const wanted = filter.country?.trim().toUpperCase();
  const out: NonNullable<ReturnType<typeof iakProductToProviderPackage>>[] = [];
  for (const product of products) {
    const countries = iakCategoryCountries(product.product_category ?? "", regions);
    if (wanted && !countries.includes(wanted)) continue;
    const mapped = iakProductToProviderPackage(product, countries);
    if (mapped) out.push(mapped);
  }
  return out;
}

export function isIakPackageCode(code: string): boolean {
  return code.trim().startsWith("iak:");
}

export async function fetchIakPackage(packageCode: string) {
  const productCode = packageCode.trim().replace(/^iak:/, "");
  const { products, regions } = await loadCatalog();
  const product = products.find((item) => item.product_code === productCode);
  if (!product) return null;
  return iakProductToProviderPackage(
    product,
    iakCategoryCountries(product.product_category ?? "", regions),
  );
}

/* ------------------------------------ orders ------------------------------------ */

/** IAK wants a unique, short ref_id; derive it from the order's transaction id and attempt. */
export function iakRefId(transactionId: string, attempt = 1): string {
  const digest = createHash("sha256").update(`${transactionId}#${attempt}`).digest("hex");
  return `dj${digest.slice(0, 28)}`;
}

/** IAK needs a made-up 08xxx number for eSIM products; derive one so a replay sends the same. */
export function iakCustomerId(refId: string): string {
  const digits = BigInt(`0x${createHash("sha256").update(refId).digest("hex").slice(0, 12)}`)
    .toString()
    .padStart(10, "0")
    .slice(-10);
  return `08${digits}`;
}

function parseOrder(refId: string, data: Json): IakOrder {
  const raw = ((data["raw"] as Json | undefined)?.["data"] ?? data) as Json;
  const status = String(data["status"] ?? "pending") as IakOrderStatus;
  const message = String(raw["message"] ?? data["message"] ?? "");
  const price = Number(raw["price"]);
  return {
    refId,
    status: status === "success" || status === "failed" ? status : "pending",
    notFound: /not found/i.test(message) || String(raw["rc"] ?? "") === "06",
    message,
    activationCode: (raw["activation_code"] as string | undefined)?.trim() || null,
    serialNumber: (raw["sn"] as string | undefined)?.trim() || null,
    transactionId: raw["tr_id"] == null ? null : String(raw["tr_id"]),
    priceIdr: Number.isFinite(price) ? price : null,
  };
}

export async function fetchIakOrder(refId: string): Promise<IakOrder> {
  return parseOrder(refId, await gateway<Json>({ action: "check-status", ref_id: refId }, 30_000));
}

/**
 * Submits an order once per ref_id. Re-sending a ref_id only reads its status on IAK's side, so a
 * retry after a timeout cannot charge twice. A ref_id IAK reports as really failed moves on to the
 * next attempt number, so a retry after a genuine failure gets a fresh transaction.
 */
export async function placeIakOrder(input: {
  productCode: string;
  transactionId: string;
}): Promise<IakOrder> {
  const productCode = input.productCode.replace(/^iak:/, "");
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const refId = iakRefId(input.transactionId, attempt);
    const existing = await fetchIakOrder(refId);
    if (!existing.notFound) {
      if (existing.status === "failed") continue;
      return existing;
    }
    await gateway<Json>(
      {
        action: "top-up",
        kind: "prepaid",
        service_type: "esim",
        ref_id: refId,
        customer_id: iakCustomerId(refId),
        product_code: productCode,
      },
      60_000,
    );
    // IAK answers PROCESS first; the result follows within seconds, otherwise the sync keeps polling.
    let order = await fetchIakOrder(refId);
    for (let poll = 0; poll < 5 && order.status === "pending"; poll += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      order = await fetchIakOrder(refId);
    }
    return order;
  }
  throw new IakError("Order IAK gagal berulang kali", "iak_order_failed");
}

/** The ref_id of the newest submitted attempt, so the sync follows the order that really exists. */
export async function findLatestIakOrder(transactionId: string): Promise<IakOrder | null> {
  let latest: IakOrder | null = null;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const order = await fetchIakOrder(iakRefId(transactionId, attempt));
    if (order.notFound) break;
    latest = order;
  }
  return latest;
}

export async function fetchIakBalance(): Promise<{ balanceIdr: number }> {
  const data = await gateway<{ data?: { balance?: number } }>({ action: "check-balance" }, 30_000);
  const balance = Number(data.data?.balance);
  if (!Number.isFinite(balance)) throw new IakError("Saldo IAK tidak terbaca", "iak_balance");
  return { balanceIdr: balance };
}
