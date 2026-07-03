import { db } from '../lib/firebase'; // Adjust this path to match your firebase config file location
import { doc, updateDoc, onSnapshot, type DocumentData } from 'firebase/firestore';

export interface RatePayload {
  broilerArlo: number;
  broilerMarket: number;
  eggArlo: number;
  eggMarket: number;
  lastTargetDateUpdated?: string; // 👈 Added to fix your TypeScript error and support the Dual-Warning system
}

export const ratesService = {
  /**
   * Listens to a specific district's rate document in real-time.
   * Invokes the callback whenever database changes occur.
   * Returns the unsubscribe function to clean up the listener on unmount.
   */
  subscribeToDistrictRates: (
    districtCode: string, 
    onData: (data: DocumentData | null) => void
  ) => {
    const docRef = doc(db, 'rates', districtCode);
    
    const unsubscribe = onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        onData(snapshot.data());
      } else {
        onData(null);
      }
    }, (error) => {
      console.error("Error in real-time rates snapshot subscription:", error);
      onData(null);
    });

    return unsubscribe;
  },

  /**
   * Updates the 4 key metrics and fields directly matching the flat Firestore schema.
   */
  updateDailyRates: async (
    districtCode: string, 
    rates: RatePayload, 
    adminName: string // 👈 Hardcoded default REMOVED. It now forces the frontend to provide the real identity.
  ): Promise<void> => {
    try {
      const docRef = doc(db, 'rates', districtCode);
      
      // Build the base update payload
      const updatePayload: Record<string, string | number> = {
        broilerArlo: rates.broilerArlo,
        broilerMarket: rates.broilerMarket,
        eggArlo: rates.eggArlo,
        eggMarket: rates.eggMarket,
        updatedAt: Date.now(), 
        updatedBy: adminName 
      };

      // 👈 Safely attach the memory flag to the database update if it was passed from the UI
      if (rates.lastTargetDateUpdated) {
        updatePayload.lastTargetDateUpdated = rates.lastTargetDateUpdated;
      }
      
      await updateDoc(docRef, updatePayload);
    } catch (error) {
      console.error("Failed to execute database update operation:", error);
      throw error;
    }
  }
};