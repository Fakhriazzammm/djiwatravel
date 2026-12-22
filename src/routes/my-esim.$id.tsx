import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useHomeEsimConfig } from "@/hooks/use-home-esim-config";
import { Headphones, Plus, Share2 } from "lucide-react";
import { OrderLoading } from "@/components/order-loading";
import { statusPrimary, statusSecondary } from "@/components/esim-status-card";
import { BackBar, Page, btnSoft, group, row } from "@/components/shell";
import { InstallGuide, ManualDetails } from "@/components/esim-install";
import { DetailSegments, EsimDetailCard, type DetailTab } from "@/components/esim-detail-card";
import { hasGuestOrderAccess, refreshOrdersFromServer, useOrders } from "@/lib/orders";
import { SUPPORT_WHATSAPP_URL } from "@/lib/support-contact";
import { effectiveOrderStatus, ORDER_STATUS_LABEL } from "@/lib/esim-status";
import { snapshotAgeLabel } from "@/lib/offline-travel-snapshot";
import { TravelChecklist } from "@/components/travel-checklist";
import { EsimSubscriptionNote } from "@/components/esim-subscription-note";
import { EsimTopupPanel } from "@/components/esim-topup-panel";
import { canTopup } from "@/lib/esim-topup";
import { refreshFirstyUsage } from "@/lib/firsty-usage-refresh.fn";
import { TravelUsageCard } from "@/components/travel-usage-card";
import { TravelSupportDialog } from "@/components/travel-support-dialog";
import { EsimShareSheet } from "@/components/esim-share-sheet";
import { OwnerShareNotice } from "@/components/esim-share/owner-share-notice";
import { useClaimedShareLink } from "@/hooks/use-claimed-share-link";
import { OfflineSnapshotBanner } from "@/components/offline-snapshot-banner";
import {
  readTripPlan,
  setChecklistItem,
  TRIP_PLANS_EVENT,
  writeDepartureDate,
} from "@/lib/travel-checklist-store";
import {
  buildTravelSnapshot,
  clearTravelSnapshot,
  isSnapshotStale,
  readTravelSnapshot,
  writeTravelSnapshot,
  type TravelSnapshot,
} from "@/lib/offline-travel-snapshot";
import {
  activationTimeline,
  buildTravelChecklist,
  formatData,
  calendarDaysUntil,
  checklistProgress,
  parseDepartureDate,
  reorderIntent,
  usageView,
} from "@/lib/travel-journey";
import { buildSupportContext, supportTopicsFor } from "@/lib/travel-support";
import { locationCodesLabel } from "@/lib/package-copy";

/** Support channel; single place to swap in a real number. */

export const Route = createFileRoute("/my-esim/$id")({
  head: () => ({
    meta: [
      { title: "Detail eSIM — Djiwa Travel" },
      { name: "description", content: "Kuota, masa berlaku, dan cara pasang eSIM-mu." },
      { property: "og:title", content: "Detail eSIM — Djiwa Travel" },
      { property: "og:description", content: "Kuota, masa berlaku, dan cara pasang eSIM-mu." },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { topup?: "1" } =>
    search["topup"] === "1" || search["topup"] === 1 ? { topup: "1" } : {},
  component: Detail,
});

const isFirstyPackageId = (id: string) => id.trim().startsWith("firsty:");

function Detail() {
  const homeConfig = useHomeEsimConfig();
  const { id } = Route.useParams();
  const openTopup = Route.useSearch().topup === "1";
  const orders = useOrders();
  const [detailTab, setDetailTab] = useState<DetailTab>("summary");
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [trip, setTrip] = useState(() => readTripPlan(id));
  const [snapshot, setSnapshot] = useState<TravelSnapshot | null>(() => readTravelSnapshot(id));
  const [supportOpen, setSupportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareRefresh, setShareRefresh] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncFailed, setSyncFailed] = useState(false);
  const o = orders?.find(
    (x) => x.id === id && (x.fromMemberAccount === true || hasGuestOrderAccess(id)),
  );

  const claimedLink = useClaimedShareLink(
    id,
    o?.fromMemberAccount === true && o.status !== "INSTALLED",
    shareRefresh,
  );

  // The route parameter can change without remounting, so re-read the device-scoped data.
  useEffect(() => {
    setTrip(readTripPlan(id));
    setSnapshot(readTravelSnapshot(id));
    // The account copy can arrive after first paint (another device edited it).
    const onPlans = () => setTrip(readTripPlan(id));
    window.addEventListener(TRIP_PLANS_EVENT, onPlans);
    return () => window.removeEventListener(TRIP_PLANS_EVENT, onPlans);
  }, [id]);

  /**
   * Keeps the offline copy in step with the last authorized read. Written only after the
   * order was actually available, so a failed read never overwrites a good snapshot.
   */
  useEffect(() => {
    if (!o) return;
    const next = buildTravelSnapshot(o);
    if (writeTravelSnapshot(next)) setSnapshot(next);
    setLastSyncedAt(next.savedAt);
  }, [o]);

  // Live Firsty usage: pull from the provider on open, then every minute while the tab is visible.
  // The server reuses a reading younger than a minute, so this never floods Firsty.
  const liveUsage = Boolean(
    o &&
    o.fromMemberAccount === true &&
    !o.topupForOrderId &&
    o.packageId.startsWith("firsty:") &&
    (o.status === "READY" || o.status === "INSTALLED"),
  );
  useEffect(() => {
    if (!liveUsage) return;
    let alive = true;
    const pull = async () => {
      if (document.visibilityState !== "visible") return;
      const result = await refreshFirstyUsage({ data: id }).catch(() => null);
      if (alive && result?.refreshed) await refreshOrdersFromServer().catch(() => undefined);
    };
    void pull();
    const timer = window.setInterval(() => void pull(), 60_000);
    document.addEventListener("visibilitychange", pull);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", pull);
    };
  }, [liveUsage, id]);

  const refreshStatus = async () => {
    setSyncFailed(false);
    try {
      await refreshOrdersFromServer();
      setLastSyncedAt(Date.now());
    } catch {
      setSyncFailed(true);
    }
  };
  if (!orders)
    return (
      <Page>
        <BackBar title="Detail eSIM" />
        <OrderLoading label="Memuat eSIM…" />
      </Page>
    );
  if (!o)
    return (
      <Page>
        <BackBar />
        <p className="mt-10 text-center text-muted-foreground">eSIM tidak ditemukan.</p>
      </Page>
    );
  const status = effectiveOrderStatus(o.status, o.expiresAt);
  const isHistory = ["EXPIRED", "REFUNDED", "CANCELLED", "PROVISIONING_FAILED"].includes(status);
  const canInstall = Boolean(o.esim) && (status === "READY" || status === "INSTALLED");
  const packageName = o.packageName ?? o.packageId;
  const locationLabel = locationCodesLabel(o.locationCodes);
  const durationDays = o.durationDays ?? 0;
  const quotaLabel =
    o.unlimited === true
      ? "Unlimited"
      : o.volumeBytes != null && o.volumeBytes > 0
        ? `${(o.volumeBytes / 1_000_000_000).toFixed(1)} GB`
        : "Kuota belum tersedia";
  const timeline = activationTimeline(status);
  const usage = usageView({
    volumeBytes: o.usageVolumeBytes ?? o.volumeBytes ?? null,
    usedGb: o.usedGb ?? null,
    measuredAt: o.usageMeasuredAt ?? null,
    unlimited: o.unlimited === true,
    active: status === "READY" || status === "INSTALLED",
    lowPercent: homeConfig.lowQuotaPercent,
  });
  const checklist = buildTravelChecklist({
    departureDate: trip.departureDate,
    completed: trip.completed,
  });
  const progress = checklistProgress(checklist);
  const departureAt = parseDepartureDate(trip.departureDate);
  const daysUntil = departureAt === null ? null : calendarDaysUntil(departureAt);
  const reorder = reorderIntent({
    packageId: o.packageId,
    status,
    locationCodes: o.locationCodes,
  });
  const supportTopics = supportTopicsFor(status, { quotaLow: usage.low, hasQr: Boolean(o.esim) });
  const supportContextFor = (topic: (typeof supportTopics)[number]) =>
    buildSupportContext({
      topic,
      status,
      orderId: o.id,
      orderCode: o.publicOrderCode ?? null,
      packageName,
      destination: locationLabel,
      iccid: o.esim?.iccid ?? null,
      lastSyncedAt,
    });
  const exp = new Date(o.createdAt + durationDays * 864e5).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
  });

  const activeStat =
    status === "INSTALLED" && usage.kind === "measured" && usage.remainingBytes !== null
      ? { value: formatData(usage.remainingBytes), caption: "tersisa" }
      : null;
  const cardActions =
    status === "PROVISIONING_FAILED" ? (
      <>
        <button type="button" onClick={() => setSupportOpen(true)} className={statusPrimary}>
          Hubungi support
        </button>
        <Link to="/receipt/$id" params={{ id: o.id }} className={statusSecondary}>
          Lihat struk
        </Link>
      </>
    ) : isHistory ? (
      <>
        <Link to={reorder.href} params={{ id: reorder.packageId }} className={statusPrimary}>
          {reorder.label}
        </Link>
        <Link to="/receipt/$id" params={{ id: o.id }} className={statusSecondary}>
          Lihat struk
        </Link>
      </>
    ) : status === "PAID" || status === "PROVISIONING" ? (
      <button type="button" onClick={() => void refreshStatus()} className={statusPrimary}>
        Perbarui status
      </button>
    ) : status === "READY" || status === "INSTALLED" ? (
      <>
        <button type="button" onClick={() => void refreshStatus()} className={statusPrimary}>
          Perbarui status
        </button>
        <Link to="/receipt/$id" params={{ id: o.id }} className={statusSecondary}>
          Lihat struk
        </Link>
      </>
    ) : (
      <>
        <Link to="/order/$id" params={{ id: o.id }} className={statusPrimary}>
          Lanjut bayar
        </Link>
        <Link to="/receipt/$id" params={{ id: o.id }} className={statusSecondary}>
          Lihat struk
        </Link>
      </>
    );

  return (
    <Page>
      <BackBar title="Detail eSIM" />

      <EsimDetailCard
        status={status}
        summary={locationLabel}
        headline={packageName}
        hint={timeline.hint}
        esim={canInstall && o.esim ? o.esim : null}
        timeline={timeline}
        stat={activeStat}
        onManual={() => setDetailTab("guide")}
      >
        {cardActions}
      </EsimDetailCard>

      {isFirstyPackageId(o.packageId) && <EsimSubscriptionNote orderId={o.id} />}

      {canTopup(o, status) && (
        <EsimTopupPanel origin={o} orders={orders ?? []} highlight={usage.low || openTopup} />
      )}

      {claimedLink && status === "READY" && <OwnerShareNotice link={claimedLink} />}

      <EsimDataGrid
        usage={usage}
        quotaLabel={quotaLabel}
        durationDays={durationDays}
        expiresLabel={canInstall ? exp : null}
        active={status === "INSTALLED"}
      />

      <DetailSegments value={detailTab} onChange={setDetailTab} />

      {actionMessage && (
        <p className="mb-2 text-center text-sm text-muted-foreground">{actionMessage}</p>
      )}

      {detailTab === "summary" && (
        <section className="rounded-2xl bg-surface px-4 py-1">
          <div className={group}>
            {[
              ["Destinasi", locationLabel],
              ["Status", ORDER_STATUS_LABEL[status]],
              ...(claimedLink && status === "READY"
                ? [["Dibagikan", "Diklaim, belum dipasang"]]
                : []),
              ...(o.publicOrderCode ? [["Kode pesanan", o.publicOrderCode]] : []),
            ].map(([k, v]) => (
              <div key={k} className={row}>
                <span className="text-[14px] text-muted-foreground">{k}</span>
                <span className="truncate text-right text-[14px] font-medium">{v}</span>
              </div>
            ))}
          </div>
          <p className="py-2 text-center text-[11.5px] text-muted-foreground">
            {lastSyncedAt ? `Diperbarui ${snapshotAgeLabel(lastSyncedAt)}` : ""}
            {syncFailed ? " · Gagal memperbarui, coba lagi" : ""}
            {timeline.canRefresh && (
              <>
                {lastSyncedAt || syncFailed ? " · " : ""}
                <button
                  type="button"
                  onClick={() => void refreshStatus()}
                  className="font-semibold text-foreground underline"
                >
                  Perbarui status
                </button>
              </>
            )}
          </p>
        </section>
      )}
      {detailTab === "usage" && (
        <>
          <div className="mt-4">
            <TravelUsageCard view={usage} compact />
          </div>
        </>
      )}
      {detailTab === "guide" && (
        <>
          <div className="mt-4">
            <TravelChecklist
              items={checklist}
              departureDate={trip.departureDate}
              daysUntil={daysUntil}
              progress={progress}
              onSetDepartureDate={(value) => setTrip(writeDepartureDate(id, value))}
              onToggle={(key, done) => setTrip(setChecklistItem(id, key, done))}
              compact
            />
          </div>

          <div className="mt-4">
            <InstallGuide />
          </div>
          {canInstall && o.esim && (
            <div className="mt-4">
              <p className="mb-2 px-1 text-sm font-medium text-muted-foreground">Pasang manual</p>
              <ManualDetails esim={o.esim} iccid />
            </div>
          )}
        </>
      )}

      <OfflineSnapshotBanner
        snapshot={snapshot}
        stale={snapshot ? isSnapshotStale(snapshot) : false}
        onClear={() => {
          clearTravelSnapshot(id);
          setSnapshot(null);
        }}
      />

      {canInstall && o.fromMemberAccount === true && (
        <button type="button" onClick={() => setShareOpen(true)} className={`${btnSoft} mt-3`}>
          <Share2 className="size-4" aria-hidden="true" /> Bagikan eSIM ke orang lain
        </button>
      )}

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setSupportOpen(true)} className={btnSoft}>
          <span className="flex items-center justify-center gap-2">
            <Headphones className="size-4" aria-hidden="true" /> Chat support
          </span>
        </button>
        {!isHistory && (
          <Link to={reorder.href} params={{ id: reorder.packageId }} className={btnSoft}>
            <Plus className="size-4" aria-hidden="true" /> {reorder.label}
          </Link>
        )}
      </div>
      {reorder.fallbackDestinationCode && isHistory && (
        <Link
          to="/destination/$code"
          params={{ code: reorder.fallbackDestinationCode }}
          className={`${btnSoft} mt-2 text-center`}
        >
          Lihat paket lain untuk {locationCodesLabel([reorder.fallbackDestinationCode])}
        </Link>
      )}

      <TravelSupportDialog
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        topics={supportTopics}
        contextFor={supportContextFor}
        supportBaseUrl={SUPPORT_WHATSAPP_URL}
      />
      <EsimShareSheet
        orderId={o.id}
        packageName={packageName}
        open={shareOpen}
        onClose={() => {
          setShareOpen(false);
          setShareRefresh((value) => value + 1);
        }}
      />
      <Link to="/my-esim" className="sr-only">
        My eSIM
      </Link>
    </Page>
  );
}

/** Every figure the customer asks about at a glance: used, left, total, validity, freshness. */
function EsimDataGrid({
  usage,
  quotaLabel,
  durationDays,
  expiresLabel,
  active,
}: {
  usage: ReturnType<typeof usageView>;
  quotaLabel: string;
  durationDays: number;
  expiresLabel: string | null;
  active: boolean;
}) {
  const measured = usage.kind === "measured";
  const usedPercent =
    measured && usage.remainingPercent !== null ? Math.max(0, 100 - usage.remainingPercent) : null;
  const cells: Array<[string, string]> = [
    ["Terpakai", usage.usedBytes !== null ? formatData(usage.usedBytes) : "—"],
    [
      "Sisa kuota",
      usage.kind === "unlimited"
        ? "Unlimited"
        : usage.remainingBytes !== null
          ? formatData(usage.remainingBytes)
          : "—",
    ],
    ["Total kuota", quotaLabel],
    ["Masa aktif", durationDays >= 180 ? `${durationDays} hari 🎁` : `${durationDays} hari`],
    ["Berlaku hingga", expiresLabel ? `±${expiresLabel}` : "Setelah dipasang"],
    [
      "Diperbarui",
      usage.measuredAt ? snapshotAgeLabel(usage.measuredAt) : active ? "Menunggu data" : "—",
    ],
  ];
  return (
    <section
      className="mt-2.5 rounded-2xl bg-surface p-3.5"
      aria-label="Data eSIM"
      data-testid="esim-detail-stats"
    >
      {usedPercent !== null && (
        <div className="mb-3">
          <div className="flex items-baseline justify-between text-[12px]">
            <span className="font-semibold">Pemakaian</span>
            <span className={usage.low ? "font-semibold text-brand-red" : "text-muted-foreground"}>
              {Math.round(usedPercent)}% terpakai
            </span>
          </div>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-valuenow={Math.round(usedPercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Kuota terpakai"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none ${usage.low ? "bg-brand-red" : "bg-emerald-500"}`}
              style={{ width: `${usedPercent}%` }}
            />
          </div>
        </div>
      )}
      <dl className="grid grid-cols-3 gap-x-2 gap-y-3">
        {cells.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] text-muted-foreground">{k}</dt>
            <dd className="truncate text-[14px] font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {!measured && usage.kind !== "unlimited" && (
        <p className="mt-2.5 text-[11.5px] text-muted-foreground">{usage.note}</p>
      )}
    </section>
  );
}
