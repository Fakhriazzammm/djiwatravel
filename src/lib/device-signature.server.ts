/**
 * PLAN-2026-12-20-002 / T3 — server-side sanitiser for the coarse device signature.
 *
 * The browser sends an optional, untrusted `{platform, browser, model}` bag with an
 * order. This module is the only thing that turns it into the three nullable columns.
 * It is pure, never throws, never reads request headers, and never derives identity,
 * ownership, idempotency, or pricing from the values. Anything it cannot normalise is
 * dropped (null) so a malformed payload can never fail an order.
 */
import { z } from "zod";

/** Allowed coarse platforms; anything else is clamped to `"other"`. */
export const DEVICE_PLATFORMS = ["ios", "android", "desktop", "tablet", "other"] as const;

export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

export type SanitizedDeviceSignature = {
  devicePlatform: string | null;
  deviceBrowser: string | null;
  deviceModel: string | null;
};

/**
 * Accepts anything at all. The sanitiser neutralises it, so the field can stay open
 * and a bad value can never reject an otherwise valid order.
 */
export const deviceSignatureInputSchema = z.unknown().optional();

const BROWSER_MAX_LENGTH = 40;
const MODEL_MAX_LENGTH = 60;

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g;
/** Keep only characters a real OS/browser/model string can meaningfully contain. */
const DISALLOWED_CHARS = /[^A-Za-z0-9 ._()+\-/]/g;

function nullSignature(): SanitizedDeviceSignature {
  return { devicePlatform: null, deviceBrowser: null, deviceModel: null };
}

/** A plain object (not null, not an array). Arrays and primitives yield all-null. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Trim, lowercase, clamp to the enum; a non-string (or missing) platform becomes `"other"`. */
function cleanPlatform(value: unknown): string {
  if (typeof value !== "string") return "other";
  const normalized = value.trim().toLowerCase();
  return (DEVICE_PLATFORMS as readonly string[]).includes(normalized) ? normalized : "other";
}

/** Strip control/foreign characters, tidy spaces, enforce the length cap; blank -> null. */
function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(CONTROL_CHARS, "")
    .replace(DISALLOWED_CHARS, "")
    .replace(/ +/g, " ")
    .trim();
  if (cleaned === "") return null;
  return cleaned.slice(0, maxLength);
}

/**
 * Sanitise an untrusted client-supplied device signature. Pure and never-throwing:
 * every failure path returns nulls. The result has exactly the three column keys.
 */
export function sanitizeDeviceSignature(input: unknown): SanitizedDeviceSignature {
  try {
    if (!isPlainObject(input)) return nullSignature();
    return {
      devicePlatform: cleanPlatform(input["platform"]),
      deviceBrowser: cleanText(input["browser"], BROWSER_MAX_LENGTH),
      deviceModel: cleanText(input["model"], MODEL_MAX_LENGTH),
    };
  } catch {
    return nullSignature();
  }
}
