import { timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";

/**
 * Host-timer task for reseller custom domains: `list` returns domains waiting for HTTPS, `verify`
 * marks one live after the host script has issued its certificate. Never called from a browser.
 */

const TASK_SECRET_HEADER = "x-djiwa-task-secret";
const DOMAIN_RE = /^([a-z0-9-]+\.)+[a-z]{2,}$/;

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function secretMatches(supplied: string, configured: string) {
  if (!configured) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(configured);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run(request: Request) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (request.headers.get("origin") || request.headers.get("referer"))
    return json({ error: "server_only" }, 403);
  const configured = (process.env["RESELLER_DOMAIN_TASK_SECRET"] ?? "").trim();
  if (!configured) return json({ error: "task_not_configured" }, 503);
  if (!secretMatches((request.headers.get(TASK_SECRET_HEADER) ?? "").trim(), configured))
    return json({ error: "unauthorized" }, 401);
  try {
    const { pool } = await import("@/db/client.server");
    const body = (await request.json().catch(() => ({}))) as { action?: string; domain?: string };
    if (body.action === "list") {
      const r = await pool.query(
        `select custom_domain from resellers
          where status = 'approved' and custom_domain_status = 'pending' and custom_domain is not null
          order by updated_at limit 20`,
      );
      return json({ ok: true, domains: r.rows.map((x) => String(x["custom_domain"])) });
    }
    if (body.action === "verify" && body.domain && DOMAIN_RE.test(body.domain)) {
      const r = await pool.query(
        `update resellers set custom_domain_status = 'verified', updated_at = now()
          where custom_domain = $1 and custom_domain_status = 'pending' and status = 'approved'`,
        [body.domain],
      );
      return json({ ok: true, updated: r.rowCount ?? 0 });
    }
    return json({ error: "bad_request" }, 400);
  } catch (error) {
    console.error("[travel] reseller domain task failed", {
      reason: error instanceof Error ? error.message.slice(0, 200) : "unknown",
    });
    return json({ error: "task_unavailable" }, 502);
  }
}

export const Route = createFileRoute("/api/tasks/reseller-domains")({
  server: { handlers: { POST: ({ request }) => run(request) } },
});
