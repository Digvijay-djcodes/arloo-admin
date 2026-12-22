import type { LiveOrder } from "@/context/DataContext";
import { addDays, dayKey, parseAmount, todayKey } from "@/lib/format";
import { deliveryDay, payState, productKind } from "@/lib/orders";

/** The day an order counts for: its delivery day, or for equipment the day it was placed. */
export const orderDay = (o: LiveOrder) => deliveryDay(o) || dayKey(o.createdAt || 0);

export interface Totals {
  orders: number;
  delivered: number;
  billed: number;
  received: number;
  credit: number;
  due: number;
  noBill: number;
  shops: number;
  chickenKg: number;
  muttonKg: number;
  eggTrays: number;
}

/** Cancelled orders count nowhere. An order without a bill counts as an order, never as money. */
export function totals(orders: LiveOrder[]): Totals {
  const t: Totals = {
    orders: 0, delivered: 0, billed: 0, received: 0, credit: 0, due: 0, noBill: 0, shops: 0, chickenKg: 0, muttonKg: 0, eggTrays: 0,
  };
  const shops = new Set<string>();
  for (const o of orders) {
    if (o.status === "CANCELLED") continue;
    const amount = parseAmount(o.total_cost), state = payState(o), kind = productKind(o);
    t.orders++;
    shops.add(o.uid);
    if (o.status === "DELIVERED") t.delivered++;
    t.billed += amount;
    if (state === "CASH" || state === "ONLINE") t.received += amount;
    if (state === "CREDIT") t.credit += amount;
    if (state === "DUE") t.due += amount;
    if (state === "NO_BILL") t.noBill++;
    if (kind === "CHICKEN") t.chickenKg += parseAmount(o.total_weight);
    if (kind === "MUTTON") t.muttonKg += parseAmount(o.total_weight);
    if (kind === "EGG") t.eggTrays += parseAmount(o.total_tray);
  }
  t.shops = shops.size;
  return t;
}

/** The last days up to today, and as many days before them. */
export function splitPeriod(orders: LiveOrder[], days: number, today = todayKey()) {
  const start = addDays(today, 1 - days), before = addDays(start, -days);
  const now: LiveOrder[] = [], previous: LiveOrder[] = [];
  for (const o of orders) {
    const day = orderDay(o);
    if (day >= start && day <= today) now.push(o);
    else if (day >= before && day < start) previous.push(o);
  }
  return { start, now, previous };
}

export function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item); else groups.set(k, [item]);
  }
  return groups;
}
