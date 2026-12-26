import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BLANK_DRAFT,
  EMAIL_IMAGES,
  EMAIL_TEMPLATES,
  parseRecipientEmails,
  renderDraft,
  resolveCtaHref,
} from "@/lib/email-templates";

const ORIGIN = "https://djiwatravel.com";

describe("email templates", () => {
  it("has unique ids and every illustration exists as a PNG in public/", () => {
    const ids = EMAIL_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(EMAIL_TEMPLATES.length).toBeGreaterThanOrEqual(8);
    for (const image of EMAIL_IMAGES) {
      expect(image.path.endsWith(".png")).toBe(true);
      expect(existsSync(join(process.cwd(), "public", image.path))).toBe(true);
    }
  });

  it("renders every template with its absolute image and a safe button", () => {
    for (const template of EMAIL_TEMPLATES) {
      const { html, text } = renderDraft(template.draft, ORIGIN, "https://x.test/u");
      expect(html).toContain(template.draft.title || template.draft.subject || "Djiwa");
      expect(html).toContain("Berhenti berlangganan");
      expect(text).toContain("Berhenti berlangganan");
      if (template.draft.image !== "none") expect(html).toContain(`${ORIGIN}/assets/`);
    }
  });

  it("escapes HTML typed into the editor", () => {
    const { html } = renderDraft(
      { ...BLANK_DRAFT, subject: "s", title: "<img onerror=x>", body: "<script>1</script>" },
      ORIGIN,
      null,
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img onerror");
  });
});

describe("resolveCtaHref", () => {
  it("accepts site paths and http(s) only", () => {
    expect(resolveCtaHref(ORIGIN, "/my-esim")).toBe(`${ORIGIN}/my-esim`);
    expect(resolveCtaHref(ORIGIN, "https://a.test/x")).toBe("https://a.test/x");
    expect(resolveCtaHref(ORIGIN, "javascript:alert(1)")).toBeNull();
    expect(resolveCtaHref(ORIGIN, "//evil.test")).toBeNull();
  });
});

describe("parseRecipientEmails", () => {
  it("dedupes, lowercases and reports invalid entries", () => {
    const r = parseRecipientEmails("A@b.id, a@b.id; c@d.com\nbad,e@f");
    expect(r.emails).toEqual(["a@b.id", "c@d.com"]);
    expect(r.invalid).toEqual(["bad", "e@f"]);
  });
});
