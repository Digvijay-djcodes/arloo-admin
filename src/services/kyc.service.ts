import { deleteField, doc, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Actor } from "@/services/activity.service";

export type KycStatus = "PENDING_REVIEW" | "VERIFIED" | "REJECTED";

export interface KycRecord {
  uid: string;
  status: KycStatus;
  rejectReason?: string;
  pan?: string;
  aadhaarLast4?: string;
  gstin?: string;
  businessLicenseType?: string;
  businessLicenseNumber?: string;
  verificationMode?: string;
  checks?: Record<string, boolean>;
  submittedAt?: number;
  reviewDueAt?: number;
  verifiedAt?: number;
  verifiedBy?: string;
}

/** Which papers a reject reason asks for again; the shop app marks them "Upload again". */
const REDO: Record<string, string[]> = {
  "Photo is not clear": ["aadhaar", "pan"], "PAN is not right": ["pan"], "Aadhaar is not right": ["aadhaar"],
  "Licence is missing or expired": ["food"],
};

/** The server tells the shop about the result by itself (notifyOnKycReviewed). */
export async function reviewKyc(record: KycRecord, approve: boolean, reason: string, actor: Actor) {
  await runTransaction(db, async (txn) => {
    const ref = doc(db, "kycInfo", record.uid);
    const snap = await txn.get(ref);
    if (snap.get("status") !== "PENDING_REVIEW") throw new Error("Someone else has already reviewed this KYC.");
    if (snap.get("submittedAt") !== record.submittedAt) throw new Error("The shop sent new details. Please check them again.");
    txn.update(ref, approve
      ? { status: "VERIFIED", verifiedAt: Date.now(), verifiedBy: actor.name, reviewedByUid: actor.uid, rejectReason: deleteField(), redo: deleteField() }
      : { status: "REJECTED", rejectReason: reason, redo: REDO[reason] ?? [], reviewedAt: Date.now(), reviewedBy: actor.name, reviewedByUid: actor.uid });
  });
}
