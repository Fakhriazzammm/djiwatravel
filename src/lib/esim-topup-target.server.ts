import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { listEsimAccessTopupPackagesServer, queryEsimAccessProfilesServer } from "./esim-access";
import {
  isRecommendablePackage,
  normalizeEsimAccessPackage,
  type ResellerCatalogPackage,
} from "./esim-access-catalog";
import { topupCoverageMatches } from "./esim-topup";
import { getResellerCatalog } from "./reseller-catalog-cache";

export type TopupTarget = {
  originOrderId: string;
  locationCodes: string[];
  packages: ResellerCatalogPackage[];
};

/** eSIM Access accepts a top-up only while the eSIM is new, in use or out of data. */
const TOPUPABLE_ESIM_ACCESS_STATES = new Set(["GOT_RESOURCE", "IN_USE", "USED_UP"]);

/**
 * The eSIM we issued under this ICCID and what can still be added to it. `null` covers an unknown
 * number, an IAK eSIM (no top-up API) and an eSIM past topping up: the caller gets one answer.
 */
export async function resolveTopupTarget(iccid: string): Promise<TopupTarget | null> {
  const found = await db.execute(sql`
    select o.id, p.provider, p.provider_order_no, i.package_snapshot
      from public.esim_profiles k
      join public.esim_provisioning_orders p on p.id = k.provisioning_order_id
      join public.customer_orders o on o.id = p.order_id
      join public.customer_order_items i on i.order_id = o.id
     where k.iccid = ${iccid} and o.topup_for_order_id is null
       and o.status in ('READY','INSTALLED') and p.provider in ('firsty','esimaccess')
       and p.provider_order_no is not null
     order by k.created_at desc limit 1`);
  const row = found.rows[0] as
    | {
        id: string;
        provider: string;
        provider_order_no: string;
        package_snapshot: { locationCodes?: unknown } | null;
      }
    | undefined;
  if (!row) return null;
  const codes = row.package_snapshot?.locationCodes;
  const locationCodes = Array.isArray(codes)
    ? codes.filter((code): code is string => typeof code === "string")
    : [];

  let packages: ResellerCatalogPackage[];
  if (row.provider === "firsty") {
    packages = (await getResellerCatalog()).packages.filter(
      (pkg) => pkg.provider === "firsty" && topupCoverageMatches(locationCodes, pkg.locationCodes),
    );
  } else {
    const profile = (await queryEsimAccessProfilesServer({ orderNo: row.provider_order_no })) as {
      obj?: { esimList?: Array<{ iccid?: string; esimStatus?: string }> };
    };
    const status = profile.obj?.esimList?.find((esim) => esim.iccid === iccid)?.esimStatus;
    if (!status || !TOPUPABLE_ESIM_ACCESS_STATES.has(status)) return null;
    packages = (await listEsimAccessTopupPackagesServer(iccid))
      // Day-pass reloads (type 3) also need a day count we do not sell yet.
      .filter((pkg) => pkg["supportTopUpType"] !== 3)
      .map(normalizeEsimAccessPackage)
      .filter(isRecommendablePackage);
  }
  if (packages.length === 0) return null;
  packages.sort((a, b) => a.sellingPrice.sellingPriceIdr - b.sellingPrice.sellingPriceIdr);
  return { originOrderId: row.id, locationCodes, packages };
}

/** Order-time gate: the package must be one this very eSIM accepts right now. */
export async function requireTopupPackage(iccid: string, packageCode: string) {
  const target = await resolveTopupTarget(iccid);
  const pkg = target?.packages.find((item) => item.packageCode === packageCode);
  if (!target || !pkg) throw new Error("Paket isi ulang ini tidak tersedia untuk eSIM tersebut.");
  return { originOrderId: target.originOrderId, pkg };
}
