import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CreditCard, IndianRupee, MapPin, Package, Phone, Wallet } from "lucide-react";
import OrderList from "@/components/common/OrderList";
import { Btn, Empty, Note, Page, Panel, Pill, StatCard } from "@/components/common/ui";
import KycReview, { KycPill } from "@/components/shops/KycReview";
import ShopZoneDialog from "@/components/shops/ShopZoneDialog";
import { useLive } from "@/context/DataContext";
import { dayKey, dayLabel, isPast, money } from "@/lib/format";
import { byUrgency, isOpen } from "@/lib/orders";
import { can } from "@/lib/permissions";
import { totals } from "@/lib/stats";
import { nameKey } from "@/services/territory.service";

const SOURCE = { MANUAL: "Chosen by an admin", PINCODE: "From its pincode", NONE: "Its pincode is in no zone" };

export default function ShopDetails() {
  const { uid = "" } = useParams();
  const { shopByUid, orders, directory, scope } = useLive();
  const [zoning, setZoning] = useState(false);
  const shop = shopByUid.get(uid);
  const back = <Link to="/shops" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-orange-600"><ArrowLeft className="h-4 w-4" /> Shops</Link>;
  if (!shop) return <div className="mx-auto max-w-7xl space-y-4">{back}<Panel><Empty title="Shop not found" hint="It does not exist, or it is outside your area." /></Panel></div>;

  const mine = orders.filter((o) => o.uid === uid);
  const open = mine.filter(isOpen).sort(byUrgency), closed = mine.filter((o) => !isOpen(o)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const sum = totals(mine);
  const zone = directory.zone.get(shop.territory.zoneId), district = directory.district.get(shop.territory.districtId);
  const lat = Number(shop.info.shopLat), lng = Number(shop.info.shopLng);
  const located = Boolean(lat && lng);
  const otherDistrict = Boolean(shop.signupDistrict && district && nameKey(shop.signupDistrict) !== nameKey(district.name));
  const overdue = shop.creditDue > 0 && isPast(shop.creditDueAt);

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {back}
      <Page title={shop.shopName} subtitle={[shop.ownerName, shop.userId && `ID ${shop.userId}`, shop.createdAt && `joined ${dayLabel(dayKey(shop.createdAt))}`].filter(Boolean).join(" · ")}
        actions={<>
          {shop.ownerPhone && <a href={`tel:${shop.ownerPhone}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 hover:border-orange-300 hover:text-orange-600"><Phone className="h-4 w-4" /> {shop.ownerPhone}</a>}
          {can(scope?.role, "manageZones") && <Btn variant="primary" icon={MapPin} onClick={() => setZoning(true)}>{zone ? "Change zone" : "Give zone"}</Btn>}
        </>}>
        {otherDistrict && (
          <Note title={`Signed up in ${shop.signupDistrict}, but its zone is in ${district!.name}`}>
            Its bills still use the rate of {shop.signupDistrict}. The shop has to correct its district in the shop app.
          </Note>
        )}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Orders" value={sum.orders} hint={`${open.length} open`} icon={Package} tone="blue" />
          <StatCard label="Billed" value={money(sum.billed)} hint="all time" icon={IndianRupee} tone="orange" />
          <StatCard label="Not paid" value={money(sum.due)} hint="delivered orders" icon={Wallet} tone="rose" />
          <StatCard label="Credit due" value={money(shop.creditDue)} icon={CreditCard} tone="purple"
            hint={overdue ? `since ${dayLabel(dayKey(shop.creditDueAt))}` : shop.creditLimit > 0 ? `limit ${money(shop.creditLimit)}` : "no credit limit"} />
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-3">
          <Panel title="Zone and address">
            <dl className="space-y-4 p-5 text-sm">
              <div><dt className="text-xs font-semibold text-slate-500">Zone</dt><dd className="mt-1 font-bold text-slate-900">{zone?.name || <Pill tone="amber">No zone</Pill>}<span className="block text-xs font-medium text-slate-500">{SOURCE[shop.source]}</span></dd></div>
              <div><dt className="text-xs font-semibold text-slate-500">District</dt><dd className="mt-1 font-bold text-slate-900">{district ? `${district.name}, ${district.stateName}` : "-"}</dd></div>
              <div><dt className="text-xs font-semibold text-slate-500">Pincode</dt><dd className="mt-1 font-bold text-slate-900">{shop.pincode || "Missing"}</dd></div>
              <div><dt className="text-xs font-semibold text-slate-500">Address</dt><dd className="mt-1 font-bold text-slate-900">{shop.address || "-"}</dd></div>
              {located && <div><a href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`} target="_blank" rel="noreferrer" className="font-bold text-orange-600 hover:underline">Open location on the map</a></div>}
              <div>{shop.info.fieldVerified ? <Pill tone="green">Address confirmed by a delivery</Pill> : <Pill>Address not confirmed yet</Pill>}</div>
            </dl>
          </Panel>
          <Panel title="KYC" actions={<KycPill shop={shop} />} className="min-w-0 xl:col-span-2"><KycReview shop={shop} /></Panel>
        </div>
        {open.length > 0 && <Panel title="Open orders" count={open.length}><OrderList orders={open} empty="" pageSize={5} /></Panel>}
        <Panel title="Past orders" count={closed.length}><OrderList orders={closed} last="both" empty="No past orders" /></Panel>
      </Page>
      {zoning && <ShopZoneDialog shop={shop} onClose={() => setZoning(false)} />}
    </div>
  );
}
