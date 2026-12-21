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

export const createFirstySubscriptionPlan = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { createFirstySubscriptionPlanInput } = await import("./firsty-subscriptions.server");
    return createFirstySubscriptionPlanInput(data);
  })
  .handler(async ({ data }) => {
    const { createFirstySubscriptionPlanHandler } = await import("./firsty-subscriptions.server");
    return createFirstySubscriptionPlanHandler({ data });
  });

/** Customer view of their own subscription: only for an order they own. */
export const getMemberFirstySubscription = createServerFn({ method: "GET" })
  .validator((data: { orderId: string }) => data)
  .handler(async ({ data }) => {
    const { memberSubscriptionHandler } = await import("./firsty-subscriptions.member.server");
    return memberSubscriptionHandler({ data });
  });

export const listSubscribablePlans = createServerFn({ method: "GET" }).handler(async () => {
  const { listSubscribablePlansHandler } = await import("./firsty-subscriptions.server");
  return listSubscribablePlansHandler();
});
