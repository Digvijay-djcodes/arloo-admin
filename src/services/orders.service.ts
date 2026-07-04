import {
  collectionGroup,
  doc,
  onSnapshot,
  getDocs,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

// ─────────────────────────────────────────────────────────────────────────
// 1. TYPES & MODELS
// ─────────────────────────────────────────────────────────────────────────

export type Order = Record<string, unknown> & {
  id: string;
  status?: string;
  orderNo?: string;
};

// ─────────────────────────────────────────────────────────────────────────
// 2. STATUS TRANSLATION BOUNDARY
// ─────────────────────────────────────────────────────────────────────────
// Firestore uses Title Case: "Pending", "Confirmed", "Assigned", "Out for Delivery", "Delivered", "Cancelled".
// Admin UI uses UPPER_SNAKE_CASE: "PLACED", "CONFIRMED", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED".

const DB_TO_DISPLAY: Record<string, string> = {
  "Pending":          "PLACED",
  "Confirmed":        "CONFIRMED",
  "Assigned":         "ASSIGNED",
  "Out for Delivery": "OUT_FOR_DELIVERY",
  "Delivered":        "DELIVERED",
  "Cancelled":        "CANCELLED",
};

const DISPLAY_TO_DB: Record<string, string> = {
  PLACED:           "Pending",
  CONFIRMED:        "Confirmed",
  ASSIGNED:         "Assigned",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED:        "Delivered",
  CANCELLED:        "Cancelled",
};

function toDisplayStatus(dbStatus: string | undefined): string {
  if (!dbStatus) return "PLACED";
  return DB_TO_DISPLAY[dbStatus] ?? dbStatus;
}

function toDbStatus(displayStatus: string): string {
  return DISPLAY_TO_DB[displayStatus] ?? displayStatus;
}

// ─────────────────────────────────────────────────────────────────────────
// 3. ORDER SERVICE FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────

export async function markShopFieldVerified(
  firebaseUid: string,
  adminName: string
) {
  if (!firebaseUid) return;
  await setDoc(
    doc(db, "shopInfo", firebaseUid),
    {
      fieldVerified: true,
      fieldVerifiedAt: Date.now(),
      fieldVerifiedBy: adminName,
    },
    { merge: true }
  );
}

export async function getAllOrders(): Promise<Order[]> {
  console.log("Starting Firebase query...");

  const snapshot = await getDocs(collectionGroup(db, "orders"));

  console.log("Orders fetched:", snapshot.size);

  const orders = snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      status: toDisplayStatus(data.status as string),
    };
  });

  return orders;
}

export function subscribeToOrders(callback: (orders: Order[]) => void) {
  const ordersRef = collectionGroup(db, "orders");

  return onSnapshot(
    ordersRef,
    (snapshot) => {
      const orders = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          status: toDisplayStatus(data.status as string),
        };
      });

      callback(orders);
    },
    (error) => {
      console.error("Realtime listener error", error);
    }
  );
}

export async function getOrderByOrderNo(orderNo: string) {
  const snapshot = await getDocs(collectionGroup(db, "orders"));

  const orderDoc = snapshot.docs.find((doc) => doc.data().orderNo === orderNo);

  if (!orderDoc) return null;

  const data = orderDoc.data();

  return {
    id: orderDoc.id,
    ...data,
    status: toDisplayStatus(data.status as string),
  };
}

export async function updateOrderStatus(
  orderNo: string,
  updates: Record<string, unknown>,
  adminId: string,
  adminName: string
) {
  const snapshot = await getDocs(collectionGroup(db, "orders"));

  const orderDoc = snapshot.docs.find((doc) => doc.data().orderNo === orderNo);

  if (!orderDoc) {
    throw new Error("Order not found");
  }

  const dbUpdates = { ...updates };
  if (typeof dbUpdates.status === "string") {
    dbUpdates.status = toDbStatus(dbUpdates.status);
  }

  await updateDoc(orderDoc.ref, {
    ...dbUpdates,
    updatedBy: adminId,
    updatedByName: adminName,
    updatedAt: Date.now(),
  });
}

export async function assignDeliveryPartner(
  orderNo: string,
  partnerId: string,
  partnerName: string,
  partnerPhone: string,
  adminId: string,
  adminName: string
) {
  const snapshot = await getDocs(collectionGroup(db, "orders"));

  const orderDoc = snapshot.docs.find((doc) => doc.data().orderNo === orderNo);

  if (!orderDoc) {
    throw new Error("Order not found");
  }

  await updateDoc(orderDoc.ref, {
    status: toDbStatus("ASSIGNED"),
    deliveryPartnerId: partnerId,
    deliveryPartnerName: partnerName,
    deliveryPartnerPhone: partnerPhone,
    assignedBy: adminId,
    assignedByName: adminName,
    assignedAt: Date.now(),
    updatedBy: adminId,
    updatedByName: adminName,
    updatedAt: Date.now(),
  });
}