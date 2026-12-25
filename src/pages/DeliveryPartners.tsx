import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IndianRupee, Pencil, Power, Truck, UserCheck, UserMinus, UserPlus, Users } from "lucide-react";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Btn, Filters, Page, Panel, Pill, SearchBox, StatCard, Tabs, TwoLine } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { usePlaceFilter } from "@/components/common/useOrderFilters";
import CommissionDialog from "@/components/fleet/CommissionDialog";
import PartnerForm from "@/components/orders/PartnerForm";
import { useLive } from "@/context/DataContext";
import { vehicleReady } from "@/lib/fleet";
import { can } from "@/lib/permissions";
import { groupBy } from "@/lib/stats";
import { logActivity } from "@/services/activity.service";
import { updateDeliveryPartner, type DeliveryPartner } from "@/services/delivery.service";

type State = "FREE" | "ASSIGNED" | "ROAD" | "OFF";
const TABS = [{ value: "ALL", label: "All" }, { value: "FREE", label: "Free" }, { value: "ASSIGNED", label: "Order given" }, { value: "ROAD", label: "On the way" }, { value: "OFF", label: "Off duty" }];

export default function DeliveryPartners() {
  const { partners, orders, directory, actor, drivers, vehicles, scope } = useLive();
  const manages = can(scope?.role, "managePartners");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("ALL");
  const [form, setForm] = useState<DeliveryPartner | "new" | null>(null);
  const [busy, setBusy] = useState("");
  const [commission, setCommission] = useState(false);
  const navigate = useNavigate();
  const fleetOf = (p: DeliveryPartner) => vehicles.filter((v) => v.ownerId === p.id && v.status === "VERIFIED");
  const numbers = (p: DeliveryPartner) => fleetOf(p).map((v) => v.vehicleNo).join(", ") || p.vehicleNumber || "";
  const place = usePlaceFilter();

  // What a partner is doing comes from the orders, not from a field that can be out of date
  const work = useMemo(() => groupBy(orders.filter((o) => o.deliveryPartnerId && (o.status === "ASSIGNED" || o.status === "OUT_FOR_DELIVERY")), (o) => o.deliveryPartnerId!), [orders]);
  const doneBy = useMemo(() => groupBy(orders.filter((o) => o.status === "DELIVERED" && o.deliveryPartnerId), (o) => o.deliveryPartnerId!), [orders]);
  const jobs = (p: DeliveryPartner) => work.get(p.id) || [];
  const stateOf = (p: DeliveryPartner): State => {
    if (jobs(p).some((o) => o.status === "OUT_FOR_DELIVERY")) return "ROAD";
    if (jobs(p).length > 0) return "ASSIGNED";
    return p.active ? "FREE" : "OFF";
  };
  const count = (s: string) => partners.filter((p) => s === "ALL" || stateOf(p) === s).length;
  const q = search.trim().toLowerCase();
  const rows = partners
    .filter((p) => place.matches(p) && (tab === "ALL" || stateOf(p) === tab) && (!q || `${p.name} ${p.phone} ${p.vehicleNumber} ${numbers(p)}`.toLowerCase().includes(q)))
    .sort((a, b) => jobs(b).length - jobs(a).length || Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));

  const toggle = async (p: DeliveryPartner) => {
    setBusy(p.id);
    await run(async () => {
      await updateDeliveryPartner(p.id, { active: !p.active });
      logActivity(actor, "PARTNER", `${p.name} is now ${p.active ? "off duty" : "on duty"}`, p);
    }, `${p.name} is ${p.active ? "off duty" : "on duty"}.`);
    setBusy("");
  };

  const columns: Column<DeliveryPartner>[] = [
    { header: "Partner", width: "21%", cell: (p) => <TwoLine main={p.name} sub={p.phone && <a href={`tel:${p.phone}`} className="hover:text-orange-600">{p.phone}</a>} /> },
    { header: "Vehicle", width: "14%", cell: (p) => { const n = fleetOf(p).length; return n > 0 ? <TwoLine main={n === 1 ? numbers(p) : `${n} vehicles`} sub={`${fleetOf(p).filter((v) => vehicleReady(v, drivers)).length} ready`} /> : p.vehicleNumber || "-"; } },
    { header: "Works in", width: "18%", cell: (p) => <TwoLine main={directory.zone.get(p.zoneId)?.name || (p.districtId ? "Whole district" : <Pill tone="amber">No area</Pill>)} sub={directory.district.get(p.districtId)?.name} /> },
    {
      header: "Now", width: "18%", phone: "corner",
      cell: (p) => {
        const s = stateOf(p), n = jobs(p).length;
        return s === "ROAD" ? <Pill tone="blue">On the way · {n}</Pill> : s === "ASSIGNED" ? <Pill tone="amber">Order given · {n}</Pill> : s === "FREE" ? <Pill tone="green">Free</Pill> : <Pill>Off duty</Pill>;
      },
    },
    { header: "Delivered", width: "10%", align: "right", cell: (p) => doneBy.get(p.id)?.length || 0 },
    {
      header: "Action", width: "19%", align: "right",
      cell: (p) => (!manages ? "-" :
        <span className="inline-flex gap-2" onClick={(e) => e.stopPropagation()}>
          <Btn size="sm" aria-label={`Edit ${p.name}`} icon={Pencil} onClick={() => setForm(p)} />
          <Btn size="sm" icon={Power} busy={busy === p.id} disabled={p.active && jobs(p).length > 0} title={p.active && jobs(p).length > 0 ? "Has an open order" : undefined} onClick={() => toggle(p)}>{p.active ? "Off duty" : "On duty"}</Btn>
        </span>
      ),
    },
  ];

  return (
    <Page title="Delivery Partners" subtitle="Who is free, who is delivering, and where they work."
      actions={<>
        {scope?.role === "SUPER_ADMIN" && <Btn icon={IndianRupee} onClick={() => setCommission(true)}>Commission</Btn>}
        {manages && <Btn variant="primary" icon={UserPlus} onClick={() => setForm("new")}>Add partner</Btn>}
      </>}>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Partners" value={count("ALL")} hint="in your area" icon={Users} tone="blue" />
        <StatCard label="Free" value={count("FREE")} hint="can take an order" icon={UserCheck} tone="green" onClick={() => setTab("FREE")} />
        <StatCard label="Busy" value={count("ASSIGNED") + count("ROAD")} hint={`${count("ROAD")} on the way`} icon={Truck} tone="orange" />
        <StatCard label="Off duty" value={count("OFF")} hint="not available" icon={UserMinus} tone="slate" onClick={() => setTab("OFF")} />
      </div>
      <Filters active={Boolean(q) || place.active} onClear={() => { setSearch(""); place.clear(); }}>
        <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone or vehicle" className="sm:min-w-64" />
        {place.controls}
      </Filters>
      <Tabs value={tab} onChange={setTab} options={TABS.map((t) => ({ value: t.value, label: `${t.label} (${count(t.value)})` }))} />
      <Panel title="Partners" count={rows.length}>
        <DataTable columns={columns} rows={rows} rowKey={(p) => p.id} onRowClick={(p) => navigate(`/delivery-partners/${p.id}`)} empty="No partners here" resetKey={`${q}|${tab}|${place.key}`} />
      </Panel>
      {commission && <CommissionDialog onClose={() => setCommission(false)} />}
      {form && <PartnerForm partner={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
    </Page>
  );
}
