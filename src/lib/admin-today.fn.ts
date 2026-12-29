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

export const deleteAdminOrders = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    const raw = ((data ?? {}) as { items?: unknown }).items;
    const items = (Array.isArray(raw) ? raw : [])
      .map((i) => i as { kind?: unknown; code?: unknown })
      .filter(
        (i): i is { kind: "esim" | "shop" | "ship"; code: string } =>
          (i.kind === "esim" || i.kind === "shop" || i.kind === "ship") &&
          typeof i.code === "string" &&
          i.code.length > 0 &&
          i.code.length <= 64,
      );
    return { items };
  })
  .handler(async ({ data }) => {
    const { deleteAdminOrdersHandler } = await import("./admin-order-delete.server");
    return deleteAdminOrdersHandler(data);
  });
