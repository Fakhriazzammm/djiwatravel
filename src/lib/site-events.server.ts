import { pool } from "../db/client.server";
import { z } from "zod";
import { browserFromUserAgent, siteEventInput, type SiteEventInput } from "./site-events";

/** Postgres "undefined_column" / check violation: migration 105 is not applied yet. */
const notMigrated = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  ["42703", "23514"].includes(String((error as { code?: string }).code));

const countryOf = (value: string | null | undefined) =>
  value && /^[A-Za-z]{2}$/.test(value) && value.toUpperCase() !== "XX" ? value.toUpperCase() : null;

/**
 * Records one anonymous event. Invalid input is rejected; storage failures never surface to users.
 * `country` comes from the CDN header (two letters only, no IP is read or stored).
 */
export async function recordSiteEvent(
  raw: unknown,
  country?: string | null,
  memberSubject?: string | null,
  userAgent?: string | null,
): Promise<{ ok: true }> {
  const input: SiteEventInput = siteEventInput.parse(raw);
  const base = [
    input.name,
    input.path,
    input.target ?? null,
    input.sessionId,
    input.referrerHost ?? null,
    input.utmSource ?? null,
    input.device,
  ];
  // Only a consented visitor (visitorId exists only after "Setuju") can be tied to an account.
  const subject = input.visitorId ? (memberSubject ?? null) : null;
  try {
    try {
      await pool.query(
        `insert into site_events (event_name, path, target, session_id, referrer_host, utm_source, device,
                                  utm_campaign, utm_medium, visitor_id, country,
                                  customer_auth_subject, standalone, browser)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          ...base,
          input.utmCampaign ?? null,
          input.utmMedium ?? null,
          input.visitorId ?? null,
          countryOf(country),
          subject,
          input.standalone ?? null,
          browserFromUserAgent(userAgent),
        ],
      );
      // One "Setuju" is enough: the first signed-in event also claims this device's earlier
      // consented visits (same visitor id), so history starts at consent, not at the next login.
      if (subject && input.visitorId) {
        await pool.query(
          `update site_events set customer_auth_subject = $1
            where visitor_id = $2 and customer_auth_subject is null`,
          [subject, input.visitorId],
        );
      }
    } catch (error) {
      if (!notMigrated(error) || input.name === "search" || input.name === "search_empty")
        throw error;
      await pool.query(
        `insert into site_events (event_name, path, target, session_id, referrer_host, utm_source, device)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        base,
      );
    }
  } catch (error) {
    console.warn("[travel] site event not stored", error instanceof Error ? error.message : "");
  }
  return { ok: true };
}

const linkOrderInput = z.object({
  orderId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{8,60}$/),
  sessionId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{8,64}$/),
  path: z.string().trim().max(200),
});

/**
 * Links a just-created order to the visit that made it (target = order id). It runs as a server
 * function, not the page beacon, so ad blockers cannot drop it and package codes with dots or
 * underscores cannot fail path rules. Source and device are copied from the session's first
 * event; a session with no events still yields a "(langsung)" order rather than "Tidak terlacak".
 */
export async function linkOrderToVisitHandler(raw: unknown): Promise<{ ok: true }> {
  const input = linkOrderInput.parse(raw);
  const path = `/${input.path.replace(/[^A-Za-z0-9_/-]+/g, "-").replace(/^\/+/, "")}`.slice(0, 120);
  const where = `where (exists (select 1 from customer_orders where id::text = $1 and created_at > now() - interval '6 hours')
            or exists (select 1 from shopping_orders where id::text = $1 and created_at > now() - interval '6 hours'))
          and not exists (select 1 from site_events where event_name = 'order_start' and target = $1)`;
  const params = [input.orderId, input.sessionId, path];
  try {
    try {
      await pool.query(
        `insert into site_events (event_name, path, target, session_id, referrer_host, utm_source, device,
                                  utm_campaign, utm_medium, visitor_id, country)
         select 'order_start', $3, $1, $2, f.referrer_host, f.utm_source, coalesce(f.device, 'other'),
                f.utm_campaign, f.utm_medium, f.visitor_id, f.country
           from (select 1) one
           left join lateral (
             select referrer_host, utm_source, device, utm_campaign, utm_medium, visitor_id, country
               from site_events
              where session_id = $2 and event_name <> 'order_start'
              order by created_at asc limit 1) f on true
          ${where}`,
        params,
      );
    } catch (error) {
      if (!notMigrated(error)) throw error;
      await pool.query(
        `insert into site_events (event_name, path, target, session_id, referrer_host, utm_source, device)
         select 'order_start', $3, $1, $2, f.referrer_host, f.utm_source, coalesce(f.device, 'other')
           from (select 1) one
           left join lateral (
             select referrer_host, utm_source, device from site_events
              where session_id = $2 and event_name <> 'order_start'
              order by created_at asc limit 1) f on true
          ${where}`,
        params,
      );
    }
  } catch (error) {
    console.warn("[travel] order visit not linked", error instanceof Error ? error.message : "");
  }
  return { ok: true };
}
