import { sql } from "drizzle-orm";
import { fetchFirstyEsim, firstyEsimToProfileRecord } from "./firsty-order";
import { db } from "@/db/client.server";
import { queryEsimAccessProfilesServer } from "./esim-access";
import { fetchIakOrder, isRealIccid } from "./iak";
import { iakOrderToProfileRecord } from "./esim-provider";
import { protectProviderProfile } from "./esim-profile-protection";
import { mapProviderStatus } from "./esim-access-webhooks";
import { CODE_USED, SUPERSEDED, deriveProfileState } from "./esim-profile-state";

/**
 * eSIM Access only hands profiles and usage over through its own webhook, and that webhook has never
 * been registered on this deployment (`provider_webhook_events` stays empty), so a paid order sat on
 * PROVISIONING forever and the customer never saw a QR code. Pull from the query endpoint instead:
 * it returns the ICCID, the `ac` LPA string, the profile status, the activation expiry and the data
 * usage, which is everything the install flow and the order page need.
 */

type ProviderRecord = Record<string, unknown>;

/** The provider nests the list under an unknown key, so take the first array of records it returns. */
export function firstProviderRecordList(payload: unknown): ProviderRecord[] {
  const root =
    (payload as { obj?: unknown; data?: unknown } | null)?.obj ??
    (payload as { data?: unknown } | null)?.data ??
    payload;
  if (!root || typeof root !== "object") return [];
  for (const value of Object.values(root as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      return value.filter(
        (item): item is ProviderRecord => Boolean(item) && typeof item === "object",
      );
    }
  }
  return [];
}

function firstString(record: ProviderRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function firstNumber(record: ProviderRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value)))
      return Number(value);
  }
  return undefined;
}

/** Provider timestamps arrive as "2027-04-10T10:58:23+0000", which Date.parse reads fine. */
export function providerTimestamp(value: string | undefined): string | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

/**
 * The non-secret provider metadata persisted alongside a profile. It keeps the order/transaction
 * identifiers needed to line the profile up with the provider again and never an activation code.
 */
export function buildProviderProfilePayload(input: {
  provider: string;
  orderNo: string;
  esimTranNo?: string | null | undefined;
  status: string;
  refId?: string | null | undefined;
  trId?: string | null | undefined;
  iccidSource?: string | null | undefined;
}): Record<string, unknown> {
  return {
    source: "provider_query",
    provider: input.provider,
    orderNo: input.orderNo,
    esimTranNo: input.esimTranNo ?? null,
    status: input.status,
    ...(input.refId ? { refId: input.refId } : {}),
    ...(input.trId ? { trId: input.trId } : {}),
    ...(input.iccidSource ? { iccidSource: input.iccidSource } : {}),
  };
}

/**
 * The first IAK sync had no ICCID, so it keyed the profile by a synthetic `IAK-<refId>`. Once the
 * provider exposes the real `sn`, the sync folds that placeholder row into the real ICCID *in place*
 * instead of inserting a second profile. The plan is null — a no-op — when the synthetic row is
 * already gone (so a second sync cannot move it twice) or when another row already owns the real ICCID,
 * because `esim_profiles.iccid` is unique and a clash must never be attempted.
 */
export function planIakOrderIccidMigration(input: {
  provider?: string | null;
  iccid?: string | null;
  providerRefId?: string | null;
  syntheticRowExists?: boolean;
  realIccidTakenByAnother?: boolean;
}): { from: string; to: string } | null {
  if (String(input.provider ?? "").toLowerCase() !== "iak") return null;
  const refId = String(input.providerRefId ?? "").trim();
  const real = String(input.iccid ?? "").trim();
  const from = `IAK-${refId}`;
  if (!refId || !isRealIccid(real) || real === from) return null;
  if (!input.syntheticRowExists || input.realIccidTakenByAnother) return null;
  return { from, to: real };
}

/**
 * The `installable` a profile row carries follows the honest state (T2), never merely "a QR exists".
 * Once a profile is retired (superseded) or its activation code is consumed, a later provider read
 * must never make it installable again — the same reason the upsert refuses to rewrite such rows.
 */
export function profileInstallable(hasQr: boolean, state: string): boolean {
  return hasQr && state !== SUPERSEDED && state !== CODE_USED;
}

/**
 * The `on conflict` guard for a consumed or installed profile: same provider transaction
 * (`provider_ref_id`, `is not distinct from` so a same-but-null old ref still matches) already in a
 * terminal state. When it holds, the activation code, QR payload, status and installable flag are
 * kept instead of being replaced by a late provider read that would resurrect a spent code.
 */
export const FROZEN_PROFILE_GUARD = sql.raw(
  `public.esim_profiles.profile_status in ('CODE_USED', 'INSTALLED_REPORTED') and public.esim_profiles.provider_ref_id is not distinct from excluded.provider_ref_id`,
);

/**
 * `force` is for the scheduled sync, which must refresh status/usage/expiry on every run. The order
 * page keeps the cheap path: once an installable profile exists it is served from our own database.
 */
export async function refreshTravelOrderProvisioning(
  orderId: string,
  options: { force?: boolean } = {},
): Promise<{ status: string; installable: boolean }> {
  const provisioningRows = await db.execute(
    sql`select id, provider, provider_order_no from public.esim_provisioning_orders where order_id = ${orderId}::uuid limit 1`,
  );
  const provisioning = provisioningRows.rows[0] as
    { id?: string; provider?: string | null; provider_order_no?: string | null } | undefined;
  const provider =
    provisioning?.provider === "iak" ||
    provisioning?.provider === "firsty"
      ? provisioning.provider
      : "esimaccess";
  const provisioningOrderId = String(provisioning?.id ?? "");
  // Only the ref_id this order is currently running with. Never re-derive it from the transaction
  // history: after a re-issue the old ref_id is retired, and following it here would overwrite the
  // new profile with the superseded order's data.
  const providerOrderNo = String(provisioning?.provider_order_no ?? "");
  if (!provisioningOrderId || !providerOrderNo)
    return { status: "NO_PROVIDER_ORDER", installable: false };

  // A retired profile keeps its old ICCID row; it must never count as an installable profile again.
  const installed = await db.execute(
    sql`select id from public.esim_profiles where provisioning_order_id = ${provisioningOrderId}::uuid and installable = true and superseded_at is null limit 1`,
  );
  const alreadyInstallable = installed.rows.length > 0;
  if (alreadyInstallable && !options.force) return { status: "READY", installable: true };

  let records: ProviderRecord[];
  if (provider === "iak") {
    const order = await fetchIakOrder(providerOrderNo);
    if (order.status === "failed" && !order.notFound) {
      // IAK refused or refunded the order: let the normal failure path (and a retry, which gets a
      // fresh ref_id) take over instead of polling a dead order forever.
      await db.execute(
        sql`update public.esim_provisioning_orders set status = 'FAILED', provider_status = 'FAILED', last_provisioning_error = ${`iak_order_failed:${order.message}`.slice(0, 500)}, updated_at = now() where id = ${provisioningOrderId}::uuid and status <> 'READY'`,
      );
      await db.execute(
        sql`update public.customer_orders set status = 'PROVISIONING_FAILED', updated_at = now() where id = ${orderId}::uuid and status = 'PROVISIONING'`,
      );
      return { status: "FAILED", installable: alreadyInstallable };
    }
    const record = iakOrderToProfileRecord(order);
    records = record ? [record] : [];
  } else if (provider === "firsty") {
    // Always re-read from Firsty: webhooks only say that something changed.
    records = [firstyEsimToProfileRecord(await fetchFirstyEsim(providerOrderNo))];
  } else {
    records = firstProviderRecordList(await queryEsimAccessProfilesServer({ orderNo: providerOrderNo }));
  }
  if (records.length === 0)
    return { status: alreadyInstallable ? "READY" : "PENDING", installable: alreadyInstallable };

  let installable = alreadyInstallable;
  let providerStatus: string | undefined;
  let expiresAtIso: string | null = null;
  for (const record of records) {
    const iccid = firstString(record, ["iccid", "ICCID"]);
    // The provider answers `ac` with a complete "LPA:1$smdp$code" string, so it doubles as the QR payload.
    const activationCode = firstString(record, ["ac", "activationCode", "qrCode"]);
    providerStatus = firstString(record, ["esimStatus", "smdpStatus"]) ?? providerStatus;
    const recordExpiresAt = providerTimestamp(
      firstString(record, ["expiredTime", "expirationTime", "expiresAt", "expires_at"]),
    );
    expiresAtIso = recordExpiresAt ?? expiresAtIso;
    const providerRefId = firstString(record, ["providerRefId"]);
    const providerTrId = firstString(record, ["providerTrId"]);
    const iccidSource = firstString(record, ["iccidSource"]);
    if (!iccid || !activationCode) continue;
    // A real `sn` replaces the synthetic `IAK-<refId>` the first sync had to invent, but only
    // while that placeholder still owns the ICCID; anything else would hit the global unique
    // constraint. On every later run the synthetic row is gone, so this is a no-op.
    if (provider === "iak" && providerRefId && isRealIccid(iccid)) {
      const synthetic = `IAK-${providerRefId}`;
      const migration = await db.execute(sql`
        select
          exists(select 1 from public.esim_profiles where provisioning_order_id = ${provisioningOrderId}::uuid and iccid = ${synthetic} and superseded_at is null) as synthetic_row_exists,
          exists(select 1 from public.esim_profiles where iccid = ${iccid}) as real_iccid_taken
      `);
      const facts = migration.rows[0] as
        { synthetic_row_exists?: boolean; real_iccid_taken?: boolean } | undefined;
      const plan = planIakOrderIccidMigration({
        provider,
        iccid,
        providerRefId,
        syntheticRowExists: Boolean(facts?.synthetic_row_exists),
        realIccidTakenByAnother: Boolean(facts?.real_iccid_taken),
      });
      if (plan) {
        // A superseded placeholder is retired history; relabelling it would revive it, so skip it.
        await db.execute(sql`update public.esim_profiles
          set iccid = ${plan.to}, provider_ref_id = ${providerRefId}, updated_at = now()
          where provisioning_order_id = ${provisioningOrderId}::uuid
            and iccid = ${plan.from}
            and superseded_at is null
            and not exists (select 1 from public.esim_profiles p2 where p2.iccid = ${plan.to})`);
      }
    }
    const protectedProfile = protectProviderProfile(provisioningOrderId, record);
    const profileStatus = mapProviderStatus(protectedProfile.status);
    // The honest state (T2) decides installability: a QR alone is not enough once the code is spent.
    const honestState = deriveProfileState({
      profileStatus,
      installable: Boolean(protectedProfile.qrPayloadEncrypted),
      expiresAt: protectedProfile.expiresAt ?? recordExpiresAt ?? null,
    });
    const profileInstallableNow = profileInstallable(
      Boolean(protectedProfile.qrPayloadEncrypted),
      honestState,
    );
    const providerPayload = buildProviderProfilePayload({
      provider,
      orderNo: providerOrderNo,
      esimTranNo: protectedProfile.esimTranNo,
      status: protectedProfile.status,
      refId: providerRefId,
      trId: providerTrId,
      iccidSource,
    });
    // Guarded upsert: a superseded row is never touched, and a same-ref consumed/installed profile
    // keeps its activation secrets instead of being turned back into a fresh, installable QR.
    await db.execute(sql`insert into public.esim_profiles(provisioning_order_id, iccid, provider_ref_id, esim_tran_no, smdp_address, activation_code_encrypted, qr_payload_encrypted, profile_status, installable, activated_at, expires_at, provider_payload, updated_at)
      values (${provisioningOrderId}::uuid, ${protectedProfile.iccid}, ${providerRefId ?? null}, ${protectedProfile.esimTranNo ?? null}, ${protectedProfile.smdpAddress ?? null}, ${protectedProfile.activationCodeEncrypted ?? null}, ${protectedProfile.qrPayloadEncrypted ?? null}, ${profileStatus}, ${profileInstallableNow}, ${protectedProfile.activatedAt ?? null}::timestamptz, ${protectedProfile.expiresAt ?? recordExpiresAt}::timestamptz, ${JSON.stringify(providerPayload)}::jsonb, now())
      on conflict (iccid) do update set provider_ref_id = coalesce(excluded.provider_ref_id, public.esim_profiles.provider_ref_id), esim_tran_no = coalesce(excluded.esim_tran_no, public.esim_profiles.esim_tran_no), smdp_address = coalesce(excluded.smdp_address, public.esim_profiles.smdp_address), activation_code_encrypted = case when ${FROZEN_PROFILE_GUARD} then public.esim_profiles.activation_code_encrypted else excluded.activation_code_encrypted end, qr_payload_encrypted = case when ${FROZEN_PROFILE_GUARD} then public.esim_profiles.qr_payload_encrypted else excluded.qr_payload_encrypted end, profile_status = case when ${FROZEN_PROFILE_GUARD} then public.esim_profiles.profile_status else excluded.profile_status end, installable = case when ${FROZEN_PROFILE_GUARD} then public.esim_profiles.installable else excluded.installable end, activated_at = coalesce(excluded.activated_at, public.esim_profiles.activated_at), expires_at = coalesce(excluded.expires_at, public.esim_profiles.expires_at), provider_payload = excluded.provider_payload, updated_at = now()
      where public.esim_profiles.superseded_at is null`);
    if (profileInstallableNow) installable = true;
  }

  if (providerStatus) {
    await db.execute(
      sql`update public.esim_provisioning_orders set provider_status = ${providerStatus}, updated_at = now() where id = ${provisioningOrderId}::uuid`,
    );
  }
  const usageRecord =
    records.find((record) => firstNumber(record, ["totalVolume"]) !== undefined) ??
    records[0] ??
    {};
  const totalVolume = firstNumber(usageRecord, ["totalVolume"]) ?? null;
  const orderUsage = firstNumber(usageRecord, ["orderUsage"]) ?? null;
  const remain =
    firstNumber(usageRecord, ["remain"]) ??
    (totalVolume !== null && orderUsage !== null ? Math.max(totalVolume - orderUsage, 0) : null);
  // A synthetic receipt records usage/validity where the provider webhook would have written it.
  const syncId = `sync:${providerOrderNo}:${new Date().toISOString().slice(0, 13)}`;
  await db.execute(sql`insert into public.provider_webhook_events(
      provider, notify_id, notify_type, event_fingerprint, payload, processed_at, synced_at,
      data_usage_total_volume, data_usage_order_usage, data_usage_remain,
      validity_usage_total_duration, validity_usage_expired_time
    ) values (
      ${provider}, ${syncId}, 'DATA_USAGE', ${syncId}, ${JSON.stringify({ source: "provider_query", orderNo: providerOrderNo, providerStatus: providerStatus ?? null })}::jsonb, now(), now(),
      ${totalVolume}, ${orderUsage}, ${remain},
      ${firstNumber(usageRecord, ["totalDuration"]) ?? null}, ${expiresAtIso}::timestamptz
    ) on conflict do nothing`);

  // The device already installed the profile: the order is in use, not waiting for an install.
  // The spent code correctly stays hidden, so this must not depend on a QR existing.
  if (providerStatus === "INSTALLED_REPORTED" || providerStatus === "ENABLED") {
    await db.execute(
      sql`update public.customer_orders set status = 'INSTALLED', updated_at = now() where id = ${orderId}::uuid and status in ('READY','PROVISIONING','PAYMENT_CONFIRMED')`,
    );
    return { status: "INSTALLED", installable };
  }
  if (!installable) return { status: "PENDING", installable: false };
  await db.execute(
    sql`update public.esim_provisioning_orders set status = 'READY', last_provisioning_error = null, updated_at = now() where id = ${provisioningOrderId}::uuid and status in ('PROVISIONING','PENDING')`,
  );
  const becameReady = await db.execute(
    sql`update public.customer_orders set status = 'READY', preorder_status = case when fulfillment_mode = 'preorder' then 'fulfilled' else null end, esim_activation_expires_at = coalesce(esim_activation_expires_at, ${expiresAtIso}::timestamptz, (select expires_at from public.esim_profiles where provisioning_order_id = ${provisioningOrderId}::uuid and installable = true and superseded_at is null order by created_at desc limit 1)), updated_at = now() where id = ${orderId}::uuid and status in ('PROVISIONING','PAYMENT_CONFIRMED','PROVISIONING_FAILED') returning id, customer_auth_subject, fulfillment_mode`,
  );
  const readyRow = becameReady.rows[0] as
    { customer_auth_subject?: string | null; fulfillment_mode?: string } | undefined;
  if (readyRow?.customer_auth_subject) {
    if (readyRow.fulfillment_mode === "preorder") {
      void import("./preorder-notifications.server")
        .then(({ notifyPreorderOrder }) => notifyPreorderOrder(orderId, "ready"))
        .catch((error) =>
          console.warn(
            "[travel] preorder ready notification skipped",
            error instanceof Error ? error.message : "",
          ),
        );
    } else {
      // Best effort and idempotent per order: a push failure must never undo or delay provisioning.
      void import("./push.server")
        .then(({ createCustomerNotification }) =>
          createCustomerNotification({
            subject: readyRow.customer_auth_subject!,
            orderId,
            type: "esim_ready",
            title: "eSIM kamu siap! ✨",
            body: "eSIM sudah bisa dipasang. Buka Djiwa Travel untuk lihat QR code dan panduan.",
            href: `/my-esim/${orderId}`,
            eventKey: `esim_ready:${orderId}`,
            source: "provisioning",
          }),
        )
        .catch((error) =>
          console.warn(
            "[travel] ready notification skipped",
            error instanceof Error ? error.message : "",
          ),
        );
    }
  } else if (readyRow?.fulfillment_mode === "preorder") {
    void import("./preorder-notifications.server")
      .then(({ notifyPreorderOrder }) => notifyPreorderOrder(orderId, "ready"))
      .catch(() => undefined);
  }
  if (readyRow && readyRow.fulfillment_mode !== "preorder") {
    // Idempotent per order and best effort: a mail failure must never undo provisioning.
    void import("./preorder-notifications.server")
      .then(({ queueEsimReadyEmail }) => queueEsimReadyEmail(orderId))
      .catch((error) =>
        console.warn("[travel] ready email skipped", error instanceof Error ? error.message : ""),
      );
  }
  // The activation window is provider truth, so keep it on every run — an order that is already
  // READY is skipped by the transition above and would otherwise never learn its expiry.
  if (expiresAtIso) {
    await db.execute(
      sql`update public.customer_orders set esim_activation_expires_at = ${expiresAtIso}::timestamptz, updated_at = now() where id = ${orderId}::uuid and (esim_activation_expires_at is null or esim_activation_expires_at <> ${expiresAtIso}::timestamptz)`,
    );
  }
  return { status: "READY", installable: true };
}

/** Orders whose provider state should stay in sync even though the provider webhook never arrives. */
export async function activeProvisioningOrderIds(limit = 50): Promise<string[]> {
  const rows = await db.execute(sql`select o.id from public.customer_orders o
    join public.esim_provisioning_orders p on p.order_id = o.id
    where o.status in ('PROVISIONING','READY','INSTALLED','PROVISIONING_FAILED')
      and p.provider_order_no is not null
    order by o.updated_at desc
    limit ${limit}`);
  return (rows.rows as Array<{ id?: string }>).map((row) => String(row.id ?? "")).filter(Boolean);
}
