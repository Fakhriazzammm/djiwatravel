import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EsimPackagePicker } from "@/components/esim-package-picker";
import type { ViewPackage } from "@/lib/package-view";

const GB = 1_073_741_824;
const pkg = (
  code: string,
  gb: number,
  days: number,
  price: number,
  sellable = true,
): ViewPackage => ({
  packageCode: code,
  name: code,
  locationCodes: ["JP"],
  volumeBytes: gb * GB,
  unlimited: false,
  durationDays: days,
  priceIdr: price,
  sellable,
});

function renderPicker(packages: ViewPackage[]) {
  const root = createRootRoute({ component: () => <Outlet /> });
  const home = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <EsimPackagePicker packages={packages} />,
  });
  const checkout = createRoute({
    getParentRoute: () => root,
    path: "/checkout/$id",
    component: () => <div>checkout</div>,
  });
  const router = createRouter({
    routeTree: root.addChildren([home, checkout]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
}

afterEach(cleanup);

describe("EsimPackagePicker", () => {
  const list = [pkg("a", 1, 3, 50_000), pkg("b", 3, 7, 90_000), pkg("c", 10, 15, 220_000)];

  // The sheet is where the customer actually picks, so the shop's two merchandising badges have to
  // be here as well: 10 GB = Terlaris, 20 GB = Favorit.
  it("shows Terlaris on the 10 GB row and Favorit on the 20 GB row", async () => {
    const catalogue = [
      { ...pkg("g2", 2, 365, 83_000), name: "Jepang 2 GB" },
      { ...pkg("g3", 3, 365, 104_000), name: "Jepang 3 GB" },
      { ...pkg("g5", 5, 365, 145_000), name: "Jepang 5 GB" },
      { ...pkg("g10", 10, 365, 247_000), name: "Jepang 10 GB" },
      { ...pkg("g20", 20, 365, 452_000), name: "Jepang 20 GB" },
    ];
    renderPicker(catalogue);
    const ten = await screen.findByRole("radio", { name: /10 GB data/ });
    const twenty = screen.getByRole("radio", { name: /20 GB data/ });
    expect(ten).toHaveTextContent("🔥 Terlaris");
    expect(twenty).toHaveTextContent("⭐ Favorit");
    expect(twenty).not.toHaveTextContent("Terlaris");
  });

  it("preselects the best-value package and links to checkout with its price", async () => {
    renderPicker(list);
    const cta = await screen.findByRole("link", { name: /Lanjut bayar/ });
    expect(cta).toHaveAttribute("href", "/checkout/b");
    expect(cta).toHaveTextContent("Rp90.000");
  });

  it("switches trip length and updates the checkout target", async () => {
    renderPicker(list);
    fireEvent.click(await screen.findByRole("tab", { name: "8–15 hari" }));
    expect(await screen.findByRole("link", { name: /Lanjut bayar/ })).toHaveAttribute(
      "href",
      "/checkout/c",
    );
  });

  it("never offers checkout for a sold-out package", async () => {
    renderPicker([pkg("a", 1, 3, 50_000, false)]);
    expect(await screen.findByText(/Belum ada paket yang bisa dibeli/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Lanjut bayar/ })).not.toBeInTheDocument();
  });
});
