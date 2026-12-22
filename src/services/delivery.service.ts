import { addDoc, collection, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Territory } from "@/types/territory";

export interface DeliveryPartner extends Territory {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  vehicleNumber?: string;
  createdAt?: number;
}

export interface PartnerInput extends Territory {
  name: string;
  phone: string;
  vehicleNumber: string;
  zoneName: string;
  districtName: string;
  stateName: string;
}

export const cleanPhone = (phone: string) => phone.replace(/\D/g, "").slice(-10);

export async function addDeliveryPartner(input: PartnerInput): Promise<string> {
  const ref = await addDoc(collection(db, "delivery_partners"), {
    ...input, active: true, currentOrderId: null, currentOrderStatus: null, createdAt: Date.now(),
  });
  return ref.id;
}

export async function updateDeliveryPartner(id: string, changes: Partial<PartnerInput> & { active?: boolean }) {
  await updateDoc(doc(db, "delivery_partners", id), { ...changes });
}
