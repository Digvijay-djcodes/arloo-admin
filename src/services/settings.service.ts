import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface AppConfig {
  isStoreOpen: boolean;
  announcement: string;
  supportPhone: string;
}

const DEFAULT_CONFIG: AppConfig = {
  isStoreOpen: true,
  announcement: "",
  supportPhone: "9876543210",
};

// Fetch live configuration from Firebase
export const getAppConfig = async (): Promise<AppConfig> => {
  try {
    const docRef = doc(db, "system", "config");
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return docSnap.data() as AppConfig;
    } else {
      // Create it the first time if it doesn't exist
      await setDoc(docRef, DEFAULT_CONFIG);
      return DEFAULT_CONFIG;
    }
  } catch (error) {
    console.error("Error fetching config:", error);
    return DEFAULT_CONFIG;
  }
};

// Save updates to Firebase
export const updateAppConfig = async (config: AppConfig): Promise<boolean> => {
  try {
    const docRef = doc(db, "system", "config");
    await setDoc(docRef, config, { merge: true });
    return true;
  } catch (error) {
    console.error("Error updating config:", error);
    return false;
  }
};