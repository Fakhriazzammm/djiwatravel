import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { AdminShell, AdminSurface, StatusPill } from "@/components/admin-shell";
import { OrderDeleteBar, RowDeleteButton, useOrderDelete } from "@/components/admin-order-delete";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminAllOrders } from "@/lib/admin-today.fn";
import { formatAdminDateTime, humanizeAdminStatus } from "@/lib/admin-display";

export const Route = createFileRoute("/admin/pesanan")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: z.object({
    kind: z.enum(["", "esim", "shop", "ship"]).catch("").default(""),
    q: z.string().max(80).catch("").default(""),
  }),
  loaderDeps: ({ search }) => ({ kind: search.kind, q: search.q }),
  loader: ({ deps }) => getAdminAllOrders({ data: deps }),
  component: AdminAllOrders,
});

const KIND_LABEL = { esim: "eSIM", shop: "Titip belanja", ship: "Kirim barang" } as const;
const TABS = [
  ["", "Semua"],
  ["esim", "eSIM"],
  ["shop", "Titip belanja"],
  ["ship", "Kirim barang"],
] as const;

function tone(status: string): "good" | "warn" | "danger" | "neutral" {
  if (/FAILED|REJECTED|CANCELLED|EXPIRED/.test(status)) return "danger";
  if (/PENDING|AWAITING|PAID|RECEIVED|PURCHASED/.test(status)) return "warn";
  if (/DELIVERED|READY|INSTALLED|ARRIVED|SHIPPED|FULFILLED|COMPLETED/.test(status)) return "good";
  return "neutral";
}

function AdminAllOrders() {
  const { orders, counts } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const del = useOrderDelete();
  const refs = orders.map((o) => ({ kind: o.kind, code: o.code }));
  return (
    <AdminShell
      title="Semua pesanan"
      subtitle="eSIM, titip belanja, dan kirim barang dalam satu daftar."
    >
      <AdminSurface className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 px-3.5 py-3">
          {TABS.map(([value, label]) => {
            const on = search.kind === value;
            const n = value === "" ? counts.all : counts[value];
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  void navigate({ to: "/admin/pesanan", search: { kind: value, q: search.q } })
                }
                className={`h-8 rounded-full px-3.5 text-xs font-semibold ${on ? "bg-foreground text-background" : "bg-secondary text-muted-foreground hover:text-foreground"}`}
              >
                {label} · {n}
              </button>
            );
          })}
          {search.q && (
            <button
              type="button"
              onClick={() =>
                void navigate({ to: "/admin/pesanan", search: { kind: search.kind, q: "" } })
              }
              className="ml-auto text-xs font-semibold text-brand-red"
            >
              Hapus pencarian “{search.q}”
            </button>
          )}
        </div>
        <OrderDeleteBar state={del} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr>
                <th className="w-8 pl-4">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua"
                    checked={orders.length > 0 && del.count === orders.length}
                    onChange={() => del.toggleAll(refs)}
                  />
                </th>
                <th className="px-4 py-2.5">Order</th>
                <th>Pembeli</th>
                <th>Rincian</th>
                <th>Total</th>
                <th>Status</th>
                <th className="pr-4" />
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    Tidak ada pesanan yang cocok.
                  </td>
                </tr>
              )}
              {orders.map((o) => (
                <tr key={`${o.kind}-${o.code}`} className="border-t border-border/60">
                  <td className="pl-4">
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${o.code}`}
                      checked={del.isSelected(o)}
                      onChange={() => del.toggle(o)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <Link to={o.href as never} className="font-bold text-brand-red">
                      {o.code}
                    </Link>
                    <div className="text-[11px] text-muted-foreground">
                      {KIND_LABEL[o.kind]} · {formatAdminDateTime(o.at)}
                    </div>
                  </td>
                  <td>{o.who}</td>
                  <td className="max-w-[260px] truncate">{o.item}</td>
                  <td className="font-semibold tabular-nums">
                    {o.total ? `Rp ${o.total.toLocaleString("id-ID")}` : "—"}
                  </td>
                  <td>
                    <StatusPill tone={tone(o.status)}>{humanizeAdminStatus(o.status)}</StatusPill>
                  </td>
                  <td className="pr-4 text-right">
                    <RowDeleteButton
                      disabled={del.busy}
                      onClick={() => void del.remove([{ kind: o.kind, code: o.code }])}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminSurface>
    </AdminShell>
  );
}
