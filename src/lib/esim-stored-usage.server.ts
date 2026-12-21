import { sql } from "drizzle-orm";
import { isMissingTableError } from "./firsty-packages";
import { db } from "@/db/client.server";
import {
  normalizeStoredUsage,
  selectAuthorizedUsage,
  type EsimStoredUsage,
} from "./esim-stored-usage";

/**
 * Call only with provider order numbers obtained from an authenticated member read or a
 * validated guest-token read. No provider credential or order owner is accepted from the client.
 */
export async function readStoredUsageForOrders(
  orderNos: readonly (string | null | undefined)[],
): Promise<Map<string, EsimStoredUsage>> {
  const authorized = [...new Set(orderNos.filter((value): value is string => Boolean(value)))];
  if (!authorized.length) return new Map();
  const values = sql.join(
    authorized.map((value) => sql`${value}`),
    sql`, `,
  );
  const result = await db.execute(sql`
    select distinct on (coalesce(payload->>'orderNo', payload->'content'->>'orderNo'))
      coalesce(payload->>'orderNo', payload->'content'->>'orderNo') as provider_order_no,
      data_usage_total_volume as total_bytes,
      data_usage_order_usage as used_bytes,
      data_usage_remain as remaining_bytes,
      coalesce(provider_event_at, synced_at, processed_at) as measured_at
    from public.provider_webhook_events
    where provider in ('esimaccess') and notify_type = 'DATA_USAGE'
      and coalesce(payload->>'orderNo', payload->'content'->>'orderNo') in (${values})
      and (data_usage_order_usage is not null or (data_usage_total_volume is not null and data_usage_remain is not null))
    order by coalesce(payload->>'orderNo', payload->'content'->>'orderNo'),
      coalesce(provider_event_at, synced_at, processed_at) desc nulls last, id desc
  `);
  const rows = (
    result.rows as Array<{
      provider_order_no: string;
      total_bytes: unknown;
      used_bytes: unknown;
      remaining_bytes: unknown;
      measured_at: unknown;
    }>
  ).flatMap((row) => {
    const usage = normalizeStoredUsage({
      totalBytes: row.total_bytes,
      usedBytes: row.used_bytes,
      remainingBytes: row.remaining_bytes,
      measuredAt: row.measured_at,
    });
    return usage ? [{ providerOrderNo: row.provider_order_no, usage }] : [];
  });
  const merged = selectAuthorizedUsage(authorized, rows);
  const firstyNos = authorized.filter((no) => !merged.has(no) && no.includes(":"));
  for (const [no, usage] of await readFirstyUsage(firstyNos)) merged.set(no, usage);
  return merged;
}

const BYTES_PER_MB = 1024 * 1024;

/** Firsty usage is stored per package; an eSIM's usage is the sum over its packages that are not pending. */
async function readFirstyUsage(orderNos: readonly string[]): Promise<Map<string, EsimStoredUsage>> {
  const out = new Map<string, EsimStoredUsage>();
  if (!orderNos.length) return out;
  const values = sql.join(orderNos.map((no) => sql`${no}`), sql`, `);
  const result = await db
    .execute(sql`
    select p.provider_order_no,
           sum(u.used_mb) as used_mb,
           sum(k.allowance_mb) as allowance_mb,
           max(u.reading_at) as measured_at
      from public.esim_provisioning_orders p
      join public.firsty_packages k on k.provisioning_order_id = p.id
      join public.firsty_package_usage u on u.package_id = k.id
     where p.provider = 'firsty' and p.provider_order_no in (${values})
       and k.status in ('active', 'throttled', 'exhausted')
     group by p.provider_order_no`)
    .catch((error: unknown) => {
      if (isMissingTableError(error)) return { rows: [] };
      throw error;
    });
  for (const row of result.rows as Array<Record<string, unknown>>) {
    const usage = normalizeStoredUsage({
      totalBytes: Number(row["allowance_mb"]) * BYTES_PER_MB,
      usedBytes: Number(row["used_mb"]) * BYTES_PER_MB,
      remainingBytes: null,
      measuredAt: row["measured_at"],
    });
    if (usage) out.set(String(row["provider_order_no"]), usage);
  }
  return out;
}
