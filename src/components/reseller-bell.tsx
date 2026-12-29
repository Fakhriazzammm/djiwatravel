import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getResellerNotificationCount } from "@/lib/reseller.fn";

/** Bell with unread badge for the reseller header. Polls lightly while the page is visible. */
export function ResellerBell() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let stop = false;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      getResellerNotificationCount()
        .then((r) => !stop && setN(r.unread))
        .catch(() => undefined);
    };
    tick();
    const t = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return (
    <Link
      to="/reseller/notifikasi"
      aria-label={n > 0 ? `Notifikasi, ${n} belum dibaca` : "Notifikasi"}
      className="relative grid size-10 shrink-0 place-items-center rounded-full bg-card"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" strokeLinejoin="round" />
        <path d="M10 19a2 2 0 0 0 4 0" strokeLinecap="round" />
      </svg>
      {n > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-[18px] text-primary-foreground">
          {n > 9 ? "9+" : n}
        </span>
      )}
    </Link>
  );
}
