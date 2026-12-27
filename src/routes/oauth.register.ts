import { createFileRoute } from "@tanstack/react-router";

/** Registrasi klien dinamis: klien MCP mendaftar sendiri, publik (PKCE), tanpa secret. */
export const Route = createFileRoute("/oauth/register")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: Record<string, unknown> = {};
        try {
          body = (await request.json()) as Record<string, unknown>;
        } catch {
          return Response.json({ error: "invalid_client_metadata" }, { status: 400 });
        }
        const name = typeof body["client_name"] === "string" ? body["client_name"] : "MCP client";
        const uris = Array.isArray(body["redirect_uris"])
          ? (body["redirect_uris"] as unknown[]).filter(
              (uri): uri is string => typeof uri === "string" && /^https?:\/\//.test(uri),
            )
          : [];
        if (uris.length === 0)
          return Response.json({ error: "invalid_redirect_uri" }, { status: 400 });
        const { registerClient } = await import("@/lib/mcp-oauth.server");
        const clientId = await registerClient(name, uris.slice(0, 5));
        return Response.json(
          {
            client_id: clientId,
            client_name: name,
            redirect_uris: uris.slice(0, 5),
            token_endpoint_auth_method: "none",
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
          },
          { status: 201, headers: { "cache-control": "no-store" } },
        );
      },
    },
  },
});
