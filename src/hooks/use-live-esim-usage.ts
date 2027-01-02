import { useEffect } from "react";
import { refreshFirstyUsage } from "@/lib/firsty-usage-refresh.fn";
import { refreshOrdersFromServer, type Order } from "@/lib/orders";

/**
 * Live Firsty usage: pull from the provider on open, then every minute while the tab is visible.
 * The server reuses a reading younger than a minute, so this never floods Firsty.
 */
export function useLiveEsimUsage(o: Order | undefined) {
  const id = o?.id;
  const live = Boolean(
    o &&
    o.fromMemberAccount === true &&
    !o.topupForOrderId &&
    o.packageId.startsWith("firsty:") &&
    (o.status === "READY" || o.status === "INSTALLED"),
  );
  const pull = async (manual = false) => {
    if (!id || (!manual && document.visibilityState !== "visible")) return;
    const result = await refreshFirstyUsage({ data: id }).catch(() => null);
    if (manual || result?.refreshed) await refreshOrdersFromServer().catch(() => undefined);
  };
  useEffect(() => {
    if (!live) return;
    const tick = () => void pull();
    tick();
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
    // pull only reads id, which is a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, id]);
  return { live, pull };
}
