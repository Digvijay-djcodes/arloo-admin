import { useState } from "react";
import { Btn, Field, Modal, Note, Select } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { useLive, useMyZones, type LiveShop } from "@/context/DataContext";
import { isOpen } from "@/lib/orders";
import { can } from "@/lib/permissions";
import { logActivity } from "@/services/activity.service";
import { pinOrders, setShopZone } from "@/services/territory.service";

const BY_PINCODE = "PINCODE";

/** Puts one shop in a zone by hand, e.g. when its pincode is wrong or it lies on a border. */
export default function ShopZoneDialog({ shop, onClose }: { shop: LiveShop; onClose: () => void }) {
  const { actor, directory, orders, scope } = useLive();
  const zones = useMyZones();
  const [value, setValue] = useState(shop.source === "MANUAL" ? shop.territory.zoneId : BY_PINCODE);
  const [busy, setBusy] = useState(false);

  const automatic = directory.zoneByPincode.get(shop.pincode);
  const zone = value === BY_PINCODE ? null : directory.zone.get(value) || null;
  const next = zone || automatic;
  const crosses = Boolean(next && shop.territory.districtId && next.districtId !== shop.territory.districtId);
  // Another district means another rate, and may lie outside this admin's area
  const allowed = !crosses || can(scope?.role, "movePincodeAcrossDistricts") || scope?.role === "REGIONAL_ADMIN";
  const mine = orders.filter((o) => o.uid === shop.uid);
  const open = mine.filter(isOpen).length;

  const save = async () => {
    setBusy(true);
    const ok = await run(async () => {
      await pinOrders(mine.filter((o) => !o.pinned && o.territory.zoneId).map((o) => ({ path: o.path, territory: o.territory })));
      await setShopZone(shop.uid, zone, actor);
      logActivity(actor, "SHOP", `Moved ${shop.shopName} to ${next?.name || "no zone"}${zone ? " by hand" : " by its pincode"}`, shop.territory);
    }, "Shop zone saved.");
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal
      title="Shop Zone" subtitle={`${shop.shopName} · pincode ${shop.pincode || "missing"}`} onClose={onClose} busy={busy}
      footer={<><Btn onClick={onClose} disabled={busy}>Cancel</Btn><Btn variant="primary" onClick={save} busy={busy} disabled={!allowed}>Save</Btn></>}
    >
      <Field label="Zone">
        <Select
          value={value} onChange={setValue}
          options={[
            { label: `By pincode: ${automatic ? `${automatic.name} · ${automatic.districtName}` : "no zone has this pincode"}`, value: BY_PINCODE },
            ...zones.map((z) => ({ label: `${z.name} · ${z.districtName}`, value: z.id })),
          ]}
        />
      </Field>
      {open > 0 && <p className="text-sm font-medium text-slate-500">{open} open order{open > 1 ? "s" : ""} will be finished in the present zone.</p>}
      {crosses && (
        <Note title={`This moves the shop to ${next!.districtName}`}>
          {allowed
            ? "The shop still signed up with its old district. Until the shop app's server uses zones, its bills keep the old district's rate."
            : "Only a State or Super Admin can move a shop to another district."}
        </Note>
      )}
    </Modal>
  );
}
