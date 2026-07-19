import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Search, CheckCircle2, IndianRupee, Clock, Download, 
  ChevronDown, SlidersHorizontal, Check, X, Store, Phone 
} from "lucide-react";
import { subscribeToOrders } from "@/services/orders.service";
import type { Order } from "@/types/order";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// --- THEME COMPONENTS ---
interface StatCardProps {
  label: string;
  value: string;
  subtext?: string;
  icon: React.ElementType;
  tone: "orange" | "blue" | "green" | "red" | "purple";
}

const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  red: { cardBg: "bg-rose-100/70", border: "border-rose-200", iconBg: "bg-rose-500", iconText: "text-white" },
  purple: { cardBg: "bg-violet-100/70", border: "border-violet-200", iconBg: "bg-violet-500", iconText: "text-white" },
};

function StatCard({ label, value, subtext, icon: Icon, tone }: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <div className={`group flex h-full items-start justify-between rounded-[24px] border ${styles.border} ${styles.cardBg} p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg`}>
      <div>
        <p className="text-xs font-black uppercase tracking-widest text-slate-500 mb-1">{label}</p>
        <p className="text-2xl font-black tracking-tight text-slate-900 transition-transform duration-300 group-hover:scale-105 origin-left">{value}</p>
        {subtext && <p className="mt-1 text-sm font-medium text-slate-500">{subtext}</p>}
      </div>
      <div className={`self-center flex-shrink-0 rounded-xl ${styles.iconBg} p-3 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
        <Icon className={`h-5 w-5 ${styles.iconText}`} />
      </div>
    </div>
  );
}

function PremiumSelect({ value, onChange, options, placeholder = "Select..." }: { value: string, onChange: (val: string) => void, options: { label: string; value: string }[], placeholder?: string }) {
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
      <button type="button" onClick={() => setIsOpen(!isOpen)} className={`flex h-12 w-full items-center justify-between rounded-xl border bg-slate-50/50 pl-4 pr-4 text-sm outline-none transition-all duration-300 ease-out active:scale-[0.98] focus:ring-2 focus:ring-orange-500/20 ${isOpen ? "border-orange-400 bg-white shadow-sm" : "border-slate-200 text-slate-700 hover:bg-slate-50 hover:shadow-sm"}`}>
        <span className="truncate font-bold text-slate-700">{selectedLabel}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${isOpen ? "rotate-180 text-orange-500 scale-110" : ""}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-[100] w-full overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl transition-all duration-200 animate-in fade-in zoom-in-95">
          <div className="max-h-60 overflow-y-auto pr-1 stylish-scrollbar">
            {options.map((option) => {
              const isSelected = value === option.value;
              return (
                <button key={option.value} type="button" onClick={() => { onChange(option.value); setIsOpen(false); }} className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-all duration-200 active:scale-[0.98] ${isSelected ? "bg-orange-50 text-orange-700 font-bold translate-x-1" : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 hover:translate-x-1"}`}>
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

// --- MAIN LOGIC ---
export default function TodayTransactions() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<"PENDING" | "CLEARED">("PENDING");
  // All Filters
  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("ALL");
  const [productFilter, setProductFilter] = useState("ALL");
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

  const parseAmount = (val: string | number | undefined) => Number(String(val || 0).replace(/[^0-9.-]+/g, "")) || 0;

  // Reset pagination when any filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search, shopFilter, productFilter, paymentFilter]);

  const todayStr = useMemo(() => {
    return new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, ' ');
  }, []);

  // 1. Filter ONLY for Today's Delivered Orders
  const todayDeliveredOrders = useMemo(() => {
    return orders.filter((order) => {
      const isDelivered = order.status === "Delivered" || order.status === "DELIVERED";
      const isToday = order.delivery_date === todayStr;
      return isDelivered && isToday;
    });
  }, [orders, todayStr]);

  // 2. Apply Search & All Custom Filters
  const searchedAndFiltered = useMemo(() => {
    return todayDeliveredOrders.filter((order) => {
      const query = search.toLowerCase();
      const matchesSearch =
        order.orderNo?.toLowerCase().includes(query) ||
        order.shopName?.toLowerCase().includes(query) ||
        order.ownerPhone?.includes(query);
      const matchesShop = shopFilter === "ALL" ? true : order.shopName === shopFilter;
      const productType = order.chicken_type || order.order_type || "-";
      const matchesProduct = productFilter === "ALL" ? true : productType === productFilter;
      // Payment filter is only heavily relevant in the CLEARED tab, but applied globally here
      const method = String(order.payment_method).toUpperCase();
      const matchesPayment = activeTab === "PENDING" || paymentFilter === "ALL" ? true : method === paymentFilter;

      return matchesSearch && matchesShop && matchesProduct && matchesPayment;
    }).sort((a, b) => {
      const timeB = b.createdAt || 0;
      const timeA = a.createdAt || 0;
      return timeB - timeA;
    });
  }, [todayDeliveredOrders, search, shopFilter, productFilter, paymentFilter, activeTab]);

  // 3. Business Logic Splits
  const pendingOrders = searchedAndFiltered.filter(o => o.paymentSettled === false && String(o.payment_method).toUpperCase() !== "PAY LATER" && o.paymentStatus !== "Added to Credit");
  const clearedOrders = searchedAndFiltered.filter(o => o.paymentSettled === true || String(o.payment_method).toUpperCase() === "PAY LATER" || o.paymentStatus === "Added to Credit");

  const activeData = activeTab === "PENDING" ? pendingOrders : clearedOrders;
  const pendingAmount = pendingOrders.reduce((sum, o) => sum + parseAmount(o.total_cost), 0);
  const clearedAmount = clearedOrders.reduce((sum, o) => sum + parseAmount(o.total_cost), 0);

  const totalPages = Math.ceil(activeData.length / itemsPerPage);
  const paginatedOrders = activeData.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Dynamic Options mapped straight from today's active data
  const shopOptions = [{ label: "All Shops", value: "ALL" }, ...[...new Set(todayDeliveredOrders.map((o) => o.shopName).filter(Boolean))].map((shop) => ({ label: String(shop), value: String(shop) }))];
  const productOptions = [{ label: "All Products", value: "ALL" }, ...[...new Set(todayDeliveredOrders.map((o) => o.chicken_type || o.order_type || "-").filter(p => p !== "-"))].map((prod) => ({ label: String(prod), value: String(prod) }))];
  const paymentOptions = [{ label: "All Methods", value: "ALL" }, ...[...new Set(todayDeliveredOrders.map((o) => String(o.payment_method).toUpperCase()).filter(m => m && m !== "PENDING"))].map((method) => ({ label: method, value: method }))];

  const activeExtraFilters = [
    shopFilter !== "ALL",
    productFilter !== "ALL",
    activeTab === "CLEARED" && paymentFilter !== "ALL"
  ].filter(Boolean).length;
  const hasAnyFilterActive = search !== "" || activeExtraFilters > 0;
  const clearAllFilters = () => {
    setSearch("");
    setShopFilter("ALL");
    setProductFilter("ALL");
    setPaymentFilter("ALL");
  };

  const handleExportCSV = () => {
    if (activeData.length === 0) return;
    const headers = ["Order ID", "Shop Name", "Contact", "Product", "Billing State", "Amount (INR)", "Delivery Date"];
    const csvRows = activeData.map((order) => {
      const method = String(order.payment_method).toUpperCase();
      
      let state = "PENDING";
      if (activeTab === "PENDING") {
        state = "AWAITING ACTION";
      } else if (order.paymentStatus === "Added to Credit" || method === "PAY LATER") {
        state = "ADDED TO CREDIT";
      } else {
        state = "PAID ONLINE";
      }

      const product = order.chicken_type || order.order_type || "-";
      return [`"${order.orderNo}"`, `"${order.shopName}"`, `"${order.ownerPhone}"`, `"${product}"`, `"${state}"`, parseAmount(order.total_cost), `"${order.delivery_date}"`].join(",");
    });
    const csvString = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${activeTab}_Transactions_${todayStr.replace(/ /g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Today's Transactions</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Monitor billing actions strictly for {todayStr} deliveries.</p>
          </div>
          <div className="flex bg-slate-200/60 p-1.5 rounded-2xl w-full sm:w-auto shadow-inner">
            <button
              onClick={() => setActiveTab("PENDING")}
              className={`flex-1 sm:flex-none px-8 py-2.5 rounded-xl text-sm font-black uppercase tracking-widest transition-all duration-300 ease-out ${activeTab === "PENDING" ? "bg-white text-orange-600 shadow-sm scale-100" : "text-slate-500 hover:text-slate-700 hover:scale-95"}`}
            >
              Pending ({pendingOrders.length})
            </button>
            <button
              onClick={() => setActiveTab("CLEARED")}
              className={`flex-1 sm:flex-none px-8 py-2.5 rounded-xl text-sm font-black uppercase tracking-widest transition-all duration-300 ease-out ${activeTab === "CLEARED" ? "bg-white text-emerald-600 shadow-sm scale-100" : "text-slate-500 hover:text-slate-700 hover:scale-95"}`}
            >
              Cleared ({clearedOrders.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <StatCard label="Awaiting Action" value={`₹${pendingAmount.toLocaleString('en-IN')}`} subtext={`${pendingOrders.length} orders need attention`} icon={Clock} tone="orange" />
          <StatCard label="Accounted / Cleared" value={`₹${clearedAmount.toLocaleString('en-IN')}`} subtext={`${clearedOrders.length} orders settled or deferred`} icon={CheckCircle2} tone="green" />
        </div>

        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1 group">
                  <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
                  <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Order ID, Shop, Phone..." className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20" />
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
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Shop / Buyer</label>
                    <PremiumSelect value={shopFilter} onChange={setShopFilter} options={shopOptions} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Product</label>
                    <PremiumSelect value={productFilter} onChange={setProductFilter} options={productOptions} />
                  </div>
                  {activeTab === "CLEARED" && (
                    <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                      <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Payment Method</label>
                      <PremiumSelect value={paymentFilter} onChange={setPaymentFilter} options={paymentOptions} />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
                  {activeTab === "PENDING" ? "Awaiting Settlement" : "Accounted Ledger"}
                  <span className="flex shrink-0 items-center justify-center px-3 py-1 rounded-lg bg-slate-100 text-sm font-bold text-slate-500">{activeData.length}</span>
                </CardTitle>

                <Button
                  onClick={handleExportCSV}
                  disabled={activeData.length === 0}
                  className="group w-full sm:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:hover:shadow-md"
                >
                  <Download className="mr-2 h-[18px] w-[18px] transition-transform duration-300 group-hover:-translate-y-0.5" /> Export Data
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md">
                    <TableRow className="border-b border-slate-200 hover:bg-transparent">
                      <TableHead className="pl-6 w-[12%] min-w-[110px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Order ID</TableHead>
                      <TableHead className="w-[15%] min-w-[150px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Shop & Contact</TableHead>
                      <TableHead className="w-[12%] min-w-[120px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Product</TableHead>
                      <TableHead className="w-[12%] min-w-[120px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Delivery Date</TableHead>
                      <TableHead className="w-[12%] min-w-[120px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Billing State</TableHead>
                      <TableHead className="pr-6 w-[10%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading || paginatedOrders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-64 text-center">
                          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{loading ? "Loading..." : `No ${activeTab.toLowerCase()} orders found`}</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedOrders.map((order, idx) => {
                        const method = String(order.payment_method).toUpperCase();
                        const product = order.chicken_type || order.order_type || "-";
                        
                        let stateBadge = "PENDING";
                        let badgeClasses = "bg-orange-100 text-orange-700 border-orange-200";

                        if (activeTab === "PENDING") {
                          stateBadge = "AWAITING ACTION";
                        } else {
                          if (order.paymentStatus === "Added to Credit" || method === "PAY LATER") {
                            stateBadge = "ADDED TO CREDIT";
                            badgeClasses = "bg-purple-100 text-purple-700 border-purple-200";
                          } else {
                            stateBadge = "PAID ONLINE";
                            badgeClasses = "bg-emerald-100 text-emerald-700 border-emerald-200";
                          }
                        }

                        return (
                          <TableRow
                            key={order.id}
                            onClick={() => navigate(`/order-history/${order.orderNo}`)}
                            className={`group cursor-pointer border-b border-slate-100 transition-all duration-200 active:bg-orange-100/50 hover:bg-orange-50/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}
                          >
                            <TableCell className="py-4 pl-6 font-black text-sm text-slate-900 group-hover:text-orange-600 transition-colors">{order.orderNo}</TableCell>
                            <TableCell className="py-4">
                              <div className="flex flex-col">
                                <span className="font-bold text-sm text-slate-800 flex items-center gap-1.5"><Store size={14} className="text-slate-400"/> {order.shopName || "-"}</span>
                                <span className="text-xs font-bold text-slate-500 mt-0.5">{order.ownerName} · <Phone size={10} className="inline mr-0.5"/>{order.ownerPhone}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-4">
                              <span className="font-bold text-[13px] text-slate-700">{product}</span>
                            </TableCell>
                            <TableCell className="py-4 font-bold text-[13px] text-slate-600">
                              {order.delivery_date}
                            </TableCell>
                            <TableCell className="py-4">
                              <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border ${badgeClasses}`}>
                                {stateBadge}
                              </span>
                            </TableCell>
                            <TableCell className="py-4 pr-6 text-right font-black text-[15px] text-slate-900">
                              ₹{parseAmount(order.total_cost).toLocaleString("en-IN")}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 bg-white px-6 py-4 rounded-b-[24px]">
                <p className="text-sm font-bold text-slate-500 text-center sm:text-left">
                  {activeData.length === 0 ? "Showing 0 orders" : `Showing ${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, activeData.length)} of ${activeData.length}`}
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