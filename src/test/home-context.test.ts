import { describe, expect, it } from "vitest";
import { buildHomeContext } from "../lib/home-context";
import type { EsimWalletCard } from "../lib/esim-home-wallet";
import type { HomeTripWidget } from "../lib/my-trips-home";

const card = (over: Partial<EsimWalletCard>): EsimWalletCard => ({
  id: "o1",
  kind: "active",
  status: "ACTIVE" as EsimWalletCard["status"],
  flag: "🇯🇵",
  location: "Jepang",
  headline: "1,7 GB",
  caption: "tersisa dari 5 GB",
  percent: 34,
  tone: "normal",
  usedLabel: null,
  timeLabel: null,
  measuredAt: null,
  target: { kind: "list" },
  action: { kind: "link", label: "Lihat", target: { kind: "list" }, primary: false },
  packageId: "p1",
  ...over,
});

const trip = (over: Partial<Extract<HomeTripWidget, { kind: "trip" }>> = {}): HomeTripWidget => ({
  kind: "trip",
  tripId: "t1",
  title: "Tokyo Trip",
  destination: "Jepang",
  status: "upcoming",
  countdown: "H-12",
  dateRange: "19-23 Des",
  travelers: 1,
  checklistDone: 0,
  checklistTotal: 0,
  nextStep: { label: "x", hint: "y" },
  dayLabel: null,
  agenda: null,
  timeline: [],
  todayAgendaCount: 0,
  agendaCount: 5,
  bookingCount: 0,
  budget: { set: false, remainingMinor: 0, currency: "IDR" },
  route: null,
  ...over,
});

describe("buildHomeContext", () => {
  it("falls back to the start card with an itinerary shortcut when nothing is known", () => {
    const ctx = buildHomeContext(null, null);
    expect(ctx.id).toBe("start");
    expect(ctx.secondary?.action.kind).toBe("new-trip");
  });

  it("asks for an eSIM when a trip has none for its destination", () => {
    const ctx = buildHomeContext([], trip());
    expect(ctx.id).toBe("trip-needs-esim");
    expect(ctx.cta.action).toEqual({ kind: "quick-esim", code: "JP" });
  });

  it("does not nag when an active eSIM already covers the trip destination", () => {
    const ctx = buildHomeContext([card({})], trip());
    expect(ctx.id).toBe("esim-active");
  });

  it("points an empty itinerary at the itinerary editor", () => {
    const ctx = buildHomeContext([card({})], trip({ agendaCount: 0 }));
    expect(ctx.id).toBe("trip-empty-itinerary");
    expect(ctx.cta.action).toEqual({ kind: "itinerary", tripId: "t1" });
  });

  it("ranks low quota and ready-to-install above trip prompts", () => {
    expect(buildHomeContext([card({ kind: "low" })], trip()).id).toBe("esim-low");
    expect(buildHomeContext([card({ kind: "ready" })], trip()).id).toBe("esim-ready");
  });

  it("offers a rebuy when only expired eSIMs exist", () => {
    expect(buildHomeContext([card({ kind: "expired" })], null).id).toBe("esim-expired");
  });

  it("skips the eSIM prompt while a trip is already under way", () => {
    expect(buildHomeContext([], trip({ status: "ongoing" })).id).toBe("start");
  });
});
