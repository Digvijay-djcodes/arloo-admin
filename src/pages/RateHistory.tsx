import React, { useState, useEffect, useRef, useMemo } from "react";
import { collection, query, onSnapshot, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { 
  History, Calendar, MapPin, Search, ChevronDown,
  TrendingUp, TrendingDown, Minus, Loader2, Download
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface RateData {
  broilerArlo: number;
  broilerMarket: number;
  eggArlo: number;
  eggMarket: number;
  updatedAt: number;
  updatedBy: string;
}

interface RateHistoryBatch {
  batchId: string;
  startDate: string;
  endDate: string;
  districtCode: string;
  stateCode: string;
  rates?: Record<string, RateData>; 
  [key: string]: any; // Allows for the bugged top-level "rates.Date" keys to be caught safely
}

export default function RateHistory() {
  const [districts, setDistricts] = useState<{ id: string, name: string, state: string, stateCode: string, districtCode: string }[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState<{ id: string, name: string, stateCode: string, districtCode: string, state: string } | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [historyData, setHistoryData] = useState<RateHistoryBatch[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchDistricts = async () => {
      try {
        const snap = await getDocs(collection(db, "rates"));
        const dists = snap.docs.map(doc => ({
          id: doc.id,
          name: doc.data().districtName || "Unknown",
          state: doc.data().stateName || "Unknown",
          stateCode: doc.data().stateCode || "Unknown",
          districtCode: doc.data().districtCode || doc.id
        }));
        setDistricts(dists);
      } catch (error) {
        console.error("Failed to fetch districts:", error);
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
    if (!selectedDistrict || !selectedDistrict.stateCode || !selectedDistrict.districtCode) return;
    setLoading(true);
    
    const stateDocId = `${selectedDistrict.state}_${selectedDistrict.stateCode}`.replace(/\s+/g, '_');
    const distDocId = `${selectedDistrict.name}_${selectedDistrict.districtCode}`.replace(/\s+/g, '_');

    const historyRef = collection(db, "rateHistory", stateDocId, "districts", distDocId, "weekly_batches");
    const q = query(historyRef); 
    
    const unsubscribe = onSnapshot(q, (snap) => {
      const records = snap.docs.map(doc => doc.data() as RateHistoryBatch);
      setHistoryData(records);
      setLoading(false);
    }, (error) => {
      console.error("Live listener failed:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [selectedDistrict]);

  // FIX: This safely flattens BOTH the new proper map structure AND the accidental "rates.DATE" fields
  const flattenedRates = useMemo(() => {
    const allRates: (RateData & { dateStr: string })[] = [];
    
    historyData.forEach(batch => {
      // 1. Process valid properly nested Maps
      if (batch.rates) {
        Object.entries(batch.rates).forEach(([dateStr, record]) => {
          allRates.push({ dateStr, ...record });
        });
      }
      
      // 2. SAFETY NET: Process bugged top-level string fields from your prior update
      Object.keys(batch).forEach(key => {
        if (key.startsWith('rates.')) {
          const dateStr = key.replace('rates.', '');
          allRates.push({ dateStr, ...batch[key] });
        }
      });
    });
    
    return allRates.sort((a, b) => new Date(b.dateStr).getTime() - new Date(a.dateStr).getTime());
  }, [historyData]);

  const filteredDistricts = districts.filter(d => 
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    d.state.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.districtCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.stateCode.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectDistrict = (dist: { id: string, name: string, state: string, stateCode: string, districtCode: string }) => {
    setSelectedDistrict({ id: dist.id, name: dist.name, stateCode: dist.stateCode, districtCode: dist.districtCode, state: dist.state });
    setSearchQuery(`${dist.name} (${dist.districtCode})`);
    setIsDropdownOpen(false);
  };

  const getTrendIcon = (current: number, previous?: number) => {
    if (!previous || current === previous) return <Minus className="w-3.5 h-3.5 text-slate-300" />;
    if (current > previous) return <TrendingUp className="w-3.5 h-3.5 text-rose-500 transition-transform group-hover:scale-110" />;
    return <TrendingDown className="w-3.5 h-3.5 text-emerald-500 transition-transform group-hover:scale-110" />;
  };

  const formatTime = (timestamp: number) => {
    if (!timestamp) return "N/A";
    return new Date(timestamp).toLocaleString('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true
    });
  };

  const handleExportCSV = () => {
    if (flattenedRates.length === 0) return;
    const headers = ["Effective Date", "Broiler (ARLO)", "Broiler (Market)", "Egg (ARLO)", "Egg (Market)", "Updated At", "Updated By"];
    const csvRows = flattenedRates.map((record) => {
      return [
        `"${record.dateStr || "-"}"`,
        record.broilerArlo || 0,
        record.broilerMarket || 0,
        record.eggArlo || 0,
        record.eggMarket || 0,
        `"${formatTime(record.updatedAt)}"`,
        `"${record.updatedBy || "-"}"`
      ].join(",");
    });

    const csvString = [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Rate_History_${selectedDistrict?.name || 'Export'}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8 font-sans">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900 flex items-center gap-3">
              <History className="w-8 h-8 text-orange-500" />
              Rate History
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Analyze historical pricing trends securely batched by week.</p>
          </div>
          <Button 
            onClick={handleExportCSV} 
            disabled={flattenedRates.length === 0 || loading} 
            className="group w-full sm:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:hover:shadow-md"
          >
            <Download className="mr-2 h-[18px] w-[18px] transition-transform duration-300 group-hover:-translate-y-0.5" /> Export CSV
          </Button>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-6 relative z-20 transition-shadow hover:shadow-md duration-300">
          <div className="flex flex-col md:flex-row gap-5 items-center">
            
            <div className="relative w-full md:w-[400px] group" ref={dropdownRef}>
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-2 pl-1">Select Zone</label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300 z-10" />
                <input 
                  type="text" 
                  value={searchQuery}
                  onFocus={() => setIsDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsDropdownOpen(true);
                  }}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-10 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20 active:scale-[0.99]"
                  placeholder="Search District or State..."
                />
                <ChevronDown className={`absolute right-4 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400 transition-transform duration-300 ${isDropdownOpen ? 'rotate-180 text-orange-500 scale-110' : ''}`} />
              </div>
              
              {isDropdownOpen && (
                <div className="absolute top-[calc(100%+8px)] w-full max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50 animate-in fade-in zoom-in-95 duration-200 stylish-scrollbar">
                  {filteredDistricts.length > 0 ? (
                    <div className="py-2">
                      {filteredDistricts.map((dist) => (
                        <button key={dist.id} type="button" onClick={() => handleSelectDistrict(dist)} className="w-full text-left px-4 py-3 hover:bg-orange-50 outline-none group/item transition-all duration-200 active:scale-[0.98]">
                          <div className="flex justify-between items-center group-hover/item:translate-x-1 transition-transform">
                            <div>
                              <p className="text-sm font-bold text-slate-800 group-hover/item:text-orange-700">{dist.name} <span className="text-slate-400 font-medium">({dist.districtCode})</span></p>
                              <p className="text-xs font-medium text-slate-500 mt-0.5">{dist.state} <span className="text-slate-400">({dist.stateCode})</span></p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="px-4 py-6 text-center text-sm font-medium text-slate-500">No zones found.</div>
                  )}
                </div>
              )}
            </div>

            <div className="hidden md:block w-px h-12 bg-slate-200 mx-4 mt-6"></div>

            <div className="flex-1 w-full mt-6 md:mt-0">
              {selectedDistrict ? (
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-500 border border-emerald-100 flex items-center justify-center transition-transform hover:scale-105 hover:-rotate-6 duration-300">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    {/* UI FIX: Displaying both District Name and District Code */}
                    <p className="text-[12px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                      Viewing History For 
                      <span className="flex items-center gap-1 normal-case text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 text-[11px] font-bold shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> {selectedDistrict.name} ({selectedDistrict.districtCode})
                      </span>
                    </p>
                    <p className="text-lg font-black tracking-tight text-slate-900">{selectedDistrict.state} ({selectedDistrict.stateCode})</p>
                  </div>
                </div>
              ) : (
                <div className="h-12 flex items-center text-[12px] font-black uppercase tracking-widest text-slate-400 mt-6">
                  Select a district to view batched history
                </div>
              )}
            </div>

          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm overflow-hidden relative z-10 transition-shadow hover:shadow-md duration-300">
          {loading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 text-orange-500 animate-spin" />
              <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Establishing Live Connection...</p>
            </div>
          ) : !selectedDistrict ? (
            <div className="h-64 flex flex-col items-center justify-center gap-2 bg-slate-50/50">
              <Calendar className="h-10 w-10 text-slate-300 mb-2 transition-transform hover:scale-110 duration-300" />
              <p className="text-sm font-bold text-slate-500">No district selected</p>
              <p className="text-xs font-medium text-slate-400">Search and select a zone above to view its live pricing history.</p>
            </div>
          ) : flattenedRates.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center gap-2 bg-slate-50/50">
              <History className="h-10 w-10 text-slate-300 mb-2" />
              <p className="text-sm font-bold text-slate-500">No weekly batches found</p>
              <p className="text-xs font-medium text-slate-400">There is no batched rate history recorded for {selectedDistrict.name} yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md border-b border-slate-200/80 text-[11px] font-black uppercase tracking-widest text-slate-500">
                  <tr>
                    <th className="px-6 py-5 pl-8 h-12">Effective Date</th>
                    <th className="px-6 py-5 h-12">Broiler (ARLO)</th>
                    <th className="px-6 py-5 h-12 text-slate-400">Broiler (Market)</th>
                    <th className="px-6 py-5 h-12">Egg (ARLO)</th>
                    <th className="px-6 py-5 h-12 text-slate-400">Egg (Market)</th>
                    <th className="px-6 py-5 h-12">Updated At</th>
                    <th className="px-6 py-5 h-12 pr-8 text-right">Updated By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {flattenedRates.map((record, index) => {
                    const prevRecord = flattenedRates[index + 1]; 
                    return (
                      <tr 
                        key={record.dateStr} 
                        className={`group border-b border-slate-100 transition-all duration-200 hover:bg-orange-50/50 ${index % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}
                      >
                        <td className="px-6 py-4 pl-8">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-orange-400 group-hover:animate-pulse"></div>
                            <span className="font-black text-[14px] text-slate-900 group-hover:text-orange-600 transition-colors">{record.dateStr}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 font-black text-[15px] text-slate-900">
                            ₹{record.broilerArlo}
                            {getTrendIcon(record.broilerArlo, prevRecord?.broilerArlo)}
                          </div>
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-400">
                          ₹{record.broilerMarket}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 font-black text-[15px] text-slate-900">
                            ₹{record.eggArlo}
                            {getTrendIcon(record.eggArlo, prevRecord?.eggArlo)}
                          </div>
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-400">
                          ₹{record.eggMarket}
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-xs font-bold text-slate-500">
                            {formatTime(record.updatedAt)}
                          </span>
                        </td>
                        <td className="px-6 py-4 pr-8 text-right">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest bg-slate-100 text-slate-600">
                            {record.updatedBy}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}