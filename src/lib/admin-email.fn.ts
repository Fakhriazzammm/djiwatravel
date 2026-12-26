import { createServerFn } from "@tanstack/react-start";

export const readAdminEmail = createServerFn({ method: "GET" }).handler(async () => {
  const { readAdminEmailHandler } = await import("./admin-email.server");
  return readAdminEmailHandler();
});

export const toggleAdminEmailAutomation = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { adminEmailToggleInput } = await import("./admin-email.server");
    return adminEmailToggleInput(data);
  })
  .handler(async ({ data }) => {
    const { toggleAdminEmailAutomationHandler } = await import("./admin-email.server");
    return toggleAdminEmailAutomationHandler({ data });
  });

export const sendAdminEmailTest = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { adminEmailTestInput } = await import("./admin-email.server");
    return adminEmailTestInput(data);
  })
  .handler(async ({ data }) => {
    const { sendAdminEmailTestHandler } = await import("./admin-email.server");
    return sendAdminEmailTestHandler({ data });
  });

export const sendAdminEmailBroadcast = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { adminEmailBroadcastSendInput } = await import("./admin-email.server");
    return adminEmailBroadcastSendInput(data);
  })
  .handler(async ({ data }) => {
    const { sendAdminEmailBroadcastHandler } = await import("./admin-email.server");
    return sendAdminEmailBroadcastHandler({ data });
  });

export const sendAdminInstallReminder = createServerFn({ method: "POST" })
  .validator((data: { orderId: string }) => data)
  .handler(async ({ data }) => {
    const { sendAdminInstallReminderHandler } = await import("./admin-email.server");
    return sendAdminInstallReminderHandler({ data });
  });
