import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const input = z.object({ e: z.string().email().max(200), t: z.string().min(8).max(64) });

export const unsubscribeEmail = createServerFn({ method: "POST" })
  .validator((data: unknown) => input.parse(data))
  .handler(async ({ data }) => {
    const { verifyUnsubscribeToken } = await import("./email-automation");
    if (!verifyUnsubscribeToken(data.e, data.t)) throw new Error("Tautan tidak valid.");
    const { addOptOut } = await import("./email-automation.server");
    await addOptOut(data.e);
    return { ok: true as const };
  });
