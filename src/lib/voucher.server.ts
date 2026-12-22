import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, pool } from "../db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import { loadLiveResellerPackage } from "./esim-access-catalog";
import { getResellerCatalog } from "./reseller-catalog-cache";
import {
  computeVoucherDiscount,
  normalizeVoucherCode,
  voucherIneligibleReason,
  voucherInputSchema,
  voucherValueLabel,
  type CheckoutVoucher,
  type VoucherProduct,
  type VoucherRecord,
} from "./voucher";

/** Orders in these states gave their voucher use back. */
const RELEASED_STATUSES = sql`('CANCELLED','EXPIRED','REFUNDED')`;

type VoucherRow = {
  id: string;
  code: string;
  title: string;
  description: string;
  kind: "percent" | "fixed";
  value: number;
  max_discount_idr: number | null;
  min_spend_idr: number;
  products: string[];
  members_only: boolean;
  international_only: boolean;
  listed: boolean;
  active: boolean;
  starts_at: Date | string | null;
  ends_at: Date | string | null;
  usage_limit: number | null;
  per_customer_limit: number;
};

const iso = (v: Date | string | null) => (v ? new Date(v).toISOString() : null);

function toRecord(r: VoucherRow): VoucherRecord {
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    description: r.description,
    kind: r.kind,
    value: r.value,
    maxDiscountIdr: r.max_discount_idr,
    minSpendIdr: r.min_spend_idr,
    products: r.products,
    membersOnly: r.members_only,
    internationalOnly: r.international_only,
    listed: r.listed,
    active: r.active,
    startsAt: iso(r.starts_at),
    endsAt: iso(r.ends_at),
    usageLimit: r.usage_limit,
    perCustomerLimit: r.per_customer_limit,
  };
}

/** Who a redemption counts against: the member's id, or a guest's e-mail. */
export const customerKey = (customer: { id: string } | null, email: string | null) =>
  customer ? `m:${customer.id}` : `g:${(email ?? "").trim().toLowerCase()}`;

// Loaded on demand: guest-orders.server imports this module for redemption.
const optionalMember = async () =>
  (await import("./guest-orders.server")).optionalSessionCustomer().catch(() => null);

/** `db` and a drizzle transaction both fit this. */
type Executor = Pick<typeof db, "execute">;

async function usageFor(ex: Executor, voucherId: string, key: string | null) {
  const { rows } = await ex.execute(sql`
    select count(*)::int as total,
           count(*) filter (where r.customer_key = ${key ?? ""})::int as by_customer
      from public.voucher_redemptions r
      join public.customer_orders o on o.id = r.order_id
     where r.voucher_id = ${voucherId}::uuid and o.status not in ${RELEASED_STATUSES}`);
  const row = rows[0] as { total: number; by_customer: number };
  return { total: row.total, byCustomer: row.by_customer };
}

/** The price the checkout will charge, from the same source the order handlers price against. */
async function packageForVoucher(packageCode: string) {
  const live = await loadLiveResellerPackage(packageCode).catch(() => null);
  const pkg =
    live ?? (await getResellerCatalog()).packages.find((p) => p.packageCode === packageCode);
  if (!pkg) throw new Error("Paket eSIM tidak ditemukan atau sudah tidak tersedia");
  return { priceIdr: pkg.sellingPrice.sellingPriceIdr, locationCodes: pkg.locationCodes };
}

const toCheckoutVoucher = (
  v: VoucherRecord,
  priceIdr: number,
  blockedReason: string | null,
): CheckoutVoucher => ({
  code: v.code,
  title: v.title,
  description: v.description,
  valueLabel: voucherValueLabel(v),
  minSpendIdr: v.minSpendIdr,
  endsAt: v.endsAt,
  discountIdr: computeVoucherDiscount(v, priceIdr),
  blockedReason,
});

/**
 * Vouchers the checkout can offer for one package, usable ones first, best discount first. Only
 * listed vouchers: a hidden code is accepted by `checkVoucherHandler`, never shown. Blocked ones
 * come back with the reason, so the customer sees why instead of a missing card.
 */
export async function listCheckoutVouchersHandler({
  data,
}: {
  data: { packageCode: string; product: VoucherProduct };
}): Promise<{ priceIdr: number; vouchers: CheckoutVoucher[] }> {
  const [{ priceIdr, locationCodes }, member] = await Promise.all([
    packageForVoucher(data.packageCode),
    optionalMember(),
  ]);
  const { rows } = await pool.query<VoucherRow>(
    `select * from public.vouchers
      where active and listed and $1 = any(products) and (ends_at is null or ends_at > now())
      order by created_at desc limit 50`,
    [data.product],
  );
  const key = member ? customerKey(member, null) : null;
  const vouchers: CheckoutVoucher[] = [];
  for (const row of rows) {
    const v = toRecord(row);
    const usage = await usageFor(db, v.id, key);
    const reason = voucherIneligibleReason(v, {
      product: data.product,
      priceIdr,
      locationCodes,
      isMember: Boolean(member),
      usage,
    });
    vouchers.push(toCheckoutVoucher(v, priceIdr, reason));
  }
  vouchers.sort(
    (a, b) =>
      Number(Boolean(a.blockedReason)) - Number(Boolean(b.blockedReason)) ||
      b.discountIdr - a.discountIdr,
  );
  return { priceIdr, vouchers };
}

/** Applies a typed code (listed or hidden) to a package and says what it would take off. */
export async function checkVoucherHandler({
  data,
}: {
  data: { code: string; packageCode: string; product: VoucherProduct; email?: string };
}): Promise<{ ok: true; voucher: CheckoutVoucher } | { ok: false; message: string }> {
  const code = normalizeVoucherCode(data.code);
  const [{ priceIdr, locationCodes }, member] = await Promise.all([
    packageForVoucher(data.packageCode),
    optionalMember(),
  ]);
  const { rows } = await pool.query<VoucherRow>(
    "select * from public.vouchers where upper(code) = $1 limit 1",
    [code],
  );
  if (!rows[0]) return { ok: false, message: "Kode voucher tidak ditemukan." };
  const v = toRecord(rows[0]);
  const usage = await usageFor(
    db,
    v.id,
    member || data.email ? customerKey(member, data.email ?? null) : null,
  );
  const reason = voucherIneligibleReason(v, {
    product: data.product,
    priceIdr,
    locationCodes,
    isMember: Boolean(member),
    usage,
  });
  if (reason) return { ok: false, message: reason };
  return { ok: true, voucher: toCheckoutVoucher(v, priceIdr, null) };
}

/**
 * Authoritative redemption, inside the order's own transaction. The voucher row is locked so two
 * checkouts cannot both take the last use; any failure throws a customer-safe message and the
 * order is not created.
 */
export async function redeemVoucherInTx(
  tx: Executor,
  input: {
    code: string;
    product: VoucherProduct;
    orderId: string;
    priceIdr: number;
    locationCodes: string[];
    customer: { id: string } | null;
    email: string | null;
  },
): Promise<{ code: string; discountIdr: number }> {
  const code = normalizeVoucherCode(input.code);
  const { rows } = await tx.execute(
    sql`select * from public.vouchers where upper(code) = ${code} for update`,
  );
  const row = rows[0] as VoucherRow | undefined;
  if (!row) throw new Error("Kode voucher tidak ditemukan.");
  const v = toRecord(row);
  const key = customerKey(input.customer, input.email);
  const usage = await usageFor(tx, v.id, key);
  const reason = voucherIneligibleReason(v, {
    product: input.product,
    priceIdr: input.priceIdr,
    locationCodes: input.locationCodes,
    isMember: Boolean(input.customer),
    usage,
  });
  if (reason) throw new Error(reason);
  const discountIdr = computeVoucherDiscount(v, input.priceIdr);
  await tx.execute(sql`
    insert into public.voucher_redemptions (voucher_id, product, order_id, customer_key, discount_idr)
    values (${v.id}::uuid, ${input.product}, ${input.orderId}::uuid, ${key}, ${discountIdr})`);
  return { code: v.code, discountIdr };
}

/* ───────────────────────────── Admin ───────────────────────────── */

export async function getAdminVouchersHandler() {
  await requireAdmin();
  const { rows } = await pool.query<VoucherRow & { uses: number; discount_total: string }>(
    `select v.*, coalesce(u.uses, 0)::int as uses, coalesce(u.discount_total, 0)::bigint as discount_total
       from public.vouchers v
       left join lateral (
         select count(*) as uses, sum(r.discount_idr) as discount_total
           from public.voucher_redemptions r
           join public.customer_orders o on o.id = r.order_id
          where r.voucher_id = v.id and o.status not in ('CANCELLED','EXPIRED','REFUNDED')
       ) u on true
      order by v.active desc, v.created_at desc limit 300`,
  );
  return {
    vouchers: rows.map((r) => ({
      ...toRecord(r),
      uses: r.uses,
      discountTotalIdr: Number(r.discount_total),
    })),
  };
}

export async function saveAdminVoucherHandler({ data }: { data: unknown }) {
  await requireAdmin();
  const input = voucherInputSchema.parse(data);
  const actor = await getAdminEmailHandler();
  if (!actor) throw new Error("Sesi admin tidak ditemukan.");
  const client = await pool.connect();
  try {
    await client.query("begin");
    const before = input.id
      ? (await client.query("select * from public.vouchers where id = $1 for update", [input.id]))
          .rows[0]
      : null;
    if (input.id && !before) throw new Error("Voucher tidak ditemukan.");
    const dup = await client.query(
      "select 1 from public.vouchers where upper(code) = $1 and ($2::uuid is null or id <> $2::uuid)",
      [input.code, input.id ?? null],
    );
    if (dup.rows[0]) throw new Error("Kode voucher sudah dipakai voucher lain.");
    const id = input.id ?? randomUUID();
    const values = [
      id,
      input.code,
      input.title,
      input.description,
      input.kind,
      input.value,
      input.maxDiscountIdr,
      input.minSpendIdr,
      input.products,
      input.membersOnly,
      input.listed,
      input.active,
      input.startsAt,
      input.endsAt,
      input.usageLimit,
      input.perCustomerLimit,
      input.internationalOnly,
    ];
    if (before) {
      await client.query(
        `update public.vouchers set code=$2, title=$3, description=$4, kind=$5, value=$6,
           max_discount_idr=$7, min_spend_idr=$8, products=$9, members_only=$10, listed=$11,
           active=$12, starts_at=$13, ends_at=$14, usage_limit=$15, per_customer_limit=$16,
           international_only=$17,
           updated_at=now() where id=$1`,
        values,
      );
    } else {
      await client.query(
        `insert into public.vouchers (id, code, title, description, kind, value, max_discount_idr,
           min_spend_idr, products, members_only, listed, active, starts_at, ends_at, usage_limit,
           per_customer_limit, international_only, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [...values, actor],
      );
    }
    const { reason: _reason, ...after } = input;
    await recordAdminAction(
      {
        actor,
        action: before ? "voucher.update" : "voucher.create",
        entityType: "voucher",
        entityId: id,
        reason: input.reason,
        before: before ?? null,
        after,
      },
      client,
    );
    await client.query("commit");
    return { id };
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
