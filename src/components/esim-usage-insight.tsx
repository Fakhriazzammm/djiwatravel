import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RefreshCw } from "lucide-react";
import { formatData, type UsageView } from "@/lib/travel-journey";
import { snapshotAgeLabel } from "@/lib/offline-travel-snapshot";
import { DAILY_PLAN_FUNDED_DAYS } from "@/lib/daily-plan-cap";
import { springIos } from "@/lib/motion";

type Mode = "left" | "used";

const RING = 2 * Math.PI * 30;

/**
 * Usage inside the eSIM card: a ring that fills as quota is used, a tap to switch between what is
 * left and what was used, and the validity facts underneath. Every figure comes from the provider
 * reading; nothing is estimated. Motion only follows a real change (new reading, tap, refresh).
 */
export function EsimUsageInsight({
  usage,
  quotaLabel,
  durationDays,
  expiresLabel,
  dailyQuota = false,
  onRefresh,
}: {
  usage: UsageView;
  quotaLabel: string;
  durationDays: number;
  expiresLabel: string | null;
  /** A "per day" plan: the day count is an expiry window, so never present it as paid days. */
  dailyQuota?: boolean;
  onRefresh?: () => Promise<void>;
}) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>("left");
  const [refreshing, setRefreshing] = useState(false);
  const [, tick] = useState(0);
  // Keep "Diperbarui … lalu" honest while the page stays open.
  useEffect(() => {
    const timer = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const unlimited = usage.kind === "unlimited";
  const measured = usage.kind === "measured";
  const leftPercent = measured ? (usage.remainingPercent ?? 0) : unlimited ? 100 : null;
  const usedPercent = leftPercent === null ? null : 100 - leftPercent;
  const ringPercent = mode === "left" ? leftPercent : usedPercent;
  const tone = usage.low ? "#e5484d" : "#10b981";

  const big =
    mode === "left"
      ? unlimited
        ? "∞"
        : usage.remainingBytes !== null
          ? formatData(usage.remainingBytes)
          : "—"
      : usage.usedBytes !== null
        ? formatData(usage.usedBytes)
        : "—";
  const caption =
    mode === "left"
      ? unlimited
        ? "Unlimited"
        : `tersisa dari ${quotaLabel}`
      : `terpakai dari ${quotaLabel}`;
  const fresh = usage.measuredAt !== null && Date.now() - usage.measuredAt < 120_000;

  const refresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const facts: Array<[string, string]> = dailyQuota
    ? [
        ["Kuota harian", `Diisi ulang tiap hari · ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai`],
        ["Berhenti otomatis", expiresLabel ?? `Setelah ${DAILY_PLAN_FUNDED_DAYS} hari`],
      ]
    : [
        ["Masa aktif", durationDays >= 180 ? `${durationDays} hari 🎁` : `${durationDays} hari`],
        ["Berlaku hingga", expiresLabel ?? "Setelah dipasang"],
      ];

  return (
    <div className="mt-3 rounded-2xl bg-background/70 p-3" data-testid="esim-detail-stats">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={() => setMode((m) => (m === "left" ? "used" : "left"))}
          className="tap relative grid size-[76px] shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={mode === "left" ? "Tampilkan kuota terpakai" : "Tampilkan sisa kuota"}
          aria-pressed={mode === "used"}
        >
          <svg
            viewBox="0 0 72 72"
            className="absolute inset-0 size-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="36"
              cy="36"
              r="30"
              fill="none"
              strokeWidth="7"
              className="stroke-secondary"
            />
            {ringPercent !== null && (
              <motion.circle
                cx="36"
                cy="36"
                r="30"
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                stroke={mode === "left" ? tone : "#94a3b8"}
                strokeDasharray={RING}
                initial={reduce ? false : { strokeDashoffset: RING }}
                animate={{ strokeDashoffset: RING * (1 - ringPercent / 100) }}
                transition={reduce ? { duration: 0 } : { ...springIos, duration: 0.9 }}
              />
            )}
          </svg>
          <span className="relative text-[15px] font-bold tabular-nums">
            {ringPercent === null ? "—" : `${Math.round(ringPercent)}%`}
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={`${mode}-${big}`}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={reduce ? { duration: 0 } : springIos}
            >
              <b className="block text-[24px] font-bold leading-tight tabular-nums">{big}</b>
              <span className="block text-[12px] text-muted-foreground">{caption}</span>
            </motion.div>
          </AnimatePresence>
          <div className="mt-1.5 flex gap-1" role="group" aria-label="Tampilan kuota">
            {(["left", "used"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`tap min-h-7 rounded-full px-2.5 text-[11px] font-semibold transition ${
                  mode === m
                    ? "bg-foreground text-background"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                {m === "left" ? "Sisa" : "Terpakai"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-[1fr_1.25fr_1fr] gap-2 border-t border-border/60 pt-2.5">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[10.5px] text-muted-foreground">{k}</dt>
            <dd className="text-[13px] font-semibold leading-snug">{v}</dd>
          </div>
        ))}
        <div className="min-w-0">
          <dt className="text-[10.5px] text-muted-foreground">Diperbarui</dt>
          <dd className="flex items-center gap-1 text-[13px] font-semibold">
            {fresh && (
              <span className="relative flex size-2" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
            )}
            <span className="truncate">
              {usage.measuredAt ? (fresh ? "Live" : snapshotAgeLabel(usage.measuredAt)) : "—"}
            </span>
            {onRefresh && (
              <button
                type="button"
                onClick={() => void refresh()}
                disabled={refreshing}
                className="tap -m-1.5 grid size-8 place-items-center rounded-full text-muted-foreground disabled:opacity-60"
                aria-label="Perbarui pemakaian"
              >
                <RefreshCw
                  className={`size-3.5 ${refreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </dd>
        </div>
      </dl>
      {!measured && !unlimited && usage.note && (
        <p className="mt-2 text-[11.5px] text-muted-foreground">{usage.note}</p>
      )}
    </div>
  );
}
