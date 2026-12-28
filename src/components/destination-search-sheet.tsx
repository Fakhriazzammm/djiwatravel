import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { BundleGroupSummary } from "@/lib/multi-country";
import { rupiah } from "@/lib/pricing";

export type SwitcherCountry = { code: string; flag: string; nameId: string };

type Tab = "country" | "region";

const ROW =
  "tap flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 text-[14px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Destination picker: countries and regional bundles in one sheet, so the same page serves
 * every destination. Countries are the Admin-ordered rail; "Semua negara" opens the full Finder.
 */
export function DestinationSearchSheet({
  open,
  onOpenChange,
  currentCode,
  countries,
  groups,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCode: string;
  countries: readonly SwitcherCountry[];
  groups: readonly BundleGroupSummary[];
}) {
  const [tab, setTab] = useState<Tab>("country");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = (label: string) => !needle || label.toLowerCase().includes(needle);
  const shownCountries = countries.filter((c) => matches(c.nameId));
  const shownGroups = groups.filter((g) => matches(g.label));
  const tabs: Array<[Tab, string]> = [["country", "Negara"]];
  if (groups.length > 0) tabs.push(["region", "Regional"]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[78dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border-border/70 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4"
      >
        <SheetHeader className="mb-2 pr-10 text-left">
          <SheetTitle>Pilih tujuan</SheetTitle>
          <SheetDescription className="sr-only">
            Negara atau paket regional untuk eSIM.
          </SheetDescription>
        </SheetHeader>
        <label className="flex min-h-10 items-center gap-2 rounded-xl bg-secondary px-3">
          <Search className="size-4 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari negara atau kawasan"
            aria-label="Cari tujuan"
            className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted-foreground"
          />
        </label>
        {tabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Jenis tujuan"
            className="mt-2 flex gap-0.5 rounded-xl bg-secondary p-0.5"
          >
            {tabs.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`tap min-h-9 flex-1 rounded-[10px] text-[12.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  tab === id ? "bg-background shadow-sm" : "text-muted-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <nav aria-label="Daftar tujuan" className="mt-2">
          {tab === "country" || groups.length === 0 ? (
            shownCountries.length > 0 ? (
              <ul className="grid grid-cols-2 gap-x-1">
                {shownCountries.map((c) => (
                  <li key={c.code}>
                    <Link
                      to="/destination/$code"
                      params={{ code: c.code }}
                      onClick={() => onOpenChange(false)}
                      aria-current={c.code === currentCode ? "page" : undefined}
                      className={`${ROW} ${c.code === currentCode ? "bg-brand-red/10 text-brand-red" : ""}`}
                    >
                      <span aria-hidden="true">{c.flag}</span>
                      <span className="truncate">{c.nameId}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-2 py-3 text-[13px] text-muted-foreground">
                Tidak ketemu di daftar populer. Coba cari di semua negara.
              </p>
            )
          ) : shownGroups.length > 0 ? (
            <ul>
              {shownGroups.map((g) => (
                <li key={g.code}>
                  <Link
                    to="/destination/$code"
                    params={{ code: g.code }}
                    onClick={() => onOpenChange(false)}
                    aria-current={g.code === currentCode ? "page" : undefined}
                    className={`${ROW} ${g.code === currentCode ? "bg-brand-red/10 text-brand-red" : ""}`}
                  >
                    <span aria-hidden="true">{g.flag}</span>
                    <span className="min-w-0 flex-1 truncate">{g.label}</span>
                    <span className="shrink-0 text-[11.5px] font-medium text-muted-foreground">
                      {g.countryCount} negara · mulai {rupiah(g.fromPriceIdr)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 py-3 text-[13px] text-muted-foreground">Kawasan tidak ditemukan.</p>
          )}
        </nav>
        <Link
          to="/esim/finder"
          onClick={() => onOpenChange(false)}
          className="tap mt-2 flex min-h-10 items-center justify-center rounded-xl border border-border text-[13px] font-semibold"
        >
          Semua negara
        </Link>
      </SheetContent>
    </Sheet>
  );
}
