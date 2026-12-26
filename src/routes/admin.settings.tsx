import { CircleAlert } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { requireAdmin } from "@/lib/admin-guard";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { getAdminReadiness } from "@/lib/admin-readiness.fn";
import { SectionHeader } from "@/components/admin-esim-ui";
import { AdminHomeEsimPanel } from "@/components/admin-home-esim-panel";
import { getAdminHomeEsimConfig } from "@/lib/home-esim-config.fn";
import { AdminGeoPanel } from "@/components/admin-geo-panel";
import { getAdminGeoConfig } from "@/lib/geo-config.fn";
import { AdminPwaPanel } from "@/components/admin-pwa-panel";
import { getAdminPwa } from "@/lib/pwa.fn";
import { AdminEsimSharingPanel } from "@/components/admin-esim-sharing-panel";
import { getAdminEsimSharing } from "@/lib/admin-esim-share.fn";
import { AdminItineraryMapPanel } from "@/components/admin-itinerary-map-panel";
import { AdminReceiptScanPanel } from "@/components/admin-receipt-scan-panel";
import { getAdminReceiptScan } from "@/lib/receipt-scan.fn";
import { AdminPlaceIdeasPanel } from "@/components/admin-place-ideas-panel";
import { AdminTripAssistantPanel } from "@/components/admin-trip-assistant-panel";
import { AdminCityCosts } from "@/components/admin-city-costs";
import { AdminTravoDocs } from "@/components/admin-travo-docs";
import { getAdminTripAssistant } from "@/lib/trip-assistant.fn";
import { AdminFlightsPanel } from "@/components/admin-flights-panel";
import { getAdminFlights } from "@/lib/flights.fn";
import { AdminGuestTripsPanel } from "@/components/admin-guest-trips-panel";
import { getAdminGuestTrips } from "@/lib/guest-trips.fn";
import { getAdminPlaceIdeas } from "@/lib/place-ideas.fn";
import { AdminGooglePanel } from "@/components/admin-google-panel";
import { getAdminGoogle } from "@/lib/google-admin.fn";
import { getAdminItineraryMap } from "@/lib/itinerary-map.fn";
import { getHomeDestinationFeed } from "@/lib/destination-availability.fn";
export const Route = createFileRoute("/admin/settings")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: async () => ({
    readiness: await getAdminReadiness(),
    homeEsim: await getAdminHomeEsimConfig(),
    geo: await getAdminGeoConfig(),
    pwa: await getAdminPwa(),
    esimSharing: await getAdminEsimSharing(),
    itineraryMap: await getAdminItineraryMap(),
    receiptScan: await getAdminReceiptScan(),
    placeIdeas: await getAdminPlaceIdeas(),
    tripAssistant: await getAdminTripAssistant(),
    guestTrips: await getAdminGuestTrips(),
    flights: await getAdminFlights(),
    google: await getAdminGoogle(),
    rail: (await getHomeDestinationFeed().catch(() => ({ popular: [] }))).popular,
  }),
  component: AdminSettings,
});
function AdminSettings() {
  const {
    readiness,
    homeEsim,
    geo,
    pwa,
    esimSharing,
    itineraryMap,
    receiptScan,
    placeIdeas,
    tripAssistant,
    guestTrips,
    flights,
    google,
    rail,
  } = Route.useLoaderData();
  const counted = readiness.filter((x) => !x.external);
  const ready = counted.filter((x) => x.ready).length;
  return (
    <AdminShell title="Pengaturan" subtitle="Server readiness">
      <div className="space-y-3">
        <SectionHeader title="Pengaturan eSIM" meta="Beranda · berbagi eSIM" />
        <section id="esim" className="scroll-mt-24">
          <AdminHomeEsimPanel
            initial={homeEsim.config}
            version={homeEsim.version}
            railPool={rail}
          />
        </section>
        <AdminEsimSharingPanel initial={esimSharing.config} version={esimSharing.version} />
        <SectionHeader title="Kesiapan sistem" meta={`${ready}/${counted.length} siap`} />
        <AdminSurface className="p-3" data-testid="admin-readiness-board">
          <div className="flex items-center justify-between gap-2">
            <SectionHeading
              title="System readiness"
              detail="Credential, secret, pricing, dan maintenance tetap di server."
            />
            <StatusPill tone={ready === counted.length ? "good" : "warn"}>
              {ready}/{counted.length} ready
            </StatusPill>
          </div>
          <div className="mt-2.5 rounded-xl border border-border/70 p-2">
            <AdminStatStrip
              columns={3}
              items={[
                {
                  label: "Ready",
                  value: String(ready),
                  tone: ready === counted.length ? "good" : "warn",
                },
                { label: "Belum tersedia", value: String(counted.length - ready) },
              ]}
            />
          </div>
          <div className="mt-2 divide-y divide-border/70">
            {readiness.map((item) => (
              <ReadinessRow key={item.name} item={item} />
            ))}
          </div>
          <div className="mt-3 flex gap-2 rounded-xl bg-[#fffaf0] p-3 text-xs text-muted-foreground">
            <CircleAlert className="size-4 shrink-0 text-[#b87400]" />
            <p>Secret dan raw provider payload tidak pernah ditampilkan.</p>
          </div>
        </AdminSurface>
        <section id="marketing" className="scroll-mt-24">
          <AdminGeoPanel initial={geo.config} version={geo.version} />
        </section>
        <section id="pwa" className="scroll-mt-24">
          <AdminPwaPanel initial={pwa.config} version={pwa.version} stats={pwa.stats} />
        </section>
        <section id="itinerary" className="scroll-mt-24">
          <AdminItineraryMapPanel
            initial={itineraryMap.config}
            version={itineraryMap.version}
            stats={itineraryMap.stats}
            geocoder={itineraryMap.geocoder}
          />
        </section>
        <section id="receipt" className="scroll-mt-24">
          <AdminReceiptScanPanel
            initial={receiptScan.config}
            version={receiptScan.version}
            stats={receiptScan.stats}
            aiConfigured={receiptScan.aiConfigured}
          />
        </section>
        <section id="places" className="scroll-mt-24">
          <AdminPlaceIdeasPanel
            initial={placeIdeas.config}
            version={placeIdeas.version}
            stats={placeIdeas.stats}
            recent={placeIdeas.recent}
            keys={placeIdeas.keys}
          />
        </section>
        <section id="assistant" className="scroll-mt-24">
          <AdminTripAssistantPanel
            initial={tripAssistant.config}
            version={tripAssistant.version}
            stats={tripAssistant.stats}
            recent={tripAssistant.recent}
            keyConfigured={tripAssistant.keyConfigured}
            reminderSent={tripAssistant.reminders.sent30d}
          />
          <div className="mt-3">
            <AdminCityCosts />
          </div>
          <div className="mt-3">
            <AdminTravoDocs />
          </div>
        </section>
        <section id="guests" className="scroll-mt-24">
          <AdminGuestTripsPanel
            initial={guestTrips.config}
            version={guestTrips.version}
            stats={guestTrips.stats}
          />
        </section>
        <section id="flights" className="scroll-mt-24">
          <AdminFlightsPanel
            initial={flights.config}
            version={flights.version}
            tokenConfigured={flights.tokenConfigured}
            stats={flights.stats}
          />
        </section>
        <AdminGooglePanel overview={google} />
      </div>
    </AdminShell>
  );
}
function ReadinessRow({
  item,
}: {
  item: { name: string; ready: boolean; detail: string; external?: boolean };
}) {
  const dot = item.external ? "bg-muted-foreground/50" : item.ready ? "bg-success" : "bg-[#b87400]";
  return (
    <div className="flex min-h-12 items-center gap-3 py-2">
      <span className={`size-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{item.name}</p>
        <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
      </div>
      <StatusPill tone={item.external ? "neutral" : item.ready ? "good" : "warn"}>
        {item.external ? "Eksternal" : item.ready ? "Ready" : "Belum tersedia"}
      </StatusPill>
    </div>
  );
}
