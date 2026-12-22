import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, History, Pencil } from "lucide-react";
import type { DocumentData } from "firebase/firestore";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Btn, Filters, inputClass, Modal, Note, Page, Panel, Pill, SearchBox, Tabs, TwoLine } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { useLive, useMyDistricts } from "@/context/DataContext";
import { dateTime, dayLabel, money, percentChange, todayKey } from "@/lib/format";
import { can } from "@/lib/permissions";
import { logActivity } from "@/services/activity.service";
import { DEFAULT_MUTTON, effectiveDay, isRateSet, RATE_FIELDS, saveRates, type RateKey, type RateValues } from "@/services/rates.service";
import type { DistrictItem } from "@/types/territory";

/** From here on a change is asked about once more: it is often a typing mistake. */
const BIG_CHANGE = 15;
const KEYS = RATE_FIELDS.flatMap((f) => [f.arlo, f.market]) as RateKey[];
const NAME = Object.fromEntries(RATE_FIELDS.flatMap((f) => [[f.arlo, `${f.product} (Arloo)`], [f.market, `${f.product} (market)`]])) as Record<RateKey, string>;

export default function DailyRates() {
  const navigate = useNavigate();
  const { rates, scope, shops } = useLive();
  const districts = useMyDistricts();
  const [search, setSearch] = useState("");
  const [view, setView] = useState("ALL");
  const [editing, setEditing] = useState<DistrictItem | null>(null);
  const editor = can(scope?.role, "editRates");
  const day = effectiveDay();
  const dayText = day === todayKey() ? `today, ${dayLabel(day)}` : dayLabel(day);

  const shopCount = new Map<string, number>();
  shops.forEach((s) => shopCount.set(s.territory.districtId, (shopCount.get(s.territory.districtId) || 0) + 1));
  const q = search.trim().toLowerCase();
  const missing = districts.filter((d) => !isRateSet(rates.get(d.id)));
  const rows = (view === "MISSING" ? missing : districts)
    .filter((d) => !q || `${d.name} ${d.stateName}`.toLowerCase().includes(q))
    .sort((a, b) => (shopCount.get(b.id) || 0) - (shopCount.get(a.id) || 0) || a.name.localeCompare(b.name));

  const columns: Column<DistrictItem>[] = [
    { header: "District", width: "22%", cell: (d) => <TwoLine main={d.name} sub={`${shopCount.get(d.id) || 0} shops`} /> },
    ...RATE_FIELDS.map((f): Column<DistrictItem> => ({
      header: `${f.product} / ${f.unit}`, width: "15%", align: "right",
      cell: (d) => {
        const r = rates.get(d.id), arlo = Number(r?.[f.arlo]) || 0, market = Number(r?.[f.market]) || 0;
        return arlo > 0 ? <TwoLine main={money(arlo)} sub={market > 0 ? `market ${money(market)}` : ""} /> : <span className="text-slate-400">Not set</span>;
      },
    })),
    {
      header: "Last change", width: "20%",
      cell: (d) => {
        const r = rates.get(d.id);
        return <TwoLine main={isRateSet(r) ? <Pill tone="green">Set for {dayLabel(day).slice(0, 6)}</Pill> : <Pill tone="amber">Old rate</Pill>}
          sub={r?.updatedAt ? `${dateTime(Number(r.updatedAt))}${r.updatedBy ? `, ${r.updatedBy}` : ""}` : "Never set"} />;
      },
    },
    ...(editor ? [{
      header: "Action", width: "13%", align: "right", phone: "corner",
      cell: (d) => <Btn size="sm" icon={Pencil} onClick={() => setEditing(d)}>{rates.get(d.id)?.updatedAt ? "Change" : "Set"}</Btn>,
    } as Column<DistrictItem>] : []),
  ];

  return (
    <Page title="Daily Rates" subtitle="One rate for each district. All zones of a district have the same rate."
      actions={<Btn icon={History} onClick={() => navigate("/rate-history")}>Rate History</Btn>}>
      <div className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm font-medium text-orange-900">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
        <p><b>Shops see new rates at 8 AM.</b> {editor ? <>A rate you save now is for <b>{dayText}</b>. If no new rate is saved, the old one stays.</> : "Your District Admin sets the rates."}</p>
      </div>
      {editor && districts.length > 1 && (
        <Filters active={Boolean(q)} onClear={() => setSearch("")}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search district" />
          <Tabs value={view} onChange={setView} options={[{ label: `All (${districts.length})`, value: "ALL" }, { label: `Not set for ${dayLabel(day).slice(0, 6)} (${missing.length})`, value: "MISSING" }]} />
        </Filters>
      )}
      <Panel title="Districts" count={rows.length}>
        <DataTable columns={columns} rows={rows} rowKey={(d) => d.id} empty="No districts here" resetKey={`${q}|${view}`} pageSize={12} />
      </Panel>
      {editing && <RateDialog district={editing} rate={rates.get(editing.id)} dayText={dayText} onClose={() => setEditing(null)} />}
    </Page>
  );
}

function RateDialog({ district, rate, dayText, onClose }: { district: DistrictItem; rate: DocumentData | undefined; dayText: string; onClose: () => void }) {
  const { actor } = useLive();
  const before = (k: RateKey) => Number(rate?.[k]) || 0;
  const [values, setValues] = useState(() => Object.fromEntries(KEYS.map((k) => [k, before(k) > 0 ? String(before(k)) : ""])) as Record<RateKey, string>);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const number = (k: RateKey) => Number(values[k]);
  // Mutton may be left out, but not half of it
  const mutton = KEYS.filter((k) => k.startsWith("mutton"));
  const noMutton = mutton.every((k) => values[k] === "" && before(k) === 0);
  const filled = KEYS.filter((k) => number(k) > 0);
  const incomplete = KEYS.some((k) => !(number(k) > 0) && !(noMutton && mutton.includes(k)));
  const big = filled.filter((k) => before(k) > 0 && Math.abs(percentChange(number(k), before(k)) || 0) >= BIG_CHANGE);
  const upside = RATE_FIELDS.filter((f) => number(f.arlo) > number(f.market) && number(f.market) > 0);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((big.length > 0 || upside.length > 0) && !asking) return setAsking(true);
    setBusy(true);
    const next = Object.fromEntries(filled.map((k) => [k, number(k)])) as RateValues;
    const ok = await run(async () => {
      const day = await saveRates(district, next, actor);
      const changed = RATE_FIELDS.filter((f) => next[f.arlo] && next[f.arlo] !== before(f.arlo)).map((f) => `${f.product} ${before(f.arlo) ? `${money(before(f.arlo))} to ` : ""}${money(next[f.arlo]!)}`);
      logActivity(actor, "RATE", `${district.name}, rate for ${dayLabel(day)}: ${changed.join(", ") || "no change in Arloo rates"}`, { stateId: district.stateId, districtId: district.id, zoneId: "" });
    }, `Rate of ${district.name} saved for ${dayText}.`);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal title={`Rate for ${district.name}`} subtitle={`For ${dayText}, from 8 AM`} onClose={onClose} busy={busy}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-[1fr_1fr_1fr] items-center gap-x-3 gap-y-4">
          <span /><span className="text-xs font-black text-slate-500">Arloo rate (₹)</span><span className="text-xs font-black text-slate-500">Market rate (₹)</span>
          {RATE_FIELDS.map((f, row) => [
            <span key={f.product} className="text-sm font-bold text-slate-900">{f.product}<span className="block text-xs font-medium text-slate-500">per {f.unit}</span></span>,
            ...[f.arlo, f.market].map((k, col) => (
              <label key={k} className="block">
                <input type="number" min="0.01" step="0.01" inputMode="decimal" autoFocus={row === 0 && col === 0} aria-label={NAME[k]} value={values[k]}
                  onChange={(e) => { setValues({ ...values, [k]: e.target.value }); setAsking(false); }} className={inputClass} />
                <span className="mt-1 block text-xs font-medium text-slate-500">{before(k) > 0 ? `Now ${money(before(k))}` : "Not set yet"}</span>
              </label>
            )),
          ])}
        </div>
        {!(before("muttonArlo") > 0) && <p className="text-sm font-medium text-slate-500">Until a mutton rate is set, mutton is billed at {money(DEFAULT_MUTTON.muttonArlo)} per kg.</p>}
        {asking && (
          <Note tone="rose" title="Is this right?">
            <ul>
              {big.map((k) => <li key={k}>{NAME[k]}: {money(before(k))} to {money(number(k))} ({percentChange(number(k), before(k))}%)</li>)}
              {upside.map((f) => <li key={f.product}>{f.product}: the Arloo rate is higher than the market rate</li>)}
            </ul>
          </Note>
        )}
        <div className="flex justify-end gap-3 pt-1">
          <Btn onClick={onClose} disabled={busy}>Cancel</Btn>
          <Btn type="submit" variant={asking ? "danger" : "primary"} busy={busy} disabled={incomplete}>{asking ? "Yes, save it" : "Save rate"}</Btn>
        </div>
      </form>
    </Modal>
  );
}
