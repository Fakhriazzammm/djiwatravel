import { createFileRoute } from "@tanstack/react-router";

const SITE = "https://djiwatravel.com";

export const Route = createFileRoute("/.well-known/oauth-protected-resource")({
  server: {
    handlers: {
      GET: async () =>
        new Response(
          JSON.stringify({
            resource: `${SITE}/mcp`,
            authorization_servers: [SITE],
            bearer_methods_supported: ["header"],
            scopes_supported: ["orders:read", "esim:read"],
            resource_name: "Djiwa Travel MCP",
          }),
          {
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "public, max-age=300",
              "access-control-allow-origin": "*",
            },
          },
        ),
    },
  },
});
