import { Link } from "@tanstack/react-router";
import { Bell, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { FixedLayer } from "@/components/motion-primitives";

/**
 * Search dock: once the hero has scrolled away, a floating pill keeps search and notifications in
 * reach. It is out of the tab order while hidden.
 */
export function HomeDock({
  hint,
  unread,
  signedIn,
  onOpenSearch,
}: {
  hint: string;
  unread: number;
  signedIn: boolean;
  onOpenSearch: () => void;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const hero = document.querySelector('[data-testid="home-hero"]');
      const bottom = hero ? hero.getBoundingClientRect().bottom : 0;
      setVisible(bottom < 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <FixedLayer>
      <div
        data-testid="home-dock"
        aria-hidden={!visible}
        className={`pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] transition-transform duration-200 motion-reduce:transition-none ${
          visible ? "translate-y-0" : "-translate-y-[130%]"
        }`}
      >
        <div className="glass pointer-events-auto mx-auto flex max-w-md items-center gap-2 rounded-full py-1 pl-3.5 pr-1 shadow-[0_6px_20px_rgb(0_0_0/0.18)]">
          <button
            type="button"
            tabIndex={visible ? 0 : -1}
            onClick={onOpenSearch}
            aria-haspopup="dialog"
            className="tap flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left text-[13px] text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{hint}</span>
          </button>
          {signedIn && (
            <Link
              to="/notifications"
              tabIndex={visible ? 0 : -1}
              aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
              className="tap relative grid size-9 shrink-0 place-items-center rounded-full bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Bell className="size-4" aria-hidden="true" />
              {unread > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-red px-1 text-[10px] font-bold leading-none text-white"
                >
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
          )}
        </div>
      </div>
    </FixedLayer>
  );
}
