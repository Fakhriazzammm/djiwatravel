import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { PromoSlide } from "@/lib/home-esim-config";

const INTERVAL_MS = 5000;
const GRADIENTS = [
  "bg-[linear-gradient(135deg,#c4262e,#e8683a)]",
  "bg-[linear-gradient(135deg,#1f2a44,#c4262e)]",
  "bg-[linear-gradient(135deg,#7a1b22,#d98a2b)]",
];

/**
 * Promo slider under the hero. Slides scroll-snap horizontally (swipe works natively) and advance
 * on their own until the customer touches it or prefers reduced motion.
 */
export function HomePromoSlider({ slides }: { slides: PromoSlide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      const el = track.current;
      if (!el) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % slides.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  if (slides.length === 0) return <div className="-mt-6" />;

  return (
    <section
      data-testid="home-promo-slider"
      aria-roledescription="carousel"
      aria-label="Promo"
      className="relative z-[4] -mt-6"
      onPointerDown={() => setPaused(true)}
    >
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-3xl shadow-[0_10px_28px_rgb(196_38_46/0.3)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((s, i) => (
          <Link
            key={s.id}
            to={s.href}
            aria-roledescription="slide"
            aria-label={`${i + 1} dari ${slides.length}: ${s.title}`}
            className={`relative flex min-h-[148px] w-full shrink-0 snap-center flex-col justify-between overflow-hidden p-3.5 text-white ${GRADIENTS[i % GRADIENTS.length]}`}
          >
            {s.imageUrl && (
              <>
                <img
                  src={s.imageUrl}
                  alt=""
                  loading={i === 0 ? "eager" : "lazy"}
                  className="absolute inset-0 size-full object-cover"
                />
                <span className="absolute inset-0 bg-[linear-gradient(90deg,rgb(70_12_22/0.88),rgb(70_12_22/0.55)_45%,rgb(70_12_22/0)_80%)]" />
              </>
            )}
            {s.mascotUrl && (
              <img
                src={s.mascotUrl}
                alt=""
                loading={i === 0 ? "eager" : "lazy"}
                className="pointer-events-none absolute bottom-1 right-1 h-[118px] w-auto drop-shadow-[0_6px_10px_rgb(0_0_0/0.3)]"
              />
            )}
            <span className="relative max-w-[62%]">
              <span className="block text-[17px] font-bold leading-tight">{s.title}</span>
              {s.subtitle && (
                <span className="mt-1 block text-xs leading-snug text-white/85">{s.subtitle}</span>
              )}
            </span>
            <span className="relative mt-2 inline-flex min-h-9 w-fit items-center rounded-full bg-white px-4 text-[13px] font-bold text-brand-red">
              {s.ctaLabel}
            </span>
          </Link>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="pointer-events-none absolute right-3 top-2.5 flex gap-1" aria-hidden="true">
          {slides.map((s, i) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full bg-white transition-all ${i === index ? "w-4" : "w-1.5 opacity-50"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
