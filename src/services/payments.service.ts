import { collectionGroup, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { dayKey, parseAmount, parseDay } from "@/lib/format";

export interface Payment {
  id: string;
  uid: string;
  orderId: string;
  invoiceId: string;
  transactionId: string;
  method: string;
  amount: number;
  /** "2026-12-22" */
  day: string;
  /** As the app saved it: "22 Dec 2026, 10:30 AM". */
  when: string;
  createdAt: number;
  status: string;
  kind: "ORDER" | "EQUIPMENT" | "CREDIT";
}

/** Money that came in: PaymentHistory/{uid}/payments and equipmentPayments/{uid}/payments. */
export function subscribeToPayments(onData: (list: Payment[]) => void, onError: () => void) {
  return onSnapshot(
    collectionGroup(db, "payments"),
    (snap) => onData(snap.docs.map((d) => {
      const p = d.data();
      const orderId = String(p.orderId || "");
      const createdAt = typeof p.createdAt === "number" ? p.createdAt : p.createdAt?.toMillis?.() || 0;
      return {
        id: d.ref.path,
        uid: d.ref.parent.parent?.id || String(p.uid || ""),
        orderId, createdAt,
        invoiceId: String(p.invoiceId || ""),
        transactionId: String(p.transactionId || ""),
        method: String(p.paymentMethod || "-"),
        amount: parseAmount(p.amount),
        day: parseDay(p.paymentDate) || (createdAt ? dayKey(createdAt) : ""),
        when: String(p.paymentDate || ""),
        status: String(p.status || "Paid"),
        kind: d.ref.path.startsWith("equipmentPayments/") ? "EQUIPMENT" : /^credit/i.test(orderId) ? "CREDIT" : "ORDER",
      };
    })),
    (error) => { console.error("Payments listener error", error); onError(); },
  );
}
