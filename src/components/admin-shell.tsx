import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { adminSidebar, adminTabsFor, resolveSidebarEntry } from "@/components/admin-navigation";
import { FixedLayer } from "@/components/motion-primitives";
import { signOutBetterAuth } from "@/lib/better-auth-client";
import { getAdminReadiness } from "@/lib/admin-readiness.fn";
import { getAdminChatUnread } from "@/lib/shopper-chat.fn";

/** Red count badge: number of customer chats waiting for the team. */
export function CountBadge({ n, label }: { n: number; label: string }) {
  if (n <= 0) return null;
  return (
    <span
      className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-[11px] font-semibold leading-5 text-white"
      aria-label={`${n} ${label}`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

const adminUi = {
  canvas: "bg-background text-foreground",
  surface: "rounded-2xl border border-border bg-surface",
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
  as?: "section" | "article" | "div" | "aside";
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
  tabBadges,
}: {
  children: ReactNode;
  title: string;
  subtitle?: string;
  /** Small counters on the service tab bar, keyed by the tab's href (e.g. "/admin/shopping#requests"). */
  tabBadges?: Record<string, ReactNode>;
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
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const [blockers, setBlockers] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    getAdminReadiness()
      .then((items) => live && setBlockers(items.filter((i) => !i.ready && !i.external).length))
      .catch(() => live && setBlockers(null));
    return () => {
      live = false;
    };
  }, []);
  const active = resolveSidebarEntry(location.pathname, location.hash);
  const tabBar = adminTabsFor(location.pathname, location.hash);
  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    void navigate({ to: "/admin/pesanan", search: { q: query.trim(), kind: "" } });
  };
  return (
    <div className={`admin-flat min-h-screen ${adminUi.canvas}`}>
      {/* Chrome that must hug the viewport lives outside the animating page subtree. */}
      <FixedLayer>
        <aside
          id="admin-mobile-drawer"
          aria-label="Navigasi admin"
          className={`fixed inset-y-0 left-0 z-50 flex w-[232px] flex-col overflow-y-auto border-r border-border bg-surface p-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:w-16 lg:items-stretch lg:border-neutral-800 lg:bg-neutral-950 lg:p-2 lg:text-neutral-300 transition-transform duration-200 motion-reduce:transition-none ${collapsed ? "lg:-translate-x-full" : "lg:translate-x-0"} ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex items-center justify-between px-2 pb-3 pt-1 lg:justify-center lg:px-0">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-[30px] items-center justify-center bg-brand-red text-sm font-bold text-white lg:size-10 lg:bg-white lg:text-neutral-950"
              >
                D
              </span>
              <p className="text-[13px] font-bold leading-tight lg:hidden">
                Djiwa Travel
                <span className="block font-medium text-muted-foreground">Admin</span>
              </p>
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
          <nav className="flex-1" aria-label="Menu admin">
            {adminSidebar.map((group) => (
              <div key={group.label} className="mb-1">
                <p className="px-2.5 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground/80 lg:mx-2 lg:mt-2 lg:h-px lg:overflow-hidden lg:bg-neutral-800 lg:p-0 lg:text-[0px]">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((entry) => {
                    const isActive = active?.href === entry.href;
                    const Icon = entry.icon;
                    return (
                      <Link
                        key={entry.href}
                        to={entry.href as never}
                        onClick={closeMenu}
                        aria-current={isActive ? "page" : undefined}
                        title={entry.label}
                        className={`flex min-h-10 items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red lg:min-h-11 lg:justify-center lg:px-0 ${isActive ? "bg-brand-red/10 text-brand-red lg:bg-white lg:text-neutral-950" : "text-muted-foreground hover:bg-secondary hover:text-foreground lg:text-neutral-400 lg:hover:bg-neutral-800 lg:hover:text-white"}`}
                      >
                        <Icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                        <span className="flex-1 lg:sr-only">{entry.label}</span>
                        {entry.href === "/admin/shopping" && (
                          <CountBadge n={chatWaiting} label="pesan menunggu" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
          <div className="mt-4 rounded-xl bg-secondary px-3 py-2.5 text-[11px] text-muted-foreground lg:bg-transparent lg:px-0 lg:text-center lg:text-neutral-400">
            <p className="font-semibold text-foreground lg:sr-only">Admin</p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={signingOut}
              title="Keluar"
              className="mt-1 inline-flex items-center gap-1.5 font-medium hover:text-foreground disabled:opacity-60 lg:min-h-11 lg:w-full lg:justify-center lg:hover:text-white"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              <span className="lg:sr-only">{signingOut ? "Keluar…" : "Keluar"}</span>
            </button>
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
        className={`transition-[padding] duration-200 motion-reduce:transition-none ${collapsed ? "lg:pl-0" : "lg:pl-16"}`}
      >
        <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 px-3 py-2.5 backdrop-blur-md sm:px-6">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-3">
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
              onClick={toggleSidebar}
              className="hidden min-h-9 min-w-9 rounded-xl border border-border bg-surface p-2 text-muted-foreground hover:bg-secondary lg:block"
              aria-label={collapsed ? "Tampilkan sidebar" : "Sembunyikan sidebar"}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </button>
            <h1 className="min-w-[140px] flex-1 truncate text-lg font-bold tracking-tight sm:text-[22px]">
              {title}
            </h1>
            <form
              onSubmit={submitSearch}
              role="search"
              className="flex h-10 w-full items-center gap-2 rounded-xl border border-border bg-surface px-3 text-[13px] text-muted-foreground sm:w-[300px]"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Cari order, pelanggan, kode"
                placeholder="Cari order, pelanggan, kode…"
                className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
              />
              <kbd className="hidden rounded-md border border-border px-1.5 text-[11px] sm:block">
                ⌘K
              </kbd>
            </form>
            <Link
              to="/admin/settings"
              className={`inline-flex h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold ${blockers === 0 ? "bg-[#e8f8ed] text-success" : "bg-[#fff4df] text-[#9a6100]"}`}
            >
              <span
                aria-hidden="true"
                className={`size-[7px] rounded-full ${blockers === 0 ? "bg-success" : "bg-[#e5a000]"}`}
              />
              {blockers === null
                ? "Cek sistem"
                : blockers === 0
                  ? "Semua sistem normal"
                  : `${blockers} integrasi perlu dicek`}
            </Link>
          </div>
          {tabBar && (
            <nav
              aria-label={`Bagian ${tabBar.label}`}
              className="mx-auto mt-2.5 flex max-w-[1360px] overflow-x-auto border border-border bg-surface"
            >
              {tabBar.tabs.map((tab) => {
                const [path, hash] = tab.href.split("#");
                return (
                  <Link
                    key={tab.href}
                    to={path as never}
                    hash={hash ?? ""}
                    aria-current={tab.active ? "page" : undefined}
                    className={`inline-flex h-9 shrink-0 items-center px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red ${tab.active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}
                  >
                    {tab.label}
                    {tabBadges?.[tab.href] ? (
                      <span
                        className={`ml-1.5 rounded-full px-1.5 text-[11px] font-bold ${tab.active ? "bg-background/20" : "bg-brand-red-soft text-brand-red"}`}
                      >
                        {tabBadges[tab.href]}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          )}
        </header>
        <div data-admin-content className="mx-auto w-full max-w-[1360px] px-3 py-4 sm:px-6 sm:py-5">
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
  const toneClass = (tone: AdminStatItem["tone"]) =>
    tone === "warn"
      ? "text-[#8a5200]"
      : tone === "danger"
        ? "text-destructive"
        : tone === "good"
          ? "text-[#137a48]"
          : "text-muted-foreground";
  return (
    <div className={`grid grid-cols-2 gap-px border border-border bg-border ${cols} ${className}`}>
      {items.map((item) => {
        const content = (
          <>
            <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {item.label}
            </p>
            <p className="mt-1 truncate text-[22px] font-medium leading-tight tabular-nums">
              {item.value}
            </p>
            {item.detail && (
              <p
                className={`line-clamp-2 break-words font-mono text-[10.5px] leading-snug ${toneClass(item.tone)}`}
              >
                {item.detail}
              </p>
            )}
          </>
        );
        const base = "block min-w-0 bg-surface px-3 py-3";
        return item.href ? (
          <Link
            key={item.label}
            to={item.href as never}
            className={`${base} transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red`}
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
        className="fixed inset-0 z-50 flex items-end bg-black/30 lg:items-center lg:justify-center lg:pl-[272px]"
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
        <div className="relative z-10 max-h-[85dvh] w-full overflow-auto rounded-t-2xl border-t border-border bg-surface p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl lg:max-w-xl lg:rounded-2xl lg:border">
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
  const look =
    provider === "firsty"
      ? { label: "Firsty", cls: "bg-emerald-100 text-emerald-800" }
      : provider === "iak"
        ? { label: "IAK (lama)", cls: "bg-amber-100 text-amber-800" }
        : { label: "eSIM Access (lama)", cls: "bg-sky-100 text-sky-800" };
  return (
    <span
      title={`Diproses lewat ${look.label}`}
      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${look.cls}`}
    >
      {look.label}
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

const PIPELINE_STEPS = ["Dibayar", "Diproses", "Siap", "Terpasang"] as const;

/** Four-step fulfilment bar (paid → provisioning → ready → installed) so a queue reads at a glance. */
export function PipelineBar({ status }: { status: string }) {
  const failed = ["PROVISIONING_FAILED", "EXPIRED", "CANCELLED", "REFUNDED"].includes(status);
  const reached =
    status === "INSTALLED"
      ? 4
      : status === "READY"
        ? 3
        : ["PROVISIONING", "PAYMENT_CONFIRMED"].includes(status)
          ? 1
          : 0;
  const active = ["PROVISIONING", "PAYMENT_CONFIRMED"].includes(status);
  return (
    <span
      className="flex gap-0.5"
      role="img"
      aria-label={`Tahap: ${failed ? "gagal" : (PIPELINE_STEPS[Math.max(reached - 1, 0)] ?? "Belum dibayar")}`}
    >
      {PIPELINE_STEPS.map((step, i) => (
        <span
          key={step}
          title={step}
          className={`h-1 w-4 rounded-full ${
            failed
              ? "bg-destructive/40"
              : i < reached
                ? "bg-emerald-500"
                : i === reached && active
                  ? "bg-amber-500"
                  : "bg-border"
          }`}
        />
      ))}
    </span>
  );
}
