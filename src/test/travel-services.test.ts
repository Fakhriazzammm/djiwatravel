import { describe, expect, it } from "vitest";
import {
  serviceHref,
  serviceStatusLabel,
  travelServices,
  visibleTravelServices,
} from "../lib/travel-services";

describe("travel service configuration", () => {
  it("exposes the configured services in display order", () => {
    const services = visibleTravelServices();
    expect(services).toHaveLength(9);
    expect(services.map((item) => item.id)).toEqual([
      "esim",
      "flights",
      "templates",
      "attractions",
      "open-trip",
      "shipping",
      "personal-shopper",
      "visa",
      "travel-insurance",
    ]);
    expect(services.find((service) => service.id === "templates")).toMatchObject({
      label: "Itinerary",
      icon: "itinerary",
      href: "/template",
    });
    expect(serviceStatusLabel.COMING_SOON).toBe("Segera hadir");
  });

  it("only active services can navigate, and each active service points at its own route", () => {
    const expectedHref: Record<string, string | null> = {
      esim: "/esim/finder",
      flights: "/tiket",
      templates: "/template",
      shipping: "/kirim-barang",
      "personal-shopper": "/titip-belanja",
      attractions: null,
      "open-trip": null,
      visa: null,
      "travel-insurance": null,
    };
    for (const service of travelServices) {
      expect(serviceHref(service)).toBe(expectedHref[service.id]);
    }
    // Setiap layanan ACTIVE wajib punya tujuan, dan tujuan itu tidak boleh dipakai dua layanan.
    const activeHrefs = travelServices
      .filter((service) => service.status === "ACTIVE")
      .map((service) => serviceHref(service));
    expect(activeHrefs).not.toContain(null);
    expect(new Set(activeHrefs).size).toBe(activeHrefs.length);
    // Status non-ACTIVE tidak boleh bisa diklik.
    for (const service of travelServices.filter((s) => s.status !== "ACTIVE")) {
      expect(serviceHref(service)).toBeNull();
    }
  });
});
