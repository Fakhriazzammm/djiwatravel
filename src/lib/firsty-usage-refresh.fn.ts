import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// RPC declaration; the implementation stays server-only.
export const refreshFirstyUsage = createServerFn({ method: "POST" })
  .validator(z.string().uuid())
  .handler(async ({ data }) => {
    const { refreshFirstyUsageHandler } = await import("./firsty-usage-refresh.server");
    return refreshFirstyUsageHandler(data);
  });

export const getFirstyPackages = createServerFn({ method: "GET" })
  .validator(z.string().uuid())
  .handler(async ({ data }) => {
    const { listFirstyPackagesHandler } = await import("./firsty-usage-refresh.server");
    return listFirstyPackagesHandler(data);
  });
