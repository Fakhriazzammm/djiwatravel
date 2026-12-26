import { MoneyInput } from "@/components/money-input";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  History,
  LoaderCircle,
  Percent,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { createFileRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { AdminFirstySubscriptionList } from "@/components/admin-firsty-subscription-list";
import { AdminFirstyWebhookCard } from "@/components/admin-firsty-webhook-card";
import { AdminPendingScreen } from "@/components/admin-loading";
import { FixedLayer } from "@/components/motion-primitives";
import { useTypingPlaceholder } from "@/hooks/use-typing-placeholder";
import { formatAdminDateTime } from "@/lib/admin-display";
import { BYTES_PER_GB, BYTES_PER_MB, isUnlimitedVolume } from "@/lib/data-allowance";
import { readAdminCatalogPage } from "@/lib/admin-catalog.fn";
import {
  setAllCatalogPackagesSubscribable,
  setCatalogPackageSubscribable,
  setCatalogPackageVisibility,
} from "@/lib/package-visibility.fn";
import { readAdminFirstyOps } from "@/lib/admin-preorders.fn";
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
  loader: async ({ deps }) => {
    const [page, firsty] = await Promise.all([
      readAdminCatalogPage({
        data: {
          page: deps.page,
          pageSize: deps.pageSize,
          filter: { q: deps.q, status: deps.status },
          sortKey: deps.sortKey,
          sortDir: deps.sortDir,
        },
      }),
      readAdminFirstyOps(),
    ]);
    return { ...page, firsty };
  },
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
  const firstyOps = data.firsty.state === "ok" ? data.firsty : null;
  const search = Route.useSearch();
  const router = useRouter();
  const pageLoading = useRouterState({ select: (state) => state.isLoading });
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
  // The note is optional: an empty one is saved as a plain default so the audit trail never blocks you.
  const effectiveReason = reason.trim().length >= 4 ? reason.trim() : "Ubah profit massal";
  const touched = markupPercent.trim() !== "" || markupFixed.trim() !== "";
  const selectionCount = scopeAllFiltered ? slice.filteredCount : selected.size;
  const [previewing, setPreviewing] = useState(false);
  const working = busy || previewing || inlineBusy || pageLoading;
  const lossBlocked = (preview?.summary.lossMaking ?? 0) > 0;
  const bulkReady = markupProblems.length === 0 && selectionCount > 0 && !busy && !previewing;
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

  // The impact is computed as you type, so there is one step left: Terapkan.
  const previewKey = `${scopeAllFiltered ? `all:${search.q}:${search.status}` : [...selected].sort().join(",")}|${markupInput.markupPercent}|${markupInput.fixedMarkupIdr}`;
  useEffect(() => {
    setPreview(null);
    if (markupProblems.length > 0 || selectionCount === 0) return;
    let cancelled = false;
    setPreviewing(true);
    const timer = setTimeout(async () => {
      try {
        const result = await previewCataloguePricing({
          data: {
            selection: selectionPayload(),
            markup: markupInput,
            scopeTarget: "auto",
          } as never,
        });
        if (!cancelled) setPreview(result);
      } catch (error) {
        if (!cancelled)
          setNotice({
            tone: "danger",
            text: error instanceof Error ? error.message : "Preview gagal.",
          });
      } finally {
        if (!cancelled) setPreviewing(false);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setPreviewing(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey]);

  const runApply = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await applyCataloguePricing({
        data: {
          selection: selectionPayload(),
          markup: markupInput,
          scopeTarget: "auto",
          reason: effectiveReason,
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

  const [visibilityBusy, setVisibilityBusy] = useState<string | null>(null);
  const toggleVisible = async (packageCode: string, visible: boolean) => {
    setVisibilityBusy(packageCode);
    try {
      await setCatalogPackageVisibility({ data: { packageCode, hidden: visible } });
      await router.invalidate();
    } finally {
      setVisibilityBusy(null);
    }
  };

  const toggleSubscribable = async (packageCode: string, subscribable: boolean) => {
    setVisibilityBusy(packageCode);
    try {
      await setCatalogPackageSubscribable({ data: { packageCode, subscribable: !subscribable } });
      await router.invalidate();
    } finally {
      setVisibilityBusy(null);
    }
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
      <div className={`space-y-2 ${editorOpen ? "pb-72 xl:pb-0 xl:pr-[392px]" : ""}`}>
        <div className="h-[3px]" aria-hidden={!working}>
          {working ? (
            <div className="admin-progress" role="progressbar" aria-label="Memproses" />
          ) : null}
        </div>
        <AdminStatStrip
          columns={firstyOps ? 4 : 3}
          items={[
            {
              label: `Saldo ${data.provider.label}`,
              value: idr(balance.idrReference),
              detail: firstyOps
                ? `€${firstyOps.availableEur.toFixed(2)} bebas · ditahan €${firstyOps.heldEur.toFixed(2)} untuk eSIM aktif`
                : balance.usd === null
                  ? "belum terbaca"
                  : usd(balance.usd),
              tone:
                balance.state === "ok"
                  ? balance.usd !== null && balance.usd < 5
                    ? "warn"
                    : "good"
                  : "warn",
            },
            {
              label: "Bisa dijual",
              value: `${kpi.affordableCount.toLocaleString("id-ID")}`,
              detail: `dari ${kpi.totalPackages.toLocaleString("id-ID")} paket`,
              tone: kpi.unaffordableCount > 0 ? "warn" : "good",
            },
            {
              label: "Profit",
              value: ruleSummary.percentLabel,
              detail: [
                ruleSummary.countryCount + ruleSummary.packageCount > 0
                  ? `${ruleSummary.countryCount} negara · ${ruleSummary.packageCount} paket khusus`
                  : "semua paket",
                kpi.averageMarginPercent === null
                  ? null
                  : `margin rata-rata ${kpi.averageMarginPercent.toFixed(1)}%`,
                kpi.lossMakingCount > 0 ? `${kpi.lossMakingCount} paket rugi` : null,
              ]
                .filter(Boolean)
                .join(" · "),
              tone: kpi.lossMakingCount > 0 ? "danger" : "neutral",
            },
            ...(firstyOps
              ? [
                  {
                    label: "Kurs EUR",
                    value: idr(firstyOps.eurToIdr),
                    detail: `Biaya order €${firstyOps.orderFeeEur.toFixed(2)} · rate card ${firstyOps.rateCardOn} · ${firstyOps.environment === "live" ? "LIVE" : "TEST"}`,
                    tone: "neutral" as const,
                  },
                ]
              : []),
          ]}
        />

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex min-h-10 min-w-0 flex-1 basis-full items-center sm:basis-48 gap-2 rounded-xl border border-border bg-surface px-3 shadow-sm sm:min-h-11">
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
          {/* Rules live in a sheet so nobody scrolls to the end of a 3.184-row catalogue to read them. */}
          {data.rules.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRulesOpen(true);
                setHistory(null);
              }}
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-[13px] font-semibold shadow-sm sm:min-h-11"
            >
              <SlidersHorizontal className="size-4" />
              Profit khusus
              <span className="rounded-full bg-brand-red-soft px-1.5 text-[11px] font-bold text-brand-red">
                {data.rules.length}
              </span>
            </button>
          )}
          {/* Cards (below 1280px) have no column headers, so sorting is one compact picker. */}
          <select
            aria-label="Urutkan"
            value={`${search.sortKey}:${search.sortDir}`}
            onChange={(event) => {
              const [sortKey, sortDir] = event.target.value.split(":");
              navigate({ sortKey: sortKey as "name", sortDir: sortDir as "asc", page: 1 });
            }}
            className="min-h-10 rounded-xl border border-border bg-surface px-2 text-[13px] shadow-sm xl:hidden"
          >
            <option value="providerCost:asc">HPP termurah</option>
            <option value="providerCost:desc">HPP termahal</option>
            <option value="marginPercent:asc">Margin terendah</option>
            <option value="marginPercent:desc">Margin tertinggi</option>
            <option value="name:asc">Nama A–Z</option>
          </select>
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
        </div>

        {/* Status filter: one tap, always visible, with counts */}
        <div
          className="flex gap-1.5 overflow-x-auto text-[12px]"
          role="group"
          aria-label="Filter status saldo"
        >
          {(
            [
              ["all", "Semua", kpi.totalPackages],
              ["affordable", "Bisa dijual", kpi.affordableCount],
              ["unaffordable", "Melebihi saldo", kpi.unaffordableCount],
            ] as const
          ).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              aria-pressed={search.status === value}
              onClick={() => navigate({ status: value as StatusFilter, page: 1 })}
              className={`min-h-9 shrink-0 rounded-full border px-3 font-semibold ${search.status === value ? "border-foreground bg-foreground text-background" : "border-border bg-surface"}`}
            >
              {label}{" "}
              <span className="tabular-nums opacity-70">{count.toLocaleString("id-ID")}</span>
            </button>
          ))}
        </div>

        {/* Source / freshness chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-[11px] text-muted-foreground sm:flex-wrap sm:overflow-visible">
          <StatusPill tone={meta.stale ? "warn" : "good"}>
            {meta.stale ? "Stale" : "Live"}
          </StatusPill>
          <span>
            Sinkron {meta.syncedAt ? formatAdminDateTime(meta.syncedAt) : "—"} · hal. {slice.page}/
            {slice.pageCount}
          </span>
          {balance.state !== "ok" && (
            <span className="font-semibold text-[#9a6100]">
              · saldo provider belum terbaca: status paket ditampilkan netral
            </span>
          )}
        </div>

        {shortageAlerts.length > 0 && (
          <div
            role="alert"
            className="rounded-2xl bg-[#fff0ef] px-3 py-2 text-[13px] text-destructive sm:p-3 sm:text-sm"
          >
            <p className="font-semibold">
              Saldo {data.provider.label} kurang: {shortageAlerts.length} permintaan pelanggan
              tertahan
            </p>
            <ul className="mt-1 list-disc pl-4 text-[12px]">
              {shortageAlerts.slice(0, 5).map((alert) => (
                <li key={alert.id}>
                  {alert.label} · {alert.attempts}x · terakhir{" "}
                  {formatAdminDateTime(alert.lastSeenAt)}
                </li>
              ))}
            </ul>
            <p className="mt-1 hidden text-[12px] sm:block">
              Top up saldo di {data.provider.label}; alert tertutup otomatis saat saldo cukup.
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
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-[12px] sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => {
              setScopeAllFiltered(false);
              setSelected(allPageSelected ? new Set() : new Set(pageCodes));
            }}
            className="min-h-9 rounded-xl border border-border bg-surface px-2.5 font-semibold"
          >
            {allPageSelected ? "Kosongkan" : "Pilih halaman"}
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
              {scopeAllFiltered ? "Batalkan" : `Pilih semua ${slice.filteredCount}`}
            </button>
          )}
          <span className="text-muted-foreground">
            {selectionCount} dipilih · {slice.filteredCount} hasil
          </span>
        </div>

        {/* Desktop table (one screen: only this body scrolls) */}
        <AdminSurface className="hidden overflow-hidden p-0 xl:block">
          <div
            className={`max-h-[calc(100vh-19rem)] overflow-auto transition-opacity duration-200 ${pageLoading ? "opacity-60" : ""}`}
            aria-busy={pageLoading}
          >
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
                    label="Kuota · Hari"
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
                  <th className="px-2 py-2 text-center">Tampil</th>
                  <th className="px-2 py-2 text-center">
                    <button
                      type="button"
                      className="underline"
                      title="Nyalakan Langganan untuk semua paket Firsty"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Nyalakan opsi Langganan untuk SEMUA paket Firsty? Paket yang tidak memenuhi syarat Firsty tetap tidak menampilkan opsinya.",
                          )
                        ) {
                          void setAllCatalogPackagesSubscribable({
                            data: { subscribable: true },
                          }).then(() => router.invalidate());
                        }
                      }}
                    >
                      Langganan
                    </button>
                  </th>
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
                        {row.locationCodes.length > 4 ? ` +${row.locationCodes.length - 4}` : ""}
                        {row.pricingSource === "default" ? "" : ` · aturan ${row.pricingSource}`}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">
                      {dataLabel(row.volumeBytes)} ·{" "}
                      {row.durationDays >= 180
                        ? `🎁 ${row.durationDays} hr`
                        : `${row.durationDays} hr`}
                    </td>
                    <td className="px-2 py-1.5 text-right tabular-nums">
                      {idr(row.providerCostIdr)}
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
                    <td className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={row.visible}
                        aria-label={`Tampilkan ${row.packageCode} di toko`}
                        disabled={visibilityBusy === row.packageCode}
                        onClick={() => void toggleVisible(row.packageCode, row.visible)}
                        className={`relative inline-block h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${row.visible ? "bg-emerald-500" : "bg-border"}`}
                      >
                        <span
                          className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${row.visible ? "left-[18px]" : "left-0.5"}`}
                        />
                      </button>
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      {row.packageCode.startsWith("firsty:") ? (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={row.subscribable}
                          aria-label={`Buka opsi langganan untuk ${row.packageCode}`}
                          disabled={visibilityBusy === row.packageCode}
                          onClick={() => void toggleSubscribable(row.packageCode, row.subscribable)}
                          className={`relative inline-block h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${row.subscribable ? "bg-emerald-500" : "bg-border"}`}
                        >
                          <span
                            className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${row.subscribable ? "left-[18px]" : "left-0.5"}`}
                          />
                        </button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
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
        <div className="xl:hidden">
          <AdminSurface className="max-h-[calc(100dvh-13rem)] divide-y divide-border overflow-auto p-0">
            {slice.rows.map((row) => (
              <div
                key={row.packageCode}
                className={`flex items-start gap-2 px-3 py-1.5 ${selected.has(row.packageCode) ? "bg-brand-red-soft" : ""}`}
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
                      {row.packageCode} · {dataLabel(row.volumeBytes)} ·{" "}
                      {row.durationDays >= 180
                        ? `🎁 bonus ${row.durationDays} hari`
                        : `${row.durationDays} hari`}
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
                      {idr(row.providerCostIdr)} →{" "}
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
        {firstyOps && (
          <details className="group rounded-xl border border-border/70 bg-surface">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-[13px] font-semibold">
              Alat Firsty: webhook &amp; langganan berjalan
              <span className="text-xs text-muted-foreground group-open:hidden">Buka</span>
              <span className="hidden text-xs text-muted-foreground group-open:inline">Tutup</span>
            </summary>
            <div className="space-y-2 border-t border-border/70 p-2">
              <AdminFirstyWebhookCard />
              <AdminFirstySubscriptionList />
            </div>
          </details>
        )}
      </div>

      {/* Rules + history sheet: reachable from the toolbar, never behind a scroll */}
      {rulesOpen && (
        <FixedLayer>
          <div
            className="fixed inset-0 z-50 flex items-end bg-black/30 lg:items-center lg:justify-center lg:pl-[272px]"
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
            <div className="relative z-10 max-h-[85dvh] w-full overflow-auto rounded-t-2xl border-t border-border bg-surface p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl lg:max-w-xl lg:rounded-2xl lg:border">
              <div className="flex items-center justify-between gap-2">
                <SectionHeading
                  title="Profit khusus"
                  detail="Pengecualian dari profit default. Paket lebih diutamakan dari negara, negara dari default."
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
      {/* Editor: a floating card, centred in the content area, never edge-to-edge */}
      {editorOpen && (
        <FixedLayer>
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2 pb-[max(8px,env(safe-area-inset-bottom))] lg:left-[272px] xl:inset-y-0 xl:left-auto xl:right-4 xl:top-24 xl:items-start xl:justify-end xl:px-0 xl:pb-4">
            <div
              role="region"
              aria-label="Ubah profit"
              className="pointer-events-auto w-full max-w-xl space-y-2.5 xl:w-[368px] xl:max-w-none rounded-2xl border border-border bg-surface p-3 shadow-[0_8px_32px_rgba(0,0,0,0.18)]"
            >
              {busy || previewing ? (
                <div className="admin-progress" role="progressbar" aria-label="Memproses" />
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-[13px] font-semibold">
                  {editing ? editing.packageCode : `${selectionCount} paket dipilih`}
                </p>
                <button
                  type="button"
                  aria-label="Tutup"
                  onClick={() => {
                    setSelected(new Set());
                    setScopeAllFiltered(false);
                    setEditing(null);
                  }}
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="space-y-1 text-[12px]">
                <span className="text-muted-foreground">Profit di atas harga modal</span>
                <span className="flex min-h-11 items-center gap-1 rounded-xl border border-border px-3">
                  <input
                    value={markupPercent}
                    onChange={(event) => setMarkupPercent(event.target.value)}
                    inputMode="decimal"
                    placeholder="mis. 25"
                    aria-label="Profit persen"
                    autoFocus
                    className="w-full min-w-0 bg-transparent text-[16px] font-semibold outline-none"
                  />
                  <Percent className="size-4 text-muted-foreground" />
                </span>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[15, 20, 25, 30, 40].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMarkupPercent(String(value))}
                      className={`min-h-8 rounded-full border px-3 text-[12px] font-semibold ${markupPercent.trim() === String(value) ? "border-brand-red bg-brand-red-soft text-brand-red" : "border-border"}`}
                    >
                      {value}%
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-[12px]">
                <span className="shrink-0 text-muted-foreground">+ Tambahan per paket</span>
                <span className="flex min-h-10 min-w-0 flex-1 items-center gap-1 rounded-xl border border-border px-2.5">
                  <span className="text-muted-foreground">Rp</span>
                  <MoneyInput
                    value={markupFixed}
                    onValueChange={setMarkupFixed}
                    placeholder="0 (opsional)"
                    aria-label="Profit nominal"
                    className="w-full min-w-0 bg-transparent text-[14px] outline-none"
                  />
                </span>
              </label>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Catatan (opsional)"
                aria-label="Catatan perubahan"
                className="min-h-10 w-full rounded-xl border border-border px-2.5 text-[13px] outline-none"
              />
              {touched && markupProblems.length > 0 ? (
                <p className="text-[11.5px] text-destructive">{markupProblems.join(" ")}</p>
              ) : !touched ? (
                <p className="text-[11.5px] text-muted-foreground">
                  Isi profit persen atau pilih salah satu angka di atas. Dampaknya langsung
                  dihitung.
                </p>
              ) : previewing ? (
                <p className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                  <LoaderCircle className="size-3.5 animate-spin" /> Menghitung dampak…
                </p>
              ) : null}
              {preview && (
                <div className="rounded-xl bg-secondary p-2 text-[12px]">
                  <p className="font-semibold">
                    {preview.summary.affected} paket · naik {preview.summary.increased} · turun{" "}
                    {preview.summary.decreased} · margin rata-rata{" "}
                    {preview.summary.averageAfterMarginPercent.toFixed(1)}%
                  </p>
                  {(preview.summary.becomesUnaffordable > 0 || preview.summary.lossMaking > 0) && (
                    <p className="mt-0.5 font-semibold text-destructive">
                      {preview.summary.becomesUnaffordable > 0
                        ? `${preview.summary.becomesUnaffordable} jadi melebihi saldo. `
                        : ""}
                      {preview.summary.lossMaking > 0
                        ? `${preview.summary.lossMaking} rugi (diblokir).`
                        : ""}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    aria-expanded={showPreview}
                    className="mt-1 flex items-center gap-1 font-semibold text-muted-foreground"
                  >
                    Contoh paket{" "}
                    {showPreview ? (
                      <ChevronDown className="size-3.5" />
                    ) : (
                      <ChevronUp className="size-3.5" />
                    )}
                  </button>
                  {showPreview && (
                    <div className="mt-1 max-h-36 overflow-auto">
                      <table className="w-full border-collapse text-[11.5px]">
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
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {preview.sampled < preview.summary.affected && (
                        <p className="mt-1 text-muted-foreground">
                          {preview.sampled} contoh dari {preview.summary.affected} paket.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={runApply}
                disabled={!bulkReady || !preview || lossBlocked}
                className="min-h-11 w-full rounded-xl bg-brand-red text-[14px] font-semibold text-white disabled:opacity-40"
              >
                {busy ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />{" "}
                    Menyimpan…
                  </span>
                ) : (
                  `Terapkan ke ${selectionCount.toLocaleString("id-ID")} paket`
                )}
              </button>
            </div>
          </div>
        </FixedLayer>
      )}
    </AdminShell>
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
