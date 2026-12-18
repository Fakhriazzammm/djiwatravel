import { MoneyInput } from "@/components/money-input";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  History,
  Percent,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";

import { AdminShell, AdminSurface, SectionHeading, StatusPill } from "@/components/admin-shell";
import { AdminPendingScreen } from "@/components/admin-loading";
import { FixedLayer } from "@/components/motion-primitives";
import { useTypingPlaceholder } from "@/hooks/use-typing-placeholder";
import { formatAdminDateTime } from "@/lib/admin-display";
import { BYTES_PER_GB, BYTES_PER_MB, isUnlimitedVolume } from "@/lib/data-allowance";
import { readAdminCatalogPage } from "@/lib/admin-catalog.fn";
import { validatePriceRuleInput } from "@/lib/price-rules";
import {
  applyCataloguePricing,
  previewCataloguePricing,
  setPackagePriceInline,
  readPriceRuleHistory,
  rollbackPricingBatch,
} from "@/lib/price-rules.fn";
import { type PriceRuleEventView, type PricingPreviewResult } from "@/lib/price-rules.server";
import { requireAdmin } from "@/lib/admin-guard";

const searchSchema = z.object({
  q: z.string().max(80).default(""),
  status: z.enum(["all", "unaffordable", "affordable"]).default("all"),
  page: z.number().int().min(1).max(10_000).default(1),
  pageSize: z.union([z.literal(50), z.literal(100), z.literal(200)]).default(50),
  sortKey: z
    .enum(["name", "providerCost", "sellingPrice", "marginPercent", "durationDays", "volumeBytes"])
    .default("providerCost"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
});

export const Route = createFileRoute("/admin/catalog")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    readAdminCatalogPage({
      data: {
        page: deps.page,
        pageSize: deps.pageSize,
        filter: { q: deps.q, status: deps.status },
        sortKey: deps.sortKey,
        sortDir: deps.sortDir,
      },
    }),
  component: AdminCatalogPage,
  pendingComponent: () => <AdminPendingScreen title="Katalog & Pricing" label="Memuat katalog…" />,
  errorComponent: () => (
    <AdminShell title="Katalog & Pricing" subtitle="Katalog belum dapat dimuat">
      <div role="alert" className="rounded-2xl border border-[#f1d9a8] bg-[#fffaf0] p-4">
        <p className="font-semibold">Katalog belum dapat dimuat</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Pembacaan katalog provider gagal atau melewati batas waktu. Tidak ada angka contoh yang
          ditampilkan.
        </p>
      </div>
    </AdminShell>
  ),
});

type StatusFilter = "all" | "unaffordable" | "affordable";

const idr = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : `Rp${Math.round(value).toLocaleString("id-ID")}`;
const usd = (value: number | null): string => (value === null ? "—" : `US$${value.toFixed(2)}`);
const percent = (value: number): string => `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;

function dataLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (isUnlimitedVolume(bytes)) return "Unlimited";
  const gb = bytes / BYTES_PER_GB;
  if (gb >= 1) return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  return `${Math.round(bytes / BYTES_PER_MB)} MB`;
}

function AdminCatalogPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();
  const { slice, kpi, balance, meta, ruleSummary, shortageAlerts } = data;

  const [qDraft, setQDraft] = useState(search.q);
  const searchPlaceholder = useTypingPlaceholder({
    fallback: "Cari kode, nama paket, atau negara…",
    examples: ["Jepang", "paket 10 GB", "Asia"],
    paused: Boolean(qDraft),
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [scopeAllFiltered, setScopeAllFiltered] = useState(false);
  const [markupPercent, setMarkupPercent] = useState<string>("");
  const [markupFixed, setMarkupFixed] = useState<string>("");
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<PricingPreviewResult | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "good" | "danger"; text: string } | null>(null);
  const [history, setHistory] = useState<PriceRuleEventView[] | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editing, setEditing] = useState<{
    packageCode: string;
    name: string;
    sellingPriceIdr: number;
  } | null>(null);
  const [inline, setInline] = useState<{
    packageCode: string;
    mode: "percent" | "price";
    value: string;
  } | null>(null);
  const [inlineBusy, setInlineBusy] = useState(false);

  const markupInput = useMemo(() => {
    const parsedPercent =
      markupPercent.trim() === "" ? null : Number(markupPercent.replace(",", "."));
    const parsedFixed =
      markupFixed.trim() === "" ? null : Number(markupFixed.replace(/[^\d.-]/g, ""));
    return {
      markupPercent:
        parsedPercent !== null && Number.isFinite(parsedPercent) ? parsedPercent : null,
      fixedMarkupIdr: parsedFixed !== null && Number.isFinite(parsedFixed) ? parsedFixed : null,
    };
  }, [markupFixed, markupPercent]);

  const markupProblems = validatePriceRuleInput(markupInput);
  const reasonOk = reason.trim().length >= 4;
  const selectionCount = scopeAllFiltered ? slice.filteredCount : selected.size;
  const bulkReady = markupProblems.length === 0 && reasonOk && selectionCount > 0 && !busy;
  const editorOpen = selectionCount > 0 || editing !== null;

  const navigate = (next: Partial<z.infer<typeof searchSchema>>) =>
    void router.navigate({ to: "/admin/catalog", search: { ...search, ...next } } as never);

  const refresh = async () => {
    setBusy(true);
    try {
      await router.invalidate();
      setPreview(null);
      setShowPreview(false);
    } finally {
      setBusy(false);
    }
  };

  const selectionPayload = () =>
    scopeAllFiltered
      ? { mode: "filter" as const, filter: { q: search.q, status: search.status } }
      : { mode: "codes" as const, packageCodes: [...selected] };

  const runPreview = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await previewCataloguePricing({
        data: {
          selection: selectionPayload(),
          markup: markupInput,
          scopeTarget: "auto",
        } as never,
      });
      setPreview(result);
    } catch (error) {
      setNotice({
        tone: "danger",
        text: error instanceof Error ? error.message : "Preview gagal.",
      });
    } finally {
      setBusy(false);
    }
  };

  const runApply = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await applyCataloguePricing({
        data: {
          selection: selectionPayload(),
          markup: markupInput,
          scopeTarget: "auto",
          reason: reason.trim(),
          allowLoss: false,
        } as never,
      });
      setNotice({
        tone: "good",
        text: `Tersimpan: ${result.affectedPackages} paket (${result.countryRules} aturan negara, ${result.packageRules} aturan paket) · ${result.fields.join(" + ")}. Katalog & harga customer disegarkan.`,
      });
      setSelected(new Set());
      setScopeAllFiltered(false);
      setPreview(null);
      setShowPreview(false);
      setReason("");
      setHistory(null);
      await router.invalidate();
    } catch (error) {
      setNotice({
        tone: "danger",
        text: error instanceof Error ? error.message : "Gagal menyimpan aturan harga.",
      });
    } finally {
      setBusy(false);
    }
  };

  const loadHistory = async () => {
    setBusy(true);
    try {
      setHistory(await readPriceRuleHistory({ data: { limit: 12 } } as never));
    } catch (error) {
      setNotice({
        tone: "danger",
        text: error instanceof Error ? error.message : "Riwayat gagal dimuat.",
      });
    } finally {
      setBusy(false);
    }
  };

  const rollback = async (batchId: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await rollbackPricingBatch({
        data: { batchId, reason: `Rollback batch ${batchId.slice(0, 8)}` },
      } as never);
      setNotice({
        tone: "good",
        text: `Rollback selesai: ${result.rolledBack} aturan dibatalkan, ${result.restored} aturan sebelumnya dipulihkan.`,
      });
      setHistory(null);
      await router.invalidate();
    } catch (error) {
      setNotice({
        tone: "danger",
        text: error instanceof Error ? error.message : "Rollback gagal.",
      });
    } finally {
      setBusy(false);
    }
  };

  const saveInline = async () => {
    if (!inline) return;
    const value = Number(inline.value.replace(",", "."));
    if (!Number.isFinite(value)) {
      setNotice({ tone: "danger", text: "Angka tidak valid." });
      return;
    }
    setInlineBusy(true);
    try {
      const result = await setPackagePriceInline({
        data: { packageCode: inline.packageCode, mode: inline.mode, value } as never,
      });
      setInline(null);
      setNotice({
        tone: "good",
        text: `${result.packageCode}: ${idr(result.beforePriceIdr)} → ${idr(result.afterPriceIdr)} tersimpan.`,
      });
      await router.invalidate();
    } catch (error) {
      setNotice({
        tone: "danger",
        text: error instanceof Error ? error.message : "Gagal menyimpan harga.",
      });
    } finally {
      setInlineBusy(false);
    }
  };

  const openEditor = (row: {
    packageCode: string;
    name: string;
    sellingPriceIdr: number;
    markupPercent: number;
    fixedMarkupIdr: number;
  }) => {
    setEditing({
      packageCode: row.packageCode,
      name: row.name,
      sellingPriceIdr: row.sellingPriceIdr,
    });
    setSelected(new Set([row.packageCode]));
    setScopeAllFiltered(false);
    setMarkupPercent(String(row.markupPercent));
    setMarkupFixed(row.fixedMarkupIdr > 0 ? String(row.fixedMarkupIdr) : "");
    setReason("");
    setPreview(null);
    setShowPreview(false);
  };

  const startQuickBulk = (percentValue: number) => {
    setSelected(new Set());
    setScopeAllFiltered(true);
    setEditing(null);
    setMarkupPercent(String(percentValue));
    setMarkupFixed("");
    setReason(`Penyesuaian profit bulk menjadi ${percentValue}% untuk seluruh hasil filter.`);
    setPreview(null);
    setShowPreview(false);
    setNotice(null);
  };

  const toggleRow = (code: string) => {
    setScopeAllFiltered(false);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const pageCodes = slice.rows.map((row) => row.packageCode);
  const allPageSelected = pageCodes.length > 0 && pageCodes.every((code) => selected.has(code));

  return (
    <AdminShell title="Katalog & Pricing" subtitle="Monitor katalog provider, saldo, dan profit">
      <div className={`space-y-2 ${editorOpen ? "pb-32" : ""}`}>
        {/* KPI strip — one screen, no cards maze */}
        <AdminSurface className="p-2.5">
          <div className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-y-2 sm:divide-border sm:px-0 sm:pb-0 lg:grid-cols-5 lg:divide-x">
            <Kpi
              label="Saldo provider"
              value={usd(balance.usd)}
              detail={balance.idrReference === null ? "belum terbaca" : idr(balance.idrReference)}
              tone={
                balance.state === "ok"
                  ? balance.usd !== null && balance.usd < 5
                    ? "warn"
                    : "good"
                  : "warn"
              }
            />
            <Kpi
              label="Plafon per paket"
              value={
                balance.sellableCeilingUsd === null
                  ? "—"
                  : `US$${balance.sellableCeilingUsd.toFixed(2)}`
              }
              detail={
                balance.sellableCeilingUsd === null
                  ? "saldo belum terbaca"
                  : idr(balance.sellableCeilingUsd * balance.fxRateIdr)
              }
            />
            <Kpi
              label="Paket"
              value={String(kpi.totalPackages)}
              detail={`${kpi.filteredPackages} setelah filter`}
            />
            <Kpi
              label="Melebihi saldo"
              value={String(kpi.unaffordableCount)}
              detail={
                kpi.unknownBalanceCount > 0
                  ? `${kpi.unknownBalanceCount} belum pasti`
                  : "verdict saldo aktif"
              }
              tone={kpi.unaffordableCount > 0 ? "warn" : "good"}
            />
            <Kpi
              label="Profit aktif"
              value={`${ruleSummary.globalPercent ?? data.defaults.markupPercent}%`}
              detail={
                ruleSummary.globalFixedIdr
                  ? `+ ${idr(ruleSummary.globalFixedIdr)} · ${ruleSummary.countryCount} negara · ${ruleSummary.packageCount} paket`
                  : `${ruleSummary.countryCount} negara · ${ruleSummary.packageCount} paket`
              }
            />
          </div>
        </AdminSurface>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-border bg-surface px-3 shadow-sm">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={qDraft}
              onChange={(event) => setQDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") navigate({ q: qDraft, page: 1 });
              }}
              placeholder={searchPlaceholder}
              aria-label="Cari paket"
              className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
            />
            {qDraft !== "" && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => {
                  setQDraft("");
                  navigate({ q: "", page: 1 });
                }}
              >
                <X className="size-4 text-muted-foreground" />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => navigate({ q: qDraft, page: 1 })}
            className="hidden hidden min-h-11 rounded-xl border border-border bg-surface px-3 text-[13px] font-semibold shadow-sm sm:block"
          >
            Cari
          </button>
          <select
            aria-label="Filter status saldo"
            value={search.status}
            onChange={(event) => navigate({ status: event.target.value as StatusFilter, page: 1 })}
            className="hidden min-h-11 rounded-xl border border-border bg-surface px-2 text-[13px] shadow-sm sm:block"
          >
            <option value="all">Semua paket</option>
            <option value="unaffordable">Melebihi saldo</option>
            <option value="affordable">Masih bisa dijual</option>
          </select>
          <select
            aria-label="Jumlah baris"
            value={String(search.pageSize)}
            onChange={(event) => navigate({ pageSize: Number(event.target.value) as 50, page: 1 })}
            className="hidden min-h-11 rounded-xl border border-border bg-surface px-2 text-[13px] shadow-sm sm:block"
          >
            <option value="50">50 baris</option>
            <option value="100">100 baris</option>
            <option value="200">200 baris</option>
          </select>
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-[13px] font-semibold shadow-sm sm:hidden"
          >
            <SlidersHorizontal className="size-4" />
            Filter
            {(search.status !== "all" || search.pageSize !== 50) && (
              <span className="size-1.5 rounded-full bg-brand-red" />
            )}
          </button>
          {/* Rules live in a sheet so nobody scrolls to the end of a 3.184-row catalogue to read them. */}
          <button
            type="button"
            onClick={() => {
              setRulesOpen(true);
              setHistory(null);
            }}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-[13px] font-semibold shadow-sm"
          >
            <SlidersHorizontal className="size-4" />
            Aturan
            <span className="rounded-full bg-brand-red-soft px-1.5 text-[11px] font-bold text-brand-red">
              {data.rules.length}
            </span>
          </button>
          <button
            type="button"
            onClick={refresh}
            disabled={busy}
            aria-label="Segarkan katalog"
            className="min-h-11 min-w-11 rounded-xl border border-border bg-surface p-2 shadow-sm"
          >
            <RefreshCw
              className={`mx-auto size-4 ${busy ? "animate-spin" : ""} motion-reduce:animate-none`}
            />
          </button>
          {(search.q !== "" || search.status !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQDraft("");
                navigate({ q: "", status: "all", page: 1 });
              }}
              className="min-h-11 rounded-xl border border-border bg-surface px-3 text-[13px] font-semibold shadow-sm"
            >
              Bersihkan filter
            </button>
          )}
        </div>

        {/* Source / freshness chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-[11px] text-muted-foreground sm:flex-wrap sm:overflow-visible">
          <StatusPill tone={meta.stale ? "warn" : "good"}>
            {meta.stale
              ? "Katalog tersimpan (stale)"
              : meta.source === "provider"
                ? "Katalog live"
                : "Cache katalog"}
          </StatusPill>
          <span>Terakhir disinkron {meta.syncedAt ? formatAdminDateTime(meta.syncedAt) : "—"}</span>
          {meta.freshnessAgeSeconds !== null && <span>· umur {meta.freshnessAgeSeconds}s</span>}
          <span>
            · {slice.page} / {slice.pageCount} halaman
          </span>
          {balance.state !== "ok" && (
            <span className="font-semibold text-[#9a6100]">
              · saldo provider belum terbaca: status paket ditampilkan netral
            </span>
          )}
        </div>

        {shortageAlerts.length > 0 && (
          <div role="alert" className="rounded-2xl bg-[#fff0ef] p-3 text-sm text-destructive">
            <p className="font-semibold">
              Saldo eSIM Access kurang: {shortageAlerts.length} permintaan pelanggan tertahan
            </p>
            <ul className="mt-1 list-disc pl-4 text-[12px]">
              {shortageAlerts.slice(0, 5).map((alert) => (
                <li key={alert.id}>
                  {alert.label} · {alert.hits}x · terakhir {formatAdminDateTime(alert.lastSeenAt)}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[12px]">
              Top up saldo di eSIM Access; alert tertutup otomatis saat saldo cukup.
            </p>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className={`rounded-2xl p-3 text-sm ${notice.tone === "good" ? "bg-[#e8f8ed] text-success" : "bg-[#fff0ef] text-destructive"}`}
          >
            {notice.text}
          </div>
        )}

        {/* Selection helpers */}
        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
          {slice.filteredCount > 0 && (
            <button
              type="button"
              onClick={() => startQuickBulk(30)}
              className="min-h-9 rounded-xl bg-brand-red px-2.5 font-semibold text-white shadow-sm"
              aria-label={`Atur profit 30 persen untuk ${slice.filteredCount} hasil filter`}
            >
              30% semua hasil filter
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setScopeAllFiltered(false);
              setSelected(allPageSelected ? new Set() : new Set(pageCodes));
            }}
            className="min-h-9 rounded-xl border border-border bg-surface px-2.5 font-semibold"
          >
            {allPageSelected ? "Kosongkan halaman ini" : `Pilih ${pageCodes.length} di halaman ini`}
          </button>
          {slice.filteredCount > pageCodes.length && (
            <button
              type="button"
              onClick={() => {
                setSelected(new Set());
                setScopeAllFiltered((v) => !v);
              }}
              aria-pressed={scopeAllFiltered}
              className={`min-h-9 rounded-xl border px-2.5 font-semibold ${scopeAllFiltered ? "border-brand-red bg-brand-red-soft text-brand-red" : "border-border bg-surface"}`}
            >
              {scopeAllFiltered
                ? "Batalkan seluruh hasil filter"
                : `Pilih semua hasil filter (${slice.filteredCount})`}
            </button>
          )}
          <span className="text-muted-foreground">
            <span className="sm:hidden">
              {selectionCount} dipilih · {slice.filteredCount} hasil
            </span>
            <span className="hidden sm:inline">
              {selectionCount} dipilih dari {slice.filteredCount} hasil filter (total{" "}
              {slice.totalCount} paket, batas {data.maxBatch}/aksi)
            </span>
          </span>
          <span className="hidden text-muted-foreground sm:inline">
            · tap harga jual / margin di baris untuk ubah cepat (Enter simpan, Esc batal)
          </span>
        </div>

        {/* Desktop table (one screen: only this body scrolls) */}
        <AdminSurface className="hidden overflow-hidden p-0 md:block">
          <div className="max-h-[calc(100vh-19rem)] overflow-auto">
            <table className="w-full border-collapse text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-secondary text-left text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-8 px-2 py-2" aria-label="Pilih" />
                  <SortHeader
                    label="Paket"
                    active={search.sortKey === "name"}
                    dir={search.sortDir}
                    onClick={() =>
                      navigate({
                        sortKey: "name",
                        sortDir:
                          search.sortKey === "name" && search.sortDir === "asc" ? "desc" : "asc",
                      })
                    }
                  />
                  <SortHeader
                    label="Kuota"
                    active={search.sortKey === "volumeBytes"}
                    dir={search.sortDir}
                    onClick={() =>
                      navigate({
                        sortKey: "volumeBytes",
                        sortDir:
                          search.sortKey === "volumeBytes" && search.sortDir === "asc"
                            ? "desc"
                            : "asc",
                      })
                    }
                  />
                  <SortHeader
                    label="Hari"
                    active={search.sortKey === "durationDays"}
                    dir={search.sortDir}
                    onClick={() =>
                      navigate({
                        sortKey: "durationDays",
                        sortDir:
                          search.sortKey === "durationDays" && search.sortDir === "asc"
                            ? "desc"
                            : "asc",
                      })
                    }
                  />
                  <SortHeader
                    label="HPP"
                    align="right"
                    active={search.sortKey === "providerCost"}
                    dir={search.sortDir}
                    onClick={() =>
                      navigate({
                        sortKey: "providerCost",
                        sortDir:
                          search.sortKey === "providerCost" && search.sortDir === "asc"
                            ? "desc"
                            : "asc",
                      })
                    }
                  />
                  <th className="px-2 py-2 text-right">Profit</th>
                  <SortHeader
                    label="Harga jual"
                    align="right"
                    active={search.sortKey === "sellingPrice"}
                    dir={search.sortDir}
                    onClick={() =>
                      navigate({
                        sortKey: "sellingPrice",
                        sortDir:
                          search.sortKey === "sellingPrice" && search.sortDir === "asc"
                            ? "desc"
                            : "asc",
                      })
                    }
                  />
                  <SortHeader
                    label="Margin"
                    align="right"
                    active={search.sortKey === "marginPercent"}
                    dir={search.sortDir}
                    onClick={() =>
                      navigate({
                        sortKey: "marginPercent",
                        sortDir:
                          search.sortKey === "marginPercent" && search.sortDir === "asc"
                            ? "desc"
                            : "asc",
                      })
                    }
                  />
                  <th className="px-2 py-2 text-right">Status</th>
                  <th className="px-2 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {slice.rows.map((row) => (
                  <tr
                    key={row.packageCode}
                    className={
                      selected.has(row.packageCode)
                        ? "bg-brand-red-soft"
                        : "bg-surface transition-colors hover:bg-secondary/60"
                    }
                  >
                    <td className="px-2 py-1.5">
                      <input
                        type="checkbox"
                        checked={selected.has(row.packageCode)}
                        onChange={() => toggleRow(row.packageCode)}
                        aria-label={`Pilih ${row.packageCode}`}
                        className="size-4"
                      />
                    </td>
                    <td className="max-w-[22rem] px-2 py-1.5">
                      <p className="truncate font-semibold">{row.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {row.packageCode} · {row.locationCodes.slice(0, 4).join(", ")}
                        {row.locationCodes.length > 4 ? ` +${row.locationCodes.length - 4}` : ""} ·
                        aturan {row.pricingSource === "default" ? "default" : row.pricingSource}
                      </p>
                    </td>
                    <td className="px-2 py-1.5 tabular-nums">{dataLabel(row.volumeBytes)}</td>
                    <td className="px-2 py-1.5 tabular-nums">{row.durationDays}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      <p>US${(row.providerPriceUnits / 10_000).toFixed(2)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {idr(row.providerCostIdr)}
                      </p>
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {inline?.packageCode === row.packageCode && inline.mode === "percent" ? (
                        <MoneyInput
                          autoFocus
                          value={inline.value}
                          onValueChange={(digits) => setInline({ ...inline, value: digits })}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") void saveInline();
                            if (event.key === "Escape") setInline(null);
                          }}
                          inputMode="decimal"
                          aria-label={`Profit persen ${row.packageCode}`}
                          className="w-20 rounded-lg border border-brand-red px-1.5 py-0.5 text-right text-[12px] tabular-nums outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setInline({
                              packageCode: row.packageCode,
                              mode: "percent",
                              value: String(row.markupPercent),
                            })
                          }
                          className="underline decoration-dotted decoration-brand-red underline-offset-2"
                          aria-label={`Ubah profit ${row.packageCode}`}
                        >
                          {row.markupPercent}%
                          {row.fixedMarkupIdr > 0 ? ` + ${idr(row.fixedMarkupIdr)}` : ""}
                        </button>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right font-semibold tabular-nums">
                      {inline?.packageCode === row.packageCode && inline.mode === "price" ? (
                        <input
                          autoFocus
                          value={inline.value}
                          onChange={(event) => setInline({ ...inline, value: event.target.value })}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") void saveInline();
                            if (event.key === "Escape") setInline(null);
                          }}
                          inputMode="numeric"
                          aria-label={`Harga jual ${row.packageCode}`}
                          className="w-24 rounded-lg border border-brand-red px-1.5 py-0.5 text-right text-[12px] tabular-nums outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setInline({
                              packageCode: row.packageCode,
                              mode: "price",
                              value: String(row.sellingPriceIdr),
                            })
                          }
                          className="underline decoration-dotted decoration-brand-red underline-offset-2"
                          aria-label={`Ubah harga jual ${row.packageCode}`}
                        >
                          {idr(row.sellingPriceIdr)}
                        </button>
                      )}
                    </td>
                    <td
                      className={`px-2 py-1.5 text-right tabular-nums ${row.marginIdr < 0 ? "text-destructive" : "text-success"}`}
                    >
                      <p>{idr(row.marginIdr)}</p>
                      <p className="text-[11px]">{percent(row.marginPercent)}</p>
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <StatusCell affordable={row.affordable} />
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditor(row)}
                        className="min-h-8 rounded-lg border border-border px-2 text-[12px] font-semibold"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {slice.rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-3 py-8 text-center text-[13px] text-muted-foreground"
                    >
                      Tidak ada paket pada filter ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </AdminSurface>

        {/* Mobile list: price and profit are editable in place, the rest of the row opens the sheet */}
        <div className="md:hidden">
          <AdminSurface className="max-h-[calc(100dvh-13rem)] divide-y divide-border overflow-auto p-0">
            {slice.rows.map((row) => (
              <div
                key={row.packageCode}
                className={`flex items-start gap-2 px-3 py-2 ${selected.has(row.packageCode) ? "bg-brand-red-soft" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={selected.has(row.packageCode)}
                  onChange={() => toggleRow(row.packageCode)}
                  aria-label={`Pilih ${row.packageCode}`}
                  className="mt-1 size-4"
                />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => openEditor(row)}
                    className="block w-full text-left"
                  >
                    <p className="truncate text-[13px] font-semibold">{row.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {row.packageCode} · {dataLabel(row.volumeBytes)} · {row.durationDays} hari
                    </p>
                  </button>
                  {inline?.packageCode === row.packageCode ? (
                    <div className="mt-1 flex items-center gap-1 text-[12px]">
                      <span className="text-muted-foreground">
                        {inline.mode === "price" ? "Rp" : "%"}
                      </span>
                      <input
                        autoFocus
                        value={inline.value}
                        onChange={(event) => setInline({ ...inline, value: event.target.value })}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") void saveInline();
                          if (event.key === "Escape") setInline(null);
                        }}
                        inputMode="decimal"
                        aria-label={inline.mode === "price" ? "Harga jual" : "Profit persen"}
                        className="w-24 rounded-lg border border-brand-red px-1.5 py-0.5 text-[12px] tabular-nums outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void saveInline()}
                        disabled={inlineBusy}
                        className="min-h-7 rounded-lg bg-brand-red px-2 text-[11px] font-semibold text-white disabled:opacity-40"
                      >
                        {inlineBusy ? "…" : "Simpan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInline(null)}
                        className="min-h-7 rounded-lg border border-border px-2 text-[11px] font-semibold"
                      >
                        Batal
                      </button>
                      <span className="text-[11px] text-muted-foreground">Enter simpan</span>
                    </div>
                  ) : (
                    <p className="mt-0.5 text-[12px] tabular-nums">
                      US${(row.providerPriceUnits / 10_000).toFixed(2)} →{" "}
                      <button
                        type="button"
                        onClick={() =>
                          setInline({
                            packageCode: row.packageCode,
                            mode: "price",
                            value: String(row.sellingPriceIdr),
                          })
                        }
                        className="font-semibold underline decoration-dotted decoration-brand-red underline-offset-2"
                        aria-label={`Ubah harga jual ${row.packageCode}`}
                      >
                        {idr(row.sellingPriceIdr)}
                      </button>{" "}
                      <button
                        type="button"
                        onClick={() =>
                          setInline({
                            packageCode: row.packageCode,
                            mode: "percent",
                            value: String(row.markupPercent),
                          })
                        }
                        className={`underline decoration-dotted underline-offset-2 ${row.marginIdr < 0 ? "text-destructive" : "text-success"}`}
                        aria-label={`Ubah profit ${row.packageCode}`}
                      >
                        {percent(row.marginPercent)}
                      </button>
                    </p>
                  )}
                </div>
                <StatusCell affordable={row.affordable} />
              </div>
            ))}
            {slice.rows.length === 0 && (
              <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">
                Tidak ada paket pada filter ini.
              </p>
            )}
          </AdminSurface>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-foreground">
          <span>
            {slice.filteredCount === 0 ? "0" : (slice.page - 1) * slice.pageSize + 1}–
            {Math.min(slice.page * slice.pageSize, slice.filteredCount)} dari {slice.filteredCount}{" "}
            hasil filter · {slice.totalCount} paket total
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => navigate({ page: slice.page - 1 })}
              disabled={slice.page <= 1}
              className="min-h-9 rounded-xl border border-border bg-surface px-2 disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="size-4" />
            </button>
            <span className="tabular-nums">
              {slice.page} / {slice.pageCount}
            </span>
            <button
              type="button"
              onClick={() => navigate({ page: slice.page + 1 })}
              disabled={slice.page >= slice.pageCount}
              className="min-h-9 rounded-xl border border-border bg-surface px-2 disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter sheet: the toolbar keeps only search on mobile, so the list starts higher */}
      {filtersOpen && (
        <FixedLayer>
          <div
            className="fixed inset-0 z-50 flex items-end bg-black/25"
            role="dialog"
            aria-modal="true"
            aria-label="Filter katalog"
          >
            <button
              type="button"
              aria-label="Tutup filter"
              className="absolute inset-0 h-full w-full cursor-default"
              onClick={() => setFiltersOpen(false)}
            />
            <div className="relative z-10 w-full rounded-t-2xl border-t border-border bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <SectionHeading
                  title="Filter & urutan"
                  detail={`Berlaku ke seluruh ${slice.totalCount} paket, bukan hanya halaman ini.`}
                />
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  aria-label="Tutup"
                  className="min-h-9 min-w-9 shrink-0 rounded-xl border border-border"
                >
                  <X className="mx-auto size-4" />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[12px]">
                <label className="space-y-1">
                  <span className="text-muted-foreground">Status saldo</span>
                  <select
                    value={search.status}
                    onChange={(event) =>
                      navigate({ status: event.target.value as StatusFilter, page: 1 })
                    }
                    className="min-h-10 w-full rounded-xl border border-border px-2"
                  >
                    <option value="all">Semua paket</option>
                    <option value="unaffordable">Melebihi saldo</option>
                    <option value="affordable">Masih bisa dijual</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-muted-foreground">Baris per halaman</span>
                  <select
                    value={String(search.pageSize)}
                    onChange={(event) =>
                      navigate({ pageSize: Number(event.target.value) as 50, page: 1 })
                    }
                    className="min-h-10 w-full rounded-xl border border-border px-2"
                  >
                    <option value="50">50 baris</option>
                    <option value="100">100 baris</option>
                    <option value="200">200 baris</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-muted-foreground">Urut berdasarkan</span>
                  <select
                    value={search.sortKey}
                    onChange={(event) => navigate({ sortKey: event.target.value as "name" })}
                    className="min-h-10 w-full rounded-xl border border-border px-2"
                  >
                    <option value="providerCost">HPP</option>
                    <option value="sellingPrice">Harga jual</option>
                    <option value="marginPercent">Margin %</option>
                    <option value="name">Nama paket</option>
                    <option value="durationDays">Durasi</option>
                    <option value="volumeBytes">Kuota</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-muted-foreground">Arah</span>
                  <select
                    value={search.sortDir}
                    onChange={(event) =>
                      navigate({ sortDir: event.target.value as "asc" | "desc" })
                    }
                    className="min-h-10 w-full rounded-xl border border-border px-2"
                  >
                    <option value="asc">Kecil → besar</option>
                    <option value="desc">Besar → kecil</option>
                  </select>
                </label>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] text-muted-foreground">
                  {meta.stale
                    ? "Katalog tersimpan (stale)"
                    : meta.source === "provider"
                      ? "Katalog live"
                      : "Cache katalog"}{" "}
                  · disinkron {meta.syncedAt ? formatAdminDateTime(meta.syncedAt) : "—"}
                  {meta.freshnessAgeSeconds !== null
                    ? ` · umur ${meta.freshnessAgeSeconds}s`
                    : ""}{" "}
                  · {slice.filteredCount} hasil
                </p>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  className="min-h-9 shrink-0 rounded-xl bg-brand-red px-3 text-[12px] font-semibold text-white"
                >
                  Terapkan
                </button>
              </div>
            </div>
          </div>
        </FixedLayer>
      )}

      {/* Rules + history sheet: reachable from the toolbar, never behind a scroll */}
      {rulesOpen && (
        <FixedLayer>
          <div
            className="fixed inset-0 z-50 flex items-end bg-black/25"
            role="dialog"
            aria-modal="true"
            aria-label="Aturan harga"
          >
            <button
              type="button"
              aria-label="Tutup aturan"
              className="absolute inset-0 h-full w-full cursor-default"
              onClick={() => setRulesOpen(false)}
            />
            <div className="relative z-10 max-h-[78dvh] w-full overflow-auto rounded-t-2xl border-t border-border bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-2xl lg:left-[272px]">
              <div className="flex items-center justify-between gap-2">
                <SectionHeading
                  title="Aturan harga aktif"
                  detail="Package mengalahkan negara, negara mengalahkan global; persen dan nominal digabung."
                />
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={loadHistory}
                    disabled={busy}
                    className="min-h-9 rounded-xl border border-border px-2.5 text-[12px] font-semibold"
                  >
                    <History className="mr-1 inline size-3.5" /> Riwayat
                  </button>
                  <button
                    type="button"
                    onClick={() => setRulesOpen(false)}
                    aria-label="Tutup"
                    className="min-h-9 min-w-9 rounded-xl border border-border"
                  >
                    <X className="mx-auto size-4" />
                  </button>
                </div>
              </div>
              {data.rules.length === 0 ? (
                <p className="mt-2 text-[12px] text-muted-foreground">
                  Belum ada aturan tersimpan. Harga memakai default server:{" "}
                  {data.defaults.markupPercent}% + {idr(data.defaults.fixedMarkupIdr)} (kurs{" "}
                  {idr(data.defaults.usdToIdr)}/US$, pembulatan {idr(data.defaults.roundingIdr)}).
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-border text-[12px]">
                  {data.rules.map((rule) => (
                    <li key={rule.id} className="flex flex-wrap items-center gap-2 py-1.5">
                      <span className="font-semibold uppercase">{rule.scopeType}</span>
                      <span>{rule.scopeKey ?? "semua paket"}</span>
                      <span className="text-muted-foreground">
                        {rule.markupType === "percentage"
                          ? `${rule.markupValue}%`
                          : idr(rule.markupValue)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        v{rule.version} · {rule.createdBy ?? "—"} ·{" "}
                        {formatAdminDateTime(rule.effectiveFrom)}
                      </span>
                      {rule.reason && (
                        <span className="truncate text-[11px] text-muted-foreground">
                          · {rule.reason}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {history && (
                <ul className="mt-3 divide-y divide-border text-[12px]">
                  {history.map((event) => (
                    <li key={event.id} className="flex flex-wrap items-center gap-2 py-1.5">
                      <StatusPill tone={event.action === "rolled_back" ? "warn" : "neutral"}>
                        {event.action}
                      </StatusPill>
                      <span className="uppercase">{event.scopeType}</span>
                      <span>{event.scopeKey ?? "semua"}</span>
                      <span className="text-muted-foreground">
                        {event.markupType === "percentage"
                          ? `${event.beforeValue ?? "—"}% → ${event.afterValue ?? "—"}%`
                          : `${idr(event.beforeValue)} → ${idr(event.afterValue)}`}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {event.actorId} · {formatAdminDateTime(event.createdAt)} · {event.reason}
                      </span>
                      {event.batchId && event.action === "bulk_applied" && (
                        <button
                          type="button"
                          onClick={() => rollback(event.batchId as string)}
                          disabled={busy}
                          className="min-h-8 rounded-lg border border-border px-2 font-semibold"
                        >
                          <RotateCcw className="mr-1 inline size-3.5" /> Batalkan batch
                        </button>
                      )}
                    </li>
                  ))}
                  {history.length === 0 && (
                    <li className="py-2 text-muted-foreground">Belum ada riwayat perubahan.</li>
                  )}
                </ul>
              )}
            </div>
          </div>
        </FixedLayer>
      )}

      {/* Editor: two compact rows (~100px) so the list stays visible while pricing */}
      {editorOpen && (
        <FixedLayer>
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-2.5 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] backdrop-blur lg:left-[272px]">
            <div className="mx-auto max-w-[1360px] space-y-1.5">
              <div className="flex items-center gap-1.5 overflow-x-auto text-[12px]">
                <span className="shrink-0 font-semibold">
                  {editing ? editing.packageCode : `${selectionCount} dipilih`}
                </span>
                <label className="flex min-h-9 shrink-0 items-center gap-1 rounded-xl border border-border px-2">
                  <Percent className="size-3.5 text-muted-foreground" />
                  <input
                    value={markupPercent}
                    onChange={(event) => setMarkupPercent(event.target.value)}
                    inputMode="decimal"
                    placeholder="profit %"
                    aria-label="Profit persen"
                    className="w-16 bg-transparent text-[12px] outline-none"
                  />
                </label>
                <label className="flex min-h-9 shrink-0 items-center gap-1 rounded-xl border border-border px-2">
                  <span className="text-muted-foreground">Rp</span>
                  <MoneyInput
                    value={markupFixed}
                    onValueChange={setMarkupFixed}
                    placeholder="1.000"
                    aria-label="Profit nominal"
                    className="w-20 bg-transparent text-[12px] outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={runPreview}
                  disabled={!bulkReady}
                  className="min-h-9 shrink-0 rounded-xl border border-border px-2.5 font-semibold disabled:opacity-40"
                >
                  Preview Δ
                </button>
                <button
                  type="button"
                  onClick={runApply}
                  disabled={!bulkReady || !preview}
                  className="min-h-9 shrink-0 rounded-xl bg-brand-red px-3 font-semibold text-white disabled:opacity-40"
                >
                  Terapkan
                </button>
                {preview && (
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    aria-expanded={showPreview}
                    className="flex min-h-9 shrink-0 items-center gap-1 rounded-xl border border-border px-2 font-semibold"
                  >
                    Detail{" "}
                    {showPreview ? (
                      <ChevronDown className="size-3.5" />
                    ) : (
                      <ChevronUp className="size-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelected(new Set());
                    setScopeAllFiltered(false);
                    setEditing(null);
                  }}
                  className="ml-auto min-h-9 shrink-0 rounded-xl border border-border px-2.5 font-semibold"
                >
                  Tutup
                </button>
              </div>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="alasan perubahan (wajib, untuk audit)"
                aria-label="Alasan perubahan"
                className="min-h-9 w-full rounded-xl border border-border px-2 text-[12px] outline-none"
              />
              {(markupProblems.length > 0 || !reasonOk) && (
                <p className="text-[11px] text-[#9a6100]">
                  {[
                    ...markupProblems,
                    ...(reasonOk ? [] : ["Alasan minimal 4 karakter (wajib untuk audit)."]),
                  ].join(" ")}
                </p>
              )}
              {preview && showPreview && (
                <div className="max-h-40 overflow-auto rounded-xl bg-secondary p-2 text-[11.5px]">
                  <p className="font-semibold">
                    {preview.summary.affected} paket · naik {preview.summary.increased} · turun{" "}
                    {preview.summary.decreased} · tetap {preview.summary.unchanged} · margin total{" "}
                    {idr(preview.summary.marginIdrDelta)} · margin rata-rata{" "}
                    {preview.summary.averageAfterMarginPercent.toFixed(1)}%
                    {preview.summary.becomesUnaffordable > 0
                      ? ` · ${preview.summary.becomesUnaffordable} jadi melebihi saldo`
                      : ""}
                    {preview.summary.lossMaking > 0
                      ? ` · ${preview.summary.lossMaking} rugi (diblokir)`
                      : ""}{" "}
                    · aturan: {preview.scopes.country} negara / {preview.scopes.package} paket
                  </p>
                  <table className="mt-1 w-full border-collapse">
                    <tbody>
                      {preview.sample.map((row) => (
                        <tr key={row.packageCode} className="border-t border-black/[0.05]">
                          <td className="py-0.5">{row.packageCode}</td>
                          <td className="py-0.5 text-right">
                            {idr(row.beforePriceIdr)} → <b>{idr(row.afterPriceIdr)}</b>
                          </td>
                          <td className="py-0.5 text-right">
                            {percent(row.beforeMarginPercent)} →{" "}
                            <b>{percent(row.afterMarginPercent)}</b>
                          </td>
                          <td className="py-0.5 text-right">
                            {row.lossMaking
                              ? "rugi"
                              : row.affordableAfter === false
                                ? "melebihi saldo"
                                : "ok"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {preview.sampled < preview.summary.affected && (
                    <p className="mt-1 text-muted-foreground">
                      Menampilkan {preview.sampled} contoh dari {preview.summary.affected} paket.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </FixedLayer>
      )}
    </AdminShell>
  );
}

function Kpi({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: "neutral" | "good" | "warn";
}) {
  return (
    <div className="shrink-0 snap-start px-2 py-0.5 sm:min-w-0 sm:px-2.5 sm:py-1">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p
        className={`text-base font-semibold tabular-nums tracking-tight ${tone === "warn" ? "text-[#9a6100]" : tone === "good" ? "text-success" : ""}`}
      >
        {value}
      </p>
      {detail && <p className="truncate text-[11px] text-muted-foreground">{detail}</p>}
    </div>
  );
}

function StatusCell({ affordable }: { affordable: boolean | null }) {
  if (affordable === null) return <StatusPill tone="neutral">Belum tersedia</StatusPill>;
  return (
    <StatusPill tone={affordable ? "good" : "danger"}>
      {affordable ? (
        <>
          <Check className="mr-0.5 inline size-3" /> Bisa dijual
        </>
      ) : (
        <>
          <AlertTriangle className="mr-0.5 inline size-3" /> Melebihi saldo
        </>
      )}
    </StatusPill>
  );
}

function SortHeader({
  label,
  align = "left",
  active,
  dir,
  onClick,
}: {
  label: string;
  align?: "left" | "right";
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
}) {
  return (
    <th className={`px-2 py-2 ${align === "right" ? "text-right" : "text-left"}`}>
      <button
        type="button"
        onClick={onClick}
        className="font-semibold uppercase tracking-wide"
        aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      >
        {label}
        {active ? (dir === "asc" ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );
}
