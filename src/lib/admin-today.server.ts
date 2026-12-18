import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { requireAdmin } from "@/lib/admin-guard";
import { getResellerReadiness } from "@/lib/reseller-readiness";
import { adminChatUnreadHandler } from "@/lib/shopper-chat.server";

type Row = Record<string, unknown>;

/** One failing table must not blank the whole console, so every read degrades to a fallback. */
async function safe<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}

async function rows(query: ReturnType<typeof sql>): Promise<Row[]> {
  const result = await db.execute(query);
  return result.rows as Row[];
}

const n = (row: Row | undefined, key: string) => Number(row?.[key] ?? 0) || 0;

export type AdminTodayTone = "danger" | "warn" | "neutral";
export type AdminTodayTask = {
  tag: string;
  tone: AdminTodayTone;
  title: string;
  meta: string;
  action: string;
  href: string;
  hash?: string;
};

export type AdminTodayData = {
  kpis: {
    revenueToday: number;
    revenueYesterday: number;
    ordersToday: number;
    pending: number;
    tasks: number;
  };
  services: {
    key: string;
    name: string;
    href: string;
    hash?: string;
    value: string;
    detail: string;
    tone: "good" | "warn" | "danger";
  }[];
  tasks: AdminTodayTask[];
  revenue: { day: string; total: number }[];
  health: { name: string; ok: boolean; detail: string }[];
};

export async function getAdminTodayHandler(): Promise<AdminTodayData> {
  await requireAdmin();
  const [rev, cnt, chat] = await Promise.all([
    safe(
      () =>
        rows(sql`
      with paid as (
        select paid_at, total_amount::numeric as amt from public.customer_orders where paid_at is not null
        union all select paid_at, total_idr::numeric from public.shopping_orders where paid_at is not null
        union all select paid_at, total_idr::numeric from public.shipping_orders where paid_at is not null
      )
      select to_char(d, 'YYYY-MM-DD') as day,
             coalesce((select sum(amt) from paid where (paid_at at time zone 'Asia/Makassar')::date = d), 0) as total,
             coalesce((select count(*) from paid where (paid_at at time zone 'Asia/Makassar')::date = d), 0) as orders
        from generate_series((now() at time zone 'Asia/Makassar')::date - 6, (now() at time zone 'Asia/Makassar')::date, interval '1 day') d
       order by d`),
      [],
    ),
    safe(
      async () =>
        (
          await rows(sql`
      select
        (select count(*) from public.customer_orders where status = 'PROVISIONING_FAILED')::int as esim_failed,
        (select count(*) from public.customer_orders where status = 'PAYMENT_PENDING')::int as esim_pending,
        (select count(*) from public.customer_orders where paid_at > now() - interval '24 hours')::int as esim_24h,
        (select count(*) from public.refund_requests where status = 'REQUESTED')::int as refunds,
        (select count(*) from public.shopping_orders where status = 'PAID')::int as shop_paid,
        (select count(*) from public.shopping_orders where status in ('PURCHASED','SHIPPED','ARRIVED'))::int as shop_active,
        (select count(*) from public.shopping_discovery_requests where status in ('SUBMITTED','NEEDS_INFO'))::int as shop_requests,
        (select count(*) from public.shipping_orders where status in ('RECEIVED','PAID'))::int as ship_todo,
        (select count(*) from public.shipping_orders where status in ('AWAITING_DROP','SHIPPED','ARRIVED'))::int as ship_active,
        (select count(*) from public.feed_reports where status = 'OPEN')::int as feed_reports,
        (select count(*) from public.feed_posts where created_at > now() - interval '24 hours')::int as feed_24h,
        (select count(*) from public.support_cases where status in ('open','pending'))::int as support_open
    `)
        )[0] ?? {},
      {} as Row,
    ),
    safe(() => adminChatUnreadHandler(), { waiting: 0, late: 0 }),
  ]);

  const today = rev[rev.length - 1];
  const yesterday = rev[rev.length - 2];
  const tasks: AdminTodayTask[] = [];
  const add = (
    cond: number,
    task: Omit<AdminTodayTask, "meta"> & { meta: (c: number) => string },
  ) => {
    if (cond > 0) tasks.push({ ...task, meta: task.meta(cond) });
  };
  add(n(cnt, "esim_failed"), {
    tag: "Gagal",
    tone: "danger",
    title: "eSIM gagal terkirim",
    meta: (c) => `${c} order sudah dibayar tapi provisioning gagal`,
    action: "Tangani",
    href: "/admin/provisioning",
  });
  add(n(cnt, "refunds"), {
    tag: "Refund",
    tone: "warn",
    title: "Permintaan refund menunggu keputusan",
    meta: (c) => `${c} permintaan`,
    action: "Tinjau",
    href: "/admin/refunds",
  });
  add(n(cnt, "shop_paid"), {
    tag: "Titip",
    tone: "warn",
    title: "Pesanan titip belanja sudah dibayar, belum dibeli",
    meta: (c) => `${c} pesanan`,
    action: "Proses",
    href: "/admin/shopping",
  });
  add(n(cnt, "shop_requests"), {
    tag: "Titip",
    tone: "warn",
    title: "Permintaan pencarian produk baru",
    meta: (c) => `${c} permintaan menunggu penawaran`,
    action: "Buka",
    href: "/admin/shopping",
    hash: "requests",
  });
  add(chat.waiting, {
    tag: "Chat",
    tone: chat.late > 0 ? "danger" : "warn",
    title: "Chat pelanggan belum dibalas",
    meta: (c) => `${c} percakapan${chat.late ? `, ${chat.late} lewat batas` : ""}`,
    action: "Balas",
    href: "/admin/shopping",
    hash: "requests",
  });
  add(n(cnt, "ship_todo"), {
    tag: "Kirim",
    tone: "warn",
    title: "Paket diterima / dibayar, perlu dikirim",
    meta: (c) => `${c} paket`,
    action: "Proses",
    href: "/admin/shipping",
  });
  add(n(cnt, "feed_reports"), {
    tag: "Feeds",
    tone: "neutral",
    title: "Laporan post perlu dimoderasi",
    meta: (c) => `${c} laporan terbuka`,
    action: "Tinjau",
    href: "/admin/feeds",
    hash: "reports",
  });
  add(n(cnt, "support_open"), {
    tag: "Bantuan",
    tone: "neutral",
    title: "Tiket bantuan terbuka",
    meta: (c) => `${c} tiket`,
    action: "Buka",
    href: "/admin/support",
  });
  const order = { danger: 0, warn: 1, neutral: 2 } as const;
  tasks.sort((a, b) => order[a.tone] - order[b.tone]);

  const tone = (bad: number, warn: number): "good" | "warn" | "danger" =>
    bad > 0 ? "danger" : warn > 0 ? "warn" : "good";
  const services: AdminTodayData["services"] = [
    {
      key: "esim",
      name: "eSIM",
      href: "/admin/orders",
      value: `${n(cnt, "esim_24h")} order`,
      detail: n(cnt, "esim_failed") ? `${n(cnt, "esim_failed")} gagal kirim` : "24 jam terakhir",
      tone: tone(n(cnt, "esim_failed"), n(cnt, "esim_pending")),
    },
    {
      key: "shop",
      name: "Titip Belanja",
      href: "/admin/shopping",
      value: `${n(cnt, "shop_paid") + n(cnt, "shop_requests")} perlu aksi`,
      detail: `${n(cnt, "shop_active")} pesanan berjalan`,
      tone: tone(0, n(cnt, "shop_paid") + n(cnt, "shop_requests") + chat.waiting),
    },
    {
      key: "ship",
      name: "Kirim Barang",
      href: "/admin/shipping",
      value: `${n(cnt, "ship_todo")} perlu aksi`,
      detail: `${n(cnt, "ship_active")} paket berjalan`,
      tone: tone(0, n(cnt, "ship_todo")),
    },
    {
      key: "feeds",
      name: "Feeds",
      href: "/admin/feeds",
      value: `${n(cnt, "feed_24h")} post`,
      detail: n(cnt, "feed_reports")
        ? `${n(cnt, "feed_reports")} laporan terbuka`
        : "24 jam terakhir",
      tone: tone(0, n(cnt, "feed_reports")),
    },
    {
      key: "travel",
      name: "Fitur Travel",
      href: "/admin/settings",
      hash: "itinerary",
      value: "Aktif",
      detail: "Itinerary, struk, tamu, template",
      tone: "good",
    },
  ];

  const health = getResellerReadiness()
    .filter((item) => !item.external || item.ready)
    .map((item) => ({ name: item.name, ok: item.ready, detail: item.detail }));

  return {
    kpis: {
      revenueToday: n(today, "total"),
      revenueYesterday: n(yesterday, "total"),
      ordersToday: n(today, "orders"),
      pending: n(cnt, "esim_pending"),
      tasks: tasks.length,
    },
    services,
    tasks,
    revenue: rev.map((r) => ({ day: String(r["day"]), total: n(r, "total") })),
    health,
  };
}

export type AdminOrderKind = "esim" | "shop" | "ship";
export type AdminAllOrder = {
  kind: AdminOrderKind;
  code: string;
  who: string;
  item: string;
  total: number;
  status: string;
  at: string;
  href: string;
};

const KINDS: readonly AdminOrderKind[] = ["esim", "shop", "ship"];

export async function getAdminAllOrdersHandler(input: { kind?: string; q?: string }): Promise<{
  orders: AdminAllOrder[];
  counts: Record<"all" | AdminOrderKind, number>;
}> {
  await requireAdmin();
  const kind = KINDS.find((k) => k === input.kind);
  const q = (input.q ?? "").trim().slice(0, 80);
  const pattern = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const all = await safe(
    () =>
      rows(sql`
    select * from (
      select 'esim' as kind, o.public_order_code as code,
             coalesce(cp.display_name, cp.email, a.email, 'Tamu') as who,
             coalesce((select string_agg(coalesce(i.package_name_snapshot, 'Paket eSIM'), ', ') from public.customer_order_items i where i.order_id = o.id), 'eSIM') as item,
             o.total_amount::numeric as total, o.status, o.created_at
        from public.customer_orders o
        left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
        left join public.guest_order_access a on a.order_id = o.id
      union all
      select 'shop', s.public_code, s.recipient_name, 'Titip belanja · ' || s.city, s.total_idr::numeric, s.status, s.created_at
        from public.shopping_orders s
      union all
      select 'ship', k.public_code, k.recipient_name, k.category || ' · ' || k.city, coalesce(k.total_idr, 0)::numeric, k.status, k.created_at
        from public.shipping_orders k
    ) u
    where (${q} = '' or u.code ilike ${pattern} or u.who ilike ${pattern} or u.item ilike ${pattern})
    order by u.created_at desc limit 400`),
    [],
  );
  const toOrder = (r: Row): AdminAllOrder => {
    const k = String(r["kind"]) as AdminOrderKind;
    return {
      kind: k,
      code: String(r["code"]),
      who: String(r["who"] ?? "-"),
      item: String(r["item"] ?? "-"),
      total: n(r, "total"),
      status: String(r["status"]),
      at: new Date(String(r["created_at"])).toISOString(),
      href: k === "esim" ? "/admin/orders" : k === "shop" ? "/admin/shopping" : "/admin/shipping",
    };
  };
  const mapped = all.map(toOrder);
  const count = (k: AdminOrderKind) => mapped.filter((o) => o.kind === k).length;
  return {
    orders: (kind ? mapped.filter((o) => o.kind === kind) : mapped).slice(0, 100),
    counts: { all: mapped.length, esim: count("esim"), shop: count("shop"), ship: count("ship") },
  };
}
