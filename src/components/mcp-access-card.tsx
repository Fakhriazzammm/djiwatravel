import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

type Connection = {
  client_id: string;
  client_name: string;
  scopes: string[] | null;
  connected_at: string;
};

const SCOPE_LABEL: Record<string, string> = {
  "orders:read": "melihat pesanan",
  "esim:read": "melihat eSIM & kuota",
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/**
 * Kartu "Akses AI" di Profil: hanya muncul kalau ada aplikasi AI yang tersambung lewat OAuth.
 * Setiap baris bisa dicabut, dan pencabutan langsung mematikan token di server.
 */
export function McpAccessCard() {
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/mcp-connections", { credentials: "include" })
      .then((response) => (response.ok ? response.json() : { connections: [] }))
      .then((payload: { connections?: Connection[] }) => {
        if (alive) setConnections(payload.connections ?? []);
      })
      .catch(() => {
        if (alive) setConnections([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!connections || connections.length === 0) return null;

  const revoke = async (clientId: string) => {
    setBusy(clientId);
    try {
      await fetch("/api/mcp-connections", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ client_id: clientId }),
      });
      setConnections((current) => (current ?? []).filter((item) => item.client_id !== clientId));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mt-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-[15px] font-bold">Akses AI</h2>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        Aplikasi AI yang bisa melihat pesanan, eSIM, dan kuotamu. Cabut kalau tidak dipakai lagi.
      </p>
      <ul className="mt-3 space-y-2">
        {connections.map((item) => (
          <li
            key={item.client_id}
            className="flex items-start gap-3 rounded-xl bg-muted/50 px-3 py-2.5"
          >
            <span className="flex-1">
              <span className="block text-[14px] font-semibold">{item.client_name}</span>
              <span className="block text-[12.5px] text-muted-foreground">
                {(item.scopes ?? []).map((scope) => SCOPE_LABEL[scope] ?? scope).join(", ") ||
                  "katalog"}{" "}
                · tersambung {formatDate(item.connected_at)}
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-brand-red"
              disabled={busy === item.client_id}
              onClick={() => void revoke(item.client_id)}
            >
              {busy === item.client_id ? "Mencabut…" : "Cabut"}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
