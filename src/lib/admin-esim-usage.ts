import {
  CODE_USED,
  EXPIRED,
  INSTALLED_REPORTED,
  READY_TO_INSTALL,
  SUPERSEDED,
} from "./esim-profile-state";
import { formatData } from "./travel-journey";

export type AdminEsimUsage = {
  state: "none" | "unused" | "in_use" | "depleted" | "expired" | "removed";
  label: string;
  detail: string | null;
  tone: "neutral" | "good" | "warn" | "danger";
  measuredAt: string | null;
};

export type AdminEsimUsageInput = {
  hasProfile: boolean;
  providerStatus: string | null;
  usedBytes: number | null;
  totalBytes: number | null;
  measuredAt: string | null;
};

/** Derives "was this eSIM used yet" from the provider status and the latest synced data usage. */
export function describeAdminEsimUsage(input: AdminEsimUsageInput): AdminEsimUsage {
  const base = { measuredAt: input.measuredAt };
  const used = input.usedBytes ?? 0;
  const amount =
    input.usedBytes !== null && input.totalBytes
      ? `${formatData(used)} dari ${formatData(input.totalBytes)}`
      : null;
  const status = (input.providerStatus ?? "").toUpperCase();
  if (!input.hasProfile) {
    return { ...base, state: "none", label: "Belum ada eSIM", detail: null, tone: "neutral" };
  }
  if (status === "DELETED") {
    return { ...base, state: "removed", label: "Dihapus", detail: amount, tone: "danger" };
  }
  if (status === "USED_UP") {
    return { ...base, state: "depleted", label: "Kuota habis", detail: amount, tone: "warn" };
  }
  if (status === "USED_EXPIRED" || status === "UNUSED_EXPIRED" || status === EXPIRED) {
    return {
      ...base,
      state: "expired",
      label:
        status === "USED_EXPIRED" ? "Kedaluwarsa (sudah dipakai)" : "Kedaluwarsa (tidak dipakai)",
      detail: amount,
      tone: "danger",
    };
  }
  if (status === SUPERSEDED) {
    return { ...base, state: "removed", label: "Diganti", detail: amount, tone: "neutral" };
  }
  if (status === CODE_USED) {
    return { ...base, state: "in_use", label: "Kode sudah terpakai", detail: amount, tone: "warn" };
  }
  if (status === INSTALLED_REPORTED) {
    return {
      ...base,
      state: "in_use",
      label: "Terpasang (dilaporkan pelanggan)",
      detail: amount,
      tone: "good",
    };
  }
  if (status === "IN_USE" || used > 0) {
    return { ...base, state: "in_use", label: "Sudah dipakai", detail: amount, tone: "good" };
  }
  if (status === READY_TO_INSTALL) {
    return {
      ...base,
      state: "unused",
      label: "Belum dipakai",
      detail: amount ?? "Belum ada pemakaian data tercatat",
      tone: "warn",
    };
  }
  return {
    ...base,
    state: "unused",
    label: "Belum dipakai",
    detail: amount ?? "Belum ada pemakaian data tercatat",
    tone: "warn",
  };
}
