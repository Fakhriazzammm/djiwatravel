import { useEffect, useState } from "react";
import { listAdminFirstySubscriptions } from "@/lib/firsty-subscriptions.fn";

const INVOICE: Record<string, string> = {
  PAID: "lunas",
  PENDING: "menunggu bayar",
  VOID: "hangus",
};
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

/** Subscriptions customers bought at checkout: status, next renewal and the latest invoice. */
export function AdminFirstySubscriptionList() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listAdminFirstySubscriptions>> | null>(
    null,
  );
  useEffect(() => {
    listAdminFirstySubscriptions().then(setRows, () => setRows([]));
  }, []);
  if (!rows) return null;
  return (
    <div
      className="rounded-xl border border-border/70 bg-secondary/40 p-3 text-[13px]"
      data-testid="firsty-subscription-list"
    >
      <div className="mb-1 font-semibold">Langganan berjalan ({rows.length})</div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Belum ada. Nyalakan kolom Langganan di tabel untuk membuka opsinya di checkout.
        </p>
      ) : (
        <ul className="space-y-1">
          {rows.map((x) => (
            <li key={x.subscriptionReference} className="rounded-lg bg-surface px-3 py-1.5">
              <a href={`/admin/orders/${x.orderId}`} className="font-medium underline">
                {x.orderCode}
              </a>
              {" · "}
              {x.planName}
              <span className="block text-xs text-muted-foreground">
                {x.status}
                {x.nextRenewalAt ? ` · perpanjang ${day(x.nextRenewalAt)}` : ""}
                {x.invoiceStatus ? ` · tagihan ${INVOICE[x.invoiceStatus] ?? x.invoiceStatus}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
