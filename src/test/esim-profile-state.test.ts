import { describe, expect, it } from "vitest";
import {
  CODE_USED,
  ESIM_PROFILE_STATES,
  ESIM_PROFILE_STATE_LABEL,
  ESIM_PROFILE_STATE_TONE,
  EXPIRED,
  INSTALLED_REPORTED,
  READY_TO_INSTALL,
  SUPERSEDED,
  deriveProfileState,
  esimProfileStateLabel,
} from "@/lib/esim-profile-state";

const NOW = Date.UTC(2026, 11, 20, 0, 0, 0); // 2026-12-20
const PAST = NOW - 86_400_000; // one day before
const FUTURE = NOW + 86_400_000;

describe("deriveProfileState", () => {
  it("defaults a fresh installable profile to READY_TO_INSTALL", () => {
    expect(deriveProfileState({ now: NOW })).toBe(READY_TO_INSTALL);
    expect(
      deriveProfileState({ profileStatus: READY_TO_INSTALL, installable: true, now: NOW }),
    ).toBe(READY_TO_INSTALL);
  });

  it("keeps legacy provider tokens readable as ready to install", () => {
    expect(deriveProfileState({ profileStatus: "RELEASED", now: NOW })).toBe(READY_TO_INSTALL);
    expect(deriveProfileState({ profileStatus: "GOT_RESOURCE", now: NOW })).toBe(READY_TO_INSTALL);
  });

  it("marks a consumed code as CODE_USED from status or telemetry", () => {
    expect(deriveProfileState({ profileStatus: CODE_USED, now: NOW })).toBe(CODE_USED);
    expect(deriveProfileState({ events: ["customer_reported_failed"], now: NOW })).toBe(CODE_USED);
    expect(deriveProfileState({ events: ["PROVIDER_CODE_USED"], now: NOW })).toBe(CODE_USED);
  });

  it("marks customer-reported installation, never claiming it is confirmed", () => {
    expect(deriveProfileState({ profileStatus: INSTALLED_REPORTED, now: NOW })).toBe(
      INSTALLED_REPORTED,
    );
    expect(deriveProfileState({ events: ["customer_confirmed_installed"], now: NOW })).toBe(
      INSTALLED_REPORTED,
    );
    expect(deriveProfileState({ profileStatus: "IN_USE", now: NOW })).toBe(INSTALLED_REPORTED);
  });

  it("marks a replaced profile as SUPERSEDED", () => {
    expect(deriveProfileState({ supersededAt: "2026-12-19T00:00:00Z", now: NOW })).toBe(SUPERSEDED);
    expect(deriveProfileState({ profileStatus: SUPERSEDED, now: NOW })).toBe(SUPERSEDED);
  });

  it("marks expiry from the clock or the status", () => {
    expect(deriveProfileState({ expiresAt: PAST, now: NOW })).toBe(EXPIRED);
    expect(deriveProfileState({ expiresAt: FUTURE, now: NOW })).toBe(READY_TO_INSTALL);
    expect(deriveProfileState({ profileStatus: "EXPIRED", now: NOW })).toBe(EXPIRED);
    expect(deriveProfileState({ profileStatus: "UNUSED_EXPIRED", now: NOW })).toBe(EXPIRED);
  });

  it("moves a non-installable profile with no stronger signal out of READY_TO_INSTALL", () => {
    expect(deriveProfileState({ installable: false, now: NOW })).toBe(CODE_USED);
  });

  it("applies the priority EXPIRED > SUPERSEDED > CODE_USED > INSTALLED_REPORTED > READY_TO_INSTALL", () => {
    // EXPIRED beats SUPERSEDED ...
    expect(
      deriveProfileState({ supersededAt: "2026-12-19T00:00:00Z", expiresAt: PAST, now: NOW }),
    ).toBe(EXPIRED);
    // ... which beats CODE_USED ...
    expect(
      deriveProfileState({
        profileStatus: CODE_USED,
        supersededAt: "2026-12-19T00:00:00Z",
        now: NOW,
      }),
    ).toBe(SUPERSEDED);
    // ... which beats INSTALLED_REPORTED (a consumed code is not "installed") ...
    expect(
      deriveProfileState({
        profileStatus: CODE_USED,
        events: ["customer_confirmed_installed"],
        now: NOW,
      }),
    ).toBe(CODE_USED);
    // ... which beats READY_TO_INSTALL.
    expect(
      deriveProfileState({
        installable: true,
        events: [{ type: "customer_reported_installed" }],
        now: NOW,
      }),
    ).toBe(INSTALLED_REPORTED);
  });
});

describe("eSIM profile state labels", () => {
  it("exports every honest state with the exact Indonesian wording", () => {
    expect(ESIM_PROFILE_STATES).toEqual([
      READY_TO_INSTALL,
      CODE_USED,
      INSTALLED_REPORTED,
      SUPERSEDED,
      EXPIRED,
    ]);
    expect(ESIM_PROFILE_STATE_LABEL).toEqual({
      READY_TO_INSTALL: "Siap dipasang",
      CODE_USED: "Kode sudah terpakai",
      INSTALLED_REPORTED: "Terpasang (dilaporkan pelanggan)",
      SUPERSEDED: "Diganti",
      EXPIRED: "Kedaluwarsa",
    });
    for (const state of ESIM_PROFILE_STATES) {
      expect(esimProfileStateLabel(state)).toBe(ESIM_PROFILE_STATE_LABEL[state]);
      expect(ESIM_PROFILE_STATE_TONE[state]).toBeTruthy();
    }
  });

  it("never names a vendor in a label or tone", () => {
    const vendor = /IAK|BillionConnect|eSIM Access|TripoSIM/i;
    for (const state of ESIM_PROFILE_STATES) {
      expect(state).not.toMatch(vendor);
      expect(esimProfileStateLabel(state)).not.toMatch(vendor);
      expect(ESIM_PROFILE_STATE_TONE[state]).not.toMatch(vendor);
    }
  });
});
