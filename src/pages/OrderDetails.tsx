import { useState } from "react";
import { useNavigate, useParams, useSearchParams, useLocation, Link } from "react-router-dom";
import { ArrowLeft, Phone } from "lucide-react";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import OrderTimeline from "@/components/orders/OrderTimeline";
import DriverMap from "@/components/orders/DriverMap";
import { AssignDialog, ConfirmDialog, InputDialog } from "@/components/orders/OrderDialogs";
import OrderList, { PayPill } from "@/components/common/OrderList";
import { Btn, Empty, Note, Panel, Pill, Spinner } from "@/components/common/ui";
import { run } from "@/components/common/run";
import { useLive, type LiveOrder } from "@/context/DataContext";
import { dateTime, hasAmount, money, moneyOrPending, parseAmount } from "@/lib/format";
import { dayName, deliveryDay, isLate, payState, productKind, productName, quantity } from "@/lib/orders";
import { can } from "@/lib/permissions";
import { logActivity } from "@/services/activity.service";
import { assignDeliveryPartner, changeOrderStatus, markRefunded, markShopFieldVerified, setCageBill } from "@/services/orders.service";
import { territoryLabel } from "@/services/territory.service";

const CANCEL_REASONS = ["Out of stock", "Delivery not available", "Duplicate order", "Payment issue", "Shop asked to cancel"];
const FAIL_REASONS = ["Shop was closed", "Shop did not answer", "Shop refused the goods", "Vehicle problem", "Wrong address"];

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-black uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm font-bold text-slate-800">{children || "-"}</dd>
    </div>
  );
}

const Facts = ({ children }: { children: React.ReactNode }) => (
  <dl className="grid grid-cols-2 gap-x-5 gap-y-5 p-5 sm:grid-cols-3">{children}</dl>
);

export default function OrderDetails() {
  const { orderNo = "" } = useParams();
  const [params] = useSearchParams();
  const { loading, orders } = useLive();
  const history = useLocation().pathname.startsWith("/order-history");
  const back = history ? "/order-history" : "/live-orders/shops";

  if (loading) return <Spinner label="Loading order..." />;
  const shop = params.get("shop");
  const found = orders.filter((o) => o.orderNo === orderNo && (!shop || o.uid === shop));
  const top = (
    <Link to={back} className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-orange-600">
      <ArrowLeft className="h-4 w-4" /> {history ? "Order History" : "Live Orders"}
    </Link>
  );

  if (found.length === 0) {
    return <div className="mx-auto max-w-7xl space-y-4">{top}<Panel><Empty title="Order not found" hint="It does not exist, or it is outside your area." /></Panel></div>;
  }
  if (found.length > 1) {
    return (
      <div className="mx-auto max-w-7xl space-y-4">
        {top}
        <Panel title={`Orders numbered ${orderNo}`} count={found.length}>
          <p className="px-5 pt-4 text-sm font-medium text-slate-500">More than one shop has an order with this number. Choose the right one.</p>
          <OrderList orders={found} empty="" />
        </Panel>
      </div>
    );
  }
  return <div className="mx-auto max-w-7xl space-y-5">{top}<Details key={found[0].path} order={found[0]} /></div>;
}

type DialogName = "" | "confirm" | "cancel" | "assign" | "out" | "delivered" | "failed" | "bill" | "refund";

function Details({ order }: { order: LiveOrder }) {
  const navigate = useNavigate();
  const { actor, directory, scope, shopByUid, shopPoint } = useLive();
  const [dialog, setDialog] = useState<DialogName>("");
  const close = () => setDialog("");

  const shop = shopByUid.get(order.uid);
  const kind = productKind(order);
  const where = territoryLabel(directory, order.territory);
  const phone = order.ownerPhone || shop?.ownerPhone || "";
  const paid = order.paymentSettled === true;
  const log = (text: string) => logActivity(actor, "ORDER", `${order.orderNo} (${order.shopName}): ${text}`, order.territory);

  const step = (to: "CONFIRMED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED", done: string, reason = "") =>
    run(async () => {
      await changeOrderStatus(order, to, order.territory, actor, reason);
      log(reason ? `${done} ${reason}` : done);
      if (to === "DELIVERED") markShopFieldVerified(order.uid, actor).catch((e) => console.error("Field check was not saved", e));
    }, done);

  const cancellable = order.status !== "DELIVERED" && order.status !== "CANCELLED";
  const needsCageBill = kind === "CAGE" && !hasAmount(order.total_cost) && order.status !== "CANCELLED" && order.status !== "PLACED";

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-black tracking-tight text-slate-900">{order.orderNo}</h1>
        <OrderStatusBadge status={order.status} />
        {isLate(order) && <Pill tone="rose">Late</Pill>}
        {order.territory.zoneId ? <Pill tone="orange">{where}</Pill> : <Pill tone="amber">No zone{where && ` · ${where}`}</Pill>}
      </div>

      {order.deliveryFailReason && order.status === "CONFIRMED" && (
        <Note tone="rose" title="The last delivery failed">{order.deliveryFailReason}. Assign a driver again.</Note>
      )}
      {order.deliveryIssue && order.status === "ASSIGNED" && (
        <Note tone="rose" title="The driver could not deliver">{order.deliveryIssue}. Send the same driver again, or change the driver.</Note>
      )}
      {order.refundStatus === "PENDING" && (
        <Note tone="rose" title={order.refundKind === "CREDIT" ? `Take ${money(order.refundAmount || 0)} off the shop's credit` : `Refund ${money(order.refundAmount || 0)} to the shop`}>
          This order was already settled when it was cancelled. Nothing is refunded automatically.
        </Note>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 space-y-5 xl:col-span-2">
          <Panel>
            <div className="stylish-scrollbar overflow-x-auto px-5 py-4"><OrderTimeline status={order.status} /></div>
            <p className="border-t border-slate-100 px-5 py-3 text-xs font-medium text-slate-500">
              Last change {dateTime(order.updatedAt || order.createdAt)}{order.updatedByName && ` by ${order.updatedByName}`}
            </p>
          </Panel>

          <Panel title="Product">
            {order.isEquipment ? (
              <ul className="divide-y divide-slate-100 px-5">
                {order.items?.map((item, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <span className="min-w-0"><span className="block break-words font-bold text-slate-800">{item.name}</span>
                      <span className="text-xs font-medium text-slate-500">{item.quantity} × {money(item.price)}</span></span>
                    <span className="font-black tabular-nums text-slate-900">{money((item.quantity || 0) * (item.price || 0))}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Facts>
                <Fact label="Product">{productName(order)}</Fact>
                <Fact label="Quantity">{quantity(order)}</Fact>
                {kind === "EGG"
                  ? <Fact label="Rate per tray">{hasAmount(order.price_per_tray) ? money(parseAmount(order.price_per_tray)) : "Not set yet"}</Fact>
                  : kind !== "CAGE" && <Fact label="Rate per kg">{hasAmount(order.price_per_kg) ? money(parseAmount(order.price_per_kg)) : "Not set yet"}</Fact>}
                {order.split_weight && <Fact label="Split">{order.split_weight}</Fact>}
                {kind === "MUTTON" && <Fact label="Goats">{order.goat_count}</Fact>}
                {kind === "CAGE" && <>
                  <Fact label="Birds per cage">{order.birds_per_cage}</Fact>
                  <Fact label="Weight range">{order.cage_range}</Fact>
                </>}
                {Boolean(order.total_birds) && <Fact label="Total birds">{order.total_birds}</Fact>}
              </Facts>
            )}
          </Panel>

          <Panel title="Shop" actions={shop && <Btn size="sm" onClick={() => navigate(`/shops/${order.uid}`)}>Open shop</Btn>}>
            <Facts>
              <Fact label="Name">{order.shopName}</Fact>
              <Fact label="Owner">{order.ownerName}</Fact>
              <Fact label="Phone">{phone && <a href={`tel:${phone}`} className="text-orange-600 hover:underline">{phone}</a>}</Fact>
              <Fact label="Delivery day">{dayName(deliveryDay(order))}{order.delivery_time && `, ${order.delivery_time}`}</Fact>
              <Fact label="Placed">{dateTime(order.createdAt)}</Fact>
              {shop && <Fact label="Credit due">{money(shop.creditDue)}</Fact>}
              <div className="col-span-2 sm:col-span-3"><Fact label="Address">{order.shopAddress || shop?.address}</Fact></div>
            </Facts>
          </Panel>

          {order.status === "CANCELLED" ? (
            <Panel title="Cancellation">
              <Facts>
                <Fact label="Reason">{order.rejectionReason}</Fact>
                <Fact label="Cancelled by">{order.cancelledBy}</Fact>
                <Fact label="Cancelled at">{dateTime(order.cancelledAt)}</Fact>
                {order.refundStatus === "DONE" && <>
                  <Fact label="Refunded">{money(order.refundAmount || 0)}</Fact>
                  <Fact label="Reference">{order.refundReference}</Fact>
                  <Fact label="Refunded by">{order.refundedByName}</Fact>
                </>}
              </Facts>
            </Panel>
          ) : order.deliveryPartnerId && (<>
            {order.status === "OUT_FOR_DELIVERY" && order.driverTripId && (
              <DriverMap tripId={order.driverTripId} shopUid={order.uid} shop={shopPoint.get(order.uid)} shopName={order.shopName} />
            )}
            <Panel title="Delivery">
              <Facts>
                <Fact label={order.driverName || order.assignedDriverName ? "Vehicle owner" : "Driver"}>{order.deliveryPartnerName}</Fact>
                {!order.driverName && order.assignedDriverName && (
                  <>
                    <Fact label="Driver">{order.assignedDriverName}{order.assignedVehicleNo && ` · ${order.assignedVehicleNo}`}</Fact>
                    <Fact label="Driver phone">{order.assignedDriverPhone && <a href={`tel:${order.assignedDriverPhone}`} className="text-orange-600 hover:underline">{order.assignedDriverPhone}</a>}</Fact>
                  </>
                )}
                <Fact label="Phone">{order.deliveryPartnerPhone && <a href={`tel:${order.deliveryPartnerPhone}`} className="text-orange-600 hover:underline">{order.deliveryPartnerPhone}</a>}</Fact>
                {order.driverName && <>
                  <Fact label="Driver">{order.driverName}{order.vehicleNo && ` · ${order.vehicleNo}`}</Fact>
                  <Fact label="Driver phone">{order.driverPhone && <a href={`tel:${order.driverPhone}`} className="text-orange-600 hover:underline">{order.driverPhone}</a>}</Fact>
                </>}
                <Fact label="Assigned">{dateTime(order.assignedAt)}{order.assignedByName && ` by ${order.assignedByName}`}</Fact>
              </Facts>
            </Panel>
          </>)}
        </div>

        <Panel title="Bill" className="xl:sticky xl:top-[92px]">
          <div className="space-y-4 p-5">
            <div>
              <p className="text-3xl font-black tabular-nums text-slate-900">{moneyOrPending(order.total_cost)}</p>
              {!hasAmount(order.total_cost) && order.status !== "CANCELLED" && (
                <p className="mt-1 text-sm font-medium text-slate-500">
                  {kind === "CAGE" ? "Cages have no daily rate. Enter the bill by hand." : "The bill is made after delivery, at the rate of the day after the order was placed."}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PayPill order={order} />
              {payState(order) !== "CANCELLED" && <span className="text-xs font-medium text-slate-500">
                {order.settledVia || order.payment_method}{paid && order.paymentSettledAt ? ` · ${dateTime(order.paymentSettledAt)}` : ""}
              </span>}
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              {order.status === "PLACED" && <Btn variant="success" className="w-full" onClick={() => setDialog("confirm")}>Confirm order</Btn>}
              {order.status === "CONFIRMED" && <Btn variant="primary" className="w-full" onClick={() => setDialog("assign")}>Assign driver</Btn>}
              {order.status === "ASSIGNED" && <Btn variant="primary" className="w-full" onClick={() => setDialog("out")}>Out for delivery</Btn>}
              {order.status === "OUT_FOR_DELIVERY" && <>
                <Btn variant="success" className="w-full" onClick={() => setDialog("delivered")}>Mark delivered</Btn>
                <Btn className="w-full" onClick={() => setDialog("failed")}>Delivery failed</Btn>
              </>}
              {(order.status === "ASSIGNED" || order.status === "OUT_FOR_DELIVERY") && <Btn className="w-full" onClick={() => setDialog("assign")}>Change driver</Btn>}
              {needsCageBill && <Btn variant="primary" className="w-full" onClick={() => setDialog("bill")}>Enter cage bill</Btn>}
              {order.refundStatus === "PENDING" && can(scope?.role, "settleRefunds") && (
                <Btn variant="primary" className="w-full" onClick={() => setDialog("refund")}>Mark refund as done</Btn>
              )}
              {phone && <a href={`tel:${phone}`} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:border-orange-300 hover:text-orange-600"><Phone className="h-4 w-4" /> Call shop</a>}
              {cancellable && <Btn variant="softDanger" className="w-full" onClick={() => setDialog("cancel")}>Cancel order</Btn>}
            </div>
          </div>
        </Panel>
      </div>

      {dialog === "confirm" && <ConfirmDialog title="Confirm this order?" confirm="Confirm order" onClose={close}
        text={<>{quantity(order)} {productName(order)} for {order.shopName}. The shop gets a message.</>}
        onConfirm={() => step("CONFIRMED", "Order confirmed.")} />}
      {dialog === "out" && <ConfirmDialog title="Send out for delivery?" confirm="Out for delivery" onClose={close}
        text={<>{order.deliveryPartnerName} is leaving with this order. The shop gets a message.</>}
        onConfirm={() => step("OUT_FOR_DELIVERY", "Order is out for delivery.")} />}
      {dialog === "delivered" && <ConfirmDialog title="Mark as delivered?" confirm="Mark delivered" onClose={close}
        text="This adds the goods to the shop's stock and starts its bill. It cannot be undone."
        onConfirm={() => step("DELIVERED", "Order delivered.")} />}
      {dialog === "failed" && <ConfirmDialog title="Delivery failed?" confirm="Save" reasons={FAIL_REASONS} onClose={close}
        text="The driver becomes free and the order waits for a driver again."
        onConfirm={(reason) => step("CONFIRMED", "Delivery failed.", reason)} />}
      {dialog === "cancel" && <ConfirmDialog title="Cancel this order?" confirm="Cancel order" danger reasons={CANCEL_REASONS} onClose={close}
        text={paid ? <><b>{moneyOrPending(order.total_cost)} is already settled.</b> It goes to the refund list, because nothing is refunded automatically.</> : "This cannot be undone."}
        onConfirm={(reason) => step("CANCELLED", "Order cancelled.", reason)} />}
      {dialog === "assign" && <AssignDialog order={order} onClose={close}
        onAssign={(p, d) => {
          const who = d ? `${d.name} (${d.vehicleNo}) of ${p.name}` : p.name;
          return run(async () => { await assignDeliveryPartner(order, p, order.territory, actor, d); log(`Assigned to ${who}`); }, `Assigned to ${who}.`);
        }} />}
      {dialog === "bill" && <InputDialog title="Cage bill" label="Bill amount (₹)" numeric confirm="Save bill" onClose={close}
        text={`${quantity(order)}, ${order.total_birds || 0} birds, ${order.cage_range || "no weight range"}. The amount cannot be changed later.`}
        onConfirm={(v) => run(async () => { await setCageBill(order, Number(v), actor); log(`Cage bill ${money(Number(v))}`); }, "Bill saved.")} />}
      {dialog === "refund" && <InputDialog title="Refund done?" label="Payment reference" confirm="Mark as done" onClose={close}
        text={`Only after you have ${order.refundKind === "CREDIT" ? "taken" : "sent"} ${money(order.refundAmount || 0)}${order.refundKind === "CREDIT" ? " off the shop's credit" : " to the shop"}.`}
        onConfirm={(v) => run(async () => {
          await markRefunded(order, v, actor);
          logActivity(actor, "REFUND", `${order.orderNo} (${order.shopName}): refunded ${money(order.refundAmount || 0)}, reference ${v}`, order.territory);
        }, "Refund closed.")} />}
    </>
  );
}
