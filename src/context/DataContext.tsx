/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, type DocumentData } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { subscribeToOrders } from "@/services/orders.service";
import type { Actor } from "@/services/activity.service";
import type { DeliveryPartner } from "@/services/delivery.service";
import { subscribeToDrivers, subscribeToVehicles, type DriverPerson, type Vehicle } from "@/services/drivers.service";
import type { KycRecord } from "@/services/kyc.service";
import {
  adminScope, buildDirectory, EMPTY_TERRITORY, inScope, resolveShopTerritory,
  type AdminScope, type Directory, type TerritorySource,
} from "@/services/territory.service";
import type { Order } from "@/types/order";
import type { Territory } from "@/types/territory";

/*
 * One set of live listeners for the whole portal. Everything handed out here is already limited to the
 * area of the admin who is logged in, so no page can forget to do it.
 */

export type LiveOrder = Order & {
  territory: Territory;
  /** False while the order still follows its shop's zone. */
  pinned: boolean;
};

export interface LiveShop {
  uid: string;
  shopName: string;
  ownerName: string;
  ownerPhone: string;
  userId: string;
  address: string;
  pincode: string;
  /** The district the shop signed up with, whatever its zone says. The server bills from this one. */
  signupDistrict: string;
  territory: Territory;
  source: TerritorySource;
  complete: boolean;
  createdAt: number;
  info: DocumentData;
  kyc: KycRecord | null;
  creditDue: number;
  creditLimit: number;
  /** When the credit had to be paid. 0: nothing is due yet. */
  creditDueAt: number;
}

interface LiveData {
  loading: boolean;
  /** Names of the lists that could not be read. */
  failed: string[];
  actor: Actor;
  scope: AdminScope | null;
  directory: Directory;
  orders: LiveOrder[];
  shops: LiveShop[];
  shopByUid: Map<string, LiveShop>;
  partners: DeliveryPartner[];
  /** People and vehicles of the driver app, of the partners above. */
  drivers: DriverPerson[];
  vehicles: Vehicle[];
  /** For giving an order a driver: every partner, vehicle and driver, also outside the admin's area. */
  pool: { partners: DeliveryPartner[]; drivers: DriverPerson[]; vehicles: Vehicle[] };
  /** Where shops are (GPS saved by the shop app), and the middle of each zone worked out from its shops. */
  shopPoint: Map<string, GeoPoint>;
  zoneCenter: Map<string, GeoPoint>;
  /** Vehicle numbers that more than one owner has entered. */
  duplicateVehicles: Set<string>;
  rates: Map<string, DocumentData>;
}

const DataContext = createContext<LiveData | null>(null);

const COLLECTIONS = [
  "shopInfo", "personalInfo", "shopTerritory", "kycInfo", "creditInfo",
  "rates", "states", "districts", "zones", "delivery_partners",
] as const;
type CollectionName = (typeof COLLECTIONS)[number];
type Row = DocumentData & { id: string };

const str = (v: unknown) => String(v ?? "").trim();

export interface GeoPoint { lat: number; lng: number }
const point = (lat: unknown, lng: unknown): GeoPoint | null => {
  const a = Number(lat), b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && a !== 0 && b !== 0 && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: a, lng: b } : null;
};

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user, adminData } = useAuth();
  const [lists, setLists] = useState<Partial<Record<CollectionName, Row[]>>>({});
  const [rawOrders, setRawOrders] = useState<Order[] | null>(null);
  const [allDrivers, setAllDrivers] = useState<DriverPerson[]>([]);
  const [allVehicles, setAllVehicles] = useState<Vehicle[]>([]);
  const [failed, setFailed] = useState<string[]>([]);

  useEffect(() => {
    const fail = (name: string) => setFailed((list) => (list.includes(name) ? list : [...list, name]));
    const stops = COLLECTIONS.map((name) =>
      onSnapshot(
        collection(db, name),
        (snap) => setLists((all) => ({ ...all, [name]: snap.docs.map((d) => ({ ...d.data(), id: d.id })) })),
        (error) => { console.error(`${name} listener error`, error); fail(name); },
      ));
    stops.push(subscribeToOrders(setRawOrders, () => fail("orders")));
    stops.push(subscribeToDrivers(setAllDrivers, () => fail("drivers")), subscribeToVehicles(setAllVehicles, () => fail("vehicles")));
    return () => stops.forEach((stop) => stop());
  }, []);

  const directory = useMemo(
    () => buildDirectory({
      rates: lists.rates || [], states: lists.states || [], districts: lists.districts || [], zones: lists.zones || [],
    }),
    [lists.rates, lists.states, lists.districts, lists.zones],
  );

  const scope = useMemo(() => (adminData ? adminScope(directory, adminData) : null), [directory, adminData]);

  const allShops = useMemo(() => {
    const byId = (name: CollectionName) => new Map((lists[name] || []).map((r) => [r.id, r]));
    const personal = byId("personalInfo"), chosen = byId("shopTerritory"), kyc = byId("kycInfo"), credit = byId("creditInfo");
    const shops = new Map<string, LiveShop>();
    for (const info of lists.shopInfo || []) {
      if (/restaurant/i.test(str(info.role))) continue;
      const uid = info.id, person = personal.get(uid), money = credit.get(uid), review = kyc.get(uid);
      const { pincode, source, ...territory } = resolveShopTerritory(directory, info, person, chosen.get(uid));
      shops.set(uid, {
        uid, pincode, source, territory, info,
        shopName: str(info.shopName) || "Unnamed shop",
        ownerName: str(info.ownerName || person?.ownerName) || "-",
        ownerPhone: str(info.ownerPhone || person?.phone),
        userId: str(info.userId || person?.userId),
        address: [info.shopAddress, person?.mandal, person?.district, pincode].map(str).filter(Boolean).join(", "),
        signupDistrict: str(person?.district),
        complete: info.shopComplete === true,
        createdAt: Number(info.createdAt) || 0,
        kyc: review ? ({ ...review, uid } as unknown as KycRecord) : null,
        creditDue: Number(money?.totalCredit) || 0,
        creditLimit: Number(money?.creditLimit) || 0,
        creditDueAt: Number(money?.dueAt) || 0,
      });
    }
    return shops;
  }, [lists, directory]);

  const orders = useMemo(() => {
    const personal = new Map((lists.personalInfo || []).map((r) => [r.id, r]));
    return (rawOrders || []).flatMap<LiveOrder>((o) => {
      if (o.isRestaurant) return [];
      const zone = o.zoneId ? directory.zone.get(o.zoneId) : undefined;
      const territory: Territory = o.zoneId
        ? {
          stateId: zone?.stateId || directory.stateId(o.stateId),
          // The district as it was then, even if the zone was given to another one since
          districtId: directory.districtId(o.districtId) || zone?.districtId || "",
          zoneId: o.zoneId,
        }
        : allShops.get(o.uid)?.territory
          || pick(resolveShopTerritory(directory, undefined, personal.get(o.uid), undefined));
      return inScope(scope, territory) ? [{ ...o, territory, pinned: Boolean(o.zoneId) }] : [];
    });
  }, [rawOrders, lists.personalInfo, allShops, directory, scope]);

  const shops = useMemo(() => [...allShops.values()].filter((s) => inScope(scope, s.territory)), [allShops, scope]);

  /** Every partner with its place; the admin's own list is cut from this. */
  const allPartners = useMemo(() => (lists.delivery_partners || []).map<DeliveryPartner>((p) => {
    const zone = directory.zone.get(str(p.zoneId));
    const stateId = zone?.stateId || directory.stateId(p.stateId, p.stateName);
    const territory = zone
      ? { stateId, districtId: zone.districtId, zoneId: zone.id }
      : { stateId, districtId: directory.districtId(p.districtId, p.districtName, stateId), zoneId: "" };
    return {
      id: p.id, name: str(p.name) || "-", phone: str(p.phone), active: p.active !== false,
      vehicleNumber: str(p.vehicleNumber), createdAt: Number(p.createdAt) || 0, ...territory,
    };
  }), [lists.delivery_partners, directory]);

  const partners = useMemo(() => {
    const vehicleZones = new Map<string, string[]>();
    for (const v of allVehicles) if (v.zoneId) vehicleZones.set(v.ownerId, [...(vehicleZones.get(v.ownerId) || []), v.zoneId]);
    return allPartners.filter((p) => {
      // An owner also belongs to the zones their vehicles work in
      const nearby = (vehicleZones.get(p.id) || []).some((id) => {
        const z = directory.zone.get(id);
        return z && inScope(scope, { stateId: z.stateId, districtId: z.districtId, zoneId: z.id });
      });
      return nearby || inScope(scope, p);
    });
  }, [allPartners, allVehicles, directory, scope]);

  const places = useMemo(() => {
    const shopPoint = new Map<string, GeoPoint>(), sums = new Map<string, { lat: number; lng: number; n: number }>();
    for (const s of allShops.values()) {
      const at = point(s.info.shopLat, s.info.shopLng);
      if (!at) continue;
      shopPoint.set(s.uid, at);
      if (!s.territory.zoneId) continue;
      const sum = sums.get(s.territory.zoneId) || { lat: 0, lng: 0, n: 0 };
      sums.set(s.territory.zoneId, { lat: sum.lat + at.lat, lng: sum.lng + at.lng, n: sum.n + 1 });
    }
    const zoneCenter = new Map([...sums].map(([id, s]) => [id, { lat: s.lat / s.n, lng: s.lng / s.n }]));
    return { shopPoint, zoneCenter };
  }, [allShops]);

  const fleet = useMemo(() => {
    const mine = new Set(partners.map((p) => p.id));
    const owner = new Map<string, string>(), duplicateVehicles = new Set<string>();
    for (const v of allVehicles) {
      if (owner.has(v.vehicleNo) && owner.get(v.vehicleNo) !== v.ownerId) duplicateVehicles.add(v.vehicleNo);
      owner.set(v.vehicleNo, v.ownerId);
    }
    return { duplicateVehicles, drivers: allDrivers.filter((d) => mine.has(d.ownerId)), vehicles: allVehicles.filter((v) => mine.has(v.ownerId)) };
  }, [partners, allDrivers, allVehicles]);

  const value = useMemo<LiveData>(() => ({
    loading: (!rawOrders && !failed.includes("orders")) || COLLECTIONS.some((c) => !lists[c] && !failed.includes(c)),
    failed,
    actor: {
      uid: user?.uid || "", name: adminData?.employeeName || user?.email || "Admin", role: adminData?.role || "",
    },
    scope, directory, orders, shops, partners, ...fleet, ...places,
    pool: { partners: allPartners, drivers: allDrivers, vehicles: allVehicles },
    shopByUid: new Map(shops.map((s) => [s.uid, s])),
    rates: new Map((lists.rates || []).map((r) => [r.id, r])),
  }), [rawOrders, lists, failed, user, adminData, scope, directory, orders, shops, partners, fleet, places, allPartners, allDrivers, allVehicles]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

const pick = (t: Territory): Territory => ({ ...EMPTY_TERRITORY, stateId: t.stateId, districtId: t.districtId, zoneId: t.zoneId });

export function useLive(): LiveData {
  const data = useContext(DataContext);
  if (!data) throw new Error("useLive needs a DataProvider");
  return data;
}

/** The districts the admin may work in. */
export function useMyDistricts() {
  const { directory, scope } = useLive();
  return useMemo(
    () => directory.districts.filter((d) => d.isActive && (scope?.role === "ZONE_ADMIN"
      ? scope.districtIds.includes(d.id)
      : inScope(scope, { stateId: d.stateId, districtId: d.id, zoneId: "" }))),
    [directory, scope],
  );
}

/** The zones the admin may work in. */
export function useMyZones() {
  const { directory, scope } = useLive();
  return useMemo(
    () => directory.zones.filter((z) => z.isActive && inScope(scope, { stateId: z.stateId, districtId: z.districtId, zoneId: z.id })),
    [directory, scope],
  );
}
