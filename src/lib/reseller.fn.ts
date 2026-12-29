import { createServerFn } from "@tanstack/react-start";

// RPC declarations stay visible to the client compiler; implementations are server-only.
const passthrough = (data: unknown) => data;

export const registerReseller = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).registerResellerHandler({ data }),
  );

export const checkResellerSlug = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => (await import("./reseller.server")).checkSlugHandler({ data }));

export const getMyReseller = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getMyResellerHandler(),
);

export const saveResellerSettings = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).saveResellerSettingsHandler({ data }),
  );

export const searchResellerPackages = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).searchResellerPackagesHandler({ data }),
  );

export const setResellerPrice = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).setResellerPriceHandler({ data }),
  );

export const createResellerOrder = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).createResellerOrderHandler({ data }),
  );

export const getPublicStore = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => (await import("./reseller.server")).getPublicStoreHandler({ data }));

export const getAdminResellers = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getAdminResellersHandler(),
);

export const mutateAdminReseller = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).mutateAdminResellerHandler({ data }),
  );

export const saveAdminResellerPricing = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).saveResellerPricingHandler({ data }),
  );

export const createStoreOrder = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).createStoreOrderHandler({ data }),
  );

export const requestResellerWithdrawal = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).requestWithdrawalHandler({ data }),
  );

export const processResellerWithdrawal = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).processWithdrawalHandler({ data }),
  );

export const getResellerSales = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getSalesHandler(),
);

export const getAdminResellerWithdrawals = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getAdminWithdrawalsHandler(),
);

export const requestResellerDomain = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).requestCustomDomainHandler({ data }),
  );

export const checkStorePromo = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => (await import("./reseller.server")).checkPromoHandler({ data }));

export const getResellerPromos = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getPromosHandler(),
);

export const createResellerPromo = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => (await import("./reseller.server")).createPromoHandler({ data }));

export const toggleResellerPromo = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => (await import("./reseller.server")).togglePromoHandler({ data }));

export const getResellerReport = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => (await import("./reseller.server")).getReportHandler({ data }));

export const getResellerLedger = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getLedgerHandler(),
);

export const quoteResellerDomain = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => (await import("./reseller.server")).quoteDomainHandler({ data }));

export const requestDomainPurchase = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).requestDomainPurchaseHandler({ data }),
  );

export const getMyDomainOrders = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getMyDomainOrdersHandler(),
);

export const getAdminDomainOrders = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getAdminDomainOrdersHandler(),
);

export const processDomainOrder = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).processDomainOrderHandler({ data }),
  );

export const applyBulkMarkup = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).applyBulkMarkupHandler({ data }),
  );

export const getResellerDashboardStats = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getDashboardStatsHandler(),
);

export const getResellerNotifications = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getNotificationsHandler(),
);

export const getResellerNotificationCount = createServerFn({ method: "GET" }).handler(async () =>
  (await import("./reseller.server")).getNotificationCountHandler(),
);

export const markResellerNotificationsRead = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) =>
    (await import("./reseller.server")).markNotificationsReadHandler({ data }),
  );
