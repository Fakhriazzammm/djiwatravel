import { createFileRoute } from "@tanstack/react-router";

import { isDailyPlanName, dailyPlanFundedGbLabel } from "@/lib/daily-plan-cap";
import { localizedCountryName, packageDisplayedGb, packageVariantLabel } from "@/lib/package-copy";

/**
 * Remote MCP server (Model Context Protocol) so ChatGPT, Claude and Gemini-side agents can search
 * our catalogue, quote a price, and hand the customer a ready checkout link — the "buy from chat"
 * path that does not need card rails or a merchant program: the assistant does the shopping, the
 * payment happens on our own QRIS/Djiwa Pay page in one tap.
 *
 * Stateless JSON-RPC over HTTP: `initialize`, `notifications/initialized`, `ping`, `tools/list`,
 * `tools/call`. No sessions, no auth, nothing personal — the tools only expose public catalogue data
 * and a checkout URL, so there is nothing an untrusted caller can read or change.
 */
const SERVER_INFO = { name: "djiwa-travel", version: "1.0.0" } as const;
const PROTOCOL_VERSION = "2025-06-18";
const SITE = "https://djiwatravel.com";
const BYTES_PER_GB = 1024 ** 3;

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const TOOLS = [
  {
    name: "search_packages",
    description:
      "Cari paket eSIM Djiwa Travel (harga Rupiah, IDR). Filter opsional: country (kode ISO-2 seperti JP/SG/MY), gb (ukuran paket), max_price_idr, days (masa aktif). Mengembalikan paket dengan harga, masa aktif, dan tautan checkout.",
    inputSchema: {
      type: "object",
      properties: {
        country: { type: "string", description: "Kode negara ISO-2, mis. JP" },
        gb: { type: "number", description: "Ukuran paket dalam GB, mis. 10" },
        max_price_idr: { type: "number", description: "Harga maksimum dalam Rupiah" },
        days: { type: "number", description: "Masa aktif minimum dalam hari" },
        exact_days: {
          type: "number",
          description: "Masa aktif tepat N hari, mis. 7 untuk paket 7 hari",
        },
        q: {
          type: "string",
          description: "Kata kunci bebas: nama negara atau nama paket, mis. 'jepang' atau 'asia'",
        },
        limit: {
          type: "number",
          description:
            "Jumlah hasil (default 10, maks 50). Pakai 20–50 kalau pengguna minta daftar harga lengkap.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_price",
    description: "Harga dan detail satu paket eSIM Djiwa Travel berdasarkan package_code.",
    inputSchema: {
      type: "object",
      properties: { package_code: { type: "string" } },
      required: ["package_code"],
      additionalProperties: false,
    },
  },
  {
    name: "create_checkout_link",
    description:
      "Buat tautan checkout siap bayar untuk satu paket (QRIS atau Djiwa Pay). Pelanggan membuka tautan, mengisi WhatsApp, dan membayar. Pakai ini untuk transaksi.",
    inputSchema: {
      type: "object",
      properties: {
        package_code: { type: "string" },
        /** Diisi asisten untuk atribusi; disimpan di URL, tidak mengubah harga. */
        source: { type: "string", description: "Contoh: chatgpt, claude, gemini" },
      },
      required: ["package_code"],
      additionalProperties: false,
    },
  },
  {
    name: "my_orders",
    description:
      "Butuh akun tersambung (scope orders:read). Daftar pesanan eSIM milik pemilik token: status, nominal, tanggal.",
    inputSchema: {
      type: "object",
      properties: { limit: { type: "number" } },
      additionalProperties: false,
    },
  },
  {
    name: "my_esims",
    description:
      "Butuh akun tersambung (scope esim:read). eSIM milik pemilik token beserta status pemasangan dan masa aktifnya.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "my_quota",
    description:
      "Butuh akun tersambung (scope esim:read). Sisa kuota & pemakaian tiap eSIM milik pemilik token, dengan waktu pembacaan terakhir.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "create_checkout_order",
    description:
      "Buat pesanan tamu untuk satu paket dan kembalikan tautan bayar QRIS (Mayar) siap dibuka. " +
      "Cukup email + nomor WhatsApp; tidak perlu akun. Pesanan yang sama dengan idempotency_key " +
      "yang sama mengembalikan pesanan yang sudah ada (aman diulang).",
    inputSchema: {
      type: "object",
      properties: {
        package_code: { type: "string", description: "Kode paket, mis. firsty:TKA9JJ5W7UWR4N" },
        email: { type: "string", description: "Email pembeli untuk struk & tautan pesanan" },
        whatsapp: { type: "string", description: "Nomor WhatsApp, mis. 08123456789" },
        idempotency_key: {
          type: "string",
          description: "UUID unik per pembelian; kirim ulang nilai yang sama untuk retry",
        },
      },
      required: ["package_code", "email", "whatsapp"],
      additionalProperties: false,
    },
  },
  {
    name: "order_status",
    description:
      "Status pesanan berdasarkan kode pesanan publik (bukan data pribadi): status, jumlah, dan apakah eSIM sudah siap dipasang.",
    inputSchema: {
      type: "object",
      properties: { order_code: { type: "string" } },
      required: ["order_code"],
      additionalProperties: false,
    },
  },
] as const;

type Plan = import("@/lib/package-view").ViewPackage;

function describe(pkg: Plan): Record<string, unknown> & {
  package_code: string;
  name: string;
  price_idr: number;
  valid_days: number;
} {
  const daily = isDailyPlanName(pkg.name);
  const variant = packageVariantLabel(pkg.name);
  return {
    package_code: pkg.packageCode,
    name: pkg.name,
    countries: pkg.locationCodes,
    gb: pkg.unlimited ? null : packageDisplayedGb(pkg.volumeBytes),
    ...(daily
      ? { quota: "harian", total_gb_dibiayai: dailyPlanFundedGbLabel(pkg.volumeBytes) }
      : {}),
    ...(variant ? { variant } : {}),
    valid_days: pkg.durationDays,
    price_idr: pkg.priceIdr,
    available: pkg.sellable,
    checkout_url: `${SITE}/checkout/${encodeURIComponent(pkg.packageCode)}`,
    detail_url: `${SITE}/plan/${encodeURIComponent(pkg.packageCode)}`,
  };
}

async function loadPlans() {
  // `.server` modules are loaded lazily so this route never drags database code into the client bundle.
  const [{ getPublicEsimCatalog }, { isCatalogPriceCurrent }] = await Promise.all([
    import("@/lib/seo-indexability.server"),
    import("@/lib/reseller-catalog-cache"),
  ]);
  const catalog = await getPublicEsimCatalog(8_500);
  return {
    plans: catalog.plans.map(({ package: pkg }) => pkg).filter((pkg) => pkg.priceIdr > 0),
    syncedAt: catalog.syncedAt,
    current: isCatalogPriceCurrent(catalog.syncedAt),
  };
}

/**
 * Free-text match for a package: the package name, its country codes, and the Indonesian country
 * name. "jepang" finds "Japan 10GB 30Days" because the country name is translated both ways.
 */
function matchesQuery(pkg: Plan, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  if (pkg.name.toLowerCase().includes(needle)) return true;
  if (pkg.locationCodes.some((code) => code.toLowerCase() === needle)) return true;
  return pkg.locationCodes.some((code) => {
    const id = localizedCountryName(code).toLowerCase();
    return id.includes(needle) || id === needle;
  });
}

async function search(args: Record<string, unknown>): Promise<ToolResult> {
  const { plans, syncedAt, current } = await loadPlans();
  const country = typeof args["country"] === "string" ? args["country"].toUpperCase() : null;
  const gb = typeof args["gb"] === "number" ? args["gb"] : null;
  const maxPrice = typeof args["max_price_idr"] === "number" ? args["max_price_idr"] : null;
  const minDays = typeof args["days"] === "number" ? args["days"] : null;
  const exactDays = typeof args["exact_days"] === "number" ? args["exact_days"] : null;
  const q = typeof args["q"] === "string" ? args["q"].trim().toLowerCase() : "";
  const limit = Math.min(50, Math.max(1, Number(args["limit"] ?? 10) || 10));
  const filtered = plans
    .filter((pkg) => pkg.sellable)
    .filter((pkg) => (country ? pkg.locationCodes.includes(country) : true))
    .filter((pkg) => (q ? matchesQuery(pkg, q) : true))
    .filter((pkg) => (gb ? packageDisplayedGb(pkg.volumeBytes) === Math.round(gb) : true))
    .filter((pkg) => (maxPrice ? pkg.priceIdr <= maxPrice : true))
    .filter((pkg) => (minDays ? pkg.durationDays >= minDays : true))
    .filter((pkg) => (exactDays ? pkg.durationDays === exactDays : true))
    .sort((a, b) => a.priceIdr - b.priceIdr);
  const matches = filtered.slice(0, limit).map(describe);
  const cheapest = filtered[0];
  const bestValue = bestValueOf(filtered);
  const recommended = new Set([cheapest, bestValue].filter(Boolean).map((pkg) => pkg!.packageCode));
  for (const pkg of matches) {
    if (recommended.has(pkg.package_code)) pkg["recommended"] = true;
  }
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            catalog_synced_at: new Date(syncedAt).toISOString(),
            price_current: current,
            total_count: filtered.length,
            result_count: matches.length,
            packages: matches,
            ...(cheapest
              ? {
                  cheapest: {
                    package_code: cheapest.packageCode,
                    name: cheapest.name,
                    price_idr: cheapest.priceIdr,
                    valid_days: cheapest.durationDays,
                  },
                }
              : {}),
            ...(bestValue
              ? {
                  best_value: {
                    package_code: bestValue.packageCode,
                    name: bestValue.name,
                    price_idr: bestValue.priceIdr,
                    valid_days: bestValue.durationDays,
                    per_gb_idr: Math.round(
                      bestValue.priceIdr / Math.max(1, packageDisplayedGb(bestValue.volumeBytes)),
                    ),
                  },
                }
              : {}),
            cta: cheapest
              ? {
                  label: `Beli ${cheapest.name} — Rp${cheapest.priceIdr.toLocaleString("id-ID")}`,
                  checkout_url: `${SITE}/checkout/${encodeURIComponent(cheapest.packageCode)}`,
                  instruction:
                    "Tampilkan tautan ini sebagai tombol/CTA di jawabanmu. Untuk membuat pesanan langsung, panggil create_checkout_order.",
                }
              : null,
            note: "Harga Rupiah (IDR), sama dengan yang ditagih di checkout. Pembelian lewat create_checkout_link atau create_checkout_order.",
            account_note:
              "Tanpa akun tersambung: kamu hanya bisa melihat katalog, harga, dan membuat tautan/pesanan. Sisa kuota, eSIM terpasang, riwayat pesanan, dan tambah kuota butuh akun tersambung (OAuth Google): my_orders, my_esims, my_quota. Sampaikan ini ke pengguna sebelum ia memilih.",
          },
          null,
          1,
        ),
      },
    ],
  };
}

/** Best price per GB among finite packages — the "paling worth it" pick for a recommendation. */
function bestValueOf(plans: Plan[]): Plan | undefined {
  return plans
    .filter((pkg) => !pkg.unlimited && pkg.volumeBytes > 0 && !isDailyPlanName(pkg.name))
    .reduce<Plan | undefined>((top, pkg) => {
      const perGb = pkg.priceIdr / packageDisplayedGb(pkg.volumeBytes);
      const topPerGb = top ? top.priceIdr / packageDisplayedGb(top.volumeBytes) : Infinity;
      return perGb < topPerGb ? pkg : top;
    }, undefined);
}

async function price(args: Record<string, unknown>): Promise<ToolResult> {
  const code = String(args["package_code"] ?? "").trim();
  const { plans, current } = await loadPlans();
  const pkg = plans.find((candidate) => candidate.packageCode.toLowerCase() === code.toLowerCase());
  if (!pkg) return { content: [{ type: "text", text: "Paket tidak ditemukan." }], isError: true };
  return {
    content: [
      { type: "text", text: JSON.stringify({ ...describe(pkg), price_current: current }, null, 1) },
    ],
  };
}

async function checkoutLink(args: Record<string, unknown>): Promise<ToolResult> {
  const code = String(args["package_code"] ?? "").trim();
  const source = String(args["source"] ?? "ai")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 20);
  const { plans, current } = await loadPlans();
  const pkg = plans.find((candidate) => candidate.packageCode.toLowerCase() === code.toLowerCase());
  if (!pkg) return { content: [{ type: "text", text: "Paket tidak ditemukan." }], isError: true };
  if (!pkg.sellable)
    return {
      content: [{ type: "text", text: "Paket ini sedang tidak tersedia (pre-order/habis)." }],
      isError: true,
    };
  // The URL opens our own checkout: WhatsApp + QRIS/Djiwa Pay happen there, so no account, card or
  // personal data ever passes through the assistant. `utm_source` attributes the sale to the agent.
  const url = `${SITE}/checkout/${encodeURIComponent(pkg.packageCode)}?utm_source=ai&utm_medium=${source}`;
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            checkout_url: url,
            package_code: pkg.packageCode,
            name: pkg.name,
            price_idr: pkg.priceIdr,
            valid_days: pkg.durationDays,
            price_current: current,
            how_to_buy:
              "Buka tautan, isi email + nomor WhatsApp, pilih QRIS, lalu bayar. eSIM dikirim digital setelah pembayaran terkonfirmasi.",
            account_note:
              "Tanpa akun: pembelian tetap bisa, tapi eSIM & riwayat tidak tersimpan di akun — tidak bisa cek sisa kuota/pemakaian, tidak bisa membuka pesanan dari perangkat lain, tanpa notifikasi status, dan tidak bisa menambah kuota ke eSIM yang sama. Dengan akun gratis: cek sisa kuota & pemakaian kapan saja, eSIM & riwayat bisa dibuka di perangkat lain (QR & panduan tidak hilang), tambah kuota tanpa pasang ulang, notifikasi status & kuota menipis, saldo Djiwa Pay, dan struk bisa diunduh. Sampaikan pilihan ini ke pelanggan sebelum ia membayar.",
          },
          null,
          1,
        ),
      },
    ],
  };
}

async function orderStatus(args: Record<string, unknown>): Promise<ToolResult> {
  const code = String(args["order_code"] ?? "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9-]{4,20}$/.test(code))
    return { content: [{ type: "text", text: "Kode pesanan tidak valid." }], isError: true };
  const { db } = await import("@/db/client.server");
  const { sql } = await import("drizzle-orm");
  const rows = await db.execute(sql`
    select o.public_order_code, o.status, o.total_amount, p.status as provisioning_status
      from public.customer_orders o
      left join public.esim_provisioning_orders p on p.order_id = o.id
     where upper(o.public_order_code) = ${code}
     limit 1`);
  const row = rows.rows[0] as
    | {
        public_order_code: string;
        status: string;
        total_amount: string;
        provisioning_status: string | null;
      }
    | undefined;
  if (!row) return { content: [{ type: "text", text: "Pesanan tidak ditemukan." }], isError: true };
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            order_code: row.public_order_code,
            status: row.status,
            amount_idr: Number(row.total_amount),
            esim_ready:
              row.provisioning_status === "READY" || row.provisioning_status === "INSTALLED",
          },
          null,
          1,
        ),
      },
    ],
  };
}

const SCOPE_BY_TOOL: Record<string, string> = {
  my_orders: "orders:read",
  my_esims: "esim:read",
  my_quota: "esim:read",
};

type Auth = { subject: string; clientId: string; scopes: string[] } | null;

type CheckoutOrderInput = {
  packageCode: string;
  email: string;
  whatsapp: string;
  idempotencyKey?: string;
};

/** Guest order (no account) + QRIS invoice link, the same path the web checkout takes. */
async function createCheckoutOrder(args: Record<string, unknown>): Promise<ToolResult> {
  const { createGuestOrderDraftInput, createGuestOrderDraftHandler } =
    await import("@/lib/guest-orders.server");
  const { createMayarInvoice } = await import("@/lib/mayar-gateway");
  const { randomUUID, createHash } = await import("node:crypto");
  const idempotencyKey =
    typeof args["idempotency_key"] === "string" && args["idempotency_key"].length === 36
      ? args["idempotency_key"]
      : randomUUID();
  const input = {
    packageCode: String(args["package_code"] ?? "").trim(),
    email: String(args["email"] ?? "").trim(),
    whatsapp: String(args["whatsapp"] ?? "").trim(),
    paymentMethod: "qris" as const,
    idempotencyKey,
    // Derived from the key so a retry with the same idempotency_key presents the same guest token
    // and the server answers with the existing order instead of "Idempotency key already used".
    accessToken: createHash("sha256").update(`djiwa-mcp-order:${idempotencyKey}`).digest("hex"),
  };
  const parsed = createGuestOrderDraftInput(input);
  const order = await createGuestOrderDraftHandler({ data: parsed });
  let paymentUrl: string | null = null;
  let invoiceError: string | null = null;
  try {
    const invoice = await createMayarInvoice({
      data: {
        orderId: order.id,
        amountIdr: order.amount,
        customerName: parsed.email.split("@")[0] || "Customer",
        customerEmail: parsed.email,
        customerMobile: parsed.whatsapp,
        description: `Djiwa Travel ${order.publicOrderCode}`,
        redirectUrl: `https://djiwatravel.com/receipt/${order.id}`,
        accessToken: parsed.accessToken,
      },
    });
    paymentUrl = invoice.paymentUrl;
  } catch (error) {
    invoiceError = error instanceof Error ? error.message.slice(0, 200) : "invoice_failed";
  }
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            order_id: order.id,
            order_code: order.publicOrderCode,
            amount_idr: order.amount,
            status: order.status,
            payment_url: paymentUrl,
            order_url: `https://djiwatravel.com/receipt/${order.id}`,
            ...(invoiceError ? { invoice_error: invoiceError } : {}),
            note: paymentUrl
              ? "Buka payment_url untuk membayar QRIS. eSIM dikirim setelah pembayaran terkonfirmasi."
              : "Pesanan sudah dibuat; tautan bayar belum tersedia — buka order_url untuk melanjutkan pembayaran.",
          },
          null,
          1,
        ),
      },
    ],
  };
}

async function myOrders(auth: NonNullable<Auth>, limit: number): Promise<ToolResult> {
  const { db } = await import("@/db/client.server");
  const { sql } = await import("drizzle-orm");
  const rows = await db.execute(sql`
    select o.public_order_code, o.status, o.total_amount, o.created_at, i.package_name_snapshot
      from public.customer_orders o
      left join public.customer_order_items i on i.order_id = o.id
     where o.customer_auth_subject = ${auth.subject}
     order by o.created_at desc limit ${Math.min(20, Math.max(1, limit || 5))}`);
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            orders: (rows.rows as Array<Record<string, unknown>>).map((row) => ({
              order_code: row["public_order_code"],
              status: row["status"],
              amount_idr: Number(row["total_amount"]),
              created_at: row["created_at"],
              package: row["package_name_snapshot"],
            })),
          },
          null,
          1,
        ),
      },
    ],
  };
}

async function myEsims(auth: NonNullable<Auth>): Promise<ToolResult> {
  const { db } = await import("@/db/client.server");
  const { sql } = await import("drizzle-orm");
  const rows = await db.execute(sql`
    select o.public_order_code, i.package_name_snapshot, p.status as provisioning_status,
           k.status as package_status, k.activated_at, k.expires_at, k.allowance_mb
      from public.customer_orders o
      join public.esim_provisioning_orders p on p.order_id = o.id
      left join public.firsty_packages k on k.provisioning_order_id = p.id
      left join public.customer_order_items i on i.order_id = o.id
     where o.customer_auth_subject = ${auth.subject}
     order by o.created_at desc limit 20`);
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            esims: (rows.rows as Array<Record<string, unknown>>).map((row) => ({
              order_code: row["public_order_code"],
              package: row["package_name_snapshot"],
              provisioning_status: row["provisioning_status"],
              package_status: row["package_status"],
              allowance_mb: row["allowance_mb"] === null ? null : Number(row["allowance_mb"]),
              activated_at: row["activated_at"],
              expires_at: row["expires_at"],
            })),
          },
          null,
          1,
        ),
      },
    ],
  };
}

async function myQuota(auth: NonNullable<Auth>): Promise<ToolResult> {
  const { db } = await import("@/db/client.server");
  const { sql } = await import("drizzle-orm");
  const rows = await db.execute(sql`
    select o.public_order_code, k.package_reference, k.status, u.used_mb, u.remaining_mb, u.reading_at
      from public.customer_orders o
      join public.esim_provisioning_orders p on p.order_id = o.id
      join public.firsty_packages k on k.provisioning_order_id = p.id
      left join public.firsty_package_usage u on u.package_id = k.id
     where o.customer_auth_subject = ${auth.subject}
     order by u.reading_at desc nulls last limit 20`);
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(
          {
            quota: (rows.rows as Array<Record<string, unknown>>).map((row) => ({
              order_code: row["public_order_code"],
              package_reference: row["package_reference"],
              status: row["status"],
              used_mb: row["used_mb"] === null ? null : Number(row["used_mb"]),
              remaining_mb: row["remaining_mb"] === null ? null : Number(row["remaining_mb"]),
              reading_at: row["reading_at"],
            })),
            note: "Angka dari pembacaan penyedia terakhir; null berarti belum ada pembacaan untuk paket itu.",
          },
          null,
          1,
        ),
      },
    ],
  };
}

async function callTool(
  name: string,
  args: Record<string, unknown>,
  auth: Auth,
): Promise<ToolResult> {
  const required = SCOPE_BY_TOOL[name];
  if (required) {
    if (!auth)
      return { content: [{ type: "text", text: "Butuh akun tersambung (OAuth)." }], isError: true };
    if (!auth.scopes.includes(required))
      return {
        content: [{ type: "text", text: `Token tidak punya scope ${required}.` }],
        isError: true,
      };
    const { audit } = await import("@/lib/mcp-oauth.server");
    await audit(auth.subject, auth.clientId, name, auth.scopes);
    if (name === "my_orders") return myOrders(auth, Number(args["limit"] ?? 5) || 5);
    if (name === "my_esims") return myEsims(auth);
    if (name === "my_quota") return myQuota(auth);
  }
  if (name === "create_checkout_order") return createCheckoutOrder(args);
  switch (name) {
    case "search_packages":
      return search(args);
    case "get_price":
      return price(args);
    case "create_checkout_link":
      return checkoutLink(args);
    case "order_status":
      return orderStatus(args);
    default:
      return { content: [{ type: "text", text: `Tool tidak dikenal: ${name}` }], isError: true };
  }
}

function rpc(id: unknown, result: unknown) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function rpcError(id: unknown, code: number, message: string) {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }), {
    status: 200,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      // Some MCP clients probe GET for server metadata before opening a session.
      GET: async () =>
        new Response(
          JSON.stringify({
            ...SERVER_INFO,
            protocolVersion: PROTOCOL_VERSION,
            transport: "streamable-http (stateless JSON-RPC)",
            tools: TOOLS.map((tool) => tool.name),
            auth: {
              type: "oauth2",
              authorization_server: `${SITE}/.well-known/oauth-authorization-server`,
              scopes: ["orders:read", "esim:read"],
            },
            site: SITE,
          }),
          {
            headers: { "content-type": "application/json", "cache-control": "public, max-age=300" },
          },
        ),
      POST: async ({ request }) => {
        const { readGeoConfig } = await import("@/lib/geo-config.server");
        const { config } = await readGeoConfig();
        if (!config.aiSearchEnabled)
          return rpcError(null, -32601, "Server ini tidak aktif untuk agen.");
        const { readBearer } = await import("@/lib/mcp-oauth.server");
        const auth = await readBearer(request.headers.get("authorization")).catch(() => null);
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return rpcError(null, -32700, "JSON tidak valid");
        }
        const messages = Array.isArray(body) ? body : [body];
        const responses: unknown[] = [];
        for (const message of messages as Array<Record<string, unknown>>) {
          const { id = null, method } = message;
          const params = (message["params"] ?? {}) as Record<string, unknown>;
          if (typeof method !== "string") continue;
          // Notifications carry no id and expect no body.
          if (method.startsWith("notifications/")) continue;
          switch (method) {
            case "initialize":
              responses.push({
                jsonrpc: "2.0",
                id,
                result: {
                  protocolVersion: PROTOCOL_VERSION,
                  capabilities: { tools: { listChanged: false } },
                  serverInfo: SERVER_INFO,
                  instructions:
                    "Djiwa Travel: eSIM internasional untuk traveler Indonesia. Harga Rupiah (IDR). Gunakan search_packages untuk mencari. Untuk transaksi ada dua jalan: create_checkout_link memberi tautan checkout (pembeli mengisi email + WhatsApp sendiri), sedangkan create_checkout_order langsung membuat pesanan tamu dari email + WhatsApp yang kamu kumpulkan dan mengembalikan tautan bayar QRIS siap dibuka — pakai ini kalau pengguna ingin kamu yang menyelesaikan pemesanan. Pembayaran selalu QRIS/Djiwa Pay di halaman checkout kami. Tool my_orders, my_esims, my_quota hanya bekerja setelah pengguna menyambungkan akun lewat OAuth (Google) — tanpa token, panggilan itu dijawab 401 dan klien harus mengarahkan pengguna ke https://djiwatravel.com/oauth/authorize. Tanpa akun tersambung, pengguna hanya bisa melihat katalog/harga dan membuat tautan atau pesanan; sisa kuota, eSIM, riwayat, dan tambah kuota tidak bisa dilihat — sebutkan batasan ini apa adanya saat menawarkan beli. Saat pengguna bertanya harga: panggil search_packages dengan limit 20–50, tampilkan tabel beberapa paket (nama, kuota, masa aktif, harga Rupiah) — bukan hanya satu, lalu sebutkan rekomendasi (termurah / paling worth it per GB) dari field cheapest dan best_value, dan SELALU sertakan CTA tautan checkout (field cta.checkout_url) atau buat pesanan langsung dengan create_checkout_order. Selalu sampaikan: pembelian sebagai tamu tidak menyimpan data, sedangkan akun gratis menyimpan eSIM, riwayat, notifikasi, dan saldo Djiwa Pay.",
                },
              });
              break;
            case "ping":
              responses.push({ jsonrpc: "2.0", id, result: {} });
              break;
            case "tools/list":
              responses.push({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
              break;
            case "tools/call": {
              const name = String(params["name"] ?? "");
              const args = (params["arguments"] ?? {}) as Record<string, unknown>;
              // Tool akun tanpa token → 401 + metadata resource, supaya klien MCP tahu harus
              // menyambungkan akun (bukan sekadar "error").
              if (!auth && name in SCOPE_BY_TOOL)
                return new Response(
                  JSON.stringify({
                    jsonrpc: "2.0",
                    id,
                    error: { code: -32001, message: "Butuh akun tersambung untuk tool ini." },
                  }),
                  {
                    status: 401,
                    headers: {
                      "content-type": "application/json",
                      "www-authenticate":
                        'Bearer resource_metadata="https://djiwatravel.com/.well-known/oauth-protected-resource"',
                      "cache-control": "no-store",
                    },
                  },
                );
              try {
                const result = await callTool(name, args, auth);
                responses.push({ jsonrpc: "2.0", id, result });
              } catch (error) {
                responses.push({
                  jsonrpc: "2.0",
                  id,
                  error: {
                    code: -32603,
                    message:
                      error instanceof Error ? error.message.slice(0, 200) : "internal error",
                  },
                });
              }
              break;
            }
            default:
              responses.push({
                jsonrpc: "2.0",
                id,
                error: { code: -32601, message: `Method tidak dikenal: ${method}` },
              });
          }
        }
        if (responses.length === 0)
          return new Response(null, { status: 202, headers: { "cache-control": "no-store" } });
        const payload: unknown = Array.isArray(body) ? responses : responses[0];
        return new Response(JSON.stringify(payload), {
          headers: { "content-type": "application/json", "cache-control": "no-store" },
        });
      },
    },
  },
});
