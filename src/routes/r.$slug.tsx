import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { checkStorePromo, createStoreOrder, getPublicStore } from "@/lib/reseller.fn";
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
    country: typeof s["country"] === "string" ? s["country"].toUpperCase().slice(0, 3) : "",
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
  const [buying, setBuying] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [promo, setPromo] = useState("");
  const [promoOff, setPromoOff] = useState<number | null>(null);
  const [form, setForm] = useState({ email: "", whatsapp: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [key] = useState(() => crypto.randomUUID());
  const checkout = async (packageCode: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await createStoreOrder({
        data: {
          slug: store.slug,
          packageCode,
          ...form,
          idempotencyKey: key,
          promoCode: promoOff ? promo : undefined,
        },
      } as never);
      window.location.href = r.paymentUrl;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pesanan gagal. Coba lagi.");
      setBusy(false);
    }
  };
  const country = search.country || "JP";
  const wa = store.whatsapp.replace(/^0/, "62").replace(/[^0-9]/g, "");
  const chosen = packages.find((p) => p.packageCode === buying) ?? null;
  const needle = q.trim().toLowerCase();
  const list = needle ? packages.filter((p) => p.name.toLowerCase().includes(needle)) : packages;
  const cheapest = packages.length ? Math.min(...packages.map((p) => p.priceIdr)) : 0;
  const brand = store.brandColor;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-secondary/40">
      <header className="px-4 pb-6 pt-7 text-white" style={{ backgroundColor: brand }}>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-85">
          eSIM untuk traveler
        </p>
        <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight">{store.name}</h1>
        <p className="mt-1 text-[13px] opacity-90">
          Aktif otomatis di tujuan, tanpa ganti kartu SIM.
        </p>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-medium opacity-95">
          <li>✓ Dikirim ke email</li>
          <li>✓ Bayar QRIS</li>
          <li>✓ Tanpa roaming mahal</li>
        </ul>
      </header>
      <div className="sticky top-0 z-10 -mt-3 space-y-2 rounded-t-2xl bg-secondary/40 px-4 pb-2 pt-3 backdrop-blur">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari paket, mis. 5 GB atau 30 hari"
          className="min-h-11 w-full rounded-xl border border-border bg-background px-3.5 text-[14px]"
        />
        <nav aria-label="Negara" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {COUNTRIES.map(([code, label]) => {
            const active = code ? code === country : false;
            return (
              <button
                key={code || "all"}
                type="button"
                onClick={() => navigate({ search: { country: code || "JP" } })}
                className={`min-h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold ${active ? "border-transparent text-white" : "border-border bg-background"}`}
                style={active ? { backgroundColor: brand } : undefined}
              >
                {label}
              </button>
            );
          })}
        </nav>
      </div>
      <ul className="flex-1 space-y-2.5 px-4 pb-6 pt-1">
        {list.length === 0 && (
          <li className="rounded-2xl bg-background p-4 text-center text-[14px] text-muted-foreground">
            {needle ? "Tidak ada paket yang cocok." : "Belum ada paket untuk negara ini."}
          </li>
        )}
        {list.slice(0, shown).map((p) => (
          <li
            key={p.packageCode}
            className="rounded-2xl border border-border/60 bg-background p-3.5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-[15px] font-semibold leading-snug">{p.name}</p>
              {p.priceIdr === cheapest && (
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Termurah
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[12px] text-muted-foreground">
              <span className="rounded-md bg-secondary px-2 py-0.5">
                {gb(p.volumeBytes, p.unlimited)}
              </span>
              <span className="rounded-md bg-secondary px-2 py-0.5">{p.durationDays} hari</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[18px] font-bold tracking-tight">{rupiah(p.priceIdr)}</p>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setBuying(p.packageCode);
                }}
                className="inline-flex min-h-11 items-center rounded-xl px-6 text-[14px] font-semibold text-white"
                style={{ backgroundColor: brand }}
              >
                Beli
              </button>
            </div>
          </li>
        ))}
        {list.length > shown && (
          <li>
            <button
              type="button"
              onClick={() => setShown((n) => n + 12)}
              className="min-h-11 w-full rounded-xl border border-border bg-background text-[14px] font-semibold"
            >
              Lihat lebih banyak
            </button>
          </li>
        )}
      </ul>
      <footer className="border-t border-border/60 bg-background px-4 py-4 text-[12px] text-muted-foreground">
        <p>
          Bayar aman dengan QRIS. Butuh bantuan?{" "}
          <a className="font-semibold underline" href={`https://wa.me/${wa}`}>
            WhatsApp {store.name}
          </a>
        </p>
        <p className="mt-1">eSIM diterbitkan oleh Djiwa Travel.</p>
      </footer>

      {chosen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40"
          onClick={() => setBuying(null)}
        >
          <div
            role="dialog"
            aria-label="Pembayaran"
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-background p-4 pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-border" />
            <div>
              <p className="text-[12px] text-muted-foreground">Kamu membeli</p>
              <p className="text-[16px] font-semibold leading-snug">{chosen.name}</p>
              <p className="text-[12px] text-muted-foreground">
                {gb(chosen.volumeBytes, chosen.unlimited)} · {chosen.durationDays} hari
              </p>
            </div>
            <input
              className="min-h-12 w-full rounded-xl border border-border px-3.5 text-[15px]"
              type="email"
              autoComplete="email"
              placeholder="Email (eSIM dikirim ke sini)"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <input
              className="min-h-12 w-full rounded-xl border border-border px-3.5 text-[15px]"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Nomor WhatsApp"
              value={form.whatsapp}
              onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
            />
            <div className="flex gap-2">
              <input
                className="min-h-12 min-w-0 flex-1 rounded-xl border border-border px-3.5 text-[15px] uppercase"
                placeholder="Kode promo (opsional)"
                value={promo}
                onChange={(e) => {
                  setPromo(e.target.value.toUpperCase());
                  setPromoOff(null);
                }}
              />
              <button
                type="button"
                disabled={!promo}
                className="min-h-12 rounded-xl border border-border px-4 text-[14px] font-semibold disabled:opacity-50"
                onClick={async () => {
                  setError(null);
                  const r = await checkStorePromo({
                    data: { slug: store.slug, code: promo },
                  } as never);
                  if (r.offIdr) setPromoOff(r.offIdr);
                  else setError("Kode promo tidak ditemukan.");
                }}
              >
                Pakai
              </button>
            </div>
            {promoOff && (
              <p className="text-[12px] text-emerald-700">
                Kode dipakai: potongan hingga {rupiah(promoOff)} (dihitung saat bayar).
              </p>
            )}
            {error && (
              <p role="alert" className="text-[13px] text-red-700">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={busy || !form.email || !form.whatsapp}
              onClick={() => checkout(chosen.packageCode)}
              className="min-h-12 w-full rounded-xl text-[15px] font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: brand }}
            >
              {busy ? "Memproses…" : `Bayar ${rupiah(chosen.priceIdr)} dengan QRIS`}
            </button>
            <p className="text-center text-[11px] text-muted-foreground">
              eSIM dikirim otomatis setelah pembayaran terkonfirmasi.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
