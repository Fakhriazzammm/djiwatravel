import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installReminderStage,
  renderEmail,
  unsubscribeToken,
  unsubscribeUrl,
  verifyUnsubscribeToken,
} from "@/lib/email-automation";

afterEach(() => vi.unstubAllEnvs());

describe("unsubscribe token", () => {
  it("is null without a secret", () => {
    vi.stubEnv("TRAVEL_UNSUBSCRIBE_SECRET", "");
    expect(unsubscribeToken("a@b.id")).toBeNull();
    expect(verifyUnsubscribeToken("a@b.id", "x".repeat(16))).toBe(false);
  });

  it("verifies only the matching email and ignores case", () => {
    vi.stubEnv("TRAVEL_UNSUBSCRIBE_SECRET", "test-secret-value");
    const token = unsubscribeToken("A@B.id")!;
    expect(verifyUnsubscribeToken("a@b.id", token)).toBe(true);
    expect(verifyUnsubscribeToken("c@b.id", token)).toBe(false);
    expect(verifyUnsubscribeToken("a@b.id", "0".repeat(token.length))).toBe(false);
    expect(unsubscribeUrl("https://djiwatravel.com", "a@b.id")).toContain("/unsubscribe?e=");
  });
});

describe("installReminderStage", () => {
  it("fires at D+1 and D+3 only", () => {
    expect([0, 1, 2, 3, 4, 10].map(installReminderStage)).toEqual([null, 1, 1, 2, 2, null]);
  });
});

describe("renderEmail", () => {
  it("escapes HTML in user-controlled text", () => {
    const out = renderEmail({
      title: "<b>x</b>",
      paragraphs: ["<script>alert(1)</script>"],
      cta: { label: "Buka", href: "https://djiwatravel.com" },
      unsubscribeHref: null,
    });
    expect(out.html).not.toContain("<script>");
    expect(out.html).not.toContain("<b>x</b>");
  });
});
