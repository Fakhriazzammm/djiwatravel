import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EsimWallet } from "@/components/esim-wallet";
import type { Order } from "@/lib/orders";

const order = (id: string, status: Order["status"]): Order => ({
  id,
  publicOrderCode: `CODE-${id}`,
  packageId: "JP",
  packageName: "Jepang 3GB",
  locationCodes: ["JP"],
  volumeBytes: 3 * 1024 ** 3,
  durationDays: 15,
  amount: 69000,
  method: "qris",
  status,
  createdAt: Date.UTC(2027, 0, 2),
});

function renderWallet(active: Order[], pending: Order[]) {
  const root = createRootRoute({ component: () => <Outlet /> });
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <EsimWallet active={active} pending={pending} />,
  });
  const router = createRouter({
    routeTree: root.addChildren([index]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
}

afterEach(cleanup);

describe("eSIM wallet", () => {
  it("merges identical pending orders and opens them into their own lines", async () => {
    renderWallet(
      [order("on", "INSTALLED")],
      [order("aa11", "PROVISIONING"), order("bb22", "PROVISIONING")],
    );
    const row = await screen.findByRole("button", { name: /2 pesanan/ });
    expect(screen.queryByText(/AA11/)).not.toBeInTheDocument();
    fireEvent.click(row);
    expect(screen.getByText(/AA11/)).toBeInTheDocument();
    expect(screen.getByText(/BB22/)).toBeInTheDocument();
  });

  it("filters to the active eSIM or to what is still being prepared", async () => {
    renderWallet([order("on", "INSTALLED")], [order("aa11", "PROVISIONING")]);
    fireEvent.click(await screen.findByRole("tab", { name: "Aktif 1" }));
    expect(screen.queryByTestId("esim-wallet-pending")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Disiapkan 1" }));
    expect(screen.queryByTestId("esim-wallet-hero")).not.toBeInTheDocument();
    expect(screen.getByTestId("esim-wallet-pending")).toBeInTheDocument();
  });
});
