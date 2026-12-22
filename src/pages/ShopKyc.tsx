import { useState } from "react";
import { Link } from "react-router-dom";
import ReviewCard from "@/components/common/ReviewCard";
import KycReview, { KycPill } from "@/components/shops/KycReview";
import { Empty, Filters, Page, Panel, Pill, SearchBox, Tabs } from "@/components/common/ui";
import { usePlaceFilter } from "@/components/common/useOrderFilters";
import { useLive } from "@/context/DataContext";
import { dateTime, isPast } from "@/lib/format";
import { territoryLabel } from "@/services/territory.service";
import type { KycStatus } from "@/services/kyc.service";

const TABS: { value: KycStatus; label: string }[] = [
  { value: "PENDING_REVIEW", label: "To check" }, { value: "REJECTED", label: "Rejected" }, { value: "VERIFIED", label: "Approved" },
];

export default function ShopKyc() {
  const { shops, directory } = useLive();
  const [tab, setTab] = useState<string>("PENDING_REVIEW");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState("");
  const place = usePlaceFilter();
  const q = search.trim().toLowerCase();

  const found = shops.filter((s) => s.kyc && place.matches(s.territory) && (!q || `${s.shopName} ${s.ownerName} ${s.ownerPhone}`.toLowerCase().includes(q)));
  // Longest waiting first; for the closed ones the newest
  const rows = found.filter((s) => s.kyc!.status === tab)
    .sort((a, b) => ((a.kyc!.submittedAt || 0) - (b.kyc!.submittedAt || 0)) * (tab === "PENDING_REVIEW" ? 1 : -1));

  return (
    <Page title="Shop KYC" subtitle="Check the numbers against the photos, then approve or reject.">
      <Filters active={Boolean(q) || place.active} onClear={() => { setSearch(""); place.clear(); }}>
        <SearchBox value={search} onChange={setSearch} placeholder="Search shop, owner or phone" className="sm:min-w-64" />
        {place.controls}
      </Filters>
      <Tabs value={tab} onChange={(v) => { setTab(v); setOpen(""); }} options={TABS.map((t) => ({ value: t.value, label: `${t.label} (${found.filter((s) => s.kyc!.status === t.value).length})` }))} />
      {rows.length === 0 ? <Panel><Empty title={tab === "PENDING_REVIEW" ? "No KYC is waiting" : "Nothing here"} /></Panel> : rows.map((s) => {
        const overdue = tab === "PENDING_REVIEW" && isPast(s.kyc!.reviewDueAt);
        return (
          <ReviewCard
            key={s.uid} title={s.shopName} open={open === s.uid} onToggle={() => setOpen(open === s.uid ? "" : s.uid)}
            lines={[[s.ownerName, s.ownerPhone, territoryLabel(directory, s.territory) || "No area"].filter(Boolean).join(" · "), `Sent ${dateTime(s.kyc!.submittedAt)}`]}
            pills={<>{overdue && <Pill tone="rose">Overdue</Pill>}<span className="hidden sm:block"><KycPill shop={s} /></span></>}
          >
            <p className="px-5 pt-4 text-sm font-medium text-slate-600">{s.address || "No address"} · <Link to={`/shops/${s.uid}`} className="font-bold text-orange-600 hover:underline">Open shop</Link></p>
            <KycReview shop={s} />
          </ReviewCard>
        );
      })}
    </Page>
  );
}
