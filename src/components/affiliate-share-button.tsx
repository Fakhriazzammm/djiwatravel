import { Link } from "@tanstack/react-router";
import { Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { affiliateShareLink } from "@/lib/affiliate";
import { activateAffiliate, getAffiliateShareOffer } from "@/lib/affiliate.fn";
import type { AffiliateShareOffer } from "@/lib/affiliate.server";

const idr = (value: number) => `Rp${Math.round(value).toLocaleString("id-ID")}`;

/**
 * Share a product page with the member's own referral code. The button says what it is for, and the
 * sheet shows the commission (percent of Djiwa's margin and the estimate for this package) before
 * anything is shared. A member who is not an affiliate yet joins in the same sheet; a signed-out
 * visitor is asked to sign in first. Friends see the same product; the code is kept in a cookie and
 * locked to their account when they sign in with Google.
 */
export function AffiliateShareButton({
  path,
  packageCode,
  title,
  label = "Bagikan",
  className,
}: {
  path: string;
  packageCode: string;
  title: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [offer, setOffer] = useState<AffiliateShareOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    setOffer(null);
    setFailed(false);
    try {
      setOffer(await getAffiliateShareOffer({ data: { packageCode } }));
    } catch {
      setFailed(true);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageCode]);

  const pill =
    offer?.state === "ready" && offer.enabled
      ? offer.estimateIdr > 0
        ? `Komisi ≈ ${idr(offer.estimateIdr)}`
        : `Komisi ${offer.percent}%`
      : offer?.state === "signed_out"
        ? "Dapat komisi"
        : null;

  const share = async (code: string) => {
    const url = affiliateShareLink(window.location.origin, path, code);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, text: `${title} di Djiwa Travel`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link disalin. Kirim ke temanmu.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        toast.error("Gagal membagikan, coba lagi.");
    }
  };

  const joinAndShare = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { code } = await activateAffiliate({ data: { acceptTerms: true } });
      await share(code);
      await load();
    } catch {
      toast.error("Gagal mengaktifkan affiliate, coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex shrink-0 flex-col items-center gap-0.5">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            void load();
          }}
          className={
            className ??
            "tap inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          }
        >
          <Share2 className="size-4" aria-hidden="true" />
          {label}
        </button>
        {pill && (
          <span className="whitespace-nowrap rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700">
            {pill}
          </span>
        )}
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto w-full max-w-md rounded-t-[28px] border-border/70 px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4"
        >
          <SheetHeader className="mb-3 pr-10 text-left">
            <SheetTitle>Bagikan & dapat komisi</SheetTitle>
            <SheetDescription>{title}</SheetDescription>
          </SheetHeader>
          {failed ? (
            <div className="space-y-3 text-[13px]">
              <p className="text-muted-foreground">Tidak bisa memuat info komisi.</p>
              <button
                type="button"
                onClick={() => void load()}
                className="font-semibold text-brand-red"
              >
                Coba lagi
              </button>
            </div>
          ) : !offer ? (
            <p className="py-6 text-center text-[13px] text-muted-foreground">Memuat…</p>
          ) : offer.state === "signed_out" ? (
            <div className="space-y-3">
              <p className="text-[13px] text-muted-foreground">
                Masuk dulu untuk membuat link affiliate pribadimu. Teman yang membeli lewat linkmu
                bikin kamu dapat komisi.
              </p>
              <Link
                to="/affiliate"
                className="tap flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-red text-[14px] font-bold text-white"
              >
                Masuk untuk mulai
              </Link>
            </div>
          ) : !offer.enabled ? (
            <p className="text-[13px] text-muted-foreground">
              Program affiliate sedang tidak aktif.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl bg-brand-red-soft p-3.5">
                <p className="text-[12px] text-muted-foreground">Komisimu dari paket ini</p>
                <p className="text-[24px] font-bold tracking-tight">
                  {offer.estimateIdr > 0 ? `≈ ${idr(offer.estimateIdr)}` : `${offer.percent}%`}
                </p>
                <p className="text-[12px] text-muted-foreground">tiap teman beli satu paket ini</p>
              </div>
              <ul className="space-y-1.5 text-[12.5px] leading-snug text-muted-foreground">
                <li>
                  • Kamu dapat <b className="text-foreground">{offer.percent}%</b> dari untung Djiwa
                  Travel di pesanan temanmu (bukan dari harga jual).
                </li>
                <li>
                  • Teman membuka link tanpa login, tapi harus masuk dengan Google saat membeli.
                </li>
                <li>
                  • Komisi cair {offer.holdDays} hari setelah pesanan, bisa ditarik mulai{" "}
                  {idr(offer.minPayoutIdr)}.
                </li>
              </ul>
              {offer.code ? (
                <button
                  type="button"
                  onClick={() => void share(offer.code as string)}
                  className="tap flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-red text-[14px] font-bold text-white"
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  Bagikan link affiliate
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void joinAndShare()}
                    className="tap flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-red text-[14px] font-bold text-white disabled:opacity-60"
                  >
                    Gabung affiliate & bagikan
                  </button>
                  <p className="text-center text-[11px] text-muted-foreground">
                    Dengan bergabung kamu setuju pada{" "}
                    <Link to="/affiliate" className="underline">
                      syarat program affiliate
                    </Link>
                    .
                  </p>
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
