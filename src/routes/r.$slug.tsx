import { errorMessage } from "@/lib/error-message";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { saveGuestAccess } from "@/lib/orders";
import { checkStorePromo, createStoreOrder, getPublicStore } from "@/lib/reseller.fn";
import { rupiah } from "@/lib/pricing";

const flag = (code: string) =>
  code.length === 2
    ? String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)))
    : "🌐";

const DAYS = [
  ["", "Semua durasi"],
  ["short", "1–3 hari"],
  ["week", "4–10 hari"],
  ["two", "11–20 hari"],
  ["month", "21+ hari"],
] as const;
const DATA = [
  ["", "Semua kuota"],
  ["small", "≤ 1,5 GB"],
  ["mid", "2–6 GB"],
  ["big", "> 6 GB"],
  ["unlimited", "Unlimited"],
] as const;
const SORTS = [
  ["price", "Termurah"],
  ["data", "Kuota terbesar"],
  ["days", "Masa aktif terlama"],
] as const;
const pick = <T extends string>(v: unknown, opts: readonly (readonly [T, string])[], d: T): T =>
  opts.some(([k]) => k === v) ? (v as T) : d;

export const Route = createFileRoute("/r/$slug")({
  validateSearch: (s: Record<string, unknown>) => ({
    scope: typeof s["scope"] === "string" ? s["scope"].toUpperCase().slice(0, 8) : "JP",
    days: pick(s["days"], DAYS, ""),
    data: pick(s["data"], DATA, ""),
    sort: pick(s["sort"], SORTS, "price"),
    q: typeof s["q"] === "string" ? s["q"].slice(0, 60) : "",
    limit: Math.min(120, Math.max(24, Number(s["limit"]) || 24)),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const store = await getPublicStore({ data: { slug: params.slug, ...deps } } as never);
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
  const { store, packages, facets, total } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [picker, setPicker] = useState(false);
  const [countryQ, setCountryQ] = useState("");
  const [buying, setBuying] = useState<string | null>(null);
  const [q, setQ] = useState(search.q);
  const go = (patch: Partial<typeof search>) =>
    navigate({ search: (prev: typeof search) => ({ ...prev, limit: 24, ...patch }) });
  const [promo, setPromo] = useState("");
  const [promoOff, setPromoOff] = useState<number | null>(null);
  const [form, setForm] = useState({ email: "", whatsapp: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{
    orderId: string;
    amountIdr: number;
    sellerWhatsapp: string;
  } | null>(null);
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
      saveGuestAccess(r.orderId, r.accessToken);
      setDone({ orderId: r.orderId, amountIdr: r.amountIdr, sellerWhatsapp: r.sellerWhatsapp });
    } catch (e) {
      setError(errorMessage(e, "Pesanan gagal. Coba lagi."));
      setBusy(false);
    }
  };
  const wa = store.whatsapp.replace(/^0/, "62").replace(/[^0-9]/g, "");
  const chosen = packages.find((p) => p.packageCode === buying) ?? null;
  const list = packages;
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
          <li>✓ Langsung dikirim</li>
          <li>✓ Tanpa roaming mahal</li>
        </ul>
      </header>
      <div className="sticky top-0 z-10 -mt-3 space-y-2 rounded-t-2xl bg-secondary/40 px-4 pb-2 pt-3 backdrop-blur">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void go({ q: q.trim() });
          }}
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari paket, mis. Jepang 5 GB"
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3.5 text-[14px]"
          />
        </form>
        <nav aria-label="Tujuan" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {(
            [
              ["", "🌍 Semua"],
              ...facets.groups.map((g) => [`R:${g.code}`, `${g.flag} ${g.label}`] as const),
              ...facets.popular.map(
                (c) =>
                  [
                    c,
                    `${flag(c)} ${facets.countries.find((x) => x.code === c)?.name ?? c}`,
                  ] as const,
              ),
            ] as (readonly [string, string])[]
          ).map(([code, label]) => (
            <button
              key={code || "all"}
              type="button"
              onClick={() => void go({ scope: code })}
              className={`min-h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold ${search.scope === code ? "border-transparent text-white" : "border-border bg-background"}`}
              style={search.scope === code ? { backgroundColor: brand } : undefined}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPicker(true)}
            className="min-h-9 shrink-0 rounded-full border border-dashed border-border bg-background px-3.5 text-[13px] font-semibold"
          >
            Negara lain ▾
          </button>
        </nav>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["days", DAYS],
              ["data", DATA],
              ["sort", SORTS],
            ] as const
          ).map(([key, opts]) => (
            <select
              key={key}
              aria-label={key}
              value={search[key]}
              onChange={(e) => void go({ [key]: e.target.value } as never)}
              className="min-h-10 min-w-0 rounded-xl border border-border bg-background px-2 text-[12px] font-medium"
            >
              {opts.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">{total} paket ditemukan</p>
      </div>
      <ul className="flex-1 space-y-2.5 px-4 pb-6 pt-1">
        {list.length === 0 && (
          <li className="rounded-2xl bg-background p-4 text-center text-[14px] text-muted-foreground">
            Tidak ada paket yang cocok. Coba ubah filter.
          </li>
        )}
        {list.map((p) => (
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
              {p.regional && <span className="rounded-md bg-secondary px-2 py-0.5">Regional</span>}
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
        {total > list.length && (
          <li>
            <button
              type="button"
              onClick={() =>
                navigate({ search: (prev: typeof search) => ({ ...prev, limit: prev.limit + 24 }) })
              }
              className="min-h-11 w-full rounded-xl border border-border bg-background text-[14px] font-semibold"
            >
              Lihat lebih banyak ({total - list.length} lagi)
            </button>
          </li>
        )}
      </ul>
      <footer className="border-t border-border/60 bg-background px-4 py-4 text-[12px] text-muted-foreground">
        <p>
          Pembayaran langsung ke penjual. Butuh bantuan?{" "}
          <a className="font-semibold underline" href={`https://wa.me/${wa}`}>
            WhatsApp {store.name}
          </a>
        </p>
        <p className="mt-1">eSIM diterbitkan oleh Djiwa Travel.</p>
      </footer>

      {picker && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/40"
          onClick={() => setPicker(false)}
        >
          <div
            role="dialog"
            aria-label="Pilih negara"
            className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-3xl bg-background p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <input
              autoFocus
              value={countryQ}
              onChange={(e) => setCountryQ(e.target.value)}
              placeholder="Cari negara"
              className="min-h-11 w-full rounded-xl border border-border px-3.5 text-[15px]"
            />
            <ul className="mt-2 flex-1 overflow-y-auto">
              {facets.countries
                .filter((c) => c.name.toLowerCase().includes(countryQ.trim().toLowerCase()))
                .map((c) => (
                  <li key={c.code}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-border/50 text-left text-[15px]"
                      onClick={() => {
                        setPicker(false);
                        setCountryQ("");
                        void go({ scope: c.code });
                      }}
                    >
                      <span>
                        {flag(c.code)} {c.name}
                      </span>
                      <span className="text-[12px] text-muted-foreground">{c.count} paket</span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40">
          <div
            role="dialog"
            aria-label="Pesanan berhasil"
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-background p-4 pb-6"
          >
            <p className="text-[17px] font-bold">Pesanan diterima</p>
            <p className="text-[13px] text-muted-foreground">
              eSIM sedang disiapkan dan dikirim ke email Anda. Selesaikan pembayaran{" "}
              <b>{rupiah(done.amountIdr)}</b> langsung ke penjual.
            </p>
            <a
              href={`https://wa.me/${done.sellerWhatsapp.replace(/^0/, "62").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                `Halo, saya sudah memesan eSIM di toko ${store.name}. Saya mau bayar ${rupiah(done.amountIdr)}. Kode pesanan: ${done.orderId.slice(0, 8).toUpperCase()}`,
              )}`}
              className="block min-h-12 w-full rounded-xl py-3 text-center text-[15px] font-semibold text-white"
              style={{ backgroundColor: brand }}
            >
              Bayar lewat WhatsApp penjual
            </a>
            <a
              href={`/receipt/${done.orderId}`}
              className="block w-full rounded-xl bg-muted py-3 text-center text-[14px] font-semibold"
            >
              Lihat eSIM saya
            </a>
          </div>
        </div>
      )}

      {chosen && !done && (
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
              {busy ? "Memproses…" : `Pesan sekarang ${rupiah(chosen.priceIdr)}`}
            </button>
            <p className="text-center text-[11px] text-muted-foreground">
              eSIM langsung dikirim ke email Anda. Pembayaran dilakukan langsung ke penjual lewat
              WhatsApp setelah memesan.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
