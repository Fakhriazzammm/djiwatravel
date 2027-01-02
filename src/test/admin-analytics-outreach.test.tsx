// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics-engagement.fn", () => ({
  getMemberActivity: async () => ({ pages: [], trail: [], source: null }),
  getOutreachAudience: async () => ({
    emails: ["a@contoh.id"],
    accounts: 1,
    push: 1,
    emailable: 1,
  }),
}));
vi.mock("@/lib/admin-email.fn", () => ({ sendAdminEmailBroadcast: vi.fn() }));
vi.mock("@/lib/admin-notify-compose.fn", () => ({ sendAdminNotify: vi.fn() }));

import { UserSections } from "@/components/admin-analytics-extra";

const member = (id: string, email: string) => ({
  id,
  email,
  name: null,
  visits: 2,
  activeDays: 1,
  lastSeen: new Date().toISOString(),
  topPage: "/",
  device: "mobile · web",
  orders: 1,
  spendIdr: 1000,
  whatsapp: null,
  firstSeen: null,
});
const empty = { columns: [], rows: [] };
const data = {
  kpi: [],
  stickiness: [],
  members: [member("1", "a@contoh.id"), member("2", "b@contoh.id")],
  daily: [],
  features: [],
  journey: [],
  speed: [],
  destinations: [],
  spend: [],
  profile: [],
  hours: Array(24).fill(0),
  interest: empty,
  actions: [],
  expiring: empty,
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
});
afterEach(cleanup);

describe("analytics outreach popup", () => {
  it("opens for one user without leaving the page", async () => {
    render(<UserSections data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Push ke a@contoh.id" }));
    expect(await screen.findByText("Kirim ke 1 pelanggan")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kirim sekarang" })).toBeTruthy();
  });

  it("opens in bulk for the ticked users", async () => {
    render(<UserSections data={data} />);
    fireEvent.click(screen.getByLabelText("Pilih semua"));
    fireEvent.click(screen.getByRole("button", { name: "Email massal (2)" }));
    expect(await screen.findByText("Kirim ke 2 pelanggan")).toBeTruthy();
    const pressed = (name: RegExp) =>
      screen.getByRole("button", { name }).getAttribute("aria-pressed");
    expect(pressed(/Push notifikasi/)).toBe("false");
    expect(pressed(/Email \d|Email.*(penerima|memuat)/)).toBe("true");
  });
});
