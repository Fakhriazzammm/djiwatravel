import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, Info, LoaderCircle } from "lucide-react";
import { CheckoutForm } from "@/components/checkout-form";
import { group, label } from "@/components/shell";
import { iccidSchema } from "@/lib/esim-topup";
import { lookupTopupEsim } from "@/lib/esim-topup-lookup.fn";
import { useOrders } from "@/lib/orders";
import { locationCodesLabel, packageDataLabel } from "@/lib/package-copy";
import { validityLabelFor, type ViewPackage } from "@/lib/package-view";
import { rupiah } from "@/lib/pricing";

type Found = Extract<Awaited<ReturnType<typeof lookupTopupEsim>>, { status: "ok" }> & {
  iccid: string;
};

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red focus-visible:ring-offset-2";
const primary = `tap inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-brand-red px-4 text-[14px] font-semibold text-white disabled:opacity-40 ${FOCUS}`;

/** Refill an eSIM we issued: enter its ICCID, pick a package, pay. No new QR to install. */
export function TopupFlow() {
  const orders = useOrders();
  const [iccid, setIccid] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [picked, setPicked] = useState<ViewPackage | null>(null);

  // eSIMs on this account or device that can take more data: one tap instead of typing.
  const own = (orders ?? []).filter(
    (o) =>
      !o.topupForOrderId &&
      o.esim?.iccid &&
      !o.packageId.startsWith("iak:") &&
      (o.status === "READY" || o.status === "INSTALLED"),
  );

  const check = async (value: string) => {
    const parsed = iccidSchema.safeParse(value);
    setProblem("");
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "ICCID belum benar.");
      return;
    }
    setBusy(true);
    try {
      const result = await lookupTopupEsim({ data: parsed.data });
      if (result.status === "ok") {
        setFound({ ...result, iccid: parsed.data });
        setPicked(null);
      } else {
        setProblem(
          result.status === "rate_limited"
            ? "Terlalu banyak percobaan. Coba lagi beberapa menit lagi."
            : "eSIM ini tidak bisa diisi ulang. Nomornya tidak kami temukan, atau eSIM-nya sekali pakai.",
        );
      }
    } catch {
      setProblem("Belum bisa mengecek eSIM. Coba lagi sebentar.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void check(iccid);
  };

  const step = picked ? 3 : found ? 2 : 1;
  return (
    <div data-testid="topup-flow">
      <ol className="mt-3 flex gap-1.5" aria-label="Langkah isi ulang">
        {["ICCID", "Pilih paket", "Bayar"].map((name, index) => (
          <li key={name} className="flex-1" aria-current={step === index + 1 ? "step" : undefined}>
            <span
              className={`block h-1 rounded-full ${index < step ? "bg-brand-red" : "bg-border"}`}
            />
            <span
              className={`mt-1 block text-[11px] font-semibold ${step === index + 1 ? "text-foreground" : "text-muted-foreground"}`}
            >
              {index + 1}. {name}
            </span>
          </li>
        ))}
      </ol>

      {!found ? (
        <>
          {own.length > 0 && (
            <>
              <h2 className={`${label} mt-4`}>eSIM kamu</h2>
              <ul className={group}>
                {own.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setIccid(o.esim!.iccid);
                        void check(o.esim!.iccid);
                      }}
                      className={`tap flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left ${FOCUS}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold">
                          {o.packageName ?? locationCodesLabel(o.locationCodes)}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          ICCID •••• {o.esim!.iccid.slice(-4)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold text-brand-red">Isi</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2 className={`${label} mt-4`}>
            {own.length ? "Atau masukkan ICCID" : "Masukkan ICCID"}
          </h2>
          <form onSubmit={submit} className="rounded-2xl bg-surface p-3" noValidate>
            <input
              aria-label="Nomor ICCID"
              aria-invalid={Boolean(problem)}
              inputMode="numeric"
              autoComplete="off"
              maxLength={32}
              placeholder="8944 5000 0000 0000 000"
              value={iccid}
              onChange={(event) => {
                setIccid(event.target.value);
                setProblem("");
              }}
              className={`h-11 w-full rounded-xl border bg-transparent px-3 text-[16px] tabular-nums outline-none focus:border-brand-red ${problem ? "border-brand-red" : "border-border"}`}
            />
            {problem && (
              <p role="alert" className="mt-2 text-[13px] text-brand-red">
                {problem}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || iccid.replace(/\D/g, "").length < 18}
              className={`${primary} mt-2`}
            >
              {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
              {busy ? "Mengecek…" : "Cek eSIM"}
            </button>
          </form>

          <details className="mt-3 rounded-2xl bg-surface px-3 py-2 text-[13px]">
            <summary className={`flex min-h-8 cursor-pointer items-center gap-2 ${FOCUS}`}>
              <Info className="size-4" aria-hidden="true" /> Di mana melihat ICCID?
            </summary>
            <p className="pb-1 pt-1 text-muted-foreground">
              iPhone: Pengaturan › Umum › Mengenai, cari ICCID eSIM. Android: Pengaturan › Tentang
              ponsel › Status SIM. Di Djiwa Travel, ICCID juga tertulis di detail eSIM.
            </p>
          </details>
          <Link
            to="/explore"
            className={`tap mt-2 flex min-h-10 items-center justify-center text-[13px] font-semibold text-brand-red ${FOCUS}`}
          >
            Beli eSIM baru
          </Link>
        </>
      ) : (
        <>
          <div className="mt-4 flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-surface px-3 py-2">
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold">
                eSIM {locationCodesLabel(found.locationCodes)}
              </span>
              <span className="block text-[11px] text-muted-foreground">
                ICCID •••• {found.iccid.slice(-4)} · bisa diisi
              </span>
            </span>
            <button
              type="button"
              onClick={() => (picked ? setPicked(null) : setFound(null))}
              className={`tap flex min-h-11 shrink-0 items-center gap-1 text-[13px] font-semibold text-brand-red ${FOCUS}`}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              {picked ? "Ganti paket" : "Ganti eSIM"}
            </button>
          </div>
          {picked ? (
            <div className="mt-3">
              <CheckoutForm
                key={picked.packageCode}
                pkg={picked}
                priceCurrent
                subscriptionPeriod={null}
                djiwaPayEnabled={found.djiwaPayEnabled}
                variant="sheet"
                topupIccid={found.iccid}
              />
            </div>
          ) : (
            <>
              <h2 className={`${label} mt-4`}>Paket isi ulang</h2>
              <ul className={group}>
                {found.packages.map((pkg) => (
                  <li key={pkg.packageCode}>
                    <button
                      type="button"
                      onClick={() => setPicked(pkg)}
                      className={`tap flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left ${FOCUS}`}
                    >
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold">
                          {packageDataLabel(pkg)}
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          {validityLabelFor(pkg)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[14px] font-bold tabular-nums">
                        {rupiah(pkg.priceIdr)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
