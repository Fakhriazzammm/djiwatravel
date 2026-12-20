// @vitest-environment node
/**
 * PLAN-2026-12-20-002 / T3 — sanitiser tests for the server-side device signature.
 * The sanitiser is pure and must neutralise every malformed input without throwing.
 */
import { describe, expect, it } from "vitest";
import {
  DEVICE_PLATFORMS,
  deviceSignatureInputSchema,
  sanitizeDeviceSignature,
} from "@/lib/device-signature.server";

const NULLS = {
  devicePlatform: null,
  deviceBrowser: null,
  deviceModel: null,
};

const ALLOWED = /^[A-Za-z0-9 ._()+\-/]*$/;

describe("DEVICE_PLATFORMS / schema", () => {
  it("exposes the exact coarse platform enum", () => {
    expect(DEVICE_PLATFORMS).toEqual(["ios", "android", "desktop", "tablet", "other"]);
  });

  it("accepts any payload (including junk) without rejecting it", () => {
    expect(deviceSignatureInputSchema.safeParse(undefined).success).toBe(true);
    expect(deviceSignatureInputSchema.safeParse(null).success).toBe(true);
    expect(deviceSignatureInputSchema.safeParse("<script>").success).toBe(true);
    expect(deviceSignatureInputSchema.safeParse({ email: "x", userId: "y" }).success).toBe(true);
  });
});

describe("sanitizeDeviceSignature — platform clamping", () => {
  it("keeps enum platforms and is case-insensitive", () => {
    expect(sanitizeDeviceSignature({ platform: "iOS" }).devicePlatform).toBe("ios");
    expect(sanitizeDeviceSignature({ platform: " ANDROID " }).devicePlatform).toBe("android");
    expect(sanitizeDeviceSignature({ platform: "tablet" }).devicePlatform).toBe("tablet");
    expect(sanitizeDeviceSignature({ platform: "desktop" }).devicePlatform).toBe("desktop");
    expect(sanitizeDeviceSignature({ platform: "other" }).devicePlatform).toBe("other");
  });

  it("clamps out-of-enum strings to other", () => {
    expect(sanitizeDeviceSignature({ platform: "windows" }).devicePlatform).toBe("other");
    expect(sanitizeDeviceSignature({ platform: "<script>" }).devicePlatform).toBe("other");
  });

  it("treats a non-string platform (number/object) as other when the object is valid", () => {
    expect(sanitizeDeviceSignature({ platform: 42 }).devicePlatform).toBe("other");
    expect(sanitizeDeviceSignature({ platform: { evil: true } }).devicePlatform).toBe("other");
    expect(sanitizeDeviceSignature({}).devicePlatform).toBe("other");
  });
});

describe("sanitizeDeviceSignature — browser/model normalisation", () => {
  it("truncates a long browser string to 40 characters", () => {
    const long = "a".repeat(200);
    const result = sanitizeDeviceSignature({ platform: "ios", browser: long });
    expect(result.deviceBrowser).toHaveLength(40);
    expect(result.deviceBrowser).toBe("a".repeat(40));
  });

  it("truncates a long model string to 60 characters", () => {
    const long = "b".repeat(200);
    const result = sanitizeDeviceSignature({ platform: "android", model: long });
    expect(result.deviceModel).toHaveLength(60);
    expect(result.deviceModel).toBe("b".repeat(60));
  });

  it("strips control characters, angle brackets, emoji, and collapses spaces", () => {
    const raw = "Pixel\u0007\n8 <X> \u{1F600}  Pro";
    const result = sanitizeDeviceSignature({ platform: "android", model: raw });
    expect(result.deviceModel).toBe("Pixel8 X Pro");
    expect(ALLOWED.test(result.deviceModel ?? "")).toBe(true);
    expect(result.deviceModel).not.toMatch(/[<>\n\u0007\u{1F600}]/u);
  });

  it("keeps only the whitelisted character set for browser", () => {
    const result = sanitizeDeviceSignature({
      platform: "desktop",
      browser: "Chrome 131 <script>alert('x')</script> \u{1F680}",
    });
    expect(result.deviceBrowser).toBe("Chrome 131 scriptalert(x)/script");
    expect(ALLOWED.test(result.deviceBrowser ?? "")).toBe(true);
  });

  it("turns empty/whitespace browser and model into null", () => {
    expect(sanitizeDeviceSignature({ platform: "ios", browser: "   " }).deviceBrowser).toBeNull();
    expect(sanitizeDeviceSignature({ platform: "ios", model: "" }).deviceModel).toBeNull();
    expect(sanitizeDeviceSignature({ platform: "ios", browser: 123 }).deviceBrowser).toBeNull();
    expect(sanitizeDeviceSignature({ platform: "ios", model: ["x"] }).deviceModel).toBeNull();
  });
});

describe("sanitizeDeviceSignature — non-objects and junk", () => {
  it("returns all nulls for undefined, null, string, array, and number", () => {
    expect(sanitizeDeviceSignature(undefined)).toEqual(NULLS);
    expect(sanitizeDeviceSignature(null)).toEqual(NULLS);
    expect(sanitizeDeviceSignature("ios")).toEqual(NULLS);
    expect(sanitizeDeviceSignature(["ios"])).toEqual(NULLS);
    expect(sanitizeDeviceSignature(42)).toEqual(NULLS);
    expect(sanitizeDeviceSignature(true)).toEqual(NULLS);
  });

  it("ignores extra fields and returns exactly the three columns", () => {
    const result = sanitizeDeviceSignature({
      platform: "ios",
      browser: "Safari 18",
      model: "iPhone",
      email: "attacker@example.com",
      userId: "someone-else",
    });
    expect(result).toEqual({
      devicePlatform: "ios",
      deviceBrowser: "Safari 18",
      deviceModel: "iPhone",
    });
    expect(Object.keys(result)).toHaveLength(3);
  });

  it("never throws, even when a property getter throws", () => {
    const input = { platform: "ios" } as Record<string, unknown>;
    Object.defineProperty(input, "browser", {
      get() {
        throw new Error("boom");
      },
    });
    expect(() => sanitizeDeviceSignature(input)).not.toThrow();
    expect(sanitizeDeviceSignature(input)).toEqual(NULLS);
  });
});
