import {
  collection, collectionGroup, deleteField, doc, limit, onSnapshot, orderBy, query, runTransaction, setDoc, updateDoc,
  type DocumentData,
} from "firebase/firestore";
import { getDownloadURL, getStorage, ref } from "firebase/storage";
import app, { db } from "@/lib/firebase";
import type { Actor } from "@/services/activity.service";
import type { Territory, ZoneItem } from "@/types/territory";

/*
 * The Arloo Driver app: vehicle owners, their vehicles and their drivers.
 *
 *  drivers/{partnerId}                an owner; the id is the one in delivery_partners
 *  drivers/h_{phone}                  a driver an owner added (hired: true, ownerId)
 *  drivers/{ownerId}/vehicles/{id}    a vehicle
 *  driverLogins/{id}                  login ID, the first password until it is changed, reset: true for a new one
 *
 * The app's server writes them and waits for the team to set the status. It tells the owner by itself.
 */

export type ReviewStatus = "NEW" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED";
export type Papers = Record<string, string>;

export interface DriverPerson {
  id: string;
  hired: boolean;
  /** Whose vehicles they drive; an owner's own id. */
  ownerId: string;
  name: string;
  phone: string;
  loginId: string;
  status: ReviewStatus;
  rejectReason: string;
  papers: Papers;
  aadhaarLast4: string;
  /** The full 12-digit number (owners and drivers who signed up after Dec 2026). */
  aadhaarNo: string;
  licenceNo: string;
  /** "MM/YYYY" */
  licenceExpiry: string;
  submittedAt: number;
  drives: boolean;
  /** An owner who starts to drive later sends only a licence. "" when it came with the signup. */
  licenceStatus: ReviewStatus | "";
  licenceRejectReason: string;
  vehicleId: string;
  active: boolean;
  onTrip: boolean;
  /** On duty in the driver app. */
  available: boolean;
}

export interface Vehicle extends Territory {
  id: string;
  ownerId: string;
  vehicleNo: string;
  vehicleType: string;
  capacityKg: number;
  status: ReviewStatus;
  rejectReason: string;
  papers: Papers;
  submittedAt: number;
  driverId: string;
}

const str = (v: unknown) => String(v ?? "").trim();
const status = (v: unknown): ReviewStatus => (["PENDING_REVIEW", "VERIFIED", "REJECTED"].includes(str(v)) ? str(v) as ReviewStatus : "NEW");

function toPerson(id: string, d: DocumentData): DriverPerson {
  const hired = d.hired === true, own = str(d.driverStatus);
  return {
    id, hired, ownerId: hired ? str(d.ownerId) : id, name: str(d.name), phone: str(d.phone), loginId: str(d.loginId),
    status: status(d.status), rejectReason: str(d.rejectReason), papers: d.papers || {},
    aadhaarLast4: str(d.aadhaarLast4), aadhaarNo: str(d.aadhaarNo), licenceNo: str(d.licenceNo), licenceExpiry: str(d.licenceExpiry),
    submittedAt: Number(d.submittedAt) || 0, drives: hired || d.drives === true,
    licenceStatus: hired || !own || own === "WITH_SIGNUP" ? "" : status(own), licenceRejectReason: str(d.licenceRejectReason),
    vehicleId: str(d.vehicleId), active: hired ? d.active === true : true, onTrip: Boolean(d.activeTripId), available: d.available === true,
  };
}

export function subscribeToDrivers(onData: (list: DriverPerson[]) => void, onError: () => void) {
  return onSnapshot(collection(db, "drivers"), (snap) => onData(snap.docs.map((d) => toPerson(d.id, d.data()))),
    (error) => { console.error("Drivers listener error", error); onError(); });
}

/** The zone is empty until the vehicle is approved: it then works where its owner works. */
export function subscribeToVehicles(onData: (list: Vehicle[]) => void, onError: () => void) {
  return onSnapshot(collectionGroup(db, "vehicles"), (snap) => onData(snap.docs.flatMap((s) => {
    if (!s.ref.path.startsWith("drivers/")) return [];
    const d = s.data();
    return [{
      id: s.id, ownerId: s.ref.parent.parent!.id, vehicleNo: str(d.vehicleNo), vehicleType: str(d.vehicleType),
      capacityKg: Number(d.capacityKg) || 0, status: status(d.status), rejectReason: str(d.rejectReason), papers: d.papers || {},
      submittedAt: Number(d.submittedAt) || 0, driverId: str(d.driverId),
      stateId: str(d.stateId), districtId: str(d.districtId), zoneId: str(d.zoneId),
    }];
  })), (error) => { console.error("Vehicles listener error", error); onError(); });
}

/** The papers are private files: this works only once the storage rules let admins read them. */
export const paperUrl = (path: string) => getDownloadURL(ref(getStorage(app), path));

// ── Review ──────────────────────────────────────────────────────────────────

const vehicleRef = (v: { ownerId: string; id: string }) => doc(db, "drivers", v.ownerId, "vehicles", v.id);
const placeOf = (z: ZoneItem) => ({ stateId: z.stateId, districtId: z.districtId, zoneId: z.id });
const reviewed = (actor: Actor) => ({ reviewedAt: Date.now(), reviewedBy: actor.uid, reviewedByName: actor.name });

const TAKEN = "Someone else has already reviewed this.";
const CHANGED = "New papers were sent. Please check them again.";

/** An owner is approved together with the zone they work in. */
/** Which papers the reject reason asks for again. The app shows "Upload again" on them. */
const REDO: Record<string, string[]> = {
  "Aadhaar is not right": ["aadhaar"], "Licence is not right": ["licence"], "Licence has expired": ["licence"],
  "RC does not match the vehicle": ["rc"], "Insurance has expired": ["insurance"], "Fitness has expired": ["fitness"],
};
const redoFor = (reason: string, papers: Record<string, unknown> | undefined) =>
  reason === "Photo is not clear" ? Object.keys(papers ?? {}) : REDO[reason] ?? [];

export async function reviewPerson(person: DriverPerson, approve: boolean, reason: string, actor: Actor, zone?: ZoneItem) {
  if (approve && !person.hired && !zone) throw new Error("Choose the owner's zone.");
  await runTransaction(db, async (txn) => {
    const me = doc(db, "drivers", person.id), partner = doc(db, "delivery_partners", person.id);
    const snap = await txn.get(me);
    const owner = !person.hired && approve ? await txn.get(partner) : null;
    if (snap.get("status") !== "PENDING_REVIEW") throw new Error(TAKEN);
    if ((Number(snap.get("submittedAt")) || 0) !== person.submittedAt) throw new Error(CHANGED);
    if (owner && !owner.exists()) throw new Error("This owner is not in the delivery partners any more.");
    txn.update(me, {
      status: approve ? "VERIFIED" : "REJECTED", rejectReason: approve ? deleteField() : reason, ...reviewed(actor),
      redo: approve ? deleteField() : redoFor(reason, snap.get("papers")),
    });
    if (owner && zone) {
      txn.update(partner, { ...placeOf(zone), stateName: zone.stateName, districtName: zone.districtName, zoneName: zone.name });
    }
  });
}

/** An approved owner who wants to drive too. */
export async function reviewLicence(person: DriverPerson, approve: boolean, reason: string, actor: Actor) {
  await runTransaction(db, async (txn) => {
    const me = doc(db, "drivers", person.id);
    const snap = await txn.get(me);
    if (snap.get("driverStatus") !== "PENDING_REVIEW") throw new Error(TAKEN);
    if (snap.get("licenceNo") !== person.licenceNo) throw new Error(CHANGED);
    txn.update(me, {
      driverStatus: approve ? "VERIFIED" : "REJECTED", licenceRejectReason: approve ? deleteField() : reason, ...reviewed(actor),
    });
  });
}

export async function reviewVehicle(vehicle: Vehicle, approve: boolean, reason: string, actor: Actor, zone?: ZoneItem) {
  if (approve && !zone) throw new Error("Choose the vehicle's zone.");
  await runTransaction(db, async (txn) => {
    const snap = await txn.get(vehicleRef(vehicle));
    if (snap.get("status") !== "PENDING_REVIEW") throw new Error(TAKEN);
    if ((Number(snap.get("submittedAt")) || 0) !== vehicle.submittedAt) throw new Error(CHANGED);
    txn.update(snap.ref, {
      status: approve ? "VERIFIED" : "REJECTED", rejectReason: approve ? deleteField() : reason, ...reviewed(actor),
      redo: approve ? deleteField() : redoFor(reason, snap.get("papers")),
      ...(approve && zone ? placeOf(zone) : {}),
    });
  });
}

export const moveVehicle = (vehicle: Vehicle, zone: ZoneItem) => updateDoc(vehicleRef(vehicle), placeOf(zone));

// ── Login of an owner ───────────────────────────────────────────────────────

export interface DriverLogin { loginId: string; firstPassword: string; resetting: boolean }

/** null: no login yet. The server makes one for every active partner. */
export function subscribeToLogin(id: string, onData: (login: DriverLogin | null) => void, onError: () => void) {
  return onSnapshot(doc(db, "driverLogins", id), (snap) => onData(snap.exists()
    ? { loginId: str(snap.get("loginId")), firstPassword: str(snap.get("firstPassword")), resetting: snap.get("reset") === true } : null),
  (error) => { console.error("Login listener error", error); onError(); });
}

/** The server then makes a new first password and logs out the owner's phone. */
export const resetDriverLogin = (id: string) => updateDoc(doc(db, "driverLogins", id), { reset: true });

// ── Deliveries that did not happen ──────────────────────────────────────────

export interface Problem { id: string; at: number; reason: string; orderNo: string; shopName: string; driverName: string; vehicleNo: string }

export function subscribeToProblems(ownerId: string, onData: (list: Problem[]) => void, onError: () => void) {
  return onSnapshot(query(collection(db, "drivers", ownerId, "problems"), orderBy("at", "desc"), limit(100)),
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Problem), id: d.id }))),
    (error) => { console.error("Problems listener error", error); onError(); });
}

// ── What an owner earns ─────────────────────────────────────────────────────

export interface Commission { perKg: number; perTray: number; perDrop: number }
const commissionRef = () => doc(db, "driverSettings", "commission");

export function subscribeToCommission(onData: (c: Commission) => void, onError: () => void) {
  return onSnapshot(commissionRef(), (s) => onData({
    perKg: Number(s.get("perKg")) || 0, perTray: Number(s.get("perTray")) || 0, perDrop: Number(s.get("perDrop")) || 0,
  }), (error) => { console.error("Commission listener error", error); onError(); });
}

export const saveCommission = (c: Commission, actor: Actor) =>
  setDoc(commissionRef(), { ...c, updatedAt: Date.now(), updatedByName: actor.name }, { merge: true });
