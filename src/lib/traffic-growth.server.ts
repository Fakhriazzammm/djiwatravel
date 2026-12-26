import { pool } from "../db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import { AI_REFERRER_HOSTS, channelFor } from "./traffic-census";
import {
  journeyLabels,
  trafficAlerts,
  type CampaignRow,
  type ChannelRow,
  type TrafficGrowth,
} from "./traffic-growth";

type Row = Record<string, unknown>;
const n = (v: unknown) => Number(v ?? 0) || 0;
const s = (v: unknown) => (v == null ? "" : String(v));
const AI_HOSTS_SQL = `(${AI_REFERRER_HOSTS.map((h) => `'${h}'`).join(",")})`;
const AI_UTM = `'chatgpt|openai|claude|perplexity|gemini|copilot'`;
const q = (text: string) => pool.query(text).then((r) => r.rows as Row[]);

/**
 * Growth read model for the Traffic page. `sales` is the paid-orders CTE from the dashboard handler
 * (columns id, product, label, amount, at, status); `since`/`until` are validated SQL timestamps.
 */
export async function getTrafficGrowth(
  sales: string,
  since: string,
  until: string,
): Promise<TrafficGrowth | null> {
  try {
    const inWin = (col: string) => `${col} >= ${since} and ${col} < ${until}`;
    const [
      firstTouch,
      salesByTouch,
      campVisits,
      campOrders,
      sessions,
      aiFetch,
      aiClick,
      aiOrders,
      returning,
      backOrders,
      found,
      empty,
      countries,
      clicks,
      notes,
      recent,
      bots,
      orders24,
    ] = await Promise.all([
      q(`select coalesce(referrer_host,'') h, coalesce(utm_source,'') u, count(*)::int v from (
           select distinct on (session_id) session_id, referrer_host, utm_source from site_events
            where event_name='page_view' and ${inWin("created_at")} order by session_id, created_at) f
         group by 1, 2`),
      q(`${sales} select (e.id is null) untracked, coalesce(e.referrer_host,'') h, coalesce(e.utm_source,'') u,
                count(*)::int orders, coalesce(sum(sales.amount),0)::numeric revenue
           from sales left join site_events e on e.event_name='order_start' and e.target = sales.id
          where ${inWin("sales.at")} group by 1, 2, 3`),
      q(`select utm_campaign c, coalesce(utm_source,'') src, coalesce(utm_medium,'') med,
                count(distinct session_id)::int v
           from site_events where event_name='page_view' and utm_campaign is not null and ${inWin("created_at")}
          group by 1, 2, 3 order by v desc limit 12`),
      q(`${sales} select e.utm_campaign c, coalesce(e.utm_source,'') src, coalesce(e.utm_medium,'') med,
                count(*)::int o, coalesce(sum(sales.amount),0)::numeric r
           from sales join site_events e on e.event_name='order_start' and e.target = sales.id
          where e.utm_campaign is not null and ${inWin("sales.at")} group by 1, 2, 3`),
      q(`select p from (select array_agg(path order by created_at) p, min(created_at) t from site_events
            where event_name='page_view' and ${inWin("created_at")} group by session_id
            order by t desc limit 5000) x`),
      q(`select path l, count(*)::int v from traffic_bot_hits where kind='ai_answer' and ${inWin("created_at")}
          group by path`),
      q(`select path l, count(*)::int v from site_events where event_name='page_view'
            and referrer_host in ${AI_HOSTS_SQL} and ${inWin("created_at")} group by path`),
      q(`${sales} select count(*)::int o, coalesce(sum(sales.amount),0)::numeric r
           from sales join site_events e on e.event_name='order_start' and e.target = sales.id
          where ${inWin("sales.at")}
            and (e.referrer_host in ${AI_HOSTS_SQL} or coalesce(e.utm_source,'') ~* ${AI_UTM})`),
      q(`with v as (select visitor_id, min(created_at) first_seen,
                           bool_or(created_at >= ${since} and created_at < ${until}) in_win
                      from site_events where visitor_id is not null group by visitor_id)
         select count(*) filter (where in_win and first_seen >= ${since})::int fresh,
                count(*) filter (where in_win and first_seen < ${since})::int back from v`),
      q(`${sales} select count(*)::int o from sales join site_events e
            on e.event_name='order_start' and e.target = sales.id
          where e.visitor_id is not null and ${inWin("sales.at")}
            and exists (select 1 from site_events p where p.visitor_id = e.visitor_id
                          and p.created_at < sales.at - interval '1 day')`),
      q(`select target l, count(*)::int v from site_events where event_name='search' and ${inWin("created_at")}
          group by 1 order by v desc, 1 limit 8`),
      q(`select target l, count(*)::int v from site_events where event_name='search_empty' and ${inWin("created_at")}
          group by 1 order by v desc, 1 limit 8`),
      q(`select country l, count(distinct session_id)::int v from site_events
          where event_name='page_view' and country is not null and ${inWin("created_at")}
          group by 1 order by v desc limit 8`),
      q(`select path, target, count(*)::int v from site_events where event_name='click' and target is not null
            and ${inWin("created_at")} group by 1, 2 order by v desc, 1, 2 limit 15`),
      q(`select id, d, label from (
           select id::text, on_day::text d, label, created_at from traffic_annotations
            where on_day >= (now() - interval '90 days')::date
           union all
           select id::text, (created_at at time zone 'Asia/Jakarta')::date::text,
                  case action when 'voucher.create' then 'Voucher baru dibuat'
                              when 'email_broadcast_send' then 'Email massal terkirim'
                              else 'Notifikasi massal terkirim' end, created_at
             from admin_audit_logs
            where action in ('voucher.create','email_broadcast_send','notification_broadcast_send')
              and created_at >= now() - interval '90 days'
         ) e order by d desc, created_at desc limit 20`),
      q(`select
           count(*) filter (where event_name='page_view' and created_at > now() - interval '24 hours')::int pv,
           count(*) filter (where event_name='page_view' and created_at <= now() - interval '24 hours')::int pv_prev,
           count(distinct session_id) filter (where event_name='checkout_start' and created_at > now() - interval '24 hours')::int co
           from site_events where created_at > now() - interval '48 hours'`),
      q(`select count(*) filter (where created_at > now() - interval '24 hours')::int a,
                count(*) filter (where created_at <= now() - interval '24 hours')::int b
           from traffic_bot_hits where kind='unknown_bot' and created_at > now() - interval '48 hours'`),
      q(`${sales} select count(*)::int o,
                count(*) filter (where exists (select 1 from site_events e where e.event_name='order_start' and e.target = sales.id))::int t
           from sales where sales.at > now() - interval '24 hours'`),
    ]);

    // Channels: visitors by first touch, orders and revenue by the order's own touch.
    const byChannel = new Map<string, ChannelRow>();
    const slot = (channel: string) => {
      let row = byChannel.get(channel);
      if (!row) {
        row = { channel, visitors: 0, orders: 0, revenue: 0, conversionPct: null };
        byChannel.set(channel, row);
      }
      return row;
    };
    for (const r of firstTouch) slot(channelFor(s(r["h"]), s(r["u"]))).visitors += n(r["v"]);
    for (const r of salesByTouch) {
      const row = slot(r["untracked"] ? "Tidak terlacak" : channelFor(s(r["h"]), s(r["u"])));
      row.orders += n(r["orders"]);
      row.revenue += n(r["revenue"]);
    }
    const channels = [...byChannel.values()]
      .map((r) => ({
        ...r,
        conversionPct:
          r.visitors > 0 && r.channel !== "Tidak terlacak"
            ? Math.round((r.orders / r.visitors) * 1000) / 10
            : null,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.visitors - a.visitors);

    const campaignMap = new Map<string, CampaignRow>();
    const campKey = (r: Row) => `${s(r["c"])}|${s(r["src"])}|${s(r["med"])}`;
    for (const r of campVisits)
      campaignMap.set(campKey(r), {
        campaign: s(r["c"]),
        source: s(r["src"]),
        medium: s(r["med"]),
        visitors: n(r["v"]),
        orders: 0,
        revenue: 0,
      });
    for (const r of campOrders) {
      const row = campaignMap.get(campKey(r)) ?? {
        campaign: s(r["c"]),
        source: s(r["src"]),
        medium: s(r["med"]),
        visitors: 0,
        orders: 0,
        revenue: 0,
      };
      row.orders += n(r["o"]);
      row.revenue += n(r["r"]);
      campaignMap.set(campKey(r), row);
    }

    const ai = new Map<string, { fetches: number; clicks: number }>();
    for (const r of aiFetch) ai.set(s(r["l"]), { fetches: n(r["v"]), clicks: 0 });
    for (const r of aiClick) {
      const row = ai.get(s(r["l"])) ?? { fetches: 0, clicks: 0 };
      row.clicks = n(r["v"]);
      ai.set(s(r["l"]), row);
    }

    const r24 = recent[0];
    const b24 = bots[0];
    const o24 = orders24[0];
    return {
      channels,
      campaigns: [...campaignMap.values()]
        .sort((a, b) => b.revenue - a.revenue || b.visitors - a.visitors)
        .slice(0, 10),
      journeys: journeyLabels(
        sessions.map((r) => (Array.isArray(r["p"]) ? (r["p"] as string[]) : [])),
      ),
      aiImpact: {
        rows: [...ai]
          .map(([path, v]) => ({ path, ...v }))
          .sort((a, b) => b.clicks - a.clicks || b.fetches - a.fetches)
          .slice(0, 8),
        orders: n(aiOrders[0]?.["o"]),
        revenue: n(aiOrders[0]?.["r"]),
      },
      returning: {
        fresh: n(returning[0]?.["fresh"]),
        back: n(returning[0]?.["back"]),
        ordersFromReturning: n(backOrders[0]?.["o"]),
      },
      searches: {
        found: found.map((r) => ({ label: s(r["l"]), value: n(r["v"]) })),
        empty: empty.map((r) => ({ label: s(r["l"]), value: n(r["v"]) })),
      },
      countries: countries.map((r) => ({ label: s(r["l"]), value: n(r["v"]) })),
      clickMap: clicks.map((r) => ({
        path: s(r["path"]),
        target: s(r["target"]),
        value: n(r["v"]),
      })),
      annotations: notes.map((r) => ({ id: s(r["id"]), day: s(r["d"]), label: s(r["label"]) })),
      alerts: trafficAlerts({
        views24h: n(r24?.["pv"]),
        viewsPrev24h: n(r24?.["pv_prev"]),
        unknownBots24h: n(b24?.["a"]),
        unknownBotsPrev24h: n(b24?.["b"]),
        checkoutStarts24h: n(r24?.["co"]),
        orders24h: n(o24?.["o"]),
        trackedOrders24h: n(o24?.["t"]),
      }),
    };
  } catch (error) {
    // Migration 105 not applied yet: the rest of the page still works.
    console.warn(
      "[travel] traffic growth unavailable",
      error instanceof Error ? error.message : "",
    );
    return null;
  }
}

export async function addTrafficAnnotationHandler(input: { day: string; label: string }) {
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const { rows } = await pool.query(
    `insert into traffic_annotations (on_day, label, created_by) values ($1::date, $2, $3) returning id::text`,
    [input.day, input.label, actor],
  );
  await recordAdminAction({
    actor,
    action: "traffic.annotation.add",
    entityType: "traffic_annotation",
    entityId: String(rows[0]?.id),
    reason: input.label,
  });
  return { ok: true as const };
}

export async function deleteTrafficAnnotationHandler(id: string) {
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  await pool.query(`delete from traffic_annotations where id = $1`, [id]);
  await recordAdminAction({
    actor,
    action: "traffic.annotation.delete",
    entityType: "traffic_annotation",
    entityId: id,
  });
  return { ok: true as const };
}
