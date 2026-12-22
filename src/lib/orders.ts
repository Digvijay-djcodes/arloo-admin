import { addDays, dayKey, dayLabel, hasAmount, parseAmount, parseDay, todayKey } from "@/lib/format";
import type { Order } from "@/types/order";

export const isOpen = (o: Order) => o.status !== "DELIVERED" && o.status !== "CANCELLED";

/** The day the shop wants its goods. Empty for equipment, which has no delivery day. */
export const deliveryDay = (o: Order) => parseDay(o.delivery_date);

export const isLate = (o: Order, today = todayKey()) => isOpen(o) && deliveryDay(o) !== "" && deliveryDay(o) < today;

export function dayName(key: string, today = todayKey()): string {
  if (!key) return "-";
  if (key === today) return "Today";
  if (key === addDays(today, 1)) return "Tomorrow";
  return dayLabel(key);
}

export type ProductKind = "CHICKEN" | "MUTTON" | "EGG" | "CAGE" | "EQUIPMENT";

export function productKind(o: Order): ProductKind {
  if (o.isEquipment) return "EQUIPMENT";
  if (o.order_type === "MUTTON") return "MUTTON";
  if (o.order_type === "CAGE") return "CAGE";
  if (o.order_type === "EGG" || (!o.chicken_type && o.egg_type)) return "EGG";
  return "CHICKEN";
}

export function productName(o: Order): string {
  switch (productKind(o)) {
    case "EQUIPMENT": return o.items?.length === 1 ? o.items[0].name : `${o.items?.length || 0} equipment items`;
    case "EGG": return o.egg_type || "Eggs";
    case "MUTTON": return o.chicken_type || "Mutton";
    default: return o.chicken_type || "Chicken";
  }
}

export function quantity(o: Order): string {
  switch (productKind(o)) {
    case "EQUIPMENT": return `${o.items?.reduce((n, i) => n + (Number(i.quantity) || 0), 0) || 0} pcs`;
    case "EGG": return o.total_tray ? `${o.total_tray} trays` : "-";
    case "CAGE": return `${o.cage_count || 0} cages`;
    case "MUTTON": return `${parseAmount(o.total_weight)} kg${o.goat_count ? ` · ${o.goat_count} goats` : ""}`;
    default: return o.total_weight ? `${parseAmount(o.total_weight)} kg` : "-";
  }
}

export type PayState = "NO_BILL" | "DUE" | "CASH" | "ONLINE" | "CREDIT" | "CANCELLED";

export const PAY_LABEL: Record<PayState, string> = {
  NO_BILL: "Waiting for bill",
  DUE: "Not paid",
  CASH: "Paid in cash",
  ONLINE: "Paid online",
  CREDIT: "On credit",
  CANCELLED: "Cancelled",
};

/** A driver came back with it, and it has to be planned again. */
export const isFailed = (o: Order) => (o.status === "ASSIGNED" && Boolean(o.deliveryIssue)) || (o.status === "CONFIRMED" && Boolean(o.deliveryFailReason));

export function payState(o: Order): PayState {
  if (o.status === "CANCELLED") return "CANCELLED";
  if (o.paymentStatus === "Added to Credit") return "CREDIT";
  if (o.paymentSettled === true) {
    if (/pay later|credit/i.test(o.payment_method) && o.paymentStatus !== "Paid") return "CREDIT";
    const how = `${o.settledVia || ""} ${o.settledVia ? "" : o.payment_method}`;
    return o.cashByDriverId || /cash|\bcod\b/i.test(how) ? "CASH" : "ONLINE";
  }
  return hasAmount(o.total_cost) ? "DUE" : "NO_BILL";
}

const STEP_ORDER = ["PLACED", "CONFIRMED", "ASSIGNED", "OUT_FOR_DELIVERY"];

/** What needs an admin first: the earliest delivery day, then the least advanced order, then the oldest. */
export function byUrgency(a: Order, b: Order): number {
  const day = (o: Order) => deliveryDay(o) || dayKey(o.createdAt || 0);
  return day(a).localeCompare(day(b))
    || STEP_ORDER.indexOf(a.status) - STEP_ORDER.indexOf(b.status)
    || (a.createdAt || 0) - (b.createdAt || 0);
}

export const orderLink = (o: Order) =>
  `/${isOpen(o) ? "live-orders" : "order-history"}/${encodeURIComponent(o.orderNo)}?shop=${encodeURIComponent(o.uid)}`;
