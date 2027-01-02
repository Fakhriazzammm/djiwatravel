import { createFileRoute, redirect } from "@tanstack/react-router";

/** Short link to the Top up tab, which lives in eSIM saya with its own bottom menu. */
export const Route = createFileRoute("/topup")({
  beforeLoad: () => {
    throw redirect({ to: "/my-esim", search: { tab: "topup" } });
  },
});
