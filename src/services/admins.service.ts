import { deleteApp, getApps, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  getFirestore,
} from "firebase/firestore";

import app, { db } from "@/lib/firebase";

export type AdminRole = "SUPER_ADMIN" | "DISTRICT_ADMIN" | "ZONE_ADMIN";


export interface AdminRecord {
  uid: string;
  employeeId: string;
  employeeName: string;
  email: string;
  role: AdminRole;               
  assignedDistrictId?: string;   
  assignedZoneIds?: string[];    
  isActive: boolean;
  createdAt?: number;
  createdBy?: string;
}

export function subscribeToAdmins(
  callback: (admins: AdminRecord[]) => void
) {
  return onSnapshot(
    collection(db, "admins"),
    (snapshot) => {
      const admins = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          employeeId: (data.employeeId as string) || "",
          employeeName: (data.employeeName as string) || "",
          email: (data.email as string) || "",
          // Read the new fields safely from the database
          role: (data.role as AdminRole) || "ZONE_ADMIN", // Fallback to lowest privilege
          assignedDistrictId: data.assignedDistrictId || "",
          assignedZoneIds: data.assignedZoneIds || [],
          isActive: data.isActive === true,
          createdAt: (data.createdAt as number) || 0,
          createdBy: (data.createdBy as string) || "",
        };
      });
      callback(admins);
    },
    (error) => console.error("Admins listener error", error)
  );
}

export async function hasAnyAdmins(): Promise<boolean> {
  const snapshot = await getDocs(query(collection(db, "admins"), limit(1)));
  return !snapshot.empty;
}

export async function createAdmin(input: {
  employeeId: string;
  employeeName: string;
  email: string;
  zone: string;
  password: string;
  createdBy: string;
}): Promise<string> {
  // Employee ID must be unique — it's the login key
  const dup = await getDocs(
    query(
      collection(db, "admins"),
      where("employeeId", "==", input.employeeId)
    )
  );
  if (!dup.empty) {
    throw new Error(`Employee ID "${input.employeeId}" already exists`);
  }

  // Create the Auth user on a SECONDARY app instance so the currently
  // logged-in admin's session is not replaced by the new user's session.
  const secondary =
    getApps().find((a) => a.name === "admin-creator") ??
    initializeApp(app.options, "admin-creator");
  const secondaryAuth = getAuth(secondary);
  const secondaryDb = getFirestore(secondary);

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      input.email,
      input.password
    );

    try {
      await setDoc(doc(secondaryDb, "admins", cred.user.uid), {
        employeeId: input.employeeId.trim(),
        employeeName: input.employeeName.trim(),
        email: input.email.trim(),
        zone: input.zone.trim(),
        isActive: true,
        createdAt: Date.now(),
        createdBy: input.createdBy,
      });
    } catch (writeError) {
      await deleteUser(cred.user).catch(() => {});
      throw writeError;
    }

    return cred.user.uid;
  } catch (error: unknown) {
    const code = (error as { code?: string }).code || "";
    if (code === "auth/email-already-in-use") {
      throw new Error("This email already has an account");
    }
    if (code === "auth/weak-password") {
      throw new Error("Password too weak — use at least 6 characters");
    }
    if (code === "auth/invalid-email") {
      throw new Error("Invalid email address");
    }
    if (code === "permission-denied") {
      throw new Error(
        "Firestore denied creating the admin record. Update Firestore rules to allow this admin document write, or create it from Firebase Console."
      );
    }
    throw error;
  } finally {
    await signOut(secondaryAuth).catch(() => {});
    await deleteApp(secondary).catch(() => {});
  }
}

export async function setAdminActive(uid: string, active: boolean) {
  await updateDoc(doc(db, "admins", uid), { isActive: active });
}
