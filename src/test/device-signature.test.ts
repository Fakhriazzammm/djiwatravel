// @vitest-environment node
/**
 * PLAN-2026-12-20-002 / T2 — parser tests for the pure, SSR-safe device signature helper.
 * Node environment: the helper must not depend on a DOM.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  collectDeviceSignature,
  deriveDeviceSignature,
  type DeviceSignature,
  type NavigatorLike,
} from "@/lib/device-signature";

const OTHER: DeviceSignature = { platform: "other", browser: null, model: null };

const IPHONE_SAFARI_18 =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPADOS_AS_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const FIREFOX_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0";
const CHROME_DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ANDROID_CHROME_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const CHROME_BRANDS = [
  { brand: "Not A Brand", version: "99" },
  { brand: "Chromium", version: "131" },
  { brand: "Google Chrome", version: "131" },
];

function androidHints(
  getHighEntropyValues?: (hints: string[]) => Promise<unknown>,
): NavigatorLike {
  return {
    userAgent: ANDROID_CHROME_UA,
    maxTouchPoints: 5,
    userAgentData: {
      platform: "Android",
      mobile: true,
      brands: CHROME_BRANDS,
      ...(getHighEntropyValues ? { getHighEntropyValues } : {}),
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("deriveDeviceSignature — fallback User-Agent", () => {
  it("detects iPhone Safari 18 with no model", () => {
    const signature = deriveDeviceSignature({ userAgent: IPHONE_SAFARI_18 });
    expect(signature).toEqual({ platform: "ios", browser: "Safari 18", model: null });
  });

  it("treats iPadOS masquerading as Mac (multi-touch) as a tablet", () => {
    const signature = deriveDeviceSignature({ userAgent: IPADOS_AS_MAC, maxTouchPoints: 5 });
    expect(signature).toEqual({ platform: "tablet", browser: "Safari 17", model: null });
  });

  it("keeps a plain Macintosh (no multi-touch) as desktop", () => {
    const signature = deriveDeviceSignature({ userAgent: IPADOS_AS_MAC, maxTouchPoints: 0 });
    expect(signature.platform).toBe("desktop");
  });

  it("detects desktop Windows Chrome", () => {
    const signature = deriveDeviceSignature({ userAgent: CHROME_DESKTOP });
    expect(signature.platform).toBe("desktop");
    expect(signature.model).toBeNull();
  });

  it("detects desktop Firefox with its major version", () => {
    const signature = deriveDeviceSignature({ userAgent: FIREFOX_DESKTOP });
    expect(signature).toEqual({ platform: "desktop", browser: "Firefox 131", model: null });
  });

  it("classifies an Android phone UA as android", () => {
    const signature = deriveDeviceSignature({ userAgent: ANDROID_CHROME_UA, maxTouchPoints: 5 });
    expect(signature.platform).toBe("android");
  });

  it("classifies an Android UA without 'Mobile' as a tablet", () => {
    const tabletUa = "Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    const signature = deriveDeviceSignature({ userAgent: tabletUa });
    expect(signature.platform).toBe("tablet");
  });
});

describe("deriveDeviceSignature — Client Hints precedence", () => {
  it("uses Android Chrome hints plus the high-entropy model", () => {
    const signature = deriveDeviceSignature(
      androidHints(),
      { model: "Pixel 8", platformVersion: "14" },
    );
    expect(signature).toEqual({ platform: "android", browser: "Chrome 131", model: "Pixel 8" });
  });

  it("returns a null model when no high-entropy values were supplied", () => {
    const signature = deriveDeviceSignature(androidHints());
    expect(signature).toEqual({ platform: "android", browser: "Chrome 131", model: null });
  });

  it("treats a blank high-entropy model as null", () => {
    const signature = deriveDeviceSignature(androidHints(), { model: "   " });
    expect(signature.model).toBeNull();
  });

  it("maps desktop platform hints and ignores generic Chromium/Not-A-Brand brands", () => {
    const signature = deriveDeviceSignature({
      userAgent: CHROME_DESKTOP,
      userAgentData: { platform: "Windows", mobile: false, brands: CHROME_BRANDS },
    });
    expect(signature).toEqual({ platform: "desktop", browser: "Chrome 131", model: null });
  });

  it("maps unknown platform with mobile=true to other", () => {
    const signature = deriveDeviceSignature({
      userAgent: "weird-agent",
      userAgentData: { platform: "Fuchsia", mobile: true, brands: CHROME_BRANDS },
    });
    expect(signature.platform).toBe("other");
    expect(signature.browser).toBe("Chrome 131");
  });
});

describe("deriveDeviceSignature — safe on empty/unknown/SSR input", () => {
  it("returns the neutral signature for an undefined env (SSR)", () => {
    expect(deriveDeviceSignature(undefined)).toEqual(OTHER);
  });

  it("returns the neutral signature for a null env", () => {
    expect(deriveDeviceSignature(null)).toEqual(OTHER);
  });

  it("returns the neutral signature for an empty env", () => {
    expect(deriveDeviceSignature({})).toEqual(OTHER);
  });

  it("returns the neutral signature for an empty User-Agent", () => {
    expect(deriveDeviceSignature({ userAgent: "" })).toEqual(OTHER);
  });

  it("returns the neutral signature for an unrecognized User-Agent", () => {
    expect(deriveDeviceSignature({ userAgent: "SomeRandomAgent/1.0" })).toEqual(OTHER);
  });

  it("never throws when reading env properties throws", () => {
    const env = {} as NavigatorLike;
    Object.defineProperty(env, "userAgent", {
      get() {
        throw new Error("boom");
      },
    });
    expect(() => deriveDeviceSignature(env)).not.toThrow();
    expect(deriveDeviceSignature(env)).toEqual(OTHER);
  });
});

describe("collectDeviceSignature — SSR-safe wrapper", () => {
  it("returns the neutral signature when navigator is undefined", async () => {
    vi.stubGlobal("navigator", undefined);
    await expect(collectDeviceSignature()).resolves.toEqual(OTHER);
  });

  it("falls back to platform/browser hints when getHighEntropyValues rejects", async () => {
    vi.stubGlobal(
      "navigator",
      androidHints(() => Promise.reject(new Error("permission denied"))),
    );
    const signature = await collectDeviceSignature();
    expect(signature).toEqual({ platform: "android", browser: "Chrome 131", model: null });
  });

  it("does not hang or throw when getHighEntropyValues never resolves", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "navigator",
      androidHints(() => new Promise(() => {})),
    );

    const pending = collectDeviceSignature();
    await vi.advanceTimersByTimeAsync(300);
    const signature = await pending;

    expect(signature).toEqual({ platform: "android", browser: "Chrome 131", model: null });
  });

  it("uses high-entropy values when they resolve in time", async () => {
    vi.stubGlobal(
      "navigator",
      androidHints(() => Promise.resolve({ model: "Pixel 8", platformVersion: "14" })),
    );
    const signature = await collectDeviceSignature();
    expect(signature).toEqual({ platform: "android", browser: "Chrome 131", model: "Pixel 8" });
  });
});
