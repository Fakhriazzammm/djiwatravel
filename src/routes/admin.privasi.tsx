import { createFileRoute } from "@tanstack/react-router";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { formatAdminDateTime } from "@/lib/admin-display";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminConsent } from "@/lib/consent.fn";
import { CONSENT_LABEL, CONSENT_FEATURES } from "@/lib/consent";

export const Route = createFileRoute("/admin/privasi")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminConsent(),
  component: AdminPrivacy,
});

const SOURCE_LABEL: Record<string, string> = {
  prompt: "Popup setelah masuk",
  settings: "Profil › Privasi",
  just_in_time: "Saat memakai fitur",
};

function AdminPrivacy() {
  const data = Route.useLoaderData();
  return (
    <AdminShell
      title="Privasi & persetujuan"
      subtitle="Ringkasan persetujuan data akun. Hanya baca: persetujuan milik pelanggan dan hanya pelanggan yang bisa mengubahnya."
    >
      <div className="space-y-3">
        <AdminStatStrip
          columns={3}
          items={[
            { label: "Sudah menjawab", value: data.prompts.answered, tone: "good" },
            { label: "Menunda", value: data.prompts.snoozed },
            { label: "Akun tercatat", value: data.prompts.total },
          ]}
        />

        <AdminSurface className="p-3">
          <section aria-label="Per tujuan">
            <SectionHeading title="Per tujuan" />
            <div className="mt-2 divide-y divide-border/70">
              {data.purposes.map((row) => (
                <div key={row.purpose} className="flex min-h-12 items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold">{CONSENT_LABEL[row.purpose]}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {CONSENT_FEATURES[row.purpose].join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1">
                    <StatusPill tone="good">{row.granted} setuju</StatusPill>
                    <StatusPill>{row.withdrawn} menarik</StatusPill>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Versi teks persetujuan: {data.version}. Analitik tidak dihitung di sini karena itu
              pilihan banner cookie di tiap perangkat.
            </p>
          </section>
        </AdminSurface>

        <AdminSurface className="p-3">
          <section aria-label="Perubahan terbaru">
            <SectionHeading title="Perubahan terbaru" />
            {data.recent.length === 0 ? (
              <p className="mt-2 rounded-xl bg-secondary/60 p-3 text-center text-sm text-muted-foreground">
                Belum ada persetujuan yang tercatat.
              </p>
            ) : (
              <>
                <div className="mt-2.5 hidden overflow-hidden rounded-xl border border-border/70 sm:block">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-secondary/60 text-[11px] text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Akun</th>
                        <th className="px-3 py-2 font-medium">Tujuan</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 font-medium">Sumber</th>
                        <th className="px-3 py-2 text-right font-medium">Waktu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {data.recent.map((row, index) => (
                        <tr key={`${row.ref}-${row.purpose}-${index}`}>
                          <td className="px-3 py-2.5 text-muted-foreground">akun #{row.ref}</td>
                          <td className="px-3 py-2.5 font-semibold">
                            {CONSENT_LABEL[row.purpose]}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusPill tone={row.granted ? "good" : "neutral"}>
                              {row.granted ? "Setuju" : "Menarik"}
                            </StatusPill>
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            {SOURCE_LABEL[row.source] ?? row.source}
                          </td>
                          <td className="px-3 py-2.5 text-right text-muted-foreground">
                            {formatAdminDateTime(row.at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-2 divide-y divide-border/70 sm:hidden">
                  {data.recent.map((row, index) => (
                    <div
                      key={`${row.ref}-${row.purpose}-${index}`}
                      className="space-y-1 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <b className="min-w-0 flex-1 truncate text-[13px]">
                          {CONSENT_LABEL[row.purpose]}
                        </b>
                        <StatusPill tone={row.granted ? "good" : "neutral"}>
                          {row.granted ? "Setuju" : "Menarik"}
                        </StatusPill>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        akun #{row.ref} · {SOURCE_LABEL[row.source] ?? row.source} ·{" "}
                        {formatAdminDateTime(row.at)}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </AdminSurface>
      </div>
    </AdminShell>
  );
}
