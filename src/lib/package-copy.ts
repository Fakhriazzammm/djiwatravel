import type { ResellerCatalogPackage } from "@/lib/esim-access-catalog";
import { BYTES_PER_GB, BYTES_PER_MB, isUnlimitedVolume } from "./data-allowance";
const regionNames =
  typeof Intl !== "undefined" && Intl.DisplayNames
    ? new Intl.DisplayNames(["id-ID"], { type: "region" })
    : null;
const codeNames: Record<string, string> = {
  Spain: "Spanyol",
  Europe: "Eropa",
  Japan: "Jepang",
  Global: "Global",
  Macao: "Makau",
  JP: "Jepang",
  ES: "Spanyol",
  NO: "Norwegia",
  RS: "Serbia",
  HK: "Hong Kong",
  MO: "Makau",
  TW: "Taiwan",
  SG: "Singapura",
  TH: "Thailand",
  KR: "Korea Selatan",
  CN: "Tiongkok",
  US: "Amerika Serikat",
  AU: "Australia",
  GB: "Inggris",
  ID: "Indonesia",
  MY: "Malaysia",
  SA: "Arab Saudi",
};
export function localizedCountryName(code: string, fallback = "Negara lain") {
  const trimmed = code.trim();
  const normalized = trimmed.toUpperCase();
  const explicitName = codeNames[trimmed] ?? codeNames[normalized];
  if (explicitName) return explicitName;
  if (!/^[A-Z]{2}$/.test(normalized)) return fallback;
  try {
    return regionNames?.of(normalized) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Full Indonesian country names for customer-facing order coverage. */
export function locationCodesLabel(locationCodes: readonly string[] | null | undefined) {
  const names = (locationCodes ?? [])
    .map((code) => code.trim())
    .filter(Boolean)
    .map((code) => localizedCountryName(code, code));
  return names.join(", ") || "Regional";
}
/**
 * What makes two packages of the same size different, read from the provider's own name. eSIM
 * Access marks variants in parentheses — "(IIJ)" is the carrier, "(nonhkip)" is a non-HK-IP
 * routing — and Firsty names carry no marker at all. Nothing is invented: no marker, no pill.
 */
export function packageVariantLabel(name: string): string | null {
  const match = /\(([^)]{2,24})\)/.exec(name);
  if (!match) return null;
  const raw = match[1]!.trim();
  const lower = raw.toLowerCase();
  if (lower === "nonhkip") return "Non-HK IP";
  if (lower === "iij") return "Jaringan IIJ";
  if (/^\d+\s*areas?$/.test(lower)) return `${raw.replace(/areas?/i, "area")}`;
  if (lower === "usip") return "IP AS";
  if (lower === "myip") return "IP Malaysia";
  if (lower === "auip") return "IP Australia";
  if (lower === "mainland hk macao") return "Tiongkok daratan, HK, Makau";
  return raw;
}

function trimPrefix(name: string) {
  // Provider names append quota/policy noise ("1GB/Day FUP1Mbps", "1 GB 7 Days"); drop it all.
  return name.replace(/\s+\d+(?:\.\d+)?\s*(?:GB|MB|KB)\b.*$/i, "").trim();
}
export function packageDataLabel(
  pkg: Pick<ResellerCatalogPackage, "name" | "volumeBytes" | "unlimited">,
) {
  if (packageIsUnlimited(pkg)) return "Data unlimited";
  if (!Number.isFinite(pkg.volumeBytes) || pkg.volumeBytes <= 0) return "Kuota belum tersedia";
  const gb = packageDisplayedGb(pkg.volumeBytes);
  return gb >= 1
    ? `${Math.round(gb)} GB data`
    : `${Math.max(1, Math.round(pkg.volumeBytes / BYTES_PER_MB))} MB data`;
}

/**
 * Unmetered plans are those the catalogue boundary already normalised (provider flag, "Unlimited"
 * name) plus older cached records that only carry the 999 GiB volume sentinel. The label must not
 * infer "unlimited" from a marketing name by itself: a zero-volume package is unknown, not free.
 */
export function packageIsUnlimited(
  pkg: { volumeBytes: number } & { unlimited?: boolean },
): boolean {
  return pkg.unlimited === true || isUnlimitedVolume(pkg.volumeBytes);
}

/** GB quantity used in the catalog label, rounded to the same whole-GB amount customers see. */
export function packageDisplayedGb(volumeBytes: number): number {
  const gb = volumeBytes / BYTES_PER_GB;
  // Providers sell "1 GB" as 1,000 MB (0.977 GiB): within 3% of a whole GB it is that GB.
  return gb >= 0.97 ? Math.max(1, Math.round(gb)) : gb;
}

export function packageDestinationLabel(
  pkg: Pick<ResellerCatalogPackage, "name" | "locationCodes">,
) {
  const prefix = trimPrefix(pkg.name);
  const [onlyCode] = pkg.locationCodes.length === 1 ? pkg.locationCodes : [];
  const single = onlyCode ? localizedCountryName(onlyCode, "") : "";
  if (single) return single;
  const localizedPrefix = codeNames[prefix] ?? prefix;
  if (localizedPrefix && !/^global\d*$/i.test(localizedPrefix)) return localizedPrefix;
  const names = pkg.locationCodes.map((code) => localizedCountryName(code)).filter(Boolean);
  if (names.length === 1) return names[0];
  if (names.length > 1) return `Regional · ${names.length} negara`;
  return "Internasional";
}
export function packageCoverageLabel(pkg: Pick<ResellerCatalogPackage, "locationCodes">) {
  const names = pkg.locationCodes.map((code) => localizedCountryName(code)).filter(Boolean);
  if (names.length === 0) return "Cakupan internasional";
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} + ${names.length - 2} negara lainnya`;
}
