import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { 
  ArrowLeft, Package, Store, Clock, ShieldCheck, 
  CreditCard, Truck, Calendar, XCircle, Receipt,
  AlertCircle, Wallet, Wrench, UtensilsCrossed, ShieldAlert
} from "lucide-react";
import { toast } from "sonner"; 
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase"; 
import { getOrderByOrderNo, updateOrderStatus, assignDeliveryPartner, markShopFieldVerified } from "@/services/orders.service";
import { isRecordInAdminScope } from "@/services/territory.service";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import OrderTimeline from "@/components/orders/OrderTimeline";
import OrderActions from "@/components/orders/OrderActions";
import type { Order } from "@/types/order";
import ConfirmOrderDialog from "@/components/orders/ConfirmOrderDialog";
import RejectOrderDialog from "@/components/orders/RejectOrderDialog";
import AssignDeliveryPartnerDialog from "@/components/orders/AssignDeliveryPartnerDialog";
import OutForDeliveryDialog from "@/components/orders/OutForDeliveryDialog";
import MarkDeliveredDialog from "@/components/orders/MarkDeliveredDialog";
import { useAuth } from "@/context/AuthContext";

const formatCurrency = (amount: string | number | undefined) => {
  if (amount === undefined || amount === null || amount === "PENDING") return "Pending";
  const num = Number(String(amount).replace(/[^0-9.]/g, ""));
  if (isNaN(num)) return amount;
  return `₹${num.toLocaleString("en-IN")}`;
};

const DataField = ({ label, value, highlight = false }: { label: string, value: React.ReactNode, highlight?: boolean }) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</span>
    <span className={`text-[14px] leading-relaxed ${highlight ? 'font-black text-slate-900' : 'font-bold text-slate-700'} break-words`}>
      {value || <span className="text-slate-300 italic">-</span>}
    </span>
  </div>
);

export default function OrderDetails() {
  const { user, adminData, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { orderNo } = useParams();
  
  const [order, setOrder] = useState<Order>();
  const [resolvedZoneName, setResolvedZoneName] = useState<string>("");
  const [outOfScope, setOutOfScope] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creditInfo, setCreditInfo] = useState<{totalCredit: number, creditLimit: number} | null>(null);

  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [outForDeliveryDialogOpen, setOutForDeliveryDialogOpen] = useState(false);
  const [deliveredDialogOpen, setDeliveredDialogOpen] = useState(false);

  const adminName = adminData?.employeeName || user?.displayName || user?.email || "Admin";
  const currentAdminId = user?.uid || "Unknown ID";

  const isHistory = location.pathname.includes("/order-history");
  const backPath = isHistory ? "/order-history" : "/live-orders/shops";
  const backLabel = isHistory ? "Back to Order History" : "Back to Shop & Equipment";

  useEffect(() => {
    async function loadData() {
      if (!orderNo || authLoading) return;
      const firebaseOrder = await getOrderByOrderNo(orderNo);
      if (firebaseOrder) {
        // Resolve territory from order or matching shop record
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const raw = firebaseOrder as any;
        let stateId = raw.stateId || "";
        let districtId = raw.districtId || "";
        let zoneId = raw.zoneId || "";
        let zoneName = raw.zoneName || "";

        if (!stateId && !districtId && !zoneId) {
          try {
            const shopsSnap = await getDocs(collection(db, "shops"));
            const buyerUid = String(raw.uid || raw.userId || raw.firebaseUid || raw.shopId || "");
            const shopNameLower = String(firebaseOrder.shopName || "").trim().toLowerCase();

            shopsSnap.forEach((docSnap) => {
              const s = docSnap.data();
              const matchesId = buyerUid && (docSnap.id === buyerUid || String(s.userId) === buyerUid);
              const matchesName = shopNameLower && String(s.shopName || "").trim().toLowerCase() === shopNameLower;
              if (matchesId || matchesName) {
                stateId = s.stateId || stateId;
                districtId = s.districtId || districtId;
                zoneId = s.zoneId || zoneId;
                zoneName = s.zoneName || zoneName;
              }
            });
          } catch (err) {
            console.error("Failed to resolve shop territory:", err);
          }
        }

        if (adminData && !isRecordInAdminScope({ stateId, districtId, zoneId }, adminData)) {
          setOutOfScope(true);
          setLoading(false);
          return;
        }

        setResolvedZoneName(zoneName);
        setOrder(firebaseOrder);

        const paymentStr = String(firebaseOrder.payment_method || "").toLowerCase();
        const isCredit = paymentStr.includes("pay later") || paymentStr.includes("credit");
        if (isCredit && firebaseOrder.userId) {
          try {
            const q = query(collection(db, "creditInfo"), where("userId", "==", firebaseOrder.userId));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
              const data = querySnapshot.docs[0].data();
              setCreditInfo({ totalCredit: Number(data.totalCredit) || 0, creditLimit: Number(data.creditLimit) || 0 });
            }
          } catch (error) { console.error("Error fetching credit info:", error); }
        }
      }
      setLoading(false);
    }
    loadData();
  }, [orderNo, adminData, authLoading]);

  const handleConfirmOrder = () => {
    if (!order) return;
    const updatePromise = updateOrderStatus(order.orderNo, { status: "CONFIRMED" }, currentAdminId, adminName);
    toast.promise(updatePromise, {
      loading: "Confirming order...",
      success: () => {
        setOrder({ ...order, status: "CONFIRMED", updatedByName: adminName, updatedAt: Date.now() });
        setConfirmDialogOpen(false);
        return `Order #${order.orderNo} confirmed successfully!`;
      },
      error: "Failed to confirm order."
    });
  };

  const handleRejectOrder = (reason: string) => {
    if (!order) return;
    const updatePromise = updateOrderStatus(order.orderNo, { status: "CANCELLED", rejectionReason: reason, cancelledBy: adminName, cancelledAt: Date.now() }, currentAdminId, adminName);
    toast.promise(updatePromise, {
      loading: "Rejecting order...",
      success: () => {
        setOrder({ ...order, status: "CANCELLED", rejectionReason: reason, cancelledBy: adminName, cancelledAt: Date.now(), updatedByName: adminName, updatedAt: Date.now() });
        setRejectDialogOpen(false);
        return `Order #${order.orderNo} has been cancelled.`;
      },
      error: "Failed to reject order."
    });
  };

  const handleOutForDelivery = () => {
    if (!order) return;
    const updatePromise = updateOrderStatus(order.orderNo, { status: "OUT_FOR_DELIVERY" }, currentAdminId, adminName);
    toast.promise(updatePromise, {
      loading: "Dispatching order...",
      success: () => {
        setOrder({ ...order, status: "OUT_FOR_DELIVERY", updatedByName: adminName, updatedAt: Date.now() });
        setOutForDeliveryDialogOpen(false);
        return `Order #${order.orderNo} is out for delivery!`;
      },
      error: "Failed to dispatch order."
    });
  };

  const handleDelivered = () => {
    if (!order) return;
    const updatePromise = updateOrderStatus(order.orderNo, { status: "DELIVERED" }, currentAdminId, adminName);
    toast.promise(updatePromise, {
      loading: "Marking as delivered...",
      success: () => {
        setOrder({ ...order, status: "DELIVERED", updatedByName: adminName, updatedAt: Date.now() });
        setDeliveredDialogOpen(false);
        const uid = order.firebaseUid || "";
        markShopFieldVerified(uid, adminName).catch((e) => console.error("Field-verify write failed:", e));
        return `Order #${order.orderNo} marked as delivered!`;
      },
      error: "Failed to mark order as delivered."
    });
  };

  if (loading || authLoading) return <div className="p-12 text-center text-sm font-black tracking-widest uppercase text-slate-400">Loading order data...</div>;

  if (outOfScope) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 mb-4">
          <ShieldAlert size={28} />
        </div>
        <h2 className="text-xl font-black text-slate-900">Outside Your Territory Scope</h2>
        <p className="mt-1.5 max-w-md text-sm font-medium text-slate-500">
          You do not have permission to view or manage orders outside your assigned territory.
        </p>
        <button
          onClick={() => navigate(backPath)}
          className="mt-6 flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-orange-600 transition-all"
        >
          <ArrowLeft size={16} /> {backLabel}
        </button>
      </div>
    );
  }

  if (!order) return <div className="p-12 text-center text-sm font-black tracking-widest uppercase text-rose-500">Order not found.</div>;

  const isAssigned = ["ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order.status || "") || !!order.deliveryPartnerName;
  const isCreditOrder = order.payment_method?.toLowerCase().includes("pay later") || order.payment_method?.toLowerCase().includes("credit");

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8 font-sans">
      <div className="mx-auto max-w-7xl">
        
        <div className="mb-6 sm:mb-8">
          <button 
            onClick={() => navigate(backPath)}
            className="group flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-[13px] font-bold text-slate-500 border border-slate-200/60 transition-all duration-300 ease-out active:scale-[0.96] hover:pr-5 hover:border-slate-300 hover:text-slate-900 hover:shadow-sm mb-4 w-fit"
          >
            <ArrowLeft size={16} strokeWidth={2.5} className="transition-transform duration-300 group-hover:-translate-x-1" />
            {backLabel}
          </button>
          
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl sm:text-[36px] font-black text-slate-900 tracking-tighter">{order.orderNo}</h1>
            <OrderStatusBadge status={order.status} />
            {resolvedZoneName && (
              <span className="rounded-lg bg-orange-50 border border-orange-200 px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-orange-700">
                {resolvedZoneName}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 lg:gap-8 relative">
          
          <div className="xl:col-span-8 space-y-6">
            
            <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between mb-5 gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-50 text-slate-600 border border-slate-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Clock size={18} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 tracking-tight">Workflow Progress</h3>
                    <p className="text-[12px] font-bold text-slate-400 mt-0.5">Live tracking of operational stage</p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Last Update</span>
                  <span className="text-[11px] font-bold text-slate-700 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60 inline-block shadow-sm">
                    {order.updatedByName ? `By ${order.updatedByName} on ` : ''}
                    {new Date(order.updatedAt || order.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="pt-2">
                <OrderTimeline status={order.status} isRestaurant={order.isRestaurant} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 border border-orange-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Store size={18} strokeWidth={2.5} />
                  </div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">{order.isRestaurant ? "Restaurant Profile" : "Shop Profile"}</h3>
                </div>
                <div className="grid grid-cols-2 gap-y-6 gap-x-4">
                  <DataField label="Name" value={order.shopName} highlight />
                  <DataField label="Owner" value={order.ownerName} />
                  <DataField label="Phone" value={order.ownerPhone || "-"} />
                  <DataField label="Customer ID" value={order.userId || order.firebaseUid || "-"} />
                  {resolvedZoneName && <DataField label="Zone" value={resolvedZoneName} />}
                  <div className="col-span-2">
                    <DataField label={order.isRestaurant ? "Delivery Address" : "Address"} value={order.deliveryAddress || order.shopAddress} />
                  </div>
                </div>
              </div>

              <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Calendar size={18} strokeWidth={2.5} />
                  </div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">Order Metadata</h3>
                </div>
                <div className="grid grid-cols-2 gap-y-6 gap-x-4">
                  <DataField label="Delivery Date" value={order.delivery_date || "-"} highlight />
                  <DataField label="Time Slot" value={order.deliveryTimeSlot || order.delivery_time || "-"} />
                  <DataField label="Payment Method" value={order.payment_method} />
                  <DataField label="Order Type" value={order.order_type} />
                  {order.isRestaurant && order.etaMinutes && (
                    <div className="col-span-2 border-t border-slate-100 pt-4">
                      <DataField label="ETA (Minutes)" value={`${order.etaMinutes} mins`} highlight />
                    </div>
                  )}
                  {!order.isRestaurant && (
                     <div className="col-span-2 border-t border-slate-100 pt-4">
                       <DataField label="Created At" value={new Date(order.createdAt).toLocaleString()} />
                     </div>
                  )}
                </div>
              </div>
            </div>

            {order.isRestaurant ? (
              <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                      <UtensilsCrossed size={18} strokeWidth={2.5} />
                    </div>
                    <h3 className="text-base font-black text-slate-900 tracking-tight">Restaurant Menu Items</h3>
                  </div>
                  {order.totalKg && (
                    <span className="text-[12px] font-bold text-slate-500 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200">Total: {order.totalKg} kg</span>
                  )}
                </div>
                <div className="space-y-4">
                  {order.items?.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                      <div className="flex flex-col gap-1">
                        <span className="text-[14px] font-bold text-slate-800">
                          {item.name} 
                          {item.category && <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest ml-2 bg-slate-50 border px-1.5 py-0.5 rounded">{item.category}</span>}
                        </span>
                        <span className="text-[12px] font-medium text-slate-500">Qty: {item.qty} {item.unit} × ₹{item.pricePerKg}/{item.unit}</span>
                      </div>
                      <span className="text-[15px] font-black text-slate-900">₹{((item.qty || 0) * (item.pricePerKg || 0)).toLocaleString("en-IN")}</span>
                    </div>
                  ))}
                </div>
                
                {(order.subtotal || order.gstAmount) && (
                  <div className="mt-6 border-t border-slate-100 pt-5 flex flex-col gap-2 text-right">
                    {order.subtotal && <div className="flex justify-end gap-6 text-[13px] font-bold text-slate-500"><span>Subtotal:</span> <span className="text-slate-900 min-w-[80px]">₹{order.subtotal.toLocaleString("en-IN")}</span></div>}
                    {order.gstAmount && <div className="flex justify-end gap-6 text-[13px] font-bold text-slate-500"><span>GST ({order.gstPercent || 0}%):</span> <span className="text-slate-900 min-w-[80px]">₹{order.gstAmount.toLocaleString("en-IN")}</span></div>}
                  </div>
                )}
              </div>
            ) : order.isEquipment ? (
              <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Wrench size={18} strokeWidth={2.5} />
                  </div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">Equipment Specifications</h3>
                </div>
                <div className="space-y-4">
                  {order.items?.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                      <div className="flex flex-col gap-1">
                        <span className="text-[14px] font-bold text-slate-800">{item.name}</span>
                        <span className="text-[12px] font-medium text-slate-500">Qty: {item.quantity} × ₹{item.price}</span>
                      </div>
                      <span className="text-[15px] font-black text-slate-900">₹{((item.quantity || 0) * (item.price || 0)).toLocaleString("en-IN")}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Package size={18} strokeWidth={2.5} />
                  </div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">Poultry Specifications</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-6 gap-x-6">
                  <DataField label="Chicken Type" value={order.chicken_type} highlight />
                  <DataField label="Total Weight" value={order.total_weight ? `${order.total_weight} kg` : "-"} highlight />
                  <DataField label="Total Birds" value={order.total_birds} />
                  <DataField label="Applied Rate" value={order.price_per_kg ? `${formatCurrency(order.price_per_kg)} /kg` : "-"} highlight />
                  
                  {order.order_type === "WEIGHT" && (
                    <DataField label="Split Weight" value={order.split_weight} />
                  )}
                  {order.order_type === "CAGE" && (
                    <>
                      <DataField label="Cage Count" value={order.cage_count} />
                      <DataField label="Birds Per Cage" value={order.birds_per_cage} />
                      <DataField label="Weight Range" value={order.cage_range} />
                    </>
                  )}
                </div>
              </div>
            )}

            {isCreditOrder && creditInfo && (
              <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3">
                    <div className="flex shrink-0 h-10 w-10 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 border border-violet-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                      <Wallet size={18} strokeWidth={2.5} />
                    </div>
                    <h3 className="text-base font-black leading-tight text-slate-900 tracking-tight">Credit Ledger</h3>
                  </div>
                  <span className={`self-start sm:self-auto shrink-0 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg border shadow-sm ${creditInfo.totalCredit <= creditInfo.creditLimit ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                    {creditInfo.totalCredit <= creditInfo.creditLimit ? "Within Limit" : "Limit Exceeded"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-6 gap-x-6">
                  <DataField label="Total Credit Used" value={formatCurrency(creditInfo.totalCredit)} highlight />
                  <DataField label="Approved Limit" value={formatCurrency(creditInfo.creditLimit)} />
                  <DataField label="Available Balance" value={formatCurrency(creditInfo.creditLimit - creditInfo.totalCredit)} />
                </div>
              </div>
            )}

            {order.status !== "CANCELLED" && (
              <div className={`group relative bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-slate-300/60 ${!isAssigned ? 'opacity-70 grayscale-[0.5]' : ''}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div className="flex items-center gap-3">
                    <div className={`flex shrink-0 h-10 w-10 items-center justify-center rounded-2xl border shadow-sm transition-transform duration-300 group-hover:scale-110 ${isAssigned ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : 'bg-slate-50 text-slate-400 border-slate-100'}`}>
                      <Truck size={18} strokeWidth={2.5} />
                    </div>
                    <h3 className={`text-base font-black leading-tight tracking-tight ${isAssigned ? 'text-slate-900' : 'text-slate-500'}`}>
                      Delivery Assignment
                    </h3>
                  </div>

                  {!isAssigned && (
                    <span className="self-start sm:self-auto shrink-0 px-3 py-1.5 bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-200 shadow-sm">
                      Pending Assignment
                    </span>
                  )}
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-6 gap-x-6">
                  <DataField label="Partner Name" value={order.deliveryPartnerName} highlight={isAssigned} />
                  <DataField label="Partner Phone" value={order.deliveryPartnerPhone} />
                  <DataField label="Assigned By" value={order.assignedByName || order.assignedBy} />
                  <DataField label="Assigned At" value={order.assignedAt ? new Date(order.assignedAt).toLocaleString() : undefined} />
                </div>
              </div>
            )}

            {order.status === "CANCELLED" && (
              <div className="group bg-rose-50/40 border border-rose-200/80 rounded-[24px] shadow-sm p-5 sm:p-6 transition-all duration-300 hover:shadow-md hover:border-rose-300/60">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 border border-rose-200 shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <XCircle size={18} strokeWidth={2.5} />
                  </div>
                  <h3 className="text-base font-black text-rose-900 tracking-tight">Cancellation Record</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <DataField label="Rejection Reason" value={order.rejectionReason} highlight />
                  <DataField label="Cancelled By" value={order.cancelledBy} />
                  <DataField label="Cancelled At" value={order.cancelledAt ? new Date(order.cancelledAt).toLocaleString() : undefined} />
                </div>
              </div>
            )}
          </div>

          <div className="xl:col-span-4 relative">
            <div className="sticky top-[88px] space-y-4">
              
              <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md hover:border-slate-300/60">
                <div className="p-4 sm:p-5">
                  
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-700 border border-slate-200/60 shadow-sm transition-transform duration-300 group-hover:scale-110">
                      <Receipt size={18} strokeWidth={2.5} />
                    </div>
                    <h3 className="text-lg font-black text-slate-900 tracking-tight">Order Summary</h3>
                  </div>
                  
                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                      <span className="text-[12px] text-slate-500 font-bold uppercase tracking-wider">Type</span>
                      <span className="text-[13px] font-black text-slate-900">{order.order_type}</span>
                    </div>
                    <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                      <span className="text-[12px] text-slate-500 font-bold uppercase tracking-wider">Payment</span>
                      <span className="text-[13px] font-black text-slate-900 flex items-center gap-1.5">
                        <CreditCard size={14} className="text-slate-400" />
                        {order.payment_method}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pb-1">
                      <span className="text-[12px] text-slate-500 font-bold uppercase tracking-wider">Delivery</span>
                      <span className="text-[13px] font-black text-slate-900">{order.delivery_date || "-"}</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-2xl border border-slate-200/60 p-4 mb-4 text-center shadow-inner flex flex-col items-center justify-center transition-all duration-300 group-hover:bg-slate-100/50">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Total Amount</span>
                    <span className="text-3xl font-black text-slate-900 tracking-tighter">
                      {order.total_cost === "PENDING" ? "Pending" : formatCurrency(order.total_cost)}
                    </span>
                    
                    {!order.isEquipment && !order.isRestaurant && order.total_cost !== "PENDING" && order.price_per_kg && order.total_weight && (
                      <div className="mt-2 inline-flex items-center justify-center bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm w-full sm:w-auto">
                        <p className="text-[12px] font-bold text-slate-600">
                          {order.total_weight} kg <span className="text-slate-300 mx-1">×</span> <span className="text-slate-900">{formatCurrency(order.price_per_kg)}</span> <span className="text-slate-400">/kg</span>
                        </p>
                      </div>
                    )}
                  </div>

                  {isCreditOrder && (
                    <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3 shadow-sm">
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" strokeWidth={2.5} />
                      <div>
                        <p className="text-[13px] font-black text-rose-900 tracking-tight">Credit Order</p>
                        <p className="text-[11px] font-bold text-rose-700 mt-0.5 leading-snug">Amount added to outstanding ledger.</p>
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3 text-center">Available Actions</p>
                    <OrderActions 
                      status={order.status} 
                      onAssignPartner={() => setAssignDialogOpen(true)} 
                      onConfirmOrder={() => setConfirmDialogOpen(true)} 
                      onRejectOrder={() => setRejectDialogOpen(true)} 
                      onMarkOutForDelivery={() => setOutForDeliveryDialogOpen(true)} 
                      onMarkDelivered={() => setDeliveredDialogOpen(true)} 
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400 opacity-80 cursor-default">
                <ShieldCheck size={14} strokeWidth={2.5} className="text-emerald-500" />
                <span>Protected by ARLO Protocol</span>
              </div>

            </div>
          </div>
        </div>
      </div>

      <AssignDeliveryPartnerDialog 
        open={assignDialogOpen} 
        onOpenChange={setAssignDialogOpen} 
        onAssign={async (pId, pName, pPhone) => { 
          const assignmentPromise = assignDeliveryPartner(order.orderNo, pId, pName, pPhone, currentAdminId, adminName);
          toast.promise(assignmentPromise, {
            loading: "Assigning partner...",
            success: () => {
              setOrder({ ...order, status: "ASSIGNED", deliveryPartnerName: pName, deliveryPartnerPhone: pPhone, assignedBy: currentAdminId, assignedByName: adminName, assignedAt: Date.now(), updatedByName: adminName, updatedAt: Date.now() });
              setAssignDialogOpen(false);
              return `${pName} assigned to Order #${order.orderNo}`;
            },
            error: "Failed to assign delivery partner."
          });
        }} 
      />
      <ConfirmOrderDialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen} onConfirm={handleConfirmOrder} />
      <RejectOrderDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen} onReject={handleRejectOrder} />
      <OutForDeliveryDialog open={outForDeliveryDialogOpen} onOpenChange={setOutForDeliveryDialogOpen} onConfirm={handleOutForDelivery} />
      <MarkDeliveredDialog open={deliveredDialogOpen} onOpenChange={setDeliveredDialogOpen} onConfirm={handleDelivered} />
    </div>
  );
}