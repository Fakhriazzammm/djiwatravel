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
          detail="Harga modal, kurs, dan katalog dibaca langsung; hanya markup yang dikelola di sini."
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
            label: "Kurs EUR",
            value: idr(ops.eurToIdr),
            detail: "Kurs ECB, diperbarui tiap 30 menit",
            tone: "neutral",
          },
          {
            label: "Biaya order",
            value: eur(ops.orderFeeEur),
            detail: "Per eSIM, sudah masuk harga modal",
            tone: "neutral",
          },
          {
            label: "Rate card",
            value: ops.rateCardOn,
            detail: `${ops.ratedCountries} negara berharga`,
            tone: "neutral",
          },
          {
            label: "Saldo ditahan",
            value: eur(ops.heldEur),
            detail: `Dari ${eur(ops.availableEur + ops.heldEur)} total; sisa ${eur(ops.availableEur)} bisa dipakai`,
            tone: "neutral",
          },
        ]}
      />
    </AdminSurface>
  );
}
