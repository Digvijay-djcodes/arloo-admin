/* Not in use yet: no route leads here. */
/* eslint-disable react-hooks/set-state-in-effect, @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Package, Truck, CheckCircle2, IndianRupee, Search, Eye, Download, ChevronDown, SlidersHorizontal, Check, X } from "lucide-react";
import { subscribeToOrders } from "@/services/orders.service";
import type { Order } from "@/types/order";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";

// --- Safe Currency Formatter ---
const formatAmountDisplay = (amount: string | number | undefined) => {
  if (amount === undefined || amount === null) return <span className="text-slate-400 italic font-bold text-[13px]">Pending</span>;
  const strAmount = String(amount).toUpperCase();
  if (strAmount === "PENDING" || strAmount === "NAN") return <span className="text-slate-400 italic font-bold text-[13px]">Pending</span>;
  
  const num = Number(strAmount.replace(/[^0-9.-]+/g, ""));
  if (isNaN(num)) return <span className="text-slate-400 italic font-bold text-[13px]">Pending</span>;
  
  return `₹${num.toLocaleString("en-IN")}`;
};

const getSafeAmountForCSV = (amount: string | number | undefined) => {
  if (amount === undefined || amount === null) return "Pending";
  const strAmount = String(amount).toUpperCase();
  if (strAmount === "PENDING" || strAmount === "NAN") return "Pending";
  const num = Number(strAmount.replace(/[^0-9.-]+/g, ""));
  return isNaN(num) ? "Pending" : num;
};

// ---------------------------------------------------------------------------
// Stat Card
// ---------------------------------------------------------------------------
interface StatCardProps {
  label: string;
  value: string;
  subtext?: string;
  icon: React.ElementType;
  tone: "orange" | "blue" | "green" | "purple";
}

const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  purple: { cardBg: "bg-violet-100/70", border: "border-violet-200", iconBg: "bg-violet-500", iconText: "text-white" },
};

function StatCard({ label, value, subtext, icon: Icon, tone }: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <div className={`group flex h-full items-start justify-between rounded-[24px] border ${styles.border} ${styles.cardBg} p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg`}>
      <div>
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">{label}</p>
        <p className="text-2xl font-black tracking-tight text-slate-900 transition-transform duration-300 group-hover:scale-105 origin-left">{value}</p>
        {subtext && <p className="mt-1 text-xs font-medium text-slate-500">{subtext}</p>}
      </div>
      <div className={`self-center flex-shrink-0 rounded-xl ${styles.iconBg} p-3 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
        <Icon className={`h-5 w-5 ${styles.iconText}`} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dropdown
// ---------------------------------------------------------------------------
interface PremiumSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: { label: string; value: string }[];
  placeholder?: string;
}

function PremiumSelect({ value, onChange, options, placeholder = "Select..." }: PremiumSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLabel = options.find((opt) => opt.value === value)?.label || placeholder;

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex h-12 w-full items-center justify-between rounded-xl border bg-slate-50/50 pl-4 pr-4 text-sm outline-none transition-all duration-300 ease-out active:scale-[0.98] focus:ring-2 focus:ring-orange-500/20 ${
          isOpen ? "border-orange-400 bg-white shadow-sm" : "border-slate-200 text-slate-700 hover:bg-slate-50 hover:shadow-sm"
        }`}
      >
        <span className="truncate font-bold text-slate-700">{selectedLabel}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${isOpen ? "rotate-180 text-orange-500 scale-110" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-[100] w-full overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl transition-all duration-200 animate-in fade-in zoom-in-95">
          <div className="max-h-60 overflow-y-auto pr-1 stylish-scrollbar">
            {options.map((option) => {
              const isSelected = value === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => { onChange(option.value); setIsOpen(false); }}
                  className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-all duration-200 active:scale-[0.98] ${
                    isSelected ? "bg-orange-50 text-orange-700 font-bold translate-x-1" : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 hover:translate-x-1"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-orange-500 scale-110" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export default function LiveOrders() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const location = useLocation();
  const [search, setSearch] = useState(() => {
    const params = new URLSearchParams(location.search);
    return params.get("search") || "";
  });

  const [orderCategoryTab, setOrderCategoryTab] = useState("ALL"); 
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [productFilter, setProductFilter] = useState("ALL");
  const [shopFilter, setShopFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [filtersOpen, setFiltersOpen] = useState(false);
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const unsubscribe = subscribeToOrders((firebaseOrders) => {
      setOrders(firebaseOrders as Order[]);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const getProductDisplay = (order: Order) => {
    if (order.isRestaurant && order.items) return `${order.items.length} Menu Items`;
    if (order.isEquipment && order.items) return `${order.items.length} Equipments`;
    if (order.chicken_type) return order.chicken_type;
     
    if ((order as any).egg_type) return (order as any).egg_type;
    if (order.order_type === "EGG") return "Egg";
    return "-";
  };

  const getTypeDisplay = (order: Order) => {
    if (order.isRestaurant) return "RESTAURANT";
    if (order.isEquipment) return "EQUIPMENT";
    return order.order_type && order.order_type !== "EGG" ? order.order_type : "-";
  };

  useEffect(() => { setCurrentPage(1); }, [search, statusFilter, productFilter, shopFilter, paymentFilter, orderCategoryTab]);

  const today = new Date();
  const todaysOrders = orders.filter((order) => {
    if (!order.createdAt) return false;
    const orderDate = new Date(order.createdAt);
    return orderDate.getDate() === today.getDate() && orderDate.getMonth() === today.getMonth() && orderDate.getFullYear() === today.getFullYear();
  });

  const activeOrders = orders.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED").length;
  const deliveredToday = todaysOrders.filter((order) => order.status?.toUpperCase() === "DELIVERED");
  
  const todaysRevenue = todaysOrders.reduce((sum, order) => {
    if (String(order.total_cost).toUpperCase() === "PENDING") return sum;
    const amount = Number(String(order.total_cost).replace(/[^0-9.-]+/g, ""));
    return sum + (isNaN(amount) ? 0 : amount);
  }, 0);

  const filteredOrders = orders.filter((order) => {
    const normalizedStatus = String(order.status || "PLACED").toUpperCase().replace(/\s+/g, '_');
    if (normalizedStatus === "DELIVERED" || normalizedStatus === "CANCELLED") return false;
    
    // Category Tabs Logic
    const matchesCategoryTab = 
      orderCategoryTab === "ALL" ? true :
      orderCategoryTab === "SHOP" ? (!order.isRestaurant && !order.isEquipment) :
      orderCategoryTab === "RESTAURANT" ? order.isRestaurant :
      orderCategoryTab === "EQUIPMENT" ? order.isEquipment : true;

    const query = search.toLowerCase();
    const matchesSearch = (order.orderNo || "").toLowerCase().includes(query) || (order.shopName || "").toLowerCase().includes(query) || (order.ownerName || "").toLowerCase().includes(query) || (order.ownerPhone || "").includes(query);
    const matchesStatus = statusFilter === "ALL" ? true : normalizedStatus === statusFilter;
    const matchesProduct = productFilter === "ALL" ? true : getProductDisplay(order) === productFilter || order.order_type === productFilter;
    const matchesShop = shopFilter === "ALL" ? true : order.shopName === shopFilter;
    const matchesPayment = paymentFilter === "ALL" ? true : order.payment_method === paymentFilter;
    
    return matchesCategoryTab && matchesSearch && matchesStatus && matchesProduct && matchesShop && matchesPayment;
  }).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  const paginatedOrders = filteredOrders.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const statusOptions = [{ label: "All Statuses", value: "ALL" }, { label: "Placed", value: "PLACED" }, { label: "Confirmed", value: "CONFIRMED" }, { label: "Assigned", value: "ASSIGNED" }, { label: "Out for Delivery", value: "OUT_FOR_DELIVERY" }, { label: "Supplier Accepted", value: "SUPPLIER_ACCEPTED" }, { label: "Preparing", value: "PREPARING" }, { label: "Packing", value: "PACKING" }];
  const productOptions = [{ label: "All Products", value: "ALL" }, ...[...new Set(orders.map(getProductDisplay).filter(p => p !== "-"))].map((type) => ({ label: String(type), value: String(type) }))];
  const shopOptions = [{ label: "All Shops", value: "ALL" }, ...[...new Set(orders.map((o) => o.shopName).filter(Boolean))].map((shop) => ({ label: String(shop), value: String(shop) }))];
  const paymentOptions = [{ label: "All Payments", value: "ALL" }, ...[...new Set(orders.map((o) => o.payment_method).filter(Boolean))].map((payment) => ({ label: String(payment), value: String(payment) }))];

  const activeExtraFilters = [statusFilter !== "ALL", productFilter !== "ALL", shopFilter !== "ALL", paymentFilter !== "ALL"].filter(Boolean).length;
  const hasAnyFilterActive = search !== "" || activeExtraFilters > 0;

  const clearAllFilters = () => { setSearch(""); setStatusFilter("ALL"); setProductFilter("ALL"); setShopFilter("ALL"); setPaymentFilter("ALL"); };

  const handleExportCSV = () => {
    if (filteredOrders.length === 0) return;
    const headers = ["Order ID", "Shop Name", "Owner Name", "Product", "Type", "Payment Method", "Total Amount (INR)", "Delivery Date", "Status"];
    const csvRows = filteredOrders.map((order) => {
      const amount = getSafeAmountForCSV(order.total_cost);
      const displayDate = order.delivery_date || order.deliveryDate || (order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-GB") : "-");
      return [`"${order.orderNo || "-"}"`, `"${order.shopName || "-"}"`, `"${order.ownerName || "-"}"`, `"${getProductDisplay(order)}"`, `"${getTypeDisplay(order)}"`, `"${order.payment_method || "-"}"`, `"${amount}"`, `"${displayDate}"`, `"${order.status || "-"}"`].join(",");
    });
    const csvString = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Live_Orders_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Live Orders</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Manage all active operational orders</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Today's Orders" value={String(todaysOrders.length)} icon={Package} tone="orange" />
          <StatCard label="Active Orders" value={String(activeOrders)} icon={Truck} tone="blue" />
          <StatCard label="Delivered Today" value={String(deliveredToday.length)} icon={CheckCircle2} tone="green" />
          <StatCard label="Today's Revenue" value={`₹${todaysRevenue.toLocaleString("en-IN")}`} icon={IndianRupee} tone="purple" />
        </div>

        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1 group">
                  <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Order ID, Shop, Owner, Phone..."
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <div className="flex w-full sm:w-auto items-center gap-3">
                  {hasAnyFilterActive && (
                    <button onClick={clearAllFilters} className="group flex h-12 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-5 text-sm font-bold text-rose-600 transition-all duration-300 ease-out active:scale-[0.96] hover:bg-rose-100 hover:shadow-sm">
                      <X className="h-4 w-4 shrink-0 stroke-[3px] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-90" /> Clear
                    </button>
                  )}
                  <button onClick={() => setFiltersOpen((v) => !v)} className={`group flex h-12 flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl border px-6 text-sm font-bold transition-all duration-300 ease-out active:scale-[0.97] ${filtersOpen || activeExtraFilters > 0 ? "border-orange-300 bg-orange-50 text-orange-700 shadow-inner" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:shadow-sm"}`}>
                    <SlidersHorizontal className="h-[18px] w-[18px] shrink-0 transition-transform duration-300 group-hover:scale-110" /> Filters
                    {activeExtraFilters > 0 && <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-orange-500 px-1.5 text-[11px] font-black text-white shadow-sm animate-in zoom-in">{activeExtraFilters}</span>}
                    <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-300 ${filtersOpen ? "rotate-180" : ""}`} />
                  </button>
                </div>
              </div>

              {filtersOpen && (
                <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-5 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Status</label>
                    <PremiumSelect value={statusFilter} onChange={setStatusFilter} options={statusOptions} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Product</label>
                    <PremiumSelect value={productFilter} onChange={setProductFilter} options={productOptions} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Shop</label>
                    <PremiumSelect value={shopFilter} onChange={setShopFilter} options={shopOptions} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Payment</label>
                    <PremiumSelect value={paymentFilter} onChange={setPaymentFilter} options={paymentOptions} />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
                  Active Orders
                  <span className="flex shrink-0 items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{filteredOrders.length}</span>
                </CardTitle>

                {/* --- CATEGORY TABS --- */}
                <div className="flex bg-slate-100/80 p-1 rounded-xl w-full xl:w-fit border border-slate-200/50">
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

                <Button 
                  onClick={handleExportCSV} 
                  disabled={filteredOrders.length === 0} 
                  className="group w-full xl:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:hover:shadow-md"
                >
                  <Download className="mr-2 h-[18px] w-[18px] transition-transform duration-300 group-hover:-translate-y-0.5" /> Export CSV
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  {/* FIX: Adjusted min-w widths tightly to fix horizontal scroll */}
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
                    {loading || paginatedOrders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} className="h-64 text-center">
                          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{loading ? "Loading..." : "No active orders found"}</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedOrders.map((order, idx) => {
                        // Safe date fallback display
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
                            
                            <TableCell className="py-4 font-black text-slate-900 text-[15px] truncate">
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

              {/* Pagination */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 bg-white px-6 py-4 rounded-b-[24px]">
                <p className="text-sm font-bold text-slate-500 text-center sm:text-left">
                  {filteredOrders.length === 0 ? "Showing 0 orders" : `Showing ${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, filteredOrders.length)} of ${filteredOrders.length}`}
                </p>
                <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
                  <button disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)} className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 disabled:opacity-40 shadow-sm">Prev</button>
                  <div className="flex items-center gap-1 px-1 overflow-x-auto stylish-scrollbar">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).filter(p => p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1)).map((page, index, array) => (
                      <React.Fragment key={page}>
                        {index > 0 && page - array[index - 1] > 1 && <span className="px-2 text-slate-300 font-bold">...</span>}
                        <button onClick={() => setCurrentPage(page)} className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl text-sm font-black transition-all duration-300 ease-out active:scale-90 ${currentPage === page ? "bg-orange-500 text-white shadow-md shadow-orange-500/20 scale-105" : "text-slate-600 hover:bg-slate-100"}`}>{page}</button>
                      </React.Fragment>
                    ))}
                  </div>
                  <button disabled={currentPage === totalPages || totalPages === 0} onClick={() => setCurrentPage((p) => p + 1)} className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 disabled:opacity-40 shadow-sm">Next</button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}