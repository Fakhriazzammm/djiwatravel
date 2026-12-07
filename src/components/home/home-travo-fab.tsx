import { Link } from "@tanstack/react-router";
import { FixedLayer } from "@/components/motion-primitives";
import { ASSISTANT_NAME } from "@/lib/trip-assistant";

/** Always-reachable entry to Travo above the tab bar; rendered only when the assistant is available. */
export function HomeTravoFab() {
  return (
    <FixedLayer>
      <Link
        to="/travo"
        data-track="home_travo_fab"
        className="tap glass fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-[max(0.875rem,calc((100vw-28rem)/2+0.875rem))] z-30 flex h-10 items-center gap-1.5 rounded-full pl-1.5 pr-3 text-xs font-bold shadow-[0_6px_18px_rgb(0_0_0/0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img
          src="/assets/home-hero/mascot-ai-v1.png"
          alt=""
          width={28}
          height={28}
          className="size-7 rounded-full object-cover"
        />
        Tanya {ASSISTANT_NAME}
      </Link>
    </FixedLayer>
  );
}
