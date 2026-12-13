import type { CSSProperties, ReactNode } from "react";
import { brandById, type ShopperBrandId } from "@/lib/personal-shopper";
import { ProductImage } from "./shopper-ui";

/** Look of one shop's catalog page. Colours and shape only; the layout is shared. */
type BrandTheme = {
  accent: string;
  accentFg: string;
  tint: string;
  /** Page background and text. */
  bg: string;
  fg: string;
  hero: "band" | "burst" | "center" | "card" | "crest";
  serif: boolean;
  /** Corner radius in px for photos and chips. */
  radius: number;
  /** Photo aspect ratio, width / height. */
  ratio: number;
  tagline: string;
};

const BRAND_THEMES: Partial<Record<ShopperBrandId, BrandTheme>> = {
  uniqlo: {
    accent: "#e60012",
    accentFg: "#ffffff",
    tint: "#f3f4f7",
    bg: "#ffffff",
    fg: "#17181c",
    hero: "band",
    serif: false,
    radius: 3,
    ratio: 0.8,
    tagline: "Katalog Jepang dengan harga yen dan rupiah",
  },
  gu: {
    accent: "#1b2a8f",
    accentFg: "#ffffff",
    tint: "#eef0fb",
    bg: "#ffffff",
    fg: "#10153a",
    hero: "burst",
    serif: false,
    radius: 16,
    ratio: 0.83,
    tagline: "Fashion harga ringan langsung dari Jepang",
  },
  legato: {
    accent: "#1f6f5c",
    accentFg: "#ffffff",
    tint: "#e8efe9",
    bg: "#f6f8f5",
    fg: "#1d2a25",
    hero: "center",
    serif: true,
    radius: 0,
    ratio: 0.75,
    tagline: "Pakaian dan aksesori pilihan dari Jepang",
  },
  anello: {
    accent: "#c4491f",
    accentFg: "#ffffff",
    tint: "#ffe9dc",
    bg: "#fff8f3",
    fg: "#2b1c14",
    hero: "card",
    serif: false,
    radius: 22,
    ratio: 1,
    tagline: "Tas dan ransel harian dari Jepang",
  },
  drugstore: {
    accent: "#0f766e",
    accentFg: "#ffffff",
    tint: "#e3f3f1",
    bg: "#f4faf9",
    fg: "#10302c",
    hero: "card",
    serif: false,
    radius: 14,
    ratio: 1,
    tagline: "Obat, suplemen, dan perawatan pilihan dari Jepang",
  },
  longchamp: {
    accent: "#0b2a5b",
    accentFg: "#ffffff",
    tint: "#f1f3f7",
    bg: "#ffffff",
    fg: "#0b1a33",
    hero: "crest",
    serif: true,
    radius: 0,
    ratio: 0.8,
    tagline: "Koleksi tas dan kulit dari Jepang",
  },
};

export const brandTheme = (id: ShopperBrandId | undefined) => (id ? BRAND_THEMES[id] : undefined);

/** Inline colours for accent-filled controls (they override the default red classes). */
export const accentStyle = (t: BrandTheme | undefined): CSSProperties | undefined =>
  t ? { background: t.accent, color: t.accentFg } : undefined;

const SERIF = "font-[Georgia,'Times_New_Roman',serif]";

export function BrandPageShell({ theme, children }: { theme: BrandTheme; children: ReactNode }) {
  return (
    <div className="-mx-4 px-4 pb-1" style={{ background: theme.bg, color: theme.fg }}>
      {children}
    </div>
  );
}

export function BrandHero({ brand, count }: { brand: ShopperBrandId; count: number }) {
  const info = brandById(brand);
  const t = brandTheme(brand);
  if (!info || !t) return null;
  const name = info.name;
  const logo = (cls: string) => (
    <img src={info.logo.src} alt="" className={`shrink-0 object-contain ${cls}`} />
  );
  const sub = `${t.tagline} · ${count} produk`;
  if (t.hero === "center")
    return (
      <header className="border-b px-2 pb-3 pt-4 text-center" style={{ borderColor: t.tint }}>
        {logo("mx-auto size-16 rounded-full border bg-white p-1")}
        <h1 className={`mt-2 text-[22px] font-medium leading-tight ${SERIF}`}>{name}</h1>
        <p className="mx-auto mt-1 max-w-[16rem] text-[12px] opacity-70">{sub}</p>
      </header>
    );
  if (t.hero === "card")
    return (
      <header
        className="mt-2 flex items-center gap-3 rounded-3xl p-3"
        style={{ background: t.tint }}
      >
        {logo("size-14 rounded-full border bg-white p-1.5")}
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight">{name}</h1>
          <p className="mt-0.5 text-[12px] opacity-70">{sub}</p>
        </div>
      </header>
    );
  if (t.hero === "crest")
    return (
      <header
        className="-mx-4 px-4 py-5 text-center"
        style={{ background: t.accent, color: t.accentFg }}
      >
        {logo("mx-auto size-10 rounded")}
        <h1
          className={`mt-2 text-[26px] font-semibold uppercase leading-none tracking-[0.14em] ${SERIF}`}
        >
          {name}
        </h1>
        <p className="mx-auto mt-1.5 max-w-[15rem] text-[12px] opacity-80">{sub}</p>
      </header>
    );
  if (t.hero === "burst")
    return (
      <header
        className="relative -mx-4 overflow-hidden px-4 pb-4 pt-3"
        style={{ background: t.accent, color: t.accentFg }}
      >
        <span
          aria-hidden="true"
          className="absolute -right-6 -top-8 size-32 rounded-full"
          style={{ background: "#f5d90a" }}
        />
        <div className="relative flex items-center gap-2.5">
          {logo("size-12 rounded-xl")}
          <h1 className="text-[28px] font-extrabold leading-none tracking-tight">{name}</h1>
        </div>
        <p className="relative mt-2 max-w-[15rem] text-[12px]">{sub}</p>
      </header>
    );
  return (
    <header
      className="-mx-4 flex items-center gap-3 px-4 py-3"
      style={{ background: t.accent, color: t.accentFg }}
    >
      {logo("size-14 rounded-md bg-white")}
      <div className="min-w-0">
        <h1 className="text-[24px] font-bold leading-tight tracking-tight">{name}</h1>
        <p className="mt-0.5 text-[12px] opacity-90">{sub}</p>
      </div>
    </header>
  );
}

export function BrandProductCard({
  brand,
  src,
  title,
  price,
  idr,
  sold,
  onOpen,
  onZoom,
}: {
  brand: ShopperBrandId;
  src: string | null;
  title: string;
  price: string;
  idr: string;
  sold: string;
  onOpen: () => void;
  onZoom: () => void;
}) {
  const t = brandTheme(brand)!;
  const center = t.hero === "center";
  return (
    <div className={center ? "text-center" : ""}>
      <button
        type="button"
        aria-label={`Lihat foto ${title}`}
        onClick={onZoom}
        className="tap block w-full"
      >
        <ProductImage
          src={src}
          alt={title}
          width={360}
          className="w-full"
          style={{ aspectRatio: t.ratio, borderRadius: t.radius }}
        />
      </button>
      <button type="button" onClick={onOpen} className="tap mt-1.5 block w-full text-left">
        <span
          className={`line-clamp-2 text-[12px] font-medium leading-tight ${t.serif ? SERIF : ""} ${center ? "text-center" : ""}`}
        >
          {title}
        </span>
        <span className={`mt-0.5 block text-[13px] font-bold ${center ? "text-center" : ""}`}>
          {idr}
        </span>
        <span className={`block text-[10px] opacity-70 ${center ? "text-center" : ""}`}>
          {price} · {sold}
        </span>
      </button>
    </div>
  );
}
