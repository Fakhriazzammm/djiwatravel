import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getSiteTraffic = createServerFn({ method: "GET" })
  .validator(z.object({ period: z.enum(["daily", "weekly", "monthly"]) }))
  .handler(async ({ data }) => {
    const { getSiteTrafficHandler } = await import("./site-events.server");
    return getSiteTrafficHandler(data.period);
  });

export const linkOrderToVisit = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }) => {
    const { linkOrderToVisitHandler } = await import("./site-events.server");
    return linkOrderToVisitHandler(data);
  });
