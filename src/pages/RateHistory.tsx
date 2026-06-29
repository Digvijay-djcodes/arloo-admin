import React, { useState, useEffect, useRef } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  TrendingDown,
  MapPin,
  Calendar,
  Search,
  Download,
  ChevronDown,
  SlidersHorizontal,
  Check,
  X,
  IndianRupee,
  History,
  Loader2,
  Tag,
  UserCircle
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// ---------------------------------------------------------------------------
// Transformed History Row Interface
// ---------------------------------------------------------------------------
interface HistoryRow {
  uniqueId: string;
  districtCode: string;
  districtName: string;
  stateName: string;
  commodityType: string; // e.g., "Broiler Chicken", "Egg"
  unit: string;          // e.g., "kg", "tray"
  arloRate: number;
  marketRate: number;
  margin: number;
  updatedAt: number;
  updatedBy: string;
}

// ---------------------------------------------------------------------------
// Premium Stat Card
// ---------------------------------------------------------------------------
interface StatCardProps {
  label: string;
  value: string | React.ReactNode;
  subtext?: string;
  icon: React.ElementType;
  tone: "orange" | "blue" | "green" | "purple" | "slate";
}

const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  purple: { cardBg: "bg-violet-100/70", border: "border-violet-200", iconBg: "bg-violet-500", iconText: "text-white" },
  slate: { cardBg: "bg-slate-100/70", border: "border-slate-200", iconBg: "bg-slate-500", iconText: "text-white" },
};

function StatCard({ label, value, subtext, icon: Icon, tone }: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <div className={`flex h-full items-start justify-between rounded-2xl border ${styles.border} ${styles.cardBg} p-5 shadow-sm transition-shadow hover:shadow-md`}>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-1">{label}</p>
        <div className="text-2xl font-black tracking-tight text-slate-900">{value}</div>
        {subtext && <p className="mt-1 text-xs font-medium text-slate-500">{subtext}</p>}
      </div>
      <div className={`self-center flex-shrink-0 rounded-xl ${styles.iconBg} p-3 shadow-sm`}>
        <Icon className={`h-5 w-5 ${styles.iconText}`} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Custom Dropdown Component
// ---------------------------------------------------------------------------
interface PremiumSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: { label: string; value: string }[];
  placeholder?: string;
  disabled?: boolean;
}

function PremiumSelect({ value, onChange, options, placeholder = "Select...", disabled = false }: PremiumSelectProps) {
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
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`flex h-11 w-full items-center justify-between rounded-xl border pl-4 pr-4 text-sm outline-none transition-all ${
          disabled ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed" :
          isOpen ? "border-orange-400 bg-white shadow-sm ring-2 ring-orange-500/20" : "bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-50"
        }`}
      >
        <span className="truncate font-bold">{selectedLabel}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180 text-orange-500" : "text-slate-400"}`} />
      </button>

      {isOpen && !disabled && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-[100] w-full overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl transition-all duration-200 animate-in fade-in zoom-in-95">
          <div className="max-h-60 overflow-y-auto pr-1 stylish-scrollbar">
            {options.map((option) => {
              const isSelected = value === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => { onChange(option.value); setIsOpen(false); }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    isSelected ? "bg-orange-50 text-orange-700 font-bold" : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-orange-500" />}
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
// Main RateHistory Component
// ---------------------------------------------------------------------------
export default function RateHistory() {
  const [historyLog, setHistoryLog] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("ALL");
  const [districtFilter, setDistrictFilter] = useState("ALL");
  const [commodityFilter, setCommodityFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("LAST_30_DAYS");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    async function fetchHistory() {
      try {
        // Replace "rates" with "rateHistory" in the future when your backend logs history
        const ratesRef = collection(db, "rates"); 
        const snapshot = await getDocs(ratesRef);
        
        const extractedHistory: HistoryRow[] = [];

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          const docId = docSnap.id;

          // SMART UNROLLER: Dynamically detects any chicken or egg type in the schema
          Object.keys(data).forEach(key => {
            if (key.endsWith('Arlo')) {
              const baseName = key.replace('Arlo', ''); // e.g., 'broiler', 'egg', 'country'
              const marketKey = `${baseName}Market`;
              
              if (data[key] !== undefined && data[marketKey] !== undefined) {
                // Format the commodity name beautifully
                let commodityName = baseName.charAt(0).toUpperCase() + baseName.slice(1);
                if (commodityName.toLowerCase() === 'broiler') commodityName = "Broiler Chicken";
                if (commodityName.toLowerCase() === 'egg') commodityName = "Egg";

                const isEgg = commodityName.toLowerCase().includes("egg");
                
                extractedHistory.push({
                  uniqueId: `${docId}-${baseName}-${data.updatedAt}`,
                  districtCode: data.districtCode || docId,
                  districtName: data.districtName || "Unknown",
                  stateName: data.stateName || "Unknown",
                  commodityType: commodityName,
                  unit: isEgg ? "tray" : "kg",
                  arloRate: Number(data[key]),
                  marketRate: Number(data[marketKey]),
                  margin: Number(data[marketKey]) - Number(data[key]),
                  updatedAt: data.updatedAt || 0,
                  updatedBy: data.updatedBy || "System"
                });
              }
            }
          });
        });

        // Sort descending by date (Newest history first)
        extractedHistory.sort((a, b) => b.updatedAt - a.updatedAt);
        setHistoryLog(extractedHistory);

      } catch (error) {
        console.error("Error fetching rate history:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchHistory();
  }, []);

  // Reset pagination when filters change
  useEffect(() => setCurrentPage(1), [search, stateFilter, districtFilter, commodityFilter, dateFilter, fromDate, toDate]);

  // Reset district if state changes
  useEffect(() => setDistrictFilter("ALL"), [stateFilter]);

  // --- FILTER LOGIC ---
  const now = new Date();
  const filteredHistory = historyLog.filter((row) => {
    
    // 1. Date Filter
    if (row.updatedAt) {
      const rowDate = new Date(row.updatedAt);
      switch (dateFilter) {
        case "TODAY":
          if (rowDate.toDateString() !== now.toDateString()) return false;
          break;
        case "LAST_7_DAYS":
          if (now.getTime() - rowDate.getTime() > 7 * 24 * 60 * 60 * 1000) return false;
          break;
        case "LAST_30_DAYS":
          if (now.getTime() - rowDate.getTime() > 30 * 24 * 60 * 60 * 1000) return false;
          break;
        case "CUSTOM":
          if (fromDate && toDate) {
            const from = new Date(fromDate);
            const to = new Date(toDate);
            to.setHours(23, 59, 59, 999);
            if (rowDate < from || rowDate > to) return false;
          }
          break;
      }
    }

    // 2. Search Filter
    const query = search.toLowerCase();
    const matchesSearch = 
      row.districtName.toLowerCase().includes(query) ||
      row.stateName.toLowerCase().includes(query) ||
      row.updatedBy.toLowerCase().includes(query) ||
      row.commodityType.toLowerCase().includes(query);

    // 3. Dropdown Filters
    const matchesState = stateFilter === "ALL" || row.stateName === stateFilter;
    const matchesDistrict = districtFilter === "ALL" || row.districtName === districtFilter;
    const matchesCommodity = commodityFilter === "ALL" || row.commodityType === commodityFilter;

    return matchesSearch && matchesState && matchesDistrict && matchesCommodity;
  });

  // --- PAGINATION ---
  const totalPages = Math.ceil(filteredHistory.length / itemsPerPage);
  const paginatedLog = filteredHistory.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // --- DYNAMIC DROPDOWN OPTIONS ---
  const stateOptions = [{ label: "All States", value: "ALL" }, ...[...new Set(historyLog.map(r => r.stateName).filter(Boolean))].map(s => ({ label: String(s), value: String(s) }))];
  
  // Only show districts for the selected state
  const availableDistricts = stateFilter === "ALL" 
    ? historyLog 
    : historyLog.filter(r => r.stateName === stateFilter);
  const districtOptions = [{ label: "All Districts", value: "ALL" }, ...[...new Set(availableDistricts.map(r => r.districtName).filter(Boolean))].map(d => ({ label: String(d), value: String(d) }))];
  
  const commodityOptions = [{ label: "All Types", value: "ALL" }, ...[...new Set(historyLog.map(r => r.commodityType).filter(Boolean))].map(c => ({ label: String(c), value: String(c) }))];
  
  const dateOptions = [
    { label: "Today", value: "TODAY" },
    { label: "Last 7 Days", value: "LAST_7_DAYS" },
    { label: "Last 30 Days", value: "LAST_30_DAYS" },
    { label: "All Time", value: "ALL_TIME" },
    { label: "Custom Range", value: "CUSTOM" },
  ];

  const activeExtraFilters = [stateFilter !== "ALL", districtFilter !== "ALL", commodityFilter !== "ALL"].filter(Boolean).length;
  const hasAnyFilterActive = search !== "" || dateFilter !== "LAST_30_DAYS" || activeExtraFilters > 0;

  const clearAllFilters = () => {
    setSearch(""); setStateFilter("ALL"); setDistrictFilter("ALL"); setCommodityFilter("ALL"); setDateFilter("LAST_30_DAYS"); setFromDate(""); setToDate("");
  };

  // Format Helper
  const formatTimestamp = (ts: number) => {
    if (!ts) return { date: "N/A", time: "" };
    const d = new Date(ts);
    return {
      date: d.toLocaleDateString("en-IN", { day: 'numeric', month: 'short', year: 'numeric' }),
      time: d.toLocaleTimeString("en-IN", { hour: '2-digit', minute: '2-digit' })
    };
  };

  // CSV Export
  const handleExportCSV = () => {
    if (filteredHistory.length === 0) return;
    const headers = ["Date", "Time", "Commodity", "District", "State", "ARLO Rate", "Market Rate", "Margin", "Updated By"];
    
    const csvRows = filteredHistory.map((r) => {
      const ts = formatTimestamp(r.updatedAt);
      return [ `"${ts.date}"`, `"${ts.time}"`, `"${r.commodityType}"`, `"${r.districtName}"`, `"${r.stateName}"`, r.arloRate, r.marketRate, r.margin, `"${r.updatedBy}"` ].join(",");
    });

    const csvString = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `ARLO_Rate_History_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">
              Rate History Ledger
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-500">
              Audit log of all historical rate updates across districts.
            </p>
          </div>
        </div>

        {/* Premium Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Log Entries"
            value={filteredHistory.length.toLocaleString()}
            subtext="Based on current filters"
            icon={History}
            tone="slate"
          />
          <StatCard
            label="Tracked Districts"
            value={districtOptions.length > 1 ? (districtOptions.length - 1).toString() : "0"}
            subtext={stateFilter !== "ALL" ? `In ${stateFilter}` : "Across all states"}
            icon={MapPin}
            tone="blue"
          />
          <StatCard
            label="Avg Recorded Margin"
            value={
              <div className="flex items-center gap-1.5 text-emerald-600">
                <TrendingDown size={22} className="stroke-[3px]" />
                ₹{filteredHistory.length ? (filteredHistory.reduce((acc, r) => acc + r.margin, 0) / filteredHistory.length).toFixed(1) : "0"}
              </div>
            }
            subtext="Avg savings historically"
            icon={IndianRupee}
            tone="green"
          />
          <StatCard
            label="Commodities Tracked"
            value={(commodityOptions.length - 1).toString()}
            subtext="Chicken variants & Eggs"
            icon={Tag}
            tone="orange"
          />
        </div>

        {/* Filters Toolbar */}
        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                
                {/* Search */}
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by District, State, Author or Commodity..."
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                {/* Date Filter */}
                <div className="relative w-full sm:w-[200px]">
                  <PremiumSelect value={dateFilter} onChange={setDateFilter} options={dateOptions} />
                </div>

                <div className="hidden h-12 w-px bg-slate-200 sm:block" />

                <div className="flex w-full sm:w-auto items-center gap-3">
                  {hasAnyFilterActive && (
                    <button onClick={clearAllFilters} className="flex h-12 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-5 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-100">
                      <X className="h-4 w-4 shrink-0 stroke-[3px]" /> Clear
                    </button>
                  )}
                  <button onClick={() => setFiltersOpen((v) => !v)} className={`flex h-12 flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl border px-6 text-sm font-bold transition-all ${filtersOpen || activeExtraFilters > 0 ? "border-orange-300 bg-orange-50 text-orange-700 shadow-inner" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 shadow-sm"}`}>
                    <SlidersHorizontal className="h-[18px] w-[18px] shrink-0" />
                    More Filters
                    {activeExtraFilters > 0 && <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-orange-500 px-1.5 text-[11px] font-black text-white shadow-sm">{activeExtraFilters}</span>}
                    <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${filtersOpen ? "rotate-180" : ""}`} />
                  </button>
                </div>
              </div>

              {/* Custom Date Inputs */}
              {dateFilter === "CUSTOM" && (
                <div className="mt-4 flex flex-col sm:flex-row items-start gap-4 rounded-xl bg-orange-50/50 p-4 border border-orange-100">
                  <div className="flex w-full sm:w-auto flex-col gap-1.5">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-500">From Date</label>
                    <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-11 w-full sm:w-[160px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 focus:border-orange-400 focus:ring-2 focus:ring-orange-500/20 outline-none transition-all" />
                  </div>
                  <div className="flex w-full sm:w-auto flex-col gap-1.5">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-500">To Date</label>
                    <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-11 w-full sm:w-[160px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 focus:border-orange-400 focus:ring-2 focus:ring-orange-500/20 outline-none transition-all" />
                  </div>
                </div>
              )}

              {/* Dropdown Filters */}
              {filtersOpen && (
                <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-5">
                  <div className="flex flex-col gap-2 flex-1 min-w-[200px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Filter by State</label>
                    <PremiumSelect value={stateFilter} onChange={setStateFilter} options={stateOptions} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[200px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Filter by District</label>
                    <PremiumSelect value={districtFilter} onChange={setDistrictFilter} options={districtOptions} disabled={stateFilter === "ALL"} placeholder={stateFilter === "ALL" ? "Select State first..." : "All Districts"} />
                  </div>
                  <div className="flex flex-col gap-2 flex-1 min-w-[200px]">
                    <label className="px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Filter by Commodity</label>
                    <PremiumSelect value={commodityFilter} onChange={setCommodityFilter} options={commodityOptions} />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Data Table */}
        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg font-black text-slate-900">
                  Update Log
                </CardTitle>
                <Button onClick={handleExportCSV} disabled={filteredHistory.length === 0} className="rounded-xl bg-slate-900 text-white shadow-md hover:bg-slate-800 disabled:opacity-50 h-10 px-5 font-bold">
                  <Download className="mr-2 h-[18px] w-[18px]" />
                  Export History
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md border-b border-slate-200">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-6 w-[16%] min-w-[140px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Date & Time</TableHead>
                      <TableHead className="w-[18%] min-w-[150px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Location</TableHead>
                      <TableHead className="w-[18%] min-w-[150px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Commodity</TableHead>
                      <TableHead className="w-[12%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">ARLO Rate</TableHead>
                      <TableHead className="w-[12%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Market</TableHead>
                      <TableHead className="w-[10%] min-w-[100px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Margin</TableHead>
                      <TableHead className="pr-6 w-[14%] min-w-[140px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12 text-right">Updated By</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-64 text-center">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <Loader2 className="h-8 w-8 text-orange-500 animate-spin" />
                            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading History...</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : paginatedLog.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-64 text-center">
                          <div className="flex flex-col items-center justify-center gap-3">
                            <div className="h-16 w-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-2 border border-slate-100">
                              <History className="h-8 w-8 text-slate-300" />
                            </div>
                            <p className="font-bold text-slate-900 text-lg">No records found</p>
                            <p className="text-sm font-medium text-slate-500 max-w-sm">Try adjusting your filters or search terms.</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedLog.map((row, idx) => {
                        const ts = formatTimestamp(row.updatedAt);
                        const isEgg = row.commodityType.toLowerCase() === "egg";

                        return (
                          <TableRow key={row.uniqueId} className={`border-b border-slate-100 transition-colors hover:bg-orange-50/40 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}>
                            
                            {/* Date & Time */}
                            <TableCell className="py-4 pl-6 align-middle">
                              <p className="font-black text-slate-900 text-sm">{ts.date}</p>
                              <p className="text-xs font-bold text-slate-400 uppercase">{ts.time}</p>
                            </TableCell>

                            {/* Location */}
                            <TableCell className="py-4 align-middle">
                              <p className="font-black text-slate-900 text-[14px] leading-tight mb-0.5">{row.districtName}</p>
                              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{row.stateName}</p>
                            </TableCell>

                            {/* Commodity Pill */}
                            <TableCell className="py-4 align-middle">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-widest border ${
                                isEgg ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-orange-50 text-orange-700 border-orange-200"
                              }`}>
                                <Tag size={12} className="stroke-[3px]" /> {row.commodityType}
                              </span>
                            </TableCell>

                            {/* Arlo Rate */}
                            <TableCell className="py-4 align-middle">
                              <span className="font-black text-slate-900 text-base">₹{row.arloRate}</span>
                              <span className="text-[10px] font-bold text-slate-400 ml-1">/{row.unit}</span>
                            </TableCell>

                            {/* Market Rate */}
                            <TableCell className="py-4 align-middle">
                              <span className="font-bold text-slate-500 text-sm">₹{row.marketRate}</span>
                            </TableCell>

                            {/* Margin */}
                            <TableCell className="py-4 align-middle">
                              {row.margin > 0 ? (
                                <span className="inline-flex items-center text-[11px] font-black text-emerald-600">
                                  <TrendingDown size={14} className="mr-0.5 stroke-[3px]" /> ₹{row.margin}
                                </span>
                              ) : (
                                <span className="text-[11px] font-black text-slate-400">-</span>
                              )}
                            </TableCell>

                            {/* Updated By */}
                            <TableCell className="py-4 pr-6 align-middle text-right">
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
                                <UserCircle size={14} className="text-slate-500" />
                                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider max-w-[100px] truncate">{row.updatedBy}</span>
                              </div>
                            </TableCell>

                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Premium Pagination Footer */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 bg-white px-6 py-4 rounded-b-[24px]">
                <p className="text-sm font-bold text-slate-500 text-center sm:text-left">
                  {filteredHistory.length === 0
                    ? "Showing 0 records"
                    : `Showing ${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(currentPage * itemsPerPage, filteredHistory.length)} of ${filteredHistory.length}`}
                </p>

                <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
                  <button disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)} className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-700 shadow-sm">
                    Prev
                  </button>
                  <div className="flex items-center gap-1 px-1 overflow-x-auto stylish-scrollbar">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1))
                      .map((page, index, array) => {
                        const isGap = index > 0 && page - array[index - 1] > 1;
                        return (
                          <React.Fragment key={page}>
                            {isGap && <span className="px-2 text-slate-300 font-bold">...</span>}
                            <button onClick={() => setCurrentPage(page)} className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl text-sm font-black transition-all ${currentPage === page ? "bg-orange-500 text-white shadow-md shadow-orange-500/20" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
                              {page}
                            </button>
                          </React.Fragment>
                        );
                      })}
                  </div>
                  <button disabled={currentPage === totalPages || totalPages === 0} onClick={() => setCurrentPage((p) => p + 1)} className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-700 shadow-sm">
                    Next
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}