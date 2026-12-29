import { ResellerBell } from "@/components/reseller-bell";
import { errorMessage } from "@/lib/error-message";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getCustomerWallet } from "@/lib/customer-wallet.fn";
import { BackBar, Page, btnPrimary, btnSoft } from "@/components/shell";
import { ResellerStats } from "@/components/reseller-dashboard-stats";
import { CustomerAuth } from "@/components/customer-auth";
import {
  checkResellerSlug,
  createResellerOrder,
  getMyReseller,
  getResellerSales,
  getMyDomainOrders,
  quoteResellerDomain,
  requestDomainPurchase,
  requestResellerDomain,
  requestResellerWithdrawal,
  registerReseller,
  saveResellerSettings,
  searchResellerPackages,
  setResellerPrice,
} from "@/lib/reseller.fn";
import { DEFAULT_RESELLER_PRICING as PRICING, slugify } from "@/lib/reseller-wholesale";
import { rupiah } from "@/lib/pricing";

export const Route = createFileRoute("/reseller")({
  head: () => ({
    meta: [
      { title: "Reseller eSIM — Djiwa Travel" },
      {
        name: "description",
        content: "Jual eSIM dengan merek dan harga sendiri. Daftar, atur harga, dan mulai jualan.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: () => getMyReseller(),
  component: ResellerPage,
});

const card = "rounded-2xl border border-border/60 bg-card p-4";
const rowBtn =
  "tap inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-secondary px-4 text-[14px] font-semibold disabled:opacity-40";
const field =
  "min-h-11 min-w-0 w-full rounded-xl border border-border bg-background px-3 text-[14px]";
const lbl = "text-[12px] font-semibold text-muted-foreground";
const TIER_LABEL = { awal: "Awal", menengah: "Menengah", tinggi: "Tinggi" } as const;

type Pkg = Awaited<ReturnType<typeof searchResellerPackages>>["packages"][number];

function gb(bytes: number, unlimited: boolean) {
  if (unlimited) return "Unlimited";
  const v = bytes / 1024 ** 3;
  return `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10} GB`;
}

function ResellerPage() {
  const data = Route.useLoaderData();
  const router = useRouter();
  if (!data.signedIn)
    return (
      <Page>
        <BackBar title="Reseller" fallbackTo="/profile" />
        <Landing />
        <div id="mulai" className={`${card} mt-3 space-y-3 text-center`}>
          <h2 className="text-[17px] font-bold">Mulai sekarang</h2>
          <p className="text-[13px] text-muted-foreground">
            Masuk atau buat akun gratis, lalu isi nama toko. Langsung aktif tanpa menunggu
            persetujuan.
          </p>
          <CustomerAuth />
        </div>
      </Page>
    );
  if (!data.reseller) return <Signup onDone={() => router.invalidate()} />;
  if (data.reseller.status === "pending")
    return (
      <Page>
        <BackBar title="Reseller" fallbackTo="/profile" />
        <div className={`${card} mt-4 space-y-2`}>
          <p className="text-[12px] font-semibold text-amber-700">Menunggu persetujuan</p>
          <h1 className="text-[20px] font-bold">{data.reseller.name}</h1>
          <p className="text-[14px] text-muted-foreground">
            Pendaftaran Anda sedang ditinjau tim Djiwa, biasanya dalam 1×24 jam. Kami akan
            menghubungi lewat WhatsApp {data.reseller.whatsapp}.
          </p>
        </div>
      </Page>
    );
  if (data.reseller.status === "suspended")
    return (
      <Page>
        <BackBar title="Reseller" fallbackTo="/profile" />
        <div className={`${card} mt-4 space-y-2`}>
          <p className="text-[12px] font-semibold text-red-700">Ditangguhkan</p>
          <p className="text-[14px] text-muted-foreground">
            Toko Anda sedang ditangguhkan
            {data.reseller.reviewNote ? `: ${data.reseller.reviewNote}` : "."} Hubungi dukungan
            Djiwa Travel.
          </p>
        </div>
      </Page>
    );
  return (
    <Dashboard
      data={
        data as Extract<typeof data, { reseller: NonNullable<unknown> }> & {
          reseller: NonNullable<typeof data.reseller>;
        }
      }
    />
  );
}

function Signup({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ name: "", slug: "", whatsapp: "", brandColor: "#C8102E" });
  const [slugState, setSlugState] = useState<"idle" | "ok" | "taken">("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const checkSlug = async (value: string) => {
    const slug = slugify(value);
    if (slug.length < 3) return setSlugState("idle");
    const r = await checkResellerSlug({ data: { slug } } as never).catch(() => null);
    setSlugState(r?.available ? "ok" : "taken");
  };
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await registerReseller({ data: { ...form, slug: slugify(form.slug) } } as never);
      onDone();
    } catch (e) {
      setError(errorMessage(e, "Pendaftaran gagal. Coba lagi."));
    } finally {
      setBusy(false);
    }
  };
  const ready = form.name.trim().length >= 2 && slugState === "ok" && form.whatsapp && agree;
  return (
    <Page>
      <BackBar title="Daftar reseller" fallbackTo="/profile" />
      <Landing />
      <section id="mulai" className={`${card} mt-3 space-y-3`}>
        <h2 className="text-[20px] font-bold">Buat toko Anda</h2>
        <p className="text-[13px] text-muted-foreground">
          Harga grosir otomatis, toko siap pakai di djiwatravel.com/r/alamat-anda. Pesanan dibayar
          dari saldo Djiwa Pay Anda.
        </p>
        <label className="block space-y-1">
          <span className={lbl}>Nama toko</span>
          <input
            className={field}
            value={form.name}
            onChange={(e) => {
              set("name", e.target.value);
              if (!form.slug) {
                set("slug", slugify(e.target.value));
                void checkSlug(e.target.value);
              }
            }}
          />
        </label>
        <label className="block space-y-1">
          <span className={lbl}>Alamat toko</span>
          <input
            className={field}
            value={form.slug}
            onChange={(e) => {
              set("slug", slugify(e.target.value));
              void checkSlug(e.target.value);
            }}
          />
          <span
            className={`text-[12px] ${slugState === "ok" ? "text-emerald-700" : "text-muted-foreground"}`}
          >
            djiwatravel.com/r/{slugify(form.slug) || "alamat-anda"} ·{" "}
            {slugState === "ok"
              ? "tersedia"
              : slugState === "taken"
                ? "tidak tersedia"
                : "minimal 3 karakter"}
          </span>
        </label>
        <label className="block space-y-1">
          <span className={lbl}>WhatsApp (untuk pembeli menghubungi Anda)</span>
          <input
            className={field}
            inputMode="tel"
            value={form.whatsapp}
            onChange={(e) => set("whatsapp", e.target.value)}
            placeholder="0812xxxxxxx"
          />
        </label>
        <label className="flex items-center gap-3">
          <span className={lbl}>Warna toko</span>
          <input
            type="color"
            value={form.brandColor}
            onChange={(e) => set("brandColor", e.target.value)}
            className="size-11 rounded-lg border border-border"
          />
        </label>
        <label className="flex items-start gap-3 text-[12px] leading-snug">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className="mt-0.5 size-5"
          />
          <span>
            Saya setuju: pesanan dibayar dari saldo Djiwa Pay dan tidak dapat dibatalkan setelah
            dibayar, toko dapat ditangguhkan bila melanggar aturan, dan dukungan teknis eSIM
            ditangani Djiwa Travel.
          </span>
        </label>
        {error && (
          <p role="alert" className="text-[13px] text-red-700">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={!ready || busy}
          onClick={submit}
          className={`${btnPrimary} w-full disabled:opacity-50`}
        >
          {busy ? "Mengirim…" : "Kirim pendaftaran"}
        </button>
      </section>
    </Page>
  );
}

type DashData = Extract<
  Awaited<ReturnType<typeof getMyReseller>>,
  { signedIn: true; reseller: object }
>;

function Dashboard({ data }: { data: DashData }) {
  const router = useRouter();
  const navigate = useNavigate();
  const r = data.reseller as NonNullable<typeof data.reseller>;
  const [q, setQ] = useState("");
  const [packages, setPackages] = useState<Pkg[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [buying, setBuying] = useState<Pkg | null>(null);
  const [cust, setCust] = useState({ name: "", wa: "" });
  const [markup, setMarkup] = useState(r.markupPercent);
  const [deposit, setDeposit] = useState<number | null>(null);
  const [sales, setSales] = useState<Awaited<ReturnType<typeof getResellerSales>> | null>(null);
  useEffect(() => {
    getCustomerWallet({ data: { scope: "all" } } as never)
      .then((w) =>
        setDeposit(
          Number((w as { wallet?: { available_balance?: number } }).wallet?.available_balance ?? 0),
        ),
      )
      .catch(() => undefined);
    getResellerSales()
      .then(setSales)
      .catch(() => undefined);
  }, []);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://djiwatravel.com";
  const storeUrl = `${origin}/r/${r.slug}`;

  const guard = async (task: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    try {
      await task();
    } catch (e) {
      setNotice(errorMessage(e, "Terjadi kesalahan, coba lagi."));
    } finally {
      setBusy(false);
    }
  };
  const search = () =>
    guard(async () =>
      setPackages((await searchResellerPackages({ data: { q } } as never)).packages),
    );
  const savePrice = (p: Pkg, value: number) =>
    guard(async () => {
      await setResellerPrice({
        data: { packageCode: p.packageCode, sellPriceIdr: value },
      } as never);
      setPackages(
        (list) =>
          list?.map((x) =>
            x.packageCode === p.packageCode ? { ...x, sellPriceIdr: value, custom: true } : x,
          ) ?? null,
      );
      setNotice("Harga jual disimpan.");
    });
  const order = () =>
    guard(async () => {
      if (!buying) return;
      const created = await createResellerOrder({
        data: {
          packageCode: buying.packageCode,
          customerName: cust.name,
          customerWhatsapp: cust.wa,
          idempotencyKey: crypto.randomUUID(),
        },
      } as never);
      await navigate({ to: "/order/$id", params: { id: created.id } });
    });
  const saveSettings = () =>
    guard(async () => {
      await saveResellerSettings({
        data: {
          name: r.name,
          whatsapp: r.whatsapp,
          brandColor: r.brandColor,
          markupPercent: markup,
        },
      } as never);
      setNotice("Markup default disimpan.");
      await router.invalidate();
    });

  return (
    <Page>
      <BackBar title="Reseller" fallbackTo="/profile" />
      {notice && (
        <p role="status" className="mb-3 rounded-xl bg-secondary p-3 text-[13px]">
          {notice}
        </p>
      )}
      <div className="space-y-3">
        <header className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-bold leading-tight tracking-tight">
              {r.name}
            </h1>
            <p className="text-[12px] text-muted-foreground">
              <a href={storeUrl} className="underline">
                {storeUrl.replace(/^https?:\/\//, "")}
              </a>{" "}
              · <span className="font-semibold text-emerald-700">Aktif</span>
            </p>
          </div>
          <ResellerBell />
        </header>

        <div
          className={`grid gap-2.5 ${sales && (sales.available > 0 || sales.withdrawals.length > 0) ? "grid-cols-2" : "grid-cols-1"}`}
        >
          <div className="rounded-2xl bg-card p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Deposit</p>
            <p className="text-[18px] font-bold tracking-tight">
              {deposit === null ? "—" : rupiah(deposit)}
            </p>
            <p className="mb-2 text-[11px] text-muted-foreground">Dipotong tiap pesanan</p>
            <Link
              to="/reseller/isi-saldo"
              className="flex min-h-9 items-center justify-center rounded-[10px] bg-brand-red text-[13px] font-semibold text-white"
            >
              Isi saldo
            </Link>
          </div>
          {sales && (sales.available > 0 || sales.withdrawals.length > 0) && (
            <div className="rounded-2xl bg-card p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Saldo penjualan</p>
              <p className="text-[18px] font-bold tracking-tight text-emerald-700">
                {sales ? rupiah(sales.available) : "—"}
              </p>
              <p className="mb-2 text-[11px] text-muted-foreground">Bisa ditarik</p>
              <a
                href="/reseller/tarik"
                className="flex min-h-9 items-center justify-center rounded-[10px] bg-secondary text-[13px] font-semibold"
              >
                Tarik
              </a>
            </div>
          )}
        </div>

        <section className="space-y-2 rounded-2xl bg-card p-3">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-semibold">Tingkat harga grosir</p>
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-brand-red">
              {TIER_LABEL[data.tier]}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-border">
            <div
              className="h-full bg-brand-red"
              style={{
                width: `${data.nextTierAt ? Math.min(100, Math.round((data.orders30d / data.nextTierAt) * 100)) : 100}%`,
              }}
            />
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {data.orders30d} eSIM dibayar dalam 30 hari.
            {data.nextTierAt
              ? ` Capai ${data.nextTierAt} eSIM untuk naik ke tingkat berikutnya otomatis.`
              : " Anda di tingkat harga terbaik."}
          </p>
        </section>

        <ResellerStats markupPercent={r.markupPercent} />

        <p className="px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Aksi cepat
        </p>
        <nav className="grid grid-cols-2 gap-2.5">
          {(
            [
              ["#pesan", "Pesan eSIM manual"],
              ["/reseller/isi-saldo", "Isi saldo deposit"],
              ["/reseller/tarik", "Tarik saldo penjualan"],
              ["/reseller/harga", "Atur harga jual"],
              ["/reseller/domain", "Domain toko (sendiri atau beli)"],
              ["/reseller/bagikan", "Bagikan toko dan kode promo"],
              ["/reseller/mutasi", "Mutasi saldo"],
              ["/reseller/laporan", "Laporan penjualan"],
            ] as const
          ).map(([to, label]) => {
            const cls =
              "flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-card px-3 text-[13px] font-semibold leading-tight";
            return to.startsWith("#") ? (
              <a key={to} href={to} className={cls}>
                <span>{label}</span>
                <span className="text-muted-foreground" aria-hidden="true">
                  ›
                </span>
              </a>
            ) : (
              <Link key={to} to={to} className={cls}>
                <span>{label}</span>
                <span className="text-muted-foreground" aria-hidden="true">
                  ›
                </span>
              </Link>
            );
          })}
        </nav>

        <section id="pesan" className={`${card} space-y-2`}>
          <h2 className="text-[15px] font-semibold">Pesan eSIM untuk pelanggan</h2>
          <div className="flex gap-2">
            <input
              className={field}
              placeholder="Cari negara atau paket, mis. Jepang"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void search()}
            />
            <button type="button" onClick={search} disabled={busy} className={rowBtn}>
              Cari
            </button>
          </div>
          {packages && packages.length === 0 && (
            <p className="text-[13px] text-muted-foreground">Tidak ada paket yang cocok.</p>
          )}
          <ul className="space-y-2">
            {packages?.map((p) => (
              <PackageCard
                key={p.packageCode}
                p={p}
                busy={busy}
                onSave={(v) => savePrice(p, v)}
                onBuy={() => setBuying(p)}
              />
            ))}
          </ul>
        </section>

        {buying && (
          <section className={`${card} space-y-2 border-brand-red/40`} aria-label="Data pelanggan">
            <h2 className="text-[15px] font-semibold">Pesan: {buying.name}</h2>
            <p className="text-[12px] text-muted-foreground">
              Harga grosir {rupiah(buying.wholesaleIdr)} dibayar dari saldo Djiwa Pay. eSIM muncul
              di akun Anda untuk dikirim ke pelanggan.
            </p>
            <input
              className={field}
              placeholder="Nama pelanggan"
              value={cust.name}
              onChange={(e) => setCust((c) => ({ ...c, name: e.target.value }))}
            />
            <input
              className={field}
              inputMode="tel"
              placeholder="WhatsApp pelanggan"
              value={cust.wa}
              onChange={(e) => setCust((c) => ({ ...c, wa: e.target.value }))}
            />
            <div className="flex gap-2">
              <button type="button" className={`${btnSoft} flex-1`} onClick={() => setBuying(null)}>
                Batal
              </button>
              <button
                type="button"
                disabled={busy || cust.name.trim().length < 2 || !cust.wa}
                className={`${btnPrimary} flex-1 disabled:opacity-50`}
                onClick={order}
              >
                Lanjut bayar
              </button>
            </div>
          </section>
        )}

        <section id="harga" className={`${card} space-y-2`}>
          <h2 className="text-[15px] font-semibold">Markup default toko</h2>
          <p className="text-[12px] text-muted-foreground">
            Dipakai untuk paket yang harganya belum Anda atur sendiri. Selalu di dalam batas harga.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={100}
              className={`${field} w-24!`}
              value={markup}
              onChange={(e) => setMarkup(Number(e.target.value))}
              aria-label="Markup persen"
            />
            <span className="whitespace-nowrap text-[13px]">% di atas harga grosir</span>
            <button
              type="button"
              onClick={saveSettings}
              disabled={busy}
              className={`${rowBtn} ml-auto`}
            >
              Simpan
            </button>
          </div>
        </section>

        <section className={card}>
          <h2 className="text-[15px] font-semibold">Pesanan terbaru</h2>
          {data.recent.length === 0 ? (
            <p className="mt-1 text-[13px] text-muted-foreground">Belum ada pesanan.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border/60">
              {data.recent.map((o) => (
                <li
                  key={o.orderId}
                  className="flex items-center justify-between gap-2 py-2 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{o.customerName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(o.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      ·{" "}
                      {o.status === "ORDER_CREATED" || o.status === "PAYMENT_PENDING"
                        ? "Belum dibayar"
                        : "Dibayar"}
                    </p>
                  </div>
                  <Link to="/order/$id" params={{ id: o.orderId }} className="shrink-0 text-right">
                    <span className="block text-[13px] font-bold text-emerald-700">
                      +{rupiah(o.sellPriceIdr - o.wholesaleIdr)}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">Manual · Buka</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Page>
  );
}

function PackageCard({
  p,
  busy,
  onSave,
  onBuy,
}: {
  p: Pkg;
  busy: boolean;
  onSave: (v: number) => void;
  onBuy: () => void;
}) {
  const [price, setPrice] = useState(p.sellPriceIdr);
  const invalid = price < p.minSellIdr || price > p.maxSellIdr;
  return (
    <li className="rounded-xl border border-border/60 p-3 text-[13px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{p.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {gb(p.volumeBytes, p.unlimited)} · {p.durationDays} hari
          </p>
        </div>
        <p className="shrink-0 text-right text-[11px] text-muted-foreground">
          Grosir
          <br />
          <b className="text-[13px] text-foreground">{rupiah(p.wholesaleIdr)}</b>
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          type="number"
          step={500}
          aria-label="Harga jual"
          className={`${field} w-32!`}
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
        <button
          type="button"
          disabled={busy || invalid || price === p.sellPriceIdr}
          onClick={() => onSave(price)}
          className={rowBtn}
        >
          Simpan
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onBuy}
          className={`${btnPrimary} ml-auto h-11 px-4 text-[14px]`}
        >
          Pesan
        </button>
      </div>
      <p className={`mt-1 text-[11px] ${invalid ? "text-red-700" : "text-muted-foreground"}`}>
        Batas {rupiah(p.minSellIdr)}–{rupiah(p.maxSellIdr)} · untung{" "}
        {rupiah(price - p.wholesaleIdr)}
      </p>
    </li>
  );
}

export function SalesCard() {
  const [sales, setSales] = useState<Awaited<ReturnType<typeof getResellerSales>> | null>(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    amountIdr: 50000,
    bankName: "",
    accountNumber: "",
    accountHolder: "",
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () =>
    getResellerSales()
      .then(setSales)
      .catch(() => undefined);
  useState(() => void load());
  const submit = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await requestResellerWithdrawal({ data: f } as never);
      setOpen(false);
      setMsg("Permintaan penarikan dikirim, menunggu Admin.");
      await load();
    } catch (e) {
      setMsg(errorMessage(e, "Gagal mengajukan penarikan."));
    } finally {
      setBusy(false);
    }
  };
  if (!sales) return null;
  return (
    <section className={`${card} space-y-2`}>
      <h2 className="text-[15px] font-semibold">Saldo penjualan toko</h2>
      <p className="text-[22px] font-bold">{rupiah(sales.available)}</p>
      <p className="text-[12px] text-muted-foreground">
        Dari penjualan toko online yang sudah dibayar pelanggan. Bisa ditarik, minimal{" "}
        {rupiah(sales.minWithdrawIdr)}. Deposit (saldo Djiwa Pay) tidak bisa ditarik.
      </p>
      {msg && (
        <p role="status" className="text-[13px]">
          {msg}
        </p>
      )}
      {open ? (
        <div className="space-y-2">
          <input
            type="number"
            className={field}
            value={f.amountIdr}
            onChange={(e) => setF({ ...f, amountIdr: Number(e.target.value) })}
            aria-label="Jumlah"
          />
          <input
            className={field}
            placeholder="Nama bank"
            value={f.bankName}
            onChange={(e) => setF({ ...f, bankName: e.target.value })}
          />
          <input
            className={field}
            inputMode="numeric"
            placeholder="Nomor rekening"
            value={f.accountNumber}
            onChange={(e) => setF({ ...f, accountNumber: e.target.value })}
          />
          <input
            className={field}
            placeholder="Nama pemilik rekening"
            value={f.accountHolder}
            onChange={(e) => setF({ ...f, accountHolder: e.target.value })}
          />
          <button type="button" disabled={busy} onClick={submit} className={`${btnPrimary} w-full`}>
            Ajukan penarikan
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={sales.available < sales.minWithdrawIdr}
          onClick={() => setOpen(true)}
          className={`${btnSoft} w-full disabled:opacity-50`}
        >
          Tarik saldo
        </button>
      )}
      {sales.withdrawals.length > 0 && (
        <ul className="divide-y divide-border/60 text-[12px]">
          {sales.withdrawals.map((w) => (
            <li key={w.id} className="flex justify-between py-1.5">
              <span>
                {rupiah(w.amountIdr)} · {w.bankName}
              </span>
              <span>
                {w.status === "pending"
                  ? "Menunggu"
                  : w.status === "paid"
                    ? "Dibayar"
                    : `Ditolak${w.note ? `: ${w.note}` : ""}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function DomainCard({ current, status }: { current: string | null; status: string }) {
  const [domain, setDomain] = useState(current ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await requestResellerDomain({ data: { domain } } as never);
      setMsg(
        `Terkirim. Arahkan A record domain ke ${r.ip}. Admin akan memverifikasi dan memasang sertifikat HTTPS.`,
      );
    } catch (e) {
      setMsg(errorMessage(e, "Gagal."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={`${card} space-y-2`}>
      <h2 className="text-[15px] font-semibold">Domain sendiri</h2>
      <p className="text-[12px] text-muted-foreground">
        Status:{" "}
        {status === "verified"
          ? "aktif"
          : status === "pending"
            ? "menunggu verifikasi"
            : "belum ada"}
        . Domain yang Anda miliki bisa menampilkan toko ini.
      </p>
      <div className="flex gap-2">
        <input
          className={field}
          placeholder="tokoanda.com"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
        />
        <button
          type="button"
          disabled={busy || domain.length < 4}
          onClick={submit}
          className={rowBtn}
        >
          Ajukan
        </button>
      </div>
      {msg && (
        <p role="status" className="text-[12px]">
          {msg}
        </p>
      )}
      <BuyDomain />
    </section>
  );
}

function BuyDomain() {
  const [name, setName] = useState("");
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof quoteResellerDomain>> | null>(null);
  const [orders, setOrders] = useState<Awaited<ReturnType<typeof getMyDomainOrders>> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () =>
    getMyDomainOrders()
      .then(setOrders)
      .catch(() => undefined);
  useEffect(() => void load(), []);
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await task();
    } catch (e) {
      setMsg(errorMessage(e, "Gagal."));
    } finally {
      setBusy(false);
    }
  };
  if (orders && !orders.configured && orders.orders.length === 0) return null;
  const label = {
    requested: "Dibayar, menunggu pembelian",
    purchased: "Dibeli",
    failed: "Gagal",
    cancelled: "Dibatalkan",
  } as Record<string, string>;
  return (
    <div className="space-y-2 border-t border-border/60 pt-3">
      <h3 className="text-[13px] font-semibold">Beli domain lewat kami</h3>
      <p className="text-[12px] text-muted-foreground">
        Cari nama domain baru. Harga sudah termasuk biaya pendaftaran 1 tahun; DNS diatur otomatis.
      </p>
      <div className="flex gap-2">
        <input
          className={field}
          placeholder="tokoanda.web.id"
          value={name}
          onChange={(e) => {
            setName(e.target.value.toLowerCase());
            setQuote(null);
          }}
        />
        <button
          type="button"
          disabled={busy || name.length < 4}
          className={rowBtn}
          onClick={() =>
            run(async () =>
              setQuote(await quoteResellerDomain({ data: { domain: name } } as never)),
            )
          }
        >
          Cek
        </button>
      </div>
      {quote && quote.configured && (
        <div className="rounded-xl bg-secondary p-3 text-[13px]">
          {quote.available && quote.priceIdr ? (
            <>
              <p>
                <b>{quote.domain}</b> tersedia: <b>{rupiah(quote.priceIdr)}</b> / tahun.
              </p>
              <button
                type="button"
                disabled={busy}
                className={`${btnPrimary} mt-2 w-full`}
                onClick={() =>
                  run(async () => {
                    const res = await requestDomainPurchase({
                      data: { domain: quote.domain },
                    } as never);
                    setMsg(
                      res.purchased
                        ? "Domain dibeli dan dibayar dari deposit. DNS diatur otomatis dan HTTPS aktif dalam beberapa menit."
                        : "Pembayaran dari deposit berhasil. Pembelian domain sedang diproses Admin; jika dibatalkan, dana kembali ke deposit.",
                    );
                    setQuote(null);
                    setName("");
                    await load();
                  })
                }
              >
                Beli dengan saldo deposit
              </button>
            </>
          ) : (
            <p>{quote.reason ?? "Domain tidak tersedia."}</p>
          )}
        </div>
      )}
      {quote && !quote.configured && (
        <p className="text-[12px]">Pembelian domain belum diaktifkan.</p>
      )}
      {msg && (
        <p role="status" className="text-[12px]">
          {msg}
        </p>
      )}
      {orders?.orders.map((o) => (
        <p key={o.id} className="text-[12px] text-muted-foreground">
          {o.domain} · {rupiah(o.priceIdr)} · {label[o.status] ?? o.status}
          {o.note ? ` · ${o.note}` : ""}
        </p>
      ))}
    </div>
  );
}

function Landing() {
  const tiers = [
    ["Awal", "mulai", PRICING.tiers.awal],
    ["Menengah", `${PRICING.volume.menengah}+ eSIM / 30 hari`, PRICING.tiers.menengah],
    ["Tinggi", `${PRICING.volume.tinggi}+ eSIM / 30 hari`, PRICING.tiers.tinggi],
  ] as const;
  const steps = [
    ["Daftar", "Pilih nama dan alamat toko. Toko langsung aktif."],
    [
      "Isi saldo",
      `Deposit mulai ${rupiah(PRICING.minTopupIdr)} lewat QRIS. Dipotong tiap pesanan toko atau manual.`,
    ],
    ["Atur harga", "Tentukan harga jual sendiri atau pakai markup massal."],
    [
      "Jualan",
      "Bagikan tautan toko. Pelanggan memesan, eSIM terkirim otomatis dan deposit Anda terpotong harga grosir.",
    ],
  ];
  const perks = [
    "Ribuan paket eSIM ke ratusan negara, termasuk regional",
    "Merek dan warna toko Anda sendiri",
    "Domain sendiri atau beli lewat kami",
    "Kode promo, laporan, dan tarik untung ke rekening",
  ];
  return (
    <div className="space-y-3">
      <section className="space-y-3 rounded-2xl bg-brand-red p-4 text-white">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-85">
          Untuk penjual eSIM
        </p>
        <h1 className="text-[24px] font-bold leading-tight tracking-tight">
          Jual eSIM dengan merek dan harga Anda sendiri.
        </h1>
        <p className="text-[13px] leading-snug opacity-95">
          Daftar, atur harga jual, lalu bagikan tautan toko. eSIM diterbitkan otomatis dari katalog
          Djiwa Travel, tanpa stok dan tanpa modal besar.
        </p>
        <a
          href="#mulai"
          className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 text-[14px] font-semibold text-brand-red"
        >
          Buat toko sekarang
        </a>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="text-[15px] font-semibold">Harga grosir bertingkat</h2>
        <p className="text-[12px] text-muted-foreground">
          Makin banyak terjual, makin murah harga grosirnya (pengali dari biaya provider).
        </p>
        <div className="grid grid-cols-3 gap-2">
          {tiers.map(([name, note, mult]) => (
            <div key={name} className="rounded-xl bg-secondary p-2.5 text-center">
              <p className="text-[11px] text-muted-foreground">{name}</p>
              <p className="text-[18px] font-bold">×{String(mult).replace(".", ",")}</p>
              <p className="text-[10px] leading-tight text-muted-foreground">{note}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Harga jual bebas Anda tentukan dalam batas wajar. Selisihnya adalah untung Anda.
        </p>
      </section>

      <section className={`${card} space-y-2.5`}>
        <h2 className="text-[15px] font-semibold">Cara kerja</h2>
        <ol className="space-y-2.5">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-red-50 text-[13px] font-bold text-brand-red">
                {i + 1}
              </span>
              <div>
                <p className="text-[14px] font-semibold">{t}</p>
                <p className="text-[12px] text-muted-foreground">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="text-[15px] font-semibold">Yang Anda dapat</h2>
        <ul className="space-y-1.5 text-[13px]">
          {perks.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="text-emerald-700" aria-hidden="true">
                ✓
              </span>
              {p}
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="text-[15px] font-semibold">Pertanyaan umum</h2>
        {(
          [
            [
              "Apakah perlu modal?",
              `Tidak ada biaya daftar. Pesanan manual memakai deposit mulai ${rupiah(PRICING.minTopupIdr)}; pesanan toko juga memotong deposit, dan pelanggan membayar langsung ke Anda.`,
            ],
            [
              "Kapan untung bisa ditarik?",
              "Untung dari toko masuk ke Saldo penjualan. Bisa ditarik ke rekening bank, minimal Rp50.000, diproses Admin.",
            ],
            [
              "Apakah deposit bisa ditarik?",
              "Tidak. Deposit hanya untuk membayar pesanan eSIM dan domain.",
            ],
          ] as const
        ).map(([q, a]) => (
          <details key={q} className="border-b border-border/50 pb-2 last:border-b-0">
            <summary className="min-h-9 cursor-pointer text-[13px] font-semibold">{q}</summary>
            <p className="pt-1 text-[12px] text-muted-foreground">{a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
