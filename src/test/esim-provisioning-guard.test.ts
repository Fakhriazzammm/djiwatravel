/**
 * T4 / PLAN-2026-12-20-001 — the sync must never revive a retired (superseded) or consumed eSIM
 * profile from late provider data for the same order.
 *
 * The DB is mocked: a small router keys off the SQL the production code emits, and simulates the
 * one lookup that decides the fast path (an installable-but-superseded row must not count). The
 * guard clauses on the `on conflict` upsert are asserted from the compiled SQL, because no Postgres
 * is available in this suite (the optional `TEST_DATABASE_URL` integration path is separate).
 */
import { readFileSync } from "node:fs";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
const fetchIakOrder = vi.hoisted(() => vi.fn());
const queryEsimAccessProfilesServer = vi.hoisted(() => vi.fn());

vi.mock("@/db/client.server", () => ({ db: { execute } }));
vi.mock("../lib/iak", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/iak")>()),
  fetchIakOrder,
}));
vi.mock("../lib/esim-access", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/esim-access")>()),
  queryEsimAccessProfilesServer,
}));

import {
  profileInstallable,
  refreshTravelOrderProvisioning,
} from "../lib/esim-provisioning-refresh.server";

const ORDER_ID = "22222222-2222-4222-8222-222222222222";
const PROVISIONING_ID = "11111111-1111-4111-8111-111111111111";
const KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const IAK_SUCCESS = {
  refId: "ref-1",
  status: "success" as const,
  notFound: false,
  message: "",
  activationCode: "LPA:1$smdp.example$ABC123",
  serialNumber: "890123456789012345",
  transactionId: "tr-1",
  priceIdr: null,
};

type Call = { sql: string; params: unknown[] };

function compile(arg: unknown): Call {
  const query = new PgDialect().sqlToQuery(arg as never);
  return { sql: query.sql, params: query.params as unknown[] };
}

/**
 * Minimal `db.execute` stand-in. It records every compiled statement, answers the provisioning
 * lookup, and — only for the installable-profile lookup — returns a retired row *unless* the query
 * filtered `superseded_at is null`, exactly as Postgres would.
 */
function installFakeDb(
  input: {
    provider?: string;
    providerOrderNo?: string;
    supersededInstallable?: boolean;
  } = {},
) {
  const calls: Call[] = [];
  execute.mockImplementation(async (arg: unknown) => {
    const call = compile(arg);
    calls.push(call);
    const line = call.sql;
    if (line.includes("from public.esim_provisioning_orders where order_id =")) {
      return {
        rows: [
          {
            id: PROVISIONING_ID,
            provider: input.provider ?? "iak",
            provider_order_no: input.providerOrderNo ?? "ref-1",
          },
        ],
      };
    }
    if (
      line.includes("select id from public.esim_profiles") &&
      line.includes("installable = true")
    ) {
      const filtered = line.includes("superseded_at is null");
      return {
        rows: input.supersededInstallable && !filtered ? [{ id: "profile-retired" }] : [],
      };
    }
    if (line.includes("synthetic_row_exists")) {
      return { rows: [{ synthetic_row_exists: false, real_iccid_taken: false }] };
    }
    return { rows: [] };
  });
  return calls;
}

const upsertOf = (calls: Call[]) =>
  calls.find((call) => call.sql.includes("insert into public.esim_profiles"));

beforeEach(() => {
  execute.mockReset();
  fetchIakOrder.mockReset();
  queryEsimAccessProfilesServer.mockReset();
  process.env["ESIM_PROFILE_ENCRYPTION_KEY"] = KEY;
});

describe("profileInstallable follows the honest state", () => {
  it("keeps a ready profile installable", () => {
    expect(profileInstallable(true, "READY_TO_INSTALL")).toBe(true);
    expect(profileInstallable(true, "INSTALLED_REPORTED")).toBe(true);
  });

  it("never re-installable a superseded or code-used profile", () => {
    expect(profileInstallable(true, "SUPERSEDED")).toBe(false);
    expect(profileInstallable(true, "CODE_USED")).toBe(false);
    expect(profileInstallable(false, "READY_TO_INSTALL")).toBe(false);
  });
});

describe("sync guard", () => {
  it("ignores a retired installable row and refreshes from the active ref", async () => {
    fetchIakOrder.mockResolvedValue(IAK_SUCCESS);
    const calls = installFakeDb({ supersededInstallable: true });

    const result = await refreshTravelOrderProvisioning(ORDER_ID);

    expect(fetchIakOrder).toHaveBeenCalledWith("ref-1");
    expect(
      calls.find((call) => call.sql.includes("select id from public.esim_profiles"))?.sql,
    ).toContain("superseded_at is null");
    expect(result).toEqual({ status: "READY", installable: true });
  });

  it("does not make a CODE_USED profile installable again", async () => {
    queryEsimAccessProfilesServer.mockResolvedValue({
      obj: {
        esimList: [
          {
            iccid: "890000000000000001",
            ac: "LPA:1$smdp.example$XYZ",
            esimStatus: "CODE_USED",
          },
        ],
      },
    });
    const calls = installFakeDb({ provider: "esimaccess", providerOrderNo: "order-1" });

    const result = await refreshTravelOrderProvisioning(ORDER_ID, { force: true });
    const upsert = upsertOf(calls)!;

    expect(upsert.params[7]).toBe("CODE_USED");
    expect(upsert.params[8]).toBe(false);
    expect(result).toEqual({ status: "PENDING", installable: false });
  });

  it("emits the superseded and consumed guards on the on-conflict update", async () => {
    fetchIakOrder.mockResolvedValue(IAK_SUCCESS);
    const calls = installFakeDb();

    await refreshTravelOrderProvisioning(ORDER_ID, { force: true });
    const upsert = upsertOf(calls)!;

    expect(upsert.sql).toMatch(/where public\.esim_profiles\.superseded_at is null/);
    expect(upsert.sql).toContain("profile_status in ('CODE_USED', 'INSTALLED_REPORTED')");
    expect(upsert.sql).toContain(
      "public.esim_profiles.provider_ref_id is not distinct from excluded.provider_ref_id",
    );
    expect(upsert.sql).toContain(
      "then public.esim_profiles.activation_code_encrypted else excluded.activation_code_encrypted end",
    );
    expect(upsert.sql).toContain(
      "then public.esim_profiles.qr_payload_encrypted else excluded.qr_payload_encrypted end",
    );
    expect(upsert.sql).toContain(
      "then public.esim_profiles.profile_status else excluded.profile_status end",
    );
    expect(upsert.sql).toContain(
      "then public.esim_profiles.installable else excluded.installable end",
    );
  });

  it("is idempotent on a repeated forced sync of the same ref", async () => {
    fetchIakOrder.mockResolvedValue(IAK_SUCCESS);
    const calls = installFakeDb();

    await refreshTravelOrderProvisioning(ORDER_ID, { force: true });
    await refreshTravelOrderProvisioning(ORDER_ID, { force: true });
    const upserts = calls.filter((call) => call.sql.includes("insert into public.esim_profiles"));

    expect(upserts).toHaveLength(2);
    expect(upserts[1]!.sql).toBe(upserts[0]!.sql);
    expect(upserts[1]!.params[1]).toBe("890123456789012345");
    expect(upserts[0]!.sql).toContain("on conflict (iccid) do update");
  });

  it("syncs only the active provider ref, so retired data is never revived", async () => {
    fetchIakOrder.mockResolvedValue({
      ...IAK_SUCCESS,
      refId: "ref-new",
      serialNumber: "890999999999999999",
    });
    const calls = installFakeDb({ providerOrderNo: "ref-new" });

    await refreshTravelOrderProvisioning(ORDER_ID, { force: true });
    const upsert = upsertOf(calls)!;

    expect(fetchIakOrder).toHaveBeenCalledTimes(1);
    expect(fetchIakOrder).toHaveBeenCalledWith("ref-new");
    expect(upsert.params[1]).toBe("890999999999999999");
    expect(upsert.params[2]).toBe("ref-new");
    expect(upsert.sql).toContain("where public.esim_profiles.superseded_at is null");
  });

  it("does not re-derive the running ref from the transaction history", () => {
    const source = readFileSync("src/lib/esim-provisioning-refresh.server.ts", "utf8");
    expect(source).not.toContain("findLatestIakOrder");
  });
});
