import { and, eq, sql } from "drizzle-orm";
import { esimProfiles, esimProvisioningOrders } from "../../drizzle/schema";

/**
 * The profile whose QR the order's owner sees. A used code still shows: people reinstall from it or
 * keep it as a reference. Only a profile the provider replaced (superseded) is hidden.
 */
export const ownerEsimProfile = and(
  eq(esimProfiles.provisioningOrderId, esimProvisioningOrders.id),
  sql`${esimProfiles}.superseded_at is null`,
);
