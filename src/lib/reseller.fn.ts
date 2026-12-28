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
