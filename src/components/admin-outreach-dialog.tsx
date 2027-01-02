import { useEffect, useRef, useState } from "react";
import { BODY_MAX, NOTIFY_DESTINATIONS, TITLE_MAX } from "@/lib/admin-notify-compose";
import { sendAdminEmailBroadcast } from "@/lib/admin-email.fn";
import { sendAdminNotify } from "@/lib/admin-notify-compose.fn";
import { getOutreachAudience } from "@/lib/analytics-engagement.fn";
import { BLANK_DRAFT } from "@/lib/email-templates";

export type Channel = "push" | "email";
export type Outreach = {
  emails: string[];
  title: string;
  body: string;
  href: string;
  /** Omitted = both channels preselected. */
  channel?: Channel | undefined;
};
type Audience = Awaited<ReturnType<typeof getOutreachAudience>>;

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Gagal mengirim.");
const field = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs";

/** Manual send to the chosen customers over the existing push and email pipelines. */
export function OutreachDialog({ start, onClose }: { start: Outreach; onClose: () => void }) {
  const [draft, setDraft] = useState(start);
  const [push, setPush] = useState(start.channel !== "email");
  const [email, setEmail] = useState(start.channel !== "push");
  const [audience, setAudience] = useState<Audience | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);

  useEffect(() => {
    getOutreachAudience({ data: { emails: start.emails.slice(0, 300) } })
      .then(setAudience)
      .catch((e) => setNotes([errorText(e)]));
  }, [start]);

  const canPush = push && !!audience?.accounts;
  const canEmail = email && !!audience?.emailable;
  const valid = draft.title.trim().length >= 3 && draft.body.trim().length >= 5;

  async function send() {
    if (!audience) return;
    setBusy(true);
    const done: string[] = [];
    // Each channel reports on its own: one failing must not hide that the other already went out.
    if (canPush) {
      try {
        const r = await sendAdminNotify({
          data: {
            draft: { title: draft.title, body: draft.body, href: draft.href },
            audience: "custom",
            emails: audience.emails,
            expectedCount: audience.accounts,
          },
        });
        done.push(`Notifikasi: ${r.recipients} akun, ${r.pushed} push terkirim.`);
      } catch (e) {
        done.push(`Notifikasi gagal: ${errorText(e)}`);
      }
    }
    if (canEmail) {
      try {
        const r = await sendAdminEmailBroadcast({
          data: {
            name: `Analitik: ${draft.title}`.slice(0, 120),
            draft: {
              ...BLANK_DRAFT,
              subject: draft.title,
              preheader: draft.body.slice(0, 90),
              title: draft.title,
              body: draft.body,
              ctaHref: draft.href,
            },
            segment: "custom",
            emails: audience.emails,
            expectedCount: audience.emails.length,
          },
        });
        done.push(`Email: ${r.recipients} penerima diantrekan.`);
      } catch (e) {
        done.push(`Email gagal: ${errorText(e)}`);
      }
    }
    setNotes(done);
    setSent(true);
    setBusy(false);
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label="Kirim pesan ke pelanggan"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-0 text-foreground backdrop:bg-black/40"
    >
      <div className="max-h-[85vh] space-y-2 overflow-y-auto p-4">
        <p className="text-sm font-bold">Kirim ke {start.emails.length} pelanggan</p>
        <p className="truncate text-[11px] text-muted-foreground">{start.emails.join(", ")}</p>
        <input
          aria-label="Judul"
          className={field}
          maxLength={TITLE_MAX}
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
        <textarea
          aria-label="Isi pesan"
          className={field}
          rows={3}
          maxLength={BODY_MAX}
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
        <select
          aria-label="Halaman tujuan"
          className={field}
          value={draft.href}
          onChange={(e) => setDraft({ ...draft, href: e.target.value })}
        >
          {NOTIFY_DESTINATIONS.map((d) => (
            <option key={d.href} value={d.href}>
              Buka {d.label}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          {[
            {
              label: "Push notifikasi",
              on: push,
              toggle: () => setPush(!push),
              note: audience
                ? `${audience.accounts} akun · ${audience.push} push aktif`
                : "memuat…",
            },
            {
              label: "Email",
              on: email,
              toggle: () => setEmail(!email),
              note: audience ? `${audience.emailable} penerima` : "memuat…",
            },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              aria-pressed={c.on}
              disabled={sent}
              onClick={c.toggle}
              className={`rounded-xl border p-2 text-left ${c.on ? "border-brand-red bg-brand-red/10" : "border-border"}`}
            >
              <span className="block text-xs font-bold">
                {c.on ? "✓ " : ""}
                {c.label}
              </span>
              <span className="block text-[10px] text-muted-foreground">{c.note}</span>
            </button>
          ))}
        </div>
        {push && audience && audience.push < audience.accounts && (
          <p className="text-[10px] text-muted-foreground">
            Akun tanpa push aktif tetap menerima notifikasi di dalam aplikasi.
          </p>
        )}
        {notes.map((n) => (
          <p key={n} role="status" className="text-xs font-semibold">
            {n}
          </p>
        ))}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="min-h-9 rounded-xl px-3 text-xs">
            {sent ? "Tutup" : "Batal"}
          </button>
          {!sent && (
            <button
              type="button"
              disabled={busy || !valid || !(canPush || canEmail)}
              onClick={send}
              className="min-h-9 rounded-xl bg-brand-red px-4 text-xs font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Mengirim…" : "Kirim sekarang"}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
