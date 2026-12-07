import { useEffect, useMemo, useState } from "react";
import { getMyTripsHome } from "@/lib/my-trips.fn";
import { buildHomeTripWidget, buildMyTripsHome, type HomeTripWidget } from "@/lib/my-trips-home";

type State = { status: "loading" } | { status: "ready"; home: ReturnType<typeof buildMyTripsHome> };

/**
 * The focus-trip summary shared by the Home "next step" card and the trip card. Signed-out users,
 * users without a trip and load failures all resolve to the empty view; an unavailable trip list
 * never blocks Home. `null` means still loading. `skip` lets a caller that already received the
 * view avoid a second request.
 */
export function useHomeTripView(signedIn: boolean, skip = false): HomeTripWidget | null {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (skip) return;
    if (!signedIn) {
      setState({ status: "ready", home: buildMyTripsHome([], [], []) });
      return;
    }
    let cancelled = false;
    void getMyTripsHome()
      .then((home) => !cancelled && setState({ status: "ready", home }))
      .catch(() => !cancelled && setState({ status: "ready", home: buildMyTripsHome([], [], []) }));
    return () => {
      cancelled = true;
    };
  }, [signedIn, skip]);

  return useMemo(
    () => (state.status === "ready" ? buildHomeTripWidget(state.home, new Date()) : null),
    [state],
  );
}
