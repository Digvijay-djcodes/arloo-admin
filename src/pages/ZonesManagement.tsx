import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Pencil, Plus, Store, Trash2, Users } from "lucide-react";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Btn, Filters, Modal, Note, Page, Panel, Pill, SearchBox, Select, StatCard, Tabs, TwoLine } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { ALL } from "@/components/common/useOrderFilters";
import DistrictList from "@/components/zones/DistrictList";
import PincodeImport from "@/components/zones/PincodeImport";
import ZoneEditor from "@/components/zones/ZoneEditor";
import { useLive, useMyDistricts, useMyZones } from "@/context/DataContext";
import { isOpen } from "@/lib/orders";
import { can } from "@/lib/permissions";
import { logActivity } from "@/services/activity.service";
import { subscribeToAdmins, type AdminRecord } from "@/services/admins.service";
import { deleteZone, territoryOfZone } from "@/services/territory.service";
import type { ZoneItem } from "@/types/territory";

export default function ZonesManagement() {
  const navigate = useNavigate();
  const { directory, scope, shops, orders, partners } = useLive();
  const zones = useMyZones();
  const districts = useMyDistricts();
  const [tab, setTab] = useState("ZONES");
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState(ALL);
  const [placeState, setPlaceState] = useState(ALL);
  const [editing, setEditing] = useState<ZoneItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<ZoneItem | null>(null);
  const [admins, setAdmins] = useState<AdminRecord[] | null>(null);
  const [stateId, setStateId] = useState("");
  useEffect(() => subscribeToAdmins(setAdmins), []);

  const use = useMemo(() => new Map(zones.map((z) => [z.id, {
    shops: shops.filter((s) => s.territory.zoneId === z.id).length,
    open: orders.filter((o) => o.territory.zoneId === z.id && isOpen(o)).length,
    partners: partners.filter((p) => p.zoneId === z.id).length,
    admins: (admins || []).filter((a) => a.role === "ZONE_ADMIN" && a.zoneId === z.id),
  }])), [zones, shops, orders, partners, admins]);

  const noZone = shops.filter((s) => !s.territory.zoneId).length;
  const q = search.trim().toLowerCase();
  // More than one state only for those above a state (the Super Admin)
  const myStates = directory.states.filter((s) => districts.some((d) => d.stateId === s.id)).sort((a, b) => a.name.localeCompare(b.name));
  const stateDistricts = placeState === ALL ? districts : districts.filter((d) => d.stateId === placeState);
  const rows = zones.filter((z) => (placeState === ALL || z.stateId === placeState) && (district === ALL || z.districtId === district) && (!q || `${z.name} ${z.districtName} ${z.pincodes.join(" ")}`.toLowerCase().includes(q)));
  // The state with most shops comes first
  const busiest = [...directory.states].filter((s) => s.isActive).sort((a, b) => shops.filter((s) => s.territory.stateId === b.id).length - shops.filter((s) => s.territory.stateId === a.id).length)[0];
  const chosenState = stateId || busiest?.id || "";

  const columns: Column<ZoneItem>[] = [
    { header: "Zone", width: "21%", cell: (z) => <TwoLine main={z.name} sub={z.districtName} /> },
    { header: "Pincodes", width: "25%", cell: (z) => (z.pincodes.length ? <span title={z.pincodes.join(", ")}><TwoLine main={`${z.pincodes.length} pincodes`} sub={z.pincodes.join(", ")} /></span> : <Pill tone="amber">No pincodes</Pill>) },
    { header: "Shops", width: "9%", align: "right", cell: (z) => use.get(z.id)!.shops },
    { header: "Open orders", width: "11%", align: "right", cell: (z) => use.get(z.id)!.open },
    { header: "Zone Admin", width: "18%", cell: (z) => use.get(z.id)!.admins.filter((a) => a.isActive).map((a) => a.employeeName).join(", ") || <Pill>None</Pill> },
    {
      header: "Action", width: "17%", align: "right", phone: "corner",
      cell: (z) => <span className="inline-flex gap-1.5"><Btn size="sm" icon={Pencil} onClick={() => setEditing(z)}>Change</Btn><Btn size="sm" variant="softDanger" icon={Trash2} aria-label={`Delete ${z.name}`} onClick={() => setDeleting(z)} /></span>,
    },
  ];
  const usage = deleting ? use.get(deleting.id) : undefined;

  return (
    <Page title="Zones" subtitle="A zone is a group of pincodes in one district. Shops and their orders follow the pincode."
      actions={tab === "ZONES" && <Btn variant="primary" icon={Plus} onClick={() => setEditing("new")} disabled={districts.length === 0}>New zone</Btn>}>
      {can(scope?.role, "manageTerritoryData") && <Tabs value={tab} onChange={setTab} options={[{ label: "Zones", value: "ZONES" }, { label: "States and districts", value: "DISTRICTS" }, { label: "Pincode list", value: "PINCODES" }]} />}
      {tab === "DISTRICTS" && <DistrictList stateId={chosenState} onState={setStateId} />}
      {tab === "PINCODES" && <PincodeImport stateId={chosenState} onState={setStateId} />}
      {tab === "ZONES" && <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard label="Zones" value={zones.length} hint={`${zones.reduce((n, z) => n + z.pincodes.length, 0)} pincodes`} icon={MapPin} tone="orange" />
          <StatCard label="Shops without zone" value={noZone} hint={noZone ? "click to see them" : "all shops have a zone"} icon={Store} tone={noZone ? "amber" : "green"} onClick={noZone ? () => navigate("/shops?zone=NONE") : undefined} />
          <StatCard label="Zones without admin" value={admins ? zones.filter((z) => !use.get(z.id)!.admins.some((a) => a.isActive)).length : "-"} hint="the admin above handles them" icon={Users} tone="blue" />
        </div>
        <Filters active={Boolean(q) || district !== ALL || placeState !== ALL} onClear={() => { setSearch(""); setDistrict(ALL); setPlaceState(ALL); }}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search zone or pincode" />
          {myStates.length > 1 && <Select label="State" value={placeState} onChange={(v) => { setPlaceState(v); setDistrict(ALL); }} className="sm:w-56" options={[{ label: "All states", value: ALL }, ...myStates.map((s) => ({ label: s.name, value: s.id }))]} />}
          {stateDistricts.length > 1 && <Select label="District" value={district} onChange={setDistrict} className="sm:w-56" options={[{ label: "All districts", value: ALL }, ...stateDistricts.map((d) => ({ label: d.name, value: d.id }))]} />}
        </Filters>
        <Panel title="Zones" count={rows.length}>
          <DataTable columns={columns} rows={rows} rowKey={(z) => z.id} empty="No zones yet" emptyHint="Make the first one with New zone." resetKey={`${q}|${district}`} />
        </Panel>
      </>}
      {editing && <ZoneEditor zone={editing === "new" ? undefined : editing} districtId={district !== ALL ? district : districts.length === 1 ? districts[0].id : ""} onClose={() => setEditing(null)} />}
      {deleting && usage && <DeleteZone zone={deleting} known={admins !== null} usage={{ ...usage, admins: usage.admins.length }} onClose={() => setDeleting(null)} />}
    </Page>
  );
}

function DeleteZone({ zone, usage, known, onClose }: { zone: ZoneItem; known: boolean; usage: { shops: number; open: number; partners: number; admins: number }; onClose: () => void }) {
  const { actor } = useLive();
  const [busy, setBusy] = useState(false);
  const left = [
    usage.shops && `${usage.shops} shops: move their pincodes to another zone`, usage.open && `${usage.open} open orders: finish them`,
    usage.partners && `${usage.partners} delivery partners: give them another zone`, usage.admins && `${usage.admins} zone admins: give them another area`,
  ].filter(Boolean) as string[];
  const remove = async () => {
    setBusy(true);
    const ok = await run(async () => { await deleteZone(zone); logActivity(actor, "ZONE", `Deleted ${zone.name} in ${zone.districtName} (${zone.pincodes.join(", ") || "no pincodes"})`, territoryOfZone(zone)); }, `${zone.name} deleted.`);
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Modal title={`Delete ${zone.name}?`} subtitle={zone.districtName} onClose={onClose} busy={busy}
      footer={<><Btn onClick={onClose} disabled={busy}>Go back</Btn><Btn variant="danger" onClick={remove} busy={busy} disabled={left.length > 0 || !known}>Delete zone</Btn></>}>
      {left.length > 0 ? <Note tone="rose" title="This zone is still in use"><ul className="mt-1 list-disc space-y-1 pl-4">{left.map((l) => <li key={l}>{l}</li>)}</ul></Note>
        : <p className="text-sm font-medium text-slate-600">Its {zone.pincodes.length} pincodes will be free for other zones. Past orders keep their place in the reports of the district.</p>}
    </Modal>
  );
}
