import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Compass,
  BriefcaseBusiness,
  User,
  ChevronLeft,
  WalletCards,
  LayoutDashboard,
  ChartNoAxesColumn,
  Share2,
  ReceiptText,
} from "lucide-react";
import type { ReactNode } from "react";
import logo from "@/assets/logo.png";
import { FixedLayer } from "@/components/motion-primitives";

const tabs = [
  { to: "/", label: "Beranda", icon: Home },
  { to: "/explore", label: "Jelajah", icon: Compass },
  { to: "/my-trips", label: "Perjalanan", icon: BriefcaseBusiness },
  { to: "/wallet", label: "Dompet", icon: WalletCards },
  { to: "/profile", label: "Profil", icon: User },
] as const;

/** Reseller area: its own menu, with a way back to the traveller app. */
const resellerTabs = [
  { to: "/reseller", label: "Dasbor", icon: LayoutDashboard },
  { to: "/reseller/laporan", label: "Laporan", icon: ChartNoAxesColumn },
  { to: "/reseller/bagikan", label: "Bagikan", icon: Share2 },
  { to: "/reseller/mutasi", label: "Mutasi", icon: ReceiptText },
  { to: "/", label: "Djiwa", icon: Home },
] as const;

const isActiveTab = (to: string, pathname: string) =>
  to === "/" || to === "/reseller"
    ? pathname === to
    : pathname === to ||
      pathname.startsWith(`${to}/`) ||
      (to === "/explore" && pathname === "/esim/finder");

/**
 * Pill tab bar: icons only, and the active tab expands into a pill with its label. Each tab keeps a
 * 44px hit area; the bar stays about 68px tall with its offset, so sticky CTAs above it still clear it.
 */
export function TabBar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const inReseller = pathname === "/reseller" || pathname.startsWith("/reseller/");
  const tabs_ = inReseller ? resellerTabs : tabs;
  return (
    <nav
      aria-label={inReseller ? "Navigasi reseller" : "Navigasi utama"}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="glass pointer-events-auto mx-auto flex max-w-[406px] items-center justify-around rounded-[26px] border border-white/65 p-1.5 shadow-[0_8px_28px_rgb(40_30_90/0.2),inset_0_1px_0_rgb(255_255_255/0.8)]">
        {tabs_.map(({ to, label, icon: Icon }) => {
          const active = isActiveTab(to, pathname);
          return (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" || to === "/reseller" }}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              className={`tap relative flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[20px] text-xs font-bold tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active ? "bg-brand-red-soft px-3.5 text-brand-red" : "px-2.5 text-muted-foreground"
              }`}
            >
              <Icon className="size-[22px]" strokeWidth={active ? 2.2 : 1.7} aria-hidden="true" />
              {active && <span>{label}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Wordmark({ className = "h-10" }: { className?: string }) {
  return <img src={logo} alt="Djiwa Travel" className={`w-auto ${className}`} />;
}

export function Page({ children, tabs = true }: { children: ReactNode; tabs?: boolean }) {
  return (
    <>
      <div className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 safe-top">{children}</div>
      {tabs && (
        <FixedLayer>
          <TabBar />
        </FixedLayer>
      )}
    </>
  );
}

/**
 * The one round header control used across customer pages (back, menu, notifications, account):
 * a 40px frosted-glass circle with a thin 2pt-style glyph, like iOS navigation bar buttons.
 */
export const glassIconButtonClass =
  "tap flex size-10 shrink-0 items-center justify-center rounded-full bg-white/75 text-foreground shadow-[0_0_0_0.5px_rgb(0_0_0/0.06),0_2px_8px_-2px_rgb(0_0_0/0.14)] backdrop-blur-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** iOS nav bar: back left, title centered, optional action right. */
export function BackBar({
  title,
  action,
  fallbackTo = "/",
}: {
  title?: string;
  action?: ReactNode;
  fallbackTo?: string;
}) {
  const router = useRouter();
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.history.back();
      return;
    }
    void router.navigate({ to: fallbackTo });
  };
  return (
    <div className="mb-3 grid h-11 grid-cols-[5.5rem_minmax(0,1fr)_5.5rem] items-center">
      <button type="button" onClick={goBack} className={glassIconButtonClass} aria-label="Kembali">
        <ChevronLeft className="size-5" strokeWidth={2.2} aria-hidden="true" />
      </button>
      <span className="truncate text-center text-[16px] font-semibold">{title}</span>
      <span className="flex items-center justify-end">{action}</span>
    </div>
  );
}

export function StickyCta({
  children,
  aboveTabBar = true,
  compact = false,
}: {
  children: ReactNode;
  /** Set false on pages rendered with `Page tabs={false}` so the bar sits at the
   * bottom instead of floating where the tab bar would have been. */
  aboveTabBar?: boolean;
  compact?: boolean;
}) {
  return (
    <FixedLayer>
      <div
        className={`fixed inset-x-0 ${
          aboveTabBar
            ? "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+3.5rem)] rounded-t-2xl"
            : "bottom-0 safe-bottom"
        } glass z-40 border-t border-black/[0.08] px-4 ${compact ? "pt-1.5" : "pt-2.5"}`}
      >
        <div className="mx-auto max-w-md">{children}</div>
      </div>
    </FixedLayer>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="min-w-0 truncate text-[22px] font-bold tracking-[-0.02em]">{children}</h2>
      {action && <div className="shrink-0 text-[15px] font-medium text-brand-red">{action}</div>}
    </div>
  );
}

export const btnBase =
  "tap flex w-full items-center justify-center gap-2 rounded-2xl font-semibold disabled:opacity-40";
export const btnPrimary = `${btnBase} h-12 bg-primary text-[16px] text-primary-foreground`;
export const btnRed = `${btnBase} h-12 bg-brand-red text-[16px] text-primary-foreground`;
export const btnSoft = `${btnBase} h-11 bg-secondary text-[14px] text-secondary-foreground`;
export const group = "overflow-hidden rounded-2xl bg-surface divide-y divide-border/70";
export const row = "flex min-h-12 items-center justify-between gap-3 px-4 py-3";
export const label =
  "mb-2 px-1 text-[13px] font-medium uppercase tracking-wide text-muted-foreground";
