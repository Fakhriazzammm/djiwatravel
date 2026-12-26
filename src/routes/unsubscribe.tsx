import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { unsubscribeEmail } from "@/lib/email-unsubscribe.fn";

export const Route = createFileRoute("/unsubscribe")({
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    e: typeof search["e"] === "string" ? search["e"] : "",
    t: typeof search["t"] === "string" ? search["t"] : "",
  }),
  component: Unsubscribe,
});

function Unsubscribe() {
  const { e, t } = Route.useSearch();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const confirm = async () => {
    setState("busy");
    try {
      await unsubscribeEmail({ data: { e, t } });
      setState("done");
    } catch {
      setState("error");
    }
  };
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-3 p-5 text-center">
      <h1 className="text-lg font-semibold">Berhenti berlangganan</h1>
      {state === "done" ? (
        <p className="text-sm text-muted-foreground">
          Selesai. Kamu tidak akan menerima email pengingat dan promo lagi. Struk dan status pesanan
          tetap dikirim.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Berhenti menerima email pengingat dan promo untuk <strong>{e || "alamat ini"}</strong>?
          </p>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={state === "busy" || !e || !t}
            className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {state === "busy" ? "Memproses…" : "Ya, berhenti"}
          </button>
          {state === "error" && (
            <p role="alert" className="text-xs text-destructive">
              Tautan tidak valid atau kedaluwarsa.
            </p>
          )}
        </>
      )}
    </main>
  );
}
