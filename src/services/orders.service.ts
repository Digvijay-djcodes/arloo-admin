import {
  collectionGroup,
  doc,
  onSnapshot,
  getDocs,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

// Delivery partner stood at the shop — that IS the field verification.
// Called when an order is marked Delivered; unlocks (with KYC) credit.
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

// ─────────────────────────────────────────────────────────────────────────
// Status translation boundary.
//
// Firestore (canonical — read/written by the Android app & Cloud Functions)
// uses Title Case: "Pending", "Confirmed", "Assigned", "Out for Delivery",
// "Delivered", "Cancelled".
//
// This admin UI (badges, action buttons, timeline, filters) is built around
// an UPPER_SNAKE_CASE vocabulary: "PLACED", "CONFIRMED", "ASSIGNED",
// "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED".
//
// Every read/write MUST go through these two functions so the two systems
// never see each other's casing — otherwise notifications, stock updates,
// cashback and rate recalculation on the Android/Functions side silently
// stop matching.
// ─────────────────────────────────────────────────────────────────────────

const DB_TO_DISPLAY: Record<string, string> = {
  "Pending":          "PLACED",
  "Confirmed":        "CONFIRMED",
  "Assigned":         "ASSIGNED",
  "Out for Delivery": "OUT_FOR_DELIVERY",
  "Delivered":        "DELIVERED",
  "Cancelled":        "CANCELLED",
};

const DISPLAY_TO_DB: Record<string, string> = {
  PLACED:            "Pending",
  CONFIRMED:         "Confirmed",
  ASSIGNED:          "Assigned",
  OUT_FOR_DELIVERY:  "Out for Delivery",
  DELIVERED:         "Delivered",
  CANCELLED:         "Cancelled",
};

function toDisplayStatus(dbStatus: string | undefined): string {
  if (!dbStatus) return "PLACED";
  return DB_TO_DISPLAY[dbStatus] ?? dbStatus;
}

function toDbStatus(displayStatus: string): string {
  return DISPLAY_TO_DB[displayStatus] ?? displayStatus;
}

export async function getAllOrders() {
  console.log("Starting Firebase query...");

  const snapshot = await getDocs(
    collectionGroup(db, "orders")
  );

  console.log(
    "Orders fetched:",
    snapshot.size
  );

  const orders = snapshot.docs.map((doc) => {
    const data = doc.data();

    return {
      id: doc.id,
      ...data,
    };
  });

  return orders;
}

export function subscribeToOrders(
  callback: (orders: any[]) => void
) {
  const ordersRef =
    collectionGroup(db, "orders");

  return onSnapshot(
    ordersRef,
    (snapshot) => {
      const orders =
        snapshot.docs.map((doc) => {
          const data = doc.data();

          return {
            id: doc.id,
            ...data,

            status: toDisplayStatus(data.status),
          };
        });

      callback(orders);
    },
    (error) => {
      console.error(
        "Realtime listener error",
        error
      );
    }
  );
}

export async function getOrderByOrderNo(
  orderNo: string
) {
  const snapshot = await getDocs(
    collectionGroup(db, "orders")
  );

  const orderDoc = snapshot.docs.find(
    (doc) =>
      doc.data().orderNo === orderNo
  );

  if (!orderDoc) return null;

  const data = orderDoc.data();

  return {
    id: orderDoc.id,
    ...data,

    status: toDisplayStatus(data.status),
  };
}

// UPDATED: Now receives the admin details
export async function updateOrderStatus(
  orderNo: string,
  updates: Record<string, any>,
  adminId: string,   // NEW
  adminName: string  // NEW
) {
  const snapshot = await getDocs(
    collectionGroup(db, "orders")
  );

  const orderDoc = snapshot.docs.find(
    (doc) =>
      doc.data().orderNo === orderNo
  );

  if (!orderDoc) {
    throw new Error("Order not found");
  }

  // Translate the admin's UPPER_SNAKE_CASE status back to the canonical
  // Title Case Firestore value before writing — see toDbStatus() above.
  const dbUpdates = { ...updates };
  if (typeof dbUpdates.status === "string") {
    dbUpdates.status = toDbStatus(dbUpdates.status);
  }

  await updateDoc(
    orderDoc.ref,
    {
      ...dbUpdates,
      updatedBy: adminId,         // Audit log
      updatedByName: adminName,   // Audit log
      updatedAt: Date.now(),
    }
  );
}

// UPDATED: Now receives the admin details
export async function assignDeliveryPartner(
  orderNo: string,
  partnerId: string,
  partnerName: string,
  partnerPhone: string,
  adminId: string,    // NEW
  adminName: string   // NEW
) {
  const snapshot = await getDocs(
    collectionGroup(db, "orders")
  );

  const orderDoc = snapshot.docs.find(
    (doc) => doc.data().orderNo === orderNo
  );

  if (!orderDoc) {
    throw new Error("Order not found");
  }

  await updateDoc(orderDoc.ref, {
    status: toDbStatus("ASSIGNED"),

    deliveryPartnerId: partnerId,
    deliveryPartnerName: partnerName,
    deliveryPartnerPhone: partnerPhone,
    
    assignedBy: adminId,        // Direct ID logging
    assignedByName: adminName,  // Direct Name logging

    assignedAt: Date.now(),
    
    updatedBy: adminId,         // Audit log
    updatedByName: adminName,   // Audit log
    updatedAt: Date.now(),
  });
}
