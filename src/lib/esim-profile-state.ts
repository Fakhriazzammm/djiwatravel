/**
 * Honest eSIM profile state: the one vocabulary every customer and admin surface reads.
 *
 * Plan decisions D5/D6: a provider product name never appears in a label, and a profile is only
 * ever "ready", "used", "replaced", "expired" or "reported installed by the customer". We never
 * claim an eSIM is installed without evidence. Legacy provider tokens (RELEASED, ENABLED, ...) stay
 * readable for the other providers and normalize into this vocabulary.
 */

export const READY_TO_INSTALL = "READY_TO_INSTALL" as const;
export const CODE_USED = "CODE_USED" as const;
export const INSTALLED_REPORTED = "INSTALLED_REPORTED" as const;
export const SUPERSEDED = "SUPERSEDED" as const;
export const EXPIRED = "EXPIRED" as const;

export type EsimProfileState =
  | typeof READY_TO_INSTALL
  | typeof CODE_USED
  | typeof INSTALLED_REPORTED
  | typeof SUPERSEDED
  | typeof EXPIRED;

export const ESIM_PROFILE_STATES: readonly EsimProfileState[] = [
  READY_TO_INSTALL,
  CODE_USED,
  INSTALLED_REPORTED,
  SUPERSEDED,
  EXPIRED,
];

export type EsimProfileStateTone = "success" | "warning" | "info" | "danger" | "muted";

/** Indonesian, vendor-free wording. The only labels surfaced to a customer. */
export const ESIM_PROFILE_STATE_LABEL: Record<EsimProfileState, string> = {
  [READY_TO_INSTALL]: "Siap dipasang",
  [CODE_USED]: "Kode sudah terpakai",
  [INSTALLED_REPORTED]: "Terpasang (dilaporkan pelanggan)",
  [SUPERSEDED]: "Diganti",
  [EXPIRED]: "Kedaluwarsa",
};

export const ESIM_PROFILE_STATE_TONE: Record<EsimProfileState, EsimProfileStateTone> = {
  [READY_TO_INSTALL]: "info",
  [CODE_USED]: "warning",
  [INSTALLED_REPORTED]: "success",
  [SUPERSEDED]: "muted",
  [EXPIRED]: "muted",
};

export function esimProfileStateLabel(state: EsimProfileState): string {
  return ESIM_PROFILE_STATE_LABEL[state];
}

/** An install telemetry row from `esim_install_events`, as a bare value or a partial record. */
export type EsimInstallEventLike =
  string | { type?: string | null; event?: string | null; name?: string | null };

export type DeriveProfileStateInput = {
  /** Last persisted/profile status, honest state or legacy provider token. */
  profileStatus?: string | null;
  /** Whether the QR code may still be shown; false with no stronger signal means unusable. */
  installable?: boolean | null;
  /** Set by a re-issue when this profile was replaced by a newer one. */
  supersededAt?: string | number | Date | null;
  /** Activation/validity expiry, checked against `now`. */
  expiresAt?: string | number | Date | null;
  /** Install telemetry: qr_viewed, install_link_opened, customer_reported_failed, ... */
  events?: readonly EsimInstallEventLike[] | null;
  now?: number;
};

const EXPIRY_STATUSES = new Set([
  "EXPIRED",
  "USED_EXPIRED",
  "UNUSED_EXPIRED",
  "DELETED",
  "DISABLED",
  "REVOKED",
  "CANCELLED",
]);
const CODE_USED_EVENTS = new Set(["CODE_USED", "PROVIDER_CODE_USED", "CUSTOMER_REPORTED_FAILED"]);
const INSTALLED_EVENTS = new Set([
  "INSTALLED_REPORTED",
  "CUSTOMER_CONFIRMED_INSTALLED",
  "CUSTOMER_REPORTED_INSTALLED",
]);
const INSTALLED_STATUSES = new Set(["INSTALLED_REPORTED", "ENABLED", "IN_USE", "USED_UP"]);

function timeOf(value: string | number | Date | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizedEventType(event: EsimInstallEventLike): string {
  const raw =
    typeof event === "string"
      ? event
      : event && typeof event === "object"
        ? (event.type ?? event.event ?? event.name ?? "")
        : "";
  return String(raw)
    .trim()
    .replace(/[-\s]+/g, "_")
    .toUpperCase();
}

/**
 * The single transition rule. Priority is deliberate:
 * EXPIRED > SUPERSEDED > CODE_USED > INSTALLED_REPORTED > READY_TO_INSTALL.
 * A replaced-and-also-expired profile reads "kedaluwarsa", and a consumed code never reads
 * "terpasang" just because the customer tapped the confirm button.
 */
export function deriveProfileState(input: DeriveProfileStateInput = {}): EsimProfileState {
  const status = String(input.profileStatus ?? "")
    .trim()
    .toUpperCase();
  const now = input.now ?? Date.now();
  const expiresAt = timeOf(input.expiresAt);
  const superseded =
    input.supersededAt !== null && input.supersededAt !== undefined && input.supersededAt !== "";
  const events = input.events ?? [];

  if (EXPIRY_STATUSES.has(status) || (expiresAt !== null && expiresAt <= now)) return EXPIRED;
  if (superseded || status === "SUPERSEDED") return SUPERSEDED;

  const codeUsed =
    status === "CODE_USED" ||
    events.some((event) => CODE_USED_EVENTS.has(normalizedEventType(event)));
  if (codeUsed) return CODE_USED;

  const installed =
    INSTALLED_STATUSES.has(status) ||
    events.some((event) => INSTALLED_EVENTS.has(normalizedEventType(event)));
  if (installed) return INSTALLED_REPORTED;

  // The provider says this profile can no longer be installed and nothing more specific applies.
  if (input.installable === false) return CODE_USED;
  return READY_TO_INSTALL;
}
