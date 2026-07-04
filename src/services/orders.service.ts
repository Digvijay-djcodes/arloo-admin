import {
  collectionGroup,
  onSnapshot,
  getDocs,
  updateDoc,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

export type Order = Record<string, unknown> & {
  id: string;
  status?: string;
  orderNo?: string;
};

export async function getAllOrders(): Promise<Order[]> {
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
  callback: (orders: Order[]) => void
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

            status:
              data.status === "Pending"
                ? "PLACED"
                : data.status ===
                  "out for delivery"
                ? "OUT_FOR_DELIVERY"
                : data.status,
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

    status:
      data.status === "Pending"
        ? "PLACED"
        : data.status ===
          "out for delivery"
        ? "OUT_FOR_DELIVERY"
        : data.status,
  };
}

// UPDATED: Now receives the admin details
export async function updateOrderStatus(
  orderNo: string,
  updates: Record<string, unknown>,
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

  await updateDoc(
    orderDoc.ref,
    {
      ...updates,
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
    status: "ASSIGNED",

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