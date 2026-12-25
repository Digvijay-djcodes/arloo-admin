import { useEffect, useState } from "react";
import { Check, ExternalLink, ImageOff, Loader2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/orders/OrderDialogs";
import { Btn, Field, Note, Pill, Select, type Tone } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { useLive, useMyZones } from "@/context/DataContext";
import { dateTime } from "@/lib/format";
import { CASE_LABEL, licenceExpired, type FleetCase } from "@/lib/fleet";
import { can } from "@/lib/permissions";
import { logActivity } from "@/services/activity.service";
import { paperUrl, reviewLicence, reviewPerson, reviewVehicle, type Papers, type ReviewStatus } from "@/services/drivers.service";

const STATUS: Record<ReviewStatus, { label: string; tone: Tone }> = {
  NEW: { label: "Papers not sent", tone: "slate" }, PENDING_REVIEW: { label: "To check", tone: "amber" },
  VERIFIED: { label: "Approved", tone: "green" }, REJECTED: { label: "Rejected", tone: "rose" },
};
export const ReviewPill = ({ status }: { status: ReviewStatus }) => <Pill tone={STATUS[status].tone}>{STATUS[status].label}</Pill>;

const PAPER: Record<string, string> = { aadhaar: "Aadhaar", licence: "Driving licence", selfie: "Selfie", rc: "RC", insurance: "Insurance", fitness: "Fitness" };
const REASONS = {
  person: ["Photo is not clear", "Name does not match", "Aadhaar is not right", "Licence is not right", "Licence has expired"],
  vehicle: ["Photo is not clear", "RC does not match the vehicle", "Insurance has expired", "Fitness has expired"],
};

function Paper({ name, path, onState }: { name: string; path: string; onState: (name: string, ok: boolean) => void }) {
  const [url, setUrl] = useState<string | null>("");
  useEffect(() => {
    let here = true;
    paperUrl(path).then((u) => { if (here) setUrl(u); }).catch((e) => { console.warn("Paper could not be opened", e?.code || e); if (here) setUrl(null); });
    return () => { here = false; };
  }, [path]);
  return (
    <li className="overflow-hidden rounded-xl border border-slate-200">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="group block">
          <img src={url} alt={PAPER[name] || name} onLoad={() => onState(name, true)} onError={() => { onState(name, false); setUrl(null); }} className="h-28 w-full bg-slate-100 object-cover" />
          <span className="flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-600 group-hover:text-orange-600">{PAPER[name] || name}<ExternalLink className="h-3.5 w-3.5" /></span>
        </a>
      ) : <>
        <span className="flex h-28 items-center justify-center bg-slate-100 text-slate-400">{url === null ? <ImageOff className="h-6 w-6" /> : <Loader2 className="h-6 w-6 animate-spin" />}</span>
        <span className="block px-3 py-2 text-xs font-bold text-slate-600">{PAPER[name] || name}{url === null && ": cannot be opened"}</span>
      </>}
    </li>
  );
}

const casePapers = (c: FleetCase): Papers => {
  if (c.vehicle) return c.vehicle.papers;
  const all = c.person!.papers;
  return c.kind === "LICENCE" ? (all.licence ? { licence: all.licence } : {}) : all;
};

/** What was sent, and Approve or Reject. Owners and vehicles get their zone here. */
export default function FleetReview({ item }: { item: FleetCase }) {
  const { actor, scope, directory, vehicles, duplicateVehicles } = useLive();
  const zones = useMyZones();
  const { person, vehicle, owner } = item;
  const [zoneId, setZoneId] = useState(vehicle?.zoneId || owner.zoneId);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const [elsewhere, setElsewhere] = useState(false);
  const [dialog, setDialog] = useState<"" | "yes" | "no">("");

  const papers = Object.entries(casePapers(item));
  const allSeen = papers.length > 0 && papers.every(([name]) => seen[name]);
  const needsZone = item.kind === "OWNER" || item.kind === "VEHICLE";
  const zone = zones.find((z) => z.id === zoneId);
  const expired = person?.licenceNo ? licenceExpired(person.licenceExpiry) : false;
  const onState = (name: string, ok: boolean) => setSeen((s) => ({ ...s, [name]: ok }));

  const facts: [string, React.ReactNode][] = vehicle ? [
    ["Vehicle number", vehicle.vehicleNo], ["Type", vehicle.vehicleType], ["Carries", `${vehicle.capacityKg.toLocaleString("en-IN")} kg`],
    ["Owner", `${owner.name} · ${owner.phone}`], ["Sent", dateTime(vehicle.submittedAt)],
  ] : [
    ["Name", person!.name], ["Mobile", person!.phone || owner.phone], ["Aadhaar", person!.aadhaarNo ? person!.aadhaarNo.replace(/(\d{4})(?=\d)/g, "$1 ") : person!.aadhaarLast4 && `XXXX XXXX ${person!.aadhaarLast4}`],
    ...(person!.licenceNo ? [["Licence", person!.licenceNo], ["Licence valid until", person!.licenceExpiry]] as [string, string][] : []),
    ...(person!.hired ? [["Drives for", owner.name], ["Vehicle", vehicles.find((v) => v.ownerId === owner.id && v.id === person!.vehicleId)?.vehicleNo]] as [string, string | undefined][] : [["Drives too", person!.drives ? "Yes" : "No"]] as [string, string][]),
    ["Sent", dateTime(person!.submittedAt)],
  ];

  const decide = (approve: boolean) => (reason: string) => run(async () => {
    if (vehicle) await reviewVehicle(vehicle, approve, reason, actor, zone);
    else if (item.kind === "LICENCE") await reviewLicence(person!, approve, reason, actor);
    else await reviewPerson(person!, approve, reason, actor, zone);
    const place = approve && needsZone && zone ? { stateId: zone.stateId, districtId: zone.districtId, zoneId: zone.id } : owner;
    logActivity(actor, "KYC", `${approve ? "Approved" : "Rejected"} ${CASE_LABEL[item.kind].toLowerCase()} ${item.title}${approve && needsZone && zone ? ` for ${zone.name}` : ""}${reason ? `: ${reason}` : ""}`, place);
  }, approve ? "Approved." : "Rejected.");

  const why = !allSeen && !elsewhere ? "Check all papers first." : needsZone && !zone ? "Choose the zone first." : "";
  const rejectReason = item.kind === "LICENCE" ? person!.licenceRejectReason : (vehicle || person!).rejectReason;

  return (
    <div className="space-y-5 p-5">
      {item.status === "REJECTED" && <Note tone="rose" title="Rejected">{rejectReason}</Note>}
      {vehicle && duplicateVehicles.has(vehicle.vehicleNo) && <Note tone="rose" title="Same number with another owner">Ask who owns {vehicle.vehicleNo} before you approve.</Note>}
      {expired && <Note tone="rose" title="The licence has expired">It was valid until {person!.licenceExpiry}.</Note>}
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-semibold text-slate-500">{label}</dt>
            <dd className="mt-0.5 break-words text-sm font-bold text-slate-900">{value || "-"}</dd>
          </div>
        ))}
      </dl>
      {papers.length === 0 ? <Note>No papers were sent.</Note> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{papers.map(([name, path]) => <Paper key={path} name={name} path={path} onState={onState} />)}</ul>
      )}
      {item.status === "PENDING_REVIEW" && can(scope?.role, "reviewKyc") && <>
        {!allSeen && (
          <label className="flex items-start gap-3 text-sm font-medium text-slate-600">
            <input type="checkbox" checked={elsewhere} onChange={(e) => setElsewhere(e.target.checked)} className="mt-0.5 h-4 w-4 accent-orange-500" />
            A photo does not open here. I have checked the papers another way.
          </label>
        )}
        {needsZone && (
          <Field label={vehicle ? "Zone of this vehicle" : "Zone of this owner"} hint={zones.length ? "Call the owner and ask where they work." : "Make a zone on the Zones page first."} className="max-w-md">
            <Select value={zoneId} onChange={setZoneId} placeholder="Choose a zone" options={zones.map((z) => ({ label: `${z.name} · ${directory.district.get(z.districtId)?.name || ""}`, value: z.id }))} />
          </Field>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Btn variant="success" icon={Check} disabled={Boolean(why)} onClick={() => setDialog("yes")}>Approve</Btn>
          <Btn variant="softDanger" icon={X} onClick={() => setDialog("no")}>Reject</Btn>
          {why && <span className="text-sm font-medium text-slate-500">{why}</span>}
        </div>
      </>}
      {dialog === "yes" && <ConfirmDialog title={`Approve this ${CASE_LABEL[item.kind].toLowerCase()}?`} confirm="Approve" onClose={() => setDialog("")} onConfirm={decide(true)}
        text={<><b>{item.title}</b>{needsZone && zone && <> will work in <b>{zone.name}</b></>}. You have checked the details against the papers.</>} />}
      {dialog === "no" && <ConfirmDialog title={`Reject this ${CASE_LABEL[item.kind].toLowerCase()}?`} confirm="Reject" danger reasons={vehicle ? REASONS.vehicle : REASONS.person} onClose={() => setDialog("")} onConfirm={decide(false)}
        text="The owner sees this reason in the driver app and can send the papers again." />}
    </div>
  );
}
