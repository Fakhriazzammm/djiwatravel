import { useEffect } from "react";
import { toast } from "sonner";
import { usePwaConfig } from "@/hooks/use-pwa";
import {
  autoEnablePush,
  registerAppServiceWorker,
  reloadOnControllerChange,
  syncOfflineCachePolicy,
} from "@/lib/pwa-client";
import { useBetterAuthUser } from "@/lib/use-better-auth-user";

/**
 * Mounts once at the root: registers the single service worker, offers "Perbarui" when a new
 * build is waiting, and forwards the Admin offline-cache kill switch to the worker.
 */
export function PwaRuntime() {
  const { config, loaded, pushPublicKey } = usePwaConfig();
  const { user } = useBetterAuthUser();
  const userId = user?.id;

  useEffect(() => {
    if (!userId || !loaded || !config.pushEnabled || !pushPublicKey) return;
    return autoEnablePush(pushPublicKey);
  }, [userId, loaded, config.pushEnabled, pushPublicKey]);

  useEffect(() => {
    reloadOnControllerChange();
    void registerAppServiceWorker((activate) => {
      toast("Versi baru tersedia", {
        id: "pwa-update",
        duration: Infinity,
        description: "Muat ulang untuk memakai pembaruan terbaru.",
        action: { label: "Perbarui", onClick: activate },
      });
    });
  }, []);

  useEffect(() => {
    // Wait for the real policy: the defaults must never re-enable a switched-off cache.
    if (loaded) void syncOfflineCachePolicy(config.offlineCacheEnabled);
  }, [loaded, config.offlineCacheEnabled]);

  return null;
}
