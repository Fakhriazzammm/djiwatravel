import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HomeEsimPasses } from "@/components/home/home-esim-passes";
import type { Order } from "@/lib/orders";

const order = (id: string, status: Order["status"]): Order => ({
  id,
  packageId: "JP",
  locationCodes: ["JP"],
  volumeBytes: 3_000_000_000,
  durationDays: 15,
  amount: 69000,
  method: "qris",
  status,
  createdAt: 1,
});

function renderPasses(orders: Order[]) {
  const root = createRootRoute({ component: () => <Outlet /> });
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <HomeEsimPasses orders={orders} lowQuotaPercent={20} />,
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
}

afterEach(cleanup);

describe("Home eSIM card", () => {
  it("leads with the active eSIM, offers its QR and counts the rest", async () => {
    renderPasses([order("on", "INSTALLED"), order("wait", "PROVISIONING")]);
    expect(await screen.findByRole("link", { name: /QR/ })).toHaveAttribute(
      "href",
      "/my-esim/on?tab=guide",
    );
    expect(screen.getByRole("link", { name: /Semua \(2\)/ })).toBeInTheDocument();
    expect(screen.getByText("1 eSIM lagi sedang disiapkan")).toBeInTheDocument();
  });
});
