import type { ReactNode } from "react";
import type { Bar, Table } from "@/lib/analytics-engagement.server";

export const num = (v: number) => v.toLocaleString("id-ID");
export const MONO =
  "font-mono text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground";

export function Block({
  title,
  hint,
  children,
  className = "",
  action,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={`border border-border bg-card p-3 ${className}`}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className={MONO}>{title}</h3>
          {hint && <p className="mt-0.5 text-[10.5px] text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Kpi({
  label,
  value,
  hint,
  delta,
}: {
  label: string;
  value: string;
  hint?: string | undefined;
  delta?: number | null;
}) {
  return (
    <div className="min-w-0 border-r border-b border-border p-3">
      <p className="truncate text-xl font-bold leading-none tabular-nums">{value}</p>
      <p className={`${MONO} mt-2`}>{label}</p>
      {delta !== undefined && (
        <p
          className={`mt-1 text-[10px] ${delta === null ? "text-muted-foreground" : delta < 0 ? "text-destructive" : "text-emerald-600"}`}
        >
          {delta === null ? "baru" : `${delta < 0 ? "▼" : "▲"} ${Math.abs(delta)}% vs sebelumnya`}
        </p>
      )}
      {hint && <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function KpiGrid({
  children,
  cols = "md:grid-cols-4",
}: {
  children: ReactNode;
  cols?: string;
}) {
  return (
    <div className={`grid grid-cols-2 border-l border-t border-border bg-card ${cols}`}>
      {children}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="pt-1 text-sm font-bold">{title}</h2>
      {children}
    </section>
  );
}

export const Empty = () => <p className="text-xs text-muted-foreground">Belum ada data.</p>;

export function Bars({ data }: { data: Bar[] }) {
  if (!data.length) return <Empty />;
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-1.5">
      {data.map((d) => (
        <li key={d.label} className="text-xs">
          <div className="flex justify-between gap-2">
            <span className="min-w-0 truncate">{d.label}</span>
            <span className="font-semibold tabular-nums">{d.value}</span>
          </div>
          <div className="h-1 bg-muted">
            <div className="h-full bg-brand-red" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DataTable({ data }: { data: Table }) {
  if (!data.rows.length) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="text-[10px] uppercase text-muted-foreground">
            {data.columns.map((c) => (
              <th key={c} className="py-1 pr-3">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={i} className="border-t border-border">
              {row.map((v, j) => (
                <td key={j} className="max-w-56 truncate py-1 pr-3 tabular-nums">
                  {v ?? "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Heat({ grid, labels }: { grid: number[][]; labels: string[] }) {
  const max = Math.max(...grid.flat(), 1);
  return (
    <div className="space-y-0.5">
      {grid.map((row, d) => (
        <div key={d} className="flex items-center gap-0.5">
          {labels[d] && (
            <span className="w-7 shrink-0 text-[10px] text-muted-foreground">{labels[d]}</span>
          )}
          {row.map((v, h) => (
            <div
              key={h}
              title={`${labels[d] ?? ""} ${h}.00: ${v}`}
              className="h-4 min-w-0 flex-1 rounded-sm bg-brand-red"
              style={{ opacity: 0.07 + (v / max) * 0.93 }}
            />
          ))}
        </div>
      ))}
      <p className="flex justify-between text-[10px] text-muted-foreground">
        <span>00</span>
        <span>12</span>
        <span>23</span>
      </p>
    </div>
  );
}

export function Columns({ data }: { data: Bar[] }) {
  if (!data.length) return <Empty />;
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <>
      <div className="flex h-28 items-end gap-0.5">
        {data.map((d) => (
          <div
            key={d.label}
            title={`${d.label}: ${d.value}`}
            className="min-w-0 flex-1 bg-brand-red"
            style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }}
          />
        ))}
      </div>
      <p className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>{data[0]!.label}</span>
        <span>puncak {max}</span>
        <span>{data[data.length - 1]!.label}</span>
      </p>
    </>
  );
}
