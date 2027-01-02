import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Globe2,
  Info,
  Plus,
  QrCode,
  ReceiptText,
  RefreshCw,
  Share2,
} from "lucide-react";
import { EsimShareSheet } from "@/components/esim-share-sheet";
import { EsimStatusBadge } from "@/components/esim-status-badge";
import { group, label } from "@/components/shell";
import { useHomeEsimConfig } from "@/hooks/use-home-esim-config";
import { useLiveEsimUsage } from "@/hooks/use-live-esim-usage";
import { destinationArt } from "@/lib/destination-art";
import { effectiveOrderStatus, ORDER_STATUS_LABEL } from "@/lib/esim-status";
import { canTopup } from "@/lib/esim-topup";
import type { Order } from "@/lib/orders";
import { locationCodesLabel } from "@/lib/package-copy";
import { formatData, formatGb, reorderIntent, usageView } from "@/lib/travel-journey";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primary = `tap mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-brand-red text-[14px] font-semibold text-white ${FOCUS}`;

type Filter = "all" | "active" | "pending";

/** The size as sold: the package name says "3 GB" where the raw byte count rounds to 3.2 GB. */
const quota = (o: Order) =>
  o.unlimited
    ? "Unlimited"
    : (/\d+(\.\d+)?\s?(GB|MB)/i.exec(o.packageName ?? "")?.[0] ??
      (o.volumeBytes ? formatGb(o.volumeBytes) : ""));
const title = (o: Order) =>
  [locationCodesLabel(o.locationCodes), quota(o)].filter(Boolean).join(" ");
const shortDate = (at: number) =>
  new Date(at).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
const statusOf = (o: Order) => effectiveOrderStatus(o.status, o.expiresAt);

function Art({ o, className }: { o: Order; className: string }) {
  const src = destinationArt(o.locationCodes?.[0]).src;
  return src ? (
    <img src={src} alt="" className={`${className} shrink-0 object-contain`} />
  ) : (
    <Globe2 className={`${className} shrink-0 text-muted-foreground`} aria-hidden="true" />
  );
}

/** The eSIM in focus: data left, validity and the one action its state calls for. */
function Hero({ o, orderLabel }: { o: Order; orderLabel: string }) {
  const lowPercent = useHomeEsimConfig().lowQuotaPercent;
  const { live } = useLiveEsimUsage(o);
  const [sharing, setSharing] = useState(false);
  const status = statusOf(o);
  const usage = usageView({
    volumeBytes: o.usageVolumeBytes ?? o.volumeBytes ?? null,
    usedGb: o.usedGb ?? null,
    unlimited: o.unlimited === true,
    active: status === "INSTALLED",
    lowPercent,
  });
  const measured =
    status === "INSTALLED" &&
    usage.kind === "measured" &&
    usage.remainingPercent !== null &&
    usage.remainingBytes !== null
      ? usage
      : null;
  const topup = canTopup(o, status);
  const reorder = reorderIntent({
    packageId: o.packageId,
    status,
    locationCodes: o.locationCodes,
  });
  const canShare = o.fromMemberAccount === true;

  const tile = `tap flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-[14px] bg-surface text-[11px] font-semibold ${FOCUS}`;

  return (
    <>
      <section className="mt-3 rounded-[20px] bg-surface p-3.5" data-testid="esim-wallet-hero">
        <Link
          to="/my-esim/$id"
          params={{ id: o.id }}
          className={`tap flex items-center gap-2.5 ${FOCUS}`}
        >
          <Art o={o} className="size-9" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[16px] font-bold leading-tight">
              {locationCodesLabel(o.locationCodes)}
            </h2>
            <p className="truncate text-[12px] text-muted-foreground">
              {[quota(o), o.durationDays ? `${o.durationDays} hari` : "", orderLabel]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <EsimStatusBadge status={status} low={Boolean(measured?.low)} />
        </Link>

        {measured ? (
          <>
            <p className="mt-3 text-[28px] font-bold leading-none tracking-tight tabular-nums">
              {formatData(measured.remainingBytes!)}
              <span className="ml-2 text-[13px] font-normal text-muted-foreground">
                tersisa
                {measured.totalBytes !== null && ` dari ${formatGb(measured.totalBytes)}`}
              </span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
              <span
                className={`block h-full ${measured.low ? "bg-brand-red" : "bg-success"}`}
                style={{ width: `${Math.min(100, Math.max(0, measured.remainingPercent!))}%` }}
              />
            </div>
          </>
        ) : (
          <p className="mt-3 text-[13px] text-muted-foreground">
            {status === "READY"
              ? "eSIM siap dipasang."
              : usage.kind === "unlimited"
                ? "Unlimited"
                : usage.kind === "measured"
                  ? quota(o)
                  : usage.note}
          </p>
        )}
        {(o.expiresAt || live) && (
          <p className="mt-1.5 flex justify-between text-[12px] text-muted-foreground">
            <span>
              {o.expiresAt
                ? `Berlaku s.d. ${new Date(o.expiresAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}`
                : ""}
            </span>
            {live && <span>● Live</span>}
          </p>
        )}

        {status === "READY" ? (
          <Link to="/my-esim/$id" params={{ id: o.id }} className={primary}>
            <QrCode className="size-4" aria-hidden="true" /> Pasang sekarang
          </Link>
        ) : topup ? (
          <Link
            to="/my-esim/$id"
            params={{ id: o.id }}
            search={{ topup: "1" }}
            data-testid="esim-card-topup"
            className={primary}
          >
            <Plus className="size-4" aria-hidden="true" />
            {measured?.low ? "Isi ulang sekarang" : "Tambah kuota"}
          </Link>
        ) : (
          <Link to={reorder.href} params={{ id: reorder.packageId }} className={primary}>
            <RefreshCw className="size-4" aria-hidden="true" /> {reorder.label}
          </Link>
        )}
      </section>

      <nav aria-label="Aksi eSIM" className="mt-2 flex gap-2">
        <Link to="/panduan" className={tile}>
          <BookOpen className="size-4" aria-hidden="true" /> Cara pakai
        </Link>
        <Link to="/my-esim/$id" params={{ id: o.id }} search={{ tab: "guide" }} className={tile}>
          <QrCode className="size-4" aria-hidden="true" /> Pasang
        </Link>
        <Link to="/receipt/$id" params={{ id: o.id }} className={tile}>
          <ReceiptText className="size-4" aria-hidden="true" /> Struk
        </Link>
        {canShare ? (
          <button type="button" onClick={() => setSharing(true)} className={tile}>
            <Share2 className="size-4" />
            Bagikan
          </button>
        ) : (
          <Link to="/my-esim/$id" params={{ id: o.id }} className={tile}>
            <Info className="size-4" />
            Detail
          </Link>
        )}
      </nav>
      {canShare && (
        <EsimShareSheet
          orderId={o.id}
          packageName={o.packageName ?? o.packageId}
          open={sharing}
          onClose={() => setSharing(false)}
        />
      )}
    </>
  );
}

const pendingRow = `tap flex min-h-12 w-full items-center gap-2.5 px-3 py-2 text-left ${FOCUS}`;

function PendingBadge({ o }: { o: Order }) {
  return (
    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
      {statusOf(o) === "PROVISIONING" || statusOf(o) === "PAID"
        ? "Disiapkan"
        : ORDER_STATUS_LABEL[statusOf(o)]}
    </span>
  );
}

/** Orders still on the way, one row per package; identical orders open into their own lines. */
function PendingList({ orders }: { orders: Order[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const groups = new Map<string, Order[]>();
  for (const o of [...orders].sort((a, b) => b.createdAt - a.createdAt)) {
    const key = `${title(o)}|${statusOf(o)}`;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  return (
    <ul className={group} data-testid="esim-wallet-pending">
      {[...groups].map(([key, items]) => {
        const first = items[0]!;
        const body = (
          <>
            <Art o={first} className="size-7" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{title(first)}</span>
              <span className="block text-[11px] text-muted-foreground">
                {items.length > 1
                  ? `${items.length} pesanan · terbaru ${shortDate(first.createdAt)}`
                  : shortDate(first.createdAt)}
              </span>
            </span>
            <PendingBadge o={first} />
            <ChevronRight
              className={`size-4 shrink-0 text-muted-foreground ${open === key ? "rotate-90" : ""}`}
              aria-hidden="true"
            />
          </>
        );
        return (
          <li key={key}>
            {items.length === 1 ? (
              <Link to="/order/$id" params={{ id: first.id }} className={pendingRow}>
                {body}
              </Link>
            ) : (
              <button
                type="button"
                aria-expanded={open === key}
                onClick={() => setOpen(open === key ? null : key)}
                className={pendingRow}
              >
                {body}
              </button>
            )}
            {open === key &&
              items.map((o) => (
                <Link
                  key={o.id}
                  to="/order/$id"
                  params={{ id: o.id }}
                  className={`tap flex min-h-11 items-center justify-between border-t border-border/60 pl-[50px] pr-3 text-[12px] ${FOCUS}`}
                >
                  <span>
                    {shortDate(o.createdAt)} · ••••{" "}
                    {(o.publicOrderCode ?? o.id).slice(-4).toUpperCase()}
                  </span>
                  <span className="font-semibold text-brand-red">Lihat</span>
                </Link>
              ))}
          </li>
        );
      })}
    </ul>
  );
}

/** "eSIM saya": filter, the eSIM in use, its shortcuts, then what is still being prepared. */
export function EsimWallet({ active, pending }: { active: Order[]; pending: Order[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [pickedId, setPickedId] = useState<string | null>(null);
  // The installed eSIM in use leads; otherwise the newest ready one.
  const current =
    active.find((o) => o.id === pickedId) ??
    active.find((o) => statusOf(o) === "INSTALLED") ??
    active[0];
  const others = active.filter((o) => o.id !== current?.id);
  const filters: Array<[Filter, string, number]> = [
    ["all", "Semua", active.length + pending.length],
    ["active", "Aktif", active.length],
    ["pending", "Disiapkan", pending.length],
  ];

  return (
    <>
      <div
        role="tablist"
        aria-label="Saring eSIM"
        className="mt-3 flex rounded-xl bg-secondary p-[3px]"
      >
        {filters.map(([key, text, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => setFilter(key)}
            className={`tap min-h-9 flex-1 rounded-[10px] text-[12px] font-semibold ${FOCUS} ${filter === key ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground"}`}
          >
            {text} {count}
          </button>
        ))}
      </div>

      {filter !== "pending" && current && (
        <>
          <Hero
            key={current.id}
            o={current}
            orderLabel={
              active.length > 1
                ? `•••• ${(current.publicOrderCode ?? current.id).slice(-4).toUpperCase()}`
                : ""
            }
          />
          {others.length > 0 && (
            <>
              <h2 className={`${label} mt-4`}>Aktif lainnya</h2>
              <ul className={group}>
                {others.map((o) => (
                  <li key={o.id}>
                    <button type="button" onClick={() => setPickedId(o.id)} className={pendingRow}>
                      <Art o={o} className="size-7" />
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
                        {title(o)}
                      </span>
                      <EsimStatusBadge status={statusOf(o)} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {filter === "active" && !current && (
        <p className="mt-4 text-center text-[13px] text-muted-foreground">Belum ada eSIM aktif.</p>
      )}

      {filter !== "active" && pending.length > 0 && (
        <>
          <h2 className={`${label} mt-4`}>Sedang disiapkan · {pending.length}</h2>
          <PendingList orders={pending} />
        </>
      )}
      {filter === "pending" && pending.length === 0 && (
        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Tidak ada pesanan yang sedang disiapkan.
        </p>
      )}
    </>
  );
}
