import { useState } from "react";
import { Check, ExternalLink, X } from "lucide-react";
import { ConfirmDialog } from "@/components/orders/OrderDialogs";
import { Btn, Note, Pill, type Tone } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { useLive, type LiveShop } from "@/context/DataContext";
import { dateTime } from "@/lib/format";
import { can } from "@/lib/permissions";
import { logActivity } from "@/services/activity.service";
import { reviewKyc, type KycStatus } from "@/services/kyc.service";

const REJECT_REASONS = ["Photo is not clear", "Name does not match", "PAN is not right", "Aadhaar is not right", "Licence is missing or expired", "Shop photo is missing"];
const STATUS: Record<KycStatus, { label: string; tone: Tone }> = {
  PENDING_REVIEW: { label: "KYC to check", tone: "amber" },
  VERIFIED: { label: "KYC approved", tone: "green" },
  REJECTED: { label: "KYC rejected", tone: "rose" },
};
const PHOTOS = [["Shop", "shopImageUrl"], ["Licence", "licenseImageUrl"], ["PAN", "panPhotoUrl"], ["Aadhaar", "aadhaarPhotoUrl"], ["GST", "gstinImageUrl"]];
const CHECKS: Record<string, string> = { aadhaarVerhoeff: "Aadhaar number is valid", gstinChecksum: "GST number is valid", panMatchesGstin: "PAN matches GST" };

export function KycPill({ shop }: { shop: LiveShop }) {
  const s = shop.kyc && STATUS[shop.kyc.status];
  return s ? <Pill tone={s.tone}>{s.label}</Pill> : <Pill>No KYC</Pill>;
}

/** Everything the shop sent, with Approve and Reject while it waits. */
export default function KycReview({ shop }: { shop: LiveShop }) {
  const { actor, scope } = useLive();
  const [dialog, setDialog] = useState<"" | "yes" | "no">("");
  const kyc = shop.kyc;
  if (!kyc) return <p className="p-5 text-sm font-medium text-slate-500">This shop has not sent its KYC yet.</p>;

  const photos = PHOTOS.map(([label, key]) => ({ label, url: String(shop.info[key] || "") })).filter((p) => /^https:\/\//.test(p.url));
  const facts: [string, React.ReactNode][] = [
    ["PAN", kyc.pan], ["Aadhaar", kyc.aadhaarLast4 && `XXXX XXXX ${kyc.aadhaarLast4}`], ["GST", kyc.gstin],
    ["Licence", [kyc.businessLicenseType, kyc.businessLicenseNumber].filter(Boolean).join(" · ")], ["Sent", dateTime(kyc.submittedAt)],
    ...(kyc.status === "VERIFIED" ? [["Approved", `${dateTime(kyc.verifiedAt)}${kyc.verifiedBy ? `, ${kyc.verifiedBy}` : ""}`] as [string, string]] : []),
  ];
  const decide = (approve: boolean) => (reason: string) => run(async () => {
    await reviewKyc(kyc, approve, reason, actor);
    logActivity(actor, "KYC", `${approve ? "Approved" : "Rejected"} the KYC of ${shop.shopName}${reason ? `: ${reason}` : ""}`, shop.territory);
  }, approve ? "KYC approved. The shop gets a message." : "KYC rejected. The shop gets a message.");

  return (
    <div className="space-y-5 p-5">
      {kyc.status === "REJECTED" && <Note tone="rose" title="Rejected">{kyc.rejectReason}</Note>}
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd className="mt-0.5 break-words text-sm font-bold text-slate-900">{value || "-"}</dd>
          </div>
        ))}
      </dl>
      {kyc.checks && (
        <ul className="flex flex-wrap gap-2">
          {Object.entries(CHECKS).filter(([k]) => typeof kyc.checks?.[k] === "boolean").map(([k, label]) => (
            <li key={k}><Pill tone={kyc.checks![k] ? "green" : "rose"}>{kyc.checks![k] ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}{label}{!kyc.checks![k] && ": no"}</Pill></li>
          ))}
        </ul>
      )}
      {photos.length === 0 ? <Note>The shop has no photos. Ask for them before you approve.</Note> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {photos.map((p) => (
            <li key={p.label}>
              <a href={p.url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border border-slate-200 hover:border-orange-300">
                <img src={p.url} alt={`${p.label} of ${shop.shopName}`} loading="lazy" className="h-28 w-full bg-slate-100 object-cover" />
                <span className="flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-600 group-hover:text-orange-600">{p.label}<ExternalLink className="h-3.5 w-3.5" /></span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {kyc.status === "PENDING_REVIEW" && can(scope?.role, "reviewKyc") && (
        <div className="flex flex-wrap gap-3">
          <Btn variant="success" icon={Check} onClick={() => setDialog("yes")}>Approve</Btn>
          <Btn variant="softDanger" icon={X} onClick={() => setDialog("no")}>Reject</Btn>
        </div>
      )}
      {dialog === "yes" && <ConfirmDialog title="Approve this KYC?" confirm="Approve" onClose={() => setDialog("")} onConfirm={decide(true)}
        text={<>You have checked the numbers against the photos of <b>{shop.shopName}</b>.</>} />}
      {dialog === "no" && <ConfirmDialog title="Reject this KYC?" confirm="Reject" danger reasons={REJECT_REASONS} onClose={() => setDialog("")} onConfirm={decide(false)}
        text="The shop sees this reason and can send its details again." />}
    </div>
  );
}
