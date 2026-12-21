import { db } from "@/lib/firebase";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import type { AdminRecord } from "@/services/admins.service";
import type { DistrictItem, StateItem, ZoneItem } from "@/types/territory";

const toSlug = (val: string) =>
  val.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export async function fetchAllTerritories(): Promise<{
  states: StateItem[];
  districts: DistrictItem[];
  zones: ZoneItem[];
}> {
  const [stateSnap, distSnap, zoneSnap] = await Promise.all([
    getDocs(collection(db, "states")),
    getDocs(collection(db, "districts")),
    getDocs(collection(db, "zones")),
  ]);

  const byName = <T extends { name: string }>(list: T[]) =>
    list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  return {
    states: byName(stateSnap.docs.map((d) => ({ id: d.id, ...d.data() } as StateItem))),
    districts: byName(distSnap.docs.map((d) => ({ id: d.id, ...d.data() } as DistrictItem))),
    zones: byName(zoneSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ZoneItem))),
  };
}

export async function createState(name: string, code: string): Promise<StateItem> {
  const id = toSlug(name);
  if (!id) throw new Error("Invalid state name.");
  const ref = doc(db, "states", id);
  if ((await getDoc(ref)).exists()) throw new Error(`State "${name.trim()}" already exists.`);

  const item: StateItem = {
    id,
    name: name.trim(),
    code: code.trim().toUpperCase(),
    isActive: true,
    createdAt: Date.now(),
  };
  await setDoc(ref, item);
  return item;
}

export async function createDistrict(name: string, state: StateItem): Promise<DistrictItem> {
  const slug = toSlug(name);
  if (!slug) throw new Error("Invalid district name.");
  const id = `${state.id}_${slug}`;
  const ref = doc(db, "districts", id);
  if ((await getDoc(ref)).exists()) throw new Error(`District "${name.trim()}" already exists in ${state.name}.`);

  const item: DistrictItem = {
    id,
    name: name.trim(),
    stateId: state.id,
    stateName: state.name,
    isActive: true,
    createdAt: Date.now(),
  };
  await setDoc(ref, item);
  return item;
}

export async function createZone(name: string, district: DistrictItem): Promise<ZoneItem> {
  const slug = toSlug(name);
  if (!slug) throw new Error("Invalid zone name.");
  const id = `${district.id}_${slug}`;
  const ref = doc(db, "zones", id);
  if ((await getDoc(ref)).exists()) throw new Error(`Zone "${name.trim()}" already exists in ${district.name}.`);

  const item: ZoneItem = {
    id,
    name: name.trim(),
    districtId: district.id,
    districtName: district.name,
    stateId: district.stateId,
    stateName: district.stateName,
    isActive: true,
    createdAt: Date.now(),
  };
  await setDoc(ref, item);
  return item;
}

export async function toggleTerritoryActive(
  collectionName: "states" | "districts" | "zones",
  id: string,
  isActive: boolean
) {
  await updateDoc(doc(db, collectionName, id), { isActive });
}

export function isRecordInAdminScope(
  record: { stateId?: string; districtId?: string; zoneId?: string },
  admin: AdminRecord | null
): boolean {
  if (!admin || admin.role === "SUPER_ADMIN") return true;
  if (admin.role === "STATE_ADMIN") {
    return Boolean(admin.stateId) && record.stateId === admin.stateId;
  }
  if (admin.role === "REGIONAL_ADMIN" || admin.role === "DISTRICT_ADMIN") {
    const allowed = admin.districtIds?.length
      ? admin.districtIds
      : admin.assignedDistrictId
      ? [admin.assignedDistrictId]
      : [];
    return Boolean(record.districtId) && allowed.includes(record.districtId!);
  }
  if (admin.role === "ZONE_ADMIN") {
    return Boolean(admin.zoneId) && record.zoneId === admin.zoneId;
  }
  return false;
}