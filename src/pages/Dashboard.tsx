import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, CreditCard, IndianRupee, Package, Wallet } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import DataTable, { type Column } from "@/components/common/DataTable";
import Growth from "@/components/common/Growth";
import { Btn, Empty, Page, Panel, StatCard, Tabs, TwoLine } from "@/components/common/ui";
import WorkList from "@/components/dashboard/WorkList";
import { useLive, useMyDistricts, useMyZones, type LiveOrder } from "@/context/DataContext";
import { addDays, dayLabel, money } from "@/lib/format";
import { groupBy, orderDay, splitPeriod, totals } from "@/lib/stats";
import { cn } from "@/lib/utils";

const PERIODS = [{ label: "Today", value: "1" }, { label: "7 days", value: "7" }, { label: "30 days", value: "30" }, { label: "90 days", value: "90" }];
type Level = "STATE" | "DISTRICT" | "ZONE" | "SHOP";
const LEVEL_TITLE: Record<Level, string> = { STATE: "States", DISTRICT: "Districts", ZONE: "Zones", SHOP: "Shops" };
const NONE = "-";

interface AreaRow { id: string; name: string; billed: number; before: number; orders: number; shops: number; due: number }

const kg = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const short = (n: number) => (n >= 1e7 ? `₹${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(1)}L` : n >= 1000 ? `₹${+(n / 1000).toFixed(1)}k` : `₹${n}`);

export default function Dashboard() {
  const navigate = useNavigate();
  const { orders, shops, scope, directory } = useLive();
  const districts = useMyDistricts();
  const zones = useMyZones();
  const [days, setDays] = useState("7");
  // The open area is in the address, so the browser's back button goes one level up
  const [params, setParams] = useSearchParams();
  const stateId = params.get("state") || "", districtId = params.get("district") || "", zoneId = params.get("zone") || "";
  const [showAll, setShowAll] = useState(false);

  // Where the admin's own area starts; a click goes deeper from there
  const role = scope?.role;
  const base: Level = role === "SUPER_ADMIN" ? "STATE" : role === "STATE_ADMIN" || role === "REGIONAL_ADMIN" ? "DISTRICT" : role === "DISTRICT_ADMIN" ? "ZONE" : "SHOP";
  const level: Level = zoneId || base === "SHOP" ? "SHOP" : districtId || base === "ZONE" ? "ZONE" : stateId || base === "DISTRICT" ? "DISTRICT" : "STATE";

  const here = useMemo(() => {
    const inside = (t: { stateId: string; districtId: string; zoneId: string }) =>
      (!stateId || (t.stateId || NONE) === stateId) && (!districtId || (t.districtId || NONE) === districtId) && (!zoneId || (t.zoneId || NONE) === zoneId);
    return { orders: orders.filter((o) => inside(o.territory)), shops: shops.filter((s) => inside(s.territory)) };
  }, [orders, shops, stateId, districtId, zoneId]);

  const period = useMemo(() => {
    const split = splitPeriod(here.orders, Number(days));
    return { ...split, sum: totals(split.now), old: totals(split.previous) };
  }, [here.orders, days]);

  // One day is no line: "Today" is drawn with the week before it
  const trend = useMemo(() => {
    const length = Math.max(Number(days), 7);
    const split = splitPeriod(here.orders, length);
    const byDay = groupBy(split.now, orderDay);
    return Array.from({ length }, (_, i) => {
      const day = addDays(split.start, i), t = totals(byDay.get(day) || []);
      return { day: dayLabel(day), Billed: t.billed, orders: t.orders };
    });
  }, [here.orders, days]);

  const areas = useMemo<AreaRow[]>(() => {
    const idOf = (t: LiveOrder["territory"]) =>
      (level === "STATE" ? t.stateId : level === "DISTRICT" ? t.districtId : t.zoneId) || NONE;
    if (level === "SHOP") return [];
    const nowBy = groupBy(period.now, (o) => idOf(o.territory)), oldBy = groupBy(period.previous, (o) => idOf(o.territory));
    const shopsBy = groupBy(here.shops, (s) => idOf(s.territory));
    const known = level === "STATE" ? directory.states.filter((s) => s.isActive)
      : level === "DISTRICT" ? districts.filter((d) => !stateId || d.stateId === stateId)
        : zones.filter((z) => z.districtId === (districtId || scope?.districtIds[0]));
    const ids = new Set([...known.map((k) => k.id), ...nowBy.keys(), ...oldBy.keys(), ...shopsBy.keys()]);
    const names = level === "STATE" ? directory.state : level === "DISTRICT" ? directory.district : directory.zone;
    return [...ids].map((id) => {
      const t = totals(nowBy.get(id) || []);
      return {
        id, name: names.get(id)?.name || (id === NONE ? `No ${level.toLowerCase()} yet` : "Deleted area"), billed: t.billed,
        before: totals(oldBy.get(id) || []).billed, orders: t.orders, shops: shopsBy.get(id)?.length || 0, due: t.due,
      };
    }).sort((a, b) => b.billed - a.billed || b.orders - a.orders || b.shops - a.shops || a.name.localeCompare(b.name));
  }, [level, period, here.shops, directory, districts, zones, stateId, districtId, scope]);

  const topShops = useMemo(() => {
    const oldBy = groupBy(period.previous, (o) => o.uid);
    return [...groupBy(period.now, (o) => o.uid)].map(([uid, list]) => ({
      uid, name: list[0].shopName, owner: list[0].ownerName, territory: list[0].territory,
      ...totals(list), before: totals(oldBy.get(uid) || []).billed,
    })).filter((s) => s.orders > 0).sort((a, b) => b.billed - a.billed || b.orders - a.orders);
  }, [period]);

  const open = (state: string, district = "", zone = "") => {
    setShowAll(false);
    setParams({ ...(state && { state }), ...(district && { district }), ...(zone && { zone }) });
    document.getElementById("area")?.scrollIntoView();
  };
  const go = (id: string) => (level === "STATE" ? open(id) : level === "DISTRICT" ? open(stateId, id) : open(stateId, districtId, id));
  const up = zoneId ? { to: "zones", go: () => open(stateId, districtId) }
    : districtId ? { to: "districts", go: () => open(stateId) }
      : stateId ? { to: "states", go: () => open("") } : null;
  const trail = [
    { name: scope?.label || "My area", back: () => open("") },
    ...(stateId ? [{ name: directory.state.get(stateId)?.name || "No state", back: () => open(stateId) }] : []),
    ...(districtId ? [{ name: directory.district.get(districtId)?.name || "No district", back: () => open(stateId, districtId) }] : []),
    ...(zoneId ? [{ name: directory.zone.get(zoneId)?.name || "No zone", back: () => {} }] : []),
  ];

  const { sum, old } = period;
  const creditNow = here.shops.reduce((n, s) => n + s.creditDue, 0);
  const visible = showAll ? areas : areas.filter((a, i) => i < 9 && (i < 3 || a.billed > 0 || a.orders > 0 || a.shops > 0));
  const most = Math.max(...areas.map((a) => a.billed), 1);

  const shopColumns: Column<(typeof topShops)[number]>[] = [
    { header: "Shop", width: "30%", cell: (s) => <TwoLine main={s.name} sub={s.owner} /> },
    { header: "Area", width: "22%", cell: (s) => <TwoLine main={directory.zone.get(s.territory.zoneId)?.name || "No zone"} sub={directory.district.get(s.territory.districtId)?.name} /> },
    { header: "Orders", width: "10%", align: "right", cell: (s) => s.orders },
    { header: "Billed", width: "14%", align: "right", phone: "corner", cell: (s) => <span className="font-black text-slate-900">{money(s.billed)}</span> },
    { header: "Not paid", width: "12%", align: "right", cell: (s) => (s.due > 0 ? <span className="text-rose-600">{money(s.due)}</span> : "-") },
    { header: "Growth", width: "12%", align: "right", cell: (s) => <Growth now={s.billed} before={s.before} /> },
  ];

  return (
    <Page title="Dashboard" subtitle="Your work first, then how your area is doing.">
      <WorkList />

      <div id="area" className="scroll-mt-[72px]" />
      <div className={cn("flex flex-col gap-3 py-2 sm:flex-row sm:items-center sm:justify-between", up && "sticky top-[72px] z-30 -mx-2 bg-[#FAFAFB] px-2")}>
        <nav aria-label="Area" className="flex min-w-0 flex-wrap items-center gap-1 text-base font-black text-slate-900 sm:text-lg">
          {up && <Btn icon={ArrowLeft} onClick={up.go} className="mr-2">Back to {up.to}</Btn>}
          {trail.map((t, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-4 w-4 text-slate-400" />}
              {i < trail.length - 1 ? <button type="button" onClick={t.back} className="text-orange-600 hover:underline">{t.name}</button> : <span>{t.name}</span>}
            </span>
          ))}
        </nav>
        <Tabs value={days} onChange={setDays} options={PERIODS} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Billed" value={money(sum.billed)} icon={IndianRupee} tone="orange" extra={<Growth now={sum.billed} before={old.billed} />}
          hint={sum.noBill > 0 ? `${sum.noBill} orders without a bill yet` : "all orders billed"} />
        <StatCard label="Received" value={money(sum.received)} icon={Wallet} tone="green" extra={<Growth now={sum.received} before={old.received} />} hint="cash and online" />
        <StatCard label="Still to come" value={money(sum.credit + sum.due)} icon={CreditCard} tone="rose"
          hint={`${money(sum.credit)} on credit, ${money(sum.due)} not paid`} />
        <StatCard label="Orders" value={sum.orders} icon={Package} tone="blue" extra={<Growth now={sum.orders} before={old.orders} />}
          hint={`${sum.delivered} delivered`} />
      </div>

      <Panel>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] bg-slate-100 md:grid-cols-5">
          {[
            ["Chicken", `${kg(sum.chickenKg)} kg`], ["Mutton", `${kg(sum.muttonKg)} kg`], ["Eggs", `${kg(sum.eggTrays)} trays`],
            ["Ordering shops", `${sum.shops} of ${here.shops.length}`], ["Total credit due now", money(creditNow)],
          ].map(([label, value], i) => (
            <div key={label} className={cn("bg-white px-5 py-4", i === 4 && "col-span-2 md:col-span-1")}>
              <dt className="text-xs font-semibold text-slate-500">{label}</dt>
              <dd className="mt-0.5 text-lg font-black text-slate-900 tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <div className={cn("grid gap-5", level !== "SHOP" && "xl:grid-cols-2")}>
        <Panel title={`Billed per day${days === "1" ? ", last 7 days" : ""}`}>
          <div className="h-[290px] p-4 pl-1">
            {trend.every((d) => d.Billed === 0) ? <Empty title="No bills in this period" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} minTickGap={28} tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(d: string) => d.slice(0, 6)} dy={8} />
                  <YAxis axisLine={false} tickLine={false} width={58} tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={short} />
                  <Tooltip content={({ active, payload }) => (active && payload?.length ? (
                    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 shadow-lg">
                      {payload[0].payload.day}
                      <p className="text-sm font-black text-slate-900">{money(payload[0].payload.Billed)}</p>
                      {payload[0].payload.orders} orders
                    </div>
                  ) : null)} />
                  <Area type="linear" dataKey="Billed" stroke="#f97316" strokeWidth={2} fill="#f97316" fillOpacity={0.12} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>

        {level !== "SHOP" && (
          <Panel title={LEVEL_TITLE[level]} count={areas.filter((a) => a.id !== NONE).length}
            actions={(showAll || visible.length < areas.length) && <Btn size="sm" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : "Show all"}</Btn>}>
            {areas.length === 0 ? <Empty title={`No ${LEVEL_TITLE[level].toLowerCase()} yet`} hint={level === "ZONE" ? "Make them on the Zones page." : undefined} /> : (
              <ul className="stylish-scrollbar max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
                {visible.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => go(a.id)} className="group block w-full px-5 py-3 text-left outline-none hover:bg-orange-50/50 focus-visible:bg-orange-50">
                      <span className="flex items-center justify-between gap-3">
                        <span className="min-w-0 truncate text-sm font-bold text-slate-900 group-hover:text-orange-600">{a.name}</span>
                        <span className="flex shrink-0 items-center gap-2"><Growth now={a.billed} before={a.before} /><span className="text-sm font-black text-slate-900 tabular-nums">{money(a.billed)}</span></span>
                      </span>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <span className="block h-full rounded-full bg-orange-500" style={{ width: `${(a.billed / most) * 100}%` }} />
                      </span>
                      <span className="mt-1.5 block text-xs font-medium text-slate-500">
                        {a.orders} orders · {a.shops} shops{a.due > 0 && <span className="text-rose-600"> · {money(a.due)} not paid</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>

      <Panel title="Top shops" count={topShops.length}>
        <DataTable columns={shopColumns} rows={topShops} rowKey={(s) => s.uid} onRowClick={(s) => navigate(`/shops/${s.uid}`)}
          empty="No orders in this period" resetKey={`${days}|${stateId}|${districtId}|${zoneId}`} pageSize={8} />
      </Panel>
    </Page>
  );
}
