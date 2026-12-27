import { createFileRoute } from "@tanstack/react-router";

/**
 * Daftar & cabut koneksi MCP milik pengguna yang sedang login. Tidak pernah menerima subject dari
 * klien: pemilik data selalu diambil dari sesi (Better Auth).
 */
export const Route = createFileRoute("/api/mcp-connections")({
  server: {
    handlers: {
      GET: async () => {
        const { optionalSessionCustomer } = await import("@/lib/guest-orders.server");
        const user = await optionalSessionCustomer().catch(() => null);
        if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
        const { db } = await import("@/db/client.server");
        const { sql } = await import("drizzle-orm");
        const rows = await db.execute(sql`
          select t.client_id, c.client_name, t.scopes, max(t.created_at) as connected_at
            from public.mcp_oauth_tokens t
            left join public.mcp_oauth_clients c on c.client_id = t.client_id
           where t.subject = ${user.id} and t.revoked_at is null and t.expires_at > now()
           group by t.client_id, c.client_name, t.scopes
           order by max(t.created_at) desc`);
        return Response.json(
          {
            connections: (rows.rows as Array<Record<string, unknown>>).map((row) => ({
              client_id: row["client_id"],
              client_name: row["client_name"] ?? "Aplikasi AI",
              scopes: row["scopes"],
              connected_at: row["connected_at"],
            })),
          },
          { headers: { "cache-control": "no-store" } },
        );
      },
      POST: async ({ request }) => {
        const { optionalSessionCustomer } = await import("@/lib/guest-orders.server");
        const user = await optionalSessionCustomer().catch(() => null);
        if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
        const body = (await request.json().catch(() => ({}))) as { client_id?: string };
        const clientId = typeof body.client_id === "string" ? body.client_id : "";
        if (!clientId) return Response.json({ error: "client_id wajib" }, { status: 400 });
        const { db } = await import("@/db/client.server");
        const { sql } = await import("drizzle-orm");
        const result = await db.execute(sql`
          update public.mcp_oauth_tokens set revoked_at = now()
           where subject = ${user.id} and client_id = ${clientId} and revoked_at is null
           returning token_hash`);
        return Response.json(
          { revoked: result.rows.length },
          { headers: { "cache-control": "no-store" } },
        );
      },
    },
  },
});
