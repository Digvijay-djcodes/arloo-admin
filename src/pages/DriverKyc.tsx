import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import FleetReview, { ReviewPill } from "@/components/fleet/FleetReview";
import ReviewCard from "@/components/common/ReviewCard";
import { Empty, Filters, Page, Panel, Pill, SearchBox, Select, Spinner, Tabs } from "@/components/common/ui";
import { ALL, usePlaceFilter } from "@/components/common/useOrderFilters";
import { useLive } from "@/context/DataContext";
import { dateTime } from "@/lib/format";
import { CASE_LABEL, fleetCases, type FleetCase } from "@/lib/fleet";
import { territoryLabel } from "@/services/territory.service";

const TABS = [{ value: "PENDING_REVIEW", label: "To check" }, { value: "REJECTED", label: "Rejected" }, { value: "VERIFIED", label: "Approved" }];
const ORDER: FleetCase["kind"][] = ["OWNER", "VEHICLE", "DRIVER", "LICENCE"];

/** Owners, their vehicles and their drivers, as sent from the driver app. */
export default function DriverKyc() {
  const { loading, partners, drivers, vehicles, directory } = useLive();
  const [params] = useSearchParams();
  const [tab, setTab] = useState("PENDING_REVIEW");
  const [search, setSearch] = useState(params.get("search") || "");
  const [kind, setKind] = useState(ALL);
  const [open, setOpen] = useState("");
  const place = usePlaceFilter();
  if (loading) return <Spinner />;

  const q = search.trim().toLowerCase();
  const found = fleetCases(partners, drivers, vehicles).filter((c) => (kind === ALL || c.kind === kind) && place.matches(c.owner)
    && (!q || `${c.title} ${c.owner.name} ${c.owner.phone} ${c.person?.phone || ""}`.toLowerCase().includes(q)));
  // Owners first, because their vehicles wait for them; then the longest waiting
  const rows = found.filter((c) => c.status === tab)
    .sort((a, b) => (tab === "PENDING_REVIEW" ? ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.submittedAt - b.submittedAt : b.submittedAt - a.submittedAt));

  return (
    <Page title="Driver KYC" subtitle="Vehicle owners, vehicles and drivers from the driver app. Call the owner, choose the zone, then approve.">
      <Filters active={Boolean(q) || kind !== ALL || place.active} onClear={() => { setSearch(""); setKind(ALL); place.clear(); }}>
        <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone or vehicle" className="sm:min-w-64" />
        <Select label="Type" value={kind} onChange={setKind} className="sm:w-48" options={[{ label: "All types", value: ALL }, ...ORDER.map((k) => ({ label: CASE_LABEL[k], value: k }))]} />
        {place.controls}
      </Filters>
      <Tabs value={tab} onChange={(v) => { setTab(v); setOpen(""); }} options={TABS.map((t) => ({ value: t.value, label: `${t.label} (${found.filter((c) => c.status === t.value).length})` }))} />
      {rows.length === 0 ? <Panel><Empty title={tab === "PENDING_REVIEW" ? "Nothing is waiting" : "Nothing here"} /></Panel> : rows.map((c) => (
        <ReviewCard
          key={c.key} title={c.title} open={open === c.key} onToggle={() => setOpen(open === c.key ? "" : c.key)}
          lines={[[c.kind === "OWNER" ? c.owner.phone : `Owner: ${c.owner.name}`, territoryLabel(directory, c.vehicle?.zoneId ? c.vehicle : c.owner) || "No area"].join(" · "), `Sent ${dateTime(c.submittedAt)}`]}
          pills={<><Pill tone="orange">{CASE_LABEL[c.kind]}</Pill><span className="hidden sm:block"><ReviewPill status={c.status} /></span></>}
        >
          <p className="px-5 pt-4 text-sm font-medium text-slate-600"><Link to={`/delivery-partners/${c.owner.id}`} className="font-bold text-orange-600 hover:underline">Open owner</Link></p>
          <FleetReview item={c} />
        </ReviewCard>
      ))}
    </Page>
  );
}
