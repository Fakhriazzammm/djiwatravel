import { createFileRoute } from "@tanstack/react-router";

/**
 * Penukaran code → token (PKCE S256) dan refresh. Tidak ada client secret: klien MCP publik,
 * keamanannya bergantung pada PKCE + redirect URI yang terdaftar.
 */
export const Route = createFileRoute("/oauth/token")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const parsed = new URLSearchParams(raw);
        const fromJson = !raw.includes("=")
          ? (JSON.parse(raw || "{}") as Record<string, string>)
          : {};
        const field = (name: string) => parsed.get(name) ?? fromJson[name] ?? "";
        const grantType = field("grant_type");
        const { consumeCode, issueTokens, newToken, hashToken } =
          await import("@/lib/mcp-oauth.server");

        if (grantType === "authorization_code") {
          const code = field("code");
          const clientId = field("client_id");
          const verifier = field("code_verifier");
          const redirectUri = field("redirect_uri");
          if (!code || !clientId || !verifier || !redirectUri)
            return Response.json({ error: "invalid_request" }, { status: 400 });
          const result = await consumeCode({ code, clientId, codeVerifier: verifier, redirectUri });
          if ("error" in result) return Response.json({ error: result.error }, { status: 400 });
          const tokens = await issueTokens({
            clientId,
            subject: result.subject,
            scopes: result.scopes,
          });
          return Response.json(tokens, { headers: { "cache-control": "no-store" } });
        }

        if (grantType === "refresh_token") {
          const refresh = field("refresh_token");
          const clientId = field("client_id");
          if (!refresh || !clientId)
            return Response.json({ error: "invalid_request" }, { status: 400 });
          const { db } = await import("@/db/client.server");
          const { sql } = await import("drizzle-orm");
          const rows = await db.execute(sql`
            select client_id, subject, scopes, expires_at, revoked_at
              from public.mcp_oauth_tokens
             where token_hash = ${hashToken(refresh)} and kind = 'refresh' limit 1`);
          const row = rows.rows[0] as
            | {
                client_id: string;
                subject: string;
                scopes: string[];
                expires_at: string;
                revoked_at: string | null;
              }
            | undefined;
          if (!row || row.revoked_at || row.client_id !== clientId)
            return Response.json({ error: "invalid_grant" }, { status: 400 });
          if (new Date(row.expires_at).getTime() <= Date.now())
            return Response.json({ error: "invalid_grant" }, { status: 400 });
          const { MCP_SCOPES } = await import("@/lib/mcp-oauth.server");
          const scopes = row.scopes.filter((scope) => scope in MCP_SCOPES) as never[];
          const tokens = await issueTokens({ clientId, subject: row.subject, scopes });
          return Response.json(tokens, { headers: { "cache-control": "no-store" } });
        }

        void newToken;
        return Response.json({ error: "unsupported_grant_type" }, { status: 400 });
      },
    },
  },
});
