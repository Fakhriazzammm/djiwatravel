import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ViewPackage } from "@/lib/package-view";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
    ...rest
  }: Record<string, unknown> & { children: React.ReactNode }) => (
    <a href={String(to) + (params ? JSON.stringify(params) : "")} {...(rest as object)}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/shell", () => ({
  StickyCta: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="cta">{children}</div>
  ),
}));
vi.mock("@/components/affiliate-share-button", () => ({ AffiliateShareButton: () => null }));

import { DestinationPlanList } from "@/components/destination-plan-list";

const GB = 1024 ** 3;
const pkg = (
  code: string,
  name: string,
  gb: number,
  days: number,
  price: number,
  codes = ["JP"],
  sellable = true,
): ViewPackage => ({
  packageCode: code,
  name,
  locationCodes: codes,
  volumeBytes: gb * GB,
  unlimited: false,
  durationDays: days,
  priceIdr: price,
  sellable,
});
const asia = Array.from({ length: 14 }, (_, i) => (i === 0 ? "JP" : `A${i}`));

const packages = [
  pkg("j7", "Japan 1GB 7Days", 1, 7, 18000),
  pkg("j15", "Japan 3GB 15Days", 3, 15, 44000),
  pkg("j30", "Japan 3GB 30Days", 3, 30, 46000),
  pkg("jd", "Japan 1GB/Day", 1, 1, 45000),
  pkg("a7", "Asia (14 areas) 1GB 7Days", 1, 7, 24000, asia),
];

const setup = (sellerCode?: string) =>
  render(
    <DestinationPlanList
      destinationName="Jepang"
      packages={packages}
      sellerCode={sellerCode}
      stockPending={false}
    />,
  );

describe("DestinationPlanList", () => {
  it("opens on the Admin-pinned best seller and buys it in one tap", () => {
    setup("j30");
    const bar = within(screen.getByTestId("cta"));
    expect(bar.getByText("3 GB · 30 hari")).toBeTruthy();
    expect(bar.getByRole("link", { name: "Beli" }).getAttribute("href")).toBe(
      '/checkout/$id{"id":"j30"}',
    );
  });

  it("selecting another row moves the bar, and only the bar has a Beli button", () => {
    setup("j30");
    fireEvent.click(screen.getByRole("button", { name: /3 GB · 15 hari/ }));
    expect(
      within(screen.getByTestId("cta")).getByRole("link", { name: "Beli" }).getAttribute("href"),
    ).toBe('/checkout/$id{"id":"j15"}');
    expect(screen.getAllByRole("link", { name: "Beli" })).toHaveLength(1);
  });

  it("splits coverage into tabs and filters by trip length without empty states", () => {
    setup("j30");
    expect(screen.getByRole("tab", { name: /Negara ini/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Regional/ }));
    expect(screen.queryByRole("button", { name: /3 GB · 30 hari/ })).toBeNull();
    expect(screen.getByText(/termasuk Jepang/)).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /Negara ini/ }));
    fireEvent.click(screen.getByRole("button", { name: "Per hari" }));
    expect(screen.getByRole("button", { name: /1 GB per hari/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /3 GB · 30 hari/ })).toBeNull();
  });

  it("marks in-stock rows Ready and pre-orders Dikirim 24 jam", () => {
    render(
      <DestinationPlanList
        destinationName="Jepang"
        packages={[
          pkg("r1", "Japan 1GB 7Days", 1, 7, 18000),
          {
            ...pkg("p1", "Japan 3GB 15Days", 3, 15, 44000, ["JP"], false),
            preorderAvailable: true,
          },
        ]}
        sellerCode={undefined}
        stockPending={false}
      />,
    );
    expect(screen.getAllByText("Ready").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Dikirim 24 jam").length).toBe(1);
  });

  it("embedded: keeps the buy bar inside the sheet and closes it on navigation", () => {
    const onNavigate = vi.fn();
    render(
      <DestinationPlanList
        embedded
        destinationName="Jepang"
        packages={packages}
        sellerCode="j30"
        stockPending={false}
        onNavigate={onNavigate}
      />,
    );
    expect(screen.queryByTestId("cta")).toBeNull();
    // The chip row must not bleed past the sheet's padding (that made the sheet scroll sideways).
    const chipRow = screen.getByRole("button", { name: "Semua" }).parentElement!;
    expect(chipRow.className).not.toContain("-mx-4");
    fireEvent.click(screen.getByRole("link", { name: "Beli" }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("never selects a sold-out package", () => {
    render(
      <DestinationPlanList
        destinationName="Jepang"
        packages={[pkg("off", "Japan 1GB 7Days", 1, 7, 18000, ["JP"], false), packages[1]!]}
        sellerCode="off"
        stockPending={false}
      />,
    );
    expect(
      within(screen.getByTestId("cta")).getByRole("link", { name: "Beli" }).getAttribute("href"),
    ).toBe('/checkout/$id{"id":"j15"}');
  });
});
