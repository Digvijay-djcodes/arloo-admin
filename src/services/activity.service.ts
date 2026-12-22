import { addDoc, collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Territory } from "@/types/territory";

/** The admin who does something, as written on the records they change. */
export interface Actor {
  uid: string;
  name: string;
  role: string;
}

export type ActivityKind = "ORDER" | "RATE" | "ZONE" | "SHOP" | "KYC" | "ADMIN" | "PARTNER" | "REFUND" | "TERRITORY";

export interface Activity extends Territory {
  id: string;
  at: number;
  kind: ActivityKind;
  byUid: string;
  byName: string;
  byRole: string;
  text: string;
}

const NOWHERE: Territory = { stateId: "", districtId: "", zoneId: "" };

/** Who changed what, and when. A failed log entry never undoes the change itself. */
export function logActivity(actor: Actor, kind: ActivityKind, text: string, where: Territory = NOWHERE) {
  addDoc(collection(db, "adminActivity"), {
    at: Date.now(), kind, text,
    byUid: actor.uid, byName: actor.name, byRole: actor.role,
    stateId: where.stateId, districtId: where.districtId, zoneId: where.zoneId,
  }).catch((error) => console.error("Activity was not recorded", error));
}

export function subscribeToActivity(onData: (list: Activity[]) => void, onError: () => void) {
  return onSnapshot(
    query(collection(db, "adminActivity"), orderBy("at", "desc"), limit(500)),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Activity)),
    (error) => { console.error("Activity listener error", error); onError(); },
  );
}
