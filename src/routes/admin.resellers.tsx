import { errorMessage } from "@/lib/error-message";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import {
  getAdminDomainOrders,
  getAdminResellers,
  processDomainOrder,
  getAdminResellerWithdrawals,
  processResellerWithdrawal,
  mutateAdminReseller,
  saveAdminResellerPricing,
} from "@/lib/reseller.fn";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { rupiah } from "@/lib/pricing";

export const Route = createFileRoute("/admin/resellers")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: async () => ({
    ...(await getAdminResellers()),
    withdrawals: await getAdminResellerWithdrawals(),
    domainOrders: await getAdminDomainOrders(),
  }),
  component: AdminResellers,
});

const input = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px]";
const btn =
  "min-h-11 rounded-xl border border-border px-3 text-[13px] font-semibold disabled:opacity-50";
const tone = { approved: "good", pending: "warn", suspended: "danger" } as const;
const label = { approved: "Aktif", pending: "Menunggu", suspended: "Ditangguhkan" } as const;

function AdminResellers() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cfg, setCfg] = useState(data.config);
  const [reason, setReason] = useState("");
  const [suspending, setSuspending] = useState<{ id: string; reason: string } | null>(null);

  const run = async (task: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await task();
      setNotice(done);
      setSuspending(null);
      await router.invalidate();
    } catch (e) {
      setNotice(errorMessage(e, "Terjadi kesalahan."));
    } finally {
      setBusy(false);
    }
  };
  const act = (payload: Record<string, unknown>, done: string) =>
    run(() => mutateAdminReseller({ data: payload } as never), done);
  const num = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <AdminShell
      title="Reseller"
      subtitle="Persetujuan toko, harga grosir bertingkat, dan domain sendiri."
    >
      {notice && (
        <p role="status" className="mt-3 rounded-xl bg-secondary p-3 text-sm">
          {notice}
        </p>
      )}

      <AdminStatStrip
        className="mt-4"
        columns={4}
        items={[
          {
            label: "Reseller aktif",
            value: data.resellers.filter((r) => r.status === "approved").length,
          },
          {
            label: "Ditangguhkan",
            value: data.resellers.filter((r) => r.status === "suspended").length,
            tone: data.resellers.some((r) => r.status === "suspended") ? "warn" : "neutral",
          },
          {
            label: "Penarikan menunggu",
            value: data.withdrawals.filter((w) => w.status === "pending").length,
            tone: data.withdrawals.some((w) => w.status === "pending") ? "warn" : "neutral",
          },
          {
            label: "Margin kami",
            value: rupiah(data.resellers.reduce((n, r) => n + r.ourMarginIdr, 0)),
            tone: "good",
          },
        ]}
      />

      <AdminSurface className="mt-4 p-4">
        <SectionHeading
          title="Daftar reseller"
          detail="Pendaftar langsung aktif; tangguhkan bila perlu."
        />
        {data.resellers.length === 0 && (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada reseller.</p>
        )}
        <ul className="mt-3 divide-y divide-border/60">
          {data.resellers.map((r) => (
            <li key={r.id} className="space-y-3 py-4 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {r.name} <span className="font-normal text-muted-foreground">/r/{r.slug}</span>
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    {r.email ?? "tanpa email"} · {r.whatsapp} · {r.orders} pesanan · margin kami{" "}
                    {rupiah(r.ourMarginIdr)}
                  </p>
                  {r.reviewNote && (
                    <p className="text-[12px] text-red-700">Alasan: {r.reviewNote}</p>
                  )}
                </div>
                <StatusPill tone={tone[r.status]}>{label[r.status]}</StatusPill>
              </div>
              <div className="flex flex-wrap gap-2">
                {r.status === "pending" && (
                  <button
                    className={btn}
                    disabled={busy}
                    onClick={() =>
                      act({ action: "approve", resellerId: r.id }, "Reseller disetujui.")
                    }
                  >
                    Setujui
                  </button>
                )}
                {r.status === "approved" && (
                  <button
                    className={btn}
                    disabled={busy}
                    onClick={() => setSuspending({ id: r.id, reason: "" })}
                  >
                    Tangguhkan
                  </button>
                )}
                {r.status === "suspended" && (
                  <button
                    className={btn}
                    disabled={busy}
                    onClick={() =>
                      act({ action: "reactivate", resellerId: r.id }, "Reseller diaktifkan.")
                    }
                  >
                    Aktifkan
                  </button>
                )}
                {r.status === "pending" && (
                  <button
                    className={btn}
                    disabled={busy}
                    onClick={() => setSuspending({ id: r.id, reason: "" })}
                  >
                    Tolak
                  </button>
                )}
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Domain sendiri
              </p>
              <DomainEditor
                reseller={r}
                busy={busy}
                onSave={(domain, verified) =>
                  act({ action: "domain", resellerId: r.id, domain, verified }, "Domain disimpan.")
                }
              />
              {suspending?.id === r.id && (
                <div className="flex flex-wrap gap-2">
                  <input
                    className={`${input} flex-1`}
                    placeholder="Alasan (wajib, dikirim ke reseller)"
                    value={suspending.reason}
                    onChange={(e) => setSuspending({ id: r.id, reason: e.target.value })}
                  />
                  <button
                    className={btn}
                    disabled={busy || suspending.reason.trim().length < 3}
                    onClick={() =>
                      act(
                        { action: "suspend", resellerId: r.id, reason: suspending.reason },
                        "Reseller ditangguhkan.",
                      )
                    }
                  >
                    Konfirmasi
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </AdminSurface>

      <AdminSurface className="mt-4 p-4">
        <SectionHeading
          title="Pembelian domain"
          detail={
            data.domainOrders.configured
              ? "Beli di Helipod setelah reseller membayar. DNS diarahkan ke server otomatis."
              : "HELIPOD_API_KEY belum dipasang di server: pembelian belum aktif."
          }
        />
        {data.domainOrders.orders.length === 0 && (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada permintaan.</p>
        )}
        <ul className="mt-2 divide-y divide-border/60 text-[13px]">
          {data.domainOrders.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <p className="font-semibold">
                  {o.domain}{" "}
                  <span className="font-normal text-muted-foreground">· {o.reseller}</span>
                </p>
                <p className="text-[12px] text-muted-foreground">
                  Jual {rupiah(o.priceIdr)} · biaya {rupiah(o.costIdr)} · untung{" "}
                  {rupiah(o.priceIdr - o.costIdr)} · {o.status}
                  {o.note ? ` · ${o.note}` : ""}
                </p>
                {o.error && <p className="text-[12px] text-red-700">Gagal: {o.error}</p>}
              </div>
              {o.status === "requested" && (
                <div className="flex gap-2">
                  <button
                    className={btn}
                    disabled={busy || !data.domainOrders.configured}
                    onClick={() =>
                      run(
                        () =>
                          processDomainOrder({ data: { id: o.id, action: "purchase" } } as never),
                        "Domain dibeli.",
                      )
                    }
                  >
                    Coba beli lagi
                  </button>
                  <button
                    className={btn}
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => processDomainOrder({ data: { id: o.id, action: "cancel" } } as never),
                        "Dibatalkan, dana dikembalikan ke deposit.",
                      )
                    }
                  >
                    Batalkan
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </AdminSurface>

      <AdminSurface className="mt-4 p-4">
        <SectionHeading title="Penarikan saldo penjualan" />
        {data.withdrawals.length === 0 && (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada permintaan.</p>
        )}
        <ul className="mt-2 divide-y divide-border/60 text-[13px]">
          {data.withdrawals.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <p className="font-semibold">
                  {w.reseller} · {rupiah(w.amountIdr)}
                </p>
                <p className="text-[12px] text-muted-foreground">
                  {w.bankName} {w.accountNumber} a.n. {w.accountHolder} ·{" "}
                  {{ pending: "menunggu", paid: "sudah ditransfer", rejected: "ditolak" }[
                    w.status
                  ] ?? w.status}
                </p>
              </div>
              {w.status === "pending" && (
                <div className="flex gap-2">
                  <button
                    className={btn}
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          processResellerWithdrawal({
                            data: { id: w.id, decision: "paid" },
                          } as never),
                        "Ditandai sudah ditransfer.",
                      )
                    }
                  >
                    Sudah transfer
                  </button>
                  <button
                    className={btn}
                    disabled={busy}
                    onClick={() => {
                      const note = window.prompt("Alasan penolakan");
                      if (note)
                        void run(
                          () =>
                            processResellerWithdrawal({
                              data: { id: w.id, decision: "rejected", note },
                            } as never),
                          "Penarikan ditolak.",
                        );
                    }}
                  >
                    Tolak
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </AdminSurface>

      <AdminSurface className="mt-4 p-4">
        <SectionHeading title="Harga grosir dan batas" detail="Berlaku untuk semua reseller" />
        <p className="mt-1 text-[12px] text-muted-foreground">
          Harga grosir = biaya provider × pengali tingkat, tidak di bawah lantai dan tidak di atas
          harga retail kami. Setiap perubahan tercatat di log audit.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 text-[12px] lg:grid-cols-4">
          {(
            [
              [
                "Awal ×",
                cfg.tiers.awal,
                (v: number) => setCfg({ ...cfg, tiers: { ...cfg.tiers, awal: v } }),
              ],
              [
                "Menengah ×",
                cfg.tiers.menengah,
                (v: number) => setCfg({ ...cfg, tiers: { ...cfg.tiers, menengah: v } }),
              ],
              [
                "Tinggi ×",
                cfg.tiers.tinggi,
                (v: number) => setCfg({ ...cfg, tiers: { ...cfg.tiers, tinggi: v } }),
              ],
              [
                "Lantai ×",
                cfg.floorMultiplier,
                (v: number) => setCfg({ ...cfg, floorMultiplier: v }),
              ],
              [
                "Untung minimum (Rp)",
                cfg.minMarginIdr,
                (v: number) => setCfg({ ...cfg, minMarginIdr: v }),
              ],
              [
                "Jual min (× retail)",
                cfg.minSellRetailFraction,
                (v: number) => setCfg({ ...cfg, minSellRetailFraction: v }),
              ],
              [
                "Jual maks (× retail)",
                cfg.maxSellRetailMultiple,
                (v: number) => setCfg({ ...cfg, maxSellRetailMultiple: v }),
              ],
              [
                "Volume Menengah",
                cfg.volume.menengah,
                (v: number) => setCfg({ ...cfg, volume: { ...cfg.volume, menengah: v } }),
              ],
              [
                "Volume Tinggi",
                cfg.volume.tinggi,
                (v: number) => setCfg({ ...cfg, volume: { ...cfg.volume, tinggi: v } }),
              ],
              [
                "Top-up minimum (Rp)",
                cfg.minTopupIdr,
                (v: number) => setCfg({ ...cfg, minTopupIdr: v }),
              ],
            ] as const
          ).map(([name, value, set]) => (
            <label key={name} className="space-y-1">
              <span className="font-semibold text-muted-foreground">{name}</span>
              <input
                type="number"
                step="any"
                className={input}
                value={value}
                onChange={(e) => set(num(e.target.value))}
              />
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            className={`${input} flex-1`}
            placeholder="Alasan perubahan (wajib)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <button
            className={btn}
            disabled={busy || reason.trim().length < 3}
            onClick={() =>
              run(async () => {
                await saveAdminResellerPricing({
                  data: { expectedVersion: data.version, reason, config: cfg },
                } as never);
                setReason("");
              }, "Pengaturan harga disimpan.")
            }
          >
            Simpan
          </button>
        </div>
      </AdminSurface>
    </AdminShell>
  );
}

function DomainEditor({
  reseller,
  busy,
  onSave,
}: {
  reseller: { customDomain: string | null; customDomainStatus: string };
  busy: boolean;
  onSave: (domain: string | null, verified: boolean) => void;
}) {
  const [domain, setDomain] = useState(reseller.customDomain ?? "");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        className={`${input} max-w-xs`}
        aria-label="Domain sendiri"
        placeholder="domain sendiri (opsional)"
        value={domain}
        onChange={(e) => setDomain(e.target.value)}
      />
      <button className={btn} disabled={busy} onClick={() => onSave(domain.trim() || null, false)}>
        Simpan (menunggu)
      </button>
      <button
        className={btn}
        disabled={busy || !domain.trim()}
        onClick={() => onSave(domain.trim(), true)}
      >
        Tandai terverifikasi
      </button>
      <span className="text-[12px] text-muted-foreground">
        <StatusPill
          tone={
            reseller.customDomainStatus === "verified"
              ? "good"
              : reseller.customDomainStatus === "pending"
                ? "warn"
                : "neutral"
          }
        >
          {{ none: "Belum ada", pending: "Menunggu verifikasi", verified: "Terverifikasi" }[
            reseller.customDomainStatus
          ] ?? reseller.customDomainStatus}
        </StatusPill>
      </span>
    </div>
  );
}
