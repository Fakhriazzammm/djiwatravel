import { pool } from "../db/client.server";
import { CANONICAL_HOST } from "./canonical-host";

const TTL_MS = 60_000;
let cache = new Map<string, { slug: string | null; at: number }>();

/** Slug of the store served on this host, or null for our own hosts and unknown hosts. */
export async function storeSlugForHost(hostHeader: string | null): Promise<string | null> {
  const host = (hostHeader ?? "").toLowerCase().split(":")[0] ?? "";
  if (
    !host ||
    host === CANONICAL_HOST ||
    host.endsWith(`.${CANONICAL_HOST}`) ||
    host === "localhost" ||
    /^[0-9.]+$/.test(host)
  )
    return null;
  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.slug;
  const r = await pool.query(
    "select slug from resellers where custom_domain = $1 and custom_domain_status = 'verified' and status = 'approved'",
    [host],
  );
  const slug = (r.rows[0]?.["slug"] as string | undefined) ?? null;
  if (cache.size > 500) cache = new Map();
  cache.set(host, { slug, at: Date.now() });
  return slug;
}

/** Our Travel VPS address a reseller's domain must point to. */
export const TRAVEL_VPS_IP = "43.173.37.168";

export async function domainPointsHere(domain: string): Promise<boolean> {
  const dns = await import("node:dns/promises");
  const a = await dns.resolve4(domain).catch(() => [] as string[]);
  return a.includes(TRAVEL_VPS_IP);
}
