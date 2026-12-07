import { Link } from "@tanstack/react-router";
import { useShippingStatus } from "@/hooks/use-shipping-status";
import { useShopperStatus } from "@/hooks/use-shopper-status";
import { destinationPhoto } from "@/lib/destination-artwork";
import { getTravelGuide } from "@/lib/travel-guides";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const TILE = `tap flex min-h-12 flex-col justify-center rounded-xl bg-white/20 px-2.5 py-1.5 text-left text-white backdrop-blur-xl ${FOCUS}`;

/**
 * "Paket Jepang": Japan is where eSIM, Titip Belanja, Kirim Barang and the tax-refund guide meet,
 * so one photo card links them. A service Admin has not switched on is left out instead of
 * showing a dead link.
 */
export function HomeJapanBundle({ onOpenEsim }: { onOpenEsim: (code: string) => void }) {
  const shopper = useShopperStatus();
  const shipping = useShippingStatus();
  const photo = destinationPhoto("JP");
  const guide = getTravelGuide("tax-refund-jepang-2026");
  const shopperOn = shopper.available && shopper.config.enabled;
  const shippingOn = shipping.available && shipping.config.enabled;

  return (
    <section aria-labelledby="home-japan-title" data-testid="home-japan-bundle">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="home-japan-title" className="text-[15px] font-bold tracking-[-0.01em]">
          Musim ini
        </h2>
      </div>
      <div
        className="relative overflow-hidden rounded-[22px] bg-[#222] bg-cover bg-center p-3.5 text-white"
        style={photo ? { backgroundImage: `url(${photo})` } : undefined}
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/15 to-black/75"
        />
        <div className="relative [text-shadow:0_1px_8px_rgb(0_0_0/0.5)]">
          <p className="text-[10px] font-bold tracking-[0.08em] opacity-90">PAKET JEPANG</p>
          <h3 className="mt-0.5 text-[20px] font-bold leading-tight tracking-[-0.02em]">
            Berangkat ke Jepang, semuanya beres
          </h3>
          <p className="mb-20 mt-1 text-[12px] leading-snug opacity-95">
            eSIM, titip belanja, kirim barang, dan panduan pajak dalam satu rencana.
          </p>
        </div>
        <div className="relative grid grid-cols-2 gap-1.5 [text-shadow:none]">
          <button type="button" onClick={() => onOpenEsim("JP")} className={TILE}>
            <b className="text-[12px]">eSIM Jepang</b>
            <span className="text-[11px] opacity-90">Internet saat tiba</span>
          </button>
          {shopperOn && (
            <Link to="/titip-belanja" className={TILE}>
              <b className="text-[12px]">Titip Belanja</b>
              <span className="text-[11px] opacity-90">Uniqlo, GU, tas</span>
            </Link>
          )}
          {shippingOn && (
            <Link to="/kirim-barang" className={TILE}>
              <b className="text-[12px]">Kirim Barang</b>
              <span className="text-[11px] opacity-90">Bayar setelah ditimbang</span>
            </Link>
          )}
          {guide && (
            <Link to="/panduan/$slug" params={{ slug: guide.slug }} className={TILE}>
              <b className="text-[12px]">Tax Refund 2026</b>
              <span className="text-[11px] opacity-90">Panduan</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
