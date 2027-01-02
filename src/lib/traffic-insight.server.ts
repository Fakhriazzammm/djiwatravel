import { pool } from "../db/client.server";
import { bounceRate, pagesPerSession } from "./site-events";
import { MIN_GROUP_SIZE, type Named, type TrafficInsight } from "./analytics-insights";
import { sqlTs, type ResolvedRange } from "./date-range";

type Row = Record<string, unknown>;
const TZ = "Asia/Jakarta";
const q = (text: string) => pool.query(text).then((r) => r.rows as Row[]);
const n = (v: unknown) => Number(v ?? 0);
const named = (rows: Row[]): Named[] =>
  rows.map((r) => ({ label: String(r["label"] ?? ""), value: n(r["value"]) }));
const hideSmall = (rows: Named[]) => rows.filter((r) => r.value >= MIN_GROUP_SIZE);
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/**
 * First-party traffic for the Analitik > Traffic tab. Everything reads page_view rows of site_events
 * (anonymous unless the visitor is a signed-in member; analytics consent is enforced in the browser before an event is sent). A visitor is the
 * consented visitor id when present, otherwise the per-tab session id.
 */
export async function trafficInsight(r: ResolvedRange): Promise<TrafficInsight> {
  const from = sqlTs(r.from);
  const to = sqlTs(r.to);
  const pfrom = sqlTs(r.prevFrom);
  const pto = sqlTs(r.prevTo);
  const unit = r.granularity;
  const fmt = unit === "hour" ? "HH24:00" : "DD Mon";
  const pv = `event_name = 'page_view'`;
  const inRange = `created_at >= ${from} and created_at < ${to}`;
  const visitor = `coalesce(visitor_id, session_id)`;

  const [totals, sessions, fresh, daily, pages, sources, devices, browsers, countries, weekdays, hours, recent] =
    await Promise.all([
      q(`select
           (select count(*) from site_events where ${pv} and ${inRange})::int as views,
           (select count(distinct ${visitor}) from site_events where ${pv} and ${inRange})::int as visitors,
           (select count(*) from site_events where ${pv} and standalone and ${inRange})::int as app_views,
           (select count(*) from site_events where ${pv} and created_at >= ${pfrom} and created_at < ${pto})::int as prev_views,
           (select count(distinct ${visitor}) from site_events where ${pv}
               and created_at >= ${pfrom} and created_at < ${pto})::int as prev_visitors,
           (select count(distinct session_id) from site_events where ${pv}
               and created_at > now() - interval '5 minutes')::int as live`),
      q(`select count(*)::int as sessions, count(*) filter (where views = 1)::int as bounced
           from (select session_id, count(*) as views from site_events
                  where ${pv} and ${inRange} group by session_id) s`),
      q(`select count(*)::int as fresh from (
           select ${visitor} as v from site_events where ${pv} and ${inRange} group by 1
         ) w where not exists (select 1 from site_events o where o.event_name = 'page_view'
                                 and coalesce(o.visitor_id, o.session_id) = w.v and o.created_at < ${from})`),
      q(`with d as (select generate_series(
             date_trunc('${unit}', (${from}) at time zone '${TZ}'),
             date_trunc('${unit}', (${to} - interval '1 second') at time zone '${TZ}'), interval '1 ${unit}') as day)
         select to_char(d.day, '${fmt}') as label,
                count(e.session_id)::int as views,
                count(distinct coalesce(e.visitor_id, e.session_id))::int as visitors,
                count(*) filter (where e.standalone)::int as app
           from d left join site_events e
             on e.event_name = 'page_view'
            and e.created_at >= ${from} and e.created_at < ${to}
            and date_trunc('${unit}', e.created_at at time zone '${TZ}') = d.day
          group by d.day order by d.day`),
      q(`select path as label, count(*)::int as views, count(distinct ${visitor})::int as visitors
           from site_events where ${pv} and ${inRange} group by path order by views desc, path limit 20`),
      q(`select coalesce(nullif(utm_source,''), nullif(referrer_host,''), '(langsung)') as label,
                count(distinct session_id)::int as value
           from site_events where ${pv} and ${inRange} group by 1 order by value desc limit 12`),
      q(`select coalesce(device,'other') as label, count(distinct session_id)::int as value
           from site_events where ${pv} and ${inRange} group by 1 order by value desc`),
      q(`select coalesce(browser,'Lainnya') as label, count(distinct session_id)::int as value
           from site_events where ${pv} and ${inRange} group by 1 order by value desc`),
      q(`select coalesce(country,'??') as label, count(distinct session_id)::int as value
           from site_events where ${pv} and ${inRange} group by 1 order by value desc limit 8`),
      q(`select extract(isodow from created_at at time zone '${TZ}')::int as label, count(distinct session_id)::int as value
           from site_events where ${pv} and ${inRange} group by 1`),
      q(`select extract(hour from created_at at time zone '${TZ}')::int as label, count(distinct session_id)::int as value
           from site_events where ${pv} and ${inRange} group by 1`),
      // Members only: customer_auth_subject is set on consented, signed-in visits.
      q(`select to_char(e.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at, e.path,
                coalesce(e.device,'other') as device, coalesce(e.browser,'Lainnya') as browser,
                coalesce(e.standalone, false) as app, left(md5(coalesce(e.visitor_id, e.session_id)), 6) as visitor,
                e.customer_auth_subject is not null as is_member,
                coalesce(nullif(cp.display_name, ''), nullif(cp.email, ''), ca.email) as member
           from (select * from site_events where ${pv} order by created_at desc limit 30) e
           left join public.customer_profiles cp on cp.auth_user_id = e.customer_auth_subject
           left join lateral (select a.email from public.guest_order_access a
                                join public.customer_orders o on o.id = a.order_id
                               where o.customer_auth_subject = e.customer_auth_subject
                               order by a.created_at desc limit 1) ca on true
          order by e.created_at desc`),
    ]);

  const t = totals[0] ?? {};
  const s = sessions[0] ?? {};
  const views = n(t["views"]);
  const visitors = n(t["visitors"]);
  const newVisitors = n(fresh[0]?.["fresh"]);
  const weekdayMap = new Map(weekdays.map((x) => [n(x["label"]), n(x["value"])]));
  const hourMap = new Map(hours.map((x) => [n(x["label"]), n(x["value"])]));
  const bounce = bounceRate(n(s["bounced"]), n(s["sessions"]));

  return {
    live: n(t["live"]),
    views,
    previousViews: n(t["prev_views"]),
    visitors,
    previousVisitors: n(t["prev_visitors"]),
    newVisitors,
    returningVisitors: Math.max(0, visitors - newVisitors),
    appViews: n(t["app_views"]),
    appSharePct: views > 0 ? Math.round((n(t["app_views"]) / views) * 100) : null,
    pagesPerSession: pagesPerSession(views, n(s["sessions"])),
    bouncePct: bounce === null ? null : Math.round(bounce * 100),
    daily: daily.map((x) => ({
      label: String(x["label"]),
      views: n(x["views"]),
      visitors: n(x["visitors"]),
      app: n(x["app"]),
    })),
    pages: pages.map((x) => ({ label: String(x["label"]), views: n(x["views"]), visitors: n(x["visitors"]) })),
    sources: hideSmall(named(sources)),
    devices: hideSmall(named(devices)),
    browsers: hideSmall(named(browsers)),
    countries: hideSmall(named(countries)),
    weekdays: WEEKDAYS.map((label, i) => ({ label, value: weekdayMap.get(i + 1) ?? 0 })),
    hours: Array.from({ length: 24 }, (_, h) => ({
      label: `${String(h).padStart(2, "0")}:00`,
      value: hourMap.get(h) ?? 0,
    })),
    recent: recent.map((x) => ({
      at: String(x["at"]),
      path: String(x["path"]),
      device: String(x["device"]),
      browser: String(x["browser"]),
      app: Boolean(x["app"]),
      visitor: String(x["visitor"]),
      member: x["is_member"] ? String(x["member"] ?? "Member") : null,
    })),
  };
}
