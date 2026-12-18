import {
  BarChart3,
  ChevronDown,
  Gauge,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { Link, useLocation } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { adminNavigationGroups, isAdminNavigationActive } from "@/components/admin-navigation";
import { FixedLayer } from "@/components/motion-primitives";
import { signOutBetterAuth } from "@/lib/better-auth-client";
import { getAdminChatUnread } from "@/lib/shopper-chat.fn";

/** Red count badge: number of customer chats waiting for the team. */
export function CountBadge({ n, label }: { n: number; label: string }) {
  if (n <= 0) return null;
  return (
    <span
      role="status"
      aria-label={`${n} ${label}`}
      className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-bold leading-none text-white"
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

const adminUi = {
  canvas: "bg-background text-foreground",
  surface: "rounded-2xl border border-border/70 bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)]",
  control: "min-h-11 rounded-xl text-[13px]",
  label: "text-[11px] font-medium text-muted-foreground",
  value: "tabular-nums text-base font-semibold tracking-tight",
} as const;

export function AdminSurface({
  children,
  className = "",
  as: Comp = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "article" | "div";
}) {
  return <Comp className={`${adminUi.surface} ${className}`}>{children}</Comp>;
}

export function AdminPageHeader({
  title,
  detail,
  actions,
}: {
  title: string;
  detail?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 pb-1">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-bold tracking-tight lg:text-[22px]">{title}</h1>
        {detail && <p className="mt-0.5 truncate text-xs text-muted-foreground">{detail}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function AdminDetailSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-label={title}
      className="mt-2 rounded-2xl bg-surface p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail"
          className="min-h-11 min-w-11 rounded-xl p-2 text-muted-foreground hover:bg-secondary"
        >
          <X className="mx-auto size-4" />
        </button>
      </div>
      {children}
    </section>
  );
}

export function AdminShell({
  children,
  title,
  subtitle,
}: {
  children: ReactNode;
  title: string;
  subtitle?: string;
}) {
  const [open, setOpen] = useState(false);
  // Desktop only: hide the sidebar to give the page the full width. Remembered per browser.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("djiwa.admin.sidebar") === "collapsed");
    } catch {
      // Storage can be blocked; the sidebar just stays open.
    }
  }, []);
  const toggleSidebar = useCallback(() => {
    setCollapsed((value) => {
      try {
        window.localStorage.setItem("djiwa.admin.sidebar", value ? "open" : "collapsed");
      } catch {
        // Best effort only.
      }
      return !value;
    });
  }, []);
  const [signingOut, setSigningOut] = useState(false);
  const location = useLocation();
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const [chatWaiting, setChatWaiting] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () =>
      getAdminChatUnread()
        .then((r) => live && setChatWaiting(r.waiting))
        .catch(() => undefined);
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 20_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, []);
  const closeMenu = useCallback(() => {
    setOpen(false);
    menuTriggerRef.current?.focus();
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, closeMenu]);
  useEffect(() => {
    if (open) document.body.classList.add("overflow-hidden");
    else document.body.classList.remove("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, [open]);
  const handleLogout = useCallback(async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOutBetterAuth();
      window.location.assign("/admin/login");
    } catch {
      setSigningOut(false);
    }
  }, [signingOut]);
  return (
    <div className={`min-h-screen ${adminUi.canvas}`}>
      {/* The page body is wrapped in an animating transition, so chrome that must hug the
          viewport has to leave that subtree — otherwise `position: fixed` anchors to the
          page box and the drawer/backdrop slide away with the content. */}
      <FixedLayer>
        <aside
          id="admin-mobile-drawer"
          aria-label="Navigasi admin"
          className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-border bg-surface overflow-y-auto p-3 pb-[max(16px,env(safe-area-inset-bottom))] transition-transform duration-200 motion-reduce:transition-none ${collapsed ? "lg:-translate-x-full" : "lg:translate-x-0"} ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex items-center justify-between px-2 py-2">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-9 items-center justify-center rounded-xl bg-brand-red text-sm font-bold text-white"
              >
                D
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-red">
                  Djiwa Travel
                </p>
                <h2 className="text-[15px] font-semibold leading-tight">Admin console</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={closeMenu}
              className="min-h-11 min-w-11 rounded-xl p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red lg:hidden"
              aria-label="Tutup menu"
            >
              <X className="mx-auto size-5" />
            </button>
          </div>
          <nav className="mt-4 flex-1 space-y-0.5" aria-label="Menu admin">
            <Link
              to="/admin/dashboard"
              onClick={closeMenu}
              aria-current={
                location.pathname === "/admin/dashboard" || location.pathname === "/admin"
                  ? "page"
                  : undefined
              }
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand-red ${location.pathname === "/admin/dashboard" || location.pathname === "/admin" ? "bg-brand-red/10 text-brand-red" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
            >
              <Gauge className="size-4" aria-hidden="true" />
              Dashboard
            </Link>
            <Link
              to="/admin/analytics"
              search={{ tab: "pengguna", range: "30h" }}
              onClick={closeMenu}
              aria-current={location.pathname === "/admin/analytics" ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand-red ${location.pathname === "/admin/analytics" ? "bg-brand-red/10 text-brand-red" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
            >
              <BarChart3 className="size-4" aria-hidden="true" />
              Analitik
            </Link>
            <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/80">
              Kelola layanan
            </p>
            {adminNavigationGroups
              .filter((group) => group.label !== "Ringkasan")
              .map((group) => {
                const groupActive = group.items.some(([, href]) =>
                  isAdminNavigationActive(location.pathname, href, location.hash),
                );
                const GroupIcon = group.items[0][2];
                return (
                  <details
                    key={`${group.label}-${groupActive}`}
                    open={groupActive}
                    className="group"
                  >
                    <summary
                      className={`flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-3 text-[13px] font-medium outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-brand-red [&::-webkit-details-marker]:hidden ${groupActive ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                    >
                      <GroupIcon className="size-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                      <span className="flex-1">{group.label}</span>
                      {group.label === "Titip Belanja" && (
                        <CountBadge n={chatWaiting} label="pesan menunggu" />
                      )}
                      <ChevronDown
                        className="size-3.5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="mb-2 ml-[22px] mt-0.5 space-y-0.5 border-l border-border pl-2">
                      {group.items.map(([label, href, Icon]) => {
                        const active = isAdminNavigationActive(
                          location.pathname,
                          href,
                          location.hash,
                        );
                        const [path, hash] = href.split("#");
                        return (
                          <Link
                            key={href}
                            to={path as never}
                            hash={hash ?? ""}
                            onClick={closeMenu}
                            aria-current={active ? "page" : undefined}
                            className={`flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand-red ${active ? "bg-brand-red/10 font-semibold text-brand-red" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
                          >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            <span className="flex-1">{label}</span>
                            {href === "/admin/shopping#requests" && (
                              <CountBadge n={chatWaiting} label="pesan menunggu" />
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </details>
                );
              })}
          </nav>
          <div className="mt-4 rounded-xl bg-secondary px-3 py-2.5 text-[11px] text-muted-foreground">
            <p className="font-semibold text-foreground">Mode operasional</p>
            <p className="mt-0.5">Status integrasi tersedia di menu Sistem.</p>
          </div>
        </aside>
        {open && (
          <button
            type="button"
            aria-label="Tutup sidebar"
            className="fixed inset-0 z-40 bg-black/20 lg:hidden"
            onClick={closeMenu}
          />
        )}
      </FixedLayer>
      <main
        className={`transition-[padding] duration-200 motion-reduce:transition-none ${collapsed ? "lg:pl-0" : "lg:pl-[264px]"}`}
      >
        <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 px-3 py-2 backdrop-blur-md sm:px-5">
          <div className="mx-auto flex max-w-[1360px] items-center gap-3">
            <button
              ref={menuTriggerRef}
              type="button"
              className="min-h-11 min-w-11 rounded-xl border border-border bg-surface p-2 lg:hidden"
              aria-label="Buka menu"
              aria-expanded={open}
              aria-controls="admin-mobile-drawer"
              onClick={() => setOpen(true)}
            >
              <Menu className="mx-auto size-5" />
            </button>
            <button
              type="button"
              className="hidden min-h-9 min-w-9 rounded-xl border border-border bg-surface p-2 text-muted-foreground hover:bg-secondary lg:inline-flex lg:items-center lg:justify-center"
              aria-label={collapsed ? "Tampilkan sidebar" : "Sembunyikan sidebar"}
              aria-expanded={!collapsed}
              aria-controls="admin-mobile-drawer"
              title={collapsed ? "Tampilkan sidebar" : "Sembunyikan sidebar"}
              onClick={toggleSidebar}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </button>
            <div className="min-w-0">
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Admin /{" "}
                {
                  adminNavigationGroups.find((group) =>
                    group.items.some(([, href]) =>
                      isAdminNavigationActive(location.pathname, href, location.hash),
                    ),
                  )?.label
                }{" "}
                / {title}
              </p>
              <h1 className="truncate text-[17px] font-bold sm:text-xl">{title}</h1>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden rounded-full bg-[#fff4df] px-2.5 py-1 text-[11px] font-semibold text-[#9a6100] sm:inline-flex">
                Readiness terbatas
              </span>
              <div className="size-9 rounded-full bg-primary text-center text-xs font-bold leading-9 text-primary-foreground">
                AD
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={signingOut}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary disabled:cursor-wait disabled:opacity-60"
                aria-label="Logout"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{signingOut ? "Keluar…" : "Logout"}</span>
              </button>
            </div>
          </div>
        </header>
        <div
          data-admin-content
          className="mx-auto w-full max-w-[1360px] px-3 py-4 sm:px-5 sm:py-5 lg:px-6"
        >
          {subtitle && <p className="sr-only">{subtitle}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}

export type AdminStatItem = {
  label: string;
  value: ReactNode;
  detail?: string;
  tone?: "neutral" | "good" | "warn" | "danger";
  /** Optional admin route that explains this number. */
  href?: string;
};

/**
 * Ringkasan status admin. Di mobile menjadi satu strip yang bisa di-swipe supaya daftar utama
 * tetap terlihat tanpa scroll; di sm+ kembali menjadi grid dengan pemisah.
 */
export function AdminStatStrip({
  items,
  columns = 3,
  className = "",
}: {
  items: AdminStatItem[];
  columns?: 3 | 4 | 5 | 6;
  className?: string;
}) {
  const cols = {
    3: "sm:grid-cols-3",
    4: "sm:grid-cols-4",
    5: "sm:grid-cols-5",
    6: "sm:grid-cols-6",
  }[columns];
  return (
    <div
      className={`-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:grid sm:gap-0 sm:divide-x sm:divide-border/60 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border/70 sm:bg-surface sm:p-0 sm:shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${cols} ${className}`}
    >
      {items.map((item) => {
        const content = (
          <>
            <p className="whitespace-nowrap text-[11px] text-muted-foreground">{item.label}</p>
            <p
              className={`text-base font-semibold tabular-nums tracking-tight ${
                item.tone === "warn"
                  ? "text-[#9a6100]"
                  : item.tone === "danger"
                    ? "text-destructive"
                    : item.tone === "good"
                      ? "text-success"
                      : ""
              }`}
            >
              {item.value}
            </p>
            {item.detail && (
              <p className="whitespace-nowrap text-[11px] text-muted-foreground">{item.detail}</p>
            )}
          </>
        );
        const base = "block shrink-0 snap-start px-2 py-0.5 sm:min-w-0 sm:px-4 sm:py-3";
        return item.href ? (
          <Link
            key={item.label}
            to={item.href as never}
            className={`${base} rounded-lg transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red`}
          >
            {content}
          </Link>
        ) : (
          <div key={item.label} className={base}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Bottom sheet standar admin. Dipakai untuk filter/aturan supaya kontrol tidak perlu diletakkan
 * di ujung halaman yang panjang dan tidak menutupi daftar saat tidak dipakai.
 */
export function AdminSheet({
  open,
  title,
  detail,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  detail?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <FixedLayer>
      <div
        className="fixed inset-0 z-50 flex items-end bg-black/25"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          type="button"
          aria-label={`Tutup ${title}`}
          className="absolute inset-0 h-full w-full cursor-default"
          onClick={onClose}
        />
        <div className="relative z-10 max-h-[78dvh] w-full overflow-auto rounded-t-2xl border-t border-border bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-2xl lg:left-[272px]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-semibold">{title}</h2>
              {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="min-h-9 min-w-9 shrink-0 rounded-xl border border-border"
            >
              <X className="mx-auto size-4" />
            </button>
          </div>
          <div className="mt-2">{children}</div>
          {footer}
        </div>
      </div>
    </FixedLayer>
  );
}

/** Anggaran tinggi agar tabel/daftar jadi satu-satunya area yang menggulir di layar kecil. */
export const ADMIN_LIST_HEIGHT =
  "max-h-[calc(100dvh-13rem)] md:max-h-[calc(100vh-19rem)] overflow-auto";

export function AdminPageState({
  title = "Data belum tersambung",
  detail = "Read model operasional belum tersedia. Tidak ada angka atau record contoh yang ditampilkan.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#f1d9a8] bg-[#fffaf0] p-3">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm leading-5 text-muted-foreground">{detail}</p>
    </div>
  );
}
export function SectionHeading({ title, detail }: { title: string; detail?: string }) {
  return (
    <div>
      <h2 className="font-semibold">{title}</h2>
      {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}
/** Which eSIM supplier fulfils an order, so admins know whose wallet and console to check. */
export function ProviderPill({ provider }: { provider: string | null | undefined }) {
  if (!provider) return null;
  const triposim = provider === "triposim";
  return (
    <span
      title={triposim ? "Diproses lewat TripoSIM" : "Diproses lewat eSIM Access"}
      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        triposim ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"
      }`}
    >
      {triposim ? "TripoSIM" : "eSIM Access"}
    </span>
  );
}

export function StatusPill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warn" | "danger";
}) {
  const classes = {
    neutral: "bg-secondary text-muted-foreground",
    good: "bg-[#e8f8ed] text-success",
    warn: "bg-[#fff4df] text-[#9a6100]",
    danger: "bg-[#fff0ef] text-destructive",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${classes[tone]}`}
    >
      {children}
    </span>
  );
}
export function DisabledSafeAction({
  children,
  reason = "Aksi aktif setelah backend dan permission tersedia.",
}: {
  children: ReactNode;
  reason?: string;
}) {
  return (
    <button
      type="button"
      disabled
      title={reason}
      className="min-h-11 cursor-not-allowed rounded-xl border border-border px-3 text-sm font-semibold text-muted-foreground"
    >
      {children}
    </button>
  );
}
