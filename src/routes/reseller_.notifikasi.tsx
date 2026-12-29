import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { BackBar, Page } from "@/components/shell";
import { getResellerNotifications, markResellerNotificationsRead } from "@/lib/reseller.fn";

type Data = Awaited<ReturnType<typeof getResellerNotifications>>;

export const Route = createFileRoute("/reseller_/notifikasi")({
  head: () => ({
    meta: [{ title: "Notifikasi reseller — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  loader: () => getResellerNotifications().catch(() => ({ unread: 0, items: [] }) as Data),
  component: NotificationsPage,
});

const ICON: Record<string, string> = {
  store_order: "🛒",
  order_paid: "💰",
  withdrawal: "🏦",
  domain: "🌐",
};

function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} mnt lalu`;
  if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function NotificationsPage() {
  const initial = Route.useLoaderData();
  const [items, setItems] = useState(initial.items);
  const unread = items.filter((i) => !i.read).length;
  const readAll = async () => {
    setItems((p) => p.map((i) => ({ ...i, read: true })));
    await markResellerNotificationsRead({ data: {} } as never).catch(() => undefined);
  };
  const readOne = (id: string) => {
    setItems((p) => p.map((i) => (i.id === id ? { ...i, read: true } : i)));
    void markResellerNotificationsRead({ data: { ids: [id] } } as never).catch(() => undefined);
  };
  return (
    <Page>
      <BackBar title="Notifikasi" fallbackTo="/reseller" />
      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-[12px] text-muted-foreground">
          {unread > 0 ? `${unread} belum dibaca` : "Semua sudah dibaca"}
        </p>
        {unread > 0 && (
          <button
            type="button"
            onClick={readAll}
            className="text-[12px] font-semibold text-primary"
          >
            Tandai semua dibaca
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="rounded-2xl bg-card p-6 text-center text-[13px] text-muted-foreground">
          Belum ada notifikasi. Pesanan toko, pembayaran, penarikan, dan status domain muncul di
          sini.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => {
            const body = (
              <div className="flex gap-3">
                <span className="mt-0.5 text-[18px]" aria-hidden>
                  {ICON[i.kind] ?? "🔔"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-[13px] ${i.read ? "font-medium" : "font-bold"}`}>
                      {i.title}
                    </p>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{ago(i.at)}</span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">{i.body}</p>
                </div>
                {!i.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />}
              </div>
            );
            const cls = `block rounded-2xl p-3 ${i.read ? "bg-card" : "bg-card ring-1 ring-primary/30"}`;
            return (
              <li key={i.id}>
                {i.href ? (
                  <Link to={i.href as never} className={cls} onClick={() => readOne(i.id)}>
                    {body}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={`${cls} w-full text-left`}
                    onClick={() => readOne(i.id)}
                  >
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
