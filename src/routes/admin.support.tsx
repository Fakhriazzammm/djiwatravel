import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminSupportCases } from "@/lib/admin-read-model.fn";
import { mutateAdminSupport } from "@/lib/admin-support.fn";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { formatAdminDateTime, humanizeAdminStatus } from "@/lib/admin-display";

export const Route = createFileRoute("/admin/support")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminSupportCases(),
  component: AdminSupport,
});

const STATUS_LABEL = {
  open: "Terbuka",
  pending: "Menunggu customer",
  resolved: "Selesai",
  closed: "Ditutup",
} as const;

function AdminSupport() {
  const cases = Route.useLoaderData();
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (data: Parameters<typeof mutateAdminSupport>[0]["data"]) => {
    setBusy(true);
    setNotice(null);
    try {
      await mutateAdminSupport({ data } as never);
      setReply("");
      setNotice("Perubahan support tersimpan.");
      await router.invalidate();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Perubahan support gagal.");
    } finally {
      setBusy(false);
    }
  };
  type Item = (typeof cases)[number];
  const focus = cases.find((c) => c.id === focusId) ?? cases[0] ?? null;
  const countBy = (status: string) => cases.filter((c) => c.status === status).length;
  const highCount = cases.filter(
    (c) => c.priority === "high" && c.status !== "closed" && c.status !== "resolved",
  ).length;

  const statusSelect = (item: Item) => (
    <select
      value={item.status}
      onChange={(event) =>
        void act({
          action: "status",
          caseId: item.id,
          status: event.target.value as "open" | "pending" | "resolved" | "closed",
        })
      }
      disabled={busy}
      className="min-h-10 rounded-xl border border-border bg-surface px-3 text-sm"
      aria-label={`Status ${item.caseCode}`}
    >
      {(["open", "pending", "resolved", "closed"] as const).map((status) => (
        <option key={status} value={status}>
          {STATUS_LABEL[status]}
        </option>
      ))}
    </select>
  );
  const replyForm = (item: Item) => (
    <form
      className="mt-2 flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (reply.trim()) void act({ action: "reply", caseId: item.id, body: reply.trim() });
      }}
    >
      <input
        value={reply}
        onChange={(event) => setReply(event.target.value)}
        className="min-h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 text-sm"
        placeholder="Tulis balasan untuk customer"
      />
      <button
        type="submit"
        disabled={busy || !reply.trim()}
        className="min-h-10 rounded-xl bg-brand-red px-3 text-sm font-semibold text-white disabled:opacity-50"
      >
        Kirim
      </button>
    </form>
  );
  const pills = (item: Item) => (
    <>
      <StatusPill>{humanizeAdminStatus(item.status)}</StatusPill>
      <StatusPill tone={item.priority === "high" ? "danger" : "warn"}>
        {humanizeAdminStatus(item.priority)}
      </StatusPill>
    </>
  );
  const meta = (item: Item) => (
    <>
      {item.category} · {item.orderId ? `Order ${item.orderId} · ` : ""}
      Update {formatAdminDateTime(item.updatedAt)}
    </>
  );
  const latest = (item: Item) =>
    item.latestMessage && (
      <p className="mt-2 rounded-lg bg-secondary p-3 text-xs text-muted-foreground">
        Pesan terakhir ({item.latestAuthorType ?? "unknown"}): {item.latestMessage}
      </p>
    );

  return (
    <AdminShell
      title="Support"
      subtitle="Triase, balas, dan ubah status kasus pelanggan dari satu queue."
    >
      <div className="space-y-2">
        <AdminStatStrip
          columns={4}
          items={[
            {
              label: "Terbuka",
              value: countBy("open"),
              tone: countBy("open") > 0 ? "warn" : "neutral",
            },
            { label: "Menunggu customer", value: countBy("pending") },
            {
              label: "Prioritas tinggi",
              value: highCount,
              tone: highCount > 0 ? "danger" : "neutral",
              detail: "belum selesai",
            },
            {
              label: "Selesai / ditutup",
              value: countBy("resolved") + countBy("closed"),
              tone: "good",
            },
          ]}
        />
        {notice && (
          <p role="status" className="rounded-xl bg-secondary p-3 text-sm">
            {notice}
          </p>
        )}
        <AdminSurface className="flex items-center justify-between gap-3 p-3">
          <SectionHeading
            title="Support cases"
            detail="Data berasal dari server API dan tidak membuka identitas customer_auth_subject."
          />
          <StatusPill>{cases.length} terbaru</StatusPill>
        </AdminSurface>
        {cases.length === 0 ? (
          <AdminSurface className="p-10 text-center text-sm text-muted-foreground">
            Belum ada support case.
          </AdminSurface>
        ) : (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <AdminSurface className="hidden overflow-x-auto p-3 xl:block">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b text-xs text-muted-foreground">
                    <tr>
                      <th className="p-2">Kasus</th>
                      <th className="p-2">Status</th>
                      <th className="p-2">Update</th>
                      <th className="p-2">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cases.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => setFocusId(item.id)}
                        className={`cursor-pointer border-b align-top last:border-0 ${focus?.id === item.id ? "bg-secondary/60" : ""}`}
                      >
                        <td className="p-2">
                          <div className="font-semibold">
                            {item.caseCode} · {item.subject}
                          </div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {item.category}
                            {item.orderId ? ` · Order ${item.orderId}` : ""}
                          </div>
                        </td>
                        <td className="p-2">
                          <div className="flex flex-wrap gap-1">{pills(item)}</div>
                        </td>
                        <td className="p-2 text-xs text-muted-foreground">
                          {formatAdminDateTime(item.updatedAt)}
                        </td>
                        <td className="p-2 text-xs font-semibold">Buka</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </AdminSurface>
              <div className="space-y-2 xl:hidden">
                {cases.map((item) => (
                  <AdminSurface key={item.id} as="article" className="p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold">
                        {item.caseCode} · {item.subject}
                      </h2>
                      {pills(item)}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
                      {item.description}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">{meta(item)}</p>
                    {latest(item)}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {statusSelect(item)}
                      <button
                        type="button"
                        onClick={() => setSelected(selected === item.id ? null : item.id)}
                        className="min-h-10 rounded-xl border border-border px-3 text-sm font-semibold"
                      >
                        Balas
                      </button>
                    </div>
                    {selected === item.id && replyForm(item)}
                  </AdminSurface>
                ))}
              </div>
            </div>
            {focus && (
              <AdminSurface
                as="aside"
                className="sticky top-28 hidden w-[360px] shrink-0 p-4 xl:block"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold">
                    {focus.caseCode} · {focus.subject}
                  </h2>
                  {pills(focus)}
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-foreground">
                  {focus.description}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">{meta(focus)}</p>
                {latest(focus)}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {statusSelect(focus)}
                  <button
                    type="button"
                    onClick={() => setSelected(selected === focus.id ? null : focus.id)}
                    className="min-h-10 rounded-xl border border-border px-3 text-sm font-semibold"
                  >
                    Balas
                  </button>
                </div>
                {selected === focus.id && replyForm(focus)}
              </AdminSurface>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
