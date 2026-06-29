import {
  collection,
  onSnapshot,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

export function subscribeToShops(
  callback: (shops: any[]) => void
) {
  const shopsRef = collection(db, "shopInfo");

  return onSnapshot(
    shopsRef,
    (snapshot) => {
      const shops = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      callback(shops);
    },
    (error) => {
      console.error(
        "Shop listener error",
        error
      );
    }
  );
}