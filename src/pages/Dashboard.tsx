import React, { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package, Truck, CheckCircle2, IndianRupee, Store, 
  Users, XCircle, ArrowRight, Clock, Loader2, MapPin, 
  TrendingUp, Activity, Eye, Search, ChevronDown
} from "lucide-react";
import { subscribeToOrders } from "@/services/orders.service";
import { subscribeToShops } from "@/services/shops.service";
import { collection, onSnapshot, getDocs } from "firebase/firestore";
import { ratesService } from "@/services/rates.service";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import type { Order } from "@/types/order";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

// --- Safe Currency Formatter ---
const formatAmountDisplay = (amount: string | number | undefined) => {
  if (amount === undefined || amount === null) return <span className="text-slate-400 italic font-bold text-[13px]">Pending</span>;
  const strAmount = String(amount).toUpperCase();
  if (strAmount === "PENDING" || strAmount === "NAN") return <span className="text-slate-400 italic font-bold text-[13px]">Pending</span>;
  
  const num = Number(strAmount.replace(/[^0-9.-]+/g, ""));
  if (isNaN(num)) return <span className="text-slate-400 italic font-bold text-[13px]">Pending</span>;
  
  return `₹${num.toLocaleString("en-IN")}`;
};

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
          {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-slate-400" /> : <p className="text-2xl font-black tracking-tight text-slate-900 transition-transform duration-300 group-hover:scale-105 origin-left">{value}</p>}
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
  // 1. EXTRACT adminData TO GET THE ROLE
  const { user, adminData } = useAuth();
  
  // 2. CREATE STRICT BOOLEAN FLAGS FOR RENDERING
  const isSuper = adminData?.role === "SUPER_ADMIN";
  const isDistrict = adminData?.role === "DISTRICT_ADMIN";
  const isZone = adminData?.role === "ZONE_ADMIN";
  
  const [adminName, setAdminName] = useState<string>("Loading...");
  const [allDistricts, setAllDistricts] = useState<{ id: string, name: string }[]>([]);
  
  const [ratesDistrict, setRatesDistrict] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [orderCategoryTab, setOrderCategoryTab] = useState("ALL");
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [shops, setShops] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [partners, setPartners] = useState<any[]>([]);
  const [loadingPartners, setLoadingPartners] = useState(true);
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [liveRates, setLiveRates] = useState<{current?: any} | null>(null);

  useEffect(() => {
    const fetchAdminDetails = async () => {
      if (!user?.email) {
        setAdminName("Admin");
        return;
      }
      try {
        const snap = await getDocs(collection(db, "admins"));
        let found = false;
        snap.forEach(doc => {
          if (doc.data().email?.toLowerCase() === user.email?.toLowerCase()) {
            setAdminName(doc.data().employeeName || user.email?.split("@")[0] || "Admin");
            found = true;
          }
        });
        if (!found) setAdminName(user.displayName || user.email?.split("@")[0] || "Admin");
      } catch (error) {
        setAdminName(user.displayName || user.email?.split("@")[0] || "Admin");
      }
    };
    fetchAdminDetails();
  }, [user]);

  useEffect(() => {
    const fetchDistricts = async () => {
      try {
        const snap = await getDocs(collection(db, "rates"));
        const dists = snap.docs.map(doc => ({
          id: doc.id,
          name: doc.data().districtName || "Unknown"
        }));
        setAllDistricts(dists);
      } catch (error) {
        console.error("Failed to fetch districts");
      }
    };
    fetchDistricts();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const unsubscribeOrders = subscribeToOrders((firebaseOrders) => setOrders(firebaseOrders as Order[]));
    const unsubscribeShops = subscribeToShops((firebaseShops) => setShops(firebaseShops));
    const unsubscribePartners = onSnapshot(collection(db, "delivery_partners"), (snap) => {
      setPartners(snap.docs.map(d => d.data()));
      setLoadingPartners(false);
    });

    return () => {
      unsubscribeOrders();
      unsubscribeShops();
      unsubscribePartners();
    };
  }, []);

  useEffect(() => {
    if (!ratesDistrict) {
      setLiveRates(null);
      return;
    }
    const unsubscribe = ratesService.subscribeToDistrictRates(ratesDistrict, (data) => {
      if (data) {
        setLiveRates({ current: data });
      } else {
        setLiveRates(null);
      }
    });
    return () => unsubscribe();
  }, [ratesDistrict]);

  const todayStr = new Date().toLocaleDateString("en-GB");

  const todaysOrders = orders.filter(o => o.createdAt && new Date(o.createdAt).toLocaleDateString("en-GB") === todayStr).length;
  const activeOrdersCount = orders.filter(o => !["DELIVERED", "CANCELLED"].includes(String(o.status || "").toUpperCase().replace(/\s+/g, '_'))).length;
  const pendingOrders = orders.filter(o => String(o.status || "").toUpperCase().replace(/\s+/g, '_') === "PLACED").length;
  const deliveredToday = orders.filter(o => String(o.status || "").toUpperCase().replace(/\s+/g, '_') === "DELIVERED" && o.delivery_date && new Date(o.delivery_date).toLocaleDateString("en-GB") === todayStr).length;
  const cancelledToday = orders.filter(o => String(o.status || "").toUpperCase().replace(/\s+/g, '_') === "CANCELLED" && o.delivery_date && new Date(o.delivery_date).toLocaleDateString("en-GB") === todayStr).length;

  const todaysRevenue = orders
    .filter(o => 
      o.createdAt && 
      new Date(o.createdAt).toLocaleDateString("en-GB") === todayStr && 
      String(o.status || "").toUpperCase().replace(/\s+/g, '_') !== "CANCELLED"
    )
    .reduce((sum, order) => {
      if (String(order.total_cost).toUpperCase() === "PENDING") return sum;
      const amount = Number(String(order.total_cost).replace(/[^0-9.-]+/g, ""));
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);

  const activeShops = shops.filter(s => s.shopComplete === true).length;
  
  const recentOrders = [...orders]
    .filter(o => !["DELIVERED", "CANCELLED"].includes(String(o.status || "").toUpperCase().replace(/\s+/g, '_')))
    .filter((order) => {
      if (orderCategoryTab === "ALL") return true;
      if (orderCategoryTab === "SHOP") return !order.isRestaurant && !order.isEquipment;
      if (orderCategoryTab === "RESTAURANT") return order.isRestaurant;
      if (orderCategoryTab === "EQUIPMENT") return order.isEquipment;
      return true;
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, 5);

  const chartData = useMemo(() => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayLabel = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const strictDateString = d.toLocaleDateString("en-GB");

      const dailyRevenue = orders
        .filter(o => 
          o.createdAt && 
          new Date(o.createdAt).toLocaleDateString("en-GB") === strictDateString && 
          String(o.status || "").toUpperCase().replace(/\s+/g, '_') !== "CANCELLED"
        )
        .reduce((sum, order) => {
          if (String(order.total_cost).toUpperCase() === "PENDING") return sum;
          const amount = Number(String(order.total_cost).replace(/[^0-9.-]+/g, ""));
          return sum + (isNaN(amount) ? 0 : amount);
        }, 0);

      data.push({ name: dayLabel, Revenue: dailyRevenue });
    }
    return data;
  }, [orders]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const getProductDisplay = (order: Order) => {
    if (order.isRestaurant && order.items) return `${order.items.length} Menu Items`;
    if (order.isEquipment && order.items) return `${order.items.length} Equipments`;
    if (order.chicken_type) return order.chicken_type;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((order as any).egg_type) return (order as any).egg_type;
    if (order.order_type === "EGG") return "Egg";
    return "-";
  };

  const getTypeDisplay = (order: Order) => {
    if (order.isRestaurant) return "RESTAURANT";
    if (order.isEquipment) return "EQUIPMENT";
    return order.order_type && order.order_type !== "EGG" ? order.order_type : "-";
  };

  const filteredDistricts = allDistricts.filter(d => 
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) || d.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        
        {/* HEADER SECTION - Dynamically adapts to role */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">
              {getGreeting()}, <span className="text-orange-500">{adminName}</span>
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-500">
              {isSuper && "Global Operations & Financial Overview"}
              {isDistrict && "District Market Health & Pricing"}
              {isZone && "Live Operational Command Center"}
              {!isSuper && !isDistrict && !isZone && "Dashboard"}
            </p>
          </div>
        </div>

        {/* ============================================================== */}
        {/* TOP STATS GRID - Granular Role-Based Rendering                 */}
        {/* ============================================================== */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* EVERYONE SEES: Registered Shops */}
          <StatCard label="Registered Shops" value={activeShops} icon={Store} tone="orange" />

          {/* SUPER & DISTRICT ADMIN: Financial metrics */}
          {(isSuper || isDistrict) && (
            <StatCard label="Booked Revenue" value={`₹${todaysRevenue.toLocaleString("en-IN")}`} icon={IndianRupee} tone="purple" />
          )}

          {/* SUPER & ZONE ADMIN: General operational health */}
          {(isSuper || isZone) && (
            <>
              <StatCard label="Delivered Today" value={deliveredToday} icon={CheckCircle2} tone="green" />
              <StatCard label="Cancelled Today" value={cancelledToday} icon={XCircle} tone="red" />
            </>
          )}

          {/* ZONE ADMIN ONLY: Strict live operational queues. Hidden from Super/District */}
          {isZone && (
            <>
              <StatCard label="Today's Orders" value={todaysOrders} icon={Package} tone="orange" />
              <StatCard label="Active Orders" value={activeOrdersCount} icon={Truck} tone="blue" />
              <StatCard label="Pending Orders" value={pendingOrders} icon={Clock} tone="yellow" />
              <StatCard label="Delivery Partners" value={partners.length} icon={Users} tone="blue" isLoading={loadingPartners} />
            </>
          )}
        </div>

        {/* ============================================================== */}
        {/* MIDDLE SECTION - Charts & Market Rates                         */}
        {/* ============================================================== */}
        {/* STRICTLY HIDDEN from Zone Admins who only care about dispatch */}
        {(isSuper || isDistrict) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* 7-DAY REVENUE PULSE */}
            <Card className="lg:col-span-8 rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden">
              <CardHeader className="border-b border-slate-100 bg-white pb-3 pt-4 px-5">
                <CardTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-orange-500" /> 7-Day Revenue Pulse
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 'bold' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 'bold' }} tickFormatter={(val) => `₹${val}`} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)', fontWeight: 'bold', color: '#0f172a' }}
                      itemStyle={{ color: '#f97316', fontWeight: '900' }}
                    />
                    <Area type="monotone" dataKey="Revenue" stroke="#f97316" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* LIVE MARKET RATES */}
            <Card className="lg:col-span-4 rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible flex flex-col">
              <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-4 px-5">
                <div className="flex flex-col gap-3">
                  <CardTitle className="text-lg font-black text-slate-900 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-emerald-500" /> Live Market Rates
                    </div>
                    {ratesDistrict && liveRates?.current && (
                      <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                  </CardTitle>
                  
                  <div className="relative w-full group" ref={dropdownRef}>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300 z-10" />
                      <input 
                        type="text" 
                        value={searchQuery}
                        onFocus={() => setIsDropdownOpen(true)}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setIsDropdownOpen(true);
                        }}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20 active:scale-[0.99]"
                        placeholder="Search District..."
                      />
                      <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-transform duration-300 pointer-events-none ${isDropdownOpen ? 'rotate-180 text-orange-500 scale-110' : ''}`} />
                    </div>
                    
                    {isDropdownOpen && (
                      <div className="absolute top-[calc(100%+6px)] right-0 w-[240px] max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50 animate-in fade-in zoom-in-95 duration-200 stylish-scrollbar">
                        {filteredDistricts.length > 0 ? (
                          <div className="py-2">
                            {filteredDistricts.map((dist) => (
                              <button 
                                key={dist.id} 
                                type="button" 
                                onClick={() => {
                                  setRatesDistrict(dist.id);
                                  setSearchQuery(`${dist.name}`);
                                  setIsDropdownOpen(false);
                                }} 
                                className="w-full text-left px-4 py-3 hover:bg-orange-50 outline-none group/item transition-all duration-200 active:scale-[0.98]"
                              >
                                <div className="flex justify-between items-center group-hover/item:translate-x-1 transition-transform">
                                  <p className="text-sm font-bold text-slate-800 group-hover/item:text-orange-700">{dist.name}</p>
                                </div>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="px-4 py-4 text-center text-sm font-medium text-slate-500">No districts found.</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 bg-slate-50/50 flex-1 flex flex-col justify-center h-[220px]">
                {!ratesDistrict ? (
                  <div className="text-center space-y-2">
                    <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-500">No District Selected</p>
                    <p className="text-[11px] font-medium text-slate-400 px-4">Search a district above to view its live pricing.</p>
                  </div>
                ) : !liveRates?.current ? (
                  <div className="text-center space-y-2">
                    <Clock className="w-8 h-8 text-amber-300 mx-auto" />
                    <p className="text-sm font-bold text-amber-600">Rates Not Set</p>
                    <p className="text-[11px] font-medium text-amber-500/80">Please update the daily rates.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 w-full">
                    <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-sm relative flex flex-col justify-between">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Broiler (ARLO)</p>
                      <p className="text-3xl font-black text-slate-900 tracking-tight">₹{liveRates.current.broilerArlo}</p>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-sm relative flex flex-col justify-between">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Egg (ARLO)</p>
                      <p className="text-3xl font-black text-slate-900 tracking-tight">₹{liveRates.current.eggArlo}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ============================================================== */}
        {/* BOTTOM SECTION - Live Orders Preview Table                     */}
        {/* ============================================================== */}
        {/* STRICTLY HIDDEN from Super and District Admins */}
        {isZone && (
          <div className="relative z-0">
            <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow duration-300 hover:shadow-md">
              <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
                
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <CardTitle className="flex items-center gap-2 text-lg font-black text-slate-900">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </span>
                    Live Orders Preview
                  </CardTitle>

                  <div className="flex bg-slate-100/80 p-1 rounded-xl w-full xl:w-fit border border-slate-200/50 mx-auto xl:mx-0">
                    {["ALL", "SHOP", "RESTAURANT", "EQUIPMENT"].map(tab => (
                      <button
                        key={tab}
                        onClick={() => setOrderCategoryTab(tab)}
                        className={`px-4 py-2 rounded-lg text-[12px] font-black tracking-wide uppercase transition-all flex-1 xl:flex-none text-center ${orderCategoryTab === tab ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                        {tab === "ALL" ? "All" : tab}
                      </button>
                    ))}
                  </div>

                  <button 
                    onClick={() => navigate("/live-orders")} 
                    className="group flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-orange-600 transition-all duration-300 ease-out hover:bg-orange-50 border border-transparent hover:border-orange-100 active:scale-95"
                  >
                    View All <ArrowRight className="h-4 w-4 stroke-[3px] transition-transform duration-300 group-hover:translate-x-1" />
                  </button>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md">
                      <TableRow className="border-b border-slate-200 hover:bg-transparent">
                        <TableHead className="pl-6 w-[12%] min-w-[90px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Order ID</TableHead>
                        <TableHead className="w-[13%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Shop</TableHead>
                        <TableHead className="w-[12%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Owner</TableHead>
                        <TableHead className="w-[15%] min-w-[130px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Product</TableHead>
                        <TableHead className="w-[10%] min-w-[90px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Type</TableHead>
                        <TableHead className="w-[11%] min-w-[90px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Payment</TableHead>
                        <TableHead className="pr-6 w-[10%] min-w-[80px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Amount</TableHead>
                        <TableHead className="w-[8%] min-w-[80px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Date</TableHead>
                        <TableHead className="w-[8%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Status</TableHead>
                        <TableHead className="pr-6 w-[4%] min-w-[80px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentOrders.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={10} className="h-32 text-center">
                            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">No active orders</p>
                          </TableCell>
                        </TableRow>
                      ) : (
                        recentOrders.map((order, idx) => {
                          const displayDate = order.delivery_date || order.deliveryDate || (order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-GB") : "-");

                          return (
                            <TableRow 
                              key={order.id} 
                              onClick={() => navigate(`/live-orders/${order.orderNo}`)} 
                              className={`group cursor-pointer border-b border-slate-100 transition-all duration-200 active:scale-[0.99] hover:bg-orange-50/40 active:bg-orange-100/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}
                            >
                              <TableCell className="py-4 pl-6 font-black text-[14px] text-slate-900 group-hover:text-orange-600 transition-colors truncate">{order.orderNo}</TableCell>
                              <TableCell className="py-4 font-bold text-slate-600 max-w-[150px] truncate" title={order.shopName || "-"}>{order.shopName || "-"}</TableCell>
                              <TableCell className="py-4 font-bold text-slate-600 max-w-[150px] truncate" title={order.ownerName || "-"}>{order.ownerName || "-"}</TableCell>
                              
                              <TableCell className="py-4 font-bold text-slate-600 max-w-[150px] truncate" title={getProductDisplay(order)}>
                                <span className={order.isEquipment || order.isRestaurant ? "bg-slate-100 text-slate-600 px-2 py-1 rounded-md border border-slate-200" : ""}>
                                  {getProductDisplay(order)}
                                </span>
                              </TableCell>
                              
                              <TableCell className="py-4 font-bold text-slate-600 truncate">{getTypeDisplay(order)}</TableCell>
                              <TableCell className="py-4 font-bold text-slate-600 truncate">{order.payment_method}</TableCell>
                              <TableCell className="py-4 pr-6 font-black text-slate-900 text-[15px] truncate">
                                {formatAmountDisplay(order.total_cost)}
                              </TableCell>
                              <TableCell className="py-4 font-bold text-slate-600 truncate">{displayDate}</TableCell>
                              <TableCell className="py-4"><OrderStatusBadge status={order.status} /></TableCell>
                              <TableCell className="py-4 pr-6">
                                <Button size="sm" variant="outline" className="rounded-xl border-orange-200 text-orange-600 font-bold w-full transition-all duration-300 ease-out group-hover:bg-orange-50 group-hover:shadow-sm active:scale-95" onClick={(e) => { e.stopPropagation(); navigate(`/live-orders/${order.orderNo}`); }}>
                                  <Eye className="mr-1.5 h-4 w-4 transition-transform group-hover:scale-110" /> View
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

      </div>
    </div>
  );
}