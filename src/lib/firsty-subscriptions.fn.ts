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

export const startMemberFirstySubscription = createServerFn({ method: "POST" })
  .validator((data: { orderId: string; planReference: string }) => data)
  .handler(async ({ data }) => {
    const { memberStartSubscriptionHandler } = await import("./firsty-subscriptions.member.server");
    return memberStartSubscriptionHandler({ data });
  });

export const setFirstySubscriptionPlanActive = createServerFn({ method: "POST" })
  .validator((data: { planReference: string; active: boolean }) => data)
  .handler(async ({ data }) => {
    const { setSubscriptionPlanActiveHandler } = await import("./firsty-subscriptions.server");
    return setSubscriptionPlanActiveHandler({ data });
  });

export const listAdminFirstySubscriptions = createServerFn({ method: "GET" }).handler(async () => {
  const { listAdminSubscriptionsHandler, listFirstySubscriptionPlansHandler } =
    await import("./firsty-subscriptions.server");
  return {
    subscriptions: await listAdminSubscriptionsHandler(),
    plans: await listFirstySubscriptionPlansHandler(),
  };
});
