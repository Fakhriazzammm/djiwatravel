// Extra panels for Analitik > Pengguna and Traffic, plus the audience check behind "Hubungi".
// Visit data exists only for consented visitors; order and eSIM data covers everyone.
import { z } from "zod";
import { pool } from "@/db/client.server";
import { requireAdmin } from "./admin-guard";
import { parseRecipientEmails } from "./email-templates";
import { sqlTs, type ResolvedRange } from "./date-range";

export type Cell = string | number | null;
export type Table = { columns: string[]; rows: Cell[][] };
export type Bar = { label: string; value: number };
export type Member = {
  id: string;
  name: string | null;
  email: string | null;
  visits: number | null;
  activeDays: number | null;
  lastSeen: string | null;
  topPage: string | null;
  device: string | null;
  orders: number;
  spendIdr: number;
  whatsapp: string | null;
  firstSeen: string | null;
};
export type MemberActivity = {
  pages: Bar[];
  trail: { at: string; text: string }[];
  source: string | null;
};
export type UsersExtra = {
  kpi: { label: string; value: string }[];
  stickiness: { label: string; value: string }[];
  members: Member[];
  daily: Bar[];
  features: Bar[];
  journey: Bar[];
  speed: Bar[];
  destinations: Bar[];
  spend: Bar[];
  profile: Bar[];
  hours: number[];
  interest: Table;
  actions: { email: string; name: string; reason: string; kind: ActionKind }[];
  expiring: Table;
};
export type ActionKind = "unpaid" | "expiring" | "interest" | "quiet";
export type TrafficExtra = {
  kpi: { label: string; value: string }[];
  online: Table;
  entry: Table;
  exit: Table;
  flow: Table;
  clicks: Bar[];
  converting: Table;
  campaigns: Table;
  duration: Bar[];
  heat: number[][];
  searches: Table;
  changes: Table;
  newDaily: Bar[];
  returningDaily: Bar[];
};

const PAID = `(o.paid_at is not null or o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))`;
const TZ = "Asia/Jakarta";
const local = (col: string) => `${col} at time zone 'UTC' at time zone '${TZ}'`;
// Email of a signed-in subject: profile first, else the latest checkout email.
const emailOf = (subject: string) => `lower(coalesce(
  (select nullif(p.email,'') from public.customer_profiles p where p.auth_user_id = ${subject}),
  (select a.email from public.guest_order_access a join public.customer_orders x on x.id = a.order_id
    where x.customer_auth_subject = ${subject} order by a.created_at desc limit 1)))`;
const ORDER_EMAIL = `lower(coalesce(
  (select a.email from public.guest_order_access a where a.order_id = o.id limit 1),
  (select p.email from public.customer_profiles p where p.auth_user_id = o.customer_auth_subject)))`;

const rows = async (sql: string, params: unknown[] = []) =>
  (await pool.query(sql, params)).rows as Record<string, unknown>[];
const num = (v: unknown) => Number(v ?? 0);
const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
// Array rows: several columns share a name (two count(*), four coalesce) and objects would merge them.
const table = async (columns: string[], sql: string): Promise<Table> => ({
  columns,
  rows: (await pool.query({ text: sql, rowMode: "array" })).rows.map((r: unknown[]) =>
    r.map((v) => (v === null || typeof v === "number" ? v : String(v))),
  ),
});
const bars = async (sql: string): Promise<Bar[]> =>
  (await rows(sql)).map((r) => ({ label: String(r["label"]), value: num(r["value"]) }));
const duration = (sec: number) =>
  sec < 60 ? `${Math.round(sec)} dtk` : `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}d`;

export async function usersExtra(r: ResolvedRange): Promise<UsersExtra> {
  await requireAdmin();
  const inRange = (col: string) => `${col} >= ${sqlTs(r.from)} and ${col} < ${sqlTs(r.to)}`;
  const visits = `site_events where event_name = 'page_view' and customer_auth_subject is not null`;
  const ranged = `${visits} and ${inRange("created_at")}`;

  const [stick, members, daily, features, journey, speed, destinations, spend, profile, hours] =
    await Promise.all([
      rows(`select
          count(distinct customer_auth_subject) filter (where created_at > now() - interval '1 day')::int dau,
          count(distinct customer_auth_subject) filter (where created_at > now() - interval '7 days')::int wau,
          count(distinct customer_auth_subject) filter (where created_at > now() - interval '30 days')::int mau
        from ${visits}`),
      rows(`with v as (
          select customer_auth_subject s, count(distinct session_id)::int visits,
                 count(distinct (${local("created_at")})::date)::int days, max(created_at) last, min(created_at) first,
                 mode() within group (order by path) top,
                 mode() within group (order by coalesce(device,'other') || case when standalone then ' · aplikasi' else ' · web' end) dev
            from ${ranged} group by 1),
        o as (
          select o.customer_auth_subject s, count(*) filter (where ${PAID})::int n,
                 coalesce(sum(o.total_amount) filter (where ${PAID} and o.currency_code = 'IDR'),0)::float spend
            from public.customer_orders o where o.customer_auth_subject is not null group by 1),
        m as (select auth_user_id s from public.customer_profiles union select s from o union select s from v)
        select m.s, p.display_name, ${emailOf("m.s")} email, v.visits, v.days, v.last, v.first, v.top, v.dev, p.whatsapp,
               coalesce(o.n,0) n, coalesce(o.spend,0) spend
          from m left join v on v.s = m.s left join o on o.s = m.s
          left join public.customer_profiles p on p.auth_user_id = m.s
         where m.s not like 'seed:%' and m.s not like 'system:%'
         order by v.visits desc nulls last, spend desc limit 500`),
      bars(`select to_char(${local("created_at")}, 'DD Mon') label,
                   count(distinct customer_auth_subject)::int value
              from ${ranged} group by 1, (${local("created_at")})::date
             order by (${local("created_at")})::date`),
      bars(`select case when path like '/my-esim%' then 'eSIM saya' when path like '/destination%' then 'Destinasi'
                        when path like '/panduan%' then 'Panduan' when path like '/titip%' then 'Titip Belanja'
                        when path like '/tiket%' then 'Tiket' when path like '/kirim%' then 'Kirim Barang'
                        when path like '/my-trips%' or path like '/plan%' then 'Trip'
                        when path like '/travo%' then 'Travo' end label,
                   count(distinct customer_auth_subject)::int value
              from ${ranged} group by 1 having count(*) > 0 order by 2 desc`),
      bars(`with b as (select o.customer_auth_subject s, count(*) filter (where ${PAID}) paid
              from public.customer_orders o where o.customer_auth_subject is not null group by 1)
            select * from (values
              ('Daftar', (select count(*) from public.customer_profiles)::int),
              ('Berkunjung', (select count(distinct customer_auth_subject) from ${visits})::int),
              ('Lihat destinasi', (select count(distinct customer_auth_subject) from ${visits} and path like '/destination%')::int),
              ('Membuat pesanan', (select count(*) from b)::int),
              ('Bayar', (select count(*) from b where paid >= 1)::int),
              ('Beli lagi', (select count(*) from b where paid >= 2)::int)) t(label, value)`),
      bars(`with f as (select p.auth_user_id, extract(epoch from min(o.paid_at) - p.created_at) sec
              from public.customer_profiles p join public.customer_orders o
                on o.customer_auth_subject = p.auth_user_id and o.paid_at is not null group by 1, p.created_at)
            select case when sec < 3600 then '< 1 jam' when sec < 86400 then '1–24 jam'
                        when sec < 604800 then '1–7 hari' else '> 7 hari' end label,
                   count(*)::int value from f group by 1 order by min(sec)`),
      bars(`select upper(split_part(path,'/',3)) label,
                   count(distinct coalesce(customer_auth_subject, visitor_id, session_id))::int value
              from site_events where event_name = 'page_view' and path like '/destination/%' and ${inRange("created_at")}
             group by 1 order by 2 desc limit 8`),
      bars(`with b as (select ${ORDER_EMAIL} e, sum(o.total_amount) t from public.customer_orders o
              where ${PAID} and o.currency_code = 'IDR' group by 1)
            select case when t < 100000 then '< Rp100rb' when t < 200000 then 'Rp100–200rb'
                        when t < 300000 then 'Rp200–300rb' else '> Rp300rb' end label,
                   count(*)::int value from b where e is not null group by 1 order by min(t)`),
      bars(`select x.label, count(*) filter (where nullif(x.v,'') is not null)::int value
                from public.customer_profiles p
                cross join lateral (values (1,'Email', p.email), (2,'WhatsApp', p.whatsapp),
                  (3,'Nama', p.display_name), (4,'Tanggal lahir', p.date_of_birth::text)) x(i, label, v)
               group by x.i, x.label order by x.i`),
      rows(`select extract(hour from ${local("created_at")})::int h, count(distinct session_id)::int n
              from ${ranged} group by 1`),
    ]);

  const interestSql = `select customer_auth_subject s, upper(split_part(path,'/',3)) code, count(*)::int n, max(created_at) last
      from site_events e where event_name = 'page_view' and path like '/destination/%'
        and customer_auth_subject is not null and created_at > now() - interval '30 days'
        and not exists (select 1 from public.customer_orders o where o.customer_auth_subject = e.customer_auth_subject
                          and ${PAID} and o.created_at > now() - interval '30 days')
      group by customer_auth_subject, 2 having count(*) >= 2`;
  const expiringSql = `select distinct on (e.id) ${ORDER_EMAIL} email,
        (select coalesce(i.package_name_snapshot, i.provider_package_code) from public.customer_order_items i
          where i.order_id = o.id limit 1) pkg, e.expires_at
      from public.esim_profiles e
      join public.esim_provisioning_orders po on po.id = e.provisioning_order_id
      join public.customer_orders o on o.id = po.order_id
     where e.superseded_at is null and e.expires_at > now() and e.expires_at < now() + interval '5 days'`;

  const [interest, unpaid, expiring, quiet] = await Promise.all([
    rows(`select ${emailOf("i.s")} email, p.display_name, i.code, i.n,
                 to_char(${local("i.last")}, 'DD Mon') last
            from (${interestSql}) i left join public.customer_profiles p on p.auth_user_id = i.s
           order by i.n desc limit 30`),
    rows(`select distinct on (1) ${ORDER_EMAIL} email, o.public_order_code code
            from public.customer_orders o
           where not ${PAID} and o.cancelled_at is null and o.created_at > now() - interval '3 days'
             and not exists (select 1 from public.customer_orders x where x.customer_auth_subject = o.customer_auth_subject
                               and x.paid_at > o.created_at)
           order by 1, o.created_at desc limit 30`),
    rows(`select * from (${expiringSql}) x order by expires_at limit 30`),
    rows(`select ${emailOf("s")} email, (now()::date - max(created_at)::date)::int days
            from (select customer_auth_subject s, created_at from ${visits}) v
           group by s having max(created_at) < now() - interval '10 days' order by 2 limit 30`),
  ]);

  const name = (email: unknown, display?: unknown) => String(display || email);
  const actions: UsersExtra["actions"] = [
    ...unpaid.map((x) => ({
      email: x["email"],
      kind: "unpaid" as const,
      reason: `Pesanan ${x["code"]} belum dibayar`,
    })),
    ...expiring.map((x) => ({
      email: x["email"],
      kind: "expiring" as const,
      reason: `eSIM ${x["pkg"] ?? ""} segera berakhir`,
    })),
    ...interest.map((x) => ({
      email: x["email"],
      kind: "interest" as const,
      reason: `Melihat ${x["code"]} ${x["n"]}×, belum beli`,
    })),
    ...quiet.map((x) => ({
      email: x["email"],
      kind: "quiet" as const,
      reason: `${x["days"]} hari tidak datang`,
    })),
  ]
    .filter((a) => a.email)
    .map((a) => ({ ...a, email: String(a.email), name: name(a.email) }));

  const list: Member[] = members.map((m) => ({
    id: String(m["s"]),
    name: str(m["display_name"]) || null,
    email: str(m["email"]),
    visits: m["visits"] === null ? null : num(m["visits"]),
    activeDays: m["days"] === null ? null : num(m["days"]),
    lastSeen: m["last"] ? new Date(String(m["last"])).toISOString() : null,
    topPage: str(m["top"]),
    device: str(m["dev"]),
    orders: num(m["n"]),
    spendIdr: num(m["spend"]),
    whatsapp: str(m["whatsapp"]) || null,
    firstSeen: m["first"] ? new Date(String(m["first"])).toISOString() : null,
  }));
  const seen = list.filter((m) => m.visits !== null);
  const total = seen.reduce((a, m) => a + (m.visits ?? 0), 0);
  const [habit] = await rows(`with sess as (
        select session_id, extract(epoch from max(created_at) - min(created_at)) sec, count(*) pages,
               bool_or(coalesce(standalone,false)) app
          from ${ranged} group by 1),
      days as (select distinct customer_auth_subject s, (${local("created_at")})::date d from ${visits}),
      gaps as (select d - lag(d) over (partition by s order by d) gap from days),
      weeks as (select s, bool_or(d > (now() at time zone '${TZ}')::date - 7) cur,
                       bool_or(d <= (now() at time zone '${TZ}')::date - 7 and d > (now() at time zone '${TZ}')::date - 14) prev
                  from days group by 1)
    select (select percentile_cont(0.5) within group (order by sec) from sess where pages > 1) sec,
           (select round(100.0 * count(*) filter (where app) / nullif(count(*),0)) from sess) app,
           (select percentile_cont(0.5) within group (order by gap) from gaps where gap is not null) gap,
           (select round(100.0 * count(*) filter (where cur and prev) / nullif(count(*) filter (where prev),0)) from weeks) back`);
  const h = habit ?? {};
  const s = stick[0] ?? {};
  const pct = (v: unknown) => (v === null || v === undefined ? "–" : `${num(v)}%`);
  return {
    kpi: [
      { label: "Member aktif 30 hari", value: String(num(s["mau"])) },
      { label: "Aktif 24 jam", value: String(num(s["dau"])) },
      { label: "Total kunjungan", value: String(total) },
      { label: "Kunjungan / member", value: seen.length ? (total / seen.length).toFixed(1) : "–" },
      {
        label: "Lama kunjungan (median)",
        value: h["sec"] === null ? "–" : duration(num(h["sec"])),
      },
      { label: "Dari aplikasi terpasang", value: pct(h["app"]) },
    ],
    stickiness: [
      { label: "DAU", value: String(num(s["dau"])) },
      { label: "WAU", value: String(num(s["wau"])) },
      { label: "MAU", value: String(num(s["mau"])) },
      {
        label: "DAU / MAU",
        value: num(s["mau"]) ? `${Math.round((num(s["dau"]) / num(s["mau"])) * 100)}%` : "–",
      },
      { label: "Jeda antar kunjungan", value: h["gap"] === null ? "–" : `${num(h["gap"])} hari` },
      { label: "Kembali minggu berikutnya", value: pct(h["back"]) },
    ],
    members: list,
    daily,
    features: features.filter((f) => f.label !== "null"),
    journey,
    speed,
    destinations,
    spend,
    profile,
    hours: Array.from({ length: 24 }, (_, h) => num(hours.find((x) => num(x["h"]) === h)?.["n"])),
    interest: {
      columns: ["Pengguna", "Destinasi", "Dilihat", "Terakhir"],
      rows: interest.map((x) => [
        name(x["email"], x["display_name"]),
        String(x["code"]),
        num(x["n"]),
        String(x["last"]),
      ]),
    },
    actions,
    expiring: {
      columns: ["Pengguna", "Paket", "Berakhir"],
      rows: expiring.map((x) => [
        String(x["email"] ?? "–"),
        String(x["pkg"] ?? "–"),
        new Date(String(x["expires_at"])).toLocaleDateString("id-ID", {
          timeZone: TZ,
          day: "numeric",
          month: "short",
        }),
      ]),
    },
  };
}

export async function trafficExtra(r: ResolvedRange): Promise<TrafficExtra> {
  await requireAdmin();
  const now = `created_at >= ${sqlTs(r.from)} and created_at < ${sqlTs(r.to)}`;
  const pv = `event_name = 'page_view' and ${now}`;
  // One row per session: pages in order, with the next page and whether it was the first/last.
  const steps = `(select session_id, path, created_at,
        lead(path) over w next, row_number() over w first_n,
        row_number() over (partition by session_id order by created_at desc) last_n
      from site_events where ${pv} window w as (partition by session_id order by created_at)) s`;
  const sessions = `(select session_id, extract(epoch from max(created_at) - min(created_at)) sec, count(*) pages
      from site_events where ${pv} group by 1) d`;
  const source = (a: string) =>
    `coalesce(nullif(${a}utm_source,''), nullif(${a}referrer_host,''), '(langsung)')`;

  const [
    head,
    online,
    entry,
    exit,
    flow,
    clicks,
    converting,
    campaigns,
    dur,
    heat,
    searches,
    changes,
    fresh,
  ] = await Promise.all([
    rows(`select (select count(distinct coalesce(visitor_id, session_id)) from site_events where created_at > now() - interval '5 minutes')::int live,
                   count(*)::int sessions, coalesce(percentile_cont(0.5) within group (order by sec) filter (where pages > 1),0)::float avg,
                   count(*) filter (where pages = 1)::int bounce from ${sessions}`),
    table(
      ["Siapa", "Halaman", "Dari", "Perangkat"],
      `select coalesce(${emailOf("x.customer_auth_subject")}, 'pengunjung ' || left(md5(x.key),4)), x.path, x.src, coalesce(x.device,'other')
           from (select distinct on (coalesce(visitor_id, session_id)) coalesce(visitor_id, session_id) key,
                        customer_auth_subject, path, ${source("")} src, device, created_at
                   from site_events where event_name='page_view' and created_at > now() - interval '5 minutes'
                  order by coalesce(visitor_id, session_id), created_at desc) x
          order by x.created_at desc limit 20`,
    ),
    table(
      ["Halaman", "Kunjungan", "Langsung keluar %"],
      `select path, count(*)::int, round(100.0 * count(*) filter (where next is null) / count(*))::int
           from ${steps} where first_n = 1 group by 1 order by 2 desc limit 10`,
    ),
    table(
      ["Halaman", "Keluar di sini", "Porsi %"],
      `select path, count(*)::int, round(100.0 * count(*) / nullif(sum(count(*)) over (),0))::int
           from ${steps} where last_n = 1 group by 1 order by 2 desc limit 10`,
    ),
    table(
      ["Dari", "Ke", "Jumlah"],
      `select path, next, count(*)::int from ${steps} where next is not null and next <> path
          group by 1,2 order by 3 desc limit 12`,
    ),
    bars(`select target label, count(*)::int value from site_events
             where event_name='click' and target is not null and target <> 'Kembali' and target !~ '[0-9a-f]{8}-' and ${now}
             group by 1 order by 2 desc limit 10`),
    table(
      ["Halaman masuk", "Kunjungan", "Buat order", "Konversi %"],
      `select s.path, count(*)::int, count(o.session_id)::int, round(100.0 * count(o.session_id) / count(*), 1)::float
           from ${steps} left join (select distinct session_id from site_events where event_name='order_start') o
             on o.session_id = s.session_id
          where s.first_n = 1 group by 1 order by 3 desc, 2 desc limit 10`,
    ),
    table(
      ["Sumber · kampanye", "Pengunjung", "Checkout", "Order", "Dibayar", "Pendapatan"],
      `with v as (select session_id, max(utm_source) || coalesce(' · ' || max(utm_campaign), '') k
                      from site_events where utm_source is not null and ${now} group by 1),
              c as (select session_id, count(*) filter (where event_name='checkout_start') c from site_events where ${now} group by 1),
              o as (select e.session_id, count(*) n, count(*) filter (where ${PAID}) paid,
                           coalesce(sum(o.total_amount) filter (where ${PAID}),0) rp
                      from site_events e join public.customer_orders o on o.id::text = e.target
                     where e.event_name='order_start' group by 1)
         select v.k, count(*)::int, coalesce(sum(c.c),0)::int, coalesce(sum(o.n),0)::int,
                coalesce(sum(o.paid),0)::int, coalesce(sum(o.rp),0)::float
           from v left join c using (session_id) left join o using (session_id)
          group by 1 order by 2 desc limit 15`,
    ),
    bars(`select case when sec < 10 then '< 10 detik' when sec < 60 then '10–60 detik'
                        when sec < 300 then '1–5 menit' else '> 5 menit' end label,
                   count(*)::int value from ${sessions} group by 1 order by min(sec)`),
    rows(`select extract(isodow from ${local("created_at")})::int d, extract(hour from ${local("created_at")})::int h,
                   count(distinct session_id)::int n from site_events where ${pv} group by 1,2`),
    table(
      ["Kata", "Dicari", "Tanpa hasil"],
      `select lower(target), count(*)::int, count(*) filter (where event_name='search_empty')::int
           from site_events where event_name in ('search','search_empty','finder_submit') and target is not null and ${now}
          group by 1 order by 2 desc limit 15`,
    ),
    table(
      ["Sumber / halaman", "7 hari ini", "7 hari lalu", "Perubahan %"],
      `with e as (select session_id, path, ${source("")} src, created_at > now() - interval '7 days' cur
                      from site_events where event_name='page_view' and created_at > now() - interval '14 days'),
              k as (select 'Dari ' || src k, cur, session_id from e union all select path, cur, session_id from e)
         select k, count(distinct session_id) filter (where cur)::int a, count(distinct session_id) filter (where not cur)::int b,
                round(100.0 * (count(distinct session_id) filter (where cur) - count(distinct session_id) filter (where not cur))
                  / nullif(count(distinct session_id) filter (where not cur),0))::int
           from k group by 1 having count(distinct session_id) >= 5
          order by abs(count(distinct session_id) filter (where cur) - count(distinct session_id) filter (where not cur)) desc limit 10`,
    ),
    rows(`with first as (select coalesce(visitor_id, session_id) k, min((${local("created_at")})::date) d
              from site_events where event_name='page_view' group by 1),
            days as (select distinct coalesce(visitor_id, session_id) k, (${local("created_at")})::date d
              from site_events where ${pv})
          select to_char(days.d, 'DD Mon') label, count(*) filter (where days.d = first.d)::int fresh,
                 count(*) filter (where days.d > first.d)::int back
            from days join first using (k) group by days.d order by days.d`),
  ]);
  const h = head[0] ?? {};
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const x of heat) grid[num(x["d"]) - 1]![num(x["h"])] = num(x["n"]);
  return {
    kpi: [
      { label: "Lama kunjungan (median)", value: duration(num(h["avg"])) },
      {
        label: "Langsung keluar",
        value: num(h["sessions"])
          ? `${Math.round((num(h["bounce"]) / num(h["sessions"])) * 100)}%`
          : "–",
      },
    ],
    online,
    entry,
    exit,
    flow,
    clicks,
    converting,
    campaigns,
    duration: dur,
    heat: grid,
    searches,
    changes,
    newDaily: fresh.map((x) => ({ label: String(x["label"]), value: num(x["fresh"]) })),
    returningDaily: fresh.map((x) => ({ label: String(x["label"]), value: num(x["back"]) })),
  };
}

export async function memberActivity(raw: unknown): Promise<MemberActivity> {
  const { id } = z.object({ id: z.string().min(1).max(200) }).parse(raw);
  await requireAdmin();
  const [pages, trail, source] = await Promise.all([
    rows(
      `select path label, count(*)::int value from site_events
        where event_name = 'page_view' and customer_auth_subject = $1 group by 1 order by 2 desc limit 5`,
      [id],
    ),
    rows(
      `select to_char(${local("created_at")}, 'DD Mon HH24:MI') at, event_name, path, target from site_events
        where customer_auth_subject = $1 order by created_at desc limit 8`,
      [id],
    ),
    rows(
      `select coalesce(nullif(utm_source,''), nullif(referrer_host,'')) src from site_events
        where customer_auth_subject = $1 and coalesce(nullif(utm_source,''), nullif(referrer_host,'')) is not null
        order by created_at desc limit 1`,
      [id],
    ),
  ]);
  const VERB: Record<string, string> = {
    page_view: "Buka",
    click: "Ketuk",
    checkout_start: "Mulai checkout",
    order_start: "Buat pesanan",
  };
  return {
    pages: pages.map((x) => ({ label: String(x["label"]), value: num(x["value"]) })),
    trail: trail.map((x) => ({
      at: String(x["at"]),
      text: `${VERB[String(x["event_name"])] ?? String(x["event_name"])} ${x["event_name"] === "click" ? String(x["target"] ?? "") : String(x["path"] ?? "")}`.trim(),
    })),
    source: str(source[0]?.["src"]),
  };
}

/** What a send would actually reach: accounts for push/in-app, non-opted-out addresses for email. */
export async function outreachAudience(raw: unknown) {
  const input = z.object({ emails: z.array(z.string().max(200)).min(1).max(300) }).parse(raw);
  await requireAdmin();
  const emails = parseRecipientEmails(input.emails.join("\n")).emails;
  const [accounts, optouts] = await Promise.all([
    rows(
      `select auth_user_id s, exists (select 1 from customer_push_subscriptions q
               where q.recipient_customer_auth_subject = auth_user_id and q.active) push
         from (select auth_user_id from public.customer_profiles where lower(trim(email)) = any($1::text[])) p`,
      [emails],
    ),
    rows("select email from public.email_optouts where email = any($1::text[])", [emails]),
  ]);
  return {
    emails,
    accounts: accounts.length,
    push: accounts.filter((a) => a["push"]).length,
    emailable: emails.length - optouts.length,
  };
}
