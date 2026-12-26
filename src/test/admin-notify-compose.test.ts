import { describe, expect, it } from "vitest";
import {
  BODY_MAX,
  NOTIFY_TEMPLATES,
  TITLE_MAX,
  isSafeNotifyHref,
  notifyDraftSchema,
} from "@/lib/admin-notify-compose";

describe("notification compose", () => {
  it("only allows in-app paths", () => {
    expect(isSafeNotifyHref("/my-esim")).toBe(true);
    expect(isSafeNotifyHref("//evil.test")).toBe(false);
    expect(isSafeNotifyHref("https://evil.test")).toBe(false);
    expect(isSafeNotifyHref("javascript:alert(1)")).toBe(false);
  });

  it("every ready template is valid and fits push limits", () => {
    for (const t of NOTIFY_TEMPLATES.filter((x) => x.id !== "kosong")) {
      expect(notifyDraftSchema.safeParse(t.draft).success, t.id).toBe(true);
      expect(t.draft.title.length).toBeLessThanOrEqual(TITLE_MAX);
      expect(t.draft.body.length).toBeLessThanOrEqual(BODY_MAX);
    }
  });

  it("rejects an empty or external draft", () => {
    expect(notifyDraftSchema.safeParse({ title: "", body: "", href: "/" }).success).toBe(false);
    expect(
      notifyDraftSchema.safeParse({ title: "Halo", body: "Isi pesan", href: "https://x.test" })
        .success,
    ).toBe(false);
  });
});
