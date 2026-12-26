import { createServerFn } from "@tanstack/react-start";

export const readAdminNotifyCompose = createServerFn({ method: "GET" }).handler(async () => {
  const { readAdminNotifyComposeHandler } = await import("./admin-notify-compose.server");
  return readAdminNotifyComposeHandler();
});

export const sendAdminNotifyTest = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { adminNotifyTestInput } = await import("./admin-notify-compose.server");
    return adminNotifyTestInput(data);
  })
  .handler(async ({ data }) => {
    const { sendAdminNotifyTestHandler } = await import("./admin-notify-compose.server");
    return sendAdminNotifyTestHandler({ data });
  });

export const sendAdminNotify = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { adminNotifySendInput } = await import("./admin-notify-compose.server");
    return adminNotifySendInput(data);
  })
  .handler(async ({ data }) => {
    const { sendAdminNotifyHandler } = await import("./admin-notify-compose.server");
    return sendAdminNotifyHandler({ data });
  });
