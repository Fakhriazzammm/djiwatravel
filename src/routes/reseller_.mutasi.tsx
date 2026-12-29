import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { BackBar, Page } from "@/components/shell";
import { getResellerLedger } from "@/lib/reseller.fn";
import { rupiah } from "@/lib/pricing";

export const Route = createFileRoute("/reseller_/mutasi")({
  head: () => ({
    meta: [{ title: "Mutasi reseller — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  loader: () =>
    getResellerLedger().catch(() => ({
      entries: [] as {
        at: string;
        kind: "sale" | "manual" | "withdrawal";
        title: string;
        amountIdr: number;
        note: string;
      }[],
    })),
  component: LedgerPage,
});

const TABS = [
  ["all", "Semua"],
  ["sale", "Penjualan"],
  ["manual", "Pesanan manual"],
  ["withdrawal", "Penarikan"],
] as const;

function LedgerPage() {
  const { entries } = Route.useLoaderData();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("all");
  const list = tab === "all" ? entries : entries.filter((e) => e.kind === tab);
  return (
    <Page>
      <BackBar title="Mutasi saldo" fallbackTo="/reseller" />
      <p className="mb-3 text-[12px] text-muted-foreground">
        Untung penjualan toko, pesanan manual (dibayar dari Djiwa Pay), dan penarikan.
      </p>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`min-h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold ${tab === k ? "border-brand-red bg-red-50 text-brand-red" : "border-border bg-card"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card">
        {list.length === 0 && (
          <li className="p-4 text-[13px] text-muted-foreground">Belum ada transaksi.</li>
        )}
        {list.map((e, i) => (
          <li key={`${e.at}-${i}`} className="flex items-start justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold">{e.title}</p>
              <p className="text-[11px] text-muted-foreground">
                {new Date(e.at).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}{" "}
                · {e.note}
              </p>
            </div>
            <p
              className={`shrink-0 text-[14px] font-bold ${e.amountIdr >= 0 ? "text-emerald-700" : ""}`}
            >
              {e.amountIdr >= 0 ? "+" : "−"}
              {rupiah(Math.abs(e.amountIdr))}
            </p>
          </li>
        ))}
      </ul>
    </Page>
  );
}
