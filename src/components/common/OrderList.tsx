import { useNavigate } from "react-router-dom";
import DataTable, { type Column } from "@/components/common/DataTable";
import { Pill, TwoLine, type Tone } from "@/components/common/ui";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { useLive, type LiveOrder } from "@/context/DataContext";
import { dayKey, dayLabel, moneyOrPending } from "@/lib/format";
import { dayName, deliveryDay, isLate, orderLink, PAY_LABEL, payState, productName, quantity, type PayState } from "@/lib/orders";

const PAY_TONE: Record<PayState, Tone> = {
  NO_BILL: "slate", DUE: "rose", CASH: "green", ONLINE: "green", CREDIT: "purple", CANCELLED: "slate",
};

export const PayPill = ({ order }: { order: LiveOrder }) => {
  const state = payState(order);
  return <Pill tone={PAY_TONE[state]}>{PAY_LABEL[state]}</Pill>;
};

/** Orders, in the same table everywhere. */
export default function OrderList({ orders, empty, emptyHint, resetKey, pageSize, last = "status" }: {
  orders: LiveOrder[]; empty: string; emptyHint?: string; resetKey?: string; pageSize?: number;
  /** What the last column says: how far the order is, or how it was paid. */
  last?: "status" | "payment" | "both";
}) {
  const navigate = useNavigate();
  const { directory } = useLive();

  const columns: Column<LiveOrder>[] = [
    {
      header: "Order",
      cell: (o) => <TwoLine main={o.orderNo} sub={o.createdAt ? dayLabel(dayKey(o.createdAt)) : ""} />,
    },
    { header: "Shop", cell: (o) => <TwoLine main={o.shopName} sub={o.ownerName} /> },
    {
      header: "Zone",
      cell: (o) => (o.territory.zoneId
        ? <TwoLine main={directory.zone.get(o.territory.zoneId)?.name || "-"} sub={directory.district.get(o.territory.districtId)?.name} />
        : <Pill tone="amber">No zone</Pill>),
    },
    { header: "Product", cell: (o) => <TwoLine main={productName(o)} sub={quantity(o)} /> },
    {
      header: "Delivery",
      cell: (o) => <TwoLine main={isLate(o) ? <span className="text-rose-600">Late</span> : dayName(deliveryDay(o))}
        sub={isLate(o) ? dayLabel(deliveryDay(o)) : (o.delivery_time || "").replaceAll(":00", "")} />,
    },
    { header: "Amount", cell: (o) => <span className="font-black text-slate-900">{moneyOrPending(o.total_cost)}</span> },
    ...(last !== "status" ? [{ header: "Payment", phone: last === "payment" ? "corner" : undefined, cell: (o) => <PayPill order={o} /> } as Column<LiveOrder>] : []),
    ...(last !== "payment" ? [{ header: "Status", phone: "corner", cell: (o) => <OrderStatusBadge status={o.status} /> } as Column<LiveOrder>] : []),
  ];

  return (
    <DataTable
      columns={columns} rows={orders} rowKey={(o) => o.path} onRowClick={(o) => navigate(orderLink(o))}
      empty={empty} emptyHint={emptyHint} resetKey={resetKey} pageSize={pageSize}
    />
  );
}
