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

/** Row of KPI cards shared by every eSIM admin page, so monitoring reads the same everywhere. */
export function EsimKpis({ items, testId }: { items: KpiItem[]; testId?: string }) {
  return (
    <div
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]"
      data-testid={testId}
    >
      {items.map((item) => {
        const body = (
          <>
            <span className="block truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {item.label}
            </span>
            <b className="mt-0.5 block truncate text-xl tabular-nums">{item.value}</b>
            {item.detail && (
              <span
                className={`block truncate text-[11px] font-semibold ${toneText[item.tone ?? "neutral"]}`}
              >
                {item.detail}
              </span>
            )}
          </>
        );
        const cls = `min-w-0 rounded-xl border px-3 py-2.5 text-left ${
          item.active ? "border-brand-red bg-brand-red-soft" : "border-border/70 bg-surface"
        }`;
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

/** Pill filter chips with counts. Pass either `onChange` (client filter) or use for URL filters. */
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
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-8 rounded-full border px-3 text-xs font-semibold ${
            value === o.id
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-surface text-muted-foreground hover:bg-secondary"
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1 opacity-70">{o.count}</span>}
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
