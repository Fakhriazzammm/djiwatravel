import {
  Bell,
  Mail,
  MessageCircle,
  CreditCard,
  FileClock,
  Handshake,
  Store,
  LayoutTemplate,
  Gauge,
  BarChart3,
  Globe2,
  Package,
  LifeBuoy,
  Newspaper,
  ListChecks,
  RotateCcw,
  ScanLine,
  Settings,
  ShoppingBag,
  Truck,
  ShoppingCart,
  ShieldCheck,
  Tags,
  TicketPercent,
  UserRound,
  UsersRound,
  Wallet,
} from "lucide-react";

export const adminNavigation = [
  ["Hari ini", "/admin/today", Gauge],
  ["Semua pesanan", "/admin/pesanan", Package],
  ["Customers", "/admin/customers", UsersRound],
  ["Orders", "/admin/orders", ListChecks],
  ["Payments", "/admin/payments", CreditCard],
  ["Refunds", "/admin/refunds", RotateCcw],
  ["Support", "/admin/support", LifeBuoy],
  ["Notifikasi", "/admin/notifications", Bell],
  ["Keuangan", "/admin/finance", Wallet],
  ["Affiliate", "/admin/affiliates", Handshake],
  ["Reseller", "/admin/resellers", Store],
  ["Katalog", "/admin/catalog", Tags],
  ["Pre-order", "/admin/preorders", ShoppingBag],
  ["Titip Belanja", "/admin/shopping", ShoppingCart],
  ["Provisioning", "/admin/provisioning", ShieldCheck],
  ["Audit log", "/admin/audit-log", FileClock],
  ["Team", "/admin/team", UserRound],
  ["Settings", "/admin/settings", Settings],
  ["Voucher", "/admin/vouchers", TicketPercent],
  ["Email", "/admin/email", Mail],
] as const;

export const adminNavigationGroups = [
  { label: "Ringkasan", items: [adminNavigation[0], adminNavigation[1]] },
  {
    label: "eSIM",
    items: [
      ["Pesanan eSIM", "/admin/orders", ListChecks],
      ["Katalog & Harga", "/admin/catalog", Tags],
      adminNavigation[11],
      adminNavigation[17],
      ["Aktivasi & Provisioning", "/admin/provisioning", ShieldCheck],
      ["Pengaturan eSIM", "/admin/settings#esim", Settings],
    ],
  },
  {
    label: "Titip Belanja",
    items: [
      ["Pesanan", "/admin/shopping", ShoppingCart],
      ["Pesan", "/admin/shopping#requests", MessageCircle],
      ["Katalog Produk", "/admin/shopping#catalog", Tags],
      ["Pengaturan", "/admin/shopping#settings", Settings],
    ],
  },
  {
    label: "Kirim Barang",
    items: [
      ["Pengiriman", "/admin/shipping", Truck],
      ["Scan & Batch", "/admin/shipping#scan", ScanLine],
      ["Petugas", "/admin/shipping#staff", UsersRound],
      ["Pengaturan", "/admin/shipping#settings", Settings],
    ],
  },
  {
    label: "Feeds",
    items: [
      ["Tinjauan", "/admin/feeds", Newspaper],
      ["Laporan", "/admin/feeds#reports", LifeBuoy],
      ["Semua post", "/admin/feeds#posts", ListChecks],
      ["Pengaturan", "/admin/feeds#settings", Settings],
    ],
  },
  {
    label: "Fitur Travel",
    items: [
      ["Itinerary & Peta", "/admin/settings#itinerary", Tags],
      ["Scan Struk", "/admin/settings#receipt", Tags],
      ["Penerbangan", "/admin/settings#flights", Tags],
      ["Ide Tempat", "/admin/settings#places", Tags],
      ["Template Itinerary", "/admin/templates", LayoutTemplate],
      ["Akses Tamu", "/admin/settings#guests", UsersRound],
    ],
  },
  {
    label: "Pelanggan & Layanan",
    items: [
      ["Pelanggan", "/admin/customers", UsersRound],
      ["Bantuan", "/admin/support", LifeBuoy],
    ],
  },
  {
    label: "Marketing",
    items: [
      adminNavigation[18],
      adminNavigation[7],
      ["Tulis email", "/admin/email-editor", Mail],
      ["Tulis notifikasi", "/admin/notifications-compose", Bell],
      adminNavigation[9],
      ["SEO & Google", "/admin/settings#marketing", Tags],
    ],
  },
  {
    label: "Keuangan",
    items: [
      ["Laporan Keuangan", "/admin/finance", Wallet],
      ["Pembayaran", "/admin/payments", CreditCard],
      ["Refund", "/admin/refunds", RotateCcw],
    ],
  },
  {
    label: "Sistem",
    items: [
      ["Tim & Akses", "/admin/team", UserRound],
      ["Privasi", "/admin/privasi", ShieldCheck],
      adminNavigation[14],
      ["PWA", "/admin/settings#pwa", Settings],
      ["Status Integrasi", "/admin/settings", Settings],
    ],
  },
] as const;

export function isAdminNavigationActive(pathname: string, href: string, hash = "") {
  const [path, anchor = ""] = href.split("#");
  return (
    (pathname === path ||
      (path !== "/admin/today" && pathname.startsWith(`${path}/`)) ||
      (path === "/admin/today" && pathname === "/admin")) &&
    hash.replace(/^#/, "") === anchor
  );
}

/**
 * The sidebar is flat: three groups, one entry per service. `group` points at the matching
 * adminNavigationGroups entry, whose items become that service's tab bar under the header.
 */
export type AdminSidebarEntry = {
  label: string;
  href: string;
  icon: (typeof adminNavigation)[number][2];
  group?: string;
  /** Extra path prefixes that keep this entry highlighted (detail pages, legacy hubs). */
  also?: readonly string[];
};

export const adminSidebar: readonly { label: string; items: readonly AdminSidebarEntry[] }[] = [
  {
    label: "Operasional",
    items: [
      { label: "Hari ini", href: "/admin/today", icon: Gauge, also: ["/admin"] },
      { label: "Semua pesanan", href: "/admin/pesanan", icon: Package },
      { label: "Analitik", href: "/admin/analytics", icon: BarChart3, also: ["/admin/traffic"] },
      {
        label: "Pelanggan & chat",
        href: "/admin/customers",
        icon: UsersRound,
        group: "Pelanggan & Layanan",
        also: ["/admin/customer", "/admin/support"],
      },
    ],
  },
  {
    label: "Layanan",
    items: [
      {
        label: "eSIM",
        href: "/admin/orders",
        icon: ListChecks,
        group: "eSIM",
        also: ["/admin/catalog", "/admin/preorders", "/admin/provisioning"],
      },
      {
        label: "Titip Belanja",
        href: "/admin/shopping",
        icon: ShoppingCart,
        group: "Titip Belanja",
      },
      { label: "Kirim Barang", href: "/admin/shipping", icon: Truck, group: "Kirim Barang" },
      { label: "Feeds", href: "/admin/feeds", icon: Newspaper, group: "Feeds" },
      { label: "Fitur Travel", href: "/admin/templates", icon: Globe2, group: "Fitur Travel" },
    ],
  },
  {
    label: "Bisnis",
    items: [
      {
        label: "Keuangan",
        href: "/admin/payments",
        icon: Wallet,
        group: "Keuangan",
        also: ["/admin/finance", "/admin/refunds"],
      },
      {
        label: "Marketing",
        href: "/admin/email",
        icon: Mail,
        group: "Marketing",
        also: [
          "/admin/notifications",
          "/admin/notifications-compose",
          "/admin/email-editor",
          "/admin/affiliates",
        ],
      },
      { label: "Reseller", href: "/admin/resellers", icon: Store },
      {
        label: "Sistem",
        href: "/admin/settings",
        icon: Settings,
        group: "Sistem",
        also: ["/admin/team", "/admin/privasi", "/admin/audit-log"],
      },
    ],
  },
];

export function isSidebarEntryActive(entry: AdminSidebarEntry, pathname: string) {
  const prefixes = [entry.href, ...(entry.also ?? [])];
  if (entry.href === "/admin/today")
    return pathname === "/admin" || pathname.startsWith("/admin/today");
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** The sidebar entry owning this page; a matching tab (path + hash) wins over a bare path match. */
export function resolveSidebarEntry(pathname: string, hash: string) {
  const entries = adminSidebar.flatMap((g) => g.items);
  const byTab = entries.find((e) => {
    const group = adminNavigationGroups.find((g) => g.label === e.group);
    return group?.items.some(
      ([, href]) => href.includes("#") && isAdminNavigationActive(pathname, href, hash),
    );
  });
  return byTab ?? entries.find((e) => isSidebarEntryActive(e, pathname));
}

/** Tab bar for the service the current page belongs to, taken from its navigation group. */
export function adminTabsFor(pathname: string, hash: string) {
  const entry = resolveSidebarEntry(pathname, hash);
  const group = adminNavigationGroups.find((g) => g.label === entry?.group);
  if (!entry || !group) return null;
  return {
    label: entry.label,
    tabs: group.items.map(([label, href]) => ({
      label,
      href,
      active: isAdminNavigationActive(pathname, href, hash),
    })),
  };
}
