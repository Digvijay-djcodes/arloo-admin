import { useState } from "react";
import { Eye, EyeOff, Plus } from "lucide-react";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Btn, Field, inputClass, Modal, Panel, Pill, Select } from "@/components/common/ui";
import { errorText, run } from "@/components/common/run";
import { useLive } from "@/context/DataContext";
import { logActivity } from "@/services/activity.service";
import { addDistrict, setPlaceActive } from "@/services/territory.service";
import type { DistrictItem, StateItem } from "@/types/territory";

/** Super Admin: which states and districts are in use. */
export default function DistrictList({ stateId, onState }: { stateId: string; onState: (id: string) => void }) {
  const { directory, shops, actor } = useLive();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState("");
  const state = directory.state.get(stateId);
  const rows = directory.districts.filter((d) => d.stateId === stateId);
  const zonesIn = (id: string) => directory.zones.filter((z) => z.districtId === id).length;
  const shopsIn = (id: string) => shops.filter((s) => s.territory.districtId === id).length;

  const toggle = async (kind: "states" | "districts", item: StateItem | DistrictItem) => {
    setBusy(item.id);
    await run(async () => {
      await setPlaceActive(kind, item, !item.isActive);
      logActivity(actor, "TERRITORY", `${item.isActive ? "Hid" : "Showed"} ${item.name}`, { stateId: kind === "states" ? item.id : stateId, districtId: kind === "districts" ? item.id : "", zoneId: "" });
    }, `${item.name} is ${item.isActive ? "hidden" : "in use"}.`);
    setBusy("");
  };

  const columns: Column<DistrictItem>[] = [
    { header: "District", width: "30%", cell: (d) => <span className="font-bold text-slate-900">{d.name}</span> },
    { header: "Code", width: "11%", cell: (d) => d.code || d.id },
    { header: "Zones", width: "11%", align: "right", cell: (d) => zonesIn(d.id) },
    { header: "Shops", width: "11%", align: "right", cell: (d) => shopsIn(d.id) },
    { header: "Status", width: "20%", phone: "corner", cell: (d) => (!d.isActive ? <Pill>Hidden</Pill> : d.hasRate ? <Pill tone="green">In use</Pill> : <Pill tone="amber">No rate yet</Pill>) },
    {
      header: "Action", width: "17%", align: "right",
      cell: (d) => {
        const used = d.isActive && (zonesIn(d.id) > 0 || shopsIn(d.id) > 0);
        return <Btn size="sm" icon={d.isActive ? EyeOff : Eye} busy={busy === d.id} disabled={used} title={used ? "It has zones or shops" : undefined} onClick={() => toggle("districts", d)}>{d.isActive ? "Hide" : "Show"}</Btn>;
      },
    },
  ];
  return (
    <Panel title="Districts" count={rows.length} actions={<>
      <Select label="State" value={stateId} onChange={onState} className="w-52" options={directory.states.map((s) => ({ label: s.isActive ? s.name : `${s.name} (hidden)`, value: s.id }))} />
      {state && <Btn icon={state.isActive ? EyeOff : Eye} busy={busy === state.id} disabled={state.isActive && shops.some((s) => s.territory.stateId === state.id)} title={state.isActive ? "Only a state without shops can be hidden" : undefined} onClick={() => toggle("states", state)}>{state.isActive ? "Hide state" : "Show state"}</Btn>}
      <Btn variant="primary" icon={Plus} disabled={!state} onClick={() => setAdding(true)}>Add district</Btn>
    </>}>
      <DataTable columns={columns} rows={rows} rowKey={(d) => d.id} empty="No districts" resetKey={stateId} pageSize={15} />
      {adding && state && <AddDistrict state={state} onClose={() => setAdding(false)} />}
    </Panel>
  );
}

function AddDistrict({ state, onClose }: { state: StateItem; onClose: () => void }) {
  const { directory, actor } = useLive();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await addDistrict(directory, state, name, code, actor);
      logActivity(actor, "TERRITORY", `Added the district ${name.trim()} (${code})`, { stateId: state.id, districtId: `${state.id}${code}`, zoneId: "" });
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };
  return (
    <Modal title="Add District" subtitle={state.name} onClose={onClose} busy={busy}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></Field>
        <Field label="Code (2 digits)" hint="The shop app needs the same name and code before shops can choose this district."><input value={code} maxLength={2} inputMode="numeric" onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={inputClass} /></Field>
        {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
        <div className="flex justify-end gap-3"><Btn onClick={onClose} disabled={busy}>Cancel</Btn><Btn type="submit" variant="primary" busy={busy}>Add</Btn></div>
      </form>
    </Modal>
  );
}
