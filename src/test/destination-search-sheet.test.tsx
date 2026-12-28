import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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

import { DestinationSearchSheet } from "@/components/destination-search-sheet";

const countries = [
  { code: "JP", flag: "🇯🇵", nameId: "Jepang" },
  { code: "KR", flag: "🇰🇷", nameId: "Korea Selatan" },
  { code: "TH", flag: "🇹🇭", nameId: "Thailand" },
];
const groups = [
  {
    code: "ASIA",
    label: "Asia",
    flag: "🌏",
    packageCount: 10,
    countryCount: 14,
    fromPriceIdr: 24000,
  },
  {
    code: "EU",
    label: "Eropa",
    flag: "🇪🇺",
    packageCount: 6,
    countryCount: 35,
    fromPriceIdr: 18000,
  },
] as const;

function open(g: typeof groups | [] = groups) {
  render(
    <DestinationSearchSheet
      open
      onOpenChange={() => {}}
      currentCode="JP"
      countries={countries}
      groups={g}
    />,
  );
}

describe("DestinationSearchSheet", () => {
  it("lists countries first, marks the current one and links to every country", () => {
    open();
    expect(screen.getByRole("link", { name: /Jepang/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: /Korea Selatan/ }).getAttribute("href")).toContain(
      "KR",
    );
    expect(screen.getByRole("link", { name: "Semua negara" })).toBeTruthy();
  });

  it("switches to regional bundles with their country count and starting price", () => {
    open();
    fireEvent.click(screen.getByRole("tab", { name: "Regional" }));
    const asia = screen.getByRole("link", { name: /Asia/ });
    expect(asia.getAttribute("href")).toContain("ASIA");
    expect(asia.textContent).toContain("14 negara");
    expect(asia.textContent).toContain("Rp24.000");
  });

  it("filters by what is typed in the active tab", () => {
    open();
    fireEvent.change(screen.getByLabelText("Cari tujuan"), { target: { value: "thai" } });
    expect(screen.queryByRole("link", { name: /Jepang/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Thailand/ })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Cari tujuan"), { target: { value: "zzz" } });
    expect(screen.getByText(/Tidak ketemu/)).toBeTruthy();
  });

  it("hides the regional tab when no bundle is on sale", () => {
    open([]);
    expect(screen.queryByRole("tab", { name: "Regional" })).toBeNull();
  });
});
