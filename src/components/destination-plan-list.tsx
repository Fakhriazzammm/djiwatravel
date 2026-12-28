import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AffiliateShareButton } from "@/components/affiliate-share-button";
import { StickyCta } from "@/components/shell";
import { DAILY_PLAN_FUNDED_DAYS } from "@/lib/daily-plan-cap";
import { effectiveDays, isDailyQuota } from "@/lib/destination-days";
import {
  daysChips,
  daysLabel,
  matchesDays,
  pricePerValidityDay,
  scopeOf,
  scopeTabs,
  usageLevel,
  type DaysFilter,
  type ScopeId,
} from "@/lib/destination-scopes";
import {
  packageCoverageLabel,
  packageDisplayedGb,
  packageIsUnlimited,
  packageVariantLabel,
} from "@/lib/package-copy";
import { rowTags } from "@/lib/package-tags";
import type { ViewPackage } from "@/lib/package-view";
import { rupiah } from "@/lib/pricing";

/** Ready = in stock now; "Dikirim 24 jam" = pre-order we fulfil within a day. */
function StockPill({ pkg }: { pkg: ViewPackage }) {
  if (pkg.sellable) {
    return <span className={`${PILL} bg-emerald-100 text-emerald-700`}>Ready</span>;
  }
  if (pkg.preorderAvailable === true) {
    return <span className={`${PILL} bg-amber-100 text-amber-800`}>Dikirim 24 jam</span>;
  }
  return null;
}

const isBuyable = (pkg: ViewPackage) => pkg.sellable || pkg.preorderAvailable === true;

/** "3" + "GB" for the tile; per-day plans read as their one-day quota. */
function tileData(pkg: ViewPackage): { amount: string; unit: string } {
  if (packageIsUnlimited(pkg)) return { amount: "∞", unit: "GB" };
  const gb = packageDisplayedGb(pkg.volumeBytes);
  if (gb >= 1) return { amount: String(Math.round(gb)), unit: "GB" };
  const mb = Math.max(1, Math.round(pkg.volumeBytes / 1024 ** 2));
  return { amount: String(mb), unit: "MB" };
}

function titleOf(pkg: ViewPackage): string {
  const { amount, unit } = tileData(pkg);
  const size = packageIsUnlimited(pkg) ? "Unlimited" : `${amount} ${unit}`;
  return isDailyQuota(pkg) ? `${size} per hari` : `${size} · ${daysLabel(pkg.durationDays)}`;
}

const PILL = "rounded px-1.5 py-px text-[10px] font-bold leading-tight";

function Row({
  pkg,
  selected,
  tag,
  showCoverage,
  onSelect,
}: {
  pkg: ViewPackage;
  selected: boolean;
  tag: "Disarankan" | "Termurah" | null;
  showCoverage: boolean;
  onSelect: () => void;
}) {
  const { amount, unit } = tileData(pkg);
  const variant = packageVariantLabel(pkg.name);
  const buyable = isBuyable(pkg);
  const perDay = isDailyQuota(pkg) ? null : pricePerValidityDay(pkg);
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        disabled={!buyable}
        aria-pressed={selected}
        className={`tap flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-red disabled:opacity-50 ${
          selected ? "bg-brand-red/[0.07]" : ""
        }`}
      >
        <span
          className={`flex size-10 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${
            selected ? "bg-brand-red text-white" : "bg-secondary text-foreground"
          }`}
          aria-hidden="true"
        >
          <b className="text-[15px] font-extrabold">{amount}</b>
          <span className="mt-0.5 text-[8.5px] font-bold">{unit}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold leading-snug">
            {titleOf(pkg)}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
            <StockPill pkg={pkg} />
            {tag === "Disarankan" && (
              <span className={`${PILL} bg-brand-red/10 text-brand-red`}>Disarankan</span>
            )}
            {tag === "Termurah" && (
              <span className={`${PILL} bg-amber-100 text-amber-800`}>Termurah</span>
            )}
            {variant && (
              <span className={`${PILL} bg-secondary text-foreground/70`}>{variant}</span>
            )}
            <span className="truncate">
              {!buyable ? "Habis" : showCoverage ? packageCoverageLabel(pkg) : usageLevel(pkg)}
            </span>
          </span>
        </span>
        <span className="shrink-0 text-right leading-tight">
          <b className="block text-[14.5px] font-bold tracking-tight">{rupiah(pkg.priceIdr)}</b>
          {perDay !== null && (
            <span className="block text-[10.5px] text-muted-foreground">
              ≈ {rupiah(perDay)}/hari
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/**
 * Compact plan picker for any destination (country, multi-country, region or world): coverage tabs,
 * one row of trip-length chips, rows that only select, and a single Beli button in the bar.
 */
export function DestinationPlanList({
  destinationName,
  packages,
  sellerCode,
  stockPending,
  embedded = false,
  onNavigate,
}: {
  destinationName: string;
  packages: readonly ViewPackage[];
  sellerCode: string | undefined;
  stockPending: boolean;
  /** Inside a bottom sheet: the list scrolls and the buy bar sits under it instead of the page bar. */
  embedded?: boolean;
  /** Called when a link in the buy bar leaves the sheet (so the sheet can close). */
  onNavigate?: () => void;
}) {
  const [scopeState, setScope] = useState<ScopeId | null>(null);
  const [filterState, setFilter] = useState<DaysFilter>("all");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const tabs = useMemo(() => scopeTabs(packages), [packages]);
  const scope = tabs.find((t) => t.id === scopeState)?.id ?? tabs[0]?.id ?? null;
  const inScope = useMemo(
    () => (scope ? packages.filter((p) => scopeOf(p) === scope) : [...packages]),
    [packages, scope],
  );
  const chips = useMemo(() => daysChips(inScope), [inScope]);
  const filter = chips.some((c) => c.id === filterState) ? filterState : "all";

  const rows = useMemo(
    () =>
      inScope
        .filter((p) => matchesDays(p, filter))
        .sort(
          (a, b) =>
            Number(isDailyQuota(a)) - Number(isDailyQuota(b)) ||
            effectiveDays(a) - effectiveDays(b) ||
            a.priceIdr - b.priceIdr,
        ),
    [inScope, filter],
  );
  const tags = useMemo(() => rowTags(rows, sellerCode), [rows, sellerCode]);
  const tagOf = (pkg: ViewPackage) => {
    const tag = tags.get(pkg.packageCode);
    return tag === "best_seller" ? "Disarankan" : tag === "cheapest" ? "Termurah" : null;
  };

  const selected =
    rows.find((p) => p.packageCode === selectedCode && isBuyable(p)) ??
    rows.find((p) => p.packageCode === sellerCode && isBuyable(p)) ??
    rows.find(isBuyable);

  // Group by validity so the list reads as short sections instead of one long column.
  const groups = useMemo(() => {
    const out: { key: string; label: string; rows: ViewPackage[] }[] = [];
    for (const pkg of rows) {
      const key = isDailyQuota(pkg) ? "daily" : String(pkg.durationDays);
      let group = out.find((g) => g.key === key);
      if (!group) {
        group = {
          key,
          label: isDailyQuota(pkg)
            ? `Kuota per hari · harga untuk ${DAILY_PLAN_FUNDED_DAYS} hari`
            : daysLabel(pkg.durationDays),
          rows: [],
        };
        out.push(group);
      }
      group.rows.push(pkg);
    }
    return out;
  }, [rows]);

  return embedded ? (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {tabs.length > 0 && (
          <div
            role="tablist"
            aria-label="Cakupan paket"
            className="mt-3 flex gap-0.5 rounded-xl bg-secondary p-0.5"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={scope === tab.id}
                onClick={() => {
                  setScope(tab.id);
                  setFilter("all");
                }}
                className={`tap min-h-9 min-w-0 flex-1 truncate rounded-[10px] px-1 text-[12.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red ${
                  scope === tab.id ? "bg-background shadow-sm" : "text-muted-foreground"
                }`}
              >
                {tab.label} <span className="font-medium text-muted-foreground">{tab.count}</span>
              </button>
            ))}
          </div>
        )}
        {scope && scope !== "own" && (
          <p className="mt-2 px-0.5 text-[11.5px] text-muted-foreground">
            Satu eSIM untuk beberapa negara, termasuk {destinationName}.
          </p>
        )}
        {chips.length > 0 && (
          <div
            role="group"
            aria-label="Lama perjalanan"
            className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {chips.map((chip) => (
              <button
                key={String(chip.id)}
                type="button"
                aria-pressed={filter === chip.id}
                onClick={() => setFilter(chip.id)}
                className={`tap min-h-8 shrink-0 rounded-full border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red ${
                  filter === chip.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-foreground/80"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
        {rows.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-surface p-3 text-center text-[13px] text-muted-foreground">
            Belum ada paket untuk pilihan ini.
          </p>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="mt-3" aria-label={group.label}>
              <h2 className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                {group.label}
              </h2>
              <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl bg-surface">
                {group.rows.map((pkg) => (
                  <Row
                    key={pkg.packageCode}
                    pkg={pkg}
                    selected={selected?.packageCode === pkg.packageCode}
                    tag={tagOf(pkg)}
                    showCoverage={scope !== null && scope !== "own"}
                    onSelect={() => setSelectedCode(pkg.packageCode)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
        {stockPending && rows.length > 0 && (
          <p className="mt-2 px-1 text-[11px] text-muted-foreground">Stok sedang diperbarui.</p>
        )}
      </div>
      {selected && (
        <div className="shrink-0 border-t border-border/70 pt-3">
          {" "}
          <div className="flex items-center gap-3 pb-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-[11.5px] text-muted-foreground">
                <StockPill pkg={selected} />
                <span className="truncate">{titleOf(selected)}</span>
              </p>
              <p className="flex items-baseline gap-2">
                <span className="text-[17px] font-bold tracking-tight">
                  {rupiah(selected.priceIdr)}
                </span>
                <Link
                  to="/plan/$id"
                  params={{ id: selected.packageCode }}
                  onClick={onNavigate}
                  className="text-[12px] font-semibold text-brand-red"
                >
                  Detail
                </Link>
              </p>
            </div>
            <AffiliateShareButton
              packageCode={selected.packageCode}
              path={`/plan/${selected.packageCode}`}
              title={`eSIM ${destinationName} ${titleOf(selected)}`}
            />
            <Link
              to="/checkout/$id"
              params={{ id: selected.packageCode }}
              onClick={onNavigate}
              className="tap inline-flex min-h-11 min-w-24 shrink-0 items-center justify-center rounded-xl bg-brand-red px-4 text-[14px] font-bold text-white transition hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red focus-visible:ring-offset-2"
            >
              {selected.sellable ? "Beli" : "Pre-order"}
            </Link>
          </div>
        </div>
      )}
    </div>
  ) : (
    <>
      {tabs.length > 0 && (
        <div
          role="tablist"
          aria-label="Cakupan paket"
          className="mt-3 flex gap-0.5 rounded-xl bg-secondary p-0.5"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={scope === tab.id}
              onClick={() => {
                setScope(tab.id);
                setFilter("all");
              }}
              className={`tap min-h-9 min-w-0 flex-1 truncate rounded-[10px] px-1 text-[12.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red ${
                scope === tab.id ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              {tab.label} <span className="font-medium text-muted-foreground">{tab.count}</span>
            </button>
          ))}
        </div>
      )}
      {scope && scope !== "own" && (
        <p className="mt-2 px-0.5 text-[11.5px] text-muted-foreground">
          Satu eSIM untuk beberapa negara, termasuk {destinationName}.
        </p>
      )}
      {chips.length > 0 && (
        <div
          role="group"
          aria-label="Lama perjalanan"
          className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {chips.map((chip) => (
            <button
              key={String(chip.id)}
              type="button"
              aria-pressed={filter === chip.id}
              onClick={() => setFilter(chip.id)}
              className={`tap min-h-8 shrink-0 rounded-full border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red ${
                filter === chip.id
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-foreground/80"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
      {rows.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-surface p-3 text-center text-[13px] text-muted-foreground">
          Belum ada paket untuk pilihan ini.
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.key} className="mt-3" aria-label={group.label}>
            <h2 className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {group.label}
            </h2>
            <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl bg-surface">
              {group.rows.map((pkg) => (
                <Row
                  key={pkg.packageCode}
                  pkg={pkg}
                  selected={selected?.packageCode === pkg.packageCode}
                  tag={tagOf(pkg)}
                  showCoverage={scope !== null && scope !== "own"}
                  onSelect={() => setSelectedCode(pkg.packageCode)}
                />
              ))}
            </ul>
          </section>
        ))
      )}
      {stockPending && rows.length > 0 && (
        <p className="mt-2 px-1 text-[11px] text-muted-foreground">Stok sedang diperbarui.</p>
      )}
      {selected && (
        <>
          <div className="h-16" aria-hidden="true" />
          <StickyCta compact>
            <div className="flex items-center gap-3 pb-2">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[11.5px] text-muted-foreground">
                  <StockPill pkg={selected} />
                  <span className="truncate">{titleOf(selected)}</span>
                </p>
                <p className="flex items-baseline gap-2">
                  <span className="text-[17px] font-bold tracking-tight">
                    {rupiah(selected.priceIdr)}
                  </span>
                  <Link
                    to="/plan/$id"
                    params={{ id: selected.packageCode }}
                    onClick={onNavigate}
                    className="text-[12px] font-semibold text-brand-red"
                  >
                    Detail
                  </Link>
                </p>
              </div>
              <AffiliateShareButton
                packageCode={selected.packageCode}
                path={`/plan/${selected.packageCode}`}
                title={`eSIM ${destinationName} ${titleOf(selected)}`}
              />
              <Link
                to="/checkout/$id"
                params={{ id: selected.packageCode }}
                onClick={onNavigate}
                className="tap inline-flex min-h-11 min-w-24 shrink-0 items-center justify-center rounded-xl bg-brand-red px-4 text-[14px] font-bold text-white transition hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red focus-visible:ring-offset-2"
              >
                {selected.sellable ? "Beli" : "Pre-order"}
              </Link>
            </div>
          </StickyCta>
        </>
      )}
    </>
  );
}
