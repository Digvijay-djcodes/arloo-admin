import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Btn, Empty, Field, inputClass, Modal, Note, Pill, SearchBox, Select } from "@/components/common/ui";
import PartnerForm from "@/components/orders/PartnerForm";
import { useLive, type LiveOrder } from "@/context/DataContext";
import { vehicleReady } from "@/lib/fleet";
import { cn } from "@/lib/utils";
import type { DeliveryPartner } from "@/services/delivery.service";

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

/** Partners of the order's zone first, then those of its district. */
export function AssignDialog({ order, onAssign, onClose }: {
  order: LiveOrder; onAssign: (partner: DeliveryPartner) => Promise<unknown>; onClose: () => void;
}) {
  const { partners, orders, directory, vehicles, drivers } = useLive();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = new Map<string, number>();
  for (const o of orders) {
    if (o.deliveryPartnerId && (o.status === "ASSIGNED" || o.status === "OUT_FOR_DELIVERY")) {
      load.set(o.deliveryPartnerId, (load.get(o.deliveryPartnerId) || 0) + 1);
    }
  }
  const { zoneId, districtId } = order.territory;
  const fleetOf = (p: DeliveryPartner) => vehicles.filter((v) => v.ownerId === p.id && v.status === "VERIFIED");
  /** Vehicles of this owner that work in the order's zone; an own zone of a vehicle goes before the owner's. */
  const here = (p: DeliveryPartner) => fleetOf(p).filter((v) => (v.zoneId || p.zoneId) === zoneId);
  const usesApp = (p: DeliveryPartner) => drivers.some((d) => d.id === p.id);
  const notReady = (p: DeliveryPartner) => usesApp(p) && !fleetOf(p).some((v) => vehicleReady(v, drivers));
  const distance = (p: DeliveryPartner) => (zoneId && (p.zoneId === zoneId || here(p).length > 0) ? 0 : p.districtId === districtId ? 1 : 2);
  const q = search.trim().toLowerCase();
  const list = partners
    .filter((p) => p.active && p.id !== order.deliveryPartnerId && (!q || `${p.name} ${p.phone} ${p.vehicleNumber} ${fleetOf(p).map((v) => v.vehicleNo).join(" ")}`.toLowerCase().includes(q)))
    .sort((a, b) => distance(a) - distance(b) || Number(notReady(a)) - Number(notReady(b)) || (load.get(a.id) || 0) - (load.get(b.id) || 0) || a.name.localeCompare(b.name));
  const partner = list.find((p) => p.id === chosen);

  if (adding) return <PartnerForm defaultTerritory={order.territory} onClose={() => setAdding(false)} onSaved={setChosen} />;
  return (
    <Modal
      title={order.deliveryPartnerId ? "Change Driver" : "Assign Driver"} onClose={onClose} busy={busy}
      subtitle={`${order.orderNo} · ${order.shopName}`}
      footer={<>
        <Btn icon={UserPlus} onClick={() => setAdding(true)} disabled={busy} className="mr-auto">New partner</Btn>
        <Btn variant="primary" busy={busy} disabled={!partner} onClick={async () => { setBusy(true); await onAssign(partner!); onClose(); }}>Assign</Btn>
      </>}
    >
      {!zoneId && <Note>This order has no zone yet, so partners of the whole district are shown.</Note>}
      <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone or vehicle" />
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
                  {distance(p) === 0 && <Pill tone="green">Same zone</Pill>}
                  {distance(p) === 2 && <Pill tone="amber">Other district</Pill>}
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
