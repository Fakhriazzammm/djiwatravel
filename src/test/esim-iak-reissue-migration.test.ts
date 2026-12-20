/**
 * T1 / PLAN-2026-12-20-001 — migration 093 (`esim_profiles` supersede + install telemetry +
 * re-issue queue) must stay additive and idempotent.
 *
 * The read-only check always runs. The "apply twice against a real database" check is opt-in:
 *   TEST_DATABASE_URL=postgresql://tester@127.0.0.1:55432/t npx vitest run src/test/esim-iak-reissue-migration.test.ts
 */
import { existsSync, readFileSync } from "node:fs";
import pg from "pg";
import { describe, expect, it } from "vitest";

const MIGRATION = "migrations/093_esim_iak_reissue_telemetry.sql";
const BASE = "migrations/001_esim_reseller.sql";

/** Strip SQL line comments and block comments so only real statements remain. */
function statementsOf(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n");
}

describe("migration 093 contract (static)", () => {
  it("exists", () => {
    expect(existsSync(MIGRATION)).toBe(true);
  });

  it("contains no destructive statement", () => {
    const sql = statementsOf(readFileSync(MIGRATION, "utf8"));
    expect(sql).not.toMatch(/\bdrop\b/i);
    expect(sql).not.toMatch(/\brename\b/i);
    expect(sql).not.toMatch(/\btruncate\b/i);
  });

  it("every schema statement is idempotent (if not exists)", () => {
    const statements = readFileSync(MIGRATION, "utf8")
      .split(";")
      .map((statement) => statement.replace(/--.*$/gm, "").trim())
      .filter(Boolean);
    const schemaStatements = statements.filter(
      (statement) =>
        /^create\s+(?:unique\s+)?(?:table|index)/i.test(statement) ||
        /^alter\s+table[\s\S]*\badd\s+column/i.test(statement),
    );
    expect(schemaStatements.length).toBeGreaterThan(0);
    for (const statement of schemaStatements) {
      expect(statement).toMatch(/if\s+not\s+exists/i);
    }
  });

  it("adds the supersede/ref columns to esim_profiles with a covering index", () => {
    const sql = readFileSync(MIGRATION, "utf8");
    expect(sql).toContain("add column if not exists provider_ref_id text");
    expect(sql).toContain("add column if not exists superseded_at timestamptz");
    expect(sql).toContain("add column if not exists superseded_by_profile_id uuid");
    expect(sql).toContain("references public.esim_profiles(id)");
    expect(sql).toContain("add column if not exists supersede_reason text");
    expect(sql).toMatch(
      /create index if not exists esim_profiles_provisioning_superseded_idx[\s\S]*provisioning_order_id,\s*superseded_at/,
    );
  });

  it("creates esim_install_events with FK, event check and (profile_id, created_at) index", () => {
    const sql = readFileSync(MIGRATION, "utf8");
    expect(sql).toContain("create table if not exists public.esim_install_events");
    expect(sql).toContain("profile_id uuid references public.esim_profiles(id)");
    expect(sql).toContain(
      "provisioning_order_id uuid references public.esim_provisioning_orders(id)",
    );
    expect(sql).toMatch(/customer_auth_subject text/);
    expect(sql).toMatch(/event text not null check \(event in \(/);
    expect(sql).toMatch(/meta jsonb not null default '\{\}'/);
    expect(sql).toMatch(
      /create index if not exists esim_install_events_profile_created_idx\s+on public.esim_install_events \(profile_id, created_at\)/,
    );
  });

  it("creates esim_reissue_requests with constrained requested_by/status and one open per order", () => {
    const sql = readFileSync(MIGRATION, "utf8");
    expect(sql).toContain("create table if not exists public.esim_reissue_requests");
    expect(sql).toMatch(
      /provisioning_order_id uuid not null references public.esim_provisioning_orders\(id\)/,
    );
    expect(sql).toMatch(
      /requested_by text not null check \(requested_by in \('customer', 'admin'\)\)/,
    );
    expect(sql).toMatch(
      /status text not null default 'open' check \(status in \('open', 'done', 'rejected'\)\)/,
    );
    expect(sql).toMatch(
      /create unique index if not exists esim_reissue_requests_one_open_per_order_idx\s+on public\.esim_reissue_requests \(provisioning_order_id\)\s+where status = 'open'/,
    );
  });
});

const url = process.env["TEST_DATABASE_URL"];

describe.skipIf(!url)("migration 093 applies twice on real Postgres", () => {
  it("creates the columns/tables once and a second apply is a no-op", async () => {
    const pool = new pg.Pool({ connectionString: url });
    try {
      // 001 already creates esim_profiles / esim_provisioning_orders on a scratch database.
      await pool.query(readFileSync(BASE, "utf8"));
      const sql = readFileSync(MIGRATION, "utf8");
      await pool.query(sql);
      await pool.query(sql); // second apply must not error

      const columns = await pool.query<{ column_name: string }>(
        `select column_name from information_schema.columns
           where table_schema = 'public' and table_name = 'esim_profiles'`,
      );
      const names = columns.rows.map((row) => row.column_name);
      expect(names).toEqual(
        expect.arrayContaining([
          "provider_ref_id",
          "superseded_at",
          "superseded_by_profile_id",
          "supersede_reason",
        ]),
      );

      const tables = await pool.query<{ table_name: string }>(
        `select table_name from information_schema.tables
           where table_schema = 'public'
             and table_name in ('esim_install_events', 'esim_reissue_requests')`,
      );
      expect(tables.rows.map((row) => row.table_name).sort()).toEqual([
        "esim_install_events",
        "esim_reissue_requests",
      ]);

      const indexes = await pool.query<{ indexname: string }>(
        `select indexname from pg_indexes
           where schemaname = 'public' and tablename = 'esim_reissue_requests'`,
      );
      expect(indexes.rows.map((row) => row.indexname)).toContain(
        "esim_reissue_requests_one_open_per_order_idx",
      );

      // Only one 'open' request per order may exist.
      const orderId = (
        await pool.query<{ id: string }>(
          `with o as (
             insert into public.customer_orders
               (public_order_code, status, subtotal_amount, markup_amount, total_amount, idempotency_key)
             values ('T1-MIG-ORDER', 'PROVISIONING', 0, 0, 0, 't1-migration-' || gen_random_uuid())
             returning id)
           insert into public.esim_provisioning_orders (order_id, provider_transaction_id)
           select id, 't1-migration-test' from o returning id`,
        )
      ).rows[0]!.id;
      await pool.query(
        `insert into public.esim_reissue_requests (provisioning_order_id, requested_by)
           values ($1, 'customer')`,
        [orderId],
      );
      await expect(
        pool.query(
          `insert into public.esim_reissue_requests (provisioning_order_id, requested_by)
             values ($1, 'admin')`,
          [orderId],
        ),
      ).rejects.toMatchObject({ code: "23505" });

      // The event check rejects unknown events.
      const profileId = (
        await pool.query<{ id: string }>(
          `insert into public.esim_profiles (provisioning_order_id, iccid, profile_status)
             values ($1, 'T1-MIGRATION-PROFILE', 'READY_TO_INSTALL') returning id`,
          [orderId],
        )
      ).rows[0]!.id;
      await expect(
        pool.query(
          `insert into public.esim_install_events (profile_id, provisioning_order_id, event)
             values ($1, $2, 'not_a_real_event')`,
          [profileId, orderId],
        ),
      ).rejects.toMatchObject({ code: "23514" });
    } finally {
      await pool.end();
    }
  });
});
