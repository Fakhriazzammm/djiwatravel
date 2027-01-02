import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { RANGE_KEYS, resolveRange } from "./date-range";

const input = z.object({
  tab: z.enum(["pengguna", "traffic"]),
  range: z.enum(RANGE_KEYS),
  from: z.string().optional(),
  to: z.string().optional(),
});

/** Never throws into the page: the older panels stay usable if these queries fail. */
export const getAnalyticsExtra = createServerFn({ method: "GET" })
  .validator((data: unknown) => input.parse(data))
  .handler(async ({ data }) => {
    const { usersExtra, trafficExtra } = await import("./analytics-engagement.server");
    const range = resolveRange(data, "30h");
    try {
      return data.tab === "pengguna"
        ? { users: await usersExtra(range), traffic: null, error: null }
        : { users: null, traffic: await trafficExtra(range), error: null };
    } catch (error) {
      console.warn("[travel] analytics extra failed", error instanceof Error ? error.message : "");
      return { users: null, traffic: null, error: "Data tambahan gagal dimuat." };
    }
  });

export const getOutreachAudience = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }) => {
    const { outreachAudience } = await import("./analytics-engagement.server");
    return outreachAudience(data);
  });

export const getMemberActivity = createServerFn({ method: "GET" })
  .validator((data: unknown) => data)
  .handler(async ({ data }) => {
    const { memberActivity } = await import("./analytics-engagement.server");
    return memberActivity(data);
  });
