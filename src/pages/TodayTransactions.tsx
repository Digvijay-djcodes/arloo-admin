import { useSearchParams } from "react-router-dom";
import { Banknote, CreditCard, Download, Smartphone, Wallet } from "lucide-react";
import OrderList from "@/components/common/OrderList";
import { Btn, Filters, Page, Panel, SearchBox, StatCard, Tabs } from "@/components/common/ui";
import { useOrderFilters } from "@/components/common/useOrderFilters";
import { useLive, type LiveOrder } from "@/context/DataContext";
import { dayKey, dayLabel, downloadCsv, hasAmount, money, parseAmount, todayKey } from "@/lib/format";
import { PAY_LABEL, payState, productName, quantity } from "@/lib/orders";
import { orderDay } from "@/lib/stats";

const TABS = ["ALL", "CASH", "ONLINE", "CREDIT", "DUE", "NO_BILL", "REFUND"];
const LABEL: Record<string, string> = { ...PAY_LABEL, ALL: "All", CASH: "Cash", ONLINE: "Online", CREDIT: "Credit", REFUND: "Refunds to give" };

export default function TodayTransactions() {
  const { orders, directory } = useLive();
  const [params, setParams] = useSearchParams();
  const filters = useOrderFilters();
  const today = todayKey();

  // Delivered today, or settled today for an earlier delivery
  const settledToday = (o: LiveOrder) => Boolean(o.paymentSettledAt) && dayKey(o.paymentSettledAt!) === today;
  const shown = orders.filter(filters.matches);
  const todays = shown.filter((o) => o.status === "DELIVERED" && (orderDay(o) === today || settledToday(o)));
  const refunds = shown.filter((o) => o.refundStatus === "PENDING");
  const listOf = (tab: string) => (tab === "REFUND" ? refunds : tab === "ALL" ? todays : todays.filter((o) => payState(o) === tab));

  const tab = TABS.includes(params.get("tab") || "") ? params.get("tab")! : "ALL";
  const show = (value: string) => setParams((p) => { p.set("tab", value); return p; }, { replace: true });
  const rows = [...listOf(tab)].sort((a, b) => (b.paymentSettledAt || b.updatedAt || 0) - (a.paymentSettledAt || a.updatedAt || 0));
  const sum = (value: string) => money(listOf(value).reduce((n, o) => n + parseAmount(o.total_cost), 0));
  const hint = (value: string) => `${listOf(value).length} orders`;

  const exportCsv = () => downloadCsv(`Transactions_${LABEL[tab].replace(/\W+/g, "_")}`,
    ["Order", "Shop", "Owner", "Phone", "District", "Zone", "Product", "Quantity", "Delivery", "Amount (INR)", "Payment", "How", "Refund (INR)"],
    rows.map((o) => [
      o.orderNo, o.shopName, o.ownerName, o.ownerPhone || "", directory.district.get(o.territory.districtId)?.name || "",
      directory.zone.get(o.territory.zoneId)?.name || "No zone", productName(o), quantity(o), dayLabel(orderDay(o)),
      hasAmount(o.total_cost) ? parseAmount(o.total_cost) : "Pending", PAY_LABEL[payState(o)], o.settledVia || o.payment_method, o.refundAmount || "",
    ]));

  return (
    <Page title="Today's Transactions" subtitle={`Delivered or paid on ${dayLabel(today)}.`}
      actions={<Btn icon={Download} onClick={exportCsv} disabled={rows.length === 0}>Export CSV</Btn>}>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Cash" value={sum("CASH")} hint={hint("CASH")} icon={Banknote} tone="green" onClick={() => show("CASH")} />
        <StatCard label="Online" value={sum("ONLINE")} hint={hint("ONLINE")} icon={Smartphone} tone="blue" onClick={() => show("ONLINE")} />
        <StatCard label="Credit" value={sum("CREDIT")} hint={hint("CREDIT")} icon={CreditCard} tone="purple" onClick={() => show("CREDIT")} />
        <StatCard label="Not paid" value={sum("DUE")} hint={hint("DUE")} icon={Wallet} tone="rose" onClick={() => show("DUE")} />
      </div>
      <Filters active={filters.active} onClear={filters.clear}>
        <SearchBox value={filters.search} onChange={filters.setSearch} placeholder="Search order, shop, owner or phone" className="sm:min-w-64" />
        {filters.controls}
      </Filters>
      <Tabs value={tab} onChange={show} options={TABS.map((t) => ({ value: t, label: `${LABEL[t]} (${listOf(t).length})` }))} />
      <Panel title={LABEL[tab]} count={rows.length}>
        <OrderList orders={rows} last="payment" resetKey={`${tab}|${filters.key}`}
          empty={tab === "REFUND" ? "No refunds to give" : "No transactions here today"}
          emptyHint={tab === "REFUND" ? "Orders that are cancelled after payment show here." : undefined} />
      </Panel>
    </Page>
  );
}
