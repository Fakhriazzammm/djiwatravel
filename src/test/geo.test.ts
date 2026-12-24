import { describe, expect, it } from "vitest";
import {
  buildDestinationFacts,
  buildLlmsTxt,
  buildRobotsTxt,
  faqPageJsonLd,
  howToJsonLd,
} from "@/lib/geo";
import { DEFAULT_GEO_CONFIG, parseGeoConfig } from "@/lib/geo-config";
import { organizationJsonLd, productJsonLd } from "@/lib/seo";
import { SUPPORT_WHATSAPP_URL } from "@/lib/support-contact";
import type { ViewPackage } from "@/lib/package-view";

const pkg = (over: Partial<ViewPackage>): ViewPackage => ({
  packageCode: "P1",
  name: "Japan 5GB 7Days",
  locationCodes: ["JP"],
  volumeBytes: 5 * 1_073_741_824,
  unlimited: false,
  durationDays: 7,
  priceIdr: 99_000,
  sellable: true,
  ...over,
});

describe("GEO builders", () => {
  it("builds an answer-first summary from sellable packages only", () => {
    const f = buildDestinationFacts("Jepang", [
      pkg({}),
      pkg({ packageCode: "P2", priceIdr: 50_000, volumeBytes: 1_073_741_824, durationDays: 3 }),
      pkg({ packageCode: "P3", priceIdr: 1_000, sellable: false }),
    ]);
    expect(f.count).toBe(2);
    expect(f.cheapest?.packageCode).toBe("P2");
    expect(f.answer).toContain("Rp50.000");
    expect(f.answer).toContain("3–7 hari");
    expect(f.faqs.length).toBeGreaterThanOrEqual(4);
    expect(faqPageJsonLd(f.faqs).mainEntity).toHaveLength(f.faqs.length);
  });

  it("is safe when nothing is sellable", () => {
    const f = buildDestinationFacts("Mars", []);
    expect(f.count).toBe(0);
    expect(f.cheapest).toBeNull();
  });

  it("robots.txt opens AI bots by default and closes them on Admin switch", () => {
    const open = buildRobotsTxt(DEFAULT_GEO_CONFIG);
    expect(open).toMatch(/User-agent: GPTBot\nAllow: \//);
    expect(open).toContain("llms.txt");
    const closed = buildRobotsTxt({ aiSearchEnabled: false, aiTrainingEnabled: false });
    expect(closed).toMatch(/User-agent: PerplexityBot\nDisallow: \//);
    expect(closed).toMatch(/User-agent: ClaudeBot\nDisallow: \//);
    expect(closed).toContain("Disallow: /admin");
    expect(closed).toContain("Sitemap:");
  });

  it("permits ChatGPT, Claude and Gemini on public routes and keeps their Admin controls distinct", () => {
    const rulesFor = (robots: string, agent: string) =>
      robots.split("\n\n").find((group) => group.split("\n").includes(`User-agent: ${agent}`));

    const open = buildRobotsTxt(DEFAULT_GEO_CONFIG);
    const trainingOff = buildRobotsTxt({ aiSearchEnabled: true, aiTrainingEnabled: false });
    const searchOff = buildRobotsTxt({ aiSearchEnabled: false, aiTrainingEnabled: true });
    for (const agent of ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User"]) {
      expect(rulesFor(open, agent)).toContain("\nAllow: /\nDisallow: /admin\nDisallow: /api/");
      expect(rulesFor(trainingOff, agent)).toContain("\nAllow: /\n");
      expect(rulesFor(searchOff, agent)).toBe(`User-agent: ${agent}\nDisallow: /`);
    }

    expect(rulesFor(open, "Google-Extended")).toContain("\nAllow: /\n");
    expect(rulesFor(searchOff, "Google-Extended")).toContain("\nAllow: /\n");
    expect(rulesFor(trainingOff, "Google-Extended")).toBe(
      "User-agent: Google-Extended\nDisallow: /",
    );
    expect(rulesFor(trainingOff, "Googlebot")).toContain("\nAllow: /\n");
  });

  it("adds the new AI crawlers to the right group and honours the Admin switches", () => {
    const rulesFor = (robots: string, agent: string) =>
      robots.split("\n\n").find((group) => group.split("\n").includes(`User-agent: ${agent}`));

    const open = buildRobotsTxt(DEFAULT_GEO_CONFIG);
    const trainingOff = buildRobotsTxt({ aiSearchEnabled: true, aiTrainingEnabled: false });
    const searchOff = buildRobotsTxt({ aiSearchEnabled: false, aiTrainingEnabled: true });

    for (const agent of [
      "Google-CloudVertexBot",
      "Meta-ExternalFetcher",
      "YouBot",
      "PhindBot",
      "FacebookBot",
    ]) {
      expect(rulesFor(open, agent)).toContain("\nAllow: /\nDisallow: /admin\nDisallow: /api/");
      expect(rulesFor(trainingOff, agent)).toContain("\nAllow: /\n");
      expect(rulesFor(searchOff, agent)).toBe(`User-agent: ${agent}\nDisallow: /`);
    }

    for (const agent of ["Diffbot", "anthropic-ai"]) {
      expect(rulesFor(open, agent)).toContain("\nAllow: /\n");
      expect(rulesFor(searchOff, agent)).toContain("\nAllow: /\n");
      expect(rulesFor(trainingOff, agent)).toBe(`User-agent: ${agent}\nDisallow: /`);
    }
  });

  it("emits a Content-Signal in the wildcard group that follows the Admin switches", () => {
    const signalOf = (config: { aiSearchEnabled: boolean; aiTrainingEnabled: boolean }) =>
      buildRobotsTxt(config)
        .split("\n")
        .find((line) => line.startsWith("Content-Signal:"));

    expect(signalOf(DEFAULT_GEO_CONFIG)).toBe(
      "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    );
    expect(signalOf({ aiSearchEnabled: false, aiTrainingEnabled: true })).toBe(
      "Content-Signal: search=no, ai-input=no, ai-train=yes",
    );
    expect(signalOf({ aiSearchEnabled: true, aiTrainingEnabled: false })).toBe(
      "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    );
    expect(signalOf({ aiSearchEnabled: false, aiTrainingEnabled: false })).toBe(
      "Content-Signal: search=no, ai-input=no, ai-train=no",
    );

    // The Content-Signal belongs only to the 'User-agent: *' group.
    const open = buildRobotsTxt(DEFAULT_GEO_CONFIG);
    const wildcard = open.split("\n\n").find((group) => group.startsWith("User-agent: *"));
    expect(wildcard).toContain("Content-Signal:");
    expect(open.match(/Content-Signal:/g)).toHaveLength(1);
  });

  it("llms.txt lists destinations and guides", () => {
    const t = buildLlmsTxt({
      destinations: [{ code: "JP", nameId: "Jepang" }],
      guides: [{ slug: "g", title: "Panduan", description: "d" }],
    });
    expect(t).toContain("/destination/jp");
    expect(t).toContain("/panduan/g");
  });

  it("llms.txt states canonical facts and never names the payment vendor", () => {
    const t = buildLlmsTxt({
      destinations: [{ code: "JP", nameId: "Jepang" }],
      guides: [{ slug: "g", title: "Panduan", description: "d" }],
    });
    expect(t).toContain("## Fakta ringkas");
    expect(t).toContain("Djiwa Pay");
    expect(t).toContain("QRIS");
    // White-label rule: the payment processor must never leak into llms.txt.
    expect(t.toLowerCase()).not.toContain("mayar");
    // White-label rule: the flight-data vendor must never leak into llms.txt either.
    expect(t).not.toContain("Aviasales");
  });

  it("validates the admin config", () => {
    expect(() => parseGeoConfig({ aiSearchEnabled: "yes" })).toThrow();
    expect(parseGeoConfig({})).toEqual(DEFAULT_GEO_CONFIG);
  });

  it("product schema carries availability and seller without inventing a validity date", () => {
    const ld = productJsonLd({
      name: "n",
      description: "d",
      sku: "s",
      url: "u",
      priceIdr: 1,
      available: false,
    }) as {
      offers: { availability: string; priceValidUntil?: string; seller: unknown };
    };
    expect(ld.offers.availability).toBe("https://schema.org/OutOfStock");
    expect(ld.offers.priceValidUntil).toBeUndefined();
    expect(ld.offers.seller).toBeTruthy();
  });

  it("organization schema keeps its identity and declares the language it serves", () => {
    const org = organizationJsonLd();
    expect(org["@id"]).toBe("https://djiwatravel.com/#organization");
    expect(org["@type"]).toBe("Organization");
    expect(org.name).toBe("Djiwa Travel");
    expect(org.logo).toEqual({
      "@type": "ImageObject",
      url: "https://djiwatravel.com/icon-512.png",
    });
    // Indonesian-only site: no /en locale or hreflang alternates are served.
    expect(org.knowsLanguage).toEqual(["id"]);
    // Owner-supplied official Instagram profile, and nothing invented beyond it.
    expect(org.sameAs).toEqual(["https://www.instagram.com/djiwa.travel"]);
    // Owner-supplied support email.
    expect(org.email).toBe("support@mail.djiwatravel.com");
    // Two verified public contact channels: the WhatsApp support line and support email.
    expect(org.contactPoint).toEqual([
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: SUPPORT_WHATSAPP_URL,
        availableLanguage: ["id"],
        areaServed: "ID",
      },
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@mail.djiwatravel.com",
        availableLanguage: ["id"],
        areaServed: "ID",
      },
    ]);
    const contactPoints = org.contactPoint as Array<Record<string, unknown>>;
    expect(contactPoints).toHaveLength(2);
    expect(contactPoints.some((cp) => cp.url === SUPPORT_WHATSAPP_URL)).toBe(true);
    expect(contactPoints.some((cp) => cp.email === "support@mail.djiwatravel.com")).toBe(true);
  });

  it("builds a HowTo schema with one ordered step per input", () => {
    const ld = howToJsonLd({
      name: "Cara mengaktifkan eSIM setelah mendarat",
      description: "Urutan mengaktifkan eSIM",
      steps: [
        {
          title: "Matikan mode pesawat",
          body: "Matikan mode pesawat agar eSIM bisa mencari jaringan.",
        },
        {
          title: "Arahkan jalur data",
          body: "Pilih eSIM sebagai jalur data lalu nyalakan roaming.",
        },
        {
          title: "Tunggu pendaftaran jaringan",
          body: "Beri waktu beberapa menit untuk mendaftar.",
        },
      ],
    }) as {
      "@type": string;
      name: string;
      description: string;
      step: Array<{ "@type": string; position: number; name: string; text: string }>;
    };
    expect(ld["@type"]).toBe("HowTo");
    expect(ld.name).toBe("Cara mengaktifkan eSIM setelah mendarat");
    expect(ld.description).toBe("Urutan mengaktifkan eSIM");
    expect(ld.step).toHaveLength(3);
    expect(ld.step.map((s) => s.position)).toEqual([1, 2, 3]);
    expect(ld.step.every((s) => s["@type"] === "HowToStep")).toBe(true);
    expect(ld.step[0]!.name).toBe("Matikan mode pesawat");
    expect(ld.step[0]!.text).toContain("mode pesawat");
  });
});
