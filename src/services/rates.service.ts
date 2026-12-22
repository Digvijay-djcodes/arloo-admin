import { doc, writeBatch, type DocumentData } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { addDays, dayKey, dayLabel, istHour } from "@/lib/format";
import type { Actor } from "@/services/activity.service";
import type { DistrictItem } from "@/types/territory";

/*
 * rates/{2406} may be changed at any time. At 8 AM the server publishes what is there as the rate of that
 * day; shops see it and orders are billed from it. So an edit before 8 AM counts today, after it tomorrow.
 * Orders are never priced here.
 */

export const RATE_FIELDS = [
  { product: "Broiler", unit: "kg", arlo: "broilerArlo", market: "broilerMarket" },
  { product: "Egg", unit: "tray", arlo: "eggArlo", market: "eggMarket" },
  { product: "Mutton", unit: "kg", arlo: "muttonArlo", market: "muttonMarket" },
] as const;

export type RateKey = (typeof RATE_FIELDS)[number]["arlo" | "market"];
/** Without mutton for a district that does not sell it. */
export type RateValues = Partial<Record<RateKey, number>>;

/** What shops are billed for mutton while a district has no mutton rate (functions/src/rates.ts). */
export const DEFAULT_MUTTON = { muttonArlo: 1000, muttonMarket: 1100 };

/** The day an edit made now takes effect. */
export function effectiveDay(now = Date.now()): string {
  const today = dayKey(now);
  return istHour(now) < 8 ? today : addDays(today, 1);
}

/** Whether the rate was already set for the day an edit would now take effect. */
export function isRateSet(rate: DocumentData | undefined, now = Date.now()): boolean {
  const at = Number(rate?.updatedAt) || 0;
  return at > 0 && Number(rate?.broilerArlo) > 0 && effectiveDay(at) === effectiveDay(now);
}

/** The Monday-to-Sunday document of the shop app's rate history: "21-Dec-to-27-Dec-2026". */
export function weekOf(day: string) {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = dayLabel(addDays(day, -weekday));
  const end = dayLabel(addDays(day, 6 - weekday));
  const dash = (s: string) => s.replace(/ /g, "-");
  return { batchId: `${dash(start.slice(0, 6))}-to-${dash(end)}`, startDate: start, endDate: end };
}

/** Same path as in the shop app, which keeps the spaces of names like "Medchal Malkajgiri". */
export const historyPath = (d: DistrictItem) =>
  `rateHistory/${d.stateName}_${d.stateId}/districts/${d.name}_${d.code}/weekly_batches`;

/** Where earlier versions of the portal wrote it. */
export const oldHistoryPath = (d: DistrictItem) => historyPath(d).replace(/\s+/g, "_");

/** Also creates the rate of a district that has none yet. */
export async function saveRates(d: DistrictItem, values: RateValues, actor: Actor): Promise<string> {
  const day = effectiveDay();
  const place = { stateCode: d.stateId, stateName: d.stateName, districtCode: d.code, districtName: d.name };
  const stamp = { updatedAt: Date.now(), updatedBy: actor.name };
  const week = weekOf(day);

  const batch = writeBatch(db);
  batch.set(doc(db, "rates", d.id), { ...place, ...values, ...stamp, lastTargetDateUpdated: dayLabel(day) }, { merge: true });
  batch.set(
    doc(db, `${historyPath(d)}/${week.batchId}`),
    { ...week, ...place, rates: { [dayLabel(day)]: { ...values, ...stamp } } },
    { merge: true },
  );
  await batch.commit();
  return day;
}
