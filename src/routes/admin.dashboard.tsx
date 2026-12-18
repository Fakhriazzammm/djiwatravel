import { createFileRoute, redirect } from "@tanstack/react-router";
import { requireAdmin } from "@/lib/admin-guard";

// The old dashboard is replaced by "Hari ini"; traffic and insights live under Analitik.
export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  beforeLoad: async () => {
    await requireAdmin();
    throw redirect({ to: "/admin/today" });
  },
});
