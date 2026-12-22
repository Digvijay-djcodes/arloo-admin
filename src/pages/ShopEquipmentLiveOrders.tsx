import { useSearchParams } from "react-router-dom";
import { AlertCircle, Clock, Download, Truck, UserPlus } from "lucide-react";
import OrderList from "@/components/common/OrderList";
import { Btn, Filters, Page, Panel, SearchBox, Spinner, StatCard, Tabs } from "@/components/common/ui";
import { useOrderFilters } from "@/components/common/useOrderFilters";
import { useLive, type LiveOrder } from "@/context/DataContext";
import { addDays, dayLabel, downloadCsv, hasAmount, parseAmount, todayKey } from "@/lib/format";
import { byUrgency, deliveryDay, isFailed, isLate, isOpen, productName, quantity } from "@/lib/orders";
import { STATUS_LABEL } from "@/services/orders.service";

const today = () => todayKey();

/** The steps of the work, as tabs. */
const VIEWS: { value: string; label: string; test: (o: LiveOrder) => boolean }[] = [
  { value: "all", label: "All open", test: () => true },
  { value: "new", label: "To confirm", test: (o) => o.status === "PLACED" },
  { value: "driver", label: "Needs driver", test: (o) => o.status === "CONFIRMED" },
  { value: "road", label: "With driver", test: (o) => o.status === "ASSIGNED" || o.status === "OUT_FOR_DELIVERY" },
  { value: "failed", label: "Failed", test: (o) => isFailed(o) },
  { value: "late", label: "Late", test: (o) => isLate(o) },
  { value: "today", label: "For today", test: (o) => deliveryDay(o) === today() },
  { value: "tomorrow", label: "For tomorrow", test: (o) => deliveryDay(o) === addDays(today(), 1) },
];

export default function ShopEquipmentLiveOrders() {
  const { loading, orders, directory } = useLive();
  const [params, setParams] = useSearchParams();
  const filters = useOrderFilters();
  if (loading) return <Spinner label="Loading orders..." />;

  const view = VIEWS.find((v) => v.value === params.get("view")) || VIEWS[0];
  const show = (value: string) => setParams((p) => { p.set("view", value); return p; }, { replace: true });
  const open = orders.filter(isOpen).filter(filters.matches);
  const count = (value: string) => open.filter(VIEWS.find((v) => v.value === value)!.test).length;
  const rows = open.filter(view.test).sort(byUrgency);

  const exportCsv = () => downloadCsv("Live_Orders",
    ["Order", "Shop", "Owner", "Phone", "District", "Zone", "Product", "Quantity", "Delivery", "Amount (INR)", "Status", "Driver"],
    rows.map((o) => [
      o.orderNo, o.shopName, o.ownerName, o.ownerPhone || "", directory.district.get(o.territory.districtId)?.name || "",
      directory.zone.get(o.territory.zoneId)?.name || "No zone", productName(o), quantity(o),
      deliveryDay(o) ? dayLabel(deliveryDay(o)) : "", hasAmount(o.total_cost) ? parseAmount(o.total_cost) : "Pending",
      STATUS_LABEL[o.status], o.deliveryPartnerName || "",
    ]));

  return (
    <Page
      title="Live Orders" subtitle="Open orders, the most urgent first."
      actions={<Btn icon={Download} onClick={exportCsv} disabled={rows.length === 0}>Export CSV</Btn>}
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="To confirm" value={count("new")} hint="New orders" icon={AlertCircle} tone="orange" onClick={() => show("new")} />
        <StatCard label="Needs driver" value={count("driver")} hint="Confirmed, no driver" icon={UserPlus} tone="amber" onClick={() => show("driver")} />
        <StatCard label="With driver" value={count("road")} hint="Assigned or on the way" icon={Truck} tone="blue" onClick={() => show("road")} />
        <StatCard label="Late" value={count("late")} hint="Delivery day has passed" icon={Clock} tone="rose" onClick={() => show("late")} />
      </div>

      <Filters active={filters.active} onClear={filters.clear}>
        <SearchBox value={filters.search} onChange={filters.setSearch} placeholder="Search order, shop, owner or phone" className="sm:min-w-64" />
        {filters.controls}
      </Filters>

      <Tabs value={view.value} onChange={show} options={VIEWS.map((v) => ({ value: v.value, label: `${v.label} (${count(v.value)})` }))} />

      <Panel title={view.label} count={rows.length}>
        <OrderList orders={rows} empty="No open orders here" resetKey={`${view.value}|${filters.key}`} />
      </Panel>
    </Page>
  );
}
