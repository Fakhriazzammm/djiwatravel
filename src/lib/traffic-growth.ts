import type { Named } from "./traffic-dashboard";

export type ChannelRow = {
  channel: string;
  visitors: number;
  orders: number;
  revenue: number;
  conversionPct: number | null;
};
export type CampaignRow = {
  campaign: string;
  source: string;
  medium: string;
  visitors: number;
  orders: number;
  revenue: number;
};
export type AiImpactRow = { path: string; fetches: number; clicks: number };
export type TrafficAlert = { key: string; text: string; danger: boolean; href: string };
export type Annotation = { id: string; day: string; label: string };

export type TrafficGrowth = {
  channels: ChannelRow[];
  campaigns: CampaignRow[];
  journeys: Named[];
  aiImpact: { rows: AiImpactRow[]; orders: number; revenue: number };
  returning: { fresh: number; back: number; ordersFromReturning: number };
  searches: { found: Named[]; empty: Named[] };
  countries: Named[];
  clickMap: { path: string; target: string; value: number }[];
  annotations: Annotation[];
  alerts: TrafficAlert[];
};

/** Shortens ids so one journey is not split per package or destination. */
export function journeyStep(path: string): string {
  const clean = path.split("?")[0] || "/";
  return clean.replace(/^\/(plan|destination|titip-belanja\/pesanan|order|orders)\/[^/]+/, "/$1/*");
}

/** "/ → /destination/* → /plan/*": first four distinct steps, sessions with 2+ steps only. */
export function journeyLabels(sessions: string[][], limit = 8): Named[] {
  const counts = new Map<string, number>();
  for (const paths of sessions) {
    const steps: string[] = [];
    for (const raw of paths) {
      const step = journeyStep(raw);
      if (steps[steps.length - 1] !== step) steps.push(step);
      if (steps.length === 4) break;
    }
    if (steps.length < 2) continue;
    const key = steps.join(" → ");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, value]) => ({ label, value }));
}

export type AlertInput = {
  views24h: number;
  viewsPrev24h: number;
  unknownBots24h: number;
  unknownBotsPrev24h: number;
  checkoutStarts24h: number;
  orders24h: number;
  trackedOrders24h: number;
};

/** Operational alerts that do not depend on the chosen range. Thresholds avoid noise on tiny counts. */
export function trafficAlerts(i: AlertInput): TrafficAlert[] {
  const out: TrafficAlert[] = [];
  if (i.viewsPrev24h >= 30 && i.views24h < i.viewsPrev24h * 0.5)
    out.push({
      key: "views-drop",
      text: `Pembaca turun ${Math.round((1 - i.views24h / i.viewsPrev24h) * 100)}% dibanding 24 jam sebelumnya (${i.views24h} vs ${i.viewsPrev24h} tampilan)`,
      danger: true,
      href: "/admin/today?range=24j&view=detail",
    });
  if (i.unknownBots24h >= 300 && i.unknownBots24h > Math.max(i.unknownBotsPrev24h, 1) * 3)
    out.push({
      key: "bot-spike",
      text: `Lonjakan permintaan otomatis tanpa identitas: ${i.unknownBots24h} dalam 24 jam (sebelumnya ${i.unknownBotsPrev24h})`,
      danger: false,
      href: "/admin/today?range=24j&view=detail",
    });
  if (i.orders24h >= 3 && i.trackedOrders24h < i.orders24h * 0.8)
    out.push({
      key: "tracking-low",
      text: `Hanya ${i.trackedOrders24h} dari ${i.orders24h} pesanan 24 jam terakhir yang terlacak asalnya`,
      danger: false,
      href: "/admin/today?range=24j&view=detail",
    });
  if (i.checkoutStarts24h >= 3 && i.orders24h === 0)
    out.push({
      key: "checkout-stuck",
      text: `${i.checkoutStarts24h} orang mulai checkout dalam 24 jam, belum ada yang bayar`,
      danger: true,
      href: "/admin/payments",
    });
  return out;
}

const UTM_SAFE = /[^a-z0-9._-]+/g;
export const utmSlug = (v: string) =>
  v.trim().toLowerCase().replace(/\s+/g, "-").replace(UTM_SAFE, "");

/** Builds a tracked link; returns null until source and campaign are valid. */
export function buildTrackedLink(input: {
  origin: string;
  path: string;
  source: string;
  medium: string;
  campaign: string;
}): string | null {
  const source = utmSlug(input.source);
  const campaign = utmSlug(input.campaign);
  const medium = utmSlug(input.medium) || "social";
  if (!source || !campaign) return null;
  const path = `/${input.path
    .trim()
    .replace(/^\/+/, "")
    .replace(/[^A-Za-z0-9_/-]+/g, "")}`;
  const url = new URL(path, input.origin);
  url.searchParams.set("utm_source", source);
  url.searchParams.set("utm_medium", medium);
  url.searchParams.set("utm_campaign", campaign);
  return url.toString();
}

const csvCell = (v: string | number) => {
  const s = String(v);
  // Neutralise spreadsheet formulas in text that originated from visitors.
  const safe = /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const toCsv = (header: string[], rows: (string | number)[][]) =>
  [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
