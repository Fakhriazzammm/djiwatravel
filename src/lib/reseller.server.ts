import { sql } from "drizzle-orm";
import { z } from "zod";
import { pool } from "../db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import {
  HelipodNotConfigured,
  helipodConfigured,
  pointDomainAt,
  quoteDomain,
  registerDomain,
} from "./helipod-domain.server";
import {
  chargeDomainOrder,
  chargeResellerStoreOrder,
  refundDomainOrder,
  refundResellerStoreOrder,
} from "./djiwa-pay-domain.server";
import { BUNDLE_GROUPS, BUNDLE_GROUP_ORDER, classifyBundle } from "./multi-country";
import { TRAVEL_VPS_IP } from "./reseller-host.server";
import { getAuthenticatedUser } from "./customer-session.fn";
import { createAuthenticatedOrderDraftHandler } from "./customer-orders.server";
import { getResellerCatalog } from "./reseller-catalog-cache";
import { isRecommendablePackage, type ResellerCatalogPackage } from "./esim-access-catalog";
import {
  DEFAULT_RESELLER_PRICING,
  clampSellPrice,
  defaultSellPrice,
  quoteWholesale,
  resellerTier,
  slugify,
  validSlug,
  type ResellerPricingConfig,
  type ResellerTierName,
} from "./reseller-wholesale";

const SETTING_KEY = "reseller_pricing";

export type ResellerRow = {
  id: string;
  authSubject: string;
  name: string;
  slug: string;
  whatsapp: string;
  brandColor: string;
  markupPercent: number;
  status: "pending" | "approved" | "suspended";
  reviewNote: string | null;
  customDomain: string | null;
  customDomainStatus: "none" | "pending" | "verified";
};

type DbRow = Record<string, unknown>;

const mapReseller = (r: DbRow): ResellerRow => ({
  id: String(r["id"]),
  authSubject: String(r["auth_subject"]),
  name: String(r["name"]),
  slug: String(r["slug"]),
  whatsapp: String(r["whatsapp"]),
  brandColor: String(r["brand_color"]),
  markupPercent: Number(r["markup_percent"]),
  status: r["status"] as ResellerRow["status"],
  reviewNote: (r["review_note"] as string | null) ?? null,
  customDomain: (r["custom_domain"] as string | null) ?? null,
  customDomainStatus: r["custom_domain_status"] as ResellerRow["customDomainStatus"],
});

export async function readResellerPricing(): Promise<{
  config: ResellerPricingConfig;
  version: number;
}> {
  const r = await pool.query(
    "select value_json, version from admin_settings where setting_key = $1",
    [SETTING_KEY],
  );
  if (r.rows.length === 0) return { config: DEFAULT_RESELLER_PRICING, version: 0 };
  const stored = r.rows[0].value_json as Partial<ResellerPricingConfig>;
  return {
    config: {
      ...DEFAULT_RESELLER_PRICING,
      ...stored,
      tiers: { ...DEFAULT_RESELLER_PRICING.tiers, ...(stored.tiers ?? {}) },
      volume: { ...DEFAULT_RESELLER_PRICING.volume, ...(stored.volume ?? {}) },
    },
    version: Number(r.rows[0].version),
  };
}

async function currentUser() {
  return getAuthenticatedUser();
}

async function findReseller(authSubject: string): Promise<ResellerRow | null> {
  const r = await pool.query("select * from resellers where auth_subject = $1", [authSubject]);
  return r.rows[0] ? mapReseller(r.rows[0]) : null;
}

async function requireApprovedReseller(): Promise<{ reseller: ResellerRow; userId: string }> {
  const user = await currentUser();
  const reseller = await findReseller(user.id);
  if (!reseller) throw new Error("Anda belum terdaftar sebagai reseller.");
  if (reseller.status !== "approved") throw new Error("Akun reseller belum aktif.");
  return { reseller, userId: user.id };
}

async function orders30d(resellerId: string): Promise<number> {
  const r = await pool.query(
    `select count(*)::int c from reseller_orders ro join customer_orders o on o.id = ro.order_id
      where ro.reseller_id = $1 and ro.created_at > now() - interval '30 days'
        and o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED')`,
    [resellerId],
  );
  return Number(r.rows[0]?.c ?? 0);
}

// ---------------------------------------------------------------- registration

const registerInput = z
  .object({
    name: z.string().trim().min(2).max(60),
    slug: z.string().trim().toLowerCase(),
    whatsapp: z
      .string()
      .trim()
      .regex(/^(\+?62|0)8[0-9]{7,12}$/, "Nomor WhatsApp tidak valid"),
    brandColor: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .default("#C8102E"),
  })
  .strict();

export async function registerResellerHandler({ data }: { data: unknown }) {
  const input = registerInput.parse(data);
  const slug = slugify(input.slug);
  if (!validSlug(slug)) throw new Error("Alamat toko tidak valid atau tidak tersedia.");
  const user = await currentUser();
  if (await findReseller(user.id)) throw new Error("Anda sudah mendaftar sebagai reseller.");
  try {
    const r = await pool.query(
      `insert into resellers (auth_subject, name, slug, whatsapp, brand_color, status, approved_at)
       values ($1,$2,$3,$4,$5,'approved',now()) returning *`,
      [user.id, input.name, slug, input.whatsapp.replace(/[^0-9+]/g, ""), input.brandColor],
    );
    return mapReseller(r.rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === "23505")
      throw new Error("Alamat toko sudah dipakai.");
    throw error;
  }
}

export async function checkSlugHandler({ data }: { data: unknown }) {
  const slug = slugify(
    z
      .object({ slug: z.string().max(60) })
      .strict()
      .parse(data).slug,
  );
  if (!validSlug(slug)) return { slug, available: false };
  const r = await pool.query("select 1 from resellers where slug = $1", [slug]);
  return { slug, available: r.rows.length === 0 };
}

// ------------------------------------------------------------------ dashboard

export async function getMyResellerHandler() {
  let user;
  try {
    user = await currentUser();
  } catch {
    return { signedIn: false as const };
  }
  const reseller = await findReseller(user.id);
  if (!reseller) return { signedIn: true as const, reseller: null };
  const { config } = await readResellerPricing();
  const count = await orders30d(reseller.id);
  const tier = resellerTier(count, config);
  const recent = await pool.query(
    `select ro.order_id, ro.package_code, ro.wholesale_idr, ro.sell_price_idr, ro.customer_name, ro.created_at, o.status
       from reseller_orders ro join customer_orders o on o.id = ro.order_id
      where ro.reseller_id = $1 order by ro.created_at desc limit 20`,
    [reseller.id],
  );
  const totals = await pool.query(
    `select coalesce(sum(ro.sell_price_idr - ro.wholesale_idr),0)::int profit, count(*)::int n
       from reseller_orders ro join customer_orders o on o.id = ro.order_id
      where ro.reseller_id = $1 and o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED')`,
    [reseller.id],
  );
  return {
    signedIn: true as const,
    reseller,
    tier,
    tierMultiplier: config.tiers[tier],
    orders30d: count,
    nextTierAt:
      tier === "awal" ? config.volume.menengah : tier === "menengah" ? config.volume.tinggi : null,
    minTopupIdr: config.minTopupIdr,
    profitIdr: Number(totals.rows[0].profit),
    paidOrders: Number(totals.rows[0].n),
    recent: recent.rows.map((o) => ({
      orderId: String(o.order_id),
      packageCode: String(o.package_code),
      wholesaleIdr: Number(o.wholesale_idr),
      sellPriceIdr: Number(o.sell_price_idr),
      customerName: String(o.customer_name),
      createdAt: new Date(o.created_at).toISOString(),
      status: String(o.status),
    })),
  };
}

const settingsInput = z
  .object({
    name: z.string().trim().min(2).max(60),
    whatsapp: z
      .string()
      .trim()
      .regex(/^(\+?62|0)8[0-9]{7,12}$/),
    brandColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    markupPercent: z.number().int().min(0).max(100),
  })
  .strict();

export async function saveResellerSettingsHandler({ data }: { data: unknown }) {
  const input = settingsInput.parse(data);
  const user = await currentUser();
  const r = await pool.query(
    `update resellers set name=$2, whatsapp=$3, brand_color=$4, markup_percent=$5, updated_at=now()
      where auth_subject=$1 returning *`,
    [
      user.id,
      input.name,
      input.whatsapp.replace(/[^0-9+]/g, ""),
      input.brandColor,
      input.markupPercent,
    ],
  );
  if (!r.rows[0]) throw new Error("Reseller tidak ditemukan.");
  return mapReseller(r.rows[0]);
}

// -------------------------------------------------------------------- catalog

export type ResellerPackageRow = {
  packageCode: string;
  name: string;
  locationCodes: string[];
  volumeBytes: number;
  durationDays: number;
  unlimited: boolean;
  wholesaleIdr: number;
  retailIdr: number;
  sellPriceIdr: number;
  minSellIdr: number;
  maxSellIdr: number;
  custom: boolean;
};

async function priceRows(
  packages: ResellerCatalogPackage[],
  reseller: ResellerRow,
  tier: ResellerTierName,
  config: ResellerPricingConfig,
): Promise<ResellerPackageRow[]> {
  const overrides = await pool.query(
    "select package_code, sell_price_idr from reseller_prices where reseller_id = $1 and package_code = any($2::text[])",
    [reseller.id, packages.map((p) => p.packageCode)],
  );
  const byCode = new Map(
    overrides.rows.map((o) => [String(o.package_code), Number(o.sell_price_idr)]),
  );
  const rows: ResellerPackageRow[] = [];
  for (const p of packages) {
    const quote = quoteWholesale(
      {
        providerCostIdr: p.sellingPrice.providerCostIdr,
        retailIdr: p.sellingPrice.sellingPriceIdr,
        tier,
      },
      config,
    );
    if (!quote) continue;
    const override = byCode.get(p.packageCode);
    rows.push({
      packageCode: p.packageCode,
      name: p.name,
      locationCodes: p.locationCodes,
      volumeBytes: p.volumeBytes,
      durationDays: p.durationDays,
      unlimited: p.unlimited === true,
      wholesaleIdr: quote.wholesaleIdr,
      retailIdr: p.sellingPrice.sellingPriceIdr,
      sellPriceIdr:
        override !== undefined
          ? clampSellPrice(quote, override)
          : defaultSellPrice(quote, reseller.markupPercent, config),
      minSellIdr: quote.minSellIdr,
      maxSellIdr: quote.maxSellIdr,
      custom: override !== undefined,
    });
  }
  return rows;
}

const searchInput = z
  .object({
    q: z.string().trim().max(60).default(""),
    country: z.string().trim().toUpperCase().max(3).default(""),
  })
  .strict();

function selectPackages(all: ResellerCatalogPackage[], q: string, country: string) {
  const needle = q.toLowerCase();
  return all
    .filter((p) => p.available !== false && isRecommendablePackage(p))
    .filter((p) => !country || p.locationCodes.map((c) => c.toUpperCase()).includes(country))
    .filter((p) => !needle || p.name.toLowerCase().includes(needle))
    .sort((a, b) => a.sellingPrice.sellingPriceIdr - b.sellingPrice.sellingPriceIdr)
    .slice(0, 40);
}

export async function searchResellerPackagesHandler({ data }: { data: unknown }) {
  const input = searchInput.parse(data ?? {});
  const { reseller } = await requireApprovedReseller();
  const { config } = await readResellerPricing();
  const tier = resellerTier(await orders30d(reseller.id), config);
  const catalog = await getResellerCatalog(input.country || undefined);
  return {
    tier,
    packages: await priceRows(
      selectPackages(catalog.packages, input.q, input.country),
      reseller,
      tier,
      config,
    ),
  };
}

const priceInput = z
  .object({
    packageCode: z.string().trim().min(1).max(160),
    sellPriceIdr: z.number().int().positive(),
  })
  .strict();

export async function setResellerPriceHandler({ data }: { data: unknown }) {
  const input = priceInput.parse(data);
  const { reseller } = await requireApprovedReseller();
  const { config } = await readResellerPricing();
  const tier = resellerTier(await orders30d(reseller.id), config);
  const catalog = await getResellerCatalog();
  const pkg = catalog.packages.find((p) => p.packageCode === input.packageCode);
  if (!pkg) throw new Error("Paket tidak ditemukan.");
  const quote = quoteWholesale(
    {
      providerCostIdr: pkg.sellingPrice.providerCostIdr,
      retailIdr: pkg.sellingPrice.sellingPriceIdr,
      tier,
    },
    config,
  );
  if (!quote) throw new Error("Paket ini tidak tersedia untuk reseller.");
  if (input.sellPriceIdr < quote.minSellIdr || input.sellPriceIdr > quote.maxSellIdr)
    throw new Error(
      `Harga jual harus antara Rp${quote.minSellIdr.toLocaleString("id-ID")} dan Rp${quote.maxSellIdr.toLocaleString("id-ID")}.`,
    );
  await pool.query(
    `insert into reseller_prices (reseller_id, package_code, sell_price_idr) values ($1,$2,$3)
     on conflict (reseller_id, package_code) do update set sell_price_idr = excluded.sell_price_idr, updated_at = now()`,
    [reseller.id, input.packageCode, input.sellPriceIdr],
  );
  return { ok: true as const };
}

// ----------------------------------------------------------------- public shop

const storeQuery = z
  .object({
    slug: z.string().trim().toLowerCase().max(40),
    q: z.string().trim().max(60).default(""),
    /** "" = semua, "R:ASIA" = regional, "JP" = negara */
    scope: z.string().trim().toUpperCase().max(8).default(""),
    days: z.enum(["", "short", "week", "two", "month"]).default(""),
    data: z.enum(["", "small", "mid", "big", "unlimited"]).default(""),
    sort: z.enum(["price", "data", "days"]).default("price"),
    limit: z.number().int().min(12).max(120).default(24),
  })
  .strict();

const POPULAR = [
  "JP",
  "KR",
  "TH",
  "SG",
  "MY",
  "VN",
  "CN",
  "HK",
  "TW",
  "AU",
  "TR",
  "AE",
  "SA",
  "US",
];
const GB = 1024 ** 3;

function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["id"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function matchesDays(d: number, f: string) {
  return (
    !f ||
    (f === "short" && d <= 3) ||
    (f === "week" && d >= 4 && d <= 10) ||
    (f === "two" && d >= 11 && d <= 20) ||
    (f === "month" && d >= 21)
  );
}

function matchesData(p: { volumeBytes: number; unlimited?: boolean }, f: string) {
  if (!f) return true;
  if (f === "unlimited") return Boolean(p.unlimited);
  if (p.unlimited) return false;
  const g = p.volumeBytes / GB;
  return (
    (f === "small" && g <= 1.5) || (f === "mid" && g > 1.5 && g <= 6) || (f === "big" && g > 6)
  );
}

export async function getPublicStoreHandler({ data }: { data: unknown }) {
  const input = storeQuery.parse(data);
  const r = await pool.query("select * from resellers where slug = $1 and status = 'approved'", [
    input.slug,
  ]);
  if (!r.rows[0]) return null;
  const reseller = mapReseller(r.rows[0]);
  const { config } = await readResellerPricing();
  const tier = resellerTier(await orders30d(reseller.id), config);
  void bumpTraffic(reseller.id, "views");
  const catalog = await getResellerCatalog();
  const all = catalog.packages.filter((p) => p.available !== false && isRecommendablePackage(p));

  // Facets come from the whole sellable catalogue so the chips never lie about what exists.
  const countryCount = new Map<string, number>();
  const groupCount = new Map<string, number>();
  for (const p of all) {
    const codes = [...new Set(p.locationCodes.map((c) => c.trim().toUpperCase()).filter(Boolean))];
    if (codes.length === 1) countryCount.set(codes[0]!, (countryCount.get(codes[0]!) ?? 0) + 1);
    else if (codes.length > 1) {
      const g = classifyBundle(codes);
      groupCount.set(g, (groupCount.get(g) ?? 0) + 1);
    }
  }
  const countries = [...countryCount.entries()]
    .map(([code, count]) => ({ code, name: countryName(code), count }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
  const popular = POPULAR.filter((c) => countryCount.has(c));
  const groups = BUNDLE_GROUP_ORDER.filter((g) => groupCount.has(g)).map((g) => ({
    code: g,
    label: BUNDLE_GROUPS[g].label,
    flag: BUNDLE_GROUPS[g].flag,
    count: groupCount.get(g) ?? 0,
  }));

  const needle = input.q.toLowerCase();
  const filtered = all
    .filter((p) => {
      const codes = p.locationCodes.map((c) => c.trim().toUpperCase());
      if (input.scope.startsWith("R:"))
        return new Set(codes).size > 1 && classifyBundle(codes) === input.scope.slice(2);
      if (input.scope) return codes.includes(input.scope);
      return true;
    })
    .filter((p) => matchesDays(p.durationDays, input.days) && matchesData(p, input.data))
    .filter((p) => !needle || p.name.toLowerCase().includes(needle));
  filtered.sort((a, b) =>
    input.sort === "data"
      ? Number(b.unlimited ?? false) - Number(a.unlimited ?? false) || b.volumeBytes - a.volumeBytes
      : input.sort === "days"
        ? b.durationDays - a.durationDays
        : a.sellingPrice.sellingPriceIdr - b.sellingPrice.sellingPriceIdr,
  );
  // Packages whose margin cannot clear the floor are not sellable, so they must not count or fill the page.
  const sellable = filtered.filter((p) =>
    quoteWholesale(
      {
        providerCostIdr: p.sellingPrice.providerCostIdr,
        retailIdr: p.sellingPrice.sellingPriceIdr,
        tier,
      },
      config,
    ),
  );
  const rows = await priceRows(sellable.slice(0, input.limit), reseller, tier, config);
  return {
    store: {
      name: reseller.name,
      slug: reseller.slug,
      whatsapp: reseller.whatsapp,
      brandColor: reseller.brandColor,
    },
    facets: { countries, popular, groups },
    total: sellable.length,
    packages: rows.map((p) => ({
      packageCode: p.packageCode,
      name: p.name,
      volumeBytes: p.volumeBytes,
      durationDays: p.durationDays,
      unlimited: p.unlimited,
      priceIdr: p.sellPriceIdr,
      regional: new Set(p.locationCodes.map((c) => c.toUpperCase())).size > 1,
    })),
  };
}

// ---------------------------------------------------------------------- order

const orderInput = z
  .object({
    packageCode: z.string().trim().min(1).max(160),
    customerName: z.string().trim().min(2).max(80),
    customerWhatsapp: z
      .string()
      .trim()
      .regex(/^(\+?62|0)8[0-9]{7,12}$/),
    idempotencyKey: z.string().uuid(),
  })
  .strict();

export async function createResellerOrderHandler({ data }: { data: unknown }) {
  const input = orderInput.parse(data);
  const { reseller } = await requireApprovedReseller();
  const { config } = await readResellerPricing();
  const tier = resellerTier(await orders30d(reseller.id), config);
  const overrideRow = await pool.query(
    "select sell_price_idr from reseller_prices where reseller_id = $1 and package_code = $2",
    [reseller.id, input.packageCode],
  );
  const override = overrideRow.rows[0] ? Number(overrideRow.rows[0].sell_price_idr) : null;
  let captured: { cost: number; retail: number; wholesale: number; sell: number } | null = null;

  return createAuthenticatedOrderDraftHandler(
    {
      data: {
        packageCode: input.packageCode,
        paymentMethod: "djiwa_pay",
        idempotencyKey: input.idempotencyKey,
      },
    },
    {
      // Priced from the same package object the order is created from, so the quote cannot drift.
      resolveWholesaleIdr: (pkg) => {
        const quote = quoteWholesale(
          {
            providerCostIdr: pkg.sellingPrice.providerCostIdr,
            retailIdr: pkg.sellingPrice.sellingPriceIdr,
            tier,
          },
          config,
        );
        if (!quote) throw new Error("Paket ini tidak tersedia untuk reseller.");
        captured = {
          cost: pkg.sellingPrice.providerCostIdr,
          retail: pkg.sellingPrice.sellingPriceIdr,
          wholesale: quote.wholesaleIdr,
          sell:
            override !== null
              ? clampSellPrice(quote, override)
              : defaultSellPrice(quote, reseller.markupPercent, config),
        };
        return quote.wholesaleIdr;
      },
      onCreatedTx: async (tx, orderId) => {
        if (!captured) throw new Error("Harga reseller tidak terhitung.");
        await tx.execute(sql`
          insert into reseller_orders
            (order_id, reseller_id, package_code, provider_cost_idr, retail_idr, wholesale_idr, sell_price_idr,
             tier, customer_name, customer_whatsapp)
          values (${orderId}::uuid, ${reseller.id}::uuid, ${input.packageCode}, ${captured.cost}, ${captured.retail},
             ${captured.wholesale}, ${captured.sell}, ${tier}, ${input.customerName},
             ${input.customerWhatsapp.replace(/[^0-9+]/g, "")})`);
      },
    },
  );
}

// ---------------------------------------------------------------------- admin

const adminActionInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), resellerId: z.string().uuid() }).strict(),
  z
    .object({
      action: z.literal("suspend"),
      resellerId: z.string().uuid(),
      reason: z.string().trim().min(3).max(300),
    })
    .strict(),
  z.object({ action: z.literal("reactivate"), resellerId: z.string().uuid() }).strict(),
  z
    .object({
      action: z.literal("domain"),
      resellerId: z.string().uuid(),
      domain: z.string().trim().toLowerCase().max(120).nullable(),
      verified: z.boolean(),
    })
    .strict(),
]);

export async function getAdminResellersHandler() {
  await requireAdmin();
  const { config, version } = await readResellerPricing();
  const rows = await pool.query(
    `select r.*, p.email,
        (select count(*)::int from reseller_orders o where o.reseller_id = r.id) orders,
        (select coalesce(sum(o.wholesale_idr - o.provider_cost_idr),0)::int from reseller_orders o
           join customer_orders c on c.id = o.order_id
          where o.reseller_id = r.id and c.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED')) our_margin
       from resellers r left join customer_profiles p on p.auth_user_id = r.auth_subject
      order by (r.status = 'pending') desc, r.created_at desc limit 200`,
  );
  return {
    config,
    version,
    resellers: rows.rows.map((r) => ({
      ...mapReseller(r),
      email: (r.email as string | null) ?? null,
      orders: Number(r.orders),
      ourMarginIdr: Number(r.our_margin),
      createdAt: new Date(r.created_at).toISOString(),
    })),
  };
}

export async function mutateAdminResellerHandler({ data }: { data: unknown }) {
  const input = adminActionInput.parse(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const client = await pool.connect();
  try {
    await client.query("begin");
    const before = await client.query(
      "select status, custom_domain, custom_domain_status from resellers where id = $1 for update",
      [input.resellerId],
    );
    if (!before.rows[0]) throw new Error("Reseller tidak ditemukan.");
    if (input.action === "approve")
      await client.query(
        "update resellers set status='approved', approved_at=now(), review_note=null, updated_at=now() where id=$1",
        [input.resellerId],
      );
    else if (input.action === "suspend")
      await client.query(
        "update resellers set status='suspended', review_note=$2, updated_at=now() where id=$1",
        [input.resellerId, input.reason],
      );
    else if (input.action === "reactivate")
      await client.query(
        "update resellers set status='approved', review_note=null, updated_at=now() where id=$1",
        [input.resellerId],
      );
    else {
      if (input.domain && !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(input.domain))
        throw new Error("Domain tidak valid.");
      await client.query(
        "update resellers set custom_domain=$2, custom_domain_status=$3, updated_at=now() where id=$1",
        [
          input.resellerId,
          input.domain,
          input.domain ? (input.verified ? "verified" : "pending") : "none",
        ],
      );
    }
    await recordAdminAction(
      {
        actor,
        action: `reseller.${input.action}`,
        entityType: "reseller",
        entityId: input.resellerId,
        reason: "reason" in input ? input.reason : null,
        before: before.rows[0],
        after: input,
      },
      client,
    );
    await client.query("commit");
    return { ok: true as const };
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    if ((error as { code?: string }).code === "23505")
      throw new Error("Domain sudah dipakai reseller lain.");
    throw error;
  } finally {
    client.release();
  }
}

const configInput = z
  .object({
    expectedVersion: z.number().int().min(0),
    reason: z.string().trim().min(3).max(300),
    config: z
      .object({
        tiers: z.object({
          awal: z.number().min(1),
          menengah: z.number().min(1),
          tinggi: z.number().min(1),
        }),
        floorMultiplier: z.number().min(1.05).max(3),
        minMarginIdr: z.number().int().min(0).max(1_000_000),
        minSellRetailFraction: z.number().min(0.5).max(1.2),
        maxSellRetailMultiple: z.number().min(1).max(3),
        volume: z.object({ menengah: z.number().int().min(1), tinggi: z.number().int().min(1) }),
        roundingIdr: z.number().int().min(1).max(10_000),
        minTopupIdr: z.number().int().min(0).max(100_000_000),
      })
      .refine(
        (c) => c.tiers.tinggi <= c.tiers.menengah && c.tiers.menengah <= c.tiers.awal,
        "Urutan tingkat harus Awal >= Menengah >= Tinggi",
      )
      .refine(
        (c) => c.tiers.tinggi >= c.floorMultiplier,
        "Tingkat terendah tidak boleh di bawah lantai",
      )
      .refine(
        (c) => c.volume.tinggi > c.volume.menengah,
        "Volume Tinggi harus lebih besar dari Menengah",
      ),
  })
  .strict();

export async function saveResellerPricingHandler({ data }: { data: unknown }) {
  const input = configInput.parse(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const client = await pool.connect();
  try {
    await client.query("begin");
    const cur = await client.query(
      "select value_json, version from admin_settings where setting_key=$1 for update",
      [SETTING_KEY],
    );
    const version = cur.rows[0] ? Number(cur.rows[0].version) : 0;
    if (version !== input.expectedVersion)
      throw new Error("Pengaturan sudah diubah orang lain. Muat ulang.");
    await client.query(
      `insert into admin_settings (setting_key, value_json, version) values ($1,$2::jsonb,1)
       on conflict (setting_key) do update set value_json=excluded.value_json, version=admin_settings.version+1, effective_from=now(), updated_at=now()`,
      [SETTING_KEY, JSON.stringify(input.config)],
    );
    await recordAdminAction(
      {
        actor,
        action: "reseller.pricing",
        entityType: "admin_setting",
        entityId: SETTING_KEY,
        reason: input.reason,
        before: cur.rows[0]?.value_json ?? null,
        after: input.config,
      },
      client,
    );
    await client.query("commit");
    return { ok: true as const };
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

// ------------------------------------------------------- store checkout (customer pays us)

const PAID_STATUSES = "('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED')";

/** Sales balance = earned on paid store orders minus pending/paid withdrawals. Derived, never stored. */
export async function salesBalance(
  resellerId: string,
  q: { query: typeof pool.query } = pool,
): Promise<{ earned: number; withdrawn: number; available: number }> {
  const r = await q.query(
    `select
       (select coalesce(sum(ro.sell_price_idr - ro.wholesale_idr),0)::bigint from reseller_orders ro
          join customer_orders o on o.id = ro.order_id
         where ro.reseller_id = $1 and ro.channel = 'store' and o.status in ${PAID_STATUSES}) earned,
       (select coalesce(sum(amount_idr),0)::bigint from reseller_withdrawals
         where reseller_id = $1 and status in ('pending','paid')) withdrawn`,
    [resellerId],
  );
  const earned = Number(r.rows[0].earned);
  const withdrawn = Number(r.rows[0].withdrawn);
  return { earned, withdrawn, available: earned - withdrawn };
}

const storeOrderInput = z
  .object({
    slug: z.string().trim().toLowerCase().max(40),
    packageCode: z.string().trim().min(1).max(160),
    email: z.string().trim().email().max(254),
    whatsapp: z.string().trim().min(9).max(32),
    idempotencyKey: z.string().uuid(),
    promoCode: z.string().trim().toUpperCase().max(16).optional(),
  })
  .strict();

export async function createStoreOrderHandler({ data }: { data: unknown }) {
  const input = storeOrderInput.parse(data);
  const r = await pool.query("select * from resellers where slug = $1 and status = 'approved'", [
    input.slug,
  ]);
  if (!r.rows[0]) throw new Error("Toko tidak aktif.");
  const reseller = mapReseller(r.rows[0]);
  void bumpTraffic(reseller.id, "checkouts");
  const { config } = await readResellerPricing();
  const tier = resellerTier(await orders30d(reseller.id), config);
  const ov = await pool.query(
    "select sell_price_idr from reseller_prices where reseller_id=$1 and package_code=$2",
    [reseller.id, input.packageCode],
  );
  const override = ov.rows[0] ? Number(ov.rows[0]["sell_price_idr"]) : null;
  let promo: { code: string; off: number } | null = null;
  if (input.promoCode) {
    const pc = await pool.query(
      "select code, off_idr from reseller_promo_codes where reseller_id=$1 and code=$2 and active",
      [reseller.id, input.promoCode],
    );
    if (!pc.rows[0]) throw new Error("Kode promo tidak ditemukan atau sudah tidak aktif.");
    promo = { code: String(pc.rows[0]["code"]), off: Number(pc.rows[0]["off_idr"]) };
  }
  // The deposit pays for each order, so cap how fast anyone can spend it.
  const burst = await pool.query(
    `select count(*) filter (where created_at > now() - interval '1 hour')::int per_hour,
            count(*) filter (where customer_whatsapp = $2 and created_at > now() - interval '1 day')::int per_phone
       from reseller_orders where reseller_id = $1 and channel = 'deposit' and created_at > now() - interval '1 day'`,
    [reseller.id, input.whatsapp.replace(/[^0-9]/g, "").replace(/^0/, "62")],
  );
  if (Number(burst.rows[0]["per_hour"]) >= 30 || Number(burst.rows[0]["per_phone"]) >= 5)
    throw new Error("Terlalu banyak pesanan. Coba lagi nanti atau hubungi penjual.");
  let discount = 0;
  const { createHash, randomBytes } = await import("node:crypto");
  const { createGuestOrderDraftInput, createGuestOrderDraftHandler } =
    await import("./guest-orders.server");
  const accessToken =
    createHash("sha256").update(`djiwa-store-order:${input.idempotencyKey}`).digest("hex") +
    randomBytes(0).toString("hex");
  const parsed = createGuestOrderDraftInput({
    packageCode: input.packageCode,
    email: input.email,
    whatsapp: input.whatsapp,
    paymentMethod: "qris",
    idempotencyKey: input.idempotencyKey,
    accessToken,
  });
  let cap: { cost: number; retail: number; wholesale: number; sell: number } | null = null;
  const order = await createGuestOrderDraftHandler(
    { data: parsed },
    {
      resolveSellIdr: (pkg) => {
        const quote = quoteWholesale(
          {
            providerCostIdr: pkg.sellingPrice.providerCostIdr,
            retailIdr: pkg.sellingPrice.sellingPriceIdr,
            tier,
          },
          config,
        );
        if (!quote) throw new Error("Paket ini tidak tersedia.");
        const sell =
          override !== null
            ? clampSellPrice(quote, override)
            : defaultSellPrice(quote, reseller.markupPercent, config);
        if (promo) {
          // Discount only comes out of the reseller's margin and must leave the minimum profit.
          discount = Math.min(promo.off, sell - quote.wholesaleIdr - config.minMarginIdr);
          if (discount <= 0) throw new Error("Kode promo tidak berlaku untuk paket ini.");
        }
        const finalSell = sell - discount;
        cap = {
          cost: pkg.sellingPrice.providerCostIdr,
          retail: pkg.sellingPrice.sellingPriceIdr,
          wholesale: quote.wholesaleIdr,
          sell: finalSell,
        };
        return finalSell;
      },
      onCreatedTx: async (tx, orderId) => {
        if (!cap) throw new Error("Harga toko tidak terhitung.");
        await tx.execute(sql`
          insert into reseller_orders
            (order_id, reseller_id, package_code, provider_cost_idr, retail_idr, wholesale_idr, sell_price_idr,
             tier, customer_name, customer_whatsapp, channel, promo_code, discount_idr)
          values (${orderId}::uuid, ${reseller.id}::uuid, ${input.packageCode}, ${cap.cost}, ${cap.retail},
             ${cap.wholesale}, ${cap.sell}, ${tier}, ${input.email}, ${parsed.whatsapp}, 'deposit',
             ${promo?.code ?? null}, ${discount})
          on conflict (order_id) do nothing`);
      },
    },
  );
  if (!cap) throw new Error("Harga toko tidak terhitung.");
  const wholesale = (cap as { wholesale: number }).wholesale;
  const sell = (cap as { sell: number }).sell;
  const orderId = order.id;
  const cancel = async () => {
    await pool.query(
      "update customer_orders set status='CANCELLED', updated_at=now() where id=$1 and status in ('ORDER_CREATED','PAYMENT_PENDING')",
      [orderId],
    );
    await pool.query("delete from reseller_orders where order_id=$1", [orderId]);
  };
  const notify = (kind: string, title: string, body: string, key: string) =>
    pool
      .query(
        `insert into reseller_notifications (reseller_id, kind, title, body, href, dedupe_key)
         values ($1,$2,$3,$4,'/reseller/isi-saldo',$5) on conflict (reseller_id, dedupe_key) do nothing`,
        [reseller.id, kind, title, body, key],
      )
      .catch(() => undefined);

  const fulfil = await pool.query("select fulfillment_mode from customer_orders where id=$1", [
    orderId,
  ]);
  if (fulfil.rows[0]?.["fulfillment_mode"] === "preorder") {
    await cancel();
    throw new Error("Paket ini sedang tidak bisa dikirim langsung. Pilih paket lain.");
  }

  // Idempotent per order id: a retry of the same request never debits twice.
  const paid = await chargeResellerStoreOrder(orderId, reseller.authSubject, wholesale);
  if (paid.kind !== "ok") {
    if (paid.kind === "unknown") await refundResellerStoreOrder(orderId).catch(() => undefined);
    await cancel();
    if (paid.kind === "insufficient_balance")
      await notify(
        "deposit_low",
        "Pesanan toko ditolak: deposit kurang",
        `Seorang pelanggan mencoba membeli (harga grosir ${wholesale.toLocaleString("id-ID")}) tetapi deposit Anda tidak cukup. Isi saldo agar toko tetap bisa menjual.`,
        `deposit_low:${new Date().toISOString().slice(0, 13)}`,
      );
    throw new Error(
      "Toko ini sedang tidak bisa memproses pesanan. Silakan hubungi penjual lewat WhatsApp.",
    );
  }
  await pool.query(
    `update customer_orders
        SET status='PAYMENT_CONFIRMED', payment_provider='djiwa_pay', payment_reference=$2,
            paid_at=now(), updated_at=now()
      where id=$1 and status in ('ORDER_CREATED','PAYMENT_PENDING')`,
    [orderId, paid.transactionId],
  );
  await notify(
    "store_order",
    "Pesanan toko masuk",
    `${input.email} membeli paket seharga ${sell.toLocaleString("id-ID")}. Deposit terpotong ${wholesale.toLocaleString("id-ID")}; tagih pelanggan ${sell.toLocaleString("id-ID")} langsung (untung ${(sell - wholesale).toLocaleString("id-ID")}).`,
    `store_order:${orderId}`,
  );
  // Provisioning failures are retried by the existing settlement sweep; the order is already paid.
  const { provisionSettledTravelOrder } = await import("./mayar-provisioning.server");
  await provisionSettledTravelOrder(orderId).catch(() => undefined);
  return {
    orderId,
    accessToken,
    amountIdr: sell,
    sellerWhatsapp: reseller.whatsapp,
    sellerName: reseller.name,
  };
}

// ------------------------------------------------------------------ withdrawals

const withdrawInput = z
  .object({
    amountIdr: z.number().int().min(50_000).max(50_000_000),
    bankName: z.string().trim().min(2).max(40),
    accountNumber: z
      .string()
      .trim()
      .regex(/^[0-9]{5,24}$/, "Nomor rekening hanya angka"),
    accountHolder: z.string().trim().min(2).max(80),
  })
  .strict();

export async function getSalesHandler() {
  const { reseller } = await requireApprovedReseller();
  const bal = await salesBalance(reseller.id);
  const w = await pool.query(
    "select id, amount_idr, bank_name, status, admin_note, created_at from reseller_withdrawals where reseller_id=$1 order by created_at desc limit 10",
    [reseller.id],
  );
  return {
    ...bal,
    minWithdrawIdr: 50_000,
    withdrawals: w.rows.map((x) => ({
      id: String(x["id"]),
      amountIdr: Number(x["amount_idr"]),
      bankName: String(x["bank_name"]),
      status: String(x["status"]),
      note: (x["admin_note"] as string | null) ?? null,
      createdAt: new Date(x["created_at"] as string).toISOString(),
    })),
  };
}

export async function requestWithdrawalHandler({ data }: { data: unknown }) {
  const input = withdrawInput.parse(data);
  const { reseller } = await requireApprovedReseller();
  const client = await pool.connect();
  try {
    await client.query("begin");
    // Serialise per reseller so two requests cannot both spend the same balance.
    await client.query("select 1 from resellers where id = $1 for update", [reseller.id]);
    const bal = await salesBalance(reseller.id, client);
    if (input.amountIdr > bal.available)
      throw new Error("Melebihi saldo penjualan yang bisa ditarik.");
    await client.query(
      "insert into reseller_withdrawals (reseller_id, amount_idr, bank_name, account_number, account_holder) values ($1,$2,$3,$4,$5)",
      [reseller.id, input.amountIdr, input.bankName, input.accountNumber, input.accountHolder],
    );
    await client.query("commit");
    return { ok: true as const };
  } catch (e) {
    await client.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}

export async function getAdminWithdrawalsHandler() {
  await requireAdmin();
  const r = await pool.query(
    `select w.*, r.name from reseller_withdrawals w join resellers r on r.id = w.reseller_id
      order by (w.status='pending') desc, w.created_at desc limit 100`,
  );
  return r.rows.map((x) => ({
    id: String(x["id"]),
    reseller: String(x["name"]),
    amountIdr: Number(x["amount_idr"]),
    bankName: String(x["bank_name"]),
    accountNumber: String(x["account_number"]),
    accountHolder: String(x["account_holder"]),
    status: String(x["status"]),
    createdAt: new Date(x["created_at"] as string).toISOString(),
  }));
}

export async function processWithdrawalHandler({ data }: { data: unknown }) {
  const input = z
    .object({
      id: z.string().uuid(),
      decision: z.enum(["paid", "rejected"]),
      note: z.string().trim().max(300).default(""),
    })
    .strict()
    .parse(data);
  if (input.decision === "rejected" && input.note.length < 3)
    throw new Error("Alasan penolakan wajib diisi.");
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const client = await pool.connect();
  try {
    await client.query("begin");
    const cur = await client.query(
      "select status, amount_idr from reseller_withdrawals where id=$1 for update",
      [input.id],
    );
    if (!cur.rows[0] || cur.rows[0]["status"] !== "pending")
      throw new Error("Penarikan sudah diproses.");
    await client.query(
      "update reseller_withdrawals set status=$2, admin_note=$3, processed_at=now() where id=$1",
      [input.id, input.decision, input.note || null],
    );
    await recordAdminAction(
      {
        actor,
        action: `reseller.withdrawal.${input.decision}`,
        entityType: "reseller_withdrawal",
        entityId: input.id,
        reason: input.note || null,
        before: cur.rows[0],
        after: input,
      },
      client,
    );
    await client.query("commit");
    return { ok: true as const };
  } catch (e) {
    await client.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}

export async function requestCustomDomainHandler({ data }: { data: unknown }) {
  const input = z
    .object({ domain: z.string().trim().toLowerCase().max(120) })
    .strict()
    .parse(data);
  if (
    !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(input.domain) ||
    /(^|\.)djiwatravel\.com$/.test(input.domain)
  )
    throw new Error("Domain tidak valid.");
  const { reseller } = await requireApprovedReseller();
  try {
    await pool.query(
      "update resellers set custom_domain=$2, custom_domain_status='pending', updated_at=now() where id=$1",
      [reseller.id, input.domain],
    );
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      throw new Error("Domain sudah dipakai reseller lain.");
    throw e;
  }
  return { ok: true as const, ip: "43.173.37.168" };
}

// ------------------------------------------------------------------ promo codes

export async function checkPromoHandler({ data }: { data: unknown }) {
  const input = z
    .object({
      slug: z.string().trim().toLowerCase().max(40),
      code: z.string().trim().toUpperCase().max(16),
    })
    .strict()
    .parse(data);
  const r = await pool.query(
    `select p.off_idr from reseller_promo_codes p join resellers s on s.id = p.reseller_id
      where s.slug = $1 and s.status = 'approved' and p.code = $2 and p.active`,
    [input.slug, input.code],
  );
  return { offIdr: r.rows[0] ? Number(r.rows[0]["off_idr"]) : null };
}

export async function getPromosHandler() {
  const { reseller } = await requireApprovedReseller();
  const r = await pool.query(
    `select p.id, p.code, p.off_idr, p.active,
            (select count(*)::int from reseller_orders ro where ro.reseller_id = p.reseller_id and ro.promo_code = p.code) used
       from reseller_promo_codes p where p.reseller_id = $1 order by p.created_at desc limit 50`,
    [reseller.id],
  );
  const { config } = await readResellerPricing();
  return {
    minMarginIdr: config.minMarginIdr,
    promos: r.rows.map((x) => ({
      id: String(x["id"]),
      code: String(x["code"]),
      offIdr: Number(x["off_idr"]),
      active: Boolean(x["active"]),
      used: Number(x["used"]),
    })),
  };
}

export async function createPromoHandler({ data }: { data: unknown }) {
  const input = z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{3,16}$/, "Kode 3-16 huruf/angka"),
      offIdr: z.number().int().min(2500).max(15000),
    })
    .strict()
    .parse(data);
  const { reseller } = await requireApprovedReseller();
  try {
    await pool.query(
      "insert into reseller_promo_codes (reseller_id, code, off_idr) values ($1,$2,$3)",
      [reseller.id, input.code, input.offIdr],
    );
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new Error("Kode itu sudah Anda pakai.");
    throw e;
  }
  return { ok: true };
}

export async function togglePromoHandler({ data }: { data: unknown }) {
  const input = z.object({ id: z.string().uuid(), active: z.boolean() }).strict().parse(data);
  const { reseller } = await requireApprovedReseller();
  await pool.query("update reseller_promo_codes set active=$3 where id=$1 and reseller_id=$2", [
    input.id,
    reseller.id,
    input.active,
  ]);
  return { ok: true };
}

// ------------------------------------------------------------------ report + ledger

export async function getReportHandler({ data }: { data: unknown }) {
  const { days } = z
    .object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) })
    .strict()
    .parse(data);
  const { reseller } = await requireApprovedReseller();
  const bucketDays = days === 7 ? 1 : days === 30 ? 7 : 30;
  const buckets = Math.ceil(days / bucketDays);
  const base = `from reseller_orders ro join customer_orders o on o.id = ro.order_id
      where ro.reseller_id = $1 and o.status in ${PAID_STATUSES}
        and o.created_at > now() - ($2 || ' days')::interval`;
  const [tot, bars, top, cnt] = await Promise.all([
    pool.query(
      `select coalesce(sum(ro.sell_price_idr),0)::bigint sales,
              coalesce(sum(ro.sell_price_idr - ro.wholesale_idr),0)::bigint profit, count(*)::int n ${base}`,
      [reseller.id, String(days)],
    ),
    pool.query(
      `select floor(extract(epoch from (now() - o.created_at)) / 86400 / ${bucketDays})::int b,
              coalesce(sum(ro.sell_price_idr - ro.wholesale_idr),0)::bigint profit ${base} group by 1`,
      [reseller.id, String(days)],
    ),
    pool.query(
      `select coalesce(max(i.package_name_snapshot), ro.package_code) name, count(*)::int n
         from reseller_orders ro join customer_orders o on o.id = ro.order_id
         left join customer_order_items i on i.order_id = o.id
        where ro.reseller_id = $1 and o.status in ${PAID_STATUSES}
          and o.created_at > now() - ($2 || ' days')::interval
        group by ro.package_code order by n desc limit 5`,
      [reseller.id, String(days)],
    ),
    orders30d(reseller.id),
  ]);
  const byBucket = new Map<number, number>(
    bars.rows.map((x) => [Number(x["b"]), Number(x["profit"])] as [number, number]),
  );
  const { config } = await readResellerPricing();
  const tier = resellerTier(cnt, config);
  const nextTierAt =
    tier === "awal" ? config.volume.menengah : tier === "menengah" ? config.volume.tinggi : null;
  const n = Number(tot.rows[0]["n"]);
  const profit = Number(tot.rows[0]["profit"]);
  return {
    days,
    bucketDays,
    salesIdr: Number(tot.rows[0]["sales"]),
    profitIdr: profit,
    count: n,
    avgProfitIdr: n ? Math.round(profit / n) : 0,
    // oldest first
    bars: Array.from({ length: buckets }, (_, i) => byBucket.get(buckets - 1 - i) ?? 0),
    top: top.rows.map((x) => ({ name: String(x["name"]), n: Number(x["n"]) })),
    toNextTier: nextTierAt ? Math.max(0, nextTierAt - cnt) : null,
  };
}

export async function getLedgerHandler() {
  const { reseller } = await requireApprovedReseller();
  const [sales, wd] = await Promise.all([
    pool.query(
      `select o.created_at at, ro.channel, ro.wholesale_idr, ro.sell_price_idr,
              coalesce(i.package_name_snapshot, ro.package_code) name, o.status
         from reseller_orders ro join customer_orders o on o.id = ro.order_id
         left join lateral (select package_name_snapshot from customer_order_items where order_id = o.id limit 1) i on true
        where ro.reseller_id = $1 and o.status in ${PAID_STATUSES}
        order by o.created_at desc limit 100`,
      [reseller.id],
    ),
    pool.query(
      `select created_at at, amount_idr, status, bank_name from reseller_withdrawals
        where reseller_id = $1 order by created_at desc limit 50`,
      [reseller.id],
    ),
  ]);
  type Entry = {
    at: string;
    kind: "sale" | "manual" | "withdrawal";
    title: string;
    amountIdr: number;
    note: string;
  };
  const entries: Entry[] = [];
  for (const x of sales.rows) {
    const at = new Date(x["at"] as string).toISOString();
    if (x["channel"] === "store" || x["channel"] === "deposit")
      entries.push({
        at,
        kind: "sale",
        title: `Penjualan toko: ${String(x["name"])}`,
        amountIdr: Number(x["sell_price_idr"]) - Number(x["wholesale_idr"]),
        note:
          x["channel"] === "deposit"
            ? "Dibayar pelanggan langsung ke Anda"
            : "Untung masuk saldo penjualan",
      });
    else
      entries.push({
        at,
        kind: "manual",
        title: `Pesanan manual: ${String(x["name"])}`,
        amountIdr: -Number(x["wholesale_idr"]),
        note: "Dibayar dari saldo Djiwa Pay",
      });
  }
  for (const x of wd.rows)
    entries.push({
      at: new Date(x["at"] as string).toISOString(),
      kind: "withdrawal",
      title: `Penarikan ke ${String(x["bank_name"])}`,
      amountIdr: -Number(x["amount_idr"]),
      note:
        { pending: "Menunggu transfer", paid: "Sudah ditransfer", rejected: "Ditolak" }[
          String(x["status"])
        ] ?? String(x["status"]),
    });
  entries.sort((a, b) => b.at.localeCompare(a.at));
  return { entries: entries.slice(0, 120) };
}

// ------------------------------------------------------------------ buy a domain via Helipod

const domainName = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{0,60}(\.[a-z0-9-]{2,24}){1,2}$/, "Nama domain tidak valid.");

export async function quoteDomainHandler({ data }: { data: unknown }) {
  const { domain } = z.object({ domain: domainName }).strict().parse(data);
  await requireApprovedReseller();
  if (!helipodConfigured()) return { configured: false as const };
  const q = await quoteDomain(domain);
  // The wholesale cost never leaves the server.
  return {
    configured: true as const,
    domain: q.domain,
    available: q.available,
    priceIdr: "priceIdr" in q ? q.priceIdr : null,
    reason: "reason" in q ? q.reason : null,
  };
}

export async function requestDomainPurchaseHandler({ data }: { data: unknown }) {
  const { domain } = z.object({ domain: domainName }).strict().parse(data);
  const { reseller } = await requireApprovedReseller();
  let q;
  try {
    q = await quoteDomain(domain);
  } catch (e) {
    if (e instanceof HelipodNotConfigured) throw e;
    throw new Error("Gagal mengecek domain, coba lagi.");
  }
  if (!q.available || !("priceIdr" in q)) throw new Error("Domain tidak tersedia.");
  let orderId: string;
  try {
    const ins = await pool.query(
      `insert into reseller_domain_orders (reseller_id, domain, cost_idr, price_idr) values ($1,$2,$3,$4) returning id`,
      [reseller.id, q.domain, q.costIdr, q.priceIdr],
    );
    orderId = String(ins.rows[0]["id"]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new Error("Domain itu sudah diajukan.");
    throw e;
  }
  // Pay the price from the reseller's Djiwa Pay deposit first; nothing is bought without payment.
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const paid = await chargeDomainOrder(orderId, q.priceIdr, getRequestHeader("cookie") ?? "");
  if (paid.kind !== "ok") {
    await pool.query("delete from reseller_domain_orders where id = $1 and paid_at is null", [
      orderId,
    ]);
    if (paid.kind === "insufficient_balance")
      throw new Error("Saldo deposit kurang. Isi saldo dulu, lalu ajukan lagi.");
    if (paid.kind === "blocked") throw new Error("Dompet Djiwa Pay Anda sedang dibatasi.");
    if (paid.kind === "unauthorized")
      throw new Error("Sesi Djiwa Pay berakhir. Masuk ulang lalu coba lagi.");
    throw new Error(
      "Pembayaran dari deposit belum bisa dipastikan. Saldo tidak dipotong, coba lagi.",
    );
  }
  await pool.query(
    "update reseller_domain_orders set pay_ref = $2, paid_at = now() where id = $1",
    [orderId, paid.transactionId],
  );
  // Buy right away. If Helipod fails the order stays paid and waiting; Admin can retry or cancel (refund).
  let purchased = false;
  try {
    await fulfillDomainOrder(orderId);
    purchased = true;
  } catch {
    /* error is stored on the order */
  }
  return { ok: true as const, priceIdr: q.priceIdr, purchased };
}

export async function getMyDomainOrdersHandler() {
  const { reseller } = await requireApprovedReseller();
  const r = await pool.query(
    `select id, domain, price_idr, status, dns_note, error from reseller_domain_orders
      where reseller_id = $1 order by created_at desc limit 20`,
    [reseller.id],
  );
  return {
    configured: helipodConfigured(),
    orders: r.rows.map((x) => ({
      id: String(x["id"]),
      domain: String(x["domain"]),
      priceIdr: Number(x["price_idr"]),
      status: String(x["status"]),
      note: (x["dns_note"] as string | null) ?? null,
    })),
  };
}

export async function getAdminDomainOrdersHandler() {
  await requireAdmin();
  const r = await pool.query(
    `select o.id, o.domain, o.cost_idr, o.price_idr, o.status, o.dns_note, o.error, s.name reseller
       from reseller_domain_orders o join resellers s on s.id = o.reseller_id
      order by (o.status = 'requested') desc, o.created_at desc limit 100`,
  );
  return {
    configured: helipodConfigured(),
    orders: r.rows.map((x) => ({
      id: String(x["id"]),
      domain: String(x["domain"]),
      costIdr: Number(x["cost_idr"]),
      priceIdr: Number(x["price_idr"]),
      status: String(x["status"]),
      note: (x["dns_note"] as string | null) ?? null,
      error: (x["error"] as string | null) ?? null,
      reseller: String(x["reseller"]),
    })),
  };
}

/** Claim a paid order, register the domain at Helipod, point DNS and queue HTTPS. */
async function fulfillDomainOrder(id: string) {
  // Claim first so two clicks can never register (and bill) the same domain twice.
  const claimed = await pool.query(
    `update reseller_domain_orders set status = 'purchased', processed_at = now()
      where id = $1 and status = 'requested' and paid_at is not null returning reseller_id, domain`,
    [id],
  );
  const row = claimed.rows[0];
  if (!row) throw new Error("Permintaan tidak ada, belum dibayar, atau sudah diproses.");
  const domain = String(row["domain"]);
  try {
    const reg = await registerDomain(domain);
    let dns = "DNS belum diatur: arahkan A @ dan www ke " + TRAVEL_VPS_IP + ".";
    if (reg.id) {
      try {
        await pointDomainAt(reg.id, TRAVEL_VPS_IP);
        dns = "DNS sudah mengarah ke server. HTTPS dipasang otomatis dalam beberapa menit.";
      } catch {
        /* purchase succeeded; Admin fixes DNS by hand */
      }
    }
    await pool.query(
      "update reseller_domain_orders set helipod_domain_id=$2, dns_note=$3, error=null where id=$1",
      [id, reg.id, dns],
    );
    await pool.query(
      "update resellers set custom_domain=$2, custom_domain_status='pending', updated_at=now() where id=$1",
      [String(row["reseller_id"]), domain],
    );
    return { domain, note: dns };
  } catch (e) {
    // Registration failed: release the claim so it can be retried or cancelled (with refund).
    await pool.query(
      "update reseller_domain_orders set status='requested', processed_at=null, error=$2 where id=$1",
      [id, e instanceof Error ? e.message.slice(0, 300) : "gagal"],
    );
    throw e;
  }
}

export async function processDomainOrderHandler({ data }: { data: unknown }) {
  const input = z
    .object({ id: z.string().uuid(), action: z.enum(["purchase", "cancel"]) })
    .strict()
    .parse(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  let note: string | null = null;
  let domain = "";
  if (input.action === "purchase") {
    const r = await fulfillDomainOrder(input.id);
    domain = r.domain;
    note = r.note;
  } else {
    const claimed = await pool.query(
      `update reseller_domain_orders set status = 'cancelled', processed_at = now()
        where id = $1 and status = 'requested' returning domain, paid_at, refunded_at`,
      [input.id],
    );
    const row = claimed.rows[0];
    if (!row) throw new Error("Permintaan tidak ada atau sudah diproses.");
    domain = String(row["domain"]);
    if (row["paid_at"] && !row["refunded_at"]) {
      const refund = await refundDomainOrder(input.id);
      if (refund.kind !== "ok") {
        await pool.query(
          "update reseller_domain_orders set status='requested', processed_at=null where id=$1",
          [input.id],
        );
        throw new Error("Refund ke deposit reseller gagal, pembatalan dibatalkan. Coba lagi.");
      }
      await pool.query("update reseller_domain_orders set refunded_at = now() where id = $1", [
        input.id,
      ]);
      note = "Dana dikembalikan ke deposit reseller.";
    }
  }
  await recordAdminAction({
    actor,
    action: `reseller.domain_${input.action}`,
    entityType: "reseller_domain_order",
    entityId: input.id,
    reason: domain,
    after: { note },
  });
  return { ok: true as const, note };
}

/** Bulk pricing: set the default markup and (optionally) drop every per-package override so it applies everywhere. */
export async function applyBulkMarkupHandler({ data }: { data: unknown }) {
  const input = z
    .object({ markupPercent: z.number().int().min(0).max(100), clearOverrides: z.boolean() })
    .strict()
    .parse(data);
  const { reseller } = await requireApprovedReseller();
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("update resellers set markup_percent=$2, updated_at=now() where id=$1", [
      reseller.id,
      input.markupPercent,
    ]);
    if (input.clearOverrides)
      await client.query("delete from reseller_prices where reseller_id=$1", [reseller.id]);
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
  return { ok: true as const };
}

// ------------------------------------------------------------------ dashboard analytics

/** Fire-and-forget counter; analytics must never break the shop. */
async function bumpTraffic(resellerId: string, col: "views" | "checkouts") {
  try {
    await pool.query(
      `insert into reseller_store_traffic (reseller_id, day, ${col}) values ($1, (now() at time zone 'Asia/Jakarta')::date, 1)
       on conflict (reseller_id, day) do update set ${col} = reseller_store_traffic.${col} + 1`,
      [resellerId],
    );
  } catch {
    /* ignore */
  }
}

export async function getDashboardStatsHandler() {
  const { reseller } = await requireApprovedReseller();
  const id = reseller.id;
  const [traffic, orders, top, pending, prices, promos] = await Promise.all([
    pool.query(
      `select day::text d, views, checkouts from reseller_store_traffic
        where reseller_id=$1 and day > (now() at time zone 'Asia/Jakarta')::date - 28`,
      [id],
    ),
    pool.query(
      `select (o.created_at at time zone 'Asia/Jakarta')::date::text d, ro.channel,
              count(*)::int n, coalesce(sum(ro.sell_price_idr),0)::bigint sales,
              coalesce(sum(ro.sell_price_idr - ro.wholesale_idr),0)::bigint profit
         from reseller_orders ro join customer_orders o on o.id = ro.order_id
        where ro.reseller_id=$1 and o.status in ${PAID_STATUSES}
          and o.created_at > now() - interval '28 days' group by 1,2`,
      [id],
    ),
    pool.query(
      `select coalesce(max(i.package_name_snapshot), ro.package_code) name, count(*)::int n,
              coalesce(sum(ro.sell_price_idr - ro.wholesale_idr),0)::bigint profit
         from reseller_orders ro join customer_orders o on o.id = ro.order_id
         left join customer_order_items i on i.order_id = o.id
        where ro.reseller_id=$1 and o.status in ${PAID_STATUSES} and o.created_at > now() - interval '28 days'
        group by ro.package_code order by n desc, profit desc limit 5`,
      [id],
    ),
    pool.query(
      `select count(*)::int n from reseller_orders ro join customer_orders o on o.id = ro.order_id
        where ro.reseller_id=$1 and ro.channel='store' and o.status in ('PAYMENT_PENDING','ORDER_CREATED')`,
      [id],
    ),
    pool.query("select count(*)::int n from reseller_prices where reseller_id=$1", [id]),
    pool.query("select count(*)::int n from reseller_promo_codes where reseller_id=$1 and active", [
      id,
    ]),
  ]);
  const days: string[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(Date.now() + 7 * 3600_000 - i * 86400_000);
    days.push(d.toISOString().slice(0, 10));
  }
  const t = new Map(traffic.rows.map((x) => [String(x["d"]), x] as const));
  const series = days.map((d) => {
    const tr = t.get(d);
    const os = orders.rows.filter((x) => String(x["d"]) === d);
    return {
      day: d,
      views: Number(tr?.["views"] ?? 0),
      checkouts: Number(tr?.["checkouts"] ?? 0),
      orders: os.reduce((n, x) => n + Number(x["n"]), 0),
      sales: os.reduce((n, x) => n + Number(x["sales"]), 0),
      profit: os.reduce((n, x) => n + Number(x["profit"]), 0),
      storeOrders: os
        .filter((x) => x["channel"] === "store" || x["channel"] === "deposit")
        .reduce((n, x) => n + Number(x["n"]), 0),
    };
  });
  return {
    series,
    top: top.rows.map((x) => ({
      name: String(x["name"]),
      n: Number(x["n"]),
      profitIdr: Number(x["profit"]),
    })),
    pendingStore: Number(pending.rows[0]?.["n"] ?? 0),
    setup: {
      pricesSet: Number(prices.rows[0]?.["n"] ?? 0) > 0,
      hasPromo: Number(promos.rows[0]?.["n"] ?? 0) > 0,
      hasDomain: Boolean(reseller.customDomain),
    },
  };
}

export async function getNotificationsHandler() {
  const { reseller } = await requireApprovedReseller();
  const [list, unread] = await Promise.all([
    pool.query(
      `select id, kind, title, body, href, created_at, read_at from reseller_notifications
        where reseller_id = $1 order by created_at desc limit 50`,
      [reseller.id],
    ),
    pool.query(
      "select count(*)::int n from reseller_notifications where reseller_id = $1 and read_at is null",
      [reseller.id],
    ),
  ]);
  return {
    unread: Number(unread.rows[0]["n"]),
    items: list.rows.map((x) => ({
      id: String(x["id"]),
      kind: String(x["kind"]),
      title: String(x["title"]),
      body: String(x["body"]),
      href: (x["href"] as string | null) ?? null,
      at: (x["created_at"] as Date).toISOString(),
      read: x["read_at"] != null,
    })),
  };
}

export async function getNotificationCountHandler() {
  const { reseller } = await requireApprovedReseller();
  const r = await pool.query(
    "select count(*)::int n from reseller_notifications where reseller_id = $1 and read_at is null",
    [reseller.id],
  );
  return { unread: Number(r.rows[0]["n"]) };
}

export async function markNotificationsReadHandler({ data }: { data: unknown }) {
  const input = z
    .object({ ids: z.array(z.string().uuid()).max(100).optional() })
    .strict()
    .parse(data);
  const { reseller } = await requireApprovedReseller();
  await pool.query(
    `update reseller_notifications set read_at = now()
      where reseller_id = $1 and read_at is null and ($2::uuid[] is null or id = any($2::uuid[]))`,
    [reseller.id, input.ids ?? null],
  );
  return { ok: true as const };
}
