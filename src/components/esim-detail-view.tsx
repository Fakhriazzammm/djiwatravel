import { Link } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";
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
import { EsimUsagePackages } from "@/components/esim-usage-packages";
import { EsimUsageInsight } from "@/components/esim-usage-insight";
import { isDailyPlanName } from "@/lib/package-view";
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
  calendarDaysUntil,
  checklistProgress,
  parseDepartureDate,
  reorderIntent,
  usageView,
} from "@/lib/travel-journey";
import { buildSupportContext, supportTopicsFor } from "@/lib/travel-support";
import { locationCodesLabel } from "@/lib/package-copy";
import { rupiah } from "@/lib/pricing";

/** Support channel; single place to swap in a real number. */

const isFirstyPackageId = (id: string) => id.trim().startsWith("firsty:");

function Wrap({ embedded, children }: { embedded: boolean; children: ReactNode }) {
  return embedded ? <Fragment>{children}</Fragment> : <Page>{children}</Page>;
}

/** The whole eSIM detail. `embedded` drops the page chrome so /my-esim can show it under the eSIM chips. */
export function EsimDetailView({
  id,
  openTopup = false,
  embedded = false,
}: {
  id: string;
  openTopup?: boolean;
  embedded?: boolean;
}) {
  const homeConfig = useHomeEsimConfig();
  const orders = useOrders();
  const [detailTab, setDetailTab] = useState<DetailTab>(openTopup ? "topup" : "usage");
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
  const pullUsage = async (manual = false) => {
    if (!manual && document.visibilityState !== "visible") return;
    const result = await refreshFirstyUsage({ data: id }).catch(() => null);
    if (manual || result?.refreshed) await refreshOrdersFromServer().catch(() => undefined);
  };
  useEffect(() => {
    if (!liveUsage) return;
    const pull = () => void pullUsage();
    pull();
    const timer = window.setInterval(pull, 60_000);
    document.addEventListener("visibilitychange", pull);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", pull);
    };
    // pullUsage only reads id, which is a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      <Wrap embedded={embedded}>
        {!embedded && <BackBar title="Detail eSIM" />}
        <OrderLoading label="Memuat eSIM…" />
      </Wrap>
    );
  if (!o)
    return (
      <Wrap embedded={embedded}>
        {!embedded && <BackBar />}
        <p className="mt-10 text-center text-muted-foreground">eSIM tidak ditemukan.</p>
      </Wrap>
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
    month: "short",
    year: "numeric",
  });

  const live = status === "READY" || status === "INSTALLED";
  // Remaining quota now lives in the usage ring below; the card keeps its illustration.
  const activeStat = null;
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
    ) : (status === "READY" || status === "INSTALLED") && embedded ? null : status === "READY" ||
      status === "INSTALLED" ? (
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
    <Wrap embedded={embedded}>
      {!embedded && <BackBar title="Detail eSIM" />}

      <EsimDetailCard
        status={status}
        summary={locationLabel}
        headline={packageName}
        hint={timeline.hint}
        esim={canInstall && o.esim ? o.esim : null}
        timeline={timeline}
        stat={activeStat}
        onManual={() => setDetailTab("guide")}
        insight={
          live ? (
            <EsimUsageInsight
              usage={usage}
              quotaLabel={quotaLabel}
              durationDays={durationDays}
              expiresLabel={exp}
              dailyQuota={isDailyPlanName(packageName)}
              {...(liveUsage ? { onRefresh: () => pullUsage(true) } : {})}
            />
          ) : null
        }
      >
        {cardActions}
      </EsimDetailCard>

      {isFirstyPackageId(o.packageId) && <EsimSubscriptionNote orderId={o.id} />}

      {claimedLink && status === "READY" && <OwnerShareNotice link={claimedLink} />}

      <DetailSegments value={detailTab} onChange={setDetailTab} />

      {actionMessage && (
        <p className="mb-2 text-center text-sm text-muted-foreground">{actionMessage}</p>
      )}

      {detailTab === "topup" &&
        (canTopup(o, status) ? (
          <EsimTopupPanel origin={o} orders={orders ?? []} highlight={usage.low || openTopup} />
        ) : (
          <p className="mt-4 text-center text-[13px] text-muted-foreground">
            Tambah kuota tersedia untuk eSIM yang sedang aktif.
          </p>
        ))}

      {detailTab === "usage" && (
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
          {liveUsage ? (
            <EsimUsagePackages orderId={id} low={usage.low} version={usage.measuredAt} />
          ) : (
            <div className="mt-4">
              <TravelUsageCard view={usage} compact />
            </div>
          )}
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

      {detailTab === "receipt" && (
        <section className="mt-4 rounded-2xl bg-surface px-4 py-1" aria-label="Struk pembelian">
          <div className={group}>
            {[
              ["Paket", packageName],
              ["Harga", rupiah(o.amount)],
              [
                "Tanggal",
                new Date(o.createdAt).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }),
              ],
              ["Kode pesanan", o.publicOrderCode ?? o.id.slice(0, 6).toUpperCase()],
            ].map(([k, v]) => (
              <div key={k} className={row}>
                <span className="text-[14px] text-muted-foreground">{k}</span>
                <span className="truncate text-right text-[14px] font-medium">{v}</span>
              </div>
            ))}
          </div>
          <Link
            to="/receipt/$id"
            params={{ id: o.id }}
            className="block py-2.5 text-center text-[14px] font-semibold text-brand-red"
          >
            Buka struk lengkap
          </Link>
        </section>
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
        {!isHistory && !embedded && (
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
    </Wrap>
  );
}
