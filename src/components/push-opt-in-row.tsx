import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { usePwaConfig } from "@/hooks/use-pwa";
import { disablePush, enablePush, pushSubscribed, pushSupported } from "@/lib/pwa-client";
import { useBetterAuthUser } from "@/lib/use-better-auth-user";

/** Per-device push opt-in. Hidden when push is off in Admin, unconfigured on the server, or unsupported. */
export function PushOptInRow() {
  const { config, pushPublicKey } = usePwaConfig();
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSupported(pushSupported());
    void pushSubscribed().then(setOn);
  }, []);

  if (!supported || !config.pushEnabled || !pushPublicKey) return null;

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      if (on) {
        await disablePush();
        setOn(false);
      } else {
        const ok = await enablePush(pushPublicKey);
        setOn(ok);
        if (!ok)
          setError("Notifikasi belum aktif. Pastikan kamu sudah masuk dan mengizinkan notifikasi.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={on}
        data-testid="push-opt-in-row"
        className="flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-[15px]"
      >
        <Bell className="size-5 text-primary" aria-hidden="true" />
        <span className="flex-1">Notifikasi eSIM & pesanan</span>
        <span className="text-sm font-medium text-primary">{on ? "Aktif" : "Aktifkan"}</span>
      </button>
      {error ? <p className="px-4 pb-3 text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

const DISMISSED_KEY = "djiwa.push-prompt-dismissed";

/**
 * Dismissible invitation where a notification has an obvious use (eSIM saya, order status).
 * The browser permission dialog only opens after the tap.
 */
export function PushOptInPrompt() {
  const { config, pushPublicKey } = usePwaConfig();
  const { user } = useBetterAuthUser();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // A blocked permission cannot be re-asked from the page, so do not offer it.
    if (!pushSupported() || Notification.permission === "denied") return;
    try {
      if (window.localStorage.getItem(DISMISSED_KEY)) return;
    } catch {
      // storage blocked: still offer it
    }
    void pushSubscribed().then((on) => setShow(!on));
  }, []);

  if (!show || !user || !config.pushEnabled || !pushPublicKey) return null;

  const enable = async () => {
    setBusy(true);
    setFailed(false);
    const ok = await enablePush(pushPublicKey);
    setBusy(false);
    if (ok) setShow(false);
    else setFailed(true);
  };

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // storage blocked: hidden for this view only
    }
    setShow(false);
  };

  return (
    <div className="mt-3 rounded-2xl bg-surface p-3 shadow-[inset_0_0_0_1px_rgba(60,60,67,0.1)]">
      <div className="flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10">
          <Bell className="size-4 text-primary" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold">Aktifkan notifikasi</p>
          <p className="text-[11px] text-muted-foreground">
            Dikabari saat eSIM siap atau hampir habis.
          </p>
        </div>
        <button
          type="button"
          onClick={enable}
          disabled={busy}
          className="min-h-9 shrink-0 rounded-xl bg-primary px-3 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy ? "…" : "Aktifkan"}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Tutup ajakan notifikasi"
          className="grid size-9 shrink-0 place-items-center text-muted-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-[11px] text-destructive">
          Belum aktif. Izinkan notifikasi saat diminta, lalu coba lagi.
        </p>
      )}
    </div>
  );
}
