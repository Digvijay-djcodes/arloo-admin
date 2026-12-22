import {
  collection, doc, onSnapshot, runTransaction, setDoc, writeBatch, type DocumentData,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { AdminRecord, AdminRole } from "@/services/admins.service";
import type { Actor } from "@/services/activity.service";
import type { DistrictItem, PincodeDirectory, PincodeEntry, StateItem, Territory, ZoneItem } from "@/types/territory";

/*
 * Pincode -> Zone -> District -> State.
 *
 *  states/{24}            only what differs from the rates list (a hidden or an added state)
 *  districts/{2406}       same, for districts
 *  zones/{id}             name, district and the zone's pincodes
 *  zonePincodes/{500001}  which zone owns the pincode: keeps it in one zone, even with two admins at work
 *  shopTerritory/{uid}    a zone chosen by hand for one shop. Kept apart from shopInfo, which the shop
 *                         app overwrites as a whole
 *  pincodeDirectory/{24}  the official India Post list the zones are made from
 *
 * The list of districts comes from rates/{id}: it is what shops are billed from.
 */

type Row = DocumentData & { id: string };

export const EMPTY_TERRITORY: Territory = { stateId: "", districtId: "", zoneId: "" };
export const PINCODE = /^[1-9]\d{5}$/;

const text = (v: unknown) => String(v ?? "").trim();
/** "Medchal-Malkajgiri" and "medchal malkajgiri" are the same district. */
export const nameKey = (v: unknown) => text(v).toLowerCase().replace(/[^a-z0-9]/g, "");

// ── Directory ───────────────────────────────────────────────────────────────

export interface Directory {
  states: StateItem[];
  districts: DistrictItem[];
  zones: ZoneItem[];
  state: Map<string, StateItem>;
  district: Map<string, DistrictItem>;
  zone: Map<string, ZoneItem>;
  zoneByPincode: Map<string, ZoneItem>;
  /** Our id for an id or name from older records ("telangana" -> "24"). */
  stateId: (id: unknown, name?: unknown) => string;
  districtId: (id: unknown, name?: unknown, stateId?: string) => string;
}

export function buildDirectory(input: { rates: Row[]; states: Row[]; districts: Row[]; zones: Row[] }): Directory {
  const state = new Map<string, StateItem>();
  const district = new Map<string, DistrictItem>();
  const oldState = new Map<string, string>();
  const oldDistrict = new Map<string, string>();

  for (const r of input.rates) {
    const stateId = text(r.stateCode);
    if (!stateId || !text(r.districtName)) continue;
    if (!state.has(stateId)) state.set(stateId, { id: stateId, name: text(r.stateName) || stateId, isActive: true });
    district.set(r.id, {
      id: r.id, code: text(r.districtCode), name: text(r.districtName),
      stateId, stateName: text(r.stateName), isActive: true, hasRate: true,
    });
  }

  const findState = (name: unknown) =>
    nameKey(name) ? [...state.values()].find((s) => nameKey(s.name) === nameKey(name))?.id || "" : "";
  const stateId = (id: unknown, name?: unknown) => {
    const key = text(id);
    if (state.has(key)) return key;
    return oldState.get(key) || findState(name) || key;
  };

  for (const s of input.states) {
    const known = state.get(s.id) || state.get(findState(s.name));
    if (known) {
      if (known.id !== s.id) oldState.set(s.id, known.id);
      known.isActive = s.isActive !== false;
    } else {
      state.set(s.id, { id: s.id, name: text(s.name) || s.id, isActive: s.isActive !== false });
    }
  }

  const findDistrict = (name: unknown, inState: string) =>
    nameKey(name)
      ? [...district.values()].find((d) => nameKey(d.name) === nameKey(name) && (!inState || d.stateId === inState))?.id || ""
      : "";
  const districtId = (id: unknown, name?: unknown, inState = "") => {
    const key = text(id);
    if (district.has(key)) return key;
    return oldDistrict.get(key) || findDistrict(name, inState) || key;
  };

  for (const d of input.districts) {
    const inState = stateId(d.stateId, d.stateName);
    const known = district.get(d.id) || district.get(findDistrict(d.name, inState));
    if (known) {
      if (known.id !== d.id) oldDistrict.set(d.id, known.id);
      known.isActive = d.isActive !== false;
    } else {
      district.set(d.id, {
        id: d.id, code: text(d.code), name: text(d.name) || d.id, stateId: inState,
        stateName: state.get(inState)?.name || text(d.stateName), isActive: d.isActive !== false, hasRate: false,
      });
    }
  }

  const zone = new Map<string, ZoneItem>();
  const zoneByPincode = new Map<string, ZoneItem>();
  for (const z of input.zones) {
    const id = districtId(z.districtId, z.districtName, stateId(z.stateId, z.stateName));
    const parent = district.get(id);
    const item: ZoneItem = {
      id: z.id, name: text(z.name) || z.id,
      districtId: id, districtName: parent?.name || text(z.districtName),
      stateId: parent?.stateId || stateId(z.stateId, z.stateName), stateName: parent?.stateName || text(z.stateName),
      pincodes: Array.isArray(z.pincodes) ? z.pincodes.map(text).sort() : [],
      isActive: z.isActive !== false, updatedAt: z.updatedAt, updatedByName: z.updatedByName,
    };
    zone.set(z.id, item);
    if (item.isActive) item.pincodes.forEach((p) => zoneByPincode.set(p, item));
  }

  const byName = <T extends { name: string }>(items: Iterable<T>) =>
    [...items].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  return {
    states: byName(state.values()), districts: byName(district.values()), zones: byName(zone.values()),
    state, district, zone, zoneByPincode, stateId, districtId,
  };
}

export const territoryOfZone = (z: ZoneItem): Territory => ({ stateId: z.stateId, districtId: z.districtId, zoneId: z.id });

/** "Telangana › Hyderabad › Zone 1" */
export function territoryLabel(dir: Directory, t: Territory): string {
  return [dir.state.get(t.stateId)?.name, dir.district.get(t.districtId)?.name, dir.zone.get(t.zoneId)?.name]
    .filter(Boolean).join(" › ");
}

// ── Where a shop belongs ────────────────────────────────────────────────────

export type TerritorySource = "MANUAL" | "PINCODE" | "NONE";

/**
 * 1. the zone an admin chose for this shop; 2. the zone of its pincode; 3. no zone: only the district it
 * signed up with, so that the District Admin finds it in the "no zone" list.
 */
export function resolveShopTerritory(
  dir: Directory, info: DocumentData | undefined, personal: DocumentData | undefined, chosen: DocumentData | undefined,
): Territory & { pincode: string; source: TerritorySource } {
  const pincode = [personal?.pincode, info?.pincode].map(text).find((p) => PINCODE.test(p)) || "";
  // Older portal versions saved the chosen zone on shopInfo itself
  const manual = dir.zone.get(text(chosen ? chosen.source === "MANUAL" && chosen.zoneId : info?.zoneId));
  if (manual) return { ...territoryOfZone(manual), pincode, source: "MANUAL" };

  const byPincode = dir.zoneByPincode.get(pincode);
  if (byPincode) return { ...territoryOfZone(byPincode), pincode, source: "PINCODE" };

  const stateId = dir.stateId(personal?.stateCode, personal?.state || info?.shopState);
  // By name first: the district code of some older profiles is out of step with the name (as in the bills)
  const named = personal?.district ? dir.districtId("", personal.district, stateId) : "";
  const coded = personal?.districtCode ? `${stateId}${text(personal.districtCode)}` : "";
  const districtId = dir.district.has(named) ? named : dir.district.has(coded) ? coded : "";
  return { stateId: dir.state.has(stateId) ? stateId : "", districtId, zoneId: "", pincode, source: "NONE" };
}

// ── What an admin may see ───────────────────────────────────────────────────

export interface AdminScope {
  role: AdminRole;
  stateId: string;
  districtIds: string[];
  zoneId: string;
  /** False: no area was given to this admin yet, so nothing is shown. */
  assigned: boolean;
  label: string;
}

export function adminScope(dir: Directory, admin: AdminRecord): AdminScope {
  const stateId = dir.stateId(admin.stateId, admin.stateName);
  const ids = admin.districtIds?.length ? admin.districtIds : admin.assignedDistrictId ? [admin.assignedDistrictId] : [];
  const districtIds = ids.map((id, i) => dir.districtId(id, admin.districtNames?.[i], stateId)).filter(Boolean);
  const names = districtIds.map((id) => dir.district.get(id)?.name || id);
  const stateName = dir.state.get(stateId)?.name || "";

  switch (admin.role) {
    case "SUPER_ADMIN":
      return { role: admin.role, stateId: "", districtIds: [], zoneId: "", assigned: true, label: "All India" };
    case "STATE_ADMIN":
      return { role: admin.role, stateId, districtIds: [], zoneId: "", assigned: Boolean(stateId), label: stateName };
    case "REGIONAL_ADMIN":
      return {
        role: admin.role, stateId, districtIds, zoneId: "", assigned: districtIds.length > 0,
        label: [stateName, names.length > 2 ? `${names.length} districts` : names.join(", ")].filter(Boolean).join(" › "),
      };
    case "DISTRICT_ADMIN":
      return {
        role: admin.role, stateId, districtIds: districtIds.slice(0, 1), zoneId: "", assigned: districtIds.length > 0,
        label: [stateName, names[0]].filter(Boolean).join(" › "),
      };
    default: {
      const zone = dir.zone.get(admin.zoneId || "");
      return {
        role: "ZONE_ADMIN", stateId: zone?.stateId || "", districtIds: zone ? [zone.districtId] : [], zoneId: zone?.id || "",
        assigned: Boolean(zone), label: zone ? territoryLabel(dir, territoryOfZone(zone)) : "",
      };
    }
  }
}

export function inScope(scope: AdminScope | null, t: Territory): boolean {
  if (!scope?.assigned) return false;
  switch (scope.role) {
    case "SUPER_ADMIN": return true;
    case "STATE_ADMIN": return t.stateId === scope.stateId;
    case "REGIONAL_ADMIN":
    case "DISTRICT_ADMIN": return scope.districtIds.includes(t.districtId);
    case "ZONE_ADMIN": return t.zoneId === scope.zoneId;
    default: return false;
  }
}

// ── Zones ───────────────────────────────────────────────────────────────────

/** Orders that still follow their shop. They keep the zone they have now when the zones change. */
export interface OrderPin {
  path: string;
  territory: Territory;
}

export async function pinOrders(orders: OrderPin[]) {
  for (let i = 0; i < orders.length; i += 400) {
    const batch = writeBatch(db);
    for (const o of orders.slice(i, i + 400)) batch.update(doc(db, o.path), { ...o.territory });
    await batch.commit();
  }
}

export interface ZoneInput {
  /** Empty for a new zone. */
  id: string;
  name: string;
  district: DistrictItem;
  pincodes: string[];
  mayCrossDistricts: boolean;
}

/** Saves a zone. Pincodes that are in another zone are moved out of it. */
export async function saveZone(input: ZoneInput, actor: Actor): Promise<string> {
  const pincodes = [...new Set(input.pincodes)].sort();
  const wrong = pincodes.find((p) => !PINCODE.test(p));
  if (wrong) throw new Error(`"${wrong}" is not a 6-digit pincode.`);
  if (!input.name.trim()) throw new Error("Give the zone a name.");

  const ref = input.id ? doc(db, "zones", input.id) : doc(collection(db, "zones"));
  await runTransaction(db, async (txn) => {
    const old = input.id ? await txn.get(ref) : null;
    if (old && !old.exists()) throw new Error("This zone was deleted by someone else.");
    const before: string[] = old?.get("pincodes") || [];

    const claims = await Promise.all(pincodes.map((p) => txn.get(doc(db, "zonePincodes", p))));
    const lost = new Map<string, string[]>();   // zone id -> pincodes that leave it
    for (const claim of claims) {
      const owner = claim.exists() ? text(claim.get("zoneId")) : "";
      if (owner && owner !== ref.id) lost.set(owner, [...(lost.get(owner) || []), claim.id]);
    }
    const losers = await Promise.all([...lost.keys()].map((id) => txn.get(doc(db, "zones", id))));
    for (const loser of losers) {
      if (loser.exists() && text(loser.get("districtId")) !== input.district.id && !input.mayCrossDistricts) {
        throw new Error(
          `${lost.get(loser.id)!.join(", ")} belongs to ${loser.get("name")} in ${loser.get("districtName")}. ` +
          "Only a State or Super Admin can move a pincode to another district.");
      }
    }

    const stamp = { updatedAt: Date.now(), updatedBy: actor.uid, updatedByName: actor.name };
    for (const loser of losers) {
      if (!loser.exists()) continue;
      const rest = ((loser.get("pincodes") as string[]) || []).filter((p) => !lost.get(loser.id)!.includes(p));
      txn.update(loser.ref, { pincodes: rest, ...stamp });
    }
    const where = {
      districtId: input.district.id, districtName: input.district.name,
      stateId: input.district.stateId, stateName: input.district.stateName,
    };
    for (const p of pincodes) txn.set(doc(db, "zonePincodes", p), { zoneId: ref.id, ...where, ...stamp });
    for (const p of before) if (!pincodes.includes(p)) txn.delete(doc(db, "zonePincodes", p));
    txn.set(ref, {
      id: ref.id, name: input.name.trim(), pincodes, isActive: true, ...where, ...stamp,
      ...(old ? {} : { createdAt: Date.now(), createdBy: actor.uid }),
    }, { merge: true });
  });
  return ref.id;
}

/** The caller has made sure that no shop, open order or admin is left in the zone. */
export async function deleteZone(zone: ZoneItem) {
  await runTransaction(db, async (txn) => {
    const snap = await txn.get(doc(db, "zones", zone.id));
    const pincodes: string[] = snap.get("pincodes") || [];
    const claims = await Promise.all(pincodes.map((p) => txn.get(doc(db, "zonePincodes", p))));
    for (const claim of claims) if (claim.exists() && claim.get("zoneId") === zone.id) txn.delete(claim.ref);
    txn.delete(snap.ref);
  });
}

/** Puts one shop in a zone by hand, or (null) lets its pincode decide again. */
export async function setShopZone(uid: string, zone: ZoneItem | null, actor: Actor) {
  await setDoc(doc(db, "shopTerritory", uid), {
    source: zone ? "MANUAL" : "PINCODE",
    ...(zone ? territoryOfZone(zone) : EMPTY_TERRITORY),
    updatedAt: Date.now(), updatedBy: actor.uid, updatedByName: actor.name,
  });
}

// ── States and districts ────────────────────────────────────────────────────

export async function setPlaceActive(kind: "states" | "districts", item: StateItem | DistrictItem, isActive: boolean) {
  await setDoc(doc(db, kind, item.id), { ...item, isActive, updatedAt: Date.now() }, { merge: true });
}

export async function addDistrict(dir: Directory, state: StateItem, name: string, code: string, actor: Actor) {
  const id = `${state.id}${code}`;
  if (!/^\d{2}$/.test(code)) throw new Error("The district code must have 2 digits.");
  if (!name.trim()) throw new Error("Give the district a name.");
  if (dir.district.has(id)) throw new Error(`Code ${code} is already used by ${dir.district.get(id)!.name}.`);
  if (dir.districts.some((d) => d.stateId === state.id && nameKey(d.name) === nameKey(name))) {
    throw new Error(`${name.trim()} is already in the list.`);
  }
  await setDoc(doc(db, "districts", id), {
    id, code, name: name.trim(), stateId: state.id, stateName: state.name,
    isActive: true, createdAt: Date.now(), createdByName: actor.name,
  });
}

// ── India Post directory ────────────────────────────────────────────────────

export function subscribeToPincodeDirectory(stateId: string, onData: (d: PincodeDirectory | null) => void) {
  return onSnapshot(
    doc(db, "pincodeDirectory", stateId),
    (snap) => onData(snap.exists() ? (snap.data() as PincodeDirectory) : null),
    (error) => { console.error("Pincode directory error", error); onData(null); },
  );
}

export async function savePincodeDirectory(directory: PincodeDirectory) {
  await setDoc(doc(db, "pincodeDirectory", directory.stateId), directory);
}

function csvRows(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (quoted) {
      if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

/** Reads the "All India Pincode Directory" file of data.gov.in and keeps one state. */
export function parsePincodeCsv(csv: string, stateName: string): PincodeEntry[] {
  const [head = [], ...rows] = csvRows(csv.replace(/^\ufeff/, ""));
  const names = head.map(nameKey);
  // The first option that the file has. India Post's file has both a circle and a state.
  const column = (...options: string[]) => names.indexOf(options.find((o) => names.includes(o)) ?? "");
  const pin = column("pincode"), office = column("officename"), dist = column("district", "districtname"),
    st = column("statename", "state");
  if ([pin, office, dist, st].some((i) => i < 0)) {
    throw new Error("This is not the India Post file: it needs the columns pincode, officename, district and statename.");
  }
  const found = new Map<string, { districts: Set<string>; areas: Set<string> }>();
  for (const r of rows) {
    const code = text(r[pin]);
    if (nameKey(r[st]) !== nameKey(stateName) || !PINCODE.test(code)) continue;
    const entry = found.get(code) || { districts: new Set<string>(), areas: new Set<string>() };
    const district = text(r[dist]).toUpperCase();
    if (district && district !== "NA") entry.districts.add(district);
    entry.areas.add(text(r[office]).replace(/\s+(B\.?O|S\.?O|H\.?O|G\.?P\.?O)\.?$/i, ""));
    found.set(code, entry);
  }
  return [...found].sort(([a], [b]) => a.localeCompare(b))
    .map(([pincode, e]) => ({ pincode, districts: [...e.districts].sort(), areas: [...e.areas].slice(0, 6) }));
}

/** Our districts a pincode may belong to, as far as the India Post names are matched. */
export function districtsOfPincode(entry: PincodeEntry, map: Record<string, string>): string[] {
  return [...new Set(entry.districts.map((d) => map[d]).filter(Boolean))];
}
