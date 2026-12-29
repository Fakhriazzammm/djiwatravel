import { errorMessage } from "@/lib/error-message";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { BackBar, Page } from "@/components/shell";
import { applyBulkMarkup, getMyReseller } from "@/lib/reseller.fn";

export const Route = createFileRoute("/reseller_/harga")({
  head: () => ({
    meta: [{ title: "Atur harga jual — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  loader: () => getMyReseller().catch(() => ({ reseller: null })),
  component: PricePage,
});

const PRESETS = [10, 15, 20, 25];

function PricePage() {
  const data = Route.useLoaderData() as { reseller?: { markupPercent: number } | null };
  const router = useRouter();
  const [pct, setPct] = useState(data.reseller?.markupPercent ?? 15);
  const [clear, setClear] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await applyBulkMarkup({ data: { markupPercent: pct, clearOverrides: clear } } as never);
      setMsg("Harga disimpan. Pesanan yang sudah masuk tidak berubah.");
      await router.invalidate();
    } catch (e) {
      setMsg(errorMessage(e, "Gagal menyimpan."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page>
      <BackBar title="Atur harga jual" fallbackTo="/reseller" />
      <p className="mb-3 text-[12px] text-muted-foreground">
        Markup massal untuk semua paket di toko Anda.
      </p>
      <div className="space-y-3">
        <section className="space-y-3 rounded-2xl bg-card p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Markup di atas harga grosir
          </p>
          <div className="flex gap-2">
            {PRESETS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPct(v)}
                className={`min-h-11 flex-1 rounded-xl border-[1.5px] text-[13px] font-semibold ${pct === v ? "border-brand-red bg-red-50 text-brand-red" : "border-border bg-background"}`}
              >
                +{v}%
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between gap-3 text-[13px]">
            <span>Atau ketik persen</span>
            <input
              type="number"
              min={0}
              max={100}
              value={pct}
              onChange={(e) =>
                setPct(Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))))
              }
              className="min-h-11 w-24 rounded-xl border border-border px-3 text-right text-[15px] font-semibold"
            />
          </label>
          <label className="flex items-start gap-2 text-[13px]">
            <input
              type="checkbox"
              className="mt-1"
              checked={clear}
              onChange={(e) => setClear(e.target.checked)}
            />
            <span>
              Hapus harga per paket yang pernah saya atur, supaya markup ini berlaku ke semua paket.
            </span>
          </label>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Harga selalu dijaga di dalam batas bawah dan atas. Anda tetap bisa mengubah harga per
            paket dari dasbor.
          </p>
        </section>
        {msg && (
          <p role="status" className="rounded-xl bg-secondary p-3 text-[13px]">
            {msg}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="min-h-12 w-full rounded-xl bg-brand-red text-[15px] font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Menyimpan…" : "Simpan harga"}
        </button>
      </div>
    </Page>
  );
}
