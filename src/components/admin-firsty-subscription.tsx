import { useEffect, useState } from "react";
import {
  adminFirstySubscriptionAction,
  readAdminFirstySubscription,
} from "@/lib/firsty-subscriptions.fn";
import { allowedFirstyActions } from "@/lib/firsty-subscriptions";

type View = Awaited<ReturnType<typeof readAdminFirstySubscription>>;
const LABEL = {
  suspend: "Suspend",
  resume: "Resume",
  terminate: "Akhiri",
  change_plan: "Ganti paket",
} as const;

/** Pause, resume or end the Firsty subscription an order was bought with. Firsty reports the result by webhook. */
export function AdminFirstySubscription({ orderId }: { orderId: string }) {
  const [view, setView] = useState<View | null>(null);
  const [when, setWhen] = useState<"now" | "period_end">("period_end");
  const [msg, setMsg] = useState<string | null>(null);
  const load = () =>
    readAdminFirstySubscription({ data: { orderId } }).then(setView, () => setView(null));
  useEffect(() => void load(), [orderId]);
  if (!view) return null;
  const sub = view.subscription;
  type Input = {
    orderId: string;
    op: "suspend" | "resume" | "terminate";
    when: "now" | "period_end";
  };
  const act = async (data: Input) => {
    if (data.op === "terminate" && !window.confirm("Akhiri langganan? Ini tidak bisa dibatalkan."))
      return;
    try {
      await adminFirstySubscriptionAction({ data });
      setMsg("Diterima. Status berubah setelah Firsty mengonfirmasi.");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Gagal");
    }
  };
  return (
    <div className="mt-3 border-t pt-3 text-[13px]" data-testid="firsty-subscription">
      <div className="font-medium">Langganan data</div>
      {sub ? (
        <>
          <p>
            {sub.planName ?? "Langganan"} · {sub.status}
            {sub.nextRenewalAt
              ? ` · perpanjang ${new Date(sub.nextRenewalAt).toLocaleDateString("id-ID")}`
              : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {allowedFirstyActions(sub.status)
              .filter((a) => a !== "change_plan")
              .map((a) => (
                <button
                  key={a}
                  type="button"
                  className="rounded-lg border px-3 py-1"
                  onClick={() =>
                    void act({
                      op: a as "suspend" | "resume" | "terminate",
                      orderId,
                      when: sub.status === "pending" ? "now" : when,
                    })
                  }
                >
                  {LABEL[a]}
                </button>
              ))}
            <select
              value={when}
              onChange={(e) => setWhen(e.target.value as "now" | "period_end")}
              className="rounded-lg border px-2 py-1"
            >
              <option value="period_end">Akhir periode</option>
              <option value="now">Sekarang</option>
            </select>
          </div>
        </>
      ) : (
        <p className="text-muted-foreground">Eceran. Pelanggan tidak memilih langganan.</p>
      )}
      {msg && <p className="mt-1 text-xs text-muted-foreground">{msg}</p>}
    </div>
  );
}
