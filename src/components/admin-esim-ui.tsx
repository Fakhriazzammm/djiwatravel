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
