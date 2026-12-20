/**
 * T1 / PLAN-2026-12-20-002 — migration 094 (`customer_orders` coarse device signature) must
 * stay additive and idempotent.
 *
 * The read-only check always runs. The "apply twice against a real database" check is opt-in:
 *   TEST_DATABASE_URL=postgresql://tester@127.0.0.1:55432/t npx vitest run src/test/customer-order-device-migration.test.ts
 */
import { existsSync, readFileSync } from "node:fs";
import pg from "pg";
import { describe, expect, it } from "vitest";

const MIGRATION = "migrations/094_customer_order_device_signature.sql";
const BASE = "migrations/001_esim_reseller.sql";

/** Strip SQL line comments and block comments so only real statements remain. */
function statementsOf(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n");
}

const COLUMNS = ["device_platform", "device_browser", "device_model"];

describe("migration 094 contract (static)", () => {
  it("exists", () => {
    expect(existsSync(MIGRATION)).toBe(true);
  });

  it("contains no destructive statement", () => {
    const sql = statementsOf(readFileSync(MIGRATION, "utf8"));
    expect(sql).not.toMatch(/\bdrop\b/i);
    expect(sql).not.toMatch(/\brename\b/i);
    expect(sql).not.toMatch(/\btruncate\b/i);
    expect(sql).not.toMatch(/\bdelete\b/i);
    expect(sql).not.toMatch(/\bupdate\b/i);
  });

  it("every add column is idempotent (if not exists)", () => {
    const statements = readFileSync(MIGRATION, "utf8")
      .split(";")
      .map((statement) => statement.replace(/--.*$/gm, "").trim())
      .filter(Boolean);
    const schemaStatements = statements.filter((statement) =>
      /^alter\s+table[\s\S]*\badd\s+column/i.test(statement),
    );
    expect(schemaStatements.length).toBeGreaterThan(0);
    for (const statement of schemaStatements) {
      expect(statement).toMatch(/if\s+not\s+exists/i);
    }
  });

  it("adds the three nullable device columns to customer_orders", () => {
    const sql = readFileSync(MIGRATION, "utf8");
    expect(sql).toContain("alter table public.customer_orders");
    for (const column of COLUMNS) {
      expect(sql).toContain(`add column if not exists ${column} text`);
    }
  });
});

const url = process.env["TEST_DATABASE_URL"];

describe.skipIf(!url)("migration 094 applies twice on real Postgres", () => {
  it("creates the columns once and a second apply is a no-op", async () => {
    const pool = new pg.Pool({ connectionString: url });
    try {
      // 001 already creates customer_orders on a scratch database.
      await pool.query(readFileSync(BASE, "utf8"));
      const sql = readFileSync(MIGRATION, "utf8");
      await pool.query(sql);
      await pool.query(sql); // second apply must not error

      const columns = await pool.query<{ column_name: string }>(
        `select column_name from information_schema.columns
           where table_schema = 'public' and table_name = 'customer_orders'`,
      );
      const names = columns.rows.map((row) => row.column_name);
      expect(names).toEqual(expect.arrayContaining(COLUMNS));
    } finally {
      await pool.end();
    }
  });
});
