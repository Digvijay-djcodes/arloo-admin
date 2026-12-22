import { useEffect, useState } from "react";
import { Upload } from "lucide-react";
import DataTable from "@/components/common/DataTable";
import { Btn, Field, inputClass, Note, Panel, Pill, Select } from "@/components/common/ui";
import { errorText, run } from "@/components/common/run";
import { useLive } from "@/context/DataContext";
import { dateTime, dayLabel, todayKey } from "@/lib/format";
import { logActivity } from "@/services/activity.service";
import { nameKey, parsePincodeCsv, savePincodeDirectory, subscribeToPincodeDirectory } from "@/services/territory.service";
import type { PincodeDirectory, PincodeEntry } from "@/types/territory";

const SOURCE = "India Post, All India Pincode Directory (data.gov.in)";

/** Super Admin: the official pincode list, kept in the database with its source and date. */
export default function PincodeImport({ stateId, onState }: { stateId: string; onState: (id: string) => void }) {
  const { directory, actor } = useLive();
  const [saved, setSaved] = useState<PincodeDirectory | null>(null);
  const [draft, setDraft] = useState<{ stateId: string; entries: PincodeEntry[]; map: Record<string, string>; fromFile: boolean } | null>(null);
  const [date, setDate] = useState(todayKey());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => (stateId ? subscribeToPincodeDirectory(stateId, setSaved) : undefined), [stateId]);

  const state = directory.state.get(stateId);
  const districts = directory.districts.filter((d) => d.stateId === stateId && d.isActive);
  const current = saved?.stateId === stateId ? saved : null;
  const work = draft?.stateId === stateId ? draft : null;
  const entries = work?.entries || current?.entries || [], map = work?.map || current?.districtMap || {};
  const names = [...new Set(entries.flatMap((e) => e.districts))].sort();
  const open = names.filter((n) => !map[n]);

  const read = async (file: File | undefined) => {
    if (!file || !state) return;
    setError("");
    setBusy(true);
    try {
      const found = parsePincodeCsv(await file.text(), state.name);
      if (found.length === 0) throw new Error(`The file has no pincodes of ${state.name}.`);
      // Only equal names are matched here. The rest is for the Super Admin to decide.
      const next: Record<string, string> = {};
      for (const n of new Set(found.flatMap((e) => e.districts))) {
        const same = districts.find((d) => nameKey(d.name) === nameKey(n));
        const before = current?.districtMap[n];
        if (same || (before && directory.district.has(before))) next[n] = same?.id || before!;
      }
      setDraft({ stateId, entries: found, map: next, fromFile: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!state || !work) return;
    const next: PincodeDirectory = {
      stateId, source: SOURCE, sourceDate: work.fromFile ? date : current!.sourceDate, importedAt: Date.now(), importedByName: actor.name, districtMap: work.map, entries: work.entries,
    };
    if (JSON.stringify(next).length > 950_000) return setError("This state's list is too large for one record.");
    setBusy(true);
    const ok = await run(async () => {
      await savePincodeDirectory(next);
      logActivity(actor, "TERRITORY", `Saved the pincode list of ${state.name}: ${next.entries.length} pincodes`, { stateId, districtId: "", zoneId: "" });
    }, "Pincode list saved.");
    setBusy(false);
    if (ok) setDraft(null);
  };

  return (
    <div className="space-y-5">
      <Panel title="Official pincode list" actions={<Select label="State" value={stateId} onChange={onState} className="w-56" options={directory.states.filter((s) => s.isActive).map((s) => ({ label: s.name, value: s.id }))} />}>
        <div className="space-y-4 p-5">
          {current ? (
            <p className="text-sm font-medium text-slate-600"><b className="text-slate-900">{current.entries.length} pincodes</b> of {state?.name}. {current.source}, file of {dayLabel(current.sourceDate)}. Saved {dateTime(current.importedAt)} by {current.importedByName}.</p>
          ) : <Note title={`No list for ${state?.name || "this state"} yet`}>Zones can still be made by typing pincodes.</Note>}
          <p className="text-sm font-medium text-slate-600">Download "All India Pincode Directory" as CSV from <a className="font-bold text-orange-600 hover:underline" href="https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month" target="_blank" rel="noreferrer">data.gov.in</a> and choose the file here. Only the pincodes of {state?.name} are kept.</p>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Date of the file" className="w-48"><input type="date" max={todayKey()} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} /></Field>
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 focus-within:ring-2 focus-within:ring-orange-500 hover:border-orange-300 hover:text-orange-600">
              <Upload className="h-4 w-4" /> Choose CSV file
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {work && <><Btn variant="primary" busy={busy} onClick={save}>Save list</Btn><Btn onClick={() => setDraft(null)} disabled={busy}>Undo</Btn></>}
          </div>
          {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
        </div>
      </Panel>
      {names.length > 0 && (
        <Panel title="District names" count={names.length} actions={open.length > 0 ? <Pill tone="amber">{open.length} to match</Pill> : <Pill tone="green">All matched</Pill>}>
          <p className="px-5 pt-4 text-sm font-medium text-slate-500">India Post writes some names differently. Choose our district for each one.</p>
          <DataTable rows={[...open, ...names.filter((n) => map[n])]} rowKey={(n) => n} empty="" pageSize={40} columns={[
            { header: "India Post name", width: "35%", cell: (n) => <span className="font-bold text-slate-900">{n}</span> },
            { header: "Pincodes", width: "20%", align: "right", cell: (n) => entries.filter((e) => e.districts.includes(n)).length },
            { header: "Our district", width: "45%", cell: (n) => map[n] ? directory.district.get(map[n])?.name || "-" : <Pill tone="amber">Not matched</Pill> },
          ]} />
          <div className="grid gap-4 border-t border-slate-100 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {names.map((n) => (
              <Field key={n} label={n}>
                <Select value={map[n] || ""} placeholder="Choose our district" options={districts.map((d) => ({ label: d.name, value: d.id }))}
                  onChange={(v) => setDraft({ stateId, entries, map: { ...map, [n]: v }, fromFile: work?.fromFile || false })} />
              </Field>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
