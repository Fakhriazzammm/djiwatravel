import { createServerFn } from "@tanstack/react-start";

export const readAdminFirstySubscription = createServerFn({ method: "GET" })
  .validator((data: { orderId: string }) => data)
  .handler(async ({ data }) => {
    const { readAdminSubscriptionHandler } = await import("./firsty-subscriptions.server");
    return readAdminSubscriptionHandler({ data });
  });

export const adminFirstySubscriptionAction = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { adminFirstySubscriptionInput } = await import("./firsty-subscriptions.server");
    return adminFirstySubscriptionInput(data);
  })
  .handler(async ({ data }) => {
    const { adminFirstySubscriptionHandler } = await import("./firsty-subscriptions.server");
    return adminFirstySubscriptionHandler({ data });
  });

/** Customer view of their own subscription: only for an order they own. */
export const getMemberFirstySubscription = createServerFn({ method: "GET" })
  .validator((data: { orderId: string }) => data)
  .handler(async ({ data }) => {
    const { memberSubscriptionHandler } = await import("./firsty-subscriptions.member.server");
    return memberSubscriptionHandler({ data });
  });

export const stopMemberFirstySubscription = createServerFn({ method: "POST" })
  .validator((data: { orderId: string }) => data)
  .handler(async ({ data }) => {
    const { memberStopSubscriptionHandler } = await import("./firsty-subscriptions.member.server");
    return memberStopSubscriptionHandler({ data });
  });

export const listAdminFirstySubscriptions = createServerFn({ method: "GET" }).handler(async () => {
  const { listAdminSubscriptionsHandler } = await import("./firsty-subscriptions.server");
  return listAdminSubscriptionsHandler();
});
