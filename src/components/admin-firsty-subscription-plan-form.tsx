import { useEffect, useState } from "react";
import { AdminSurface } from "@/components/admin-shell";
import { createFirstySubscriptionPlan, listSubscribablePlans } from "@/lib/firsty-subscriptions.fn";

type Option = { planReference: string; label: string };

/** Creates a Firsty subscription plan (1-5 data plans + renewal) and our selling price for it. */
export function AdminFirstySubscriptionPlanForm() {
  const [options, setOptions] = useState<Option[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<"month" | "day">("month");
  const [days, setDays] = useState(7);
  const [price, setPrice] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    listSubscribablePlans().then(setOptions, () => setMsg("Gagal memuat paket Firsty"));
  }, []);
  const submit = async () => {
    setBusy(true);
    try {
      const out = await createFirstySubscriptionPlan({
        data: {
          name,
          includedPlanReferences: picked,
          renewalUnit: unit,
          renewalCount: unit === "month" ? 1 : days,
          priceIdr: Number(price),
        },
      });
      setMsg(`Paket langganan dibuat: ${out.planReference}`);
      setName("");
      setPicked([]);
      setPrice("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Gagal");
    } finally {
      setBusy(false);
    }
  };
  const valid =
    name.trim().length >= 2 &&
    picked.length >= 1 &&
    picked.length <= 5 &&
    Number(price) >= 0 &&
    price !== "";
  return (
    <div className="rounded-xl border border-border/70 bg-secondary/40 p-3">
      <div className="space-y-2.5 text-[13px]" data-testid="firsty-subscription-plan-form">
        <div className="font-semibold">Paket langganan data (Firsty)</div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nama paket"
          aria-label="Nama paket"
          className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-[13px]"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Periode"
            value={unit}
            onChange={(e) => setUnit(e.target.value as "month" | "day")}
            className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-[13px]"
          >
            <option value="month">Tiap bulan</option>
            <option value="day">Tiap N hari</option>
          </select>
          {unit === "day" && (
            <input
              type="number"
              min={4}
              max={30}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              aria-label="Jumlah hari"
              className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-[13px]"
            />
          )}
          <input
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
            placeholder="Harga per periode (Rp)"
            aria-label="Harga jual per periode"
            className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-[13px]"
          />
        </div>
        <select
          value=""
          aria-label="Tambah paket data"
          onChange={(e) =>
            e.target.value &&
            picked.length < 5 &&
            !picked.includes(e.target.value) &&
            setPicked([...picked, e.target.value])
          }
          className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-[13px]"
        >
          <option value="">Tambah paket data ({picked.length}/5)</option>
          {options.map((o) => (
            <option key={o.planReference} value={o.planReference}>
              {o.label}
            </option>
          ))}
        </select>
        <ul className="space-y-1">
          {picked.map((ref) => (
            <li
              key={ref}
              className="flex items-center justify-between gap-2 rounded-lg bg-surface px-3 py-1.5"
            >
              <span>{options.find((o) => o.planReference === ref)?.label ?? ref}</span>
              <button
                type="button"
                onClick={() => setPicked(picked.filter((p) => p !== ref))}
                aria-label="Hapus"
                className="min-h-8 min-w-8 text-base"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={!valid || busy}
          onClick={() => void submit()}
          className="min-h-10 w-full rounded-lg bg-brand-red px-4 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          {busy ? "Membuat…" : "Buat paket langganan"}
        </button>
        <p className="text-xs text-muted-foreground">
          Jadwal tidak bisa diubah setelah dibuat. Hitung harga di atas modal paket, fee €0.66 per
          bulan, dan penahanan saldo.
        </p>
        {msg && <p className="text-xs">{msg}</p>}
      </div>
    </div>
  );
}
