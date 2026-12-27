import { createFileRoute } from "@tanstack/react-router";

const SITE = "https://djiwatravel.com";

export const Route = createFileRoute("/.well-known/oauth-authorization-server")({
  server: {
    handlers: {
      GET: async () => {
        const { AUTH_SERVER_METADATA } = await import("@/lib/mcp-oauth.server");
        return new Response(JSON.stringify(AUTH_SERVER_METADATA(SITE)), {
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "public, max-age=300",
            "access-control-allow-origin": "*",
          },
        });
      },
    },
  },
});
