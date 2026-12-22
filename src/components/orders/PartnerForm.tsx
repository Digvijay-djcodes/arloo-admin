import { useState } from "react";
import { Btn, Field, inputClass, Modal, Select } from "@/components/common/ui";
import { errorText } from "@/components/common/run";
import { useLive, useMyDistricts, useMyZones } from "@/context/DataContext";
import { logActivity } from "@/services/activity.service";
import { addDeliveryPartner, cleanPhone, updateDeliveryPartner, type DeliveryPartner } from "@/services/delivery.service";
import type { Territory } from "@/types/territory";

/** Adds a delivery partner, or changes one. */
export default function PartnerForm({ partner, defaultTerritory, onClose, onSaved }: {
  partner?: DeliveryPartner; defaultTerritory?: Territory; onClose: () => void; onSaved?: (id: string) => void;
}) {
  const { actor, directory, partners, scope } = useLive();
  const zones = useMyZones();
  const districts = useMyDistricts();
  const start = partner || defaultTerritory;
  const [name, setName] = useState(partner?.name || "");
  const [phone, setPhone] = useState(partner?.phone || "");
  const [vehicle, setVehicle] = useState(partner?.vehicleNumber || "");
  const [place, setPlace] = useState(
    start?.zoneId || scope?.zoneId ? `z:${start?.zoneId || scope?.zoneId}` : start?.districtId ? `d:${start.districtId}` : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cleanPhone(phone);
    const [kind, id] = [place[0], place.slice(2)];
    const zone = kind === "z" ? directory.zone.get(id) : undefined;
    const district = directory.district.get(zone?.districtId || (kind === "d" ? id : ""));
    if (!name.trim()) return setError("Enter the partner's name.");
    if (!/^[6-9]\d{9}$/.test(digits)) return setError("Enter a 10-digit mobile number.");
    if (partners.some((p) => p.id !== partner?.id && cleanPhone(p.phone) === digits)) return setError("This number is already in the list.");
    if (!district) return setError("Choose where this partner works.");

    setBusy(true);
    try {
      const input = {
        name: name.trim(), phone: digits, vehicleNumber: vehicle.trim().toUpperCase(),
        stateId: district.stateId, stateName: district.stateName, districtId: district.id, districtName: district.name,
        zoneId: zone?.id || "", zoneName: zone?.name || "",
      };
      let saved = partner?.id || "";
      if (partner) await updateDeliveryPartner(partner.id, input);
      else saved = await addDeliveryPartner(input);
      logActivity(actor, "PARTNER", `${partner ? "Changed" : "Added"} delivery partner ${input.name} (${zone?.name || district.name})`, input);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={partner ? "Edit Delivery Partner" : "Add Delivery Partner"} onClose={onClose} busy={busy}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile number"><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} /></Field>
          <Field label="Vehicle no. (optional)"><input value={vehicle} onChange={(e) => setVehicle(e.target.value)} className={inputClass} /></Field>
        </div>
        <Field label="Works in">
          <Select
            value={place} onChange={setPlace} disabled={scope?.role === "ZONE_ADMIN"} placeholder="Choose a zone or district"
            options={[
              ...zones.map((z) => ({ label: `${z.name} · ${z.districtName}`, value: `z:${z.id}` })),
              ...(scope?.role === "ZONE_ADMIN" ? [] : districts.map((d) => ({ label: `All of ${d.name}`, value: `d:${d.id}` }))),
            ]}
          />
        </Field>
        {error && <p role="alert" className="text-sm font-bold text-rose-600">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <Btn onClick={onClose} disabled={busy}>Cancel</Btn>
          <Btn type="submit" variant="primary" busy={busy}>Save</Btn>
        </div>
      </form>
    </Modal>
  );
}
