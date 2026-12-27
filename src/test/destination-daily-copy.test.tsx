import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ViewPackage } from "@/lib/package-view";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({
      children,
      to,
      params,
      ...rest
    }: Record<string, unknown> & { children: React.ReactNode }) => (
      <a href={String(to) + (params ? JSON.stringify(params) : "")} {...(rest as object)}>
        {children}
      </a>
    ),
    useRouter: () => ({ history: { back: vi.fn() }, navigate: vi.fn() }),
  };
});
vi.mock("@/components/shell", () => ({
  Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  StickyCta: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="cta">{children}</div>
  ),
  glassIconButtonClass: "",
}));
vi.mock("@/components/geo-answer", () => ({ GeoAnswer: () => null }));

import { Route } from "@/routes/destination.$code";

const pkg = (code: string, name: string, days: number, price: number): ViewPackage => ({
  packageCode: code,
  name,
  locationCodes: ["JP"],
  volumeBytes: 1024 ** 3,
  unlimited: false,
  durationDays: days,
  priceIdr: price,
  sellable: true,
});

const packages = [
  pkg("plain", "Jepang 1 GB", 365, 63000),
  pkg("daily", "Jepang 1 GB per hari", 365, 186000),
  pkg("daily-slow", "Jepang 1 GB per hari · lanjut lambat", 365, 250000),
];

function setup() {
  vi.spyOn(Route, "useLoaderData").mockReturnValue({
    destination: { code: "jp", nameId: "Jepang", flag: "🇯🇵", region: "Asia" },
    packages,
    picks: [],
    switcher: [],
    network: "SoftBank",
    stale: false,
    stockPending: false,
    daySlider: false,
  } as never);
  vi.spyOn(Route, "useSearch").mockReturnValue({ availability: "all" } as never);
  const Component = Route.options.component as () => React.ReactElement;
  return render(<Component />);
}

/**
 * A "per day" plan refills daily and its 365-day validity is an expiry window, so the page must
 * never advertise it as "bonus aktif 365 hari" (a year of daily data). The price covers about a week
 * of full use, and the customer has to be told that where the price is shown.
 */
describe("destination page: daily-quota copy", () => {
  it("describes a per-day plan by the days we fund, never as bonus days", () => {
    setup();
    const body = document.body.textContent ?? "";
    // A plain one-off plan keeps its bonus wording…
    expect(body).toContain("Bonus aktif 365 hari");
    // …the per-day plans state the funded days and the total we pay for, not the provider expiry.
    expect(body).toContain("Kuota harian · 7 hari · total 7 GB");
    expect(body).not.toContain("Bonus aktif 365 hari · lanjut lambat");
  });

  it("tell the customer the service stops after the funded days", () => {
    setup();
    const body = document.body.textContent ?? "";
    expect(body).toMatch(/dihentikan otomatis/i);
    expect(body).toMatch(/setahun/i);
  });
});
