import { CircleX, Eye, EyeOff, LoaderCircle, ShieldCheck, X } from "lucide-react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminProvisioning } from "@/lib/admin-read-model.fn";
import { retryAdminProvisioning } from "@/lib/admin-provisioning.fn";
import {
  formatAdminDateTime,
  humanizeAdminStatus,
  projectAdminCount,
  projectAdminCustomer,
  projectAdminPrivacy,
} from "@/lib/admin-display";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  PipelineBar,
  ProviderPill,
  StatusPill,
} from "@/components/admin-shell";
export const Route = createFileRoute("/admin/provisioning")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminProvisioning(),
  component: AdminProvisioning,
});
function AdminProvisioning() {
  const queue = Route.useLoaderData();
  const router = useRouter();
  const [privateMode, setPrivateMode] = useState(false);
  const [selectedHref, setSelectedHref] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const failed = queue.filter((x) => x.status === "FAILED").length;
  const active = queue.filter((x) => x.status === "PROVISIONING").length;
  const ready = queue.filter((x) => x.status === "READY").length;
  const stalled = queue.filter((x) => x.stalled).length;
  const retryable = queue.filter((x) => x.status === "FAILED" || x.status === "NOT_STARTED").length;
  type QueueRow = (typeof queue)[number];
  const current = queue.find((x) => x.detailHref === selectedHref) ?? null;
  const mask = (value: number) => (privateMode ? "••••" : value);
  const tone = (x: QueueRow) =>
    x.status === "FAILED" || x.stalled ? "danger" : x.status === "READY" ? "good" : "warn";
  const orderIdOf = (x: QueueRow) => x.detailHref.split("/").pop() ?? "";
  const retry = async (x: QueueRow) => {
    const orderId = orderIdOf(x);
    setRetrying(orderId);
    setNotice(null);
    try {
      await retryAdminProvisioning({ data: { orderId } });
      setNotice(`Retry provisioning untuk ${x.displayIdentifier} dikirim.`);
      await router.invalidate();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Retry provisioning gagal.");
    } finally {
      setRetrying(null);
    }
  };
  const retryAll = async () => {
    const targets = queue.filter((x) => x.status === "FAILED" || x.status === "NOT_STARTED");
    setRetrying("ALL");
    setNotice(null);
    let ok = 0;
    for (const x of targets) {
      try {
        await retryAdminProvisioning({ data: { orderId: orderIdOf(x) } });
        ok += 1;
      } catch {
        // Counted below; per-order errors stay visible in the queue after refresh.
      }
    }
    setNotice(`Retry dikirim untuk ${ok} dari ${targets.length} order.`);
    await router.invalidate();
    setRetrying(null);
  };
  const retryButton = (x: QueueRow) =>
    (x.status === "FAILED" || x.status === "NOT_STARTED") && (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          void retry(x);
        }}
        disabled={retrying === orderIdOf(x)}
        className="min-h-9 rounded-lg bg-brand-red px-3 text-xs font-semibold text-white disabled:opacity-50"
      >
        {retrying === orderIdOf(x) ? "Mengirim…" : "Retry provisioning"}
      </button>
    );
  return (
    <AdminShell title="Provisioning" subtitle="Queue eSIM Travel">
      <div className="space-y-2">
        {stalled > 0 && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive"
          >
            {stalled} order dibayar tapi eSIM belum siap lebih dari 15 menit. Cek status
            transaksinya di IAK, lalu hubungi IAK atau jalankan retry bila belum dimulai.
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-xl bg-secondary p-3 text-sm">
            {notice}
          </p>
        )}
        {retryable > 0 && (
          <button
            type="button"
            onClick={() => void retryAll()}
            disabled={retrying !== null}
            className="min-h-9 rounded-lg bg-brand-red px-3 text-xs font-semibold text-white disabled:opacity-50"
          >
            {retrying === "ALL" ? "Mengirim…" : `Retry semua yang gagal (${retryable})`}
          </button>
        )}
        <div className="flex items-center justify-between gap-2">
          <SectionHeading
            title="Queue status"
            detail="Payload provider dan secret tidak dikirim ke browser."
          />
          <button
            type="button"
            onClick={() => setPrivateMode((v) => !v)}
            aria-pressed={privateMode}
            aria-label={privateMode ? "Tampilkan data" : "Sembunyikan data"}
            className="min-h-9 min-w-9 rounded-xl border border-border bg-surface p-2"
          >
            {privateMode ? (
              <EyeOff className="mx-auto size-4" />
            ) : (
              <Eye className="mx-auto size-4" />
            )}
          </button>
        </div>
        <AdminStatStrip
          columns={4}
          items={[
            {
              label: "Total queue",
              value: mask(queue.length),
              detail: queue.length
                ? `Terbaru ${formatAdminDateTime(queue[0]?.updatedAt ?? "")}`
                : "Queue kosong",
            },
            { label: "Gagal", value: mask(failed), tone: failed > 0 ? "danger" : "neutral" },
            {
              label: "Berjalan",
              value: mask(active),
              ...(stalled > 0 ? { detail: `${stalled} tertahan > 15 mnt` } : {}),
              tone: stalled > 0 ? "danger" : active > 0 ? "warn" : "neutral",
            },
            { label: "Siap", value: mask(ready), tone: ready > 0 ? "good" : "neutral" },
          ]}
        />
        {stalled > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive"
          >
            {stalled} order dibayar tapi eSIM belum siap lebih dari 15 menit. Cek status provider
            lalu coba ulang.
          </div>
        )}
        {!queue.length ? (
          <AdminSurface className="p-4 text-sm text-muted-foreground">
            Tidak ada provisioning exception dari database Travel.
          </AdminSurface>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <AdminSurface className="hidden min-w-0 flex-1 p-3 lg:block">
                <div className="overflow-auto">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead className="border-b border-border bg-secondary/50 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-2.5 py-2 font-semibold">Status</th>
                        <th className="px-2.5 py-2 font-semibold">Order</th>
                        <th className="px-2.5 py-2 font-semibold">Customer</th>
                        <th className="px-2.5 py-2 font-semibold">Paket</th>
                        <th className="px-2.5 py-2 font-semibold">Percobaan</th>
                        <th className="px-2.5 py-2 font-semibold">Update</th>
                        <th className="px-2.5 py-2 font-semibold">Error</th>
                        <th className="px-2.5 py-2 font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {queue.map((x) => (
                        <tr
                          key={x.detailHref}
                          onClick={() => setSelectedHref(x.detailHref)}
                          className={`cursor-pointer border-b border-border/60 align-top last:border-0 hover:bg-secondary/60 ${
                            current?.detailHref === x.detailHref ? "bg-secondary" : ""
                          }`}
                        >
                          <td className="px-2.5 py-2">
                            <StatusPill tone={tone(x)}>
                              {x.stalled ? "Tertahan · " : ""}
                              {humanizeAdminStatus(x.status)}
                            </StatusPill>
                            <div className="mt-1.5">
                              <PipelineBar status={x.orderStatus} />
                            </div>
                          </td>
                          <td className="px-2.5 py-2">
                            <Link
                              to={x.detailHref as never}
                              onClick={(event) => event.stopPropagation()}
                              className="font-semibold text-brand-red"
                            >
                              {projectAdminPrivacy(x.displayIdentifier, privateMode)}
                            </Link>
                          </td>
                          <td className="px-2.5 py-2">
                            {projectAdminCustomer(x.customer, privateMode).label}
                          </td>
                          <td className="px-2.5 py-2">
                            <div className="max-w-[200px] truncate">
                              {projectAdminPrivacy(x.itemSummary ?? "—", privateMode)}
                            </div>
                            <ProviderPill provider={x.esimProvider} />
                          </td>
                          <td className="px-2.5 py-2 tabular-nums">
                            {projectAdminCount(x.provisioningAttempts, privateMode)}
                          </td>
                          <td className="px-2.5 py-2 text-muted-foreground">
                            {formatAdminDateTime(x.updatedAt)}
                          </td>
                          <td className="max-w-52 truncate px-2.5 py-2 text-destructive">
                            {x.lastError ? projectAdminPrivacy(x.lastError, privateMode) : "—"}
                          </td>
                          <td className="px-2.5 py-2">{retryButton(x)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AdminSurface>
              {current && (
                <AdminSurface
                  className="sticky top-28 hidden w-[340px] shrink-0 p-4 xl:block"
                  as="aside"
                >
                  <div className="flex items-start gap-2">
                    <p className="min-w-0 flex-1 break-all text-sm font-bold">
                      {projectAdminPrivacy(current.displayIdentifier, privateMode)}
                    </p>
                    <button
                      type="button"
                      aria-label="Tutup detail"
                      onClick={() => setSelectedHref(null)}
                      className="rounded-lg border border-border p-1.5"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="mt-3 space-y-1.5 rounded-xl bg-secondary p-3 text-[13px]">
                    <StatusPill tone={tone(current)}>
                      {humanizeAdminStatus(current.status)}
                    </StatusPill>
                    <p className="text-muted-foreground">
                      {projectAdminCustomer(current.customer, privateMode).label} ·{" "}
                      {projectAdminCount(current.provisioningAttempts, privateMode)} percobaan
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatAdminDateTime(current.updatedAt)}
                    </p>
                    {current.lastError && (
                      <p className="break-words text-xs text-destructive">
                        {projectAdminPrivacy(current.lastError, privateMode)}
                      </p>
                    )}
                  </div>
                  <ol className="mt-3 space-y-2.5 text-xs" aria-label="Linimasa order">
                    {[
                      { t: "Order dibuat", at: current.orderCreatedAt, c: "bg-emerald-500" },
                      {
                        t: "Pembayaran lunas",
                        at: current.paidAt,
                        c: current.paidAt ? "bg-emerald-500" : "bg-border",
                      },
                      {
                        t: `Provisioning ke ${current.esimProvider ?? "provider"}`,
                        at: current.createdAt,
                        c: current.status === "FAILED" ? "bg-destructive" : "bg-amber-500",
                      },
                      {
                        t: current.stalled
                          ? "Belum ada respons provider > 15 menit"
                          : current.status === "FAILED"
                            ? "Provisioning gagal"
                            : "Menunggu eSIM siap",
                        at: current.updatedAt,
                        c:
                          current.stalled || current.status === "FAILED"
                            ? "bg-destructive"
                            : "bg-border",
                      },
                    ].map((e) => (
                      <li key={e.t} className="flex gap-2.5">
                        <span className={`mt-1 size-2.5 shrink-0 rounded-full ${e.c}`} />
                        <span>
                          <b className="block font-semibold">{e.t}</b>
                          <span className="text-muted-foreground">
                            {e.at ? formatAdminDateTime(e.at) : "—"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {retryButton(current)}
                    <Link
                      to={current.detailHref as never}
                      className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold"
                    >
                      Buka order
                    </Link>
                  </div>
                </AdminSurface>
              )}
            </div>
            <div className="lg:hidden">
              <AdminSurface className="p-3">
                <div className="space-y-1.5">
                  {queue.map((x) => {
                    const Icon =
                      x.status === "FAILED"
                        ? CircleX
                        : x.status === "PROVISIONING"
                          ? LoaderCircle
                          : ShieldCheck;
                    return (
                      <div key={x.detailHref} className="rounded-xl bg-secondary p-2.5 text-xs">
                        <Link to={x.detailHref as never} className="block">
                          <div className="flex items-center gap-2">
                            <Icon className="size-4 shrink-0 text-muted-foreground" />
                            <b className="min-w-0 flex-1 truncate">
                              {projectAdminPrivacy(x.displayIdentifier, privateMode)}
                            </b>
                            <StatusPill tone={tone(x)}>{humanizeAdminStatus(x.status)}</StatusPill>
                          </div>
                          <p className="mt-1 text-muted-foreground">
                            {projectAdminCustomer(x.customer, privateMode).label} ·{" "}
                            {projectAdminCount(x.provisioningAttempts, privateMode)} percobaan ·{" "}
                            {formatAdminDateTime(x.updatedAt)}
                          </p>
                          {x.lastError && (
                            <p className="mt-1 truncate text-destructive">
                              {projectAdminPrivacy(x.lastError, privateMode)}
                            </p>
                          )}
                        </Link>
                        {x.status === "FAILED" && <div className="mt-2">{retryButton(x)}</div>}
                      </div>
                    );
                  })}
                </div>
              </AdminSurface>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
