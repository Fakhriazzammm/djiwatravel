import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminRefundRequests } from "@/lib/admin-read-model.fn";
import { decideAdminRefund } from "@/lib/admin-refunds.fn";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { formatAdminDateTime, humanizeAdminStatus, projectAdminAmount } from "@/lib/admin-display";

export const Route = createFileRoute("/admin/refunds")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminRefundRequests(),
  component: AdminRefunds,
});

function AdminRefunds() {
  const refunds = Route.useLoaderData();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<{ id: string; decision: "approve" | "reject" } | null>(
    null,
  );
  const [reason, setReason] = useState("");
  const decide = async () => {
    if (!pending || reason.trim().length < 4) return;
    setBusy(pending.id);
    setNotice(null);
    try {
      await decideAdminRefund({
        data: { requestId: pending.id, decision: pending.decision, reason: reason.trim() },
      });
      setNotice("Keputusan refund tercatat di audit log. Provider belum dipanggil.");
      setPending(null);
      setReason("");
      await router.invalidate();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Keputusan refund gagal.");
    } finally {
      setBusy(null);
    }
  };
  const requested = refunds.filter((r) => r.status === "REQUESTED").length;
  const refunded = refunds.filter((r) => r.status === "REFUNDED").length;
  const actions = (item: (typeof refunds)[number]) =>
    item.status === "REQUESTED" ? (
      pending?.id === item.id ? (
        <div className="w-full space-y-1.5 sm:w-56">
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={
              pending.decision === "approve"
                ? "Alasan persetujuan (min. 4 huruf)"
                : "Alasan penolakan (min. 4 huruf)"
            }
            aria-label="Alasan keputusan refund"
            className="min-h-9 w-full rounded-lg border border-border bg-surface px-2 text-xs"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={busy === item.id || reason.trim().length < 4}
              onClick={() => void decide()}
              className="min-h-9 rounded-lg bg-brand-red px-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {pending.decision === "approve" ? "Konfirmasi setuju" : "Konfirmasi tolak"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPending(null);
                setReason("");
              }}
              className="min-h-9 rounded-lg border border-border px-2.5 text-xs font-semibold"
            >
              Batal
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setPending({ id: item.id, decision: "approve" });
              setReason("");
            }}
            className="min-h-9 rounded-lg bg-brand-red px-2.5 text-xs font-semibold text-white"
          >
            Setujui
          </button>
          <button
            type="button"
            onClick={() => {
              setPending({ id: item.id, decision: "reject" });
              setReason("");
            }}
            className="min-h-9 rounded-lg border border-border px-2.5 text-xs font-semibold"
          >
            Tolak
          </button>
        </div>
      )
    ) : (
      <span className="text-xs text-muted-foreground">Sudah diputuskan</span>
    );
  return (
    <AdminShell
      title="Refunds"
      subtitle="Keputusan refund tercatat secara audit; eksekusi provider tetap fail-closed."
    >
      <div className="space-y-2">
        {notice && (
          <p role="status" className="rounded-xl bg-secondary p-3 text-sm">
            {notice}
          </p>
        )}
        <SectionHeading
          title="Refund requests"
          detail="Provider reference/error hanya ditampilkan sebagai status tereduksi; detail rahasia tidak dikirim ke browser."
        />
        <AdminStatStrip
          columns={3}
          items={[
            { label: "Terbaru", value: refunds.length },
            {
              label: "Menunggu keputusan",
              value: requested,
              tone: requested > 0 ? "warn" : "neutral",
            },
            { label: "Refunded", value: refunded, tone: refunded > 0 ? "good" : "neutral" },
          ]}
        />
        {refunds.length === 0 ? (
          <AdminSurface className="p-4 text-sm text-muted-foreground">
            Belum ada refund request.
          </AdminSurface>
        ) : (
          <>
            <AdminSurface className="hidden p-3 lg:block">
              <div className="overflow-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="border-b border-border text-[11px] text-muted-foreground">
                    <tr>
                      <th className="px-2.5 py-2 font-medium">Order</th>
                      <th className="px-2.5 py-2 font-medium">Request status</th>
                      <th className="px-2.5 py-2 font-medium">Order status</th>
                      <th className="px-2.5 py-2 font-medium">Amount</th>
                      <th className="px-2.5 py-2 font-medium">Events</th>
                      <th className="px-2.5 py-2 font-medium">Updated</th>
                      <th className="px-2.5 py-2 font-medium">Provider note</th>
                      <th className="px-2.5 py-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refunds.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-border/60 align-top last:border-0"
                      >
                        <td className="px-2.5 py-2">
                          <Link
                            to={`/admin/orders/${item.orderId}` as never}
                            className="font-semibold text-brand-red"
                          >
                            {item.orderCode}
                          </Link>
                          <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            …{item.id.slice(-8)}
                          </div>
                        </td>
                        <td className="px-2.5 py-2">
                          <StatusPill tone={item.status === "REFUNDED" ? "good" : "warn"}>
                            {humanizeAdminStatus(item.status)}
                          </StatusPill>
                        </td>
                        <td className="px-2.5 py-2">{humanizeAdminStatus(item.orderStatus)}</td>
                        <td className="px-2.5 py-2 tabular-nums">
                          {projectAdminAmount(item.amount, item.currencyCode, false)}
                        </td>
                        <td className="px-2.5 py-2 tabular-nums">{item.eventCount}</td>
                        <td className="px-2.5 py-2 text-muted-foreground">
                          {formatAdminDateTime(item.updatedAt)}
                        </td>
                        <td className="max-w-[240px] px-2.5 py-2 text-destructive">
                          {item.providerError ?? "No provider result recorded"}
                        </td>
                        <td className="px-2.5 py-2">{actions(item)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </AdminSurface>
            <AdminSurface className="p-3 lg:hidden">
              <div className="space-y-1.5">
                {refunds.map((item) => (
                  <div key={item.id} className="rounded-xl bg-secondary p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/admin/orders/${item.orderId}` as never}
                        className="truncate font-semibold text-brand-red"
                      >
                        {item.orderCode}
                      </Link>
                      <StatusPill tone={item.status === "REFUNDED" ? "good" : "warn"}>
                        {humanizeAdminStatus(item.status)}
                      </StatusPill>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      {projectAdminAmount(item.amount, item.currencyCode, false)} ·{" "}
                      {humanizeAdminStatus(item.orderStatus)} · {item.eventCount} event ·{" "}
                      {formatAdminDateTime(item.updatedAt)}
                    </p>
                    <p className="mt-1 text-destructive">
                      {item.providerError ?? "No provider result recorded"}
                    </p>
                    <div className="mt-2">{actions(item)}</div>
                  </div>
                ))}
              </div>
            </AdminSurface>
          </>
        )}
      </div>
    </AdminShell>
  );
}
