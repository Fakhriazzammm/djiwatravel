import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import {
  CLIENT_PERIOD_TABS,
  FilterChips,
  PeriodTabs,
  inClientPeriod,
  type ClientPeriod,
} from "@/components/admin-esim-ui";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminVouchers, saveAdminVoucher } from "@/lib/voucher.fn";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { formatAdminDateTime } from "@/lib/admin-display";
import { rupiah } from "@/lib/pricing";
import {
  VOUCHER_PRODUCT_LABEL,
  VOUCHER_PRODUCTS,
  voucherValueLabel,
  type VoucherProduct,
  type VoucherRecord,
} from "@/lib/voucher";

export const Route = createFileRoute("/admin/vouchers")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminVouchers(),
  component: AdminVouchers,
});

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px]";
const lbl = "text-xs font-semibold text-muted-foreground";

type Draft = {
  id?: string;
  code: string;
  title: string;
  description: string;
  kind: "percent" | "fixed";
  value: string;
  maxDiscountIdr: string;
  minSpendIdr: string;
  products: VoucherProduct[];
  membersOnly: boolean;
  internationalOnly: boolean;
  listed: boolean;
  active: boolean;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  perCustomerLimit: string;
  reason: string;
};

const blank: Draft = {
  code: "",
  title: "",
  description: "",
  kind: "percent",
  value: "10",
  maxDiscountIdr: "",
  minSpendIdr: "0",
  products: ["esim"],
  membersOnly: false,
  internationalOnly: false,
  listed: true,
  active: true,
  startsAt: "",
  endsAt: "",
  usageLimit: "",
  perCustomerLimit: "1",
  reason: "",
};

// <input type="datetime-local"> works in local time; the server stores ISO.
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : "");

const fromRecord = (v: VoucherRecord): Draft => ({
  id: v.id,
  code: v.code,
  title: v.title,
  description: v.description,
  kind: v.kind,
  value: String(v.value),
  maxDiscountIdr: v.maxDiscountIdr ? String(v.maxDiscountIdr) : "",
  minSpendIdr: String(v.minSpendIdr),
  products: v.products.filter((p): p is VoucherProduct =>
    (VOUCHER_PRODUCTS as readonly string[]).includes(p),
  ),
  membersOnly: v.membersOnly,
  internationalOnly: v.internationalOnly,
  listed: v.listed,
  active: v.active,
  startsAt: toLocalInput(v.startsAt),
  endsAt: toLocalInput(v.endsAt),
  usageLimit: v.usageLimit ? String(v.usageLimit) : "",
  perCustomerLimit: String(v.perCustomerLimit),
  reason: "",
});

function statusOf(v: VoucherRecord): {
  label: string;
  tone: "good" | "warn" | "danger" | "neutral";
} {
  const now = Date.now();
  if (!v.active) return { label: "Nonaktif", tone: "neutral" };
  if (v.endsAt && Date.parse(v.endsAt) <= now) return { label: "Berakhir", tone: "danger" };
  if (v.startsAt && Date.parse(v.startsAt) > now) return { label: "Dijadwalkan", tone: "warn" };
  return { label: "Aktif", tone: "good" };
}

function AdminVouchers() {
  const { vouchers } = Route.useLoaderData();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<"Semua" | "Aktif" | "Dijadwalkan" | "Berakhir" | "Nonaktif">(
    "Semua",
  );
  const [period, setPeriod] = useState<ClientPeriod>("ALL");
  const inPeriod = vouchers.filter((v) =>
    inClientPeriod(period, v.startsAt || null, v.endsAt || null),
  );
  const counts = inPeriod.reduce<Record<string, number>>((acc, v) => {
    const label = statusOf(v).label;
    acc[label] = (acc[label] ?? 0) + 1;
    return acc;
  }, {});
  const weekAhead = Date.now() + 7 * 86_400_000;
  const endingSoon = vouchers.filter(
    (v) => statusOf(v).label === "Aktif" && v.endsAt && Date.parse(v.endsAt) <= weekAhead,
  ).length;
  const shown = inPeriod.filter((v) => filter === "Semua" || statusOf(v).label === filter);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  const save = async () => {
    if (!draft || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await saveAdminVoucher({
        data: {
          ...draft,
          startsAt: fromLocalInput(draft.startsAt),
          endsAt: fromLocalInput(draft.endsAt),
        },
      });
      setDraft(null);
      setMessage("Voucher tersimpan.");
      await router.invalidate();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Voucher belum bisa disimpan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Voucher"
      subtitle="Buat voucher diskon untuk checkout. Diskon dihitung ulang di server saat pesanan dibuat."
    >
      {message && (
        <p role="status" className="mt-3 rounded-xl bg-secondary p-3 text-sm">
          {message}
        </p>
      )}

      <AdminStatStrip
        className="mt-4"
        columns={4}
        items={[
          {
            label: "Aktif",
            value: String(counts["Aktif"] ?? 0),
            detail: `dari ${vouchers.length} voucher`,
          },
          {
            label: "Dijadwalkan",
            value: String(counts["Dijadwalkan"] ?? 0),
            detail: "belum mulai",
          },
          {
            label: "Segera berakhir",
            value: String(endingSoon),
            detail: "dalam 7 hari",
            tone: endingSoon ? "warn" : "neutral",
          },
          {
            label: "Berakhir / nonaktif",
            value: String((counts["Berakhir"] ?? 0) + (counts["Nonaktif"] ?? 0)),
            detail: "tidak bisa dipakai",
          },
        ]}
      />
      <AdminSurface className="mt-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <SectionHeading
            title="Daftar voucher"
            detail="Pemakaian tidak dihitung untuk pesanan yang dibatalkan, kedaluwarsa, atau di-refund."
          />
          <button
            type="button"
            onClick={() => setDraft({ ...blank })}
            className="min-h-11 shrink-0 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Voucher baru
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PeriodTabs tabs={CLIENT_PERIOD_TABS} value={period} onChange={setPeriod} />
          <FilterChips
            label="Filter status voucher"
            value={filter}
            onChange={setFilter}
            options={(["Semua", "Aktif", "Dijadwalkan", "Berakhir", "Nonaktif"] as const).map(
              (f) => ({
                id: f,
                label: f,
                count: f === "Semua" ? inPeriod.length : (counts[f] ?? 0),
              }),
            )}
          />
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-secondary/50 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <tr className="border-b">
                <th className="px-3 py-2">Kode</th>
                <th className="px-3 py-2">Diskon</th>
                <th className="px-3 py-2">Syarat</th>
                <th className="px-3 py-2">Pemakaian</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-muted-foreground">
                    Belum ada voucher.
                  </td>
                </tr>
              )}
              {shown.map((v) => {
                const st = statusOf(v);
                return (
                  <tr key={v.id} className="border-b align-top last:border-0 hover:bg-secondary/40">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold">{v.code}</div>
                      <div className="text-xs text-muted-foreground">{v.title}</div>
                      {!v.listed && (
                        <div className="text-[11px] text-muted-foreground">
                          Tersembunyi (hanya via kode)
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">{voucherValueLabel(v)}</td>
                    <td className="px-3 py-2.5 text-xs">
                      {v.minSpendIdr > 0 ? `Min. ${rupiah(v.minSpendIdr)}` : "Tanpa minimum"}
                      {v.membersOnly && <div>Khusus member</div>}
                      {v.internationalOnly && <div>Hanya internasional</div>}
                      <div>
                        {v.products
                          .map((p) => VOUCHER_PRODUCT_LABEL[p as VoucherProduct] ?? p)
                          .join(", ")}
                      </div>
                      {(v.startsAt || v.endsAt) && (
                        <div className="text-muted-foreground">
                          {v.startsAt ? formatAdminDateTime(v.startsAt) : "…"} –{" "}
                          {v.endsAt ? formatAdminDateTime(v.endsAt) : "…"}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums">
                      {v.uses}
                      {v.usageLimit ? ` / ${v.usageLimit}` : ""} pakai
                      {v.usageLimit ? (
                        <span
                          className="mt-1 block h-1.5 w-20 overflow-hidden rounded-full bg-secondary"
                          aria-hidden="true"
                        >
                          <span
                            className={`block h-full rounded-full ${v.uses >= v.usageLimit ? "bg-destructive" : "bg-[#1d5fc2]"}`}
                            style={{ width: `${Math.min(100, (v.uses / v.usageLimit) * 100)}%` }}
                          />
                        </span>
                      ) : null}
                      <div className="text-muted-foreground">
                        Potongan {rupiah(v.discountTotalIdr)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusPill tone={st.tone}>{st.label}</StatusPill>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setDraft(fromRecord(v))}
                        className="min-h-9 rounded-lg border border-border px-3 text-xs font-semibold"
                      >
                        Ubah
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </AdminSurface>

      {draft && (
        <AdminSurface className="mt-4 p-4">
          <SectionHeading title={draft.id ? `Ubah ${draft.code}` : "Voucher baru"} />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1">
              <span className={lbl}>Kode</span>
              <input
                className={field}
                value={draft.code}
                onChange={(e) => set("code", e.target.value.toUpperCase())}
                placeholder="HEMAT10"
              />
            </label>
            <label className="grid gap-1">
              <span className={lbl}>Judul (tampil ke pelanggan)</span>
              <input
                className={field}
                value={draft.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="Diskon 10% eSIM"
              />
            </label>
            <label className="grid gap-1 sm:col-span-2">
              <span className={lbl}>Deskripsi (opsional)</span>
              <input
                className={field}
                value={draft.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              <span className={lbl}>Jenis diskon</span>
              <select
                className={field}
                value={draft.kind}
                onChange={(e) => set("kind", e.target.value as Draft["kind"])}
              >
                <option value="percent">Persen (%)</option>
                <option value="fixed">Nominal (Rp)</option>
              </select>
            </label>
            <label className="grid gap-1">
              <span className={lbl}>{draft.kind === "percent" ? "Persen" : "Nominal (Rp)"}</span>
              <input
                className={field}
                inputMode="numeric"
                value={draft.value}
                onChange={(e) => set("value", e.target.value)}
              />
            </label>
            {draft.kind === "percent" && (
              <label className="grid gap-1">
                <span className={lbl}>Maks. potongan (Rp, opsional)</span>
                <input
                  className={field}
                  inputMode="numeric"
                  value={draft.maxDiscountIdr}
                  onChange={(e) => set("maxDiscountIdr", e.target.value)}
                />
              </label>
            )}
            <label className="grid gap-1">
              <span className={lbl}>Minimal belanja (Rp)</span>
              <input
                className={field}
                inputMode="numeric"
                value={draft.minSpendIdr}
                onChange={(e) => set("minSpendIdr", e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              <span className={lbl}>Mulai (opsional)</span>
              <input
                className={field}
                type="datetime-local"
                value={draft.startsAt}
                onChange={(e) => set("startsAt", e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              <span className={lbl}>Berakhir (opsional)</span>
              <input
                className={field}
                type="datetime-local"
                value={draft.endsAt}
                onChange={(e) => set("endsAt", e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              <span className={lbl}>Kuota total (kosong = tanpa batas)</span>
              <input
                className={field}
                inputMode="numeric"
                value={draft.usageLimit}
                onChange={(e) => set("usageLimit", e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              <span className={lbl}>Batas per pelanggan</span>
              <input
                className={field}
                inputMode="numeric"
                value={draft.perCustomerLimit}
                onChange={(e) => set("perCustomerLimit", e.target.value)}
              />
            </label>
            <fieldset className="grid gap-1 sm:col-span-2">
              <legend className={lbl}>Berlaku untuk</legend>
              <div className="flex flex-wrap gap-3 text-sm">
                {VOUCHER_PRODUCTS.map((p) => (
                  <label key={p} className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.products.includes(p)}
                      onChange={(e) =>
                        set(
                          "products",
                          e.target.checked
                            ? [...draft.products, p]
                            : draft.products.filter((x) => x !== p),
                        )
                      }
                    />
                    {VOUCHER_PRODUCT_LABEL[p]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm sm:col-span-2">
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) => set("active", e.target.checked)}
                />{" "}
                Aktif
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.listed}
                  onChange={(e) => set("listed", e.target.checked)}
                />{" "}
                Tampil di daftar checkout
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.membersOnly}
                  onChange={(e) => set("membersOnly", e.target.checked)}
                />{" "}
                Khusus member
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.internationalOnly}
                  onChange={(e) => set("internationalOnly", e.target.checked)}
                />{" "}
                Hanya eSIM internasional (bukan Indonesia)
              </label>
            </div>
            <label className="grid gap-1 sm:col-span-2">
              <span className={lbl}>Alasan perubahan (masuk audit log)</span>
              <input
                className={field}
                value={draft.reason}
                onChange={(e) => set("reason", e.target.value)}
              />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {busy ? "Menyimpan…" : "Simpan voucher"}
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="min-h-11 rounded-xl border border-border px-5 text-sm font-semibold"
            >
              Batal
            </button>
          </div>
        </AdminSurface>
      )}
    </AdminShell>
  );
}
