import { useNavigate } from "@tanstack/react-router";
import { Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { affiliateShareLink } from "@/lib/affiliate";
import { activateAffiliate, getAffiliateDashboard } from "@/lib/affiliate.fn";

/**
 * One-tap sharing of a product page with the member's own referral code. A member who is not an
 * affiliate yet is activated on the spot (activation is a single step); a signed-out visitor is sent
 * to /affiliate to sign in. Friends who open the link see the same product; the code is kept in a
 * cookie and locked to their account when they sign in with Google.
 */
export function AffiliateShareButton({
  path,
  title,
  label,
  className,
}: {
  path: string;
  title: string;
  /** Visible text; omit for an icon-only button. */
  label?: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const dashboard = await getAffiliateDashboard();
      if (dashboard.state === "signed_out") {
        await navigate({ to: "/affiliate" });
        return;
      }
      let code = dashboard.account?.code ?? null;
      if (!code) {
        if (!dashboard.config.enabled) {
          toast.error("Program affiliate sedang tidak aktif.");
          return;
        }
        code = (await activateAffiliate({ data: { acceptTerms: true } })).code;
      }
      const url = affiliateShareLink(window.location.origin, path, code);
      if (typeof navigator.share === "function") {
        await navigator.share({ title, text: `${title} di Djiwa Travel`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link disalin. Kirim ke temanmu.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        toast.error("Gagal membagikan, coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void share()}
        disabled={busy}
        aria-label={label ? undefined : `Bagikan ${title}`}
        className={
          className ??
          "tap inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-brand-red disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        }
      >
        <Share2 className="size-4" aria-hidden="true" />
        {label}
      </button>
    </>
  );
}
