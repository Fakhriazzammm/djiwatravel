import { Check } from "lucide-react";
import {
  ARRIVAL_DAYS,
  COURIER_DAYS,
  ORDER_STEPS,
  ORDER_TIMELINE_LABEL,
  type ShopperOrderStatus,
} from "@/lib/personal-shopper";

/** Index of the step an order is on. `null` (no order yet) leaves every step upcoming. */
const stepIndex = (status: ShopperOrderStatus | null) =>
  status === null ? -1 : ORDER_STEPS.indexOf(status);

/**
 * The six-step horizontal timeline: Dibayar → Dibeli → Dikirim dari Jepang → Tiba di Indonesia →
 * Dikirim kurir → Diterima, with the 7–14 day and courier ranges bracketed underneath.
 */
export function OrderTimeline({
  status,
  brackets = true,
}: {
  status: ShopperOrderStatus | null;
  brackets?: boolean;
}) {
  const cur = stepIndex(status);
  const delivered = status === "DELIVERED";
  const last = ORDER_STEPS.length - 1;
  const progress = (delivered ? last : Math.max(cur, 0)) / ORDER_STEPS.length;
  return (
    <div>
      <ol className="relative flex" aria-label="Status pesanan">
        <span
          aria-hidden="true"
          className="absolute top-[13px] h-[3px] rounded-full bg-border"
          style={{ left: "8.333%", width: "83.333%" }}
        />
        <span
          aria-hidden="true"
          className="absolute top-[13px] h-[3px] rounded-full bg-brand-red"
          style={{ left: "8.333%", width: `${progress * 100}%` }}
        />
        {ORDER_STEPS.map((step, i) => {
          const done = i < cur || (delivered && i === cur);
          const current = i === cur && !delivered;
          return (
            <li
              key={step}
              className="relative min-w-0 flex-1 text-center"
              aria-current={current ? "step" : undefined}
            >
              <span
                className={`mx-auto flex size-7 items-center justify-center rounded-full text-[11px] font-semibold ${
                  done
                    ? `${delivered && i === last ? "bg-[#16a34a]" : "bg-brand-red"} text-white`
                    : current
                      ? "border-2 border-brand-red bg-surface ring-4 ring-brand-red/15"
                      : "bg-border text-muted-foreground"
                }`}
              >
                {done ? (
                  <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                ) : current ? (
                  <i className="size-2.5 rounded-full bg-brand-red" aria-hidden="true" />
                ) : (
                  i + 1
                )}
              </span>
              <span
                className={`mt-1.5 block min-h-6 px-px text-[10px] leading-3 ${
                  current
                    ? "font-bold text-brand-red"
                    : done
                      ? "font-medium"
                      : "text-muted-foreground"
                }`}
              >
                {ORDER_TIMELINE_LABEL[step]}
              </span>
            </li>
          );
        })}
      </ol>
      {brackets && (
        <div className="relative mt-2 h-8 text-[10px] font-semibold" aria-hidden="true">
          <span
            className="absolute top-0 h-1.5 rounded-b-md border-x-[1.5px] border-b-[1.5px] border-border"
            style={{ left: "8.333%", width: "50%" }}
          />
          <span className="absolute top-3 text-center" style={{ left: "8.333%", width: "50%" }}>
            {ARRIVAL_DAYS.min}–{ARRIVAL_DAYS.max} hari sampai Indonesia
          </span>
          <span
            className="absolute top-0 h-1.5 rounded-b-md border-x-[1.5px] border-b-[1.5px] border-border"
            style={{ left: "58.333%", width: "33.333%" }}
          />
          <span
            className="absolute top-3 text-center"
            style={{ left: "58.333%", width: "33.333%" }}
          >
            {COURIER_DAYS.min}–{COURIER_DAYS.max} hari kurir
          </span>
        </div>
      )}
    </div>
  );
}

/** Dots and lines only, for a list row. */
export function OrderTimelineMini({ status }: { status: ShopperOrderStatus }) {
  const cur = stepIndex(status);
  const delivered = status === "DELIVERED";
  return (
    <span className="flex items-center gap-[3px]" aria-hidden="true">
      {ORDER_STEPS.map((step, i) => {
        const done = i < cur || delivered;
        const current = i === cur && !delivered;
        return (
          <span key={step} className="flex flex-1 items-center gap-[3px] last:flex-none">
            <i
              className={`size-2.5 shrink-0 rounded-full border-2 ${
                current
                  ? "border-brand-red bg-surface"
                  : done
                    ? `${delivered && i === ORDER_STEPS.length - 1 ? "border-[#16a34a] bg-[#16a34a]" : "border-brand-red bg-brand-red"}`
                    : "border-border bg-border"
              }`}
            />
            {i < ORDER_STEPS.length - 1 && (
              <i
                className={`h-0.5 flex-1 ${i < cur || delivered ? "bg-brand-red" : "bg-border"}`}
              />
            )}
          </span>
        );
      })}
    </span>
  );
}
