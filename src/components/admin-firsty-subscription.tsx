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

/** Start, pause or end a Firsty subscription on this order's eSIM. Firsty reports the result by webhook. */
export function AdminFirstySubscription({ orderId }: { orderId: string }) {
  const [view, setView] = useState<View | null>(null);
  const [plan, setPlan] = useState("");
  const [when, setWhen] = useState<"now" | "period_end">("period_end");
  const [msg, setMsg] = useState<string | null>(null);
  const load = () =>
    readAdminFirstySubscription({ data: { orderId } }).then(setView, () => setView(null));
  useEffect(() => void load(), [orderId]);
  if (!view) return null;
  const sub = view.subscription;
  type Input =
    | { orderId: string; op: "start"; subscriptionPlanReference: string }
    | { orderId: string; op: "suspend" | "resume" | "terminate"; when: "now" | "period_end" };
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
      ) : view.plans.length === 0 ? (
        <p className="text-muted-foreground">Belum ada paket langganan. Buat dulu di Katalog.</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <select
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            className="rounded-lg border px-2 py-1"
          >
            <option value="">Pilih paket</option>
            {view.plans
              .filter((p) => p.active)
              .map((p) => (
                <option key={p.plan_reference} value={p.plan_reference}>
                  {p.name} · Rp{p.price_idr.toLocaleString("id-ID")}
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={!plan}
            className="rounded-lg border px-3 py-1"
            onClick={() => void act({ op: "start", orderId, subscriptionPlanReference: plan })}
          >
            Mulai langganan
          </button>
        </div>
      )}
      {msg && <p className="mt-1 text-xs text-muted-foreground">{msg}</p>}
    </div>
  );
}
