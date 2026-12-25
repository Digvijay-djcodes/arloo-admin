import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Btn, Empty, Field, inputClass, Modal, Note, Pill, SearchBox, Select } from "@/components/common/ui";
import PartnerForm from "@/components/orders/PartnerForm";
import { useLive, type GeoPoint, type LiveOrder } from "@/context/DataContext";
import { vehicleReady } from "@/lib/fleet";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { DeliveryPartner } from "@/services/delivery.service";
import type { Vehicle } from "@/services/drivers.service";
import type { AssignedDriver } from "@/services/orders.service";

/** Straight-line distance in km. */
function km(a: GeoPoint, b: GeoPoint): number {
  const r = (d: number) => (d * Math.PI) / 180, R = 6371;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Asks "are you sure", with a reason when one is needed. */
export function ConfirmDialog({ title, text, reasons, confirm, danger, onConfirm, onClose }: {
  title: string; text: React.ReactNode; reasons?: string[]; confirm: string; danger?: boolean;
  onConfirm: (reason: string) => Promise<unknown>; onClose: () => void;
}) {
  const [choice, setChoice] = useState("");
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const reason = choice === "Other" ? other.trim() : choice;

  const go = async () => {
    setBusy(true);
    await onConfirm(reason);
    onClose();
  };
  return (
    <Modal
      title={title} onClose={onClose} busy={busy}
      footer={<>
        <Btn onClick={onClose} disabled={busy}>Go back</Btn>
        <Btn variant={danger ? "danger" : "primary"} busy={busy} disabled={Boolean(reasons) && !reason} onClick={go}>{confirm}</Btn>
      </>}
    >
      <div className="text-sm font-medium text-slate-600">{text}</div>
      {reasons && (
        <Field label="Reason">
          <Select value={choice} onChange={setChoice} placeholder="Choose a reason" options={[...reasons, "Other"].map((r) => ({ label: r, value: r }))} />
        </Field>
      )}
      {choice === "Other" && (
        <Field label="Write the reason"><input autoFocus value={other} onChange={(e) => setOther(e.target.value)} className={inputClass} /></Field>
      )}
    </Modal>
  );
}

/**
 * Owners of the order's zone first, then the nearest ones: the distance from the shop to the zones the owner's
 * vehicles work in (the middle of a zone comes from the GPS of its shops). Owners anywhere in the order's state are
 * offered, also outside the admin's own area. Under each owner on the driver app come their vehicles with the driver
 * of each: the admin picks the driver, and only that driver sees the order. One driver may get several orders.
 */
export function AssignDialog({ order, onAssign, onClose }: {
  order: LiveOrder; onAssign: (partner: DeliveryPartner, driver?: AssignedDriver) => Promise<unknown>; onClose: () => void;
}) {
  const { pool, orders, directory, shopPoint, zoneCenter, scope } = useLive();
  const { partners, vehicles, drivers } = pool;
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [offDuty, setOffDuty] = useState(false);

  /** Open orders per owner, and per driver of the driver app. */
  const load = new Map<string, number>(), driverLoad = new Map<string, number>();
  for (const o of orders) {
    if (o.id === order.id || !o.deliveryPartnerId || (o.status !== "ASSIGNED" && o.status !== "OUT_FOR_DELIVERY")) continue;
    load.set(o.deliveryPartnerId, (load.get(o.deliveryPartnerId) || 0) + 1);
    if (o.assignedDriverId) driverLoad.set(o.assignedDriverId, (driverLoad.get(o.assignedDriverId) || 0) + 1);
  }
  const { zoneId, districtId, stateId } = order.territory;
  const from = shopPoint.get(order.uid) || (zoneId ? zoneCenter.get(zoneId) : undefined);
  const fleetOf = (p: DeliveryPartner) => vehicles.filter((v) => v.ownerId === p.id && v.status === "VERIFIED");
  /** Vehicles of this owner that work in the order's zone; an own zone of a vehicle goes before the owner's. */
  const here = (p: DeliveryPartner) => fleetOf(p).filter((v) => (v.zoneId || p.zoneId) === zoneId);
  const usesApp = (p: DeliveryPartner) => drivers.some((d) => d.id === p.id);
  const driverOf = (v: Vehicle) => drivers.find((d) => d.id === v.driverId);
  /** Vehicles with a checked, active driver: these can take the order. The vehicles of the order's zone first. */
  const ready = (p: DeliveryPartner) => fleetOf(p).filter((v) => vehicleReady(v, drivers))
    .sort((a, b) => Number((b.zoneId || p.zoneId) === zoneId) - Number((a.zoneId || p.zoneId) === zoneId));
  const notReady = (p: DeliveryPartner) => usesApp(p) && ready(p).length === 0;
  /** A driver of this owner with a ready vehicle who is on duty in the app. Partners without the app: always. */
  const onDuty = (p: DeliveryPartner) => !usesApp(p) || ready(p).some((v) => driverOf(v)?.available);
  const zonesOf = (p: DeliveryPartner) => [...new Set([p.zoneId, ...fleetOf(p).map((v) => v.zoneId)].filter(Boolean))];
  /** The nearest of the owner's zones, as km from the shop; null when no zone of theirs has a known place. */
  const near = (p: DeliveryPartner): { km: number; zone: string } | null => {
    if (!from) return null;
    let best: { km: number; zone: string } | null = null;
    for (const id of zonesOf(p)) {
      const c = zoneCenter.get(id);
      if (c) { const d = km(from, c); if (!best || d < best.km) best = { km: d, zone: id }; }
    }
    return best;
  };
  const sameZone = (p: DeliveryPartner) => Boolean(zoneId) && (p.zoneId === zoneId || here(p).length > 0);
  /** 0 same zone, 1 known distance, 2 same district without a known place, 3 farther. */
  const rank = (p: DeliveryPartner) => (sameZone(p) ? 0 : near(p) ? 1 : p.districtId === districtId ? 2 : 3);
  const q = search.trim().toLowerCase();
  const matching = partners.filter((p) => p.active
    && (usesApp(p) || p.id !== order.deliveryPartnerId)
    && (!stateId || !p.stateId || p.stateId === stateId)
    && (!q || `${p.name} ${p.phone} ${p.vehicleNumber} ${fleetOf(p).map((v) => `${v.vehicleNo} ${driverOf(v)?.name || ""}`).join(" ")}`.toLowerCase().includes(q)));
  const hidden = matching.filter((p) => !onDuty(p)).length;
  const list = matching.filter((p) => offDuty || onDuty(p))
    .sort((a, b) => rank(a) - rank(b) || (near(a)?.km ?? 0) - (near(b)?.km ?? 0) || Number(notReady(a)) - Number(notReady(b))
      || (load.get(a.id) || 0) - (load.get(b.id) || 0) || a.name.localeCompare(b.name));
  /** The vehicles to pick from: off-duty drivers only when the admin asks for them; not the driver it has now. */
  const choices = (p: DeliveryPartner) => ready(p).filter((v) => (offDuty || driverOf(v)?.available) && v.driverId !== order.assignedDriverId);

  /** "owner" for a partner without the app, "owner/vehicle" for a driver. */
  const [ownerId, vehicleId] = chosen.split("/");
  const partner = list.find((p) => p.id === ownerId);
  const vehicle = vehicleId ? vehicles.find((v) => v.id === vehicleId) : undefined;
  const person = vehicle ? driverOf(vehicle) : undefined;
  const canAssign = Boolean(partner) && (usesApp(partner!) ? Boolean(person) : true);

  const assign = async () => {
    setBusy(true);
    await onAssign(partner!, person && vehicle ? {
      id: person.id, name: person.name || partner!.name, phone: person.phone, vehicleId: vehicle.id, vehicleNo: vehicle.vehicleNo,
    } : undefined);
    onClose();
  };

  if (adding) return <PartnerForm defaultTerritory={order.territory} onClose={() => setAdding(false)} onSaved={setChosen} />;
  return (
    <Modal
      title={order.deliveryPartnerId ? "Change Driver" : "Assign Driver"} onClose={onClose} busy={busy}
      subtitle={`${order.orderNo} · ${order.shopName}`}
      footer={<>
        {can(scope?.role, "managePartners") && <Btn icon={UserPlus} onClick={() => setAdding(true)} disabled={busy} className="mr-auto">New partner</Btn>}
        <Btn variant="primary" busy={busy} disabled={!canAssign} onClick={assign}>
          {person ? `Assign to ${person.name.split(" ")[0] || "driver"}` : "Assign"}
        </Btn>
      </>}
    >
      {!zoneId && <Note>This order has no zone yet. The nearest owners come first.</Note>}
      {!from && <Note>The shop has no GPS location yet, so the distance is not known: same zone first, then the district.</Note>}
      <p className="text-xs font-medium text-slate-500">Choose the vehicle owner, then the driver who takes this order. A driver can take more than one order.</p>
      <SearchBox value={search} onChange={setSearch} placeholder="Search owner, driver, phone or vehicle" />
      {(hidden > 0 || offDuty) && (
        <button type="button" onClick={() => setOffDuty(!offDuty)} className="text-xs font-bold text-orange-600 hover:underline">
          {offDuty ? "Hide drivers who are off duty" : `Show ${hidden} owner${hidden > 1 ? "s" : ""} whose drivers are off duty`}
        </button>
      )}
      {list.length === 0 ? <Empty title="No driver available" hint="Add a new partner, or ask a driver to go on duty." /> : (
        <ul className="stylish-scrollbar max-h-[26rem] space-y-3 overflow-y-auto pr-1">
          {list.map((p) => {
            const app = usesApp(p), rows = app ? choices(p) : [], open = ownerId === p.id;
            return (
              <li key={p.id} className={cn("rounded-xl border", open ? "border-orange-400 bg-orange-50/40" : "border-slate-200")}>
                <button
                  type="button" aria-pressed={!app && open} aria-expanded={app ? open : undefined}
                  onClick={() => setChosen(app ? (open && !vehicleId ? "" : rows.length === 1 ? `${p.id}/${rows[0].id}` : p.id) : p.id)}
                  className={cn("flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left",
                    !app && open ? "bg-orange-50" : "hover:bg-slate-50")}
                >
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">{app ? "Vehicle owner" : "Delivery partner"}</span>
                    <span className="block truncate text-sm font-bold text-slate-900">{p.name}</span>
                    <span className="block truncate text-xs font-medium text-slate-500">
                      {[p.phone, !app && p.vehicleNumber, directory.zone.get(p.zoneId)?.name || directory.district.get(p.districtId)?.name,
                        app && `${ready(p).length} vehicle${ready(p).length === 1 ? "" : "s"} ready`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {rank(p) === 0 && <Pill tone="green">Same zone</Pill>}
                    {rank(p) === 1 && <Pill tone={p.districtId === districtId ? "blue" : "amber"}>{near(p)!.km < 1 ? "< 1" : Math.round(near(p)!.km)} km · {directory.zone.get(near(p)!.zone)?.name}</Pill>}
                    {rank(p) === 3 && <Pill tone="amber">Other district</Pill>}
                    {!onDuty(p) && <Pill tone="rose">Off duty</Pill>}
                    {notReady(p) && <Pill tone="rose">No vehicle ready</Pill>}
                    {load.has(p.id) && <Pill tone="blue">{load.get(p.id)} open order{load.get(p.id)! > 1 ? "s" : ""}</Pill>}
                  </span>
                </button>
                {app && open && (
                  <div className="space-y-2 border-t border-orange-200 px-3 pb-3 pt-2">
                    {rows.length === 0 && <p className="px-1 text-xs font-semibold text-slate-500">
                      {notReady(p) ? "No vehicle of this owner has a checked driver yet." : "No other driver of this owner is free to pick."}</p>}
                    {rows.map((v) => {
                      const d = driverOf(v)!, pick = vehicleId === v.id, n = driverLoad.get(d.id) || 0;
                      return (
                        <button
                          key={v.id} type="button" aria-pressed={pick} onClick={() => setChosen(`${p.id}/${v.id}`)}
                          className={cn("flex w-full items-center justify-between gap-3 rounded-lg border bg-white px-3 py-2.5 text-left",
                            pick ? "border-orange-500 ring-2 ring-orange-200" : "border-slate-200 hover:border-orange-300")}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-bold text-slate-900">{d.name || p.name}{d.id === p.id && " (owner drives)"}</span>
                            <span className="block truncate text-xs font-medium text-slate-500">
                              {[d.phone, `${v.vehicleNo} · ${v.vehicleType} · ${v.capacityKg} kg`, directory.zone.get(v.zoneId || p.zoneId)?.name].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <Pill tone={d.available ? "green" : "rose"}>{d.available ? "On duty" : "Off duty"}</Pill>
                            {d.onTrip && <Pill tone="amber">On a trip</Pill>}
                            {n > 0 && <Pill tone="blue">{n} order{n > 1 ? "s" : ""} given</Pill>}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

/** One line of input, for a cage bill or a refund reference. */
export function InputDialog({ title, text, label, numeric, confirm, onConfirm, onClose }: {
  title: string; text: React.ReactNode; label: string; numeric?: boolean; confirm: string;
  onConfirm: (value: string) => Promise<unknown>; onClose: () => void;
}) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = numeric ? Number(value) > 0 : value.trim() !== "";
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onConfirm(value.trim()); onClose(); }}>
        <div className="text-sm font-medium text-slate-600">{text}</div>
        <Field label={label}>
          <input
            autoFocus type={numeric ? "number" : "text"} min={numeric ? 1 : undefined} step={numeric ? "0.01" : undefined}
            value={value} onChange={(e) => setValue(e.target.value)} className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-3 pt-2">
          <Btn onClick={onClose} disabled={busy}>Cancel</Btn>
          <Btn type="submit" variant="primary" busy={busy} disabled={!ok}>{confirm}</Btn>
        </div>
      </form>
    </Modal>
  );
}
