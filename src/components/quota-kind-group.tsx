import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { QUOTA_KINDS, type QuotaKind } from "@/lib/destination-days";

/**
 * One collapsible block per quota kind: the title and its plain-language explanation stay visible,
 * the package rows fold away so two kinds do not push the list off a phone screen.
 */
export function QuotaKindGroup({
  kind,
  count,
  defaultOpen,
  children,
}: {
  kind: QuotaKind;
  count: number;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const copy = QUOTA_KINDS[kind];
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="mt-2 overflow-hidden rounded-2xl bg-surface"
    >
      <summary className="tap flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block">
            {copy.label} <span className="font-normal text-muted-foreground">· {count} paket</span>
          </span>
          <span className="block text-[11.5px] font-normal leading-snug text-muted-foreground">
            {copy.hint}
          </span>
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </summary>
      {children}
    </details>
  );
}
