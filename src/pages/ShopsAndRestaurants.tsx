import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CreditCard, Download, MapPin, ShieldCheck, Store } from "lucide-react";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Btn, Filters, Page, Panel, Pill, SearchBox, Select, StatCard, TwoLine } from "@/components/common/ui";
import { ALL, usePlaceFilter } from "@/components/common/useOrderFilters";
import { KycPill } from "@/components/shops/KycReview";
import ShopZoneDialog from "@/components/shops/ShopZoneDialog";
import { useLive, type LiveShop } from "@/context/DataContext";
import { dayKey, dayLabel, downloadCsv, money } from "@/lib/format";
import { can } from "@/lib/permissions";

const KYC = [{ label: "All KYC", value: ALL }, { label: "To check", value: "PENDING_REVIEW" }, { label: "Approved", value: "VERIFIED" }, { label: "Rejected", value: "REJECTED" }, { label: "Not sent", value: "NONE" }];

/** Chicken shops. Restaurants are left out until that business starts. */
export default function Shops() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { shops, orders, directory, scope } = useLive();
  const [search, setSearch] = useState("");
  const [kyc, setKyc] = useState(ALL);
  const [zoning, setZoning] = useState<LiveShop | null>(null);
  const place = usePlaceFilter(params.get("zone") || ALL);

  const activity = useMemo(() => {
    const map = new Map<string, { count: number; last: number }>();
    for (const o of orders) {
      if (o.status === "CANCELLED") continue;
      const a = map.get(o.uid) || { count: 0, last: 0 };
      map.set(o.uid, { count: a.count + 1, last: Math.max(a.last, o.createdAt || 0) });
    }
    return map;
  }, [orders]);

  const q = search.trim().toLowerCase();
  const rows = shops
    .filter((s) => place.matches(s.territory) && (kyc === ALL || (s.kyc?.status || "NONE") === kyc)
      && (!q || `${s.shopName} ${s.ownerName} ${s.ownerPhone} ${s.userId} ${s.pincode}`.toLowerCase().includes(q)))
    .sort((a, b) => (activity.get(b.uid)?.last || 0) - (activity.get(a.uid)?.last || 0) || a.shopName.localeCompare(b.shopName));
  const noZone = shops.filter((s) => !s.territory.zoneId).length;
  const zoneName = (s: LiveShop) => directory.zone.get(s.territory.zoneId)?.name || "";
  const districtName = (s: LiveShop) => directory.district.get(s.territory.districtId)?.name || "";

  const columns: Column<LiveShop>[] = [
    { header: "Shop", width: "22%", cell: (s) => <TwoLine main={s.shopName} sub={s.ownerName} /> },
    { header: "Phone", width: "13%", cell: (s) => s.ownerPhone || "-" },
    { header: "Zone", width: "18%", cell: (s) => <TwoLine main={zoneName(s) || <Pill tone="amber">No zone</Pill>} sub={[districtName(s), s.pincode].filter(Boolean).join(" · ")} /> },
    { header: "Orders", width: "14%", cell: (s) => { const a = activity.get(s.uid); return <TwoLine main={a?.count || 0} sub={a ? `last ${dayLabel(dayKey(a.last))}` : "none yet"} />; } },
    { header: "KYC", width: "13%", phone: "corner", cell: (s) => <KycPill shop={s} /> },
    { header: "Credit due", width: "10%", align: "right", cell: (s) => (s.creditDue > 0 ? <span className="text-rose-600">{money(s.creditDue)}</span> : "-") },
    ...(can(scope?.role, "manageZones") ? [{
      header: "Action", width: "12%", align: "right",
      cell: (s) => <Btn size="sm" icon={MapPin} onClick={(e) => { e.stopPropagation(); setZoning(s); }}>Zone</Btn>,
    } as Column<LiveShop>] : []),
  ];

  const exportCsv = () => downloadCsv("Shops", ["Shop", "Owner", "Phone", "User ID", "Address", "Pincode", "District", "Zone", "Orders", "KYC", "Credit due (INR)"],
    rows.map((s) => [s.shopName, s.ownerName, s.ownerPhone, s.userId, s.address, s.pincode, districtName(s), zoneName(s) || "No zone", activity.get(s.uid)?.count || 0, s.kyc?.status || "Not sent", s.creditDue]));

  return (
    <Page title="Shops" subtitle="Every chicken shop in your area." actions={<Btn icon={Download} onClick={exportCsv} disabled={rows.length === 0}>Export CSV</Btn>}>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Shops" value={shops.length} hint={`${shops.filter((s) => activity.has(s.uid)).length} have ordered`} icon={Store} tone="blue" />
        <StatCard label="No zone" value={noZone} hint="pincode is in no zone" icon={MapPin} tone="amber" />
        <StatCard label="KYC approved" value={shops.filter((s) => s.kyc?.status === "VERIFIED").length} hint="can get credit after a delivery" icon={ShieldCheck} tone="green" />
        <StatCard label="Credit due" value={money(shops.reduce((n, s) => n + s.creditDue, 0))} hint={`${shops.filter((s) => s.creditDue > 0).length} shops`} icon={CreditCard} tone="rose" />
      </div>
      <Filters active={Boolean(q) || kyc !== ALL || place.active} onClear={() => { setSearch(""); setKyc(ALL); place.clear(); setParams({}, { replace: true }); }}>
        <SearchBox value={search} onChange={setSearch} placeholder="Search shop, owner, phone or pincode" className="sm:min-w-64" />
        {place.controls}
        <Select label="KYC" value={kyc} onChange={setKyc} options={KYC} className="sm:w-40" />
      </Filters>
      <Panel title="Shops" count={rows.length}>
        <DataTable columns={columns} rows={rows} rowKey={(s) => s.uid} onRowClick={(s) => navigate(`/shops/${s.uid}`)} empty="No shops found" resetKey={`${q}|${kyc}|${place.key}`} />
      </Panel>
      {zoning && <ShopZoneDialog shop={zoning} onClose={() => setZoning(null)} />}
    </Page>
  );
}
