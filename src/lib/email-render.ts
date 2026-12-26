import { escapeEmailHtml } from "./esim-preorder-email";

export type RenderedEmail = { html: string; text: string };

export type EmailHero = { src: string; alt: string };

/**
 * One shared, email-client-safe layout (inline styles only, no SVG/WebP) used by every automated
 * email and by the Admin editor preview, so what the Admin sees is what customers receive.
 * All dynamic text is escaped.
 */
export function renderEmail(input: {
  title: string;
  paragraphs: string[];
  rows?: Array<[string, string]>;
  cta?: { label: string; href: string };
  hero?: EmailHero | null;
  accent?: string;
  preheader?: string;
  unsubscribeHref?: string | null;
}): RenderedEmail {
  const rows = input.rows ?? [];
  const accent = /^#[0-9a-f]{6}$/i.test(input.accent ?? "") ? (input.accent as string) : "#b4232f";
  const esc = escapeEmailHtml;
  const hero = input.hero
    ? `<div style="background:#fdf1ef;padding:20px 16px 8px;text-align:center"><img src="${esc(input.hero.src)}" alt="${esc(input.hero.alt)}" height="140" style="height:140px;width:auto;max-width:80%;border:0;display:inline-block"></div>`
    : "";
  const html = `<div style="background:#f4efec;padding:16px 8px;font-family:Arial,Helvetica,sans-serif">${
    input.preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(input.preheader)}</div>`
      : ""
  }<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;line-height:1.6;color:#202124"><div style="background:${accent};padding:10px 20px;color:#fff;font-size:13px;font-weight:bold;letter-spacing:.3px">Djiwa Travel</div>${hero}<div style="padding:16px 20px 20px"><h1 style="font-size:20px;line-height:1.3;margin:4px 0 12px">${esc(input.title)}</h1>${input.paragraphs
    .map((p) => `<p style="margin:0 0 12px;font-size:15px">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("")}${
    rows.length
      ? `<table style="border-collapse:collapse;width:100%;margin:8px 0 12px;border-top:1px solid #eee">${rows
          .map(
            ([k, v]) =>
              `<tr><td style="padding:8px 0;color:#5f6368;border-bottom:1px solid #eee">${esc(k)}</td><td style="padding:8px 0;text-align:right;border-bottom:1px solid #eee"><strong>${esc(v)}</strong></td></tr>`,
          )
          .join("")}</table>`
      : ""
  }${
    input.cta
      ? `<p style="margin:16px 0 4px"><a href="${esc(input.cta.href)}" style="display:inline-block;padding:12px 20px;background:${accent};color:#fff;text-decoration:none;border-radius:10px;font-weight:bold">${esc(input.cta.label)}</a></p>`
      : ""
  }</div><div style="padding:12px 20px 16px;border-top:1px solid #eee;font-size:12px;color:#80868b">Djiwa Travel · eSIM, Titip Belanja, dan Kirim Barang untuk perjalananmu.${
    input.unsubscribeHref
      ? `<br>Tidak mau menerima email pengingat dan promo? <a href="${esc(input.unsubscribeHref)}" style="color:#80868b">Berhenti berlangganan</a>.`
      : ""
  }</div></div></div>`;
  const text = [
    input.title,
    "",
    ...input.paragraphs,
    ...(rows.length ? ["", ...rows.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(input.cta ? ["", `${input.cta.label}: ${input.cta.href}`] : []),
    ...(input.unsubscribeHref ? ["", `Berhenti berlangganan: ${input.unsubscribeHref}`] : []),
  ].join("\n");
  return { html, text };
}

export function formatIdr(value: number) {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}
