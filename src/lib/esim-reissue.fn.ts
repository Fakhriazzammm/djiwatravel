import { createServerFn } from "@tanstack/react-start";

export const reissueMyEsim = createServerFn({ method: "POST" })
  .validator(async (data: unknown) => {
    const { reissueMyEsimInput } = await import("./esim-reissue.server");
    return reissueMyEsimInput(data);
  })
  .handler(async ({ data }) => {
    const { reissueMyEsimHandler } = await import("./esim-reissue.server");
    return reissueMyEsimHandler({ data });
  });
