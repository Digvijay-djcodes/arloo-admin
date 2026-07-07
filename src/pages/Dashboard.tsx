import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package, Truck, CheckCircle2, IndianRupee, Store, 
  Users, XCircle, ArrowRight, Clock, Loader2
} from "lucide-react";
import { subscribeToOrders } from "@/services/orders.service";
import { subscribeToShops } from "@/services/shops.service";
import { collection, onSnapshot, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import type { Order } from "@/types/order";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";

// ---------------------------------------------------------------------------
// Stat card (ANIMATED)
// ---------------------------------------------------------------------------
interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ElementType;
  tone: "orange" | "blue" | "green" | "red" | "purple" | "yellow";
  isLoading?: boolean;
}

const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  red: { cardBg: "bg-rose-100/70", border: "border-rose-200", iconBg: "bg-rose-500", iconText: "text-white" },
  purple: { cardBg: "bg-violet-100/70", border: "border-violet-200", iconBg: "bg-violet-500", iconText: "text-white" },
  yellow: { cardBg: "bg-amber-100/70", border: "border-amber-200", iconBg: "bg-amber-500", iconText: "text-white" },
};

function StatCard({ label, value, icon: Icon, tone, isLoading = false }: StatCardProps) {
  const styles = toneStyles[tone];

  return (
    <div className={`group flex h-full items-start justify-between rounded-[24px] border ${styles.border} ${styles.cardBg} p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg`}>
      <div>
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">{label}</p>
        <div className="h-8 flex items-center">
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          ) : (
            <p className="text-2xl font-black tracking-tight text-slate-900 transition-transform duration-300 group-hover:scale-105 origin-left">{value}</p>
          )}
        </div>
      </div>
      <div className={`self-center flex-shrink-0 rounded-xl ${styles.iconBg} p-3 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
        <Icon className={`h-5 w-5 ${styles.iconText}`} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [adminName, setAdminName] = useState<string>("Admin");
  const [orders, setOrders] = useState<Order[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [partnersCount, setPartnersCount] = useState<number>(0);
  const [loadingPartners, setLoadingPartners] = useState(true);

  // Fetch admin real name for greeting
  useEffect(() => {
    const fetchAdminDetails = async () => {
      if (!user?.email) return;
      try {
        const snap = await getDocs(collection(db, "admins"));
        snap.forEach(doc => {
          if (doc.data().email?.toLowerCase() === user.email?.toLowerCase()) {
            setAdminName(doc.data().employeeName || user.email?.split("@")[0]);
          }
        });
      } catch (error) {
        console.error("Failed to fetch admin name", error);
      }
    };
    fetchAdminDetails();
  }, [user]);

  // Subscriptions
  useEffect(() => {
    const unsubscribeOrders = subscribeToOrders((firebaseOrders) => setOrders(firebaseOrders as Order[]));
    const unsubscribeShops = subscribeToShops((firebaseShops) => setShops(firebaseShops));
    
    // Live Delivery Partners Count
    const unsubscribePartners = onSnapshot(collection(db, "delivery_partners"), (snap) => {
      setPartnersCount(snap.size);
      setLoadingPartners(false);
    });

    return () => {
      unsubscribeOrders();
      unsubscribeShops();
      unsubscribePartners();
    };
  }, []);

  const todayStr = new Date().toLocaleDateString("en-GB");

  const todaysOrders = orders.filter((order) => {
    if (!order.createdAt) return false;
    return new Date(order.createdAt).toLocaleDateString("en-GB") === todayStr;
  }).length;

  const activeOrders = orders.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED").length;
  const pendingOrders = orders.filter((o) => o.status === "PLACED").length;

  const deliveredToday = orders.filter((order) => {
    if (order.status !== "DELIVERED" || !order.delivery_date) return false;
    return new Date(order.delivery_date).toLocaleDateString("en-GB") === todayStr;
  }).length;

  const cancelledToday = orders.filter((order) => {
    if (order.status !== "CANCELLED" || !order.delivery_date) return false;
    return new Date(order.delivery_date).toLocaleDateString("en-GB") === todayStr;
  }).length;

  const todaysRevenue = orders
    .filter((order) => {
      if (!order.createdAt) return false;
      return new Date(order.createdAt).toLocaleDateString("en-GB") === todayStr;
    })
    .reduce((sum, order) => {
      const amount = parseFloat(String(order.total_cost).replace("₹", "").replaceAll(",", ""));
      return isNaN(amount) ? sum : sum + amount;
    }, 0);

  const activeShops = shops.filter((shop) => shop.shopComplete === true).length;
  
  // Expanded to 8 rows for a better table feel
  const recentOrders = [...orders].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 8);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const handleRowClick = (order: Order) => {
    const isHistory = order.status === "DELIVERED" || order.status === "CANCELLED";
    navigate(isHistory ? `/order-history/${order.orderNo}` : `/live-orders/${order.orderNo}`);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">
              {getGreeting()}, <span className="text-orange-500">{adminName.split(" ")[0]}</span>
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Here is your live operations overview for today.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Today's Orders" value={todaysOrders} icon={Package} tone="orange" />
          <StatCard label="Active Orders" value={activeOrders} icon={Truck} tone="blue" />
          <StatCard label="Delivered Today" value={deliveredToday} icon={CheckCircle2} tone="green" />
          <StatCard label="Today's Revenue" value={`₹${todaysRevenue.toLocaleString("en-IN")}`} icon={IndianRupee} tone="purple" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Registered Shops" value={activeShops} icon={Store} tone="orange" />
          <StatCard label="Delivery Partners" value={partnersCount} icon={Users} tone="blue" isLoading={loadingPartners} />
          <StatCard label="Pending Orders" value={pendingOrders} icon={Clock} tone="yellow" />
          <StatCard label="Cancelled Today" value={cancelledToday} icon={XCircle} tone="red" />
        </div>

        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow duration-300 hover:shadow-md">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                  </span>
                  Live Orders Preview
                </CardTitle>
                <button 
                  onClick={() => navigate("/live-orders")} 
                  className="group flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-orange-600 transition-all duration-300 ease-out hover:bg-orange-50 border border-transparent hover:border-orange-100 active:scale-95"
                >
                  View All <ArrowRight className="h-4 w-4 stroke-[3px] transition-transform duration-300 group-hover:translate-x-1" />
                </button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/80 backdrop-blur-md">
                    <TableRow className="hover:bg-transparent border-b border-slate-200">
                      <TableHead className="pl-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 w-[15%]">Order ID</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 w-[25%]">Shop</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 w-[20%]">Time</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 w-[20%]">Status</TableHead>
                      <TableHead className="pr-6 text-right text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 w-[20%]">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-32 text-center">
                          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">No recent orders</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      recentOrders.map((order, idx) => (
                        <TableRow
                          key={order.orderNo}
                          onClick={() => handleRowClick(order)}
                          className={`group cursor-pointer border-b border-slate-100 transition-all duration-200 active:scale-[0.99] hover:bg-orange-50/40 active:bg-orange-100/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}
                        >
                          <TableCell className="py-4 pl-6 font-black text-[14px] text-slate-900 group-hover:text-orange-600 transition-colors">{order.orderNo}</TableCell>
                          <TableCell className="py-4 font-bold text-slate-600">{order.shopName || "-"}</TableCell>
                          <TableCell className="py-4 text-xs font-bold text-slate-500">
                            {order.createdAt ? new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '-'}
                          </TableCell>
                          <TableCell className="py-4"><OrderStatusBadge status={order.status} /></TableCell>
                          <TableCell className="py-4 pr-6 text-right font-black text-slate-900 text-[15px]">
                            ₹{Number(String(order.total_cost).replace("₹", "").replaceAll(",", "")).toLocaleString("en-IN")}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}