// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ user: { id: "u1" } as { id: string } | null }));
const enablePush = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/hooks/use-pwa", () => ({
  usePwaConfig: () => ({ config: { pushEnabled: true }, pushPublicKey: "key" }),
}));
vi.mock("@/lib/use-better-auth-user", () => ({
  useBetterAuthUser: () => ({ user: state.user }),
}));
vi.mock("@/lib/pwa-client", () => ({
  enablePush,
  disablePush: vi.fn(),
  pushSupported: () => true,
  pushSubscribed: async () => false,
}));

import { PushOptInPrompt } from "@/components/push-opt-in-row";

beforeEach(() => {
  state.user = { id: "u1" };
  window.localStorage.clear();
  vi.stubGlobal("Notification", { permission: "default" });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("push opt-in prompt", () => {
  it("subscribes only after the tap, then disappears", async () => {
    render(<PushOptInPrompt />);
    const button = await screen.findByRole("button", { name: "Aktifkan" });
    expect(enablePush).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByText("Aktifkan notifikasi")).toBeNull());
    expect(enablePush).toHaveBeenCalledWith("key");
  });

  it("stays closed once dismissed", async () => {
    render(<PushOptInPrompt />);
    fireEvent.click(await screen.findByLabelText("Tutup ajakan notifikasi"));
    cleanup();
    render(<PushOptInPrompt />);
    await Promise.resolve();
    expect(screen.queryByText("Aktifkan notifikasi")).toBeNull();
  });

  it("is hidden from guests", async () => {
    state.user = null;
    render(<PushOptInPrompt />);
    await Promise.resolve();
    expect(screen.queryByText("Aktifkan notifikasi")).toBeNull();
  });
});
