import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { getPublicStore } from "@/lib/reseller.fn";
import { rupiah } from "@/lib/pricing";

const COUNTRIES = [
  ["", "Semua"],
  ["JP", "Jepang"],
  ["KR", "Korea"],
  ["TH", "Thailand"],
  ["SG", "Singapura"],
  ["MY", "Malaysia"],
  ["CN", "China"],
  ["SA", "Arab Saudi"],
  ["AU", "Australia"],
] as const;

export const Route = createFileRoute("/r/$slug")({
  validateSearch: (s: Record<string, unknown>) => ({
    country: typeof s.country === "string" ? s.country.toUpperCase().slice(0, 3) : "",
  }),
  loaderDeps: ({ search }) => ({ country: search.country }),
  loader: async ({ params, deps }) => {
    const store = await getPublicStore({
      data: { slug: params.slug, country: deps.country || "JP" },
    } as never);
    if (!store) throw notFound();
    return store;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.store.name ?? "Toko eSIM"} — eSIM traveler` },
      {
        name: "description",
        content: "Beli eSIM traveler untuk data internet di luar negeri. Aktif otomatis di tujuan.",
      },
    ],
  }),
  notFoundComponent: () => (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1 className="text-[20px] font-bold">Toko tidak ditemukan</h1>
      <p className="mt-2 text-[14px] text-muted-foreground">
        Alamat toko salah atau toko sedang tidak aktif.
      </p>
    </main>
  ),
  component: StorePage,
});

function gb(bytes: number, unlimited: boolean) {
  if (unlimited) return "Unlimited";
  const v = bytes / 1024 ** 3;
  return `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10} GB`;
}

function StorePage() {
  const { store, packages } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [shown, setShown] = useState(12);
  const country = search.country || "JP";
  const wa = store.whatsapp.replace(/^0/, "62").replace(/[^0-9]/g, "");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-background">
      <header className="px-4 pb-4 pt-6 text-white" style={{ backgroundColor: store.brandColor }}>
        <p className="text-[11px] font-semibold uppercase tracking-wide opacity-90">
          eSIM untuk traveler
        </p>
        <h1 className="text-[22px] font-bold leading-tight">{store.name}</h1>
        <p className="text-[12px] opacity-95">Aktif otomatis di tujuan, tanpa ganti kartu SIM.</p>
      </header>
      <nav aria-label="Negara" className="flex gap-2 overflow-x-auto px-4 py-3">
        {COUNTRIES.map(([code, label]) => {
          const active = code ? code === country : false;
          return (
            <button
              key={code || "all"}
              type="button"
              onClick={() => navigate({ search: { country: code || "JP" } })}
              className={`min-h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold ${active ? "border-transparent text-white" : "border-border"}`}
              style={active ? { backgroundColor: store.brandColor } : undefined}
            >
              {label}
            </button>
          );
        }).filter((_, i) => i !== 0)}
      </nav>
      <ul className="flex-1 space-y-2 px-4 pb-4">
        {packages.length === 0 && (
          <li className="text-[14px] text-muted-foreground">Belum ada paket untuk negara ini.</li>
        )}
        {packages.slice(0, shown).map((p) => (
          <li
            key={p.packageCode}
            className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-3"
          >
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-snug">{p.name}</p>
              <p className="text-[12px] text-muted-foreground">
                {gb(p.volumeBytes, p.unlimited)} · {p.durationDays} hari
              </p>
              <p className="mt-1 text-[16px] font-bold">{rupiah(p.priceIdr)}</p>
            </div>
            <a
              href={`https://wa.me/${wa}?text=${encodeURIComponent(`Halo ${store.name}, saya mau pesan eSIM: ${p.name} (${rupiah(p.priceIdr)})`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl px-4 text-[14px] font-semibold text-white"
              style={{ backgroundColor: store.brandColor }}
            >
              Pesan
            </a>
          </li>
        ))}
        {packages.length > shown && (
          <li>
            <button
              type="button"
              onClick={() => setShown((n) => n + 12)}
              className="min-h-11 w-full rounded-xl border border-border text-[14px] font-semibold"
            >
              Tampilkan lebih banyak
            </button>
          </li>
        )}
      </ul>
      <footer className="border-t border-border/60 px-4 py-3 text-[12px] text-muted-foreground">
        <p>Pesan lewat WhatsApp penjual. Pembayaran langsung ke {store.name}.</p>
        <p>eSIM diterbitkan oleh Djiwa Travel.</p>
      </footer>
    </main>
  );
}
