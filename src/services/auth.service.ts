import {
  signInWithEmailAndPassword,
  setPersistence,
  browserSessionPersistence,
} from "firebase/auth";

import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "@/lib/firebase";

export async function loginWithEmployeeId(
  employeeId: string,
  password: string
) {

  const q = query(
    collection(db, "admins"),
    where("employeeId", "==", employeeId),
    where("isActive", "==", true)
  );

  const snapshot = await getDocs(q);


  if (snapshot.empty) {
    throw new Error("Admin not found");
  }

  const admin = snapshot.docs[0].data();

  await setPersistence(
    auth,
    browserSessionPersistence
  );

  const userCredential = await signInWithEmailAndPassword(auth, admin.email, password);

  return {
    user: userCredential.user,
    admin,
  };
}
