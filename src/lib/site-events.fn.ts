import { createServerFn } from "@tanstack/react-start";

export const linkOrderToVisit = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }) => {
    const { linkOrderToVisitHandler } = await import("./site-events.server");
    return linkOrderToVisitHandler(data);
  });
