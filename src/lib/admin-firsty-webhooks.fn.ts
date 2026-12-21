import { createServerFn } from "@tanstack/react-start";

export const readFirstyWebhookStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { readFirstyWebhookStatusHandler } = await import("./admin-firsty-webhooks.server");
  return readFirstyWebhookStatusHandler();
});

export const syncFirstyWebhook = createServerFn({ method: "POST" }).handler(async () => {
  const { syncFirstyWebhookHandler } = await import("./admin-firsty-webhooks.server");
  return syncFirstyWebhookHandler();
});
