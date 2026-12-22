import { describe, expect, it } from "vitest";
import { packageCards } from "@/lib/esim-package-view";

const day = 864e5;
const now = Date.UTC(2026, 11, 23);
const row = (over: Partial<Parameters<typeof packageCards>[0][number]> = {}) => ({
  reference: "R1",
  status: "active",
  allowanceMb: 500,
  usedMb: 100,
  activatedAt: null,
  expiresAt: new Date(now + 10 * day).toISOString(),
  ...over,
});

describe("packageCards", () => {
  it("labels the first package as main and later ones as top-ups", () => {
    const cards = packageCards([row(), row({ reference: "R2" }), row({ reference: "R3" })], now);
    expect(cards.map((c) => c.title)).toEqual([
      "Paket utama",
      "Tambah kuota #1",
      "Tambah kuota #2",
    ]);
  });

  it("computes used percent and days left from the stored reading", () => {
    const [card] = packageCards([row()], now);
    expect(card).toMatchObject({
      usedPercent: 20,
      daysLeft: 10,
      stateLabel: "Aktif",
      tone: "live",
    });
  });

  it("shows no bar without a reading and no days before activation", () => {
    const [card] = packageCards(
      [row({ usedMb: null, expiresAt: null, status: "pending_activation" })],
      now,
    );
    expect(card).toMatchObject({ usedPercent: null, daysLeft: null, tone: "idle" });
  });

  it("clamps over-use and marks exhausted packages as done", () => {
    const [card] = packageCards([row({ usedMb: 900, status: "exhausted" })], now);
    expect(card).toMatchObject({ usedPercent: 100, tone: "done" });
  });
});
