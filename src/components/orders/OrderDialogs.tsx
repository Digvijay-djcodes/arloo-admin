import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Btn, Empty, Field, inputClass, Modal, Note, Pill, SearchBox, Select } from "@/components/common/ui";
import PartnerForm from "@/components/orders/PartnerForm";
import { useLive, type GeoPoint, type LiveOrder } from "@/context/DataContext";
import { vehicleReady } from "@/lib/fleet";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type { DeliveryPartner } from "@/services/delivery.service";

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
 * Partners of the order's zone first, then the nearest ones: the distance from the shop to the zones the owner's
 * vehicles work in (the middle of a zone comes from the GPS of its shops). Partners anywhere in the order's state are
 * offered, also outside the admin's own area. Partners on the driver app show only when a driver is on duty.
 */
export function AssignDialog({ order, onAssign, onClose }: {
  order: LiveOrder; onAssign: (partner: DeliveryPartner) => Promise<unknown>; onClose: () => void;
}) {
  const { pool, orders, directory, shopPoint, zoneCenter, scope } = useLive();
  const { partners, vehicles, drivers } = pool;
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [offDuty, setOffDuty] = useState(false);

  const load = new Map<string, number>();
  for (const o of orders) {
    if (o.deliveryPartnerId && (o.status === "ASSIGNED" || o.status === "OUT_FOR_DELIVERY")) {
      load.set(o.deliveryPartnerId, (load.get(o.deliveryPartnerId) || 0) + 1);
    }
  }
  const { zoneId, districtId, stateId } = order.territory;
  const from = shopPoint.get(order.uid) || (zoneId ? zoneCenter.get(zoneId) : undefined);
  const fleetOf = (p: DeliveryPartner) => vehicles.filter((v) => v.ownerId === p.id && v.status === "VERIFIED");
  /** Vehicles of this owner that work in the order's zone; an own zone of a vehicle goes before the owner's. */
  const here = (p: DeliveryPartner) => fleetOf(p).filter((v) => (v.zoneId || p.zoneId) === zoneId);
  const usesApp = (p: DeliveryPartner) => drivers.some((d) => d.id === p.id);
  const notReady = (p: DeliveryPartner) => usesApp(p) && !fleetOf(p).some((v) => vehicleReady(v, drivers));
  /** A driver of this owner with a ready vehicle who is on duty in the app. Partners without the app: always. */
  const onDuty = (p: DeliveryPartner) => !usesApp(p) || fleetOf(p).some((v) => vehicleReady(v, drivers) && drivers.find((d) => d.id === v.driverId)?.available);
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
  const matching = partners.filter((p) => p.active && p.id !== order.deliveryPartnerId
    && (!stateId || !p.stateId || p.stateId === stateId)
    && (!q || `${p.name} ${p.phone} ${p.vehicleNumber} ${fleetOf(p).map((v) => v.vehicleNo).join(" ")}`.toLowerCase().includes(q)));
  const hidden = matching.filter((p) => !onDuty(p)).length;
  const list = matching.filter((p) => offDuty || onDuty(p))
    .sort((a, b) => rank(a) - rank(b) || (near(a)?.km ?? 0) - (near(b)?.km ?? 0) || Number(notReady(a)) - Number(notReady(b))
      || (load.get(a.id) || 0) - (load.get(b.id) || 0) || a.name.localeCompare(b.name));
  const partner = list.find((p) => p.id === chosen);

  if (adding) return <PartnerForm defaultTerritory={order.territory} onClose={() => setAdding(false)} onSaved={setChosen} />;
  return (
    <Modal
      title={order.deliveryPartnerId ? "Change Driver" : "Assign Driver"} onClose={onClose} busy={busy}
      subtitle={`${order.orderNo} · ${order.shopName}`}
      footer={<>
        {can(scope?.role, "managePartners") && <Btn icon={UserPlus} onClick={() => setAdding(true)} disabled={busy} className="mr-auto">New partner</Btn>}
        <Btn variant="primary" busy={busy} disabled={!partner} onClick={async () => { setBusy(true); await onAssign(partner!); onClose(); }}>Assign</Btn>
      </>}
    >
      {!zoneId && <Note>This order has no zone yet. The nearest partners come first.</Note>}
      {!from && <Note>The shop has no GPS location yet, so the distance is not known: same zone first, then the district.</Note>}
      <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone or vehicle" />
      {(hidden > 0 || offDuty) && (
        <button type="button" onClick={() => setOffDuty(!offDuty)} className="text-xs font-bold text-orange-600 hover:underline">
          {offDuty ? "Hide partners who are off duty" : `Show ${hidden} partner${hidden > 1 ? "s" : ""} who ${hidden > 1 ? "are" : "is"} off duty`}
        </button>
      )}
      {list.length === 0 ? <Empty title="No partner available" hint="Add a new partner, or mark one as available." /> : (
        <ul className="stylish-scrollbar max-h-72 space-y-2 overflow-y-auto pr-1">
          {list.map((p) => (
            <li key={p.id}>
              <button
                type="button" onClick={() => setChosen(p.id)} aria-pressed={chosen === p.id}
                className={cn("flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left",
                  chosen === p.id ? "border-orange-400 bg-orange-50" : "border-slate-200 hover:border-orange-300")}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-slate-900">{p.name}</span>
                  <span className="block truncate text-xs font-medium text-slate-500">
                    {[p.phone, fleetOf(p).length === 0 && p.vehicleNumber, directory.zone.get(p.zoneId)?.name || directory.district.get(p.districtId)?.name].filter(Boolean).join(" · ")}
                  </span>
                  {(here(p).length > 0 ? here(p) : fleetOf(p)).slice(0, 4).map((v) => (
                    <span key={v.id} className="mt-0.5 block truncate text-xs font-semibold text-slate-700">
                      {v.vehicleNo} · {v.vehicleType} · {v.capacityKg} kg · {vehicleReady(v, drivers) ? drivers.find((d) => d.id === v.driverId)?.name || "Driver ready" : "no driver ready"}
                    </span>
                  ))}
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
            </li>
          ))}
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
