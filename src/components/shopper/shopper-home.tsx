import { JAPAN_SHOPPING } from "@/lib/japan-services-seo";
import { useChatUnread } from "@/hooks/use-chat-unread";
import { ShopperAbout } from "./shopper-about";
import { CommunityCta } from "./community-cta";
import { ShopperDiscovery } from "./shopper-discovery";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import {
  MessageCircle,
  ReceiptText,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  ArrowUpDown,
} from "lucide-react";
import { BackBar, Page } from "@/components/shell";
import { FixedLayer } from "@/components/motion-primitives";
import { TravelWaitlistCard } from "@/components/travel-waitlist-card";
import { BrandHero, BrandPageShell, BrandProductCard, accentStyle, brandTheme } from "./brand-page";
import { MascotLoader } from "@/components/mascot-loader";
import { getShopperCatalog } from "@/lib/personal-shopper.fn";
import {
  DEFAULT_SHOPPER_FILTERS,
  SHOPPER_GROUPS,
  type ShopperGroup,
  SHOPPER_BRANDS,
  categoriesFor,
  SHOPPER_COUNTRIES,
  activeFilterCount,
  bestSellerProducts,
  brandById,
  brandChipAction,
  brandRequestDraft,
  countryByCode,
  filterShopperProducts,
  formatIdr,
  formatIdrShort,
  formatMinor,
  productGallery,
  productTitle,
  soldLabel,
  toIdr,
  trendingProducts,
  type ShopperBrandId,
  type ShopperConfig,
  type ShopperCountryCode,
  type ShopperFilters,
  type ShopperProduct,
} from "@/lib/personal-shopper";
import { cartCount, cartQuote, readShopperCart, useShopperCart } from "./shopper-cart";
import { CartSheet, FilterSheet, MarketSheet, ProductSheet, SortSheet } from "./shopper-sheets";
import { NewMessageSheet } from "./shopper-new-message";
import type { MarketItemView } from "@/lib/shopper-market";
import { ShopperNav } from "./shopper-nav";
import { ImageViewer } from "./shopper-viewer";
import { BrandBubble, ProductImage, SaleTag } from "./shopper-ui";

/** 20000 -> "Rp 20rb" for tight one-line captions. */
const shortRp = (n: number) => `Rp ${Math.round(n / 1000)}rb`;

export type ShopperHomeData = {
  available: boolean;
  config: ShopperConfig;
  open: boolean;
  products: ShopperProduct[];
  updatedAt: string | null;
};

const SKELETON_MS = 220;

/** Titip Belanja home: country, search, brand stories, curated rails, then the filterable list. */
export function ShopperHome({
  data,
  cartRequested = false,
  onCartHandled,
  initialBrand,
  faqSection,
}: {
  data: ShopperHomeData;
  /** A brand page (`/titip-belanja/uniqlo`) opens with that brand already chosen. */
  initialBrand?: ShopperBrandId;
  cartRequested?: boolean;
  onCartHandled?: () => void;
  /** Optional visible FAQ block rendered at the end of the page (kept inside `Page`). */
  faqSection?: ReactNode;
}) {
  const reduce = Boolean(useReducedMotion());
  const config = data.config;
  const firstOpen =
    SHOPPER_COUNTRIES.find((c) => config.enabled && config.countries[c.code])?.code ?? "JP";
  const [country, setCountry] = useState<ShopperCountryCode>(firstOpen);
  const [products, setProducts] = useState<ShopperProduct[]>(data.products);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<ShopperFilters>(
    initialBrand ? { ...DEFAULT_SHOPPER_FILTERS, brand: initialBrand } : DEFAULT_SHOPPER_FILTERS,
  );
  const [busy, setBusy] = useState(false);
  const unread = useChatUnread();
  const [openProduct, setOpenProduct] = useState<ShopperProduct | null>(null);
  const [viewer, setViewer] = useState<{
    product: ShopperProduct;
    color: string | null;
    titip: boolean;
  } | null>(null);
  const [openMarket, setOpenMarket] = useState<MarketItemView | null>(null);
  const [sheet, setSheet] = useState<null | "filter" | "sort" | "cart">(null);
  /** A brand sold on request: its chip opens the team message instead of a catalogue filter. */
  const [requestBrand, setRequestBrand] = useState<string | null>(null);
  const cart = useShopperCart();
  const [cartReady, setCartReady] = useState(false);
  useEffect(() => setCartReady(true), []);
  useEffect(() => {
    if (!cartRequested || !cartReady) return;
    if (readShopperCart().length > 0) setSheet("cart");
    else {
      toast.info("Keranjang masih kosong. Pilih barang untuk dititip.");
      onCartHandled?.();
    }
  }, [cartRequested, cartReady, cart.length, onCartHandled]);
  const openCart = () => {
    if (cart.length > 0) setSheet("cart");
    else toast.info("Keranjang masih kosong. Pilih barang untuk dititip.");
  };
  const cartBar = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const info = countryByCode(country)!;
  const countryOpen = config.enabled && config.countries[country];
  const rate = config.rates[info.currency] ?? 0;
  const money = { symbol: info.symbol, rate, currency: info.currency };
  const firstCartItem = cart[0];
  const cartCountry = firstCartItem
    ? (brandById(firstCartItem.brand)?.country ?? country)
    : country;
  const cartInfo = countryByCode(cartCountry)!;
  const cartRate = config.rates[cartInfo.currency] ?? 0;
  const cartMoney = { symbol: cartInfo.symbol, rate: cartRate, currency: cartInfo.currency };
  const navigate = useNavigate();
  const theme = brandTheme(initialBrand);
  const accent = accentStyle(theme);
  const [group, setGroup] = useState<ShopperGroup>("Fashion");
  const brands = SHOPPER_BRANDS.filter(
    (b) => b.country === country && (theme || b.group === group),
  );

  // A short shimmer on every change keeps the list from jumping and mirrors the prototype.
  const touch = useCallback(() => {
    if (reduce) return;
    setBusy(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBusy(false), SKELETON_MS);
  }, [reduce]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const update = (next: ShopperFilters) => {
    setFilters(next);
    touch();
  };

  async function pickCountry(code: ShopperCountryCode) {
    if (code === country) return;
    setCountry(code);
    setFilters(DEFAULT_SHOPPER_FILTERS);
    touch();
    if (!(config.enabled && config.countries[code])) {
      setProducts([]);
      return;
    }
    setLoading(true);
    try {
      const next = await getShopperCatalog({ data: { country: code } });
      setProducts(next.products);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }

  // The shelf (Fashion, Lifestyle…) narrows the catalogue; a brand page already is one brand.
  const shelf = useMemo(
    () => (theme ? products : products.filter((p) => brandById(p.brand)?.group === group)),
    [products, theme, group],
  );
  const scoped = useMemo(
    () => shelf.filter((p) => filters.brand === "all" || p.brand === filters.brand),
    [shelf, filters.brand],
  );
  const results = useMemo(() => filterShopperProducts(shelf, filters), [shelf, filters]);
  const filtering =
    filters.query.trim() !== "" || activeFilterCount(filters) > 0 || filters.sort !== "pop";
  const maxPrice = useMemo(() => products.reduce((m, p) => Math.max(m, p.price), 0), [products]);
  const quote = cartQuote(cart, cartRate, config);

  function flyToCart(origin: HTMLElement | null) {
    const target = cartBar.current;
    if (!origin || !target || reduce) return;
    const a = origin.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const dot = document.createElement("div");
    dot.style.cssText = `position:fixed;z-index:80;width:16px;height:16px;border-radius:9999px;background:var(--brand-red);pointer-events:none;left:${a.left + a.width / 2 - 8}px;top:${a.top + a.height / 2 - 8}px`;
    document.body.appendChild(dot);
    const dx = b.left + 36 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    dot
      .animate(
        [
          { transform: "translate(0,0) scale(1)", opacity: 1 },
          {
            transform: `translate(${dx * 0.45}px,${dy * 0.55 - 50}px) scale(1.15)`,
            opacity: 1,
            offset: 0.5,
          },
          { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0.3 },
        ],
        { duration: 650, easing: "cubic-bezier(.4,0,.2,1)" },
      )
      .finished.finally(() => dot.remove());
  }

  return (
    <Page tabs={false}>
      <BackBar
        title="Titip Belanja"
        fallbackTo="/explore"
        action={
          <span className="flex items-center gap-1.5">
            <Link
              to="/titip-belanja/pesan"
              aria-label={unread > 0 ? `Pesan, ${unread} belum dibaca` : "Pesan"}
              className="tap relative flex size-9 items-center justify-center rounded-full bg-secondary"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-brand-red px-1 text-[9px] font-bold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            <Link
              to="/titip-belanja/pesanan"
              aria-label="Pesanan Titip Belanja"
              className="tap flex size-9 items-center justify-center rounded-full bg-secondary"
            >
              <ReceiptText className="size-4" aria-hidden="true" />
            </Link>
          </span>
        }
      />
      {theme && initialBrand ? (
        <BrandPageShell theme={theme}>
          <BrandHero
            brand={initialBrand}
            count={products.filter((p) => p.brand === initialBrand).length}
          />
        </BrandPageShell>
      ) : (
        <>
          {country === "JP" ? (
            <header className="relative mt-1 h-[150px] overflow-hidden rounded-2xl bg-[#fdf1ee]">
              <img
                src="/assets/shopper/titip-banner.webp"
                alt=""
                width={1200}
                height={547}
                fetchPriority="high"
                className="absolute inset-0 size-full object-cover object-right"
              />
              <div className="relative flex h-full max-w-[58%] flex-col justify-center gap-1 pl-4">
                <h1 className="text-[22px] font-extrabold leading-[1.1] tracking-tight text-[#7d1f1f]">
                  {JAPAN_SHOPPING.name}
                </h1>
                <p className="text-[12px] font-medium leading-snug text-[#5a3a36]">
                  Mau barang dari Jepang? Titip aja, kami belikan dan kirim ke rumahmu.
                </p>
              </div>
              <p className="sr-only">{JAPAN_SHOPPING.description}</p>
            </header>
          ) : (
            <h1 className="ios-title">{`Titip Belanja dari ${info.name}`}</h1>
          )}
        </>
      )}
      <p className="ios-subtitle mb-2 mt-1.5">
        {countryOpen && data.available
          ? `Kurs ${info.symbol}1 = ${formatIdr(rate)} · Jasa ${config.feePercent}% · Ongkir ${shortRp(config.shippingIdr)} Jawa, ${shortRp(config.shippingOutsideJavaIdr)} luar Jawa`
          : "Layanan belum tersedia"}
      </p>

      {/* Country segment */}
      <div
        role="tablist"
        aria-label="Negara"
        hidden={Boolean(theme)}
        className="relative mb-2 grid grid-cols-4 rounded-xl bg-secondary p-0.5"
      >
        {SHOPPER_COUNTRIES.map((c) => {
          const active = country === c.code;
          const live = config.enabled && config.countries[c.code];
          return (
            <button
              key={c.code}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => void pickCountry(c.code)}
              className={`tap relative z-10 min-h-8 rounded-[10px] text-[12px] font-semibold transition-colors ${
                active ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="shopper-country"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-[10px] bg-surface shadow-sm"
                />
              )}
              {c.short}
              {!live && (
                <i
                  className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-border"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {countryOpen ? (
        <>
          <label className="relative block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              value={filters.query}
              onChange={(e) => update({ ...filters, query: e.target.value })}
              placeholder={`Cari produk di ${info.name}…`}
              aria-label="Cari produk"
              className="min-h-9 w-full rounded-xl border border-border/70 bg-surface pl-9 pr-3 text-[14px] outline-none transition-shadow focus:border-brand-red focus:ring-2 focus:ring-brand-red/15"
            />
          </label>

          {!theme && (
            <ShopperDiscovery onProduct={setOpenProduct} onMarket={setOpenMarket} rate={rate} />
          )}
          {!theme && <CommunityCta className="mt-4" />}
          {!theme && <ShopperAbout config={config} />}

          {/* Shelves: the top-level groups; garment types stay as sub-categories below */}
          {!theme && (
            <div
              role="tablist"
              aria-label="Kategori"
              className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]"
            >
              {SHOPPER_GROUPS.map((g) => (
                <button
                  key={g}
                  type="button"
                  role="tab"
                  aria-selected={group === g}
                  onClick={() => {
                    setGroup(g);
                    update({ ...filters, brand: "all", category: "all" });
                  }}
                  className={`tap ios-chip shrink-0 ${group === g ? "bg-foreground text-background" : "bg-secondary"}`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          {/* Brand stories */}
          <div
            hidden={Boolean(theme)}
            className="-mx-4 mt-2 flex gap-3 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none]"
          >
            <BrandStory
              label="Semua"
              brand="all"
              selected={filters.brand === "all"}
              onClick={() => update({ ...filters, brand: "all" })}
            />
            {!theme && brands.length === 0 && (
              <p className="self-center text-[12px] text-muted-foreground">
                Toko {group} segera hadir.
              </p>
            )}
            {brands.map((b) => {
              const action = brandChipAction(config, b.id);
              return (
                <BrandStory
                  key={b.id}
                  label={b.name.split(" ")[0]!}
                  brand={b.id}
                  muted={action === "soon"}
                  {...(action === "request" ? { badge: "Tim" } : {})}
                  selected={filters.brand === b.id}
                  onClick={() => {
                    if (action === "request") return setRequestBrand(b.name);
                    if (action === "soon") return void toast(`${b.name} segera hadir`);
                    if (b.country !== "JP")
                      return update({ ...filters, brand: b.id, category: "all" });
                    void navigate({ to: "/titip-belanja/$brand", params: { brand: b.id } });
                  }}
                />
              );
            })}
          </div>

          <AnimatePresence initial={false} mode="wait">
            {filters.brand !== "all" && !theme && (
              <BrandBanner key={filters.brand} brand={filters.brand} products={products} />
            )}
          </AnimatePresence>

          {loading || busy ? (
            <ListSkeleton />
          ) : products.length === 0 ? (
            <div className="mt-4 text-center">
              <MascotLoader
                compact
                label="Menyiapkan katalog"
                lines={["Menyiapkan katalog toko…", "Mengambil produk terbaru…"]}
              />
              <p className="mt-2 text-[12px] text-muted-foreground">
                Katalog sedang disiapkan. Coba lagi beberapa saat.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void getShopperCatalog({ data: { country } })
                    .then((r) => setProducts(r.products))
                    .finally(() => setLoading(false));
                }}
                className="tap ios-btn mt-2 bg-secondary"
              >
                Muat ulang
              </button>
            </div>
          ) : (
            <>
              {!filtering && config.showTrending && (
                <Rail
                  title={`Trending di ${filters.brand === "all" ? info.name : (brandById(filters.brand)?.name ?? info.name)}`}
                  subtitle="Skor naik hari ini"
                  items={trendingProducts(scoped)}
                  money={money}
                  meta={(p) => `Skor ${p.trend} · ${brandById(p.brand)?.name}`}
                  onOpen={setOpenProduct}
                  onZoom={(p) => setViewer({ product: p, color: null, titip: true })}
                />
              )}
              {!filtering && config.showBestSellers && (
                <Rail
                  title={`Terlaris di ${filters.brand === "all" ? "Djiwa" : (brandById(filters.brand)?.name ?? "Djiwa")}`}
                  subtitle="Paling sering dititip"
                  items={bestSellerProducts(scoped)}
                  money={money}
                  meta={soldLabel}
                  onOpen={setOpenProduct}
                  onZoom={(p) => setViewer({ product: p, color: null, titip: true })}
                />
              )}

              <div className="mb-1.5 mt-4 flex items-center justify-between">
                <h2 className="text-[14px] font-bold">
                  {filtering ? "Hasil" : "Semua produk"} · {results.length}
                </h2>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSheet("sort")}
                    className="tap ios-chip gap-1 bg-secondary"
                  >
                    <ArrowUpDown className="size-3.5" aria-hidden="true" />
                    Urutkan
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet("filter")}
                    className="tap ios-chip gap-1 bg-secondary"
                  >
                    <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                    Filter
                    {activeFilterCount(filters) > 0 && (
                      <span className="rounded-full bg-brand-red px-1.5 text-[10px] text-white">
                        {activeFilterCount(filters)}
                      </span>
                    )}
                  </button>
                </div>
              </div>
              {filters.brand !== "all" &&
                categoriesFor(brandById(filters.brand)?.group).length > 0 && (
                  <div className="mb-1.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                    {(["all", ...categoriesFor(brandById(filters.brand)?.group)] as const).map(
                      (c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => update({ ...filters, category: c })}
                          style={filters.category === c ? accent : undefined}
                          className={`tap ios-chip shrink-0 ${filters.category === c ? "bg-brand-red text-white" : "bg-secondary"}`}
                        >
                          {c === "all" ? "Semua" : c}
                        </button>
                      ),
                    )}
                  </div>
                )}
              {results.length === 0 ? (
                <p className="py-10 text-center text-[13px] text-muted-foreground">
                  {shelf.length === 0
                    ? `Produk ${group} segera hadir.`
                    : "Tidak ada produk. Coba ubah filter."}
                </p>
              ) : (
                <ul
                  className={theme ? "grid grid-cols-2 gap-x-3 gap-y-4 pb-28" : "space-y-1.5 pb-28"}
                >
                  {results.slice(0, 60).map((p, i) => (
                    <motion.li
                      key={p.id}
                      initial={reduce ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: Math.min(i, 8) * 0.04,
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                    >
                      {theme && initialBrand ? (
                        <BrandProductCard
                          brand={initialBrand}
                          src={p.imageUrl}
                          title={productTitle(p)}
                          price={formatMinor(p.price, info.symbol)}
                          idr={`≈ ${formatIdrShort(toIdr(p.price, rate))}`}
                          sold={soldLabel(p)}
                          onOpen={() => setOpenProduct(p)}
                          onZoom={() => setViewer({ product: p, color: null, titip: true })}
                        />
                      ) : (
                        <div className="flex w-full items-center gap-2.5 rounded-2xl border border-border/70 bg-surface p-2">
                          <button
                            type="button"
                            aria-label={`Lihat foto ${productTitle(p)}`}
                            onClick={() => setViewer({ product: p, color: null, titip: true })}
                            className="tap shrink-0"
                          >
                            <ProductImage
                              src={p.imageUrl}
                              alt={productTitle(p)}
                              width={160}
                              className="size-14"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenProduct(p)}
                            className="tap flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-[10px] text-muted-foreground">
                                {brandById(p.brand)?.name} · {p.category}
                              </span>
                              <span className="line-clamp-2 text-[12px] font-semibold leading-tight">
                                {productTitle(p)}
                              </span>
                              <span className="block text-[12px] font-bold">
                                {formatMinor(p.price, info.symbol)}
                                {p.originalPrice ? (
                                  <s className="ml-1 text-[9px] font-normal text-muted-foreground">
                                    {formatMinor(p.originalPrice, info.symbol)}
                                  </s>
                                ) : null}
                                <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                                  ≈ {formatIdrShort(toIdr(p.price, rate))}
                                </span>
                              </span>
                              <span className="block text-[10px] text-muted-foreground">
                                {soldLabel(p)}
                              </span>
                            </span>
                            <span
                              style={accent}
                              className="ios-btn min-h-7 bg-brand-red px-2.5 text-[11px] text-white"
                            >
                              Titip
                            </span>
                          </button>
                        </div>
                      )}
                    </motion.li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      ) : (
        <div className="mt-4 flex flex-col items-center px-4 text-center">
          <ShoppingBag className="size-10 text-brand-red" aria-hidden="true" />
          <h2 className="mt-2 text-[16px] font-bold">{info.name} segera hadir</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Kami mulai dari Jepang. Daftar supaya dikabari saat {info.name} dibuka.
          </p>
          <div className="mt-3 flex w-full max-w-xs flex-col gap-2">
            <TravelWaitlistCard
              feature="shopper"
              label="Titip Belanja"
              sub={`${info.name} segera hadir`}
              icon={ShoppingBag}
              trigger={(open) => (
                <button
                  type="button"
                  onClick={open}
                  className="tap ios-btn w-full bg-brand-red text-white"
                >
                  Kabari saya
                </button>
              )}
            />
            <button
              type="button"
              onClick={() => void pickCountry(firstOpen)}
              className="tap ios-btn w-full bg-secondary"
            >
              Kembali ke {countryByCode(firstOpen)?.name}
            </button>
          </div>
        </div>
      )}

      {faqSection}

      <div aria-hidden="true" className="h-[calc(3rem+env(safe-area-inset-bottom))]" />
      <ShopperNav active={sheet === "cart" ? "cart" : "shop"} onCart={openCart} />

      {/* Cart bar */}
      <FixedLayer>
        <AnimatePresence>
          {cart.length > 0 && (
            <motion.div
              ref={cartBar}
              key="cart"
              initial={{ y: 90, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 90, opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md px-4"
            >
              <div className="flex items-center gap-2 rounded-2xl bg-foreground p-2 pl-3 text-background shadow-lg">
                <span
                  style={accent}
                  className="flex min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-[11px] font-bold text-white"
                >
                  {cartCount(cart)}
                </span>
                <span className="flex-1 text-[13px] font-semibold">
                  {formatIdr(quote.totalIdr)}
                </span>
                <button
                  type="button"
                  onClick={() => setSheet("cart")}
                  className="tap ios-btn min-h-8 bg-background text-foreground"
                >
                  Tinjau
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </FixedLayer>

      <MarketSheet
        item={openMarket}
        money={money}
        config={config}
        onClose={() => setOpenMarket(null)}
        onAdded={flyToCart}
      />
      <ImageViewer
        open={viewer !== null}
        title={viewer ? productTitle(viewer.product) : ""}
        images={viewer ? productGallery(viewer.product, viewer.color) : []}
        index={0}
        onClose={() => setViewer(null)}
        footer={
          viewer?.titip ? (
            <button
              type="button"
              className="ios-btn min-h-10 w-full bg-brand-red text-[14px] text-white"
              onClick={() => {
                setOpenProduct(viewer.product);
                setViewer(null);
              }}
            >
              Titip barang ini
            </button>
          ) : null
        }
      />
      <ProductSheet
        product={openProduct}
        money={money}
        config={config}
        onClose={() => setOpenProduct(null)}
        onAdded={flyToCart}
      />
      <FilterSheet
        open={sheet === "filter"}
        onOpenChange={(o) => setSheet(o ? "filter" : null)}
        filters={filters}
        setFilters={update}
        country={country}
        onCountry={(c) => void pickCountry(c)}
        config={config}
        money={money}
        maxCatalogPrice={maxPrice}
        resultCount={results.length}
        onRequestBrand={(name) => {
          setSheet(null);
          setRequestBrand(name);
        }}
      />
      <SortSheet
        open={sheet === "sort"}
        onOpenChange={(o) => setSheet(o ? "sort" : null)}
        value={filters.sort}
        onChange={(sort) => update({ ...filters, sort })}
      />
      <CartSheet
        open={sheet === "cart"}
        onOpenChange={(o) => {
          setSheet(o ? "cart" : null);
          if (!o && cartRequested) onCartHandled?.();
        }}
        cart={cart}
        country={cartCountry}
        money={cartMoney}
        config={config}
      />
      <NewMessageSheet
        open={requestBrand !== null}
        initialText={requestBrand ? brandRequestDraft(requestBrand) : ""}
        onClose={() => setRequestBrand(null)}
      />
    </Page>
  );
}

function BrandStory({
  label,
  brand,
  selected,
  muted = false,
  badge,
  onClick,
}: {
  label: string;
  brand: "all" | ShopperProduct["brand"];
  selected: boolean;
  muted?: boolean;
  /** Small tag under the logo: "Soon" for waitlist brands, "Tim" for team-quoted ones. */
  badge?: string;
  onClick: () => void;
}) {
  const tag = badge ?? (muted ? "Soon" : null);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="tap w-14 shrink-0 text-center"
    >
      <span className="relative mx-auto flex justify-center py-1">
        <BrandBubble brand={brand} selected={selected} muted={muted} />
        {tag ? (
          <span
            className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 rounded-full px-1.5 py-px text-[8px] font-bold leading-none ${
              muted ? "bg-foreground text-background" : "bg-brand-red text-white"
            }`}
          >
            {tag}
          </span>
        ) : null}
      </span>
      <span className="block text-[10px] font-semibold">{label}</span>
    </button>
  );
}

function BrandBanner({
  brand,
  products,
}: {
  brand: ShopperProduct["brand"];
  products: ShopperProduct[];
}) {
  const info = brandById(brand)!;
  const own = products.filter((p) => p.brand === brand);
  const avg = own.length ? Math.round(own.reduce((s, p) => s + p.price, 0) / own.length) : 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      style={{ background: info.color }}
      className="mt-1 flex items-center gap-2.5 rounded-2xl p-2.5 text-white"
    >
      <span className="flex size-10 items-center justify-center rounded-xl bg-white/20 text-[14px] font-extrabold">
        {info.monogram}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-bold leading-tight">{info.name} Jepang</span>
        <span className="block text-[10px] opacity-85">
          {own.length} produk · rata-rata {formatMinor(avg, "¥")} · tiba 7–14 hari
        </span>
      </span>
    </motion.div>
  );
}

function Rail({
  title,
  subtitle,
  items,
  money,
  meta,
  onOpen,
  onZoom,
}: {
  title: string;
  subtitle: string;
  items: ShopperProduct[];
  money: { symbol: string; rate: number };
  meta: (p: ShopperProduct) => string;
  onOpen: (p: ShopperProduct) => void;
  onZoom: (p: ShopperProduct) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="mt-3">
      <h2 className="text-[14px] font-bold leading-tight">{title}</h2>
      <p className="mb-1.5 text-[10px] text-muted-foreground">{subtitle}</p>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {items.map((p, i) => (
          <div key={p.id} className="relative w-[106px] shrink-0 text-left">
            <span className="pointer-events-none absolute left-1.5 top-0 z-10 text-[28px] font-extrabold leading-none text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.4)]">
              {i + 1}
            </span>
            <button
              type="button"
              aria-label={`Lihat foto ${productTitle(p)}`}
              onClick={() => onZoom(p)}
              className="tap block w-full"
            >
              <ProductImage
                src={p.imageUrl}
                alt={productTitle(p)}
                width={320}
                className="aspect-square w-full"
              >
                <SaleTag product={p} />
              </ProductImage>
            </button>
            <button type="button" onClick={() => onOpen(p)} className="tap block w-full text-left">
              <span className="mt-1 line-clamp-2 block text-[11px] font-semibold leading-tight">
                {productTitle(p)}
              </span>
              <span className="block text-[12px] font-bold">
                {formatMinor(p.price, money.symbol)}
              </span>
              <span className="block text-[10px] text-muted-foreground">
                ≈ {formatIdrShort(toIdr(p.price, money.rate))}
              </span>
              <span className="block text-[9px] text-muted-foreground">{meta(p)}</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function ListSkeleton() {
  return (
    <div className="mt-3 space-y-2" aria-busy="true" aria-label="Memuat produk">
      <div className="h-4 w-32 animate-pulse rounded bg-secondary" />
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 w-[106px] shrink-0 animate-pulse rounded-xl bg-secondary" />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[72px] animate-pulse rounded-2xl bg-secondary" />
      ))}
    </div>
  );
}
