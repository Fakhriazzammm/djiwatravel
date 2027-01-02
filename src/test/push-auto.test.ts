// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { autoEnablePush, disablePush } from "@/lib/pwa-client";

const requestPermission = vi.fn(async () => "denied");
const stub = (permission: string) =>
  vi.stubGlobal("Notification", { permission, requestPermission });

beforeEach(() => {
  window.localStorage.clear();
  requestPermission.mockClear();
  vi.stubGlobal("PushManager", function PushManager() {});
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { ready: new Promise(() => {}) },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("automatic push registration", () => {
  it("asks on the first tap only, once per device", () => {
    stub("default");
    autoEnablePush("key");
    expect(requestPermission).not.toHaveBeenCalled();
    window.dispatchEvent(new MouseEvent("click"));
    window.dispatchEvent(new MouseEvent("click"));
    autoEnablePush("key");
    window.dispatchEvent(new MouseEvent("click"));
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });

  it("stays off after the customer turned it off", () => {
    stub("default");
    void disablePush();
    autoEnablePush("key");
    window.dispatchEvent(new MouseEvent("click"));
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("never asks again once blocked", () => {
    stub("denied");
    autoEnablePush("key");
    window.dispatchEvent(new MouseEvent("click"));
    expect(requestPermission).not.toHaveBeenCalled();
  });
});
