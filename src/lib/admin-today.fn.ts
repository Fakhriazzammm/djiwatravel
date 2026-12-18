import { createServerFn } from "@tanstack/react-start";

// RPC declarations must be visible to the client compiler; implementations stay server-only.
export const getAdminToday = createServerFn({ method: "GET" }).handler(async () => {
  const { getAdminTodayHandler } = await import("./admin-today.server");
  return getAdminTodayHandler();
});

export const getAdminAllOrders = createServerFn({ method: "GET" })
  .validator((data: unknown) => {
    const input = (data ?? {}) as { kind?: unknown; q?: unknown };
    return {
      kind: typeof input.kind === "string" ? input.kind : "",
      q: typeof input.q === "string" ? input.q : "",
    };
  })
  .handler(async ({ data }) => {
    const { getAdminAllOrdersHandler } = await import("./admin-today.server");
    return getAdminAllOrdersHandler(data);
  });
