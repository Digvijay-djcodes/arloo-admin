import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Download, IndianRupee, Wallet, XCircle } from "lucide-react";
import OrderList from "@/components/common/OrderList";
import { Btn, Field, Filters, inputClass, Page, Panel, SearchBox, Select, Spinner, StatCard, Tabs } from "@/components/common/ui";
import { ALL, useOrderFilters } from "@/components/common/useOrderFilters";
import { useLive, type LiveOrder } from "@/context/DataContext";
import { addDays, dayKey, dayLabel, downloadCsv, hasAmount, money, parseAmount, todayKey } from "@/lib/format";
import { deliveryDay, isOpen, PAY_LABEL, payState, productName, quantity } from "@/lib/orders";
import { STATUS_LABEL } from "@/services/orders.service";

const PERIODS = [
  { label: "Today", value: "1" }, { label: "Last 7 days", value: "7" }, { label: "Last 30 days", value: "30" },
  { label: "Last 90 days", value: "90" }, { label: "All time", value: ALL }, { label: "Choose dates", value: "CUSTOM" },
];

const orderDay = (o: LiveOrder) => deliveryDay(o) || dayKey(o.createdAt || 0);

export default function OrderHistory() {
  const { loading, orders, directory } = useLive();
  const filters = useOrderFilters({ payment: true });
  const [params] = useSearchParams();
  const [period, setPeriod] = useState(params.has("pay") ? ALL : "7");
  const [from, setFrom] = useState(addDays(todayKey(), -6));
  const [to, setTo] = useState(todayKey());
  const [status, setStatus] = useState(ALL);
  if (loading) return <Spinner label="Loading orders..." />;

  // Someone looking for one order should find it, however old it is
  const [first, last] = period === "CUSTOM" ? [from, to]
    : period === ALL || filters.search.trim() ? ["", "9999"] : [addDays(todayKey(), 1 - Number(period)), "9999"];
  const closed = orders.filter((o) => !isOpen(o) && orderDay(o) >= first && orderDay(o) <= last && filters.matches(o));
  const rows = closed.filter((o) => status === ALL || o.status === status)
    .sort((a, b) => orderDay(b).localeCompare(orderDay(a)) || (b.createdAt || 0) - (a.createdAt || 0));

  const delivered = closed.filter((o) => o.status === "DELIVERED");
  const sum = (list: LiveOrder[]) => list.reduce((n, o) => n + parseAmount(o.total_cost), 0);
  const received = delivered.filter((o) => ["CASH", "ONLINE"].includes(payState(o)));
  const cancelled = closed.length - delivered.length;

  const exportCsv = () => downloadCsv("Order_History",
    ["Order", "Shop", "Owner", "Phone", "District", "Zone", "Product", "Quantity", "Delivery", "Amount (INR)", "Payment", "Status", "Cancel reason", "Driver"],
    rows.map((o) => [
      o.orderNo, o.shopName, o.ownerName, o.ownerPhone || "", directory.district.get(o.territory.districtId)?.name || "",
      directory.zone.get(o.territory.zoneId)?.name || "No zone", productName(o), quantity(o), dayLabel(orderDay(o)),
      hasAmount(o.total_cost) ? parseAmount(o.total_cost) : "Pending", PAY_LABEL[payState(o)], STATUS_LABEL[o.status],
      o.rejectionReason || "", o.deliveryPartnerName || "",
    ]));

  return (
    <Page
      title="Order History" subtitle="Delivered and cancelled orders."
      actions={<Btn icon={Download} onClick={exportCsv} disabled={rows.length === 0}>Export CSV</Btn>}
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Delivered" value={delivered.length} hint="orders" icon={CheckCircle2} tone="green" />
        <StatCard label="Billed" value={money(sum(delivered))} hint="for delivered orders" icon={IndianRupee} tone="orange" />
        <StatCard label="Received" value={money(sum(received))} hint="cash and online" icon={Wallet} tone="blue" />
        <StatCard label="Cancelled" value={cancelled} hint="orders" icon={XCircle} tone="rose" />
      </div>

      <Filters active={filters.active || status !== ALL || period !== "7"} onClear={() => { filters.clear(); setStatus(ALL); setPeriod("7"); }}>
        <SearchBox value={filters.search} onChange={filters.setSearch} placeholder="Search order, shop, owner or phone" className="sm:min-w-64" />
        <Select label="Period" value={period} onChange={setPeriod} options={PERIODS} className="sm:w-44" />
        {filters.controls}
        {period === "CUSTOM" && (
          <div className="flex w-full gap-3 sm:w-auto">
            <Field label="From"><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={inputClass} /></Field>
            <Field label="To"><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={inputClass} /></Field>
          </div>
        )}
      </Filters>

      <Panel
        title="Orders" count={rows.length}
        actions={<Tabs value={status} onChange={setStatus} options={[
          { label: "All", value: ALL }, { label: "Delivered", value: "DELIVERED" }, { label: "Cancelled", value: "CANCELLED" }]} />}
      >
        <OrderList orders={rows} last="both" empty="No orders found" emptyHint="Try a longer period or clear the filters."
          resetKey={`${filters.key}|${period}|${from}|${to}|${status}`} />
      </Panel>
    </Page>
  );
}
