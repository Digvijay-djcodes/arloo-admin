import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext"; 
import { ratesService } from "@/services/rates.service";
import { db } from "@/lib/firebase"; 
import { collection, collectionGroup, query, where, getDocs, writeBatch } from "firebase/firestore";
import { MapPin, Clock, CheckCircle2, Search, AlertCircle, Save, IndianRupee, Info, CalendarClock, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const getFirebaseFormattedDate = (offsetDays: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' };
  return date.toLocaleDateString('en-GB', options).replace(/ /g, ' '); 
};

export default function DailyRates() {
  const { user } = useAuth(); 
  
  const [availableDistricts, setAvailableDistricts] = useState<{ id: string, districtName: string, stateName: string }[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [docId, setDocId] = useState("");
  const [targetDay, setTargetDay] = useState<"tomorrow" | "today">("tomorrow"); 
  
  const [dateStrings] = useState(() => ({
    today: getFirebaseFormattedDate(0),
    tomorrow: getFirebaseFormattedDate(1)
  }));
  
  const [rates, setRates] = useState({
    broilerArlo: "",
    broilerMarket: "",
    eggArlo: "",
    eggMarket: ""
  });
  
  const [zoneMeta, setZoneMeta] = useState<{
    stateName: string;
    districtName: string;
    updatedAt: number | null;
    updatedBy: string;
    lastTargetDateUpdated: string; 
  } | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  useEffect(() => {
    const fetchDistricts = async () => {
      try {
        const ratesSnapshot = await getDocs(collection(db, "rates")); 
        const districts = ratesSnapshot.docs.map(doc => ({
          id: doc.id,
          districtName: doc.data().districtName || "Unknown",
          stateName: doc.data().stateName || "Unknown"
        }));
        setAvailableDistricts(districts);
      } catch (error) {
        console.error("Failed to load district list:", error);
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
    if (!docId || docId.length < 4) return; 

    const unsubscribe = ratesService.subscribeToDistrictRates(docId, (data) => {
      if (data) {
        setRates({
          broilerArlo: data.broilerArlo?.toString() || "",
          broilerMarket: data.broilerMarket?.toString() || "",
          eggArlo: data.eggArlo?.toString() || "",
          eggMarket: data.eggMarket?.toString() || ""
        });
        setZoneMeta({
          stateName: data.stateName || "Unknown State",
          districtName: data.districtName || "Unknown District",
          updatedAt: data.updatedAt || null,
          updatedBy: data.updatedBy || "Unknown",
          lastTargetDateUpdated: data.lastTargetDateUpdated || "" 
        });
        setMessage({ text: "", type: "" });
      } else {
        setZoneMeta(null);
        setRates({ broilerArlo: "", broilerMarket: "", eggArlo: "", eggMarket: "" });
        setMessage({ text: "District document not found in rates database.", type: "error" });
      }
    });

    return () => unsubscribe();
  }, [docId]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneMeta || !dateStrings.today) {
      setMessage({ text: "System not fully initialized or invalid district.", type: "error" });
      return;
    }

    setIsSaving(true);
    setMessage({ text: "", type: "" });

    try {
      const adminIdentity = user?.displayName || user?.email || "Unknown Admin";
      const formattedTargetDate = targetDay === "tomorrow" ? dateStrings.tomorrow : dateStrings.today;

      // FIX 1: The Multi-Date Memory System
      const currentDates = zoneMeta.lastTargetDateUpdated || "";
      const updatedDatesArray = currentDates.split(",").map(d => d.trim()).filter(Boolean);
      
      if (!updatedDatesArray.includes(formattedTargetDate)) {
         updatedDatesArray.push(formattedTargetDate);
      }
      // Keeps only the latest 5 dates so the string doesn't grow infinitely
      const newTargetDateString = updatedDatesArray.slice(-5).join(", ");

      await ratesService.updateDailyRates(docId, {
        broilerArlo: Number(rates.broilerArlo),
        broilerMarket: Number(rates.broilerMarket),
        eggArlo: Number(rates.eggArlo),
        eggMarket: Number(rates.eggMarket),
        lastTargetDateUpdated: newTargetDateString 
      }, adminIdentity); 

      // FIX 2: Bypassing the Composite Index
      const ordersRef = collectionGroup(db, "orders");
      // We ONLY query by date to bypass Firebase index failures
      const q = query(ordersRef, where("delivery_date", "==", formattedTargetDate));
      
      const querySnapshot = await getDocs(q);
      const batch = writeBatch(db);
      let stampedCount = 0;

      querySnapshot.forEach((orderDoc) => {
        const data = orderDoc.data();
        
        // In-memory filter for status
        if (String(data.status).toUpperCase() !== "CONFIRMED") {
           return; 
        }

        // Extremely robust ID extraction
        const userId = String(data.userId || data.shopId || data.firebaseUid || "");

        if (userId.startsWith(docId)) {
          const weight = Number(data.total_weight) || Number(data.weight) || 0;
          let newTotalCost = 0;
          let newPricePerKg = 0;

          // Case-insensitive, highly forgiving type checking
          const chickenType = String(data.chicken_type || "").toUpperCase();
          const orderType = String(data.order_type || data.type || "").toUpperCase();

          if (chickenType.includes("BROILER") || orderType.includes("WEIGHT")) {
            newPricePerKg = Number(rates.broilerArlo); 
            newTotalCost = weight * newPricePerKg;
          } else if (chickenType.includes("EGG") || orderType.includes("EGG")) {
            newPricePerKg = Number(rates.eggArlo); 
            newTotalCost = weight * newPricePerKg;
          }

          if (newTotalCost > 0) {
            batch.update(orderDoc.ref, { 
              price_per_kg: newPricePerKg, 
              total_cost: newTotalCost, 
              updatedAt: Date.now() 
            });
            stampedCount++;
          }
        }
      });

      await batch.commit();
      setMessage({ text: `Success: Rates synced and ${stampedCount} orders securely stamped for ${formattedTargetDate}.`, type: "success" });
      setTimeout(() => setMessage({ text: "", type: "" }), 5000);
    } catch (error: unknown) {
      console.error("Batch Update Error:", error);
      setMessage({ text: "Critical: Update action rejected by remote host.", type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredDistricts = availableDistricts.filter(d => 
    d.districtName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.stateName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.id.includes(searchQuery)
  );

  const handleSelectDistrict = (district: { id: string, districtName: string, stateName: string }) => {
    setDocId(district.id);
    setSearchQuery(`${district.districtName}, ${district.stateName}`);
    setIsDropdownOpen(false);
  };

  const selectedDateStr = targetDay === "today" ? dateStrings.today : dateStrings.tomorrow;
  // Updated to check if the string INCLUDES the date, rather than exact matching
  const isAlreadyUpdated = zoneMeta?.lastTargetDateUpdated?.includes(selectedDateStr);
  const isEmergency = targetDay === "today" && !isAlreadyUpdated;

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-4xl space-y-6 lg:space-y-8">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Update Daily Rates</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Update global rates and securely stamp active orders.</p>
          </div>
        </div>

        <form onSubmit={handleUpdate} className="space-y-6 relative z-20">
          
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6 rounded-t-[24px]">
              <CardTitle className="text-[13px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-orange-500" /> Target Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 bg-slate-50/30 space-y-5">
              
              <div className="flex flex-col lg:flex-row gap-5 items-start lg:items-center relative">
                
                <div className="relative w-full lg:w-80 group" ref={dropdownRef}>
                  <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300 z-10" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onFocus={() => setIsDropdownOpen(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setIsDropdownOpen(true);
                      if (docId) {
                        setDocId("");
                        setZoneMeta(null);
                        setRates({ broilerArlo: "", broilerMarket: "", eggArlo: "", eggMarket: "" });
                      }
                    }}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-10 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                    placeholder="Search District or State..."
                  />
                  <ChevronDown className={`absolute right-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 pointer-events-none transition-transform duration-300 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                  
                  {isDropdownOpen && (
                    <div className="absolute top-full mt-2 w-full max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50 animate-in fade-in zoom-in-95 duration-200">
                      {filteredDistricts.length > 0 ? (
                        <div className="py-2">
                          {filteredDistricts.map((dist) => (
                            <button
                              key={dist.id}
                              type="button"
                              onClick={() => handleSelectDistrict(dist)}
                              className="w-full text-left px-4 py-2.5 hover:bg-orange-50 focus:bg-orange-50 outline-none transition-colors group/item"
                            >
                              <div className="flex justify-between items-center">
                                <div>
                                  <p className="text-sm font-bold text-slate-800 group-hover/item:text-orange-700">{dist.districtName}</p>
                                  <p className="text-xs font-medium text-slate-400">{dist.stateName}</p>
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 bg-slate-100 px-2 py-1 rounded-md">{dist.id}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="px-4 py-6 text-center text-sm font-medium text-slate-500">
                          No districts found.
                        </div>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="flex-1 w-full h-12">
                  {zoneMeta ? (
                    <div className="h-full bg-emerald-50 border border-emerald-200 px-5 rounded-xl flex justify-between items-center animate-in fade-in zoom-in-95 duration-300 shadow-sm">
                      <div className="flex flex-col justify-center">
                        <p className="text-[14px] font-black tracking-tight text-emerald-900 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          District Selected
                        </p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600/80 flex items-center gap-1 mt-0.5">
                          <Clock className="w-[10px] h-[10px]" /> 
                          Last Sync: {zoneMeta.updatedAt ? new Date(zoneMeta.updatedAt).toLocaleTimeString() : "Never"}
                        </p>
                      </div>
                    </div>
                  ) : searchQuery.length > 0 && !isDropdownOpen ? (
                     <div className="h-full flex items-center px-4 text-[12px] font-black uppercase tracking-widest text-slate-400">
                      Awaiting Selection...
                    </div>
                  ) : null}
                </div>
              </div>

              {zoneMeta && (
                <div className="space-y-4 pt-2 border-t border-slate-200/50">
                  <div className="flex flex-col gap-3">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                      <CalendarClock className="w-3.5 h-3.5" /> Select Target Delivery Date
                    </label>
                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() => setTargetDay("tomorrow")}
                        className={`flex-1 h-12 rounded-xl border text-sm font-black uppercase tracking-wider transition-all duration-300 ${
                          targetDay === "tomorrow"
                            ? "bg-orange-50 border-orange-500 text-orange-700 shadow-sm ring-1 ring-orange-500"
                            : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                        }`}
                      >
                        Tomorrow ({dateStrings.tomorrow})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTargetDay("today")}
                        className={`flex-1 h-12 rounded-xl border text-sm font-black uppercase tracking-wider transition-all duration-300 ${
                          targetDay === "today"
                            ? "bg-orange-50 border-orange-500 text-orange-700 shadow-sm ring-1 ring-orange-500"
                            : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                        }`}
                      >
                        Today ({dateStrings.today})
                      </button>
                    </div>
                  </div>

                  {isAlreadyUpdated && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-start gap-3 animate-in fade-in zoom-in-95 duration-300 shadow-sm">
                      <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
                      <div>
                        <p className="text-sm font-black tracking-tight">ALREADY UPDATED</p>
                        <p className="text-xs font-semibold opacity-80 mt-1 leading-relaxed">
                          Rates for {selectedDateStr} have already been set. Clicking update again will override the database and recalculate existing orders.
                        </p>
                      </div>
                    </div>
                  )}

                  {isEmergency && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl flex items-start gap-3 animate-pulse shadow-sm">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />
                      <div>
                        <p className="text-sm font-black tracking-tight">🚨 CRITICAL: MISSED UPDATE</p>
                        <p className="text-xs font-semibold opacity-80 mt-1 leading-relaxed">
                          Rates for today's deliveries ({dateStrings.today}) were not set! Please update immediately to fix pending orders.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <div 
            className="grid grid-cols-1 md:grid-cols-2 gap-6 transition-all duration-500 ease-out" 
            style={{ 
              opacity: zoneMeta ? 1 : 0.4, 
              pointerEvents: zoneMeta ? "auto" : "none",
              transform: zoneMeta ? "translateY(0)" : "translateY(10px)"
            }}
          >
            <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden">
              <CardHeader className="bg-white border-b border-slate-100 pb-4 pt-5 px-6">
                <CardTitle className="flex items-center gap-2 text-[13px] font-black uppercase tracking-widest text-slate-800">
                  <span className="text-orange-500 text-lg">🐔</span> Broiler Rates
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 bg-slate-50/50">
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 pl-1">ARLO Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 h-[16px] w-[16px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors" />
                      <input 
                        type="number"
                        value={rates.broilerArlo}
                        onChange={(e) => setRates({...rates, broilerArlo: e.target.value})}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-[16px] font-black text-slate-900 outline-none transition-all duration-300 focus:border-orange-400 focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                        placeholder="0"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 pl-1">Market Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 h-[16px] w-[16px] -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" />
                      <input 
                        type="number"
                        value={rates.broilerMarket}
                        onChange={(e) => setRates({...rates, broilerMarket: e.target.value})}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-[16px] font-black text-slate-900 outline-none transition-all duration-300 focus:border-slate-400 focus:shadow-md focus:ring-2 focus:ring-slate-500/10"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden">
              <CardHeader className="bg-white border-b border-slate-100 pb-4 pt-5 px-6">
                <CardTitle className="flex items-center gap-2 text-[13px] font-black uppercase tracking-widest text-slate-800">
                  <span className="text-orange-500 text-lg">🥚</span> Egg Rates
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 bg-slate-50/50">
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 pl-1">ARLO Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 h-[16px] w-[16px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors" />
                      <input 
                        type="number"
                        value={rates.eggArlo}
                        onChange={(e) => setRates({...rates, eggArlo: e.target.value})}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-[16px] font-black text-slate-900 outline-none transition-all duration-300 focus:border-orange-400 focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                        placeholder="0"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 pl-1">Market Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 h-[16px] w-[16px] -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" />
                      <input 
                        type="number"
                        value={rates.eggMarket}
                        onChange={(e) => setRates({...rates, eggMarket: e.target.value})}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-[16px] font-black text-slate-900 outline-none transition-all duration-300 focus:border-slate-400 focus:shadow-md focus:ring-2 focus:ring-slate-500/10"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
            <div className="w-full sm:w-2/3 h-12 flex items-center">
              {message.text && (
                <span className={`flex h-full w-full sm:w-auto items-center gap-2 px-5 rounded-xl border animate-in fade-in slide-in-from-bottom-2 duration-300 ${
                  message.type === "error" 
                    ? "bg-rose-50 border-rose-200 text-rose-700 text-[13px] font-bold" 
                    : "bg-emerald-50 border-emerald-200 text-emerald-700 text-[13px] font-bold"
                }`}>
                  {message.type === "error" ? <AlertCircle className="w-[18px] h-[18px]" /> : <CheckCircle2 className="w-[18px] h-[18px]" />}
                  {message.text}
                </span>
              )}
            </div>
            
            <Button
              type="submit"
              disabled={isSaving || !zoneMeta}
              className="group w-full sm:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-12 px-8 font-black tracking-wide disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100"
            >
              <Save className="mr-2 h-5 w-5 transition-transform duration-300 group-hover:scale-110" /> 
              {isSaving ? "SYNCING..." : "UPDATE LIVE RATES & STAMP ORDERS"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}