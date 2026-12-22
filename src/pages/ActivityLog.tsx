import { useEffect, useState } from "react";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Filters, Note, Page, Panel, Pill, SearchBox, Select, Spinner, TwoLine } from "@/components/common/ui";
import { ALL } from "@/components/common/useOrderFilters";
import { useLive } from "@/context/DataContext";
import { dateTime } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/permissions";
import { subscribeToActivity, type Activity, type ActivityKind } from "@/services/activity.service";
import type { AdminRole } from "@/services/admins.service";
import { inScope, territoryLabel } from "@/services/territory.service";

const KIND: Record<ActivityKind, string> = {
  ORDER: "Order", RATE: "Rate", ZONE: "Zone", SHOP: "Shop", KYC: "KYC", ADMIN: "Admin", PARTNER: "Delivery partner", REFUND: "Refund", TERRITORY: "District list",
};

/** Who changed what. An admin sees the changes made in their own area. */
export default function ActivityLog() {
  const { scope, directory, actor } = useLive();
  const [list, setList] = useState<Activity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState(ALL);
  useEffect(() => subscribeToActivity(setList, () => setFailed(true)), []);
  if (!list && !failed) return <Spinner label="Loading activity..." />;

  const q = search.trim().toLowerCase();
  const rows = (list || []).filter((a) => (inScope(scope, a) || a.byUid === actor.uid) && (kind === ALL || a.kind === kind) && (!q || `${a.text} ${a.byName}`.toLowerCase().includes(q)));
  const columns: Column<Activity>[] = [
    { header: "What", width: "46%", cell: (a) => <span className="line-clamp-2 whitespace-normal font-semibold text-slate-800" title={a.text}>{a.text}</span> },
    { header: "Type", width: "12%", phone: "corner", cell: (a) => <Pill>{KIND[a.kind] || a.kind}</Pill> },
    { header: "Who", width: "17%", cell: (a) => <TwoLine main={a.byName} sub={ROLE_LABEL[a.byRole as AdminRole]} /> },
    { header: "When", width: "25%", cell: (a) => <TwoLine main={dateTime(a.at)} sub={territoryLabel(directory, a)} /> },
  ];
  return (
    <Page title="Activity" subtitle="The last 500 changes made in the portal.">
      {failed && <Note tone="rose" title="The activity could not be loaded">Reload the page to try again.</Note>}
      <Filters active={Boolean(q) || kind !== ALL} onClear={() => { setSearch(""); setKind(ALL); }}>
        <SearchBox value={search} onChange={setSearch} placeholder="Search order, shop, zone or admin" />
        <Select label="Type" value={kind} onChange={setKind} className="sm:w-52" options={[{ label: "All types", value: ALL }, ...Object.entries(KIND).map(([value, label]) => ({ value, label }))]} />
      </Filters>
      <Panel title="Changes" count={rows.length}>
        <DataTable columns={columns} rows={rows} rowKey={(a) => a.id} empty="No changes yet" resetKey={`${q}|${kind}`} pageSize={15} />
      </Panel>
    </Page>
  );
}
