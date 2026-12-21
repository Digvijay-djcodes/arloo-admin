import {
  collectionGroup,
  doc,
  onSnapshot,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch, // <-- IMPORTED FOR BATCH WRITES
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import type { Order } from "@/types/order";

// ─────────────────────────────────────────────────────────────────────────
// 1. STATUS TRANSLATION BOUNDARY
// ─────────────────────────────────────────────────────────────────────────
const DB_TO_DISPLAY: Record<string, string> = {
  "Pending":          "PLACED",
  "Placed":           "PLACED", // Fix for Equipment case-mismatch
  "Confirmed":        "CONFIRMED",
  "Assigned":         "ASSIGNED",
  "Out for Delivery": "OUT_FOR_DELIVERY",
  "Delivered":        "DELIVERED",
  "Cancelled":        "CANCELLED",
  // Map Restaurant statuses safely
  "Supplier Accepted": "SUPPLIER_ACCEPTED",
  "Preparing":         "PREPARING",
  "Packing":           "PACKING",
  "Dispatch":          "DISPATCH",
};

const DISPLAY_TO_DB: Record<string, string> = {
  PLACED:            "Pending",
  CONFIRMED:         "Confirmed",
  ASSIGNED:          "Assigned",
  OUT_FOR_DELIVERY:  "Out for Delivery",
  DELIVERED:         "Delivered",
  CANCELLED:         "Cancelled",
  SUPPLIER_ACCEPTED: "Supplier Accepted",
  PREPARING:         "Preparing",
  PACKING:           "Packing",
  DISPATCH:          "Dispatch",
};

function toDisplayStatus(dbStatus: string | undefined): string {
  if (!dbStatus) return "PLACED";
  const mapped = DB_TO_DISPLAY[dbStatus];
  if (mapped) return mapped;
  // Fallback: forcefully uppercase and underscore unmapped statuses so UI components don't break
  return dbStatus.toUpperCase().replace(/\s+/g, '_');
}

function toDbStatus(displayStatus: string): string {
  return DISPLAY_TO_DB[displayStatus] ?? displayStatus;
}

// ─────────────────────────────────────────────────────────────────────────
// 2. NORMALIZATION HELPER
// ─────────────────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeOrder(id: string, data: any): Order {
  const isRestaurant = !!data.restaurantName || !!data.deliveryTimeSlot || !!data.etaMinutes;
  const isEquipment = !isRestaurant && Array.isArray(data.items);
  
  return {
    id,
    ...data,
    orderNo: data.orderNo || data.orderId || id,
    total_cost: data.totalAmount ?? data.total_cost ?? "PENDING",
    payment_method: data.paymentMethod ?? data.payment_method ?? data.paymentStatus ?? "Not Selected",
    order_type: isRestaurant ? "RESTAURANT" : isEquipment ? "EQUIPMENT" : (data.order_type || "UNKNOWN"),
    shopName: data.restaurantName || data.shopName || "-",
    ownerName: data.ownerName || "-",
    ownerPhone: data.ownerPhone || "-",
    // FIX: Safely map dates across all 3 schemas. Fallback to createdAt if no delivery date exists.
    delivery_date: data.delivery_date || data.deliveryDate || (data.createdAt ? new Date(data.createdAt).toLocaleDateString("en-GB") : "-"),
    delivery_time: data.delivery_time || data.deliveryTimeSlot || "-",
    status: toDisplayStatus(data.status as string),
    isEquipment,
    isRestaurant
  } as Order;
}

// ─────────────────────────────────────────────────────────────────────────
// 3. ORDER SERVICE FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────

export async function markShopFieldVerified(firebaseUid: string, adminName: string) {
  if (!firebaseUid) return;
  await setDoc(doc(db, "shopInfo", firebaseUid), {
      fieldVerified: true,
      fieldVerifiedAt: Date.now(),
      fieldVerifiedBy: adminName,
    }, { merge: true });
}

export async function getAllOrders(): Promise<Order[]> {
  const snapshot = await getDocs(collectionGroup(db, "orders"));
  return snapshot.docs.map((doc) => normalizeOrder(doc.id, doc.data()));
}

export function subscribeToOrders(callback: (orders: Order[]) => void) {
  const ordersRef = collectionGroup(db, "orders");
  return onSnapshot(ordersRef, (snapshot) => {
      const orders = snapshot.docs.map((doc) => normalizeOrder(doc.id, doc.data()));
      callback(orders);
    }, (error) => console.error("Realtime listener error", error));
}

export async function getOrderByOrderNo(orderNo: string) {
  const snapshot = await getDocs(collectionGroup(db, "orders"));
  const orderDoc = snapshot.docs.find((doc) => doc.data().orderNo === orderNo || doc.data().orderId === orderNo);
  if (!orderDoc) return null;
  return normalizeOrder(orderDoc.id, orderDoc.data());
}

// ─────────────────────────────────────────────────────────────────────────
// 4. SECURE BATCH WRITE FUNCTIONS (FLEET SYNC)
// ─────────────────────────────────────────────────────────────────────────

export async function updateOrderStatus(orderNo: string, updates: Record<string, unknown>, adminId: string, adminName: string) {
  const snapshot = await getDocs(collectionGroup(db, "orders"));
  const orderDoc = snapshot.docs.find((doc) => doc.data().orderNo === orderNo || doc.data().orderId === orderNo);
  
  if (!orderDoc) throw new Error("Order not found");

  const dbUpdates = { ...updates };
  if (typeof dbUpdates.status === "string") {
    dbUpdates.status = toDbStatus(dbUpdates.status);
  }

  // INITIALIZE BATCH
  const batch = writeBatch(db);

  // 1. Queue Order Update
  batch.update(orderDoc.ref, {
    ...dbUpdates,
    updatedBy: adminId,
    updatedByName: adminName,
    updatedAt: Date.now(),
  });

  // 2. "Free the Driver" Logic
  const orderData = orderDoc.data();
  const newStatus = dbUpdates.status as string; // Already mapped to DB status like "Delivered" or "Cancelled"
  
  // If the status is changing to Delivered or Cancelled, and there's a driver attached
  if (
    (newStatus === "Delivered" || newStatus === "Cancelled") && 
    orderData.deliveryPartnerId
  ) {
    const partnerRef = doc(db, "delivery_partners", orderData.deliveryPartnerId);
    batch.update(partnerRef, {
      currentOrderId: null
    });
  }

  // 3. Execute both writes at the exact same millisecond
  await batch.commit();
}

export async function assignDeliveryPartner(orderNo: string, partnerId: string, partnerName: string, partnerPhone: string, adminId: string, adminName: string) {
  const snapshot = await getDocs(collectionGroup(db, "orders"));
  const orderDoc = snapshot.docs.find((doc) => doc.data().orderNo === orderNo || doc.data().orderId === orderNo);

  if (!orderDoc) throw new Error("Order not found");

  // INITIALIZE BATCH
  const batch = writeBatch(db);

  // 1. Queue Order Update
  batch.update(orderDoc.ref, {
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

  // 2. Queue Delivery Partner Update (Stamp the load)
  const partnerRef = doc(db, "delivery_partners", partnerId);
  batch.update(partnerRef, {
    currentOrderId: orderNo
  });

  // 3. Execute both writes at the exact same millisecond
  await batch.commit();
}