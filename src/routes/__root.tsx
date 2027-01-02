import { DEFAULT_OG_IMAGE } from "@/lib/seo";
import { AffiliateReferralCapture } from "@/components/affiliate-referral-capture";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { AnimatePresence, MotionConfig } from "motion/react";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportRuntimeError } from "../lib/error-reporting";
import { reloadOnceForStaleChunk } from "../lib/stale-chunk";
import { PageTransition } from "../components/motion-primitives";
import { NavProgress } from "../components/nav-progress";
import { AppSplash } from "../components/app-splash";
import { ConsentPrompt } from "@/components/consent-prompt";
import { CookieConsent } from "@/components/cookie-consent";
import { CustomerOnboardingGate } from "../components/customer-onboarding-gate";
import { easeIos } from "../lib/motion";
import { warmResellerCatalog } from "../lib/explore-warm";
import { trackAnalytics, trackClick } from "../lib/analytics";
import {
  GA_INLINE_SCRIPT,
  GA_SCRIPT_SRC,
  syncGoogleConsent,
  trackGooglePageView,
} from "../lib/google-analytics";
import { CONSENT_EVENT } from "../lib/cookie-consent";
import { Toaster } from "../components/ui/sonner";
import { PwaRuntime } from "../components/pwa-runtime";
import { getFlightsConfig } from "../lib/flights.fn";
import { DEFAULT_FLIGHTS_CONFIG, travelpayoutsScriptSrc } from "../lib/flights";
import { TravelpayoutsLoader } from "../components/travelpayouts-loader";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Halaman tidak ditemukan</h2>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Ke Home
          </Link>
        </div>
      </div>
    </div>
  );
}

// The error screen remounts after each quiet retry, so the budget lives outside the component:
// up to 5 retries per minute, then the manual button is all that is left.
let autoRetryCount = 0;
let autoRetryWindowStart = 0;

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    // An open tab from before a deploy requests chunks that no longer exist; a single reload fixes it.
    let storage: Storage | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
    if (reloadOnceForStaleChunk(error, storage, () => window.location.reload())) return;
    reportRuntimeError(error, { boundary: "tanstack_root_error_component" });
    // A deploy restarts the app for a few seconds: retry quietly a few times before giving up.
    const now = Date.now();
    if (now - autoRetryWindowStart > 60_000) {
      autoRetryWindowStart = now;
      autoRetryCount = 0;
    }
    if (autoRetryCount >= 5) return;
    const timer = window.setTimeout(() => {
      autoRetryCount += 1;
      void router.invalidate();
      reset();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [error, reset, router]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">Halaman gagal dimuat</h1>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-6 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Coba lagi
        </button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async ({ location }) => {
    // Admin never carries partner scripts; a failed read keeps the default (consent-gated) script.
    if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) {
      return { flightsScript: null as string | null, flightsWaitForConsent: true };
    }
    const flights = await getFlightsConfig().catch(() => DEFAULT_FLIGHTS_CONFIG);
    return {
      flightsScript: travelpayoutsScriptSrc(flights),
      flightsWaitForConsent: flights.waitForConsent,
    };
  },
  head: ({ loaderData }) => ({
    scripts: [
      { src: GA_SCRIPT_SRC, async: true },
      { children: GA_INLINE_SCRIPT },
      // Without the consent wait (site verification), the partner script is in the server HTML.
      ...(loaderData?.flightsScript && !loaderData.flightsWaitForConsent
        ? [{ src: loaderData.flightsScript, async: true }]
        : []),
    ],
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      { name: "theme-color", content: "#1f2d5c" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "Djiwa Travel" },
      { title: "Djiwa Travel — eSIM untuk traveler Indonesia" },
      {
        name: "description",
        content: "Internet luar negeri yang simpel. Bayar pakai QRIS, eSIM langsung siap.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Djiwa Travel" },
      { property: "og:locale", content: "id_ID" },
      { property: "og:image", content: DEFAULT_OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: DEFAULT_OG_IMAGE },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest?v=logo-20261110" },
      { rel: "icon", type: "image/x-icon", href: "/favicon.ico?v=logo-20261110" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16.png?v=logo-20261110" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png?v=logo-20261110" },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png?v=logo-20261110" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png?v=logo-20261110" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { flightsScript, flightsWaitForConsent } = Route.useLoaderData();
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig transition={{ duration: 0.34, ease: easeIos }} reducedMotion="user">
        <NavProgress />
        {/* Server-rendered, so the first paint is never a blank white page. */}
        <AppSplash />
        <CatalogWarmup />
        <PwaRuntime />
        <AnalyticsPageView />
        {flightsScript && flightsWaitForConsent && <TravelpayoutsLoader src={flightsScript} />}
        <AnimatedOutlet />
        <CustomerOnboardingGate />
        <AffiliateReferralCapture />
        <CookieConsent />
        <ConsentPrompt />
        <Toaster />
      </MotionConfig>
    </QueryClientProvider>
  );
}

/**
 * One fire-and-forget catalogue warm per app boot, so opening Explore or a destination page
 * usually finds a warm cache instead of paying for the cold provider read.
 */
function CatalogWarmup() {
  useEffect(() => {
    // iOS Safari ignores user-scalable=no for pinch; block its gesture events so the app never zooms.
    const block = (event: Event) => event.preventDefault();
    document.addEventListener("gesturestart", block);
    document.addEventListener("gesturechange", block);
    return () => {
      document.removeEventListener("gesturestart", block);
      document.removeEventListener("gesturechange", block);
    };
  }, []);
  useEffect(() => {
    void warmResellerCatalog().catch(() => {
      // A warm-up failure must never affect the page: the routes load the catalogue themselves.
    });
  }, []);
  return null;
}

function AnalyticsPageView() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  useEffect(() => {
    trackAnalytics("page_view", pathname);
    trackGooglePageView(pathname);
    // Accepting cookies after landing upgrades the already-counted page to full analytics.
    const onConsent = () => syncGoogleConsent();
    window.addEventListener(CONSENT_EVENT, onConsent);
    return () => window.removeEventListener(CONSENT_EVENT, onConsent);
  }, [pathname]);
  useEffect(() => {
    // One delegated listener: links report their internal path, buttons their short aria-label.
    const onClick = (event: MouseEvent) => {
      const element = (event.target as Element | null)?.closest?.("a[href], button");
      if (!element) return;
      const path = window.location.pathname;
      if (element instanceof HTMLAnchorElement) {
        if (element.origin !== window.location.origin) return;
        trackClick(path, element.pathname);
      } else {
        trackClick(path, element.getAttribute("data-track") ?? element.getAttribute("aria-label"));
      }
    };
    document.addEventListener("click", onClick, { capture: true, passive: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}

/**
 * Crossfade + slide between pages. `mode="wait"` keeps only one page mounted, so
 * exit finishes before enter starts (no overlapping scroll positions).
 */
function AnimatedOutlet() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <AnimatePresence mode="wait" initial={false}>
      <PageTransition key={pathname} pathname={pathname}>
        <Outlet />
      </PageTransition>
    </AnimatePresence>
  );
}
