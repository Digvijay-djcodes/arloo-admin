import {
  collectionGroup, deleteField, doc, onSnapshot, runTransaction, type DocumentData, type DocumentSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { hasAmount, parseAmount } from "@/lib/format";
import type { Actor } from "@/services/activity.service";
import type { Order, OrderStatus } from "@/types/order";
import type { Territory } from "@/types/territory";

// ── Status names: the apps write "Out for Delivery", the portal uses OUT_FOR_DELIVERY ──
const DB_TO_DISPLAY: Record<string, string> = {
  "Pending": "PLACED",
  "Placed": "PLACED",
  "Confirmed": "CONFIRMED",
  "Assigned": "ASSIGNED",
  "Out for Delivery": "OUT_FOR_DELIVERY",
  "Delivered": "DELIVERED",
  "Cancelled": "CANCELLED",
  "Supplier Accepted": "SUPPLIER_ACCEPTED",
  "Preparing": "PREPARING",
  "Packing": "PACKING",
  "Dispatch": "DISPATCH",
};

const DISPLAY_TO_DB: Record<OrderStatus, string> = {
  PLACED: "Pending",
  CONFIRMED: "Confirmed",
  ASSIGNED: "Assigned",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const STATUS_LABEL: Record<OrderStatus, string> = { ...DISPLAY_TO_DB, PLACED: "Placed" } as Record<OrderStatus, string>;

function toDisplayStatus(status: unknown): OrderStatus {
  if (!status) return "PLACED";
  return (DB_TO_DISPLAY[String(status)] ?? String(status).toUpperCase().replace(/\s+/g, "_")) as OrderStatus;
}

/** The steps an order may take. Delivered is final: stock, bill and cashback follow from it at once. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["ASSIGNED", "OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["ASSIGNED", "DELIVERED", "CONFIRMED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

function normalizeOrder(snap: DocumentSnapshot): Order {
  const data = snap.data() as DocumentData;
  const path = snap.ref.path;
  const isRestaurant = path.startsWith("RestaurantOrderInfo/")
    || !!data.restaurantName || !!data.deliveryTimeSlot || !!data.etaMinutes;
  const isEquipment = !isRestaurant && Array.isArray(data.items);
  return {
    ...data,
    id: path,
    path,
    uid: snap.ref.parent.parent?.id || "",
    orderNo: String(data.orderNo || data.orderId || snap.id),
    total_cost: data.totalAmount ?? data.total_cost ?? "PENDING",
    payment_method: data.paymentMethod ?? data.payment_method ?? "Not selected",
    order_type: isRestaurant ? "RESTAURANT" : isEquipment ? "EQUIPMENT" : data.order_type || "WEIGHT",
    shopName: data.restaurantName || data.shopName || "-",
    ownerName: data.ownerName || "-",
    ownerPhone: data.ownerPhone || "",
    delivery_date: data.delivery_date || data.deliveryDate || "",
    delivery_time: data.delivery_time || data.deliveryTimeSlot || "",
    status: toDisplayStatus(data.status),
    isEquipment,
    isRestaurant,
  } as unknown as Order;
}

export function subscribeToOrders(callback: (orders: Order[]) => void, onError?: () => void) {
  return onSnapshot(
    collectionGroup(db, "orders"),
    (snapshot) => callback(snapshot.docs.map(normalizeOrder)),
    (error) => { console.error("Realtime listener error", error); onError?.(); },
  );
}

// ── Changes ─────────────────────────────────────────────────────────────────

/** Fails when someone else moved the order on since this admin's screen was drawn. */
function checkStep(snap: DocumentSnapshot, seen: Order, to: OrderStatus): DocumentData {
  const data = snap.data();
  if (!data) throw new Error("This order no longer exists.");
  const now = toDisplayStatus(data.status);
  const by = data.updatedByName ? ` by ${data.updatedByName}` : "";
  const otherDriver = (data.deliveryPartnerId || "") !== (seen.deliveryPartnerId || "");
  if (now !== seen.status || otherDriver) {
    const driver = data.deliveryPartnerName && otherDriver ? ` to ${data.deliveryPartnerName}` : "";
    throw new Error(`This order is already ${STATUS_LABEL[now] || now}${driver}${by}. Please check it again.`);
  }
  if (!NEXT_STATUS[now]?.includes(to)) {
    throw new Error(`An order that is ${STATUS_LABEL[now] || now} cannot become ${STATUS_LABEL[to]}.`);
  }
  return data;
}

/** The zone is written on the order the first time an admin handles it, and stays. */
function pinned(data: DocumentData, t: Territory): Partial<Territory> {
  return data.zoneId || !t.zoneId ? {} : { ...t };
}

const stamp = (actor: Actor) => ({ updatedBy: actor.uid, updatedByName: actor.name, updatedAt: Date.now() });
const partnerRef = (id: string) => doc(db, "delivery_partners", id);

export async function changeOrderStatus(
  order: Order, to: Exclude<OrderStatus, "ASSIGNED" | "PLACED">, where: Territory, actor: Actor, reason = "",
) {
  await runTransaction(db, async (txn) => {
    const ref = doc(db, order.path);
    const data = checkStep(await txn.get(ref), order, to);
    const driver = data.deliveryPartnerId ? await txn.get(partnerRef(data.deliveryPartnerId)) : null;

    const updates: DocumentData = { status: DISPLAY_TO_DB[to], ...stamp(actor), ...pinned(data, where) };
    if (to === "CANCELLED") {
      Object.assign(updates, { rejectionReason: reason, cancelledBy: actor.name, cancelledAt: Date.now() });
      const amount = parseAmount(data.totalAmount ?? data.total_cost);
      if (data.paymentSettled === true && amount > 0) {
        Object.assign(updates, {
          refundStatus: "PENDING", refundAmount: amount,
          refundKind: data.paymentStatus === "Added to Credit" ? "CREDIT" : "MONEY",
        });
      }
    }
    if (to === "CONFIRMED" && order.status === "OUT_FOR_DELIVERY") {
      // The delivery failed: the order goes back to wait for a driver
      Object.assign(updates, {
        deliveryFailReason: reason, deliveryPartnerId: "", deliveryPartnerName: "", deliveryPartnerPhone: "",
      });
    }
    txn.update(ref, updates);

    if (driver?.exists() && driver.get("currentOrderId") === order.orderNo) {
      txn.update(driver.ref, to === "OUT_FOR_DELIVERY"
        ? { currentOrderStatus: "OUT_FOR_DELIVERY" }
        : { currentOrderId: null, currentOrderStatus: null });
    }
  });
}

/** The driver and vehicle of an owner on the driver app. None for partners without the app. */
export interface AssignedDriver {
  id: string; name: string; phone: string; vehicleId: string; vehicleNo: string;
}

export async function assignDeliveryPartner(
  order: Order, partner: { id: string; name: string; phone: string }, where: Territory, actor: Actor,
  driver?: AssignedDriver,
) {
  await runTransaction(db, async (txn) => {
    const ref = doc(db, order.path);
    const data = checkStep(await txn.get(ref), order, "ASSIGNED");
    const next = await txn.get(partnerRef(partner.id));
    const oldId = data.deliveryPartnerId && data.deliveryPartnerId !== partner.id ? data.deliveryPartnerId : "";
    const old = oldId ? await txn.get(partnerRef(oldId)) : null;
    if (!next.exists()) throw new Error("This delivery partner no longer exists.");
    if (next.get("active") === false) throw new Error(`${partner.name} is offline now. Choose someone else.`);

    txn.update(ref, {
      status: DISPLAY_TO_DB.ASSIGNED,
      deliveryPartnerId: partner.id, deliveryPartnerName: partner.name, deliveryPartnerPhone: partner.phone,
      ...(driver ? {
        assignedDriverId: driver.id, assignedDriverName: driver.name, assignedDriverPhone: driver.phone,
        assignedVehicleId: driver.vehicleId, assignedVehicleNo: driver.vehicleNo,
      } : {
        assignedDriverId: deleteField(), assignedDriverName: deleteField(), assignedDriverPhone: deleteField(),
        assignedVehicleId: deleteField(), assignedVehicleNo: deleteField(),
      }),
      // A new driver starts afresh
      deliveryIssue: deleteField(), deliveryIssueAt: deleteField(), deliveryFailReason: deleteField(),
      assignedBy: actor.uid, assignedByName: actor.name, assignedAt: Date.now(),
      ...stamp(actor), ...pinned(data, where),
    });
    txn.update(next.ref, { currentOrderId: order.orderNo, currentOrderStatus: "ASSIGNED" });
    if (old?.exists() && old.get("currentOrderId") === order.orderNo) {
      txn.update(old.ref, { currentOrderId: null, currentOrderStatus: null });
    }
  });
}

/** Cages have no daily rate, so the team enters their bill by hand. */
export async function setCageBill(order: Order, amount: number, actor: Actor) {
  if (!(amount > 0)) throw new Error("Enter the bill amount.");
  await runTransaction(db, async (txn) => {
    const ref = doc(db, order.path);
    const data = (await txn.get(ref)).data();
    if (!data || data.order_type !== "CAGE") throw new Error("Only cage orders are billed by hand.");
    if (hasAmount(data.total_cost)) throw new Error("This order already has a bill.");
    txn.update(ref, { total_cost: String(amount), billedByName: actor.name, ...stamp(actor) });
  });
}

export async function markRefunded(order: Order, reference: string, actor: Actor) {
  await runTransaction(db, async (txn) => {
    const ref = doc(db, order.path);
    const data = (await txn.get(ref)).data();
    if (data?.refundStatus !== "PENDING") throw new Error("This refund is already closed.");
    txn.update(ref, {
      refundStatus: "DONE", refundReference: reference, refundedAt: Date.now(), refundedByName: actor.name, ...stamp(actor),
    });
  });
}

/** The driver found the shop where it said it is. Needed, with KYC, before a shop gets credit. */
export async function markShopFieldVerified(uid: string, actor: Actor) {
  await runTransaction(db, async (txn) => {
    const ref = doc(db, "shopInfo", uid);
    const snap = await txn.get(ref);
    if (!snap.exists() || snap.get("fieldVerified") === true) return;
    txn.update(ref, { fieldVerified: true, fieldVerifiedAt: Date.now(), fieldVerifiedBy: actor.name });
  });
}
