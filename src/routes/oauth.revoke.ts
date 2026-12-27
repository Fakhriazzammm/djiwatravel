import { createFileRoute } from "@tanstack/react-router";

/** Pencabutan token (RFC 7009). Selalu 200, juga untuk token yang tidak dikenal. */
export const Route = createFileRoute("/oauth/revoke")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const token = new URLSearchParams(raw).get("token") ?? "";
        if (token) {
          const { hashToken } = await import("@/lib/mcp-oauth.server");
          const { db } = await import("@/db/client.server");
          const { sql } = await import("drizzle-orm");
          await db
            .execute(
              sql`update public.mcp_oauth_tokens set revoked_at = now() where token_hash = ${hashToken(token)}`,
            )
            .catch(() => undefined);
        }
        return new Response(null, { status: 200 });
      },
    },
  },
});
