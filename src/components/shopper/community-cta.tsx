import { Users } from "lucide-react";

export const SHOPPER_COMMUNITY_URL = "https://chat.whatsapp.com/CdChyFjSM9xBBJh3fHTpQR";

/** CTA to join the Titip Belanja WhatsApp community group. */
export function CommunityCta({ className = "" }: { className?: string }) {
  return (
    <a
      href={SHOPPER_COMMUNITY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`tap flex items-center gap-2.5 rounded-2xl bg-[#e8f8ee] p-3 ${className}`}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-white">
        <Users className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold leading-tight text-[#14532d]">
          Gabung komunitas Titip Belanja
        </span>
        <span className="block text-[11px] leading-snug text-[#3f6b50]">
          Grup WhatsApp: info open titip, promo, dan tanya jawab bareng sesama pembeli.
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-[#25d366] px-3 py-1.5 text-[12px] font-semibold text-white">
        Gabung
      </span>
    </a>
  );
}
