import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, LoaderCircle, Monitor, Send, Smartphone } from "lucide-react";
import { useMemo, useState } from "react";
import { AdminShell, AdminSurface, SectionHeading } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/admin-guard";
import { readAdminEmail, sendAdminEmailBroadcast, sendAdminEmailTest } from "@/lib/admin-email.fn";
import { SEGMENT_INFO, type BroadcastSegment } from "@/lib/email-automation";
import {
  BLANK_DRAFT,
  EMAIL_CATEGORIES,
  EMAIL_IMAGES,
  EMAIL_TEMPLATES,
  NO_IMAGE,
  parseRecipientEmails,
  renderDraft,
  resolveCtaHref,
  type EmailDraft,
  type EmailImageChoice,
} from "@/lib/email-templates";

export const Route = createFileRoute("/admin/email-editor")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["salin"] === "string" ? { salin: search["salin"].slice(0, 60) } : {}),
    ...(typeof search["template"] === "string"
      ? { template: search["template"].slice(0, 60) }
      : {}),
  }),
  loader: () => readAdminEmail(),
  component: EmailEditor,
});

const imagePath = (id: EmailImageChoice) => EMAIL_IMAGES.find((i) => i.id === id)?.path ?? null;
const field =
  "mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal";

function EmailEditor() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const { salin, template: startTemplate } = Route.useSearch();
  // "Salin" copies a past campaign's content; "template" starts from a chosen template.
  const copied = salin ? data.broadcasts.find((b) => b.id === salin) : undefined;
  const started = startTemplate ? EMAIL_TEMPLATES.find((t) => t.id === startTemplate) : undefined;
  const [draft, setDraft] = useState<EmailDraft>(copied?.draft ?? started?.draft ?? BLANK_DRAFT);
  const [templateId, setTemplateId] = useState(started?.id ?? "kosong");
  const [category, setCategory] = useState<(typeof EMAIL_CATEGORIES)[number] | "Semua">("Semua");
  const [name, setName] = useState(copied ? `${copied.name} (salinan)` : (started?.name ?? ""));
  const [mode, setMode] = useState<"custom" | BroadcastSegment>("custom");
  const [rawEmails, setRawEmails] = useState("");
  const [width, setWidth] = useState<"mobile" | "desktop">("mobile");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState<"test" | "send" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);

  const origin = typeof window === "undefined" ? "https://djiwatravel.com" : window.location.origin;
  const parsed = useMemo(() => parseRecipientEmails(rawEmails), [rawEmails]);
  const segmentCount = data.segments.find((s) => s.segment === mode)?.count ?? 0;
  const audience = mode === "custom" ? parsed.emails.length : segmentCount;
  const ctaOk = !draft.ctaLabel.trim() || resolveCtaHref(origin, draft.ctaHref) !== null;
  const valid =
    draft.subject.trim().length >= 3 &&
    draft.title.trim().length >= 2 &&
    draft.body.trim().length >= 5 &&
    ctaOk;
  const html = useMemo(() => renderDraft(draft, origin, "#").html, [draft, origin]);

  const patch = (change: Partial<EmailDraft>) => {
    setDraft((d) => ({ ...d, ...change }));
    setConfirming(false);
  };
  const applyTemplate = (id: string) => {
    const template = EMAIL_TEMPLATES.find((t) => t.id === id);
    if (!template) return;
    setTemplateId(id);
    setDraft(template.draft);
    if (!name.trim() && id !== "kosong") setName(template.name);
    setConfirming(false);
  };

  const run = async (kind: "test" | "send", work: () => Promise<string>) => {
    setBusy(kind);
    setNotice(null);
    try {
      setNotice({ error: false, text: await work() });
      await router.invalidate();
    } catch (error) {
      setNotice({ error: true, text: error instanceof Error ? error.message : "Gagal." });
    } finally {
      setBusy(null);
    }
  };

  const templates = EMAIL_TEMPLATES.filter((t) => category === "Semua" || t.category === category);

  return (
    <AdminShell
      title="Tulis email"
      subtitle="Pilih template, ubah isi, lihat hasilnya, lalu kirim."
    >
      <div className="space-y-3">
        <Link
          to="/admin/email"
          className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-muted-foreground"
        >
          <ArrowLeft className="size-4" /> Kembali ke Email
        </Link>
        {notice && (
          <p
            role={notice.error ? "alert" : "status"}
            className={`rounded-xl px-3 py-2 text-xs ${notice.error ? "bg-[#fff0ef] text-destructive" : "bg-[#e8f8ed] text-success"}`}
          >
            {notice.text}
          </p>
        )}

        <AdminSurface className="p-4">
          <SectionHeading
            title="1. Pilih template"
            detail="Mengisi subjek, isi, gambar, dan tombol; semuanya bisa diubah."
          />
          <div
            className="mt-2 flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Kategori template"
          >
            {(["Semua", ...EMAIL_CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={category === c}
                onClick={() => setCategory(c)}
                className={`min-h-9 rounded-full px-3 text-xs font-semibold ${category === c ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {templates.map((t) => {
              const src = imagePath(t.draft.image);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={templateId === t.id}
                  onClick={() => applyTemplate(t.id)}
                  className={`overflow-hidden rounded-xl border text-left transition ${templateId === t.id ? "border-primary ring-2 ring-primary/30" : "border-border"}`}
                >
                  <span
                    className="flex h-20 items-center justify-center"
                    style={{ background: `${t.draft.accent}18` }}
                  >
                    {src && <img src={src} alt="" className="h-16 w-auto" loading="lazy" />}
                  </span>
                  <span className="block p-2">
                    <span className="block text-xs font-semibold">{t.name}</span>
                    <span className="block text-[11px] text-muted-foreground">{t.category}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </AdminSurface>

        <div className="flex gap-1.5 lg:hidden" role="tablist" aria-label="Tampilan">
          {(["edit", "preview"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`min-h-10 flex-1 rounded-xl text-xs font-semibold ${view === v ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
            >
              {v === "edit" ? "Edit" : "Pratinjau"}
            </button>
          ))}
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className={`space-y-3 ${view === "preview" ? "hidden lg:block" : ""}`}>
            <AdminSurface className="space-y-3 p-4">
              <SectionHeading title="2. Isi email" />
              <label className="block text-xs font-semibold">
                Subjek
                <input
                  value={draft.subject}
                  maxLength={150}
                  onChange={(e) => patch({ subject: e.target.value })}
                  className={field}
                />
              </label>
              <label className="block text-xs font-semibold">
                Teks pratinjau (muncul di daftar inbox)
                <input
                  value={draft.preheader}
                  maxLength={150}
                  onChange={(e) => patch({ preheader: e.target.value })}
                  className={field}
                />
              </label>
              <label className="block text-xs font-semibold">
                Judul di dalam email
                <input
                  value={draft.title}
                  maxLength={150}
                  onChange={(e) => patch({ title: e.target.value })}
                  className={field}
                />
              </label>
              <label className="block text-xs font-semibold">
                Isi (pisahkan paragraf dengan baris kosong)
                <textarea
                  value={draft.body}
                  maxLength={5000}
                  rows={7}
                  onChange={(e) => patch({ body: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-background p-3 text-sm font-normal"
                />
              </label>
              <fieldset>
                <legend className="mb-1 text-xs font-semibold">Gambar</legend>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {[
                    ...EMAIL_IMAGES.map((i) => ({
                      id: i.id as EmailImageChoice,
                      label: i.label,
                      path: i.path as string | null,
                    })),
                    { id: NO_IMAGE as EmailImageChoice, label: "Tanpa gambar", path: null },
                  ].map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      aria-pressed={draft.image === i.id}
                      onClick={() => patch({ image: i.id })}
                      className={`flex flex-col items-center rounded-xl border p-1.5 text-[10px] ${draft.image === i.id ? "border-primary ring-2 ring-primary/30" : "border-border"}`}
                    >
                      <span className="flex h-12 items-center">
                        {i.path ? (
                          <img src={i.path} alt="" className="max-h-12 w-auto" loading="lazy" />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </span>
                      <span className="mt-1 text-center leading-tight">{i.label}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold">
                  Teks tombol (kosongkan untuk tanpa tombol)
                  <input
                    value={draft.ctaLabel}
                    maxLength={40}
                    onChange={(e) => patch({ ctaLabel: e.target.value })}
                    className={field}
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Tautan tombol (/halaman atau https://…)
                  <input
                    value={draft.ctaHref}
                    maxLength={500}
                    onChange={(e) => patch({ ctaHref: e.target.value })}
                    aria-invalid={!ctaOk}
                    className={`${field} ${ctaOk ? "" : "border-destructive"}`}
                  />
                </label>
              </div>
              {!ctaOk && (
                <p role="alert" className="text-xs text-destructive">
                  Tautan harus diawali / atau https://.
                </p>
              )}
              <label className="flex items-center gap-2 text-xs font-semibold">
                Warna aksen
                <input
                  type="color"
                  value={draft.accent}
                  onChange={(e) => patch({ accent: e.target.value })}
                  className="size-9 rounded-lg border border-border"
                />
                <span className="font-normal text-muted-foreground">{draft.accent}</span>
              </label>
            </AdminSurface>

            <AdminSurface className="space-y-3 p-4">
              <SectionHeading
                title="3. Penerima"
                detail="Pengirim hanya mengirim ke yang belum berhenti langganan."
              />
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Jenis penerima">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "custom"}
                  onClick={() => {
                    setMode("custom");
                    setConfirming(false);
                  }}
                  className={`min-h-9 rounded-full px-3 text-xs font-semibold ${mode === "custom" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                >
                  Perorangan
                </button>
                {data.segments.map((s) => (
                  <button
                    key={s.segment}
                    type="button"
                    role="tab"
                    aria-selected={mode === s.segment}
                    onClick={() => {
                      setMode(s.segment);
                      setConfirming(false);
                    }}
                    className={`min-h-9 rounded-full px-3 text-xs font-semibold ${mode === s.segment ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                  >
                    {SEGMENT_INFO[s.segment].label} ({s.count})
                  </button>
                ))}
              </div>
              {mode === "custom" ? (
                <div>
                  <label className="block text-xs font-semibold">
                    Alamat email (pisahkan dengan koma, spasi, atau baris baru; maksimal 500)
                    <textarea
                      value={rawEmails}
                      rows={4}
                      onChange={(e) => {
                        setRawEmails(e.target.value);
                        setConfirming(false);
                      }}
                      className="mt-1 w-full rounded-xl border border-border bg-background p-3 text-sm font-normal"
                    />
                  </label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {parsed.emails.length} alamat valid
                    {parsed.invalid.length
                      ? ` · ${parsed.invalid.length} tidak valid: ${parsed.invalid.slice(0, 3).join(", ")}${parsed.invalid.length > 3 ? "…" : ""}`
                      : ""}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{SEGMENT_INFO[mode].detail}</p>
              )}
              <label className="block text-xs font-semibold">
                Nama internal (untuk riwayat)
                <input
                  value={name}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                  className={field}
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!valid || busy !== null}
                  onClick={() =>
                    void run(
                      "test",
                      async () =>
                        `Email uji diantrekan ke ${(await sendAdminEmailTest({ data: { draft } })).to}.`,
                    )
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-xs font-semibold disabled:opacity-50"
                >
                  {busy === "test" && <LoaderCircle className="size-4 animate-spin" />}
                  Kirim uji ke saya
                </button>
                {!confirming ? (
                  <button
                    type="button"
                    disabled={!valid || audience === 0 || name.trim().length < 2 || busy !== null}
                    onClick={() => setConfirming(true)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    <Send className="size-4" />
                    Kirim ke {audience} penerima
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/40 bg-[#fff0ef] p-2 text-xs">
                    <span>
                      Kirim “{draft.subject}” ke <strong>{audience}</strong> orang? Tidak bisa
                      dibatalkan.
                    </span>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() =>
                        void run("send", async () => {
                          const r = await sendAdminEmailBroadcast({
                            data: {
                              name: name.trim(),
                              draft,
                              segment: mode,
                              emails: mode === "custom" ? parsed.emails : [],
                              expectedCount: audience,
                            },
                          });
                          setConfirming(false);
                          return `Diantrekan untuk ${r.queued} penerima. Pengiriman berjalan bertahap tiap menit; pantau di halaman Email.`;
                        })
                      }
                      className="min-h-9 rounded-lg bg-destructive px-3 font-semibold text-white disabled:opacity-50"
                    >
                      {busy === "send" ? "Mengantre…" : "Ya, kirim"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(false)}
                      className="min-h-9 rounded-lg border border-border px-3 font-semibold"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            </AdminSurface>
          </div>

          <div className={view === "edit" ? "hidden lg:block" : ""}>
            <AdminSurface className="p-4 lg:sticky lg:top-3">
              <div className="flex items-center justify-between gap-2">
                <SectionHeading title="Pratinjau langsung" />
                <div className="flex gap-1" role="group" aria-label="Lebar pratinjau">
                  {(
                    [
                      ["mobile", Smartphone, "Ponsel"],
                      ["desktop", Monitor, "Desktop"],
                    ] as const
                  ).map(([w, Icon, label]) => (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={width === w}
                      aria-label={label}
                      onClick={() => setWidth(w)}
                      className={`grid size-9 place-items-center rounded-lg ${width === w ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                    >
                      <Icon className="size-4" />
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                <strong>{draft.subject || "(subjek kosong)"}</strong>
                {draft.preheader ? ` — ${draft.preheader}` : ""}
              </p>
              <div className="mt-2 flex justify-center overflow-hidden rounded-xl border border-border bg-[#f4efec]">
                <iframe
                  title="Pratinjau email"
                  sandbox=""
                  srcDoc={html}
                  className="h-[560px] border-0 bg-transparent"
                  style={{ width: width === "mobile" ? 375 : "100%", maxWidth: "100%" }}
                />
              </div>
            </AdminSurface>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
