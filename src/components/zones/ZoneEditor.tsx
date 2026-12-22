import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { Btn, Field, inputClass, Modal, Note, Pill, SearchBox, Select } from "@/components/common/ui";
import { errorText } from "@/components/common/run";
import { useLive, useMyDistricts, type LiveShop } from "@/context/DataContext";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { logActivity } from "@/services/activity.service";
import { districtsOfPincode, PINCODE, pinOrders, saveZone, subscribeToPincodeDirectory, territoryOfZone } from "@/services/territory.service";
import type { PincodeDirectory, ZoneItem } from "@/types/territory";
import { toast } from "sonner";

export default function ZoneEditor({ zone, districtId: startDistrict, onClose }: { zone?: ZoneItem; districtId: string; onClose: () => void }) {
  const { actor, directory, orders, shops, scope } = useLive();
  const districts = useMyDistricts();
  const [name, setName] = useState(zone?.name || "");
  const [districtId, setDistrictId] = useState(zone?.districtId || startDistrict);
  const [pins, setPins] = useState<string[]>(zone?.pincodes || []);
  const [typed, setTyped] = useState("");
  const [find, setFind] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [post, setPost] = useState<PincodeDirectory | null>(null);
  const district = directory.district.get(districtId);
  const stateId = district?.stateId || "";
  useEffect(() => (stateId ? subscribeToPincodeDirectory(stateId, setPost) : undefined), [stateId]);

  const entry = new Map((post?.stateId === stateId ? post.entries : []).map((e) => [e.pincode, e]));
  const mapped = (pin: string) => { const e = entry.get(pin); return e && post ? districtsOfPincode(e, post.districtMap) : []; };
  const byPin = useMemo(() => {
    const map = new Map<string, LiveShop[]>();
    for (const s of shops) if (s.pincode) map.set(s.pincode, [...(map.get(s.pincode) || []), s]);
    return map;
  }, [shops]);

  // Offered: the official pincodes of the district, and those its shops signed up with
  const offers = [...new Set([
    ...[...entry.keys()].filter((p) => mapped(p).includes(districtId)),
    ...shops.filter((s) => s.pincode && s.territory.districtId === districtId).map((s) => s.pincode),
  ])].filter((p) => !pins.includes(p)).sort((a, b) => Number(directory.zoneByPincode.has(a)) - Number(directory.zoneByPincode.has(b)) || a.localeCompare(b));
  const q = find.trim().toLowerCase();
  const shown = offers.filter((p) => !q || p.includes(q) || entry.get(p)?.areas.some((a) => a.toLowerCase().includes(q)));

  const add = (list: string[]) => setPins((old) => [...new Set([...old, ...list])].sort());
  const addTyped = () => {
    const parts = typed.split(/[\s,;]+/).filter(Boolean), bad = parts.filter((p) => !PINCODE.test(p));
    add(parts.filter((p) => PINCODE.test(p)));
    setTyped(bad.join(", "));
    setError(bad.length ? `Not a 6-digit pincode: ${bad.join(", ")}` : "");
  };

  // ── What the change does ──
  const added = pins.filter((p) => !zone?.pincodes.includes(p)), removed = (zone?.pincodes || []).filter((p) => !pins.includes(p));
  const taken = added.flatMap((p) => { const z = directory.zoneByPincode.get(p); return z && z.id !== zone?.id ? [{ pin: p, zone: z }] : []; });
  const automatic = (list: string[]) => list.flatMap((p) => byPin.get(p) || []).filter((s) => s.source !== "MANUAL");
  const come = automatic(added), leave = automatic(removed);
  const moved = come.filter((s) => s.territory.districtId && s.territory.districtId !== districtId);
  const crosses = taken.filter((t) => t.zone.districtId !== districtId);
  const outside = pins.filter((p) => mapped(p).length > 0 && !mapped(p).includes(districtId));
  const shared = pins.filter((p) => mapped(p).length > 1 && mapped(p).includes(districtId));
  const unknown = entry.size > 0 ? pins.filter((p) => !entry.has(p)) : [];
  const mayCross = can(scope?.role, "movePincodeAcrossDistricts");
  const nameTaken = directory.zones.some((z) => z.id !== zone?.id && z.districtId === districtId && z.name.trim().toLowerCase() === name.trim().toLowerCase());

  const save = async () => {
    if (typed.trim()) return setError("Add the typed pincodes first, or clear them.");
    if (!district) return setError("Choose a district.");
    if (nameTaken) return setError("This district already has a zone with this name.");
    setBusy(true);
    setError("");
    try {
      const affected = new Set([...come, ...leave].map((s) => s.uid));
      await pinOrders(orders.filter((o) => affected.has(o.uid) && !o.pinned && o.territory.zoneId).map((o) => ({ path: o.path, territory: o.territory })));
      const id = await saveZone({ id: zone?.id || "", name, district, pincodes: pins, mayCrossDistricts: mayCross }, actor);
      const changes = [zone && zone.name !== name.trim() ? `renamed from ${zone.name}` : "", added.length ? `added ${added.join(", ")}` : "", removed.length ? `removed ${removed.join(", ")}` : ""].filter(Boolean).join("; ");
      logActivity(actor, "ZONE", `${zone ? "Changed" : "Made"} ${name.trim()} in ${district.name}${changes ? `: ${changes}` : ""}`, zone ? territoryOfZone(zone) : { stateId: district.stateId, districtId, zoneId: id });
      toast.success(`${name.trim()} saved.`);
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal wide title={zone ? "Change Zone" : "New Zone"} subtitle={district ? `${district.name}, ${district.stateName}` : undefined} onClose={onClose} busy={busy}
      footer={<><Btn onClick={onClose} disabled={busy}>Cancel</Btn><Btn variant="primary" onClick={save} busy={busy} disabled={!name.trim() || !district || (crosses.length > 0 && !mayCross)}>Save zone</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Zone name"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Zone 1 Charminar" className={inputClass} /></Field>
        <Field label="District"><Select value={districtId} onChange={setDistrictId} disabled={Boolean(zone) || districts.length === 1} placeholder="Choose a district" options={districts.map((d) => ({ label: d.name, value: d.id }))} /></Field>
      </div>

      <div>
        <p className="mb-2 px-1 text-xs font-semibold text-slate-500">Pincodes in this zone ({pins.length})</p>
        <ul className="stylish-scrollbar flex max-h-36 min-h-12 flex-wrap gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-2.5">
          {pins.length === 0 && <li className="px-1.5 py-1 text-sm font-medium text-slate-400">No pincodes yet</li>}
          {pins.map((p) => (
            <li key={p}>
              <button type="button" onClick={() => setPins(pins.filter((x) => x !== p))} aria-label={`Remove ${p}`} title={entry.get(p)?.areas.join(", ")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-sm font-bold text-orange-700 tabular-nums hover:border-rose-300 hover:text-rose-600">
                {p}{byPin.has(p) && <span className="text-xs font-medium text-slate-500">{byPin.get(p)!.length} shops</span>}<X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex gap-2">
        <input value={typed} aria-label="Type or paste pincodes" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTyped(); } }}
          placeholder="Type or paste pincodes: 500001, 500002" className={inputClass} />
        <Btn icon={Plus} onClick={addTyped} disabled={!typed.trim()}>Add</Btn>
      </div>

      {district && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="px-1 text-xs font-semibold text-slate-500">{entry.size > 0 ? `Pincodes of ${district.name}` : "Pincodes of shops here"} ({offers.length})</p>
            {q && shown.length > 0 && <button type="button" onClick={() => add(shown)} className="text-xs font-bold text-orange-600 hover:underline">Add all {shown.length}</button>}
          </div>
          {offers.length > 8 && <SearchBox value={find} onChange={setFind} placeholder="Find a pincode or area" />}
          {offers.length === 0 && <p className="px-1 text-sm font-medium text-slate-400">{entry.size > 0 ? "All are chosen." : "The India Post list is not imported yet. Type the pincodes above."}</p>}
          <ul className="stylish-scrollbar grid max-h-52 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {shown.slice(0, 200).map((p) => {
              const owner = directory.zoneByPincode.get(p);
              return (
                <li key={p}>
                  <button type="button" onClick={() => add([p])} className={cn("flex w-full items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-left hover:border-orange-300", owner && "bg-slate-50")}>
                    <span className="text-sm font-black text-slate-900 tabular-nums">{p}</span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-500">{entry.get(p)?.areas.join(", ") || `${byPin.get(p)?.length || 0} shops`}</span>
                    {owner ? <Pill>{owner.name}</Pill> : mapped(p).length > 1 && <Pill tone="amber">2 districts</Pill>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(come.length > 0 || leave.length > 0 || taken.length > 0 || shared.length > 0 || outside.length > 0 || unknown.length > 0) && (
        <Note tone={crosses.length > 0 && !mayCross ? "rose" : "amber"} title="Before you save">
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {come.length > 0 && <li>{come.length} shop{come.length > 1 ? "s" : ""} will come into this zone.</li>}
            {leave.length > 0 && <li>{leave.length} shop{leave.length > 1 ? "s" : ""} will have no zone.</li>}
            {taken.length > 0 && <li>Taken from another zone: {taken.map((t) => `${t.pin} (${t.zone.name}, ${t.zone.districtName})`).join(", ")}.</li>}
            {crosses.length > 0 && !mayCross && <li>Only a State or Super Admin can move a pincode to another district.</li>}
            {moved.length > 0 && <li>{moved.length} of these shops signed up in another district. Their bills keep that district's rate for now.</li>}
            {shared.length > 0 && <li>India Post lists these in two districts, so check that they belong here: {shared.join(", ")}.</li>}
            {outside.length > 0 && <li>India Post lists these in another district: {outside.join(", ")}.</li>}
            {unknown.length > 0 && <li>Not in the India Post list: {unknown.join(", ")}.</li>}
            {(come.length > 0 || leave.length > 0) && <li>Orders already placed keep their present zone.</li>}
          </ul>
        </Note>
      )}
      {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
    </Modal>
  );
}
