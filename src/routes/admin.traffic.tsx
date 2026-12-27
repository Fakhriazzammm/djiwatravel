import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { RANGE_KEYS } from "@/lib/date-range";

/** Lalu lintas now lives on /admin/today; old links keep working. */
export const Route = createFileRoute("/admin/traffic")({
  beforeLoad: async ({ search }) => {
    await requireAdmin();
    throw redirect({ to: "/admin/today", search: { ...search, view: "detail" } });
  },
  validateSearch: z.object({
    range: z.enum(RANGE_KEYS).catch("24j").default("24j"),
    from: z.string().optional().catch(undefined),
    to: z.string().optional().catch(undefined),
  }),
});
