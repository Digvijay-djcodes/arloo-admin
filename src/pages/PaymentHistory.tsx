import React, { useState, useEffect, useRef, useMemo } from "react";
import { collection, collectionGroup, getDocs, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { fetchAllTerritories, isRecordInAdminScope } from "@/services/territory.service";
import { useAuth } from "@/context/AuthContext";
import type { DistrictItem, ZoneItem } from "@/types/territory";
import { 
  CheckCircle2, Search, Download, IndianRupee, 
  ChevronDown, SlidersHorizontal, Check, X, Wallet, CreditCard, 
  Store, History, Phone, CalendarDays, ArrowRightLeft
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

// --- SAFE DATE PARSER ---
function parseFlexibleDate(dateStr: string | undefined): Date | null {
  if (!dateStr || dateStr === "-") return null;
  if (dateStr.includes("/") || dateStr.includes("-")) {
    const sep = dateStr.includes("/") ? "/" : "-";
    const parts = dateStr.split(sep);
    if (parts.length === 3) {
      if (parts[2].length === 4) {
        return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
      }
      if (parts[0].length === 4) {
        return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      }
    }
  }
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? null : parsed;
}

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
interface PaymentRecord {
  id: string;
  orderId: string;
  invoiceId: string;
  amount: string | number;
  paymentDate: string;   
  pureDate: string;      
  paymentMethod: string;
  status: string;
  transactionId: string;
  chickenType: string;
  totalWeight: string;
  createdAt: number;
  isCreditRepayment: boolean;
  coinsValue: number;
  onlinePaid: number;
  shopName: string;
  ownerName: string;
  ownerPhone: string;
  stateId: string;
  districtId: string;
  zoneId: string;
  zoneName: string;
}

export default function PaymentHistory() {
  const { adminData } = useAuth();
  const [rawPayments, setRawPayments] = useState<PaymentRecord[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("ALL_TIME");
  const [shopFilter, setShopFilter] = useState("ALL");
  const [districtFilter, setDistrictFilter] = useState("ALL");
  const [zoneFilter, setZoneFilter] = useState("ALL");
  const [filtersOpen, setFiltersOpen] = useState(false);
  
  const [fromDate, setFromDate] = useState<Date | undefined>();
  const [toDate, setToDate] = useState<Date | undefined>();

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => { setSearch(e.target.value); setCurrentPage(1); };
  const handleMethodChange = (val: string) => { setMethodFilter(val); setCurrentPage(1); };
  const handleTypeChange = (val: string) => { setTypeFilter(val); setCurrentPage(1); };
  const handleDateChange = (val: string) => { setDateFilter(val); setCurrentPage(1); };
  const handleShopChange = (val: string) => { setShopFilter(val); setCurrentPage(1); };
  const handleDistrictChange = (val: string) => { setDistrictFilter(val); setZoneFilter("ALL"); setCurrentPage(1); };
  const handleZoneChange = (val: string) => { setZoneFilter(val); setCurrentPage(1); };
  const handleFromDateChange = (date: Date | undefined) => { setFromDate(date); setCurrentPage(1); };
  const handleToDateChange = (date: Date | undefined) => { setToDate(date); setCurrentPage(1); };

  useEffect(() => {
    const fetchLedgerAndShops = async () => {
      setLoading(true);
      try {
        const [paymentsSnap, ordersSnap, shopsSnap, territories] = await Promise.all([
          getDocs(query(collectionGroup(db, "payments"))),
          getDocs(query(collectionGroup(db, "orders"))),
          getDocs(collection(db, "shops")),
          fetchAllTerritories().catch(() => ({ states: [], districts: [], zones: [] })),
        ]);

        setDistricts(territories.districts);
        setZones(territories.zones);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const shopById: Record<string, any> = {};
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const shopByName: Record<string, any> = {};

        shopsSnap.forEach((docSnap) => {
          const s = docSnap.data();
          const info = {
            shopName: s.shopName || "-",
            ownerName: s.ownerName || "-",
            ownerPhone: s.ownerPhone || "-",
            stateId: s.stateId || "",
            districtId: s.districtId || "",
            zoneId: s.zoneId || "",
            zoneName: s.zoneName || "",
          };
          shopById[docSnap.id] = info;
          if (s.userId) shopById[String(s.userId)] = info;
          if (s.shopName) shopByName[String(s.shopName).trim().toLowerCase()] = info;
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const orderDict: Record<string, any> = {};
        ordersSnap.forEach((docSnap) => {
          const d = docSnap.data();
          const uid = String(d.firebaseUid || d.userId || d.shopId || "");
          const nameKey = String(d.shopName || "").trim().toLowerCase();
          const shopMeta = (uid && shopById[uid]) || (nameKey && shopByName[nameKey]) || {};

          const details = {
            shopName: d.shopName || shopMeta.shopName || "-",
            ownerName: d.ownerName || shopMeta.ownerName || "-",
            ownerPhone: d.ownerPhone || shopMeta.ownerPhone || "-",
            stateId: d.stateId || shopMeta.stateId || "",
            districtId: d.districtId || shopMeta.districtId || "",
            zoneId: d.zoneId || shopMeta.zoneId || "",
            zoneName: d.zoneName || shopMeta.zoneName || "",
          };
          if (d.orderNo) orderDict[d.orderNo] = details;
          if (uid) orderDict[uid] = details;
        });
        
        const ledgerData: PaymentRecord[] = [];

        paymentsSnap.forEach((docSnap) => {
          const data = docSnap.data();
          const parentShopUid = docSnap.ref.parent.parent?.id || "";
          const pDate = data.paymentDate || "";
          const pureDateStr = pDate.includes(",") ? pDate.split(",")[0].trim() : pDate;
          
          const isCredit = String(data.orderId || "").toUpperCase().startsWith("CREDIT");
          const mappedShop =
            orderDict[data.orderId] ||
            orderDict[data.uid] ||
            shopById[data.uid] ||
            shopById[parentShopUid] || {
              shopName: "Unknown",
              ownerName: "-",
              ownerPhone: "-",
              stateId: data.stateId || "",
              districtId: data.districtId || "",
              zoneId: data.zoneId || "",
              zoneName: data.zoneName || "",
            };

          ledgerData.push({
            id: docSnap.id,
            orderId: data.orderId || "-",
            invoiceId: data.invoiceId || "-",
            amount: data.amount || 0,
            paymentDate: pDate,
            pureDate: pureDateStr || "-",
            paymentMethod: data.paymentMethod || "-",
            status: data.status || "Paid",
            transactionId: data.transactionId || "-",
            chickenType: data.chickenType || "-",
            totalWeight: data.totalWeight || "-",
            createdAt: data.createdAt || 0,
            isCreditRepayment: isCredit,
            coinsValue: Number(data.coinsValue) || 0,
            onlinePaid: Number(data.onlinePaid) || 0,
            ...mappedShop
          });
        });

        ledgerData.sort((a, b) => b.createdAt - a.createdAt);
        setRawPayments(ledgerData);
      } catch (error) {
        console.error("Failed to fetch payment history:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchLedgerAndShops();
  }, []);

  const payments = useMemo(() => {
    return rawPayments.filter((p) =>
      isRecordInAdminScope({ stateId: p.stateId, districtId: p.districtId, zoneId: p.zoneId }, adminData)
    );
  }, [rawPayments, adminData]);

  const parseAmount = (val: string | number) => Number(String(val).replace(/[^0-9.-]+/g, "")) || 0;

  const uniqueMethods = useMemo(() => {
    const methods = new Set<string>();
    payments.forEach(p => {
      if (p.paymentMethod.includes("+")) methods.add("SPLIT TENDER");
      else methods.add(String(p.paymentMethod).toUpperCase());
    });
    return Array.from(methods);
  }, [payments]);

  const uniqueShops = useMemo(() => {
    return Array.from(new Set(payments.map(p => p.shopName).filter(s => s !== "Unknown" && s !== "-")));
  }, [payments]);

  const now = new Date();

  const filteredByDate = payments.filter((p) => {
    if (dateFilter === "ALL_TIME") return true;
    const date = parseFlexibleDate(p.pureDate);
    if (!date) return false;

    switch (dateFilter) {
      case "TODAY": return date.toDateString() === now.toDateString();
      case "LAST_7_DAYS": return now.getTime() - date.getTime() <= 7 * 24 * 60 * 60 * 1000;
      case "LAST_30_DAYS": return now.getTime() - date.getTime() <= 30 * 24 * 60 * 60 * 1000;
      case "CUSTOM": {
        if (!fromDate || !toDate) return false;
        const from = new Date(fromDate);
        from.setHours(0, 0, 0, 0);
        const to = new Date(toDate);
        to.setHours(23, 59, 59, 999);
        return date >= from && date <= to;
      }
      default: return true;
    }
  });

  const filteredPayments = filteredByDate.filter((p) => {
    const query = search.toLowerCase();
    const matchesSearch = 
      p.transactionId.toLowerCase().includes(query) || 
      p.orderId.toLowerCase().includes(query) || 
      p.shopName.toLowerCase().includes(query) ||
      p.ownerPhone.includes(query);
    
    let matchesMethod = true;
    if (methodFilter !== "ALL") {
      if (methodFilter === "SPLIT TENDER") matchesMethod = p.paymentMethod.includes("+");
      else matchesMethod = String(p.paymentMethod).toUpperCase() === methodFilter;
    }
    
    const matchesType = typeFilter === "ALL" 
      ? true 
      : typeFilter === "CREDIT" ? p.isCreditRepayment : !p.isCreditRepayment;

    const matchesShop = shopFilter === "ALL" ? true : p.shopName === shopFilter;
    const matchesDistrict = districtFilter === "ALL" ? true : p.districtId === districtFilter;
    const matchesZone = zoneFilter === "ALL" ? true : p.zoneId === zoneFilter;
    
    return matchesSearch && matchesMethod && matchesType && matchesShop && matchesDistrict && matchesZone;
  });

  const totalRevenue = filteredPayments.reduce((sum, p) => sum + parseAmount(p.amount), 0);
  const creditClearances = filteredPayments.filter(p => p.isCreditRepayment).length;
  const directOrders = filteredPayments.length - creditClearances;

  const totalPages = Math.ceil(filteredPayments.length / itemsPerPage);
  const paginatedPayments = filteredPayments.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const scopedDistricts = districts.filter((d) => d.isActive && isRecordInAdminScope({ stateId: d.stateId, districtId: d.id }, adminData));
  const scopedZones = zones.filter(
    (z) =>
      z.isActive &&
      isRecordInAdminScope(z, adminData) &&
      (districtFilter === "ALL" || z.districtId === districtFilter)
  );

  const dateOptions = [
    { label: "All Time", value: "ALL_TIME" },
    { label: "Today", value: "TODAY" }, 
    { label: "Last 7 Days", value: "LAST_7_DAYS" }, 
    { label: "Last 30 Days", value: "LAST_30_DAYS" }, 
    { label: "Custom Range", value: "CUSTOM" }
  ];
  const typeOptions = [
    { label: "All Types", value: "ALL" },
    { label: "Direct Orders", value: "ORDER" },
    { label: "Credit Clearances", value: "CREDIT" }
  ];
  const methodOptions = [{ label: "All Methods", value: "ALL" }, ...uniqueMethods.map((m) => ({ label: m, value: m }))];
  const shopOptions = [{ label: "All Shops", value: "ALL" }, ...uniqueShops.map((s) => ({ label: s, value: s }))];
  const districtOptions = [{ label: "All Districts", value: "ALL" }, ...scopedDistricts.map((d) => ({ label: d.name, value: d.id }))];
  const zoneOptions = [{ label: "All Zones", value: "ALL" }, ...scopedZones.map((z) => ({ label: `${z.name} (${z.districtName})`, value: z.id }))];

  const activeExtraFilters = [
    methodFilter !== "ALL",
    typeFilter !== "ALL",
    shopFilter !== "ALL",
    districtFilter !== "ALL",
    zoneFilter !== "ALL",
  ].filter(Boolean).length;
  const hasAnyFilterActive = search !== "" || dateFilter !== "ALL_TIME" || activeExtraFilters > 0;
  
  const clearAllFilters = () => { 
    setSearch(""); setDateFilter("ALL_TIME"); setMethodFilter("ALL"); 
    setTypeFilter("ALL"); setShopFilter("ALL"); setDistrictFilter("ALL");
    setZoneFilter("ALL"); setFromDate(undefined); setToDate(undefined); 
    setCurrentPage(1);
  };

  const handleExportCSV = () => {
    if (filteredPayments.length === 0) return;
    const headers = ["Transaction ID", "Category", "Shop Name", "Zone", "Contact", "Order ID", "Date", "Method", "Coins Used", "Online Paid", "Total Amount (INR)", "Status"];
    const csvRows = filteredPayments.map((p) => {
      return [`"${p.transactionId}"`, `"${p.isCreditRepayment ? 'CREDIT REPAYMENT' : 'DIRECT ORDER'}"`, `"${p.shopName}"`, `"${p.zoneName || "-"}"`, `"${p.ownerPhone}"`, `"${p.orderId}"`, `"${p.paymentDate}"`, `"${p.paymentMethod}"`, p.coinsValue, p.onlinePaid, parseAmount(p.amount), `"${p.status}"`].join(",");
    });

    const csvString = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Settled_Payments_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8 font-sans">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Payment History</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Immutable ledger of cleared transactions and credit repayments.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Transactions" value={String(filteredPayments.length)} subtext="Successfully settled" icon={History} tone="blue" />
          <StatCard label="Direct Orders" value={String(directOrders)} subtext="Paid immediately" icon={CheckCircle2} tone="green" />
          <StatCard label="Credit Cleared" value={String(creditClearances)} subtext="Weekly tab payouts" icon={ArrowRightLeft} tone="purple" />
          <StatCard label="Filtered Revenue" value={`₹${totalRevenue.toLocaleString('en-IN')}`} subtext="Total settled money" icon={IndianRupee} tone="orange" />
        </div>

        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                
                <div className="relative flex-1 group">
                  <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
                  <input type="text" value={search} onChange={handleSearch} placeholder="Search TXN ID, Shop, Order ID, Phone..." className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20" />
                </div>

                <div className="relative w-full sm:w-[200px]">
                  <PremiumSelect value={dateFilter} onChange={handleDateChange} options={dateOptions} />
                </div>

                <div className="hidden h-12 w-px bg-slate-200 sm:block" />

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

              {dateFilter === "CUSTOM" && (
                <div className="mt-4 flex flex-col sm:flex-row items-start gap-4 rounded-xl bg-orange-50/50 p-4 border border-orange-100 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex w-full sm:w-auto flex-col gap-1.5">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-500">From Date</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={`h-12 w-full sm:w-[160px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold justify-start transition-all duration-300 flex items-center hover:bg-slate-50 ${!fromDate ? "text-slate-400" : "text-slate-700"}`}
                        >
                          <CalendarDays className="mr-2 h-4 w-4 text-orange-500" />
                          {fromDate ? fromDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 bg-white border-slate-200 shadow-xl rounded-xl" align="start">
                        <Calendar
                          mode="single"
                          selected={fromDate}
                          onSelect={handleFromDateChange}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="flex w-full sm:w-auto flex-col gap-1.5">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-500">To Date</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={`h-12 w-full sm:w-[160px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold justify-start transition-all duration-300 flex items-center hover:bg-slate-50 ${!toDate ? "text-slate-400" : "text-slate-700"}`}
                        >
                          <CalendarDays className="mr-2 h-4 w-4 text-orange-500" />
                          {toDate ? toDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 bg-white border-slate-200 shadow-xl rounded-xl" align="start">
                        <Calendar
                          mode="single"
                          selected={toDate}
                          onSelect={handleToDateChange}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              )}

              {filtersOpen && (
                <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-5 animate-in fade-in slide-in-from-top-2 duration-300">
                  {scopedDistricts.length > 1 && (
                    <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                      <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">District</label>
                      <PremiumSelect value={districtFilter} onChange={handleDistrictChange} options={districtOptions} />
                    </div>
                  )}
                  {scopedZones.length > 0 && (
                    <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                      <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Zone</label>
                      <PremiumSelect value={zoneFilter} onChange={handleZoneChange} options={zoneOptions} />
                    </div>
                  )}
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Payment Type</label>
                    <PremiumSelect value={typeFilter} onChange={handleTypeChange} options={typeOptions} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Payment Method</label>
                    <PremiumSelect value={methodFilter} onChange={handleMethodChange} options={methodOptions} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[160px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Shop Details</label>
                    <PremiumSelect value={shopFilter} onChange={handleShopChange} options={shopOptions} />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
            <div className="bg-white px-6 py-4 flex flex-col sm:flex-row items-center justify-between border-b border-slate-100">
              <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
                Transaction Ledger
                <span className="flex shrink-0 items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{filteredPayments.length}</span>
              </CardTitle>

              <Button 
                onClick={handleExportCSV} 
                disabled={filteredPayments.length === 0} 
                className="group w-full sm:w-auto mt-3 sm:mt-0 rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-10 px-6 font-bold disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100"
              >
                <Download className="mr-2 h-[16px] w-[16px] transition-transform duration-300 group-hover:-translate-y-0.5" /> Export Data
              </Button>
            </div>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md">
                    <TableRow className="border-b border-slate-200 hover:bg-transparent">
                      <TableHead className="pl-6 w-[16%] min-w-[160px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Transaction ID</TableHead>
                      <TableHead className="w-[14%] min-w-[140px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Category</TableHead>
                      <TableHead className="w-[17%] min-w-[160px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Shop & Contact</TableHead>
                      <TableHead className="w-[16%] min-w-[140px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Order Ref</TableHead>
                      <TableHead className="w-[14%] min-w-[140px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Method Details</TableHead>
                      <TableHead className="w-[16%] min-w-[160px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Payment Date</TableHead>
                      <TableHead className="pr-6 w-[10%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading || paginatedPayments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-64 text-center">
                          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{loading ? "Loading Ledger..." : "No transactions found"}</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedPayments.map((payment, idx) => (
                        <TableRow 
                          key={payment.id} 
                          className={`group border-b border-slate-100 transition-all duration-200 hover:bg-orange-50/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}
                        >
                          <TableCell className="py-4 pl-6">
                            <span className={`font-black text-[14px] font-mono tracking-tight ${payment.isCreditRepayment ? 'text-indigo-600' : 'text-slate-900'}`}>{payment.transactionId}</span>
                          </TableCell>
                          
                          <TableCell className="py-4">
                            {payment.isCreditRepayment ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-indigo-100 text-indigo-700 border border-indigo-200">
                                CREDIT CLEARANCE
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-emerald-100 text-emerald-700 border border-emerald-200">
                                DIRECT ORDER
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="py-4">
                            <div className="flex flex-col">
                              <span className="font-bold text-[14px] text-slate-800 flex items-center gap-1.5">
                                <Store size={14} className="text-slate-400"/> {payment.shopName}
                                {payment.zoneName && <span className="text-[11px] font-bold text-orange-600">({payment.zoneName})</span>}
                              </span>
                              <span className="text-[11px] font-bold text-slate-500 mt-0.5">{payment.ownerName} · <Phone size={10} className="inline mr-0.5"/>{payment.ownerPhone}</span>
                            </div>
                          </TableCell>
                          
                          <TableCell className="py-4">
                            <div className="flex flex-col">
                              <span className="font-bold text-[14px] text-slate-800">{payment.orderId !== "-" ? payment.orderId : "N/A"}</span>
                              <span className="text-[11px] font-bold text-slate-400 mt-0.5">{payment.invoiceId !== "-" ? payment.invoiceId : "N/A"}</span>
                            </div>
                          </TableCell>
                          
                          <TableCell className="py-4">
                            <div className="flex flex-col gap-1.5">
                              {payment.coinsValue > 0 && (
                                <span className="text-[12px] font-bold text-amber-600 flex items-center gap-1.5"><Wallet size={14}/> Coins: ₹{payment.coinsValue}</span>
                              )}
                              {payment.onlinePaid > 0 && (
                                <span className="text-[12px] font-bold text-blue-600 flex items-center gap-1.5"><CreditCard size={14}/> Online: ₹{payment.onlinePaid}</span>
                              )}
                              {payment.coinsValue === 0 && payment.onlinePaid === 0 && (
                                <span className="text-[12px] font-bold text-slate-600 truncate max-w-[150px]" title={payment.paymentMethod}>
                                  {payment.paymentMethod}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          
                          <TableCell className="py-4 font-bold text-[13px] text-slate-700">
                            <span className="flex items-center gap-1.5"><CalendarDays size={14} className="text-slate-400"/> {payment.paymentDate}</span>
                          </TableCell>
                          
                          <TableCell className="py-4 pr-6 text-right">
                            <div className="flex flex-col items-end">
                              <span className="font-black text-[16px] text-emerald-600">₹{parseAmount(payment.amount).toLocaleString('en-IN')}</span>
                              <span className="inline-flex mt-1.5 items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest bg-emerald-100 text-emerald-700 border border-emerald-200">
                                {payment.status}
                              </span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 bg-white px-6 py-4 rounded-b-[24px]">
                <p className="text-sm font-bold text-slate-500 text-center sm:text-left">
                  {filteredPayments.length === 0 ? "Showing 0 transactions" : `Showing ${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, filteredPayments.length)} of ${filteredPayments.length}`}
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