import { destinations } from "./catalog";
import type { EsimWalletCard } from "./esim-home-wallet";
import type { HomeTripWidget } from "./my-trips-home";

/**
 * The "next step" card under the Home hero. It reads what the customer already has (eSIM wallet,
 * focus trip) and offers one action; nothing here is stored, so a missing source just falls through
 * to the next rule and the last rule always applies.
 */

export type HomeContextAction =
  | { kind: "wallet"; card: EsimWalletCard }
  | { kind: "quick-esim"; code: string | null }
  | { kind: "itinerary"; tripId: string }
  | { kind: "new-trip" };

export type HomeContext = {
  id:
    | "esim-low"
    | "esim-ready"
    | "esim-pending"
    | "trip-needs-esim"
    | "trip-empty-itinerary"
    | "esim-active"
    | "esim-expired"
    | "start";
  icon: "esim" | "bolt" | "calendar" | "pin";
  title: string;
  body: string;
  cta: { label: string; action: HomeContextAction };
  /** Shown only on the "start" card so itinerary creation stays one tap from Home. */
  secondary?: { label: string; action: HomeContextAction };
};

type TripView = Extract<HomeTripWidget, { kind: "trip" }>;

/** ISO-style code of the trip's destination, matched on the Indonesian name; null when unknown. */
export function tripDestinationCode(view: TripView): string | null {
  const wanted = view.destination.trim().toLocaleLowerCase("id-ID");
  const match = destinations.find((item) => item.nameId.toLocaleLowerCase("id-ID") === wanted);
  return match ? match.code.toUpperCase() : null;
}

const sameLocation = (card: EsimWalletCard, view: TripView) =>
  card.location.trim().toLocaleLowerCase("id-ID") ===
  view.destination.trim().toLocaleLowerCase("id-ID");

export function buildHomeContext(
  cards: readonly EsimWalletCard[] | null,
  trip: HomeTripWidget | null,
): HomeContext {
  const wallet = cards ?? [];
  const view = trip && trip.kind === "trip" ? trip : null;
  const first = (kind: EsimWalletCard["kind"]) => wallet.find((card) => card.kind === kind);

  const low = first("low");
  if (low) {
    return {
      id: "esim-low",
      icon: "bolt",
      title: `eSIM ${low.location} hampir habis`,
      body: `${low.headline} ${low.caption}. Tambah kuota sebelum sinyal berhenti.`.trim(),
      cta: { label: low.action.label, action: { kind: "wallet", card: low } },
    };
  }
  const ready = first("ready");
  if (ready) {
    return {
      id: "esim-ready",
      icon: "esim",
      title: `eSIM ${ready.location} siap dipasang`,
      body: "Pasang sekarang supaya aktif begitu kamu mendarat.",
      cta: { label: ready.action.label, action: { kind: "wallet", card: ready } },
    };
  }
  const pending = first("pending");
  if (pending) {
    return {
      id: "esim-pending",
      icon: "esim",
      title: `eSIM ${pending.location} sedang disiapkan`,
      body: pending.pendingTitle ?? "Kami menyiapkan eSIM kamu. Kamu dapat notifikasi saat siap.",
      cta: { label: pending.action.label, action: { kind: "wallet", card: pending } },
    };
  }
  if (view && view.status !== "ongoing") {
    const covered = wallet.some((card) => card.kind === "active" && sameLocation(card, view));
    if (!covered) {
      return {
        id: "trip-needs-esim",
        icon: "esim",
        title: `${view.destination} ${view.countdown.toLocaleLowerCase("id-ID")}`,
        body: `Kamu belum punya eSIM ${view.destination}. Siapkan sebelum berangkat.`,
        cta: {
          label: "Siapkan eSIM",
          action: { kind: "quick-esim", code: tripDestinationCode(view) },
        },
      };
    }
  }
  if (view && view.agendaCount === 0) {
    return {
      id: "trip-empty-itinerary",
      icon: "calendar",
      title: `Itinerary ${view.title} masih kosong`,
      body: "Susun hari perjalananmu sekarang, atau mulai dari template.",
      cta: { label: "Susun itinerary", action: { kind: "itinerary", tripId: view.tripId } },
    };
  }
  const active = first("active");
  if (active) {
    return {
      id: "esim-active",
      icon: "bolt",
      title: `eSIM ${active.location} aktif`,
      body: `${active.headline} ${active.caption}.`.trim(),
      cta: { label: "Lihat", action: { kind: "wallet", card: active } },
    };
  }
  const expired = first("expired");
  if (expired) {
    return {
      id: "esim-expired",
      icon: "esim",
      title: `eSIM ${expired.location} sudah berakhir`,
      body: "Mau pergi ke sana lagi? Beli paket baru dalam beberapa ketukan.",
      cta: { label: expired.action.label, action: { kind: "wallet", card: expired } },
    };
  }
  return {
    id: "start",
    icon: "pin",
    title: "Mulai dari tujuan",
    body: "Pilih negara untuk eSIM, atau susun itinerary pertamamu.",
    cta: { label: "Pilih tujuan", action: { kind: "quick-esim", code: null } },
    secondary: { label: "Susun itinerary", action: { kind: "new-trip" } },
  };
}
