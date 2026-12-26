import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";

const TTL_MS = 15_000;
let memo: { at: number; codes: Set<string> } | null = null;

/** Package codes Admin has hidden from the storefront. Cached briefly; fails open (shows) on DB error. */
export async function getAdminHiddenPackages(): Promise<Set<string>> {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.codes;
  try {
    const result = await db.execute(
      sql`select package_code from public.esim_package_visibility where hidden`,
    );
    const codes = new Set(
      (result.rows as Array<{ package_code: string }>).map((row) => row.package_code),
    );
    memo = { at: Date.now(), codes };
    return codes;
  } catch (error) {
    console.warn("[travel] visibilitas paket tidak terbaca", {
      reason: error instanceof Error ? error.message.slice(0, 120) : "unknown",
    });
    return memo?.codes ?? new Set();
  }
}

export async function setAdminPackageHidden(input: {
  packageCode: string;
  hidden: boolean;
  actor: string;
}): Promise<void> {
  await db.execute(sql`
    insert into public.esim_package_visibility (package_code, hidden, updated_by, updated_at)
    values (${input.packageCode}, ${input.hidden}, ${input.actor}, now())
    on conflict (package_code) do update
      set hidden = excluded.hidden, updated_by = excluded.updated_by, updated_at = now()
  `);
  memo = null;
}

let subMemo: { at: number; codes: Set<string> } | null = null;

/** Package codes Admin has opened for "Langganan". Cached briefly; fails closed (not offered) on DB error. */
export async function getSubscribablePackages(): Promise<Set<string>> {
  if (subMemo && Date.now() - subMemo.at < TTL_MS) return subMemo.codes;
  try {
    const result = await db.execute(
      sql`select package_code from public.esim_package_visibility where subscribable`,
    );
    const codes = new Set(
      (result.rows as Array<{ package_code: string }>).map((row) => row.package_code),
    );
    subMemo = { at: Date.now(), codes };
    return codes;
  } catch {
    return subMemo?.codes ?? new Set();
  }
}

export async function setPackageSubscribable(input: {
  packageCode: string;
  subscribable: boolean;
  actor: string;
}): Promise<void> {
  await db.execute(sql`
    insert into public.esim_package_visibility (package_code, hidden, subscribable, updated_by, updated_at)
    values (${input.packageCode}, false, ${input.subscribable}, ${input.actor}, now())
    on conflict (package_code) do update
      set subscribable = excluded.subscribable, updated_by = excluded.updated_by, updated_at = now()
  `);
  subMemo = null;
}

/** Opens every given package for "Langganan" in one statement. Returns how many rows were touched. */
export async function setAllPackagesSubscribable(input: {
  packageCodes: string[];
  subscribable: boolean;
  actor: string;
}): Promise<number> {
  if (input.packageCodes.length === 0) return 0;
  const result = await db.execute(sql`
    insert into public.esim_package_visibility (package_code, hidden, subscribable, updated_by, updated_at)
    select code, false, ${input.subscribable}, ${input.actor}, now()
      from unnest(${input.packageCodes}::text[]) as code
    on conflict (package_code) do update
      set subscribable = excluded.subscribable, updated_by = excluded.updated_by, updated_at = now()
    returning package_code`);
  subMemo = null;
  return result.rows.length;
}
