import { useEffect, useState } from "react";
import { collection, onSnapshot, type DocumentData } from "firebase/firestore";
import { Download } from "lucide-react";
import DataTable, { type Column } from "@/components/common/DataTable";
import Growth from "@/components/common/Growth";
import { Btn, Empty, Note, Page, Panel, Select, TwoLine } from "@/components/common/ui";
import { useLive, useMyDistricts } from "@/context/DataContext";
import { dateTime, dayLabel, downloadCsv, money, parseDay } from "@/lib/format";
import { db } from "@/lib/firebase";
import { historyPath, oldHistoryPath, RATE_FIELDS } from "@/services/rates.service";

interface DayRate { day: string; rate: DocumentData; before?: DocumentData }

/** Weekly documents hold a "rates" map; some older ones have keys like "rates.21 Dec 2026" instead. */
function daysOf(week: DocumentData): [string, DocumentData][] {
  const flat = Object.keys(week).filter((k) => k.startsWith("rates.")).map((k) => [k.slice(6), week[k]] as [string, DocumentData]);
  return [...flat, ...Object.entries((week.rates || {}) as Record<string, DocumentData>)];
}

/** One rate per day, the newest day first. A day that was saved twice keeps its last rate. */
function joinDays(weeks: DocumentData[]): DayRate[] {
  const byDay = new Map<string, DocumentData>();
  for (const week of weeks) {
    for (const [name, rate] of daysOf(week)) {
      const day = parseDay(name), known = byDay.get(day);
      if (day && (!known || (Number(rate.updatedAt) || 0) >= (Number(known.updatedAt) || 0))) byDay.set(day, rate);
    }
  }
  const list = [...byDay].sort(([a], [b]) => b.localeCompare(a));
  return list.map(([day, rate], i) => ({ day, rate, before: list[i + 1]?.[1] }));
}

export default function RateHistory() {
  const districts = useMyDistricts();
  const [chosen, setChosen] = useState("");
  const { directory } = useLive();
  const [placeState, setPlaceState] = useState("");
  // More than one state only for those above a state (the Super Admin)
  const myStates = directory.states.filter((s) => districts.some((d) => d.stateId === s.id)).sort((a, b) => a.name.localeCompare(b.name));
  const stateDistricts = placeState ? districts.filter((d) => d.stateId === placeState) : districts;
  const [data, setData] = useState<{ id: string; current?: DocumentData[]; old?: DocumentData[] }>({ id: "" });
  const [failed, setFailed] = useState("");
  const district = districts.find((d) => d.id === chosen) || (districts.length === 1 ? districts[0] : undefined);
  const id = district?.id || "", path = district ? historyPath(district) : "", oldPath = district ? oldHistoryPath(district) : "";

  useEffect(() => {
    if (!id) return;
    const listen = (where: string, part: "current" | "old") => onSnapshot(collection(db, where),
      (snap) => setData((all) => ({ ...(all.id === id ? all : { id }), [part]: snap.docs.map((d) => d.data()) })),
      (error) => { console.error("Rate history error", error); setFailed(id); });
    const stops = [listen(path, "current"), ...(oldPath === path ? [] : [listen(oldPath, "old")])];
    return () => stops.forEach((stop) => stop());
  }, [id, path, oldPath]);

  const rows = data.id === id ? joinDays([...(data.old || []), ...(data.current || [])]) : [];

  const columns: Column<DayRate>[] = [
    { header: "Day", width: "16%", cell: (r) => <span className="font-bold text-slate-900">{dayLabel(r.day)}</span> },
    ...RATE_FIELDS.map((f): Column<DayRate> => ({
      header: `${f.product} / ${f.unit}`, width: "20%", align: "right",
      cell: (r) => {
        const now = Number(r.rate[f.arlo]) || 0, before = Number(r.before?.[f.arlo]) || 0, market = Number(r.rate[f.market]) || 0;
        return now > 0 ? (
          <TwoLine main={<span className="inline-flex items-center gap-2">{before > 0 && before !== now && <Growth now={now} before={before} />}{money(now)}</span>} sub={market > 0 ? `market ${money(market)}` : ""} />
        ) : "-";
      },
    })),
    { header: "Saved", width: "24%", cell: (r) => <TwoLine main={r.rate.updatedBy || "-"} sub={dateTime(Number(r.rate.updatedAt) || 0)} /> },
  ];

  const exportCsv = () => downloadCsv(`Rate_History_${district!.name.replace(/\s+/g, "_")}`,
    ["Day", ...RATE_FIELDS.flatMap((f) => [`${f.product} Arloo (INR/${f.unit})`, `${f.product} market (INR/${f.unit})`]), "Saved at", "Saved by"],
    rows.map((r) => [dayLabel(r.day), ...RATE_FIELDS.flatMap((f) => [Number(r.rate[f.arlo]) || "", Number(r.rate[f.market]) || ""]), dateTime(Number(r.rate.updatedAt) || 0), r.rate.updatedBy || ""]));

  return (
    <Page title="Rate History" subtitle="The rates of each day, with the change from the day before."
      actions={<>
        {myStates.length > 1 && <Select label="State" value={placeState} onChange={(v) => { setPlaceState(v); setChosen(""); }} placeholder="All states" className="w-52" options={myStates.map((s) => ({ label: s.name, value: s.id }))} />}
        {districts.length > 1 && <Select label="District" value={id} onChange={setChosen} placeholder="Choose a district" className="w-60" options={stateDistricts.map((d) => ({ label: d.name, value: d.id }))} />}
        <Btn icon={Download} disabled={rows.length === 0} onClick={exportCsv}>Export CSV</Btn>
      </>}>
      {failed && failed === id && <Note tone="rose" title="The rate history could not be loaded">Reload the page to try again.</Note>}
      <Panel title={district?.name || "Rates"} count={district ? rows.length : undefined}>
        {!district ? <Empty title="Choose a district" hint="Its daily rates will show here." />
          : data.id !== id && failed !== id ? <Empty title="Loading..." />
            : <DataTable columns={columns} rows={rows} rowKey={(r) => r.day} empty="No rates saved yet" resetKey={id} />}
      </Panel>
    </Page>
  );
}
