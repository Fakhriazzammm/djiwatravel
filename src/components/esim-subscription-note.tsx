import { useEffect, useState } from "react";
import { getMemberFirstySubscription } from "@/lib/firsty-subscriptions.fn";

type Sub = Awaited<ReturnType<typeof getMemberFirstySubscription>>;
const LABEL: Record<string, string> = {
  pending: "Menunggu eSIM aktif",
  active: "Aktif",
  suspended: "Dijeda",
};

/** Customer's own data subscription on this eSIM: status and next renewal, read-only. */
export function EsimSubscriptionNote({ orderId }: { orderId: string }) {
  const [sub, setSub] = useState<Sub>(null);
  useEffect(() => {
    getMemberFirstySubscription({ data: { orderId } }).then(setSub, () => setSub(null));
  }, [orderId]);
  if (!sub) return null;
  return (
    <section className="mt-2.5 rounded-2xl bg-surface px-4 py-3 text-[13px]" data-testid="esim-subscription">
      <div className="font-medium">{sub.planName}</div>
      <div className="text-muted-foreground">
        {LABEL[sub.status] ?? sub.status}
        {sub.nextRenewalAt ? ` · perpanjang ${new Date(sub.nextRenewalAt).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}` : ""}
      </div>
    </section>
  );
}
