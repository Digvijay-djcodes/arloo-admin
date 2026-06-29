import { collection, getDocs, addDoc, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface DeliveryPartner {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  createdAt?: number;
}

// Fetch all partners from Firebase
export const getDeliveryPartners = async (): Promise<DeliveryPartner[]> => {
  try {
    const q = query(collection(db, "delivery_partners")); 
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as DeliveryPartner[];
  } catch (error) {
    console.error("Error fetching delivery partners:", error);
    return [];
  }
};

// Add a new partner to Firebase
export const addDeliveryPartner = async (name: string, phone: string): Promise<DeliveryPartner | null> => {
  try {
    const newPartner = {
      name,
      phone,
      active: true,
      createdAt: Date.now()
    };
    const docRef = await addDoc(collection(db, "delivery_partners"), newPartner);
    return {
      id: docRef.id,
      ...newPartner
    };
  } catch (error) {
    console.error("Error adding delivery partner:", error);
    return null;
  }
};