import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { requireAdmin } from "@/lib/admin-guard";
import { formatAdminDateTime } from "@/lib/admin-display";
import {
  adminTemplateAction,
  getAdminTemplates,
  saveAdminTemplatesConfig,
} from "@/lib/trip-templates.fn";

export const Route = createFileRoute("/admin/templates")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminTemplates(),
  component: AdminTemplates,
});

const input = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-[13px]";
const small =
  "min-h-9 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50";
const section = "p-4";
const tone = (status: string) =>
  status === "published" ? "good" : status === "hidden" ? "danger" : "neutral";
const STATUS: Record<string, string> = {
  published: "Tayang",
  unpublished: "Nonaktif",
  hidden: "Disembunyikan",
};

type Action = "hide" | "restore" | "feature" | "unfeature" | "delete" | "dismiss_reports";

function AdminTemplates() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ id: string; action: Action; label: string } | null>(
    null,
  );
  const [reason, setReason] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = data.templates.find((t) => t.id === selectedId) ?? null;
  const [config, setConfig] = useState(data.config);
  const [configReason, setConfigReason] = useState("");

  async function run(id: string, action: Action, why: string) {
    setBusy(true);
    setNotice(null);
    try {
      await adminTemplateAction({ data: { id, action, reason: why } });
      setPending(null);
      setReason("");
      setNotice("Tersimpan.");
      await router.invalidate();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Aksi gagal.");
    } finally {
      setBusy(false);
    }
  }
  const ask = (id: string, action: Action, label: string) => {
    setReason("");
    setPending({ id, action, label });
  };

  async function saveConfig() {
    setBusy(true);
    setNotice(null);
    try {
      const result = await saveAdminTemplatesConfig({
        data: { config, reason: configReason, expectedVersion: data.version },
      });
      if (!result.ok) setNotice("Pengaturan berubah di tempat lain. Muat ulang dan coba lagi.");
      else {
        setNotice("Pengaturan template tersimpan.");
        setConfigReason("");
      }
      await router.invalidate();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal menyimpan pengaturan.");
    } finally {
      setBusy(false);
    }
  }

  const reasonForm = (
    <form
      className="mt-2 flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) void run(pending.id, pending.action, reason);
      }}
    >
      <input
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder={`Alasan ${pending?.label ?? ""} (min. 4 karakter)`}
        aria-label="Alasan"
        className={input}
        required
        minLength={4}
      />
      <button type="submit" disabled={busy} className={small}>
        Kirim
      </button>
      <button type="button" className={small} onClick={() => setPending(null)}>
        Batal
      </button>
    </form>
  );

  const actions = (t: (typeof data.templates)[number]) => (
    <div className="flex flex-wrap gap-1.5">
      {t.status === "hidden" ? (
        <button className={small} onClick={() => ask(t.id, "restore", "pulihkan")}>
          Pulihkan
        </button>
      ) : (
        <button className={small} onClick={() => ask(t.id, "hide", "sembunyikan")}>
          Sembunyikan
        </button>
      )}
      <button
        className={small}
        onClick={() => ask(t.id, t.featured ? "unfeature" : "feature", "unggulan")}
      >
        {t.featured ? "Lepas unggulan" : "Jadikan unggulan"}
      </button>
      <button className={small} onClick={() => ask(t.id, "delete", "hapus")}>
        Hapus
      </button>
    </div>
  );

  return (
    <AdminShell
      title="Template Itinerary"
      subtitle="Pantau template buatan member dan Travo, tangani laporan, dan atur batasnya."
    >
      <div className="space-y-3">
        {notice && (
          <p role="status" className="rounded-xl bg-secondary p-3 text-sm">
            {notice}
          </p>
        )}
        <AdminStatStrip
          columns={5}
          items={[
            { label: "Tayang", value: data.stats.published },
            { label: "Disusun Travo", value: data.stats.byTravo },
            { label: "Dipakai 7 hari", value: data.stats.uses7d },
            { label: "Dipakai total", value: data.stats.usesTotal },
            { label: "Draf Travo 7 hari", value: data.stats.drafts7d },
          ]}
        />

        <AdminSurface className={section}>
          <SectionHeading
            title="Pengaturan"
            detail="Komisi pembuat template memakai program Affiliate: tautan template membawa kode affiliate pembuatnya."
          />
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["enabled", "Fitur template aktif"],
                ["showTile", "Tampilkan pintasan Itinerary di Home & Explore"],
                ["shareToFeed", "Bagikan template baru ke timeline Feeds"],
                ["aiEnabled", "Travo boleh membuat draf template"],
              ] as const
            ).map(([key, text]) => (
              <label key={key} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={config[key]}
                  onChange={(event) => setConfig({ ...config, [key]: event.target.checked })}
                />
                {text}
              </label>
            ))}
            {(
              [
                ["maxPerUser", "Template aktif per member", 1, 200],
                ["aiDailyDrafts", "Draf Travo per member per hari", 0, 50],
                ["dailyUses", "Pemakaian template per member per hari", 1, 200],
              ] as const
            ).map(([key, text, min, max]) => (
              <label key={key} className="text-xs">
                {text}
                <input
                  type="number"
                  min={min}
                  max={max}
                  value={config[key]}
                  onChange={(event) => setConfig({ ...config, [key]: Number(event.target.value) })}
                  className={`${input} mt-1`}
                />
              </label>
            ))}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void saveConfig();
            }}
          >
            <input
              value={configReason}
              onChange={(event) => setConfigReason(event.target.value)}
              placeholder="Alasan perubahan (min. 4 karakter)"
              aria-label="Alasan perubahan pengaturan"
              className={input}
              required
              minLength={4}
            />
            <button type="submit" disabled={busy} className={small}>
              Simpan
            </button>
          </form>
        </AdminSurface>

        <AdminSurface className={section}>
          <SectionHeading title={`Laporan terbuka (${data.reports.length})`} />
          {data.reports.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Tidak ada laporan.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {data.reports.map((report) => (
                <li key={report.id} className="py-3 text-sm">
                  <p className="font-semibold">{report.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {report.reason} · {formatAdminDateTime(report.createdAt)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a
                      className={small}
                      href={`/template/${report.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Buka
                    </a>
                    <button
                      className={small}
                      onClick={() => ask(report.templateId, "hide", "sembunyikan")}
                    >
                      Sembunyikan
                    </button>
                    <button
                      className={small}
                      onClick={() => ask(report.templateId, "dismiss_reports", "abaikan laporan")}
                    >
                      Abaikan
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>

        <div className="flex items-start gap-3">
          <AdminSurface className="min-w-0 flex-1 p-3">
            <SectionHeading title="Semua template" detail="200 terbaru." />
            <div className="xl:hidden">{pending && reasonForm}</div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-2 font-medium">Template</th>
                    <th className="px-2.5 py-2 font-medium">Pembuat</th>
                    <th className="px-2.5 py-2 font-medium">Status</th>
                    <th className="px-2.5 py-2 font-medium">Dilihat / dipakai</th>
                    <th className="px-2.5 py-2 font-medium">Affiliate</th>
                    <th className="px-2.5 py-2 font-medium xl:hidden">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.templates.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedId(t.id)}
                      className={`align-top xl:cursor-pointer ${
                        selectedId === t.id ? "bg-secondary" : "hover:bg-secondary/60"
                      }`}
                    >
                      <td className="px-2.5 py-2">
                        <a
                          className="font-semibold"
                          href={`/template/${t.slug}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t.title}
                        </a>
                        <p className="text-muted-foreground">
                          {t.destinationName} · {t.days} hari
                          {t.source === "travo" ? " · Travo" : ""}
                          {t.featured ? " · Unggulan" : ""}
                        </p>
                        {t.hiddenReason && <p className="text-red-700">Alasan: {t.hiddenReason}</p>}
                      </td>
                      <td className="px-2.5 py-2">{t.ownerName ?? "—"}</td>
                      <td className="px-2.5 py-2">
                        <StatusPill tone={tone(t.status)}>
                          {STATUS[t.status] ?? t.status}
                        </StatusPill>
                        {t.openReports > 0 && (
                          <p className="mt-1 text-red-700">{t.openReports} laporan</p>
                        )}
                      </td>
                      <td className="px-2.5 py-2">
                        {t.views} / {t.uses}
                      </td>
                      <td className="px-2.5 py-2">
                        {t.affiliateCode
                          ? `${t.affiliateCode} · ${t.referrals} referral`
                          : "Belum aktif"}
                      </td>
                      <td className="px-2.5 py-2 xl:hidden">{actions(t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminSurface>
          <AdminSurface as="aside" className="sticky top-4 hidden w-[340px] shrink-0 p-4 xl:block">
            {selected ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{selected.title}</p>
                  <StatusPill tone={tone(selected.status)}>
                    {STATUS[selected.status] ?? selected.status}
                  </StatusPill>
                </div>
                <p className="text-muted-foreground">
                  {selected.destinationName} · {selected.days} hari
                  {selected.source === "travo" ? " · Travo" : ""}
                  {selected.featured ? " · Unggulan" : ""}
                </p>
                <p>Pembuat: {selected.ownerName ?? "—"}</p>
                <p>
                  Dilihat / dipakai: {selected.views} / {selected.uses}
                </p>
                <p>
                  Affiliate:{" "}
                  {selected.affiliateCode
                    ? `${selected.affiliateCode} · ${selected.referrals} referral`
                    : "Belum aktif"}
                </p>
                {selected.openReports > 0 && (
                  <p className="text-red-700">{selected.openReports} laporan</p>
                )}
                {selected.hiddenReason && (
                  <p className="text-red-700">Alasan: {selected.hiddenReason}</p>
                )}
                <a
                  className={`${small} inline-flex items-center`}
                  href={`/template/${selected.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Buka template
                </a>
                {actions(selected)}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Pilih template untuk melihat detail dan aksi.
              </p>
            )}
            {pending && reasonForm}
          </AdminSurface>
        </div>
      </div>
    </AdminShell>
  );
}
