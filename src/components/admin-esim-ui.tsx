import type { ReactNode } from "react";

type Tone = "neutral" | "good" | "warn" | "danger";

const toneText: Record<Tone, string> = {
  neutral: "text-muted-foreground",
  good: "text-[#137a48]",
  warn: "text-[#8a5200]",
  danger: "text-destructive",
};

export type KpiItem = {
  label: string;
  value: string;
  detail?: string;
  tone?: Tone;
  /** Makes the card a filter button. */
  onClick?: () => void;
  active?: boolean;
};

/** Mono caps label used by every admin strip and table header. */
export const MONO_LABEL =
  "font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground";

/** Joined KPI cells (shared 1px borders) used by every eSIM admin page, so monitoring reads the same everywhere. */
export function EsimKpis({ items, testId }: { items: KpiItem[]; testId?: string }) {
  return (
    <div
      className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]"
      data-testid={testId}
    >
      {items.map((item) => {
        const body = (
          <>
            <span className={`block truncate ${MONO_LABEL}`}>{item.label}</span>
            <b className="mt-1 block truncate text-[22px] font-medium leading-tight tabular-nums">
              {item.value}
            </b>
            {item.detail && (
              <span
                className={`mt-0.5 block truncate font-mono text-[10.5px] ${toneText[item.tone ?? "neutral"]}`}
              >
                {item.detail}
              </span>
            )}
          </>
        );
        const cls = `min-w-0 px-3 py-3 text-left ${item.active ? "bg-brand-red-soft" : "bg-surface"}`;
        return item.onClick ? (
          <button
            key={item.label}
            type="button"
            aria-pressed={item.active ?? false}
            onClick={item.onClick}
            className={`${cls} hover:bg-secondary`}
          >
            {body}
          </button>
        ) : (
          <div key={item.label} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** Section title: red square, mono caps, optional meta on the right (period, count, sync time). */
export function SectionHeader({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 pt-1">
      <h2 className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]">
        <span aria-hidden="true" className="size-2 bg-brand-red" />
        {title}
      </h2>
      {meta && (
        <span className="truncate font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
          {meta}
        </span>
      )}
    </div>
  );
}

/** Joined segmented filter strip with counts (mono caps, active = black). */
export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ id: T; label: string; count?: number | undefined }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex max-w-full overflow-x-auto border border-border bg-surface"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-8 shrink-0 whitespace-nowrap px-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] ${
            value === o.id
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-secondary"
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 opacity-60">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Slim usage bar (used / total) for eSIM rows. */
export function UsageBar({ percent, label }: { percent: number | null; label: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-secondary"
        aria-hidden="true"
      >
        <span
          className="block h-full rounded-full bg-[#1d5fc2]"
          style={{ width: `${Math.max(0, Math.min(100, percent ?? 0))}%` }}
        />
      </span>
      <span className="truncate text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}

/** Joined period tabs (Hari ini, Kemarin, Minggu ini ...). */
export function PeriodTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: ReadonlyArray<readonly [T, string]>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Periode"
      className="flex max-w-full overflow-x-auto border border-border bg-surface"
    >
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`h-9 shrink-0 whitespace-nowrap px-4 font-mono text-[11px] font-medium uppercase tracking-[0.1em] ${
            value === id
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-secondary"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Per-period comparison cells (orders + revenue). Clicking a cell selects that period. */
export function PeriodStrip<T extends string>({
  items,
  active,
  onSelect,
}: {
  items: ReadonlyArray<{ key: T; label: string; orders: number; amount: string }>;
  active: T;
  onSelect: (key: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
      {items.map((p) => (
        <button
          key={p.key}
          type="button"
          onClick={() => onSelect(p.key)}
          aria-pressed={active === p.key}
          className={`min-w-0 px-3 py-2.5 text-left hover:bg-secondary ${active === p.key ? "bg-brand-red-soft" : "bg-surface"}`}
        >
          <span className={`block truncate ${MONO_LABEL}`}>
            {p.label} · {p.orders} order
          </span>
          <b className="mt-0.5 block truncate text-[15px] font-medium tabular-nums">{p.amount}</b>
        </button>
      ))}
    </div>
  );
}

export type ActivityItem = { id: string; tag: string; tone: Tone; text: string; at: string | null };

const ago = (iso: string | null): string => {
  if (!iso) return "";
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} mnt lalu`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`;
  return `${Math.floor(s / 86400)} hari lalu`;
};

/** "Aktivitas langsung": the latest events as rows with a mono tag, message and relative time. */
export function ActivityPanel({ title, items }: { title: string; items: ActivityItem[] }) {
  return (
    <div className="min-w-0 border border-border bg-surface" data-testid="admin-activity">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]">
          <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
          {title}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
          {items.length} kejadian
        </span>
      </div>
      {items.length === 0 ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">Belum ada aktivitas.</p>
      ) : (
        <ul>
          {items.map((it) => (
            <li
              key={it.id}
              className="grid grid-cols-[84px_1fr_auto] items-center gap-3 border-b border-border/70 px-3 py-1.5 text-[12.5px] last:border-0"
            >
              <span
                className={`font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${toneText[it.tone]}`}
              >
                {it.tag}
              </span>
              <span className="min-w-0 truncate">{it.text}</span>
              <span className="font-mono text-[10.5px] text-muted-foreground">{ago(it.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const CLIENT_PERIOD_TABS = [
  ["ALL", "Semua"],
  ["TODAY", "Hari ini"],
  ["YESTERDAY", "Kemarin"],
  ["WEEK", "Minggu ini"],
  ["LAST_WEEK", "Minggu lalu"],
  ["MONTH", "Bulan ini"],
  ["LAST_MONTH", "Bulan lalu"],
  ["3M", "3 bulan"],
  ["6M", "6 bulan"],
] as const;
export type ClientPeriod = (typeof CLIENT_PERIOD_TABS)[number][0];

/** [start, end) in the browser's calendar (Admin works in Jakarta time). null = no bound. */
export function clientPeriodBounds(
  key: ClientPeriod,
  now = new Date(),
): [number | null, number | null] {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(day);
  weekStart.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const shift = (d: Date, days: number) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  switch (key) {
    case "TODAY":
      return [day.getTime(), null];
    case "YESTERDAY":
      return [shift(day, -1).getTime(), day.getTime()];
    case "WEEK":
      return [weekStart.getTime(), null];
    case "LAST_WEEK":
      return [shift(weekStart, -7).getTime(), weekStart.getTime()];
    case "MONTH":
      return [monthStart.getTime(), null];
    case "LAST_MONTH":
      return [new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(), monthStart.getTime()];
    case "3M":
      return [new Date(now.getFullYear(), now.getMonth() - 3, now.getDate()).getTime(), null];
    case "6M":
      return [new Date(now.getFullYear(), now.getMonth() - 6, now.getDate()).getTime(), null];
    default:
      return [null, null];
  }
}

/** true when [from, to] (ISO or null = open) overlaps the period; a row with no dates always matches. */
export function inClientPeriod(
  key: ClientPeriod,
  from: string | null,
  to: string | null = from,
): boolean {
  const [start, end] = clientPeriodBounds(key);
  if (start === null && end === null) return true;
  const f = from ? Date.parse(from) : Number.NEGATIVE_INFINITY;
  const t = to ? Date.parse(to) : Number.POSITIVE_INFINITY;
  if (from === null && to === null) return true;
  return (start === null || t >= start) && (end === null || f < end);
}
