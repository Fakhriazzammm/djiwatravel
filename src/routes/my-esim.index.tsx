import { InstallAppCard } from "@/components/install-app-card";
import { OrderLoading } from "@/components/order-loading";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  Headphones,
  History,
  Home,
  Menu,
  ShoppingBag,
  Smartphone,
  ChevronRight,
  Globe2,
  Plus,
  ReceiptText,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { getAffiliateDashboard } from "@/lib/affiliate.fn";
import { LazyEsimCatalog } from "@/components/esim-catalog";
import { TopupFlow } from "@/components/topup-flow";
import { useUnreadNotifications } from "@/hooks/use-unread-notifications";
import { EsimDetailView } from "@/components/esim-detail-view";
import { EsimStatusBadge } from "@/components/esim-status-badge";
import { FixedLayer } from "@/components/motion-primitives";
import { Page, Wordmark, btnPrimary } from "@/components/shell";
import { destinationArt } from "@/lib/destination-art";
import { useOrders, type Order } from "@/lib/orders";
import { canTopup } from "@/lib/esim-topup";
import { useHomeEsimConfig } from "@/hooks/use-home-esim-config";
import { effectiveOrderStatus } from "@/lib/esim-status";
import { locationCodesLabel } from "@/lib/package-copy";
import { easeIos, springIos, springSnappy } from "@/lib/motion";
import {
  activationTimeline,
  formatData,
  formatGb,
  formatRemainingPercent,
  reorderIntent,
  usageView,
  type ActivationStageState,
} from "@/lib/travel-journey";

/**
 * My eSIM, wallet layout: the eSIM you are using right now is a full-width pass at the top,
 * everything else is a compact grouped list below it. Colour never carries meaning alone:
 * every bar and segment also has a sentence next to it.
 */
const STAGE_SEGMENT: Record<ActivationStageState, string> = {
  done: "bg-success",
  current: "bg-primary",
  todo: "bg-secondary",
  failed: "bg-brand-red",
};

const SECTION_ICON = {
  saya: Smartphone,
  beli: ShoppingBag,
  topup: RefreshCw,
  lainnya: Menu,
} as const;

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const HISTORY_STATUSES = ["EXPIRED", "REFUNDED", "CANCELLED", "PROVISIONING_FAILED"];
const DAY_MS = 86_400_000;

export const Route = createFileRoute("/my-esim/")({
  head: () => ({
    meta: [
      { title: "My eSIM — Djiwa Travel" },
      { name: "description", content: "Semua eSIM perjalananmu di satu tempat." },
      { property: "og:title", content: "My eSIM — Djiwa Travel" },
      { property: "og:description", content: "Semua eSIM perjalananmu di satu tempat." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { tab?: "beli" | "topup" } =>
    search["tab"] === "beli" || search["tab"] === "topup" ? { tab: search["tab"] } : {},
  component: MyEsim,
});

/** Everything a pass or a row needs, derived once from one order. */
function useEsimView(o: Order) {
  const lowPercent = useHomeEsimConfig().lowQuotaPercent;
  const status = effectiveOrderStatus(o.status, o.expiresAt);
  const ready = status === "READY" || status === "INSTALLED";
  const history = HISTORY_STATUSES.includes(status);
  const usage = usageView({
    volumeBytes: o.usageVolumeBytes ?? o.volumeBytes ?? null,
    usedGb: o.usedGb ?? null,
    unlimited: o.unlimited === true,
    active: status === "INSTALLED",
    lowPercent,
  });
  const lowQuota = status === "INSTALLED" && usage.kind === "measured" && usage.low;
  const reorder = reorderIntent({ packageId: o.packageId, status, locationCodes: o.locationCodes });
  const topup = canTopup(o, status);
  const daysLeft =
    ready && o.expiresAt ? Math.max(0, Math.ceil((o.expiresAt - Date.now()) / DAY_MS)) : null;
  return {
    status,
    ready,
    history,
    inProgress: !ready && !history,
    usage,
    lowQuota,
    reorder,
    topup,
    // A live Firsty eSIM takes extra data in place; buying a new eSIM is only for the others.
    showReorder: history || (lowQuota && !topup),
    daysLeft,
    timeline: activationTimeline(status),
    art: destinationArt(o.locationCodes?.[0]),
    packageName: o.packageName ?? o.packageId,
    quotaLabel:
      o.unlimited === true
        ? "Unlimited"
        : o.volumeBytes != null && o.volumeBytes > 0
          ? formatGb(o.volumeBytes)
          : "Kuota belum tersedia",
  };
}

function DestinationArt({
  src,
  muted,
  className,
}: {
  src: string | null | undefined;
  muted?: boolean;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img
      src={src}
      alt=""
      width={64}
      height={64}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`${className} object-contain ${muted ? "opacity-60 grayscale" : ""}`}
    />
  ) : (
    <Globe2 className={`${className} p-1 text-muted-foreground`} aria-hidden="true" />
  );
}

/** Remaining-data bar. The percent text is the accessible value; the fill only mirrors it. */
function QuotaBar({ percent, low, label }: { percent: number; low: boolean; label: string }) {
  const reduce = useReducedMotion();
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={label}
      className="h-2 overflow-hidden rounded-full bg-foreground/10"
    >
      <motion.span
        className={`block h-full origin-left rounded-full ${low ? "bg-brand-red" : "bg-success"}`}
        initial={reduce ? false : { scaleX: 0 }}
        animate={{ scaleX: Math.min(100, Math.max(0, percent)) / 100 }}
        transition={reduce ? { duration: 0 } : { duration: 0.7, ease: easeIos, delay: 0.1 }}
      />
    </div>
  );
}

function StageBar({ o }: { o: Order }) {
  const reduce = useReducedMotion();
  const { timeline } = useEsimView(o);
  const done = timeline.stages.filter((stage) => stage.state === "done").length;
  return (
    <div>
      <div className="flex gap-1" aria-hidden="true">
        {timeline.stages.map((stage, i) => (
          <span key={stage.id} className="h-1 flex-1 overflow-hidden rounded-full bg-secondary">
            <motion.span
              className={`block h-full origin-left rounded-full ${STAGE_SEGMENT[stage.state]}`}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: stage.state === "todo" ? 0 : 1 }}
              transition={
                reduce ? { duration: 0 } : { duration: 0.5, ease: easeIos, delay: 0.1 + i * 0.08 }
              }
            />
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-[12px] text-muted-foreground">
        {timeline.headline} · {done} dari {timeline.stages.length} tahap
      </p>
    </div>
  );
}

/**
 * Hero pass for the eSIM in use. Data left is the headline because it is the one number a
 * traveller checks; validity and the two follow-up actions sit under it.
 */
function EsimPass({ o }: { o: Order }) {
  const reduce = useReducedMotion();
  const v = useEsimView(o);
  const measured =
    v.status === "INSTALLED" &&
    v.usage.kind === "measured" &&
    v.usage.remainingPercent !== null &&
    v.usage.remainingBytes !== null
      ? v.usage
      : null;

  return (
    <motion.article
      initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduce ? { duration: 0 } : springIos}
      className={`relative mt-4 overflow-hidden rounded-[26px] shadow-[0_18px_40px_-28px_rgba(0,0,0,0.45),inset_0_0_0_1px_rgba(60,60,67,0.08)] ${v.art.tint}`}
    >
      <Link to="/my-esim/$id" params={{ id: o.id }} className={`tap block p-4 ${FOCUS}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {locationCodesLabel(o.locationCodes)}
            </p>
            <h2 className="mt-0.5 truncate text-[17px] font-semibold leading-snug">
              {v.packageName}
            </h2>
            <div className="mt-1.5">
              <EsimStatusBadge status={v.status} low={v.lowQuota} />
            </div>
          </div>
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/80 shadow-[0_6px_14px_-10px_rgba(0,0,0,0.4)]">
            <DestinationArt src={v.art.src} className="size-9" />
          </span>
        </div>

        <div className="mt-4">
          {measured ? (
            <>
              <div className="flex items-end justify-between gap-2">
                <p className="text-[26px] font-bold leading-none tracking-tight tabular-nums">
                  {formatData(measured.remainingBytes!)}
                  <span className="ml-1 text-[13px] font-medium text-muted-foreground">
                    tersisa
                  </span>
                </p>
                <span className="text-[13px] font-semibold tabular-nums">
                  {formatRemainingPercent(measured)}
                </span>
              </div>
              <div className="mt-2">
                <QuotaBar
                  percent={measured.remainingPercent!}
                  low={measured.low}
                  label={`Sisa ${formatData(measured.remainingBytes!)} (${formatRemainingPercent(measured)})`}
                />
              </div>
            </>
          ) : (
            <p className="text-[14px] text-muted-foreground">
              {v.status === "READY"
                ? "eSIM siap. Ketuk untuk memasang dan melihat kode aktivasi."
                : v.usage.kind === "unlimited"
                  ? "Unlimited"
                  : v.usage.kind === "measured"
                    ? v.quotaLabel
                    : v.usage.note}
            </p>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-3 divide-x divide-foreground/10 rounded-2xl bg-white/70 py-2.5 text-center">
          <div>
            <dt className="text-[11px] text-muted-foreground">Paket</dt>
            <dd className="text-[13px] font-semibold tabular-nums">{v.quotaLabel}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Durasi</dt>
            <dd className="text-[13px] font-semibold tabular-nums">{o.durationDays ?? 0} hari</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Berlaku</dt>
            <dd className="text-[13px] font-semibold tabular-nums">
              {v.daysLeft !== null ? `${v.daysLeft} hari lagi` : "—"}
            </dd>
          </div>
        </dl>
      </Link>

      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        <Link
          to="/receipt/$id"
          params={{ id: o.id }}
          className={`tap inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-white/80 text-[13px] font-semibold ${FOCUS}`}
        >
          <ReceiptText className="size-4" aria-hidden="true" />
          Struk
        </Link>
        {v.topup ? (
          <Link
            to="/my-esim/$id"
            params={{ id: o.id }}
            search={{ topup: "1" }}
            data-testid="esim-card-topup"
            className={`tap inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-brand-red text-[13px] font-semibold text-white ${FOCUS}`}
          >
            <Plus className="size-4" aria-hidden="true" />
            Tambah kuota
          </Link>
        ) : (
          <Link
            to={v.reorder.href}
            params={{ id: v.reorder.packageId }}
            className={`tap inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-brand-red text-[13px] font-semibold text-white ${FOCUS}`}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            {v.reorder.label}
          </Link>
        )}
      </div>
    </motion.article>
  );
}

/**
 * Compact list row. Exported for the quota tests. The main link and the trailing actions are
 * siblings, so there are never nested anchors.
 */
export function EsimCard({ o, index = 0 }: { o: Order; index?: number }) {
  const reduce = useReducedMotion();
  const v = useEsimView(o);
  const measured =
    v.status === "INSTALLED" &&
    v.usage.kind === "measured" &&
    v.usage.remainingPercent !== null &&
    v.usage.remainingBytes !== null
      ? v.usage
      : null;

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0 } : { ...springIos, delay: Math.min(index, 6) * 0.04 }}
      className="list-none"
    >
      <Link
        to={v.ready ? "/my-esim/$id" : "/order/$id"}
        params={{ id: o.id }}
        className={`tap group flex items-start gap-3 px-3 py-3 ${FOCUS}`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary">
          <DestinationArt src={v.art.src} muted={v.history} className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p
              className={`truncate text-[15px] font-semibold leading-snug ${v.history ? "text-foreground/70" : ""}`}
            >
              {v.packageName}
            </p>
            {measured ? (
              <span
                className={`shrink-0 text-[13px] font-semibold tabular-nums ${measured.low ? "text-brand-red" : ""}`}
              >
                {formatRemainingPercent(measured)}
              </span>
            ) : (
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            )}
          </div>
          <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
            {locationCodesLabel(o.locationCodes)} · {v.quotaLabel} · {o.durationDays ?? 0} hari
          </p>

          <div className="mt-2">
            {v.inProgress ? (
              <StageBar o={o} />
            ) : measured ? (
              <>
                <QuotaBar
                  percent={measured.remainingPercent!}
                  low={measured.low}
                  label={`Sisa ${formatData(measured.remainingBytes!)} (${formatRemainingPercent(measured)})`}
                />
                <p className="mt-1.5 text-[12px] text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {formatData(measured.remainingBytes!)} tersisa
                  </span>
                  {measured.totalBytes !== null && ` dari ${formatGb(measured.totalBytes)}`}
                </p>
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <EsimStatusBadge status={v.status} low={v.lowQuota} />
                <span className="text-[12px] text-muted-foreground">
                  {v.history
                    ? v.timeline.headline
                    : v.status === "READY"
                      ? "Siap dipasang"
                      : v.usage.kind === "unlimited"
                        ? "Unlimited"
                        : v.usage.kind === "measured"
                          ? null
                          : v.usage.note}
                </span>
              </div>
            )}
          </div>
        </div>
      </Link>

      <div className="-mt-1 flex items-center gap-1 pb-2 pl-[60px] pr-2">
        <Link
          to="/receipt/$id"
          params={{ id: o.id }}
          className={`tap inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-muted-foreground hover:bg-secondary hover:text-foreground ${FOCUS}`}
        >
          <ReceiptText className="size-3.5" aria-hidden="true" />
          Struk
        </Link>
        {v.topup && (
          <Link
            to="/my-esim/$id"
            params={{ id: o.id }}
            search={{ topup: "1" }}
            data-testid="esim-card-topup"
            className={`tap inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-brand-red hover:bg-brand-red/10 ${FOCUS}`}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Tambah kuota
          </Link>
        )}
        {v.showReorder && (
          <Link
            to={v.reorder.href}
            params={{ id: v.reorder.packageId }}
            className={`tap inline-flex min-h-9 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-brand-red hover:bg-brand-red/10 ${FOCUS}`}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {v.reorder.label}
          </Link>
        )}
      </div>
    </motion.li>
  );
}

type Tab = "active" | "pending" | "history";

const TAB_LABEL: Record<Tab, string> = {
  active: "Aktif",
  pending: "Diproses",
  history: "Riwayat",
};
const TABS = Object.keys(TAB_LABEL) as Tab[];
const HISTORY_PAGE = 5;

type Section = "saya" | "beli" | "topup" | "lainnya";
const SECTIONS: ReadonlyArray<readonly [Section, string]> = [
  ["saya", "eSIM Saya"],
  ["beli", "Beli eSIM"],
  ["topup", "Top up"],
  ["lainnya", "Lainnya"],
];

/** Everything else about eSIMs, one tap away, with live figures so each row says what is inside. */
function EsimMore({
  unread,
  activeCount,
  historyCount,
  onHistory,
}: {
  unread: number;
  activeCount: number;
  historyCount: number;
  onHistory: () => void;
}) {
  const [commission, setCommission] = useState<{ available: number; pending: number } | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      void getAffiliateDashboard()
        .then((dash) => {
          if (alive && dash.state === "ready" && dash.account)
            setCommission({ available: dash.stats.availableIdr, pending: dash.stats.pendingIdr });
        })
        .catch(() => undefined);
    load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);
  const idr = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
  const rowCls = `tap flex min-h-12 w-full items-center gap-3 px-3.5 py-2 text-left ${FOCUS}`;
  const Icon = ({ children, tone }: { children: ReactNode; tone: string }) => (
    <span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${tone}`}>
      {children}
    </span>
  );
  const Text = ({ title, hint }: { title: string; hint: string }) => (
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-semibold leading-tight">{title}</span>
      <span className="block truncate text-[12px] text-muted-foreground">{hint}</span>
    </span>
  );
  const chev = <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />;
  return (
    <div className="mt-3 space-y-3">
      <Link
        to="/affiliate"
        className={`tap block rounded-[20px] bg-gradient-to-br from-[#12805c] to-[#1fa97a] p-4 text-white ${FOCUS}`}
      >
        <span className="text-[12px] font-medium opacity-90">Komisi bisa ditarik</span>
        <span className="mt-0.5 block text-[26px] font-bold leading-tight tabular-nums">
          {commission ? idr(commission.available) : "Rp0"}
        </span>
        <span className="mt-1 flex items-center justify-between text-[12px] opacity-90">
          <span>
            {commission && commission.pending > 0
              ? `${idr(commission.pending)} menunggu`
              : "Ajak teman, dapat komisi tiap pembelian"}
          </span>
          <span className="inline-flex items-center gap-0.5 font-semibold">
            Buka <ChevronRight className="size-3.5" aria-hidden="true" />
          </span>
        </span>
      </Link>

      <nav
        aria-label="Lainnya"
        className="divide-y divide-border/60 overflow-hidden rounded-[20px] bg-surface"
      >
        <Link to="/notifications" className={rowCls}>
          <Icon tone="bg-[#0A84FF]/12 text-[#0A84FF]">
            <Bell className="size-[18px]" aria-hidden="true" />
          </Icon>
          <Text
            title="Notifikasi"
            hint={unread > 0 ? `${unread} belum dibaca` : "Status eSIM dan kuota"}
          />
          {unread > 0 && (
            <span className="rounded-full bg-brand-red px-1.5 text-[11px] font-bold leading-5 text-white">
              {unread}
            </span>
          )}
          {chev}
        </Link>
        <button type="button" onClick={onHistory} className={rowCls}>
          <Icon tone="bg-[#8E8E93]/15 text-[#636366]">
            <History className="size-[18px]" aria-hidden="true" />
          </Icon>
          <Text
            title="Riwayat eSIM"
            hint={historyCount > 0 ? `${historyCount} eSIM selesai` : "Belum ada riwayat"}
          />
          {chev}
        </button>
        <Link to="/panduan" className={rowCls}>
          <Icon tone="bg-[#FF9F0A]/15 text-[#B26A00]">
            <BookOpen className="size-[18px]" aria-hidden="true" />
          </Icon>
          <Text title="Panduan" hint="Cara pasang dan tips roaming" />
          {chev}
        </Link>
        <Link to="/support" className={rowCls}>
          <Icon tone="bg-[#34C759]/15 text-[#1E7A4D]">
            <Headphones className="size-[18px]" aria-hidden="true" />
          </Icon>
          <Text
            title="Bantuan"
            hint={
              activeCount > 0
                ? "Kuota habis atau tidak ada sinyal? Chat support"
                : "Chat dengan support"
            }
          />
          {chev}
        </Link>
      </nav>
    </div>
  );
}

const STATE_META = (state: string) =>
  state === "READY" || state === "INSTALLED"
    ? { label: "Aktif", cls: "text-success" }
    : HISTORY_STATUSES.includes(state)
      ? { label: "Riwayat", cls: "text-muted-foreground" }
      : { label: "Disiapkan", cls: "text-amber-700" };

function MyEsim() {
  const orders = useOrders();
  const unread = useUnreadNotifications(true);
  const reduce = useReducedMotion();
  const [section, setSection] = useState<Section>(Route.useSearch().tab ?? "saya");
  const [picked, setPicked] = useState<Tab | null>(null);
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE);
  const groups = useMemo(() => {
    // A top-up is extra data on an eSIM already listed, never an eSIM of its own.
    const list = (orders ?? []).filter((o) => !o.topupForOrderId);
    const by = (pick: (s: ReturnType<typeof effectiveOrderStatus>) => boolean) =>
      list.filter((o) => pick(effectiveOrderStatus(o.status, o.expiresAt)));
    return {
      active: by((s) => s === "READY" || s === "INSTALLED"),
      pending: by((s) => s !== "READY" && s !== "INSTALLED" && !HISTORY_STATUSES.includes(s)),
      expired: by((s) => s === "EXPIRED"),
      closed: by((s) => s === "REFUNDED" || s === "CANCELLED" || s === "PROVISIONING_FAILED"),
    };
  }, [orders]);
  const { active, pending, expired, closed } = groups;
  const history = [...expired, ...closed];
  const counts: Record<Tab, number> = {
    active: active.length,
    pending: pending.length,
    history: history.length,
  };
  // Finished eSIMs are archived into Riwayat automatically; open on the first tab with content.
  const fallback: Tab = active.length > 0 ? "active" : pending.length > 0 ? "pending" : "history";
  const tab = picked ?? fallback;
  // The installed eSIM in use wins the pass; otherwise the newest ready one.
  const featured =
    active.find((o) => effectiveOrderStatus(o.status, o.expiresAt) === "INSTALLED") ?? active[0];
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const chips = [
    ...active,
    ...pending,
    ...(showHistory || active.length + pending.length === 0 ? history : []),
  ];
  const current = chips.find((o) => o.id === pickedId) ?? featured ?? chips[0];

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, current: Tab) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(current) + step + TABS.length) % TABS.length]!;
    setPicked(next);
    document.getElementById(`esim-tab-${next}`)?.focus();
  };

  return (
    <Page tabs={false}>
      <header className="flex items-center justify-between gap-3 pt-4">
        <h1 className="text-[22px] font-bold leading-tight tracking-tight">
          {section === "topup" ? "Top up eSIM" : "eSIM saya"}
        </h1>
        <Link
          to="/notifications"
          aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
          className={`tap relative grid size-9 place-items-center rounded-full bg-surface ${FOCUS}`}
        >
          <Bell className="size-[18px]" aria-hidden="true" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-brand-red px-1 text-center text-[10px] font-bold leading-4 text-white">
              {unread}
            </span>
          )}
        </Link>
      </header>

      {section === "beli" ? (
        <div className="mt-3">
          <LazyEsimCatalog />
        </div>
      ) : section === "topup" ? (
        <TopupFlow />
      ) : section === "lainnya" ? (
        <EsimMore
          unread={unread}
          activeCount={active.length}
          historyCount={history.length}
          onHistory={() => {
            setShowHistory(true);
            setPickedId(history[0]?.id ?? null);
            setSection("saya");
          }}
        />
      ) : orders === null ? (
        <OrderLoading list label="Memuat eSIM…" />
      ) : orders.length === 0 ? (
        <div className="mt-16 rounded-[24px] bg-surface p-4 text-center shadow-[inset_0_0_0_1px_rgba(60,60,67,0.1)]">
          <img
            src="/assets/esim/esim-pass-global-v1.webp"
            alt=""
            width={128}
            height={128}
            className="mx-auto size-20 object-contain"
          />
          <Wordmark className="mx-auto mt-2 h-10" />
          <p className="mt-1 text-[13px] text-muted-foreground">Bawa Djiwamu Lebih Jauh.</p>
          <p className="mt-3 text-[15px] font-semibold">Belum ada eSIM. Mau pergi ke mana?</p>
          <Link to="/explore" className={`${btnPrimary} mt-4`}>
            Cari Destinasi
          </Link>
        </div>
      ) : (
        <>
          <div
            role="tablist"
            aria-label="eSIM saya"
            className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]"
          >
            {chips.map((o) => {
              const state = effectiveOrderStatus(o.status, o.expiresAt);
              const selected = o.id === current?.id;
              const meta = STATE_META(state);
              return (
                <button
                  key={o.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setPickedId(o.id)}
                  className={`tap shrink-0 rounded-2xl bg-surface px-3 py-1.5 text-left ${FOCUS} ${selected ? "ring-2 ring-brand-red" : "ring-1 ring-black/5"}`}
                >
                  <span className="block max-w-36 truncate text-[13px] font-bold leading-tight">
                    {locationCodesLabel(o.locationCodes ?? [])}
                    {/^\d+(\.\d+)?\s?(GB|MB)/i.exec(o.packageName ?? "")?.[0]
                      ? ` ${/^\d+(\.\d+)?\s?(GB|MB)/i.exec(o.packageName ?? "")?.[0]}`
                      : ""}
                  </span>
                  <span className={`block text-[11px] font-semibold leading-tight ${meta.cls}`}>
                    {meta.label}
                  </span>
                </button>
              );
            })}
            {history.length > 0 && active.length + pending.length > 0 && !showHistory && (
              <button
                type="button"
                onClick={() => setShowHistory(true)}
                className={`tap shrink-0 rounded-2xl bg-secondary px-3.5 text-[12px] font-semibold text-muted-foreground ${FOCUS}`}
              >
                Riwayat {history.length}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSection("beli")}
              className={`tap shrink-0 rounded-2xl border-2 border-dashed border-border px-3.5 text-[13px] font-semibold text-muted-foreground ${FOCUS}`}
            >
              + Beli
            </button>
          </div>
          {current && <EsimDetailView key={current.id} id={current.id} embedded />}
        </>
      )}
      {section === "saya" && orders !== null && orders.length > 0 && (
        <InstallAppCard className="mt-4" />
      )}
      <FixedLayer>
        <nav
          aria-label="Menu eSIM"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <div
            role="tablist"
            aria-label="Bagian eSIM"
            className="glass pointer-events-auto mx-auto flex max-w-[406px] items-center justify-around rounded-[26px] border border-white/65 p-1.5 shadow-[0_8px_28px_rgb(40_30_90/0.2),inset_0_1px_0_rgb(255_255_255/0.8)]"
          >
            <Link
              to="/"
              aria-label="Beranda"
              className={`tap flex min-h-11 min-w-11 items-center justify-center rounded-[20px] px-2.5 text-muted-foreground ${FOCUS}`}
            >
              <Home className="size-[22px]" strokeWidth={1.7} aria-hidden="true" />
            </Link>
            {SECTIONS.map(([key, label]) => {
              const Icon = SECTION_ICON[key];
              const on = section === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-label={label}
                  onClick={() => setSection(key)}
                  className={`tap flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[20px] text-xs font-bold ${FOCUS} ${on ? "bg-brand-red-soft px-3.5 text-brand-red" : "px-2.5 text-muted-foreground"}`}
                >
                  <Icon className="size-[22px]" strokeWidth={on ? 2.2 : 1.7} aria-hidden="true" />
                  {on && <span>{label}</span>}
                </button>
              );
            })}
          </div>
        </nav>
      </FixedLayer>
    </Page>
  );
}

function EmptyTab({
  title,
  hint,
  onHistory,
}: {
  title: string;
  hint: string;
  onHistory?: (() => void) | undefined;
}) {
  return (
    <div className="mt-4 rounded-[24px] bg-surface p-4 text-center shadow-[inset_0_0_0_1px_rgba(60,60,67,0.1)]">
      <img
        src="/assets/esim/esim-pass-global-v1.webp"
        alt=""
        width={96}
        height={96}
        className="mx-auto size-14 object-contain opacity-90"
      />
      <p className="mt-2 text-[15px] font-semibold">{title}</p>
      <p className="mt-1 text-[13px] text-muted-foreground">{hint}</p>
      <div className="mt-4 flex flex-col items-center gap-2">
        <Link to="/esim/finder" className={btnPrimary}>
          Beli eSIM
        </Link>
        {onHistory && (
          <button
            type="button"
            onClick={onHistory}
            className={`tap min-h-10 rounded-xl px-4 text-[14px] font-semibold text-brand-red ${FOCUS}`}
          >
            Lihat Riwayat
          </button>
        )}
      </div>
    </div>
  );
}

/** iOS inset grouped list: one card, hairline separators between rows. */
function Group({ title, items, total }: { title: string; items: Order[]; total?: number }) {
  return (
    <section className="mt-4">
      <h2 className="mb-2 flex items-center justify-between px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        {title}
        <span className="tabular-nums">{total ?? items.length}</span>
      </h2>
      <ul className="divide-y divide-border/60 overflow-hidden rounded-[20px] bg-surface shadow-[0_10px_24px_-22px_rgba(0,0,0,0.35),inset_0_0_0_1px_rgba(60,60,67,0.08)]">
        {items.map((o, index) => (
          <EsimCard key={o.id} o={o} index={index} />
        ))}
      </ul>
    </section>
  );
}
