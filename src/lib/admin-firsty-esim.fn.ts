import { createServerFn } from "@tanstack/react-start";

export const adminFirstyEsimAction = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { adminFirstyEsimInput } = await import("./admin-firsty-esim.server");
    return adminFirstyEsimInput(data);
  })
  .handler(async ({ data }) => {
    const { adminFirstyEsimHandler } = await import("./admin-firsty-esim.server");
    return adminFirstyEsimHandler({ data });
  });
