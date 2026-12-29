import { errorMessage } from "@/lib/error-message";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { BackBar, Page } from "@/components/shell";
import {
  createResellerPromo,
  getMyReseller,
  getResellerPromos,
  toggleResellerPromo,
} from "@/lib/reseller.fn";
import { rupiah } from "@/lib/pricing";

export const Route = createFileRoute("/reseller_/bagikan")({
  head: () => ({
    meta: [{ title: "Bagikan toko — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  loader: async () => ({
    me: await getMyReseller().catch(() => ({ reseller: null })),
    promos: await getResellerPromos().catch(() => ({ minMarginIdr: 5000, promos: [] })),
  }),
  component: SharePage,
});

function SharePage() {
  const { me, promos } = Route.useLoaderData();
  const router = useRouter();
  const r = (
    me as {
      reseller?: {
        name: string;
        slug: string;
        customDomain: string | null;
        customDomainStatus: string;
      } | null;
    }
  ).reseller;
  const [code, setCode] = useState("");
  const [off, setOff] = useState(10000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!r)
    return (
      <Page>
        <BackBar title="Bagikan toko" fallbackTo="/reseller" />
      </Page>
    );
  const host =
    r.customDomain && r.customDomainStatus === "verified"
      ? `https://${r.customDomain}`
      : `${typeof window !== "undefined" ? window.location.origin : "https://djiwatravel.com"}/r/${r.slug}`;
  const text = `eSIM traveler murah dan aktif otomatis di tujuan. Beli di ${host}`;
  const run = async (task: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await task();
      setMsg(ok);
      await router.invalidate();
    } catch (e) {
      setMsg(errorMessage(e, "Gagal."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page>
      <BackBar title="Bagikan toko" fallbackTo="/reseller" />
      <p className="mb-3 text-[12px] text-muted-foreground">Tautan, kode QR, dan kode promo.</p>
      {msg && (
        <p role="status" className="mb-3 rounded-xl bg-secondary p-3 text-[13px]">
          {msg}
        </p>
      )}
      <div className="space-y-3">
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-[14px] font-semibold">
              {host.replace(/^https?:\/\//, "")}
            </p>
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-xl border border-border px-4 text-[13px] font-semibold"
              onClick={() =>
                navigator.clipboard.writeText(host).then(() => setMsg("Tautan disalin."))
              }
            >
              Salin
            </button>
          </div>
          <div className="flex justify-center rounded-xl bg-white p-4">
            <QRCodeSVG value={host} size={176} level="M" />
          </div>
          <div className="flex gap-2">
            <a
              className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-emerald-600 text-[13px] font-semibold text-white"
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noreferrer"
            >
              Bagikan ke WhatsApp
            </a>
            {typeof navigator !== "undefined" && "share" in navigator && (
              <button
                type="button"
                className="min-h-11 flex-1 rounded-xl border border-border text-[13px] font-semibold"
                onClick={() =>
                  void navigator.share({ title: r.name, text, url: host }).catch(() => undefined)
                }
              >
                Bagikan lainnya
              </button>
            )}
          </div>
        </section>

        <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Kode promo
        </h2>
        <ul className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card">
          {promos.promos.length === 0 && (
            <li className="p-3 text-[13px] text-muted-foreground">Belum ada kode promo.</li>
          )}
          {promos.promos.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div>
                <p className="text-[14px] font-bold tracking-wide">{p.code}</p>
                <p className="text-[11px] text-muted-foreground">
                  Potongan {rupiah(p.offIdr)} · dipakai {p.used}×
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(
                    () => toggleResellerPromo({ data: { id: p.id, active: !p.active } } as never),
                    p.active ? "Kode dinonaktifkan." : "Kode diaktifkan.",
                  )
                }
                className={`min-h-9 rounded-full px-3 text-[12px] font-semibold ${p.active ? "bg-emerald-100 text-emerald-800" : "bg-secondary text-muted-foreground"}`}
              >
                {p.active ? "Aktif" : "Nonaktif"}
              </button>
            </li>
          ))}
        </ul>

        <section className="space-y-2 rounded-2xl border border-border/60 bg-card p-3">
          <h3 className="text-[13px] font-semibold">Buat kode baru</h3>
          <input
            aria-label="Kode"
            value={code}
            onChange={(e) =>
              setCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .slice(0, 16),
              )
            }
            placeholder="mis. HEMAT10"
            className="min-h-11 w-full rounded-xl border border-border px-3 text-[15px] uppercase"
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] text-muted-foreground">Potongan per pesanan</p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Kurangi"
                className="h-11 w-11 rounded-xl border border-border text-[18px]"
                onClick={() => setOff((v) => Math.max(2500, v - 2500))}
              >
                −
              </button>
              <span className="min-w-[84px] text-center text-[15px] font-bold">{rupiah(off)}</span>
              <button
                type="button"
                aria-label="Tambah"
                className="h-11 w-11 rounded-xl border border-border text-[18px]"
                onClick={() => setOff((v) => Math.min(15000, v + 2500))}
              >
                +
              </button>
            </div>
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Maksimal Rp15.000. Potongan hanya diambil dari untung Anda dan harus menyisakan untung
            minimal {rupiah(promos.minMarginIdr)} per eSIM; kalau tidak cukup, kode ditolak untuk
            paket itu.
          </p>
          <button
            type="button"
            disabled={busy || code.length < 3}
            onClick={() =>
              run(async () => {
                await createResellerPromo({ data: { code, offIdr: off } } as never);
                setCode("");
              }, "Kode dibuat.")
            }
            className="min-h-11 w-full rounded-xl bg-brand-red text-[14px] font-semibold text-white disabled:opacity-50"
          >
            Buat kode
          </button>
        </section>
      </div>
    </Page>
  );
}
