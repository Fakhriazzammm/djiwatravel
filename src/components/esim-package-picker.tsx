import { validityLabel } from "@/lib/package-view";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { packageDataLabel } from "@/lib/package-copy";
import { bestValuePackage, defaultPackage, durationBuckets } from "@/lib/package-picker";
import type { ViewPackage } from "@/lib/package-view";
import { springSnappy } from "@/lib/motion";
import { QuotaKindGroup } from "@/components/quota-kind-group";
import { QUOTA_KINDS, groupByQuotaKind, isDailyQuota, quotaBehavior } from "@/lib/destination-days";
import { DAILY_PLAN_FUNDED_DAYS, dailyPlanShortLabel } from "@/lib/daily-plan-cap";
import { TAG_BADGE, rowTags } from "@/lib/package-tags";

const rupiah = (value: number) => `Rp${value.toLocaleString("id-ID")}`;

/**
 * Pick a package by trip length: segmented duration + radio rows + one checkout CTA.
 * The list itself comes from `getDestinationPackages`, the same reader as the destination page.
 */
export function EsimPackagePicker({
  packages,
  stockPending = false,
  onNavigate,
  footer,
}: {
  packages: ViewPackage[];
  stockPending?: boolean;
  /** Shown under the checkout button, pinned with it at the bottom of the sheet. */
  footer?: ReactNode;
  onNavigate?: () => void;
}) {
  const reduce = useReducedMotion();
  const buckets = useMemo(() => durationBuckets(packages), [packages]);
  const firstWithStock = buckets.find((bucket) => bucket.packages.some((pkg) => pkg.sellable));
  const [bucketId, setBucketId] = useState(firstWithStock?.id ?? buckets[0]?.id ?? "");
  const bucket = buckets.find((item) => item.id === bucketId) ?? buckets[0];
  const bucketPackages = bucket?.packages;
  const [selected, setSelected] = useState<string | null>(
    () => defaultPackage(bucket?.packages ?? [])?.packageCode ?? null,
  );
  useEffect(() => {
    setSelected(defaultPackage(bucketPackages ?? [])?.packageCode ?? null);
  }, [bucketPackages]);

  if (!bucket) return null;
  const best = bestValuePackage(bucket.packages)?.packageCode;
  // Same badges as the destination list (Terlaris = 10 GB, Favorit = 20 GB): the sheet is where the
  // customer actually chooses, so the picks have to be visible here too, not only on the page behind
  // the "Lihat semua paket" link.
  const tags = rowTags(packages, undefined);
  // One shared validity (365 days) is a bonus to market, not a trip length to choose.
  const uniformDays =
    packages.length > 0 && packages.every((pkg) => pkg.durationDays === packages[0]!.durationDays)
      ? packages[0]!.durationDays
      : null;
  const chosen = bucket.packages.find(
    (pkg) => pkg.packageCode === selected && (pkg.sellable || pkg.preorderAvailable),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {uniformDays !== null ? (
          <p className="rounded-xl bg-brand-red-soft px-3 py-2 text-[12.5px] font-semibold text-brand-red">
            {packages.every((pkg) => isDailyQuota(pkg))
              ? `🗓️ Kuota diisi ulang tiap hari · ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai`
              : `🗓️ Semua paket berlaku hingga ${uniformDays} hari · ${
                  packages.some((pkg) => isDailyQuota(pkg))
                    ? "sebagian kuota harian, sebagian sekali pakai"
                    : "kuota sekali pakai"
                }`}
          </p>
        ) : (
          <div
            role="tablist"
            aria-label="Lama perjalanan"
            className="flex rounded-xl bg-secondary p-1"
          >
            {buckets.map((item) => {
              const active = item.id === bucket.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setBucketId(item.id)}
                  className="tap relative min-h-11 flex-1 rounded-lg text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {active && (
                    <motion.span
                      layoutId="esim-picker-thumb"
                      transition={reduce ? { duration: 0 } : springSnappy}
                      className="absolute inset-0 rounded-lg bg-surface shadow-sm"
                    />
                  )}
                  <span className="relative">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {groupByQuotaKind(bucket.packages).map((group, groupIndex) => (
          <QuotaKindGroup
            key={group.kind}
            kind={group.kind}
            count={group.packages.length}
            defaultOpen={groupIndex === 0 || group.packages.some((p) => p.packageCode === selected)}
          >
            <div
              role="radiogroup"
              aria-label={QUOTA_KINDS[group.kind].label}
              className="space-y-2 p-2 pt-0"
            >
              {group.packages.map((pkg) => {
                const checked = pkg.packageCode === selected;
                const tag = tags.get(pkg.packageCode);
                return (
                  <button
                    key={pkg.packageCode}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    disabled={!pkg.sellable && !pkg.preorderAvailable}
                    onClick={() => setSelected(pkg.packageCode)}
                    className={`tap flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${
                      checked ? "border-brand-red bg-surface" : "border-transparent bg-secondary"
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-bold">
                        {packageDataLabel(pkg)}
                        {tag ? (
                          <span
                            className={`ml-2 whitespace-nowrap rounded-md px-1.5 py-0.5 align-[2px] text-[10px] font-bold ${TAG_BADGE[tag].className}`}
                          >
                            {TAG_BADGE[tag].label}
                          </span>
                        ) : pkg.packageCode === best ? (
                          <span className="ml-2 rounded-md bg-brand-red-soft px-1.5 py-0.5 align-[2px] text-[10px] font-bold text-brand-red">
                            Hemat
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-[12px] text-muted-foreground">
                        {isDailyQuota(pkg)
                          ? dailyPlanShortLabel(pkg.volumeBytes)
                          : uniformDays !== null
                            ? `Aktif ${uniformDays} hari`
                            : validityLabel(pkg.durationDays)}
                        {quotaBehavior(pkg) ? ` · ${quotaBehavior(pkg)}` : ""}
                        {!pkg.sellable
                          ? pkg.preorderAvailable
                            ? " · Pre-order"
                            : stockPending
                              ? " · Memeriksa stok"
                              : " · Habis"
                          : ""}
                      </span>
                    </span>
                    <span className="text-[15px] font-bold tabular-nums">
                      {rupiah(pkg.priceIdr)}
                    </span>
                  </button>
                );
              })}
            </div>
          </QuotaKindGroup>
        ))}
      </div>

      <div className="shrink-0 bg-background pt-3">
        {chosen ? (
          <Link
            to="/checkout/$id"
            params={{ id: chosen.packageCode }}
            onClick={onNavigate}
            className="tap mt-3 flex min-h-10 w-full items-center justify-center rounded-xl bg-brand-red text-[14px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {chosen.preorderAvailable && !chosen.sellable ? "Pre-order" : "Lanjut bayar"} ·{" "}
            {rupiah(chosen.priceIdr)}
          </Link>
        ) : (
          <p className="mt-3 rounded-xl bg-secondary p-3 text-center text-sm text-muted-foreground">
            Belum ada paket yang bisa dibeli di rentang ini.
          </p>
        )}
        {footer}
      </div>
    </div>
  );
}
