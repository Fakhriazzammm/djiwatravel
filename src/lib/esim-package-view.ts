export type FirstyPackageRow = {
  reference: string;
  status: string;
  allowanceMb: number | null;
  usedMb: number | null;
  activatedAt: string | null;
  expiresAt: string | null;
};

export type PackageCard = {
  key: string;
  title: string;
  stateLabel: string;
  tone: "live" | "idle" | "done";
  usedPercent: number | null;
  usedMb: number | null;
  allowanceMb: number | null;
  daysLeft: number | null;
  expiresAt: string | null;
};

const STATE: Record<string, [string, PackageCard["tone"]]> = {
  active: ["Aktif", "live"],
  throttled: ["Dilambatkan", "live"],
  pending: ["Menunggu", "idle"],
  pending_activation: ["Menunggu aktivasi", "idle"],
  exhausted: ["Kuota habis", "done"],
  expired: ["Kedaluwarsa", "done"],
  ended: ["Selesai", "done"],
  removed: ["Dihapus", "done"],
  terminated: ["Dihentikan", "done"],
};

/** One card per package: the original is "Paket utama", later ones are top-ups in order. */
export function packageCards(rows: readonly FirstyPackageRow[], now = Date.now()): PackageCard[] {
  return rows.map((r, index) => {
    const [stateLabel, tone] = STATE[r.status] ?? [r.status, "idle" as const];
    const usedPercent =
      r.allowanceMb && r.allowanceMb > 0 && r.usedMb !== null
        ? Math.min(100, Math.max(0, Math.round((r.usedMb / r.allowanceMb) * 100)))
        : null;
    const daysLeft = r.expiresAt
      ? Math.max(0, Math.ceil((new Date(r.expiresAt).getTime() - now) / 864e5))
      : null;
    return {
      key: r.reference,
      title: index === 0 ? "Paket utama" : `Tambah kuota #${index}`,
      stateLabel,
      tone,
      usedPercent,
      usedMb: r.usedMb,
      allowanceMb: r.allowanceMb,
      daysLeft,
      expiresAt: r.expiresAt,
    };
  });
}
