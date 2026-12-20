/**
 * PLAN-2026-12-20-002 / T2 — coarse, non-PII device signature.
 *
 * Derives `{platform, browser, model}` from a `navigator`-like object. The core
 * `deriveDeviceSignature` is synchronous and pure; `collectDeviceSignature` is the
 * async, never-throwing browser wrapper. This module is SSR-safe: it never touches
 * `window`, `localStorage`, or cookies, and never throws.
 *
 * Precedence: Client Hints first (`userAgentData`), then a coarse `userAgent`
 * fallback for platforms that do not expose Client Hints (iOS/Safari/Firefox).
 */

export type DevicePlatform = "ios" | "android" | "desktop" | "tablet" | "other";

export type DeviceSignature = {
  platform: DevicePlatform;
  browser: string | null;
  model: string | null;
};

export type DeviceBrand = { brand?: string; version?: string };

export type NavigatorLike = {
  userAgent?: string;
  userAgentData?: {
    brands?: ReadonlyArray<DeviceBrand>;
    mobile?: boolean;
    platform?: string;
    getHighEntropyValues?: (hints: string[]) => Promise<unknown>;
  };
  maxTouchPoints?: number;
  platform?: string;
};

export type HighEntropyValues = {
  model?: string;
  platformVersion?: string;
};

const OTHER: DeviceSignature = { platform: "other", browser: null, model: null };

/** Small budget for the optional Client Hints round-trip. */
const HIGH_ENTROPY_TIMEOUT_MS = 300;

/** Preference order: a specific brand wins over the generic Chromium/Not-A-Brand entries. */
const CH_BRAND_PRIORITY: ReadonlyArray<{ name: string; test: RegExp }> = [
  { name: "Chrome", test: /Google Chrome/i },
  { name: "Edge", test: /Microsoft Edge/i },
  { name: "Opera", test: /Opera/i },
  { name: "Samsung Internet", test: /Samsung Internet/i },
];

/** `Not A Brand` / `Not)A;Brand` / `Not_A Brand` plus bare `Chromium`. */
function isGenericBrand(brand: string): boolean {
  const value = brand.trim().toLowerCase();
  return value === "chromium" || value.startsWith("not");
}

function majorOf(version: string | undefined): string | null {
  const major = (version ?? "").split(".")[0];
  return major ? major : null;
}

function formatBrand(name: string, version: string | undefined): string {
  const major = majorOf(version);
  return major ? `${name} ${major}` : name;
}

function platformFromHints(data: NonNullable<NavigatorLike["userAgentData"]>): DevicePlatform {
  const platform = data.platform;
  if (platform === "Android") return "android";
  if (platform === "Windows" || platform === "macOS" || platform === "Linux" || platform === "Chrome OS") {
    return "desktop";
  }
  // Unknown platform, including `mobile === true` without a recognized platform.
  return "other";
}

function browserFromBrands(brands: ReadonlyArray<DeviceBrand> | undefined): string | null {
  if (!Array.isArray(brands)) return null;
  for (const candidate of CH_BRAND_PRIORITY) {
    const hit = brands.find(
      (entry) => typeof entry?.brand === "string" && candidate.test.test(entry.brand),
    );
    if (hit && typeof hit.brand === "string") return formatBrand(candidate.name, hit.version);
  }
  // No well-known brand: keep the first non-generic label rather than dropping it.
  const specific = brands.find(
    (entry) => typeof entry?.brand === "string" && !isGenericBrand(entry.brand),
  );
  if (specific && typeof specific.brand === "string") {
    return formatBrand(specific.brand, specific.version);
  }
  return null;
}

function modelFromHighEntropy(highEntropy: HighEntropyValues | undefined): string | null {
  const model = highEntropy?.model;
  if (typeof model !== "string") return null;
  const trimmed = model.trim();
  return trimmed === "" ? null : trimmed;
}

function platformFromUserAgent(userAgent: string, maxTouchPoints: number | undefined): DevicePlatform {
  if (/iPhone|iPod/i.test(userAgent)) return "ios";
  if (/iPad/i.test(userAgent)) return "tablet";
  if (/Android/i.test(userAgent)) {
    return /Mobile/i.test(userAgent) ? "android" : "tablet";
  }
  // iPadOS 13+ masquerades as desktop macOS; multi-touch gives it away.
  if (/Macintosh/i.test(userAgent) && typeof maxTouchPoints === "number" && maxTouchPoints > 1) {
    return "tablet";
  }
  if (/Windows|Macintosh|X11|CrOS/i.test(userAgent)) return "desktop";
  return "other";
}

function browserFromUserAgent(userAgent: string): string | null {
  const patterns: ReadonlyArray<[RegExp, string]> = [
    [/CriOS\/(\d+)/, "Chrome"],
    [/FxiOS\/(\d+)/, "Firefox"],
    [/Firefox\/(\d+)/, "Firefox"],
    [/EdgiOS\/(\d+)/, "Edge"],
    [/Edg\/(\d+)/, "Edge"],
    [/OPiOS\/(\d+)/, "Opera"],
    [/OPR\/(\d+)/, "Opera"],
    [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  ];
  for (const [pattern, name] of patterns) {
    const match = userAgent.match(pattern);
    const major = match?.[1];
    if (major) return `${name} ${major}`;
  }
  const version = userAgent.match(/Version\/(\d+)/)?.[1];
  if (version && /Safari/i.test(userAgent)) return `Safari ${version}`;
  return null;
}

/**
 * Pure, synchronous, never-throwing extraction. `env` is any `navigator`-like object;
 * an absent/blank env yields `{platform:"other",browser:null,model:null}`.
 */
export function deriveDeviceSignature(
  env?: NavigatorLike | null,
  highEntropy?: HighEntropyValues,
): DeviceSignature {
  try {
    if (!env) return OTHER;

    const userAgent = typeof env.userAgent === "string" ? env.userAgent : "";
    const userAgentData = env.userAgentData;
    const hasClientHints =
      !!userAgentData &&
      (typeof userAgentData.platform === "string" || Array.isArray(userAgentData.brands));

    if (!hasClientHints && userAgent === "") return OTHER;

    // Client Hints take precedence when present.
    if (hasClientHints && userAgentData) {
      return {
        platform: platformFromHints(userAgentData),
        browser: browserFromBrands(userAgentData.brands),
        model: modelFromHighEntropy(highEntropy),
      };
    }

    // Coarse User-Agent fallback: no OS model is derivable this way.
    return {
      platform: platformFromUserAgent(userAgent, env.maxTouchPoints),
      browser: browserFromUserAgent(userAgent),
      model: null,
    };
  } catch {
    return OTHER;
  }
}

/**
 * Browser wrapper: reads the live `navigator`, optionally asks for high-entropy
 * Client Hints (bounded by a 300 ms timeout), and never throws. Server-side
 * rendering returns the neutral "other" signature.
 */
export async function collectDeviceSignature(): Promise<DeviceSignature> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- SSR: navigator may be absent.
    if (typeof navigator === "undefined" || navigator === null) return OTHER;

    const nav = navigator as unknown as NavigatorLike;
    let highEntropy: HighEntropyValues | undefined;

    const uaData = nav.userAgentData;
    if (typeof uaData?.getHighEntropyValues === "function") {
      try {
        const hints = await Promise.race([
          uaData.getHighEntropyValues(["model", "platformVersion"]),
          new Promise<undefined>((resolve) => {
            setTimeout(() => resolve(undefined), HIGH_ENTROPY_TIMEOUT_MS);
          }),
        ]);
        if (hints && typeof hints === "object") {
          highEntropy = hints as HighEntropyValues;
        }
      } catch {
        highEntropy = undefined;
      }
    }

    return deriveDeviceSignature(nav, highEntropy);
  } catch {
    return OTHER;
  }
}
