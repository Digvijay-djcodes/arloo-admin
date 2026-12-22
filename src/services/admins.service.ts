import { deleteApp, getApps, initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, deleteUser, getAuth, sendPasswordResetEmail, signOut } from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import app, { auth, db } from "@/lib/firebase";

export type AdminRole =
  | "SUPER_ADMIN"
  | "STATE_ADMIN"
  | "REGIONAL_ADMIN"
  | "DISTRICT_ADMIN"
  | "ZONE_ADMIN";

export interface AdminRecord {
  uid: string;
  employeeId: string;
  employeeName: string;
  email: string;
  phone?: string;
  role: AdminRole;
  stateId?: string;
  stateName?: string;
  districtIds?: string[];
  districtNames?: string[];
  zoneId?: string;
  zoneName?: string;
  assignedDistrictId?: string;
  assignedZoneIds?: string[];
  isActive: boolean;
  createdAt?: number;
  createdBy?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeAdminRecord(uid: string, data: Record<string, any>): AdminRecord {
  const districtIds = Array.isArray(data.districtIds)
    ? data.districtIds
    : data.assignedDistrictId
    ? [data.assignedDistrictId]
    : [];

  return {
    uid,
    employeeId: (data.employeeId as string) || "",
    employeeName: (data.employeeName as string) || "",
    email: (data.email as string) || "",
    phone: (data.phone as string) || "",
    role: (data.role as AdminRole) || "ZONE_ADMIN",
    stateId: (data.stateId as string) || "",
    stateName: (data.stateName as string) || "",
    districtIds,
    districtNames: Array.isArray(data.districtNames) ? data.districtNames : [],
    zoneId: (data.zoneId as string) || (Array.isArray(data.assignedZoneIds) ? data.assignedZoneIds[0] || "" : ""),
    zoneName: (data.zoneName as string) || "",
    assignedDistrictId: (data.assignedDistrictId as string) || districtIds[0] || "",
    assignedZoneIds: Array.isArray(data.assignedZoneIds) ? data.assignedZoneIds : data.zoneId ? [data.zoneId] : [],
    isActive: data.isActive === true,
    createdAt: typeof data.createdAt === "number" ? data.createdAt : data.createdAt?.toMillis?.() || 0,
    createdBy: (data.createdBy as string) || "",
  };
}

export function subscribeToAdmins(callback: (admins: AdminRecord[]) => void, onError?: () => void) {
  return onSnapshot(
    collection(db, "admins"),
    (snapshot) => callback(snapshot.docs.map((d) => normalizeAdminRecord(d.id, d.data()))),
    (error) => { console.error("Admins listener error", error); onError?.(); }
  );
}

export async function createAdmin(input: {
  employeeId: string;
  employeeName: string;
  email: string;
  phone: string;
  password: string;
  role: AdminRole;
  stateId: string;
  stateName: string;
  districtIds: string[];
  districtNames: string[];
  zoneId: string;
  zoneName: string;
  createdBy: string;
}): Promise<string> {
  const cleanEmpId = input.employeeId.trim();
  const dup = await getDocs(query(collection(db, "admins"), where("employeeId", "==", cleanEmpId)));
  if (!dup.empty) throw new Error(`Employee ID "${cleanEmpId}" already exists`);

  // Secondary Auth keeps the current Super Admin logged in; primary `db` writes with Super Admin permissions.
  const ghostName = `admin-creator-${Date.now()}`;
  const secondary = getApps().find((a) => a.name === ghostName) ?? initializeApp(app.options, ghostName);
  const secondaryAuth = getAuth(secondary);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, input.email.trim(), input.password);
    try {
      await setDoc(doc(db, "admins", cred.user.uid), {
        employeeId: cleanEmpId,
        employeeName: input.employeeName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        role: input.role,
        stateId: input.stateId,
        stateName: input.stateName,
        districtIds: input.districtIds,
        districtNames: input.districtNames,
        zoneId: input.zoneId,
        zoneName: input.zoneName,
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
    if (code === "auth/email-already-in-use") throw new Error("This email already has an account", { cause: error });
    if (code === "auth/weak-password") throw new Error("The password is too short. Use at least 6 characters.", { cause: error });
    if (code === "auth/invalid-email") throw new Error("Invalid email address", { cause: error });
    if (code === "permission-denied") {
      throw new Error("You are not allowed to add this admin.", { cause: error });
    }
    throw error;
  } finally {
    await signOut(secondaryAuth).catch(() => {});
    await deleteApp(secondary).catch(() => {});
  }
}

export interface AdminPost {
  role: AdminRole;
  stateId: string;
  stateName: string;
  districtIds: string[];
  districtNames: string[];
  zoneId: string;
  zoneName: string;
}

/** Role and area together: an area only makes sense for the role it was chosen for. */
export async function updateAdminPost(uid: string, post: AdminPost) {
  await updateDoc(doc(db, "admins", uid), {
    ...post,
    // Older records carry the area in these fields too
    assignedDistrictId: post.districtIds[0] || "",
    assignedZoneIds: post.zoneId ? [post.zoneId] : [],
    updatedAt: Date.now(),
  });
}

export async function setAdminActive(uid: string, active: boolean) {
  await updateDoc(doc(db, "admins", uid), { isActive: active });
}

/** Firebase emails the admin a link to choose a new password. A password can only be set for them by the server. */
export async function sendAdminPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email);
}
