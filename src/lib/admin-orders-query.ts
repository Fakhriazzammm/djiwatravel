/** Client-safe constants for the Orders list query; the SQL lives in admin-read-model.server.ts. */
export const ADMIN_ORDERS_PAGE_SIZE = 25;
export const ADMIN_ORDER_STATUSES = [
  "ALL",
  "ORDER_CREATED",
  "PAYMENT_PENDING",
  "PAYMENT_CONFIRMED",
  "PROVISIONING",
  "PROVISIONING_FAILED",
  "READY",
  "INSTALLED",
  "EXPIRED",
  "CANCELLED",
  "REFUNDED",
] as const;
export const ADMIN_ORDER_MODES = ["ALL", "instant", "preorder"] as const;
export const ADMIN_ORDER_RANGES = [
  "ALL",
  "TODAY",
  "YESTERDAY",
  "WEEK",
  "LAST_WEEK",
  "MONTH",
  "LAST_MONTH",
  "3M",
  "6M",
  "7D",
  "30D",
] as const;
/** Period tabs shown on Orders, in order. 7D/30D stay valid in URLs but have no tab. */
export const ADMIN_ORDER_PERIOD_TABS = [
  ["TODAY", "Hari ini"],
  ["YESTERDAY", "Kemarin"],
  ["WEEK", "Minggu ini"],
  ["LAST_WEEK", "Minggu lalu"],
  ["MONTH", "Bulan ini"],
  ["LAST_MONTH", "Bulan lalu"],
  ["3M", "3 bulan"],
  ["6M", "6 bulan"],
  ["ALL", "Semua"],
] as const;
