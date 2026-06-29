import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface DistrictRates {
  broilerArlo: number;
  broilerMarket: number;
  eggArlo: number;
  eggMarket: number;
  districtCode: string;
  districtName: string;
  stateCode: string;
  stateName: string;
  updatedAt: any;
  updatedBy: string;
}

// Fetch the rates for a specific district code (e.g., "2401")
export const getRatesByDistrict = async (districtCode: string): Promise<DistrictRates | null> => {
  try {
    const docRef = doc(db, "rates", districtCode);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return docSnap.data() as DistrictRates;
    }
    return null;
  } catch (error) {
    console.error("Error fetching rates:", error);
    return null;
  }
};

// Update the rates for a specific district
export const updateDistrictRates = async (
  districtCode: string, 
  rates: Omit<DistrictRates, 'districtCode' | 'districtName' | 'stateCode' | 'stateName' | 'updatedAt' | 'updatedBy'>,
  adminName: string
): Promise<boolean> => {
  try {
    const docRef = doc(db, "rates", districtCode);
    await setDoc(docRef, {
      ...rates,
      updatedAt: Date.now(),
      updatedBy: adminName
    }, { merge: true });
    return true;
  } catch (error) {
    console.error("Error updating rates:", error);
    return false;
  }
};