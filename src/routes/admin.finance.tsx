import { MoneyInput } from "@/components/money-input";
import { Eye, EyeOff, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin-guard";
import { getTravelFinanceReport, submitTravelExpense } from "@/lib/admin-finance.fn";
import { formatAdminDateTime } from "@/lib/admin-display";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import {
  DEFAULT_REPORT_DAYS,
  MAX_REPORT_DAYS,
  MIN_REPORT_DAYS,
  reportPeriodOptions,
} from "@/lib/report-periods";

export const Route = createFileRoute("/admin/finance")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: z.object({
    days: z.coerce
      .number()
      .int()
      .min(MIN_REPORT_DAYS)
      .max(MAX_REPORT_DAYS)
      .default(DEFAULT_REPORT_DAYS),
  }),
  loaderDeps: ({ search }) => ({ days: search.days }),
  loader: ({ deps }) => getTravelFinanceReport({ data: deps }),
  component: AdminFinance,
});

function amount(value: number, masked: boolean) {
  return masked ? "••••" : `Rp${value.toLocaleString("id-ID")}`;
}

function AdminFinance() {
  const view = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();
  const submitExpense = useServerFn(submitTravelExpense);
  const [privateMode, setPrivateMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "warn" | "error"; text: string } | null>(
    null,
  );
  const [form, setForm] = useState({
    key: crypto.randomUUID(),
    amount: "",
    category: "",
    description: "",
    merchant: "",
    occurredOn: new Date().toISOString().slice(0, 10),
  });

  const report = view.state === "ok" ? view.report : null;
  const maxDaily = report ? Math.max(1, ...report.daily.map((row) => row.income + row.expense)) : 1;

  const refresh = async () => {
    setBusy(true);
    setFeedback(null);
    await router.invalidate();
    setBusy(false);
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedAmount = Number(form.amount.replace(/[^\d]/g, ""));
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      !form.category.trim() ||
      !form.description.trim()
    ) {
      setFeedback({ tone: "warn", text: "Jumlah, kategori, dan keterangan wajib diisi." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const result = await submitExpense({
        data: {
          externalId: form.key,
          amount: parsedAmount,
          category: form.category.trim(),
          description: form.description.trim(),
          ...(form.merchant.trim() ? { merchant: form.merchant.trim() } : {}),
          occurredAtMs: new Date(`${form.occurredOn}T00:00:00+07:00`).getTime(),
        },
      });
      if (!result.ok) {
        setFeedback({ tone: "error", text: `Gagal dicatat (${result.error}). Coba lagi.` });
        return;
      }
      setFeedback({
        tone: result.duplicate ? "warn" : "ok",
        text: result.duplicate
          ? "Pengeluaran ini sudah tercatat sebelumnya — tidak digandakan."
          : "Pengeluaran tercatat di buku Travel.",
      });
      // A new key per save keeps retries idempotent without merging two legitimate expenses.
      setForm({
        key: crypto.randomUUID(),
        amount: "",
        category: "",
        description: "",
        merchant: "",
        occurredOn: form.occurredOn,
      });
      await router.invalidate();
    } catch {
      setFeedback({
        tone: "error",
        text: "Gagal menghubungi buku Travel. Tidak ada data yang berubah.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Keuangan"
      subtitle="Buku Travel terpisah dari buku F&B — angka di sini hanya milik Travel."
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Periode laporan"
        >
          {reportPeriodOptions().map((option) => (
            <button
              key={option.days}
              type="button"
              onClick={() =>
                void router.navigate({
                  to: "/admin/finance",
                  search: { days: option.days },
                } as never)
              }
              aria-pressed={search.days === option.days}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${search.days === option.days ? "bg-brand-red-soft text-brand-red" : "text-muted-foreground"}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPrivateMode((value) => !value)}
            className="flex min-h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold"
          >
            {privateMode ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {privateMode ? "Privasi aktif" : "Mode privasi"}
          </button>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={busy}
            className="flex min-h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-60"
          >
            {busy ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Segarkan
          </button>
        </div>
      </div>

      {view.state !== "ok" ? (
        <section className="mt-3 rounded-2xl border border-[#f5d8b0] bg-[#fff8ef] p-4 text-sm text-[#8a5a00]">
          Buku Travel tidak bisa dibaca sekarang ({view.error}). Order dan pembayaran pelanggan
          tidak terpengaruh; angka akan muncul lagi setelah layanan finance merespons.
        </section>
      ) : null}

      {view.profit ? (
        <section className="mt-3 space-y-3" aria-label="Omzet dan untung pesanan">
          <AdminStatStrip
            columns={4}
            items={[
              {
                label: "Omzet",
                value: amount(view.profit.revenue, privateMode),
                detail: `${view.profit.orders} pesanan dibayar`,
                tone: "good",
              },
              {
                label: "Modal provider",
                value: amount(view.profit.providerCost, privateMode),
                detail: "Harga beli dari provider",
                tone: "warn",
              },
              {
                label: "Untung kotor",
                value: amount(view.profit.profit, privateMode),
                detail: "Omzet dikurangi modal",
                tone: view.profit.profit >= 0 ? "good" : "danger",
              },
              {
                label: "Margin",
                value: privateMode
                  ? "••••"
                  : `${view.profit.revenue > 0 ? ((view.profit.profit / view.profit.revenue) * 100).toFixed(1) : "0.0"}%`,
                detail: "Untung dari omzet",
              },
            ]}
          />
          <AdminSurface as="article" className="p-3.5">
            <SectionHeading
              title="Untung per pesanan"
              detail="Harga jual dikurangi harga beli provider saat pesanan dibuat. Biaya payment gateway belum termasuk."
            />
            {view.profit.rows.length === 0 ? (
              <p className="mt-6 text-sm text-muted-foreground">
                Belum ada pesanan dibayar pada periode ini.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Pesanan</th>
                      <th className="px-3 py-2">Paket</th>
                      <th className="px-3 py-2 text-right">Harga jual</th>
                      <th className="px-3 py-2 text-right">Harga beli</th>
                      <th className="px-3 py-2 text-right">Untung</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.profit.rows.map((row) => (
                      <tr key={row.orderCode} className="border-t border-border/60">
                        <td className="px-3 py-2 text-xs">
                          <div className="font-semibold">#{row.orderCode.slice(0, 10)}</div>
                          <div className="text-muted-foreground">
                            {formatAdminDateTime(row.paidAt)}
                          </div>
                        </td>
                        <td className="px-3 py-2">{row.packageName}</td>
                        <td className="px-3 py-2 text-right">{amount(row.revenue, privateMode)}</td>
                        <td className="px-3 py-2 text-right">
                          {amount(row.providerCost, privateMode)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-semibold ${row.profit >= 0 ? "text-green-600" : "text-red-600"}`}
                        >
                          {amount(row.profit, privateMode)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminSurface>
        </section>
      ) : null}

      {report ? (
        <>
          <section className="mt-3" aria-label="Ringkasan buku Travel">
            <AdminStatStrip
              columns={4}
              items={[
                {
                  label: "Pemasukan",
                  value: amount(report.totals.income, privateMode),
                  detail: `${report.totals.incomeCount} transaksi`,
                  tone: "good",
                },
                {
                  label: "Pengeluaran",
                  value: amount(report.totals.expense, privateMode),
                  detail: `${report.totals.expenseCount} transaksi`,
                  tone: "warn",
                },
                {
                  label: "Selisih bersih",
                  value: amount(report.totals.net, privateMode),
                  detail: `${report.days} hari terakhir`,
                },
                {
                  label: "Total transaksi",
                  value: privateMode
                    ? "••••"
                    : report.totals.incomeCount + report.totals.expenseCount,
                  detail: report.truncated
                    ? "Melebihi batas tampilan — persempit periode"
                    : "Seluruh baris periode ini",
                },
              ]}
            />
          </section>

          <section className="mt-3 grid gap-3 lg:grid-cols-[1.3fr_.9fr]">
            <AdminSurface as="article" className="p-3.5">
              <SectionHeading
                title="Arus harian"
                detail="Pemasukan dan pengeluaran per hari, WIB."
              />
              {report.daily.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">
                  Belum ada transaksi pada periode ini.
                </p>
              ) : (
                <ul className="mt-4 max-h-48 space-y-3 overflow-y-auto overscroll-contain lg:max-h-none">
                  {report.daily.slice(0, 14).map((row) => (
                    <li key={row.day}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold">{row.day}</span>
                        <span className="text-muted-foreground">
                          masuk {amount(row.income, privateMode)} · keluar{" "}
                          {amount(row.expense, privateMode)}
                        </span>
                      </div>
                      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-secondary">
                        <div
                          className="bg-[#34c759]"
                          style={{
                            width: `${Math.round(((row.income + row.expense) / maxDaily) * 100)}%`,
                          }}
                          aria-hidden="true"
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </AdminSurface>

            <AdminSurface as="article" className="p-3.5">
              <SectionHeading
                title="Per kategori"
                detail="Ke mana uang Travel pergi dan dari mana datangnya."
              />
              {report.byCategory.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">
                  Belum ada kategori pada periode ini.
                </p>
              ) : (
                <ul className="mt-4 space-y-2 text-sm">
                  {report.byCategory.slice(0, 10).map((row) => (
                    <li
                      key={`${row.txType}-${row.category}`}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="flex items-center gap-2">
                        <StatusPill tone={row.txType === "income" ? "good" : "warn"}>
                          {row.txType === "income" ? "Masuk" : "Keluar"}
                        </StatusPill>
                        <span>{row.category}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {amount(row.amount, privateMode)} · {row.count}x
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </AdminSurface>
          </section>

          <section className="mt-3">
            <AdminSurface as="article" className="p-3.5">
              <SectionHeading
                title="Transaksi terbaru"
                detail="Baris dari buku Travel, terbaru lebih dulu."
              />
              {report.recent.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">Belum ada transaksi.</p>
              ) : (
                <div className="mt-3 hidden max-h-96 overflow-x-auto overflow-y-auto overscroll-contain rounded-xl border border-border/70 md:block">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead className="text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Waktu (WIB)</th>
                        <th className="px-3 py-2">Jenis</th>
                        <th className="px-3 py-2">Kategori</th>
                        <th className="px-3 py-2">Keterangan</th>
                        <th className="px-3 py-2 text-right">Jumlah</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.recent.slice(0, 25).map((entry) => (
                        <tr
                          key={entry.sourceId}
                          className="border-t border-border/60 first:border-t-0"
                        >
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {formatAdminDateTime(
                              entry.occurredAtMs > 0
                                ? new Date(entry.occurredAtMs).toISOString()
                                : null,
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <StatusPill tone={entry.txType === "income" ? "good" : "warn"}>
                              {entry.txType === "income" ? "Pemasukan" : "Pengeluaran"}
                            </StatusPill>
                          </td>
                          <td className="px-3 py-2 text-xs">{entry.category ?? "—"}</td>
                          <td className="px-3 py-2 text-xs text-muted-foreground">
                            {entry.description ?? "—"}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {amount(entry.amount, privateMode)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {report.recent.length > 0 && (
                <ul className="mt-3 space-y-2 md:hidden">
                  {report.recent.slice(0, 25).map((entry) => (
                    <li
                      key={`m-${entry.sourceId}`}
                      className="rounded-xl border border-border/70 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusPill tone={entry.txType === "income" ? "good" : "warn"}>
                          {entry.txType === "income" ? "Pemasukan" : "Pengeluaran"}
                        </StatusPill>
                        <span className="font-semibold">{amount(entry.amount, privateMode)}</span>
                      </div>
                      <p className="mt-1.5">{entry.category ?? "—"}</p>
                      <p className="text-muted-foreground">{entry.description ?? "—"}</p>
                    </li>
                  ))}
                </ul>
              )}
            </AdminSurface>
          </section>
        </>
      ) : null}

      <section className="mt-3">
        <AdminSurface as="article" className="p-3.5">
          <SectionHeading
            title="Catat pengeluaran Travel"
            detail="Biaya provider, operasional, atau pengeluaran lain. Masuk ke buku Travel saja."
          />
          <form className="mt-4 grid gap-3 lg:grid-cols-2" onSubmit={onSubmit}>
            <label className="text-xs font-semibold text-muted-foreground">
              Jumlah (Rp)
              <MoneyInput
                value={form.amount}
                onValueChange={(digits) => setForm((value) => ({ ...value, amount: digits }))}
                placeholder="Rp 150.000"
                className="mt-1 min-h-11 w-full rounded-lg border border-border px-3 text-sm font-normal text-foreground"
                required
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              Kategori
              <input
                value={form.category}
                onChange={(event) =>
                  setForm((value) => ({ ...value, category: event.target.value }))
                }
                className="mt-1 min-h-11 w-full rounded-lg border border-border px-3 text-sm font-normal text-foreground"
                placeholder="Top-up saldo provider"
                maxLength={60}
                required
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              Keterangan
              <input
                value={form.description}
                onChange={(event) =>
                  setForm((value) => ({ ...value, description: event.target.value }))
                }
                className="mt-1 min-h-11 w-full rounded-lg border border-border px-3 text-sm font-normal text-foreground"
                placeholder="Isi saldo eSIM Access 20 USD"
                maxLength={200}
                required
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              Tanggal
              <input
                type="date"
                value={form.occurredOn}
                onChange={(event) =>
                  setForm((value) => ({ ...value, occurredOn: event.target.value }))
                }
                className="mt-1 min-h-11 w-full rounded-lg border border-border px-3 text-sm font-normal text-foreground"
                required
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              Vendor (opsional)
              <input
                value={form.merchant}
                onChange={(event) =>
                  setForm((value) => ({ ...value, merchant: event.target.value }))
                }
                className="mt-1 min-h-11 w-full rounded-lg border border-border px-3 text-sm font-normal text-foreground"
                placeholder="esimaccess"
                maxLength={80}
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-11 items-center gap-2 rounded-lg bg-brand-red px-4 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                Simpan pengeluaran
              </button>
            </div>
          </form>
          {feedback ? (
            <p
              role="status"
              className={`mt-3 text-xs font-semibold ${
                feedback.tone === "ok"
                  ? "text-success"
                  : feedback.tone === "warn"
                    ? "text-[#8a5a00]"
                    : "text-[#c0392b]"
              }`}
            >
              {feedback.text}
            </p>
          ) : null}
        </AdminSurface>
      </section>
    </AdminShell>
  );
}
