import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { deleteAdminOrders } from "@/lib/admin-today.fn";

export type OrderRef = { kind: "esim" | "shop" | "ship"; code: string };
const keyOf = (o: OrderRef) => `${o.kind}:${o.code}`;

/** Selection + delete (single and bulk) shared by the admin order lists. */
export function useOrderDelete() {
  const router = useRouter();
  const [selected, setSelected] = useState<Record<string, OrderRef>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const list = Object.values(selected);

  const toggle = (o: OrderRef) =>
    setSelected((cur) => {
      const next = { ...cur };
      if (next[keyOf(o)]) delete next[keyOf(o)];
      else next[keyOf(o)] = o;
      return next;
    });
  const toggleAll = (all: OrderRef[]) =>
    setSelected(
      list.length === all.length ? {} : Object.fromEntries(all.map((o) => [keyOf(o), o])),
    );

  const remove = async (items: OrderRef[]) => {
    if (items.length === 0 || busy) return;
    const label = items.length === 1 ? `pesanan ${items[0]!.code}` : `${items.length} pesanan`;
    if (
      !window.confirm(
        `Hapus ${label}? Tidak bisa dibatalkan. Hanya pesanan belum dibayar/dibatalkan yang bisa dihapus.`,
      )
    )
      return;
    setBusy(true);
    setMessage(null);
    try {
      const r = await deleteAdminOrders({ data: { items } });
      setSelected({});
      setMessage(
        `${r.deleted} dihapus` +
          (r.skipped.length
            ? `, ${r.skipped.length} dilewati: ${r.skipped.map((s) => `${s.code} (${s.reason})`).join("; ")}`
            : ""),
      );
      await router.invalidate();
    } catch {
      setMessage("Gagal menghapus. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return {
    isSelected: (o: OrderRef) => Boolean(selected[keyOf(o)]),
    count: list.length,
    toggle,
    toggleAll,
    remove,
    removeSelected: () => remove(list),
    busy,
    message,
  };
}

export function OrderDeleteBar({
  state,
}: {
  state: Pick<ReturnType<typeof useOrderDelete>, "count" | "removeSelected" | "busy" | "message">;
}) {
  if (!state.count && !state.message) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border/60 bg-muted/40 px-3.5 py-2 text-xs">
      {state.count > 0 && (
        <button
          type="button"
          disabled={state.busy}
          onClick={() => void state.removeSelected()}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand-red px-2.5 py-1.5 font-semibold text-white disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" /> Hapus terpilih ({state.count})
        </button>
      )}
      {state.message && <span className="text-muted-foreground">{state.message}</span>}
    </div>
  );
}

export function RowDeleteButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label="Hapus pesanan"
      title="Hapus"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="rounded p-1 text-muted-foreground hover:bg-brand-red/10 hover:text-brand-red disabled:opacity-40"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}
