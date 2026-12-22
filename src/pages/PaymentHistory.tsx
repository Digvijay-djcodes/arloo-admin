import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Banknote, CreditCard, Download, IndianRupee, RotateCcw } from "lucide-react";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Btn, Field, Filters, inputClass, Note, Page, Panel, Pill, SearchBox, Select, Spinner, StatCard, Tabs, TwoLine } from "@/components/common/ui";
import { ALL, usePlaceFilter } from "@/components/common/useOrderFilters";
import { useLive, type LiveShop } from "@/context/DataContext";
import { addDays, dayKey, dayLabel, downloadCsv, isPast, money, todayKey } from "@/lib/format";
import { subscribeToPayments, type Payment } from "@/services/payments.service";
import type { Territory } from "@/types/territory";

type Row = Payment & { shopName: string; ownerName: string; phone: string; territory: Territory };
const KIND = { ORDER: "Order", EQUIPMENT: "Equipment", CREDIT: "Credit repaid" };
const PERIODS = [
  { label: "Today", value: "1" }, { label: "Last 7 days", value: "7" }, { label: "Last 30 days", value: "30" },
  { label: "Last 90 days", value: "90" }, { label: "All time", value: ALL }, { label: "Choose dates", value: "CUSTOM" },
];
const isCash = (p: Payment) => /cash/i.test(p.method);

export default function PaymentHistory() {
  const navigate = useNavigate();
  const { orders, shops, shopByUid, directory } = useLive();
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState("PAYMENTS");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState(ALL);
  const [how, setHow] = useState(ALL);
  const [period, setPeriod] = useState("30");
  const [from, setFrom] = useState(addDays(todayKey(), -29));
  const [to, setTo] = useState(todayKey());
  const place = usePlaceFilter();
  useEffect(() => subscribeToPayments(setPayments, () => setFailed(true)), []);

  // A payment belongs where its order was; a credit repayment where the shop is. The rest is not this admin's.
  const mine = useMemo<Row[]>(() => {
    const byOrder = new Map(orders.map((o) => [`${o.uid}|${o.orderNo}`, o]));
    return (payments || []).flatMap((p) => {
      const order = byOrder.get(`${p.uid}|${p.orderId}`), shop = shopByUid.get(p.uid);
      if (!order && !shop) return [];
      return [{
        ...p, territory: (order || shop!).territory, shopName: shop?.shopName || order!.shopName,
        ownerName: shop?.ownerName || order!.ownerName, phone: shop?.ownerPhone || order?.ownerPhone || "",
      }];
    });
  }, [payments, orders, shopByUid]);

  if (!payments && !failed) return <Spinner label="Loading payments..." />;

  const q = search.trim().toLowerCase();
  const [first, last] = period === "CUSTOM" ? [from, to] : period === ALL ? ["", "9999"] : [addDays(todayKey(), 1 - Number(period)), "9999"];
  const rows = mine
    .filter((p) => p.day >= first && p.day <= last && place.matches(p.territory) && (kind === ALL || p.kind === kind)
      && (how === ALL || (how === "CASH") === isCash(p))
      && (!q || `${p.orderId} ${p.transactionId} ${p.invoiceId} ${p.shopName} ${p.phone}`.toLowerCase().includes(q)))
    .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt - a.createdAt);
  const sum = (list: Row[]) => money(list.reduce((n, p) => n + p.amount, 0));

  const debtors = shops
    .filter((s) => s.creditDue > 0 && place.matches(s.territory) && (!q || `${s.shopName} ${s.ownerName} ${s.ownerPhone}`.toLowerCase().includes(q)))
    .sort((a, b) => b.creditDue - a.creditDue);
  const totalDue = debtors.reduce((n, s) => n + s.creditDue, 0);
  const areaOf = (t: Territory) => ({ zone: directory.zone.get(t.zoneId)?.name || "No zone", district: directory.district.get(t.districtId)?.name || "" });

  const columns: Column<Row>[] = [
    { header: "Shop", width: "24%", cell: (p) => <TwoLine main={p.shopName} sub={p.ownerName} /> },
    { header: "For", width: "18%", cell: (p) => <TwoLine main={KIND[p.kind]} sub={p.kind === "CREDIT" ? "" : p.orderId} /> },
    { header: "Area", width: "16%", cell: (p) => <TwoLine main={areaOf(p.territory).zone} sub={areaOf(p.territory).district} /> },
    { header: "Paid on", width: "15%", cell: (p) => <TwoLine main={p.day ? dayLabel(p.day) : "-"} sub={p.when.split(",")[1]?.trim()} /> },
    { header: "How", width: "15%", cell: (p) => <TwoLine main={p.method} sub={p.transactionId} /> },
    { header: "Amount", width: "12%", align: "right", phone: "corner", cell: (p) => <span className="font-black text-slate-900">{money(p.amount)}</span> },
  ];
  const debtColumns: Column<LiveShop>[] = [
    { header: "Shop", width: "28%", cell: (s) => <TwoLine main={s.shopName} sub={s.ownerName} /> },
    { header: "Phone", width: "16%", cell: (s) => s.ownerPhone || "-" },
    { header: "Area", width: "20%", cell: (s) => <TwoLine main={areaOf(s.territory).zone} sub={areaOf(s.territory).district} /> },
    { header: "Status", width: "18%", cell: (s) => (isPast(s.creditDueAt) ? <Pill tone="rose">Due since {dayLabel(dayKey(s.creditDueAt))}</Pill> : <Pill>Not due yet</Pill>) },
    { header: "Credit due", width: "18%", align: "right", phone: "corner", cell: (s) => <TwoLine main={money(s.creditDue)} sub={s.creditLimit > 0 ? `of ${money(s.creditLimit)}` : ""} /> },
  ];

  const exportCsv = () => (tab === "CREDIT"
    ? downloadCsv("Credit_Due", ["Shop", "Owner", "Phone", "District", "Zone", "Credit due (INR)", "Limit (INR)", "Due since"],
      debtors.map((s) => [s.shopName, s.ownerName, s.ownerPhone, areaOf(s.territory).district, areaOf(s.territory).zone, s.creditDue, s.creditLimit, s.creditDueAt ? dayLabel(dayKey(s.creditDueAt)) : ""]))
    : downloadCsv("Payments", ["Shop", "Owner", "Phone", "District", "Zone", "For", "Order", "Invoice", "Transaction", "How", "Paid on", "Amount (INR)"],
      rows.map((p) => [p.shopName, p.ownerName, p.phone, areaOf(p.territory).district, areaOf(p.territory).zone, KIND[p.kind], p.orderId, p.invoiceId, p.transactionId, p.method, p.when, p.amount])));

  return (
    <Page title="Payment History" subtitle="Money that came in, and what shops still owe."
      actions={<Btn icon={Download} onClick={exportCsv} disabled={(tab === "CREDIT" ? debtors : rows).length === 0}>Export CSV</Btn>}>
      {failed && <Note tone="rose" title="Payments could not be loaded">Reload the page to try again.</Note>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Received" value={sum(rows)} hint={`${rows.length} payments`} icon={IndianRupee} tone="orange" />
        <StatCard label="In cash" value={sum(rows.filter(isCash))} hint="taken by drivers" icon={Banknote} tone="green" />
        <StatCard label="Credit repaid" value={sum(rows.filter((p) => p.kind === "CREDIT"))} hint="part of received" icon={RotateCcw} tone="blue" />
        <StatCard label="Credit due now" value={money(totalDue)} hint={`${debtors.length} shops`} icon={CreditCard} tone="rose" onClick={() => setTab("CREDIT")} />
      </div>
      <Tabs value={tab} onChange={setTab} options={[{ label: "Payments", value: "PAYMENTS" }, { label: "Credit due by shop", value: "CREDIT" }]} />
      <Filters active={Boolean(q) || kind !== ALL || how !== ALL || period !== "30" || place.active}
        onClear={() => { setSearch(""); setKind(ALL); setHow(ALL); setPeriod("30"); place.clear(); }}>
        <SearchBox value={search} onChange={setSearch} placeholder={tab === "CREDIT" ? "Search shop, owner or phone" : "Search shop, order or transaction"} className="sm:min-w-64" />
        {place.controls}
        {tab === "PAYMENTS" && <>
          <Select label="Period" value={period} onChange={setPeriod} options={PERIODS} className="sm:w-40" />
          <Select label="For" value={kind} onChange={setKind} className="sm:w-40" options={[{ label: "All types", value: ALL }, ...Object.entries(KIND).map(([value, label]) => ({ value, label }))]} />
          <Select label="How" value={how} onChange={setHow} className="sm:w-40" options={[{ label: "Cash and online", value: ALL }, { label: "Cash", value: "CASH" }, { label: "Online", value: "ONLINE" }]} />
          {period === "CUSTOM" && (
            <div className="flex w-full gap-3 sm:w-auto">
              <Field label="From"><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={inputClass} /></Field>
              <Field label="To"><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={inputClass} /></Field>
            </div>
          )}
        </>}
      </Filters>
      {tab === "PAYMENTS" ? (
        <Panel title="Payments" count={rows.length}>
          <DataTable columns={columns} rows={rows} rowKey={(p) => p.id} onRowClick={(p) => navigate(`/shops/${p.uid}`)}
            empty="No payments found" emptyHint="Try a longer period or clear the filters." resetKey={`${q}|${kind}|${how}|${period}|${from}|${to}|${place.key}`} />
        </Panel>
      ) : (
        <Panel title="Credit due by shop" count={debtors.length}>
          <DataTable columns={debtColumns} rows={debtors} rowKey={(s) => s.uid} onRowClick={(s) => navigate(`/shops/${s.uid}`)} empty="No shop owes credit" resetKey={`${q}|${place.key}`} />
        </Panel>
      )}
    </Page>
  );
}
