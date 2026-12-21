import { createFileRoute } from "@tanstack/react-router";
import { receiveFirstyWebhook } from "@/lib/firsty-webhook.server";

export const Route = createFileRoute("/api/webhooks/firsty")({
  server: {
    handlers: {
      GET: ({ request }) => receiveFirstyWebhook(request),
      POST: ({ request }) => receiveFirstyWebhook(request),
    },
  },
});
