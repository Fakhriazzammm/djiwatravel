import { describe, expect, it } from "vitest";
import { buildTrackedLink, journeyLabels, toCsv, trafficAlerts } from "@/lib/traffic-growth";

describe("traffic growth", () => {
  it("groups journeys by normalized steps and ignores single-page sessions", () => {
    const rows = journeyLabels([
      ["/", "/destination/jp", "/plan/JP_3_7"],
      ["/", "/destination/sg", "/plan/SG-1"],
      ["/", "/"],
      ["/explore"],
    ]);
    expect(rows).toEqual([{ label: "/ → /destination/* → /plan/*", value: 2 }]);
  });

  it("alerts only on meaningful volumes", () => {
    const quiet = {
      views24h: 1,
      viewsPrev24h: 5,
      unknownBots24h: 9,
      unknownBotsPrev24h: 1,
      checkoutStarts24h: 1,
      orders24h: 1,
      trackedOrders24h: 0,
    };
    expect(trafficAlerts(quiet)).toEqual([]);
    const keys = trafficAlerts({
      views24h: 20,
      viewsPrev24h: 100,
      unknownBots24h: 900,
      unknownBotsPrev24h: 100,
      checkoutStarts24h: 4,
      orders24h: 0,
      trackedOrders24h: 0,
    }).map((a) => a.key);
    expect(keys).toEqual(["views-drop", "bot-spike", "checkout-stuck"]);
    expect(
      trafficAlerts({ ...quiet, orders24h: 5, trackedOrders24h: 2 }).map((a) => a.key),
    ).toEqual(["tracking-low"]);
  });

  it("builds tracked links with safe slugs", () => {
    expect(
      buildTrackedLink({
        origin: "https://djiwatravel.com",
        path: "destination/jp",
        source: "Instagram",
        medium: "",
        campaign: "Natal 2026!",
      }),
    ).toBe(
      "https://djiwatravel.com/destination/jp?utm_source=instagram&utm_medium=social&utm_campaign=natal-2026",
    );
    expect(
      buildTrackedLink({
        origin: "https://djiwatravel.com",
        path: "/",
        source: "",
        medium: "",
        campaign: "x",
      }),
    ).toBeNull();
  });

  it("neutralises spreadsheet formulas in CSV", () => {
    expect(toCsv(["k"], [['=HYPERLINK("x")'], ["a,b"], [5]])).toBe(
      'k\n"\'=HYPERLINK(""x"")"\n"a,b"\n5',
    );
  });
});
