import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Bell, LoaderCircle, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { AdminShell, AdminSurface, SectionHeading } from "@/components/admin-shell";
import { formatAdminDateTime } from "@/lib/admin-display";
import { requireAdmin } from "@/lib/admin-guard";
import {
  BODY_MAX,
  NOTIFY_AUDIENCE_INFO,
  NOTIFY_DESTINATIONS,
  NOTIFY_TEMPLATES,
  TITLE_MAX,
  isSafeNotifyHref,
  type NotifyAudience,
} from "@/lib/admin-notify-compose";
import {
  readAdminNotifyCompose,
  sendAdminNotify,
  sendAdminNotifyTest,
} from "@/lib/admin-notify-compose.fn";
import { parseRecipientEmails } from "@/lib/email-templates";

export const Route = createFileRoute("/admin/notifications-compose")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["salin"] === "string" ? { salin: search["salin"].slice(0, 60) } : {}),
  }),
  loader: () => readAdminNotifyCompose(),
  component: NotifyCompose,
});

const field =
  "mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal";
const area = "mt-1 w-full rounded-xl border border-border bg-background p-3 text-sm font-normal";

function NotifyCompose() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const { salin } = Route.useSearch();
  const copied = salin ? data.history.find((h) => h.batch === salin) : undefined;
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState(
    copied
      ? { title: copied.title, body: copied.body, href: copied.href }
      : NOTIFY_TEMPLATES[0]!.draft,
  );
  const [templateId, setTemplateId] = useState("kosong");
  const [audience, setAudience] = useState<NotifyAudience>("custom");
  const [rawEmails, setRawEmails] = useState("");
  const [busy, setBusy] = useState<"test" | "send" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);

  const parsed = useMemo(() => parseRecipientEmails(rawEmails), [rawEmails]);
  const segmentCount = data.counts.find((c) => c.audience === audience)?.count ?? 0;
  const count = audience === "custom" ? parsed.emails.length : segmentCount;
  const overLimit = count > data.max;
  const hrefOk = isSafeNotifyHref(draft.href);
  const valid = draft.title.trim().length >= 3 && draft.body.trim().length >= 5 && hrefOk;
  const preset = NOTIFY_DESTINATIONS.some((d) => d.href === draft.href);
  const icon = NOTIFY_TEMPLATES.find((t) => t.id === templateId)?.icon ?? "🔔";

  const patch = (change: Partial<typeof draft>) => {
    setDraft((d) => ({ ...d, ...change }));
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

  return (
    <AdminShell
      title="Tulis notifikasi"
      subtitle="Kirim notifikasi ke kotak masuk dan push perangkat pelanggan."
    >
      <div className="space-y-3">
        <Link
          to="/admin/notifications"
          className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-muted-foreground"
        >
          <ArrowLeft className="size-4" /> Kembali ke Notifikasi
        </Link>
        {(!data.pushConfigured || !data.pushEnabled) && (
          <p
            role="status"
            className="rounded-xl border border-[#f1d9a8] bg-[#fffaf0] p-3 text-xs text-[#78520b]"
          >
            {!data.pushConfigured
              ? "Kunci VAPID belum dikonfigurasi di server."
              : "Push dimatikan di pengaturan PWA."}{" "}
            Notifikasi tetap masuk ke kotak masuk di aplikasi, tetapi tidak muncul sebagai push.
          </p>
        )}
        {notice && (
          <p
            role={notice.error ? "alert" : "status"}
            className={`rounded-xl px-3 py-2 text-xs ${notice.error ? "bg-[#fff0ef] text-destructive" : "bg-[#e8f8ed] text-success"}`}
          >
            {notice.text}
          </p>
        )}

        <AdminSurface className="p-4">
          <SectionHeading title="1. Pilih template" />
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {NOTIFY_TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={templateId === t.id}
                onClick={() => {
                  setTemplateId(t.id);
                  setDraft(t.draft);
                  setConfirming(false);
                }}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-semibold ${templateId === t.id ? "border-primary ring-2 ring-primary/30" : "border-border"}`}
              >
                <span className="text-lg">{t.icon}</span>
                {t.name}
              </button>
            ))}
          </div>
        </AdminSurface>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="space-y-3">
            <AdminSurface className="space-y-3 p-4">
              <SectionHeading title="2. Isi notifikasi" />
              <label className="block text-xs font-semibold">
                <span className="flex justify-between">
                  Judul
                  <span className="font-normal text-muted-foreground">
                    {draft.title.length}/{TITLE_MAX}
                  </span>
                </span>
                <input
                  value={draft.title}
                  maxLength={TITLE_MAX}
                  onChange={(e) => patch({ title: e.target.value })}
                  className={field}
                />
              </label>
              <label className="block text-xs font-semibold">
                <span className="flex justify-between">
                  Isi
                  <span className="font-normal text-muted-foreground">
                    {draft.body.length}/{BODY_MAX}
                  </span>
                </span>
                <textarea
                  value={draft.body}
                  maxLength={BODY_MAX}
                  rows={3}
                  onChange={(e) => patch({ body: e.target.value })}
                  className={area}
                />
              </label>
              <label className="block text-xs font-semibold">
                Tujuan saat diketuk
                <select
                  value={preset ? draft.href : "__custom"}
                  onChange={(e) =>
                    patch({ href: e.target.value === "__custom" ? "/" : e.target.value })
                  }
                  className={field}
                >
                  {NOTIFY_DESTINATIONS.map((d) => (
                    <option key={d.href} value={d.href}>
                      {d.label} ({d.href})
                    </option>
                  ))}
                  <option value="__custom">Path lain…</option>
                </select>
              </label>
              {!preset && (
                <label className="block text-xs font-semibold">
                  Path di aplikasi
                  <input
                    value={draft.href}
                    maxLength={200}
                    onChange={(e) => patch({ href: e.target.value })}
                    aria-invalid={!hrefOk}
                    className={`${field} ${hrefOk ? "" : "border-destructive"}`}
                  />
                </label>
              )}
              {!hrefOk && (
                <p role="alert" className="text-xs text-destructive">
                  Tautan harus berupa /halaman di aplikasi.
                </p>
              )}
            </AdminSurface>

            <AdminSurface className="space-y-3 p-4">
              <SectionHeading
                title="3. Penerima"
                detail="Hanya pelanggan yang punya akun; tamu tanpa akun tidak bisa menerima notifikasi."
              />
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Penerima">
                {(Object.keys(NOTIFY_AUDIENCE_INFO) as NotifyAudience[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    role="tab"
                    aria-selected={audience === a}
                    onClick={() => {
                      setAudience(a);
                      setConfirming(false);
                    }}
                    className={`min-h-9 rounded-full px-3 text-xs font-semibold ${audience === a ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                  >
                    {NOTIFY_AUDIENCE_INFO[a].label}
                    {a !== "custom"
                      ? ` (${data.counts.find((c) => c.audience === a)?.count ?? 0})`
                      : ""}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {NOTIFY_AUDIENCE_INFO[audience].detail}
              </p>
              {audience === "custom" && (
                <div>
                  <label className="block text-xs font-semibold">
                    Email pelanggan (pisahkan dengan koma, spasi, atau baris baru)
                    <textarea
                      value={rawEmails}
                      rows={3}
                      onChange={(e) => {
                        setRawEmails(e.target.value);
                        setConfirming(false);
                      }}
                      className={area}
                    />
                  </label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {parsed.emails.length} alamat valid
                    {parsed.invalid.length ? ` · ${parsed.invalid.length} tidak valid` : ""}. Yang
                    belum punya akun akan dilewati.
                  </p>
                </div>
              )}
              {overLimit && (
                <p role="alert" className="text-xs text-destructive">
                  Maksimal {data.max} penerima sekali kirim.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!valid || busy !== null}
                  onClick={() =>
                    void run("test", async () => {
                      const r = await sendAdminNotifyTest({ data: { draft } });
                      return `Uji terkirim ke akunmu (${r.created ? "kotak masuk" : "sudah ada"}${r.pushed ? `, push ke ${r.pushed} perangkat` : ", tanpa push"}).`;
                    })
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-xs font-semibold disabled:opacity-50"
                >
                  {busy === "test" && <LoaderCircle className="size-4 animate-spin" />}
                  Kirim uji ke saya
                </button>
                {!confirming ? (
                  <button
                    type="button"
                    disabled={!valid || count === 0 || overLimit || busy !== null}
                    onClick={() => setConfirming(true)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    <Send className="size-4" />
                    Kirim ke {count} penerima
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/40 bg-[#fff0ef] p-2 text-xs">
                    <span>
                      Kirim “{draft.title}” ke <strong>{count}</strong> orang? Tidak bisa
                      dibatalkan.
                    </span>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() =>
                        void run("send", async () => {
                          const r = await sendAdminNotify({
                            data: {
                              draft,
                              audience,
                              emails: audience === "custom" ? parsed.emails : [],
                              expectedCount: count,
                            },
                          });
                          setConfirming(false);
                          return `Terkirim ke ${r.created} kotak masuk, push ke ${r.pushed} perangkat.`;
                        })
                      }
                      className="min-h-9 rounded-lg bg-destructive px-3 font-semibold text-white disabled:opacity-50"
                    >
                      {busy === "send" ? "Mengirim…" : "Ya, kirim"}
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

          <AdminSurface className="p-4 lg:sticky lg:top-3 lg:self-start">
            <SectionHeading
              title="Pratinjau"
              detail="Seperti tampilan di layar kunci dan kotak masuk."
            />
            <div className="mt-3 rounded-2xl bg-gradient-to-b from-[#3a4a63] to-[#1f2937] p-4">
              <p className="mb-2 text-center text-[11px] text-white/70">Layar kunci</p>
              <div className="flex gap-2.5 rounded-2xl bg-white/90 p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <Bell className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="flex justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>Djiwa Travel</span>
                    <span>sekarang</span>
                  </p>
                  <p className="truncate text-sm font-semibold">
                    {draft.title || "Judul notifikasi"}
                  </p>
                  <p className="line-clamp-2 text-xs text-foreground/80">
                    {draft.body || "Isi notifikasi tampil di sini."}
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-border p-3">
              <p className="mb-1.5 text-[11px] font-semibold text-muted-foreground">
                Kotak masuk di aplikasi
              </p>
              <div className="flex gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-base">
                  {icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{draft.title || "Judul notifikasi"}</p>
                  <p className="text-xs text-muted-foreground">
                    {draft.body || "Isi notifikasi tampil di sini."}
                  </p>
                  <p className="mt-1 text-[11px] text-primary">Ketuk → {draft.href || "/"}</p>
                </div>
              </div>
            </div>
          </AdminSurface>
        </div>

        <AdminSurface className="p-4">
          <SectionHeading
            title="Riwayat kiriman"
            detail={`${data.history.length} batch terakhir dari editor ini.`}
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul"
            className="mt-2 min-h-10 w-full rounded-xl border border-border bg-background px-3 text-xs"
          />
          {data.history.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">Belum ada.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {data.history
                .filter((h) => h.title.toLowerCase().includes(q.trim().toLowerCase()))
                .map((h) => {
                  const pct = (n: number) =>
                    h.recipients ? `${Math.round((n / h.recipients) * 100)}%` : "—";
                  return (
                    <li
                      key={h.batch}
                      className="flex items-start justify-between gap-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{h.title}</p>
                        <p className="tabular-nums text-muted-foreground">
                          {h.recipients} penerima · push {h.pushed} · dibaca {pct(h.read)} · klik{" "}
                          {pct(h.clicked)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatAdminDateTime(h.createdAt)} · {h.by}
                        </p>
                      </div>
                      <Link
                        to="/admin/notifications-compose"
                        search={{ salin: h.batch }}
                        className="shrink-0 text-xs font-semibold text-primary"
                      >
                        Salin
                      </Link>
                    </li>
                  );
                })}
            </ul>
          )}
        </AdminSurface>
      </div>
    </AdminShell>
  );
}
