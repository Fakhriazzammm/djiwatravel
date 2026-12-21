import { AdminStatStrip, AdminSurface, SectionHeading, StatusPill } from "@/components/admin-shell";
import type { AdminFirstyOps } from "@/lib/admin-firsty.server";

const idr = (amount: number) => `Rp${Math.round(amount).toLocaleString("id-ID")}`;
const eur = (amount: number) => `€${amount.toFixed(2)}`;

export function AdminFirstyPanel({ ops }: { ops: AdminFirstyOps }) {
  if (ops.state === "inactive") return null;
  const live = ops.environment === "live";
  if (ops.state === "error") {
    return (
      <AdminSurface className="p-4">
        <SectionHeading title="Firsty" detail={ops.message} />
      </AdminSurface>
    );
  }
  return (
    <AdminSurface className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeading
          title="Firsty"
          detail="Katalog, harga per GB, dan kurs dibaca langsung; hanya markup yang dikelola di sini."
        />
        <div className="flex gap-1.5">
          <StatusPill tone={live ? "warn" : "neutral"}>
            {live ? "LIVE · saldo nyata" : "TEST · sandbox"}
          </StatusPill>
          <StatusPill tone={ops.sellingActive ? "good" : "neutral"}>
            {ops.sellingActive ? "Dipakai untuk penjualan" : "Belum dipakai menjual"}
          </StatusPill>
        </div>
      </div>
      <AdminStatStrip
        className="mt-3"
        columns={4}
        items={[
          {
            label: "Saldo bebas",
            value: idr(ops.availableIdr),
            detail: `${eur(ops.availableEur)} · ditahan ${eur(ops.heldEur)} untuk eSIM aktif`,
            tone: ops.availableEur < 5 ? "warn" : "good",
          },
          {
            label: "Kurs EUR",
            value: idr(ops.eurToIdr),
            detail: "Kurs referensi ECB, diperbarui tiap 30 menit",
            tone: "neutral",
          },
          {
            label: "Katalog",
            value: `${ops.planCount.toLocaleString("id-ID")} paket`,
            detail: `${ops.ratedCountries} negara berharga · rate card ${ops.rateCardOn}`,
            tone: "neutral",
          },
          {
            label: "Biaya order",
            value: eur(ops.orderFeeEur),
            detail: "Per eSIM, sudah masuk harga modal",
            tone: "neutral",
          },
        ]}
      />
    </AdminSurface>
  );
}
