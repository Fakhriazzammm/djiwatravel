import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, pageTitle, productJsonLd } from "@/lib/seo";
import { toViewPackage } from "@/lib/package-view";

const sourceRoot = resolve(process.cwd(), "src");

function read(path: string) {
  return readFileSync(resolve(sourceRoot, path), "utf8");
}

import { buildRobotsTxt } from "@/lib/geo";
import { DEFAULT_GEO_CONFIG } from "@/lib/geo-config";

describe("public product SEO contract", () => {
  it("projects only public package fields into the SSR view", () => {
    const view = toViewPackage({
      packageCode: "JP-5GB-15D",
      name: "Japan 5GB",
      locationCodes: ["JP"],
      volumeBytes: 5_000_000_000,
      durationDays: 15,
      sellingPrice: { providerCostIdr: 10_000, sellingPriceIdr: 75_000 },
      providerSnapshot: { providerSecret: "never-render" },
    } as never);

    expect(view).toEqual({
      packageCode: "JP-5GB-15D",
      name: "Japan 5GB",
      locationCodes: ["JP"],
      volumeBytes: 5_000_000_000,
      unlimited: false,
      durationDays: 15,
      priceIdr: 75_000,
      sellable: true,
      preorderAvailable: false,
    });
    expect(JSON.stringify(view)).not.toMatch(
      /providerCost|margin|providerSnapshot|secret|iccid|orderId|orderCode/i,
    );
  });

  it("creates truthful Product and breadcrumb JSON-LD without private fields", () => {
    const product = productJsonLd({
      name: "eSIM Jepang 5 GB",
      description: "5 GB untuk Jepang selama 15 hari.",
      sku: "JP-5GB-15D",
      url: "https://djiwatravel.com/plan/JP-5GB-15D",
      priceIdr: 75_000,
    });
    const breadcrumb = breadcrumbJsonLd([
      { name: "Beranda", url: "https://djiwatravel.com/" },
      { name: "Jepang", url: "https://djiwatravel.com/destination/jp" },
    ]);

    expect(product["@type"]).toBe("Product");
    expect((product["offers"] as Record<string, unknown>)["price"]).toBe(75_000);
    expect(breadcrumb["itemListElement"]).toHaveLength(2);
    expect(JSON.stringify({ product, breadcrumb })).not.toMatch(
      /providerCost|margin|providerSnapshot|iccid|customer|order/i,
    );
  });

  it("keeps sitemap and robots on an explicit public allowlist", () => {
    const sitemap = read("routes/sitemap[.]xml.ts");
    const robots = buildRobotsTxt(DEFAULT_GEO_CONFIG);
    expect(sitemap).toContain("getIndexablePlans");
    expect(sitemap).toContain("/plan/");
    expect(sitemap).not.toMatch(
      /urlEntry\([^)]*\/(?:admin|api|checkout|order|receipt|my-esim|wallet)/,
    );
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Disallow: /api/");
  });

  it("keeps plan checkout as a link, not the SEO authority", () => {
    const plan = read("routes/plan.$id.tsx");
    expect(plan).toContain('rel: "canonical"');
    expect(plan).toContain("productJsonLd");
    expect(plan).toContain('to="/checkout/$id"');
    expect(plan).not.toContain('redirect({ to: "/checkout/$id"');
  });

  it("applies private path exclusions to named crawler groups", () => {
    const robots = buildRobotsTxt(DEFAULT_GEO_CONFIG);
    for (const agent of ["Googlebot", "Bingbot"]) {
      const group = robots.split(`User-agent: ${agent}`)[1]?.split("User-agent:")[0] ?? "";
      expect(group).toContain("Disallow: /admin");
      expect(group).toContain("Disallow: /api/");
    }
  });

  it("uses the standard robots meta name on checkout", () => {
    const checkout = read("routes/checkout.$id.tsx");
    expect(checkout).toContain('{ name: "robots", content: "noindex" }');
    expect(checkout).not.toContain('{ property: "robots"');
  });

  it("includes public package pages in analytics allowlist", () => {
    const analytics = read("lib/analytics.ts");
    expect(analytics).toContain("^\\/plan\\/[a-z0-9-]+\\/?$");
  });

  it("keeps private trip pages out of search results", () => {
    const trips = read("routes/my-trips.index.tsx");
    expect(trips).toContain('{ name: "robots", content: "noindex, nofollow" }');
  });

  it("describes destination package links as an ItemList, not many Product offers", () => {
    const destination = read("routes/destination.$code.tsx");
    expect(destination).toContain('"@type": "ItemList"');
    expect(destination).toContain('"@type": "ListItem"');
    expect(destination).not.toContain('"@type": "Product"');
  });

  it("ships a visible FAQ plus FAQPage and speakable JSON-LD on /explore and /esim/finder", () => {
    for (const file of ["routes/explore.tsx", "routes/esim.finder.tsx"]) {
      const route = read(file);
      expect(route, file).toContain("faqPageJsonLd");
      expect(route, file).toContain("speakable");
      expect(route, file).toContain('cssSelector: ["h1", "[data-speakable]"]');
      // The FAQPage facts must also be visible as rendered text, not JSON-LD only.
      expect(route, file).toContain("GeoAnswer");
      expect(route, file).toContain("faqs={");
    }
  });

  it("ships a visible FAQ plus FAQPage on the Japan service pages with speakable on the Service schema", () => {
    const services = read("lib/japan-services-seo.ts");
    // Speakable is added to the existing Service schema, so both service pages match [data-speakable].
    expect(services).toContain('"@type": "Service"');
    expect(services).toContain("speakable");
    expect(services).toContain('cssSelector: ["h1", "[data-speakable]"]');
    for (const file of ["routes/kirim-barang.index.tsx", "routes/titip-belanja.index.tsx"]) {
      const route = read(file);
      expect(route, file).toContain("faqPageJsonLd");
      // The FAQPage facts must also be visible as rendered text, not JSON-LD only.
      expect(route, file).toContain("GeoAnswer");
      expect(route, file).toContain("faqs=");
    }
  });

  it("keeps every published travel guide uniquely addressable and linked from the sitemap", () => {
    const guides = read("lib/travel-guides.ts");
    const sitemap = read("routes/sitemap[.]xml.ts");
    expect(guides.match(/slug: "/g)?.length).toBeGreaterThanOrEqual(5);
    expect(sitemap).toContain("getNewestTravelGuides().map");
  });

  it("keeps the third-party flight-data vendor out of the public ticket surfaces", () => {
    // White-label rule: no vendor name in user-visible text or generated llms.txt.
    for (const file of ["routes/tiket.tsx", "routes/tiket_.$rute.tsx", "lib/geo.ts"]) {
      expect(read(file), file).not.toContain("Aviasales");
    }
  });

  it("links the five high-traffic routes to the guide corpus with GuideLinks", () => {
    for (const file of [
      "routes/destination.$code.tsx",
      "routes/esim.finder.tsx",
      "routes/titip-belanja.index.tsx",
      "routes/kirim-barang.index.tsx",
      "routes/tiket.tsx",
    ]) {
      const route = read(file);
      expect(route, file).toContain("GuideLinks");
      expect(route, file).toContain("@/components/guide-links");
    }
  });

  it("selects destination guides from relatedDestinations and links them to /panduan/$slug", () => {
    // The route chooses guides from data; the shared component renders the actual links.
    const destination = read("routes/destination.$code.tsx");
    const component = read("components/guide-links.tsx");
    expect(destination).toContain("relatedDestinations");
    expect(destination).toContain("guide.relatedDestinations.some");
    expect(destination).toContain("publishedAt");
    expect(component).toContain('to="/panduan/$slug"');
    expect(component).toContain('to="/panduan"');
  });
});

describe("pageTitle", () => {
  it("adds the brand only while the title still fits a search result", () => {
    expect(pageTitle("eSIM Jepang")).toBe("eSIM Jepang | Djiwa Travel");
    const long = "x".repeat(50);
    expect(pageTitle(long)).toBe(long);
  });
});
