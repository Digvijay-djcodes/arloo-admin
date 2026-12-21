import React, { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "@/context/AuthContext"; 
import { ratesService } from "@/services/rates.service";
import { fetchAllTerritories } from "@/services/territory.service";
import { db } from "@/lib/firebase"; 
import { collection, collectionGroup, query, where, getDocs, writeBatch, doc } from "firebase/firestore";
import { MapPin, Clock, CheckCircle2, Search, AlertCircle, Save, IndianRupee, Info, CalendarClock, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { DistrictItem } from "@/types/territory";

const getFirebaseFormattedDate = (offsetDays: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, ' '); 
};

const getBatchInfo = (dateString: string) => {
  const date = new Date(dateString);
  const day = date.getDay() || 7; 
  const monday = new Date(date);
  monday.setDate(date.getDate() - day + 1);
  const sunday = new Date(date);
  sunday.setDate(date.getDate() - day + 7);
  
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, ' ');
  const mStr = fmt(monday);
  const sStr = fmt(sunday);
  
  const batchId = `${mStr.split(' ').slice(0, 2).join('-')}-to-${sStr.split(' ').join('-')}`;
  return { batchId, startDate: mStr, endDate: sStr };
};

interface RateDistrictOption {
  id: string;
  districtName: string;
  stateName: string;
  stateCode: string;
  stateId?: string;
  districtId?: string;
}

export default function DailyRates() {
  const { user, adminData } = useAuth(); 
  
  const [rawDistricts, setRawDistricts] = useState<RateDistrictOption[]>([]);
  const [territoryDistricts, setTerritoryDistricts] = useState<DistrictItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [docId, setDocId] = useState("");
  const [targetDay, setTargetDay] = useState<"tomorrow" | "today">("tomorrow"); 
  
  const [dateStrings] = useState(() => ({
    today: getFirebaseFormattedDate(0),
    tomorrow: getFirebaseFormattedDate(1)
  }));
  
  const [rates, setRates] = useState({ broilerArlo: "", broilerMarket: "", eggArlo: "", eggMarket: "" });
  
  const [zoneMeta, setZoneMeta] = useState<{
    stateCode: string; stateName: string; districtCode: string; districtName: string; updatedAt: number | null; updatedBy: string; lastTargetDateUpdated: string; 
  } | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  const adminName = adminData?.employeeName || user?.displayName || user?.email?.split("@")[0] || "Admin";

  useEffect(() => {
    const fetchDistricts = async () => {
      try {
        const [ratesSnapshot, territories] = await Promise.all([
          getDocs(collection(db, "rates")),
          fetchAllTerritories().catch(() => ({ states: [], districts: [], zones: [] })),
        ]);

        setTerritoryDistricts(territories.districts);

        const districts: RateDistrictOption[] = ratesSnapshot.docs.map(docSnap => ({
          id: docSnap.id, 
          districtName: docSnap.data().districtName || "Unknown", 
          stateName: docSnap.data().stateName || "Unknown",
          stateCode: docSnap.data().stateCode || "Unknown",
          stateId: docSnap.data().stateId || "",
          districtId: docSnap.data().districtId || "",
        }));
        setRawDistricts(districts);
      } catch {
        console.error("Failed to load districts");
      }
    };
    fetchDistricts();
  }, []);

  // Scope available districts strictly to admin's role & territory
  const availableDistricts = useMemo(() => {
    if (!adminData?.role) return [];
    if (adminData.role === "SUPER_ADMIN") return rawDistricts;

    const allowedDistrictIds = new Set((adminData.districtIds || []).map((id) => String(id).toLowerCase()));
    const allowedDistrictNames = new Set((adminData.districtNames || []).map((n) => String(n).trim().toLowerCase()));

    return rawDistricts.filter((d) => {
      // Match against territory master if available
      const matchedMaster = territoryDistricts.find(
        (td) =>
          td.id === d.id ||
          td.id === d.districtId ||
          td.code?.toLowerCase() === d.id.toLowerCase() ||
          td.name.trim().toLowerCase() === d.districtName.trim().toLowerCase()
      );

      if (adminData.role === "STATE_ADMIN") {
        if (adminData.stateId) {
          return (
            d.stateId === adminData.stateId ||
            matchedMaster?.stateId === adminData.stateId ||
            (adminData.stateName && d.stateName.trim().toLowerCase() === adminData.stateName.trim().toLowerCase())
          );
        }
        return Boolean(adminData.stateName && d.stateName.trim().toLowerCase() === adminData.stateName.trim().toLowerCase());
      }

      if (adminData.role === "REGIONAL_ADMIN" || adminData.role === "DISTRICT_ADMIN") {
        const idMatches =
          allowedDistrictIds.has(d.id.toLowerCase()) ||
          (d.districtId && allowedDistrictIds.has(d.districtId.toLowerCase())) ||
          (matchedMaster && allowedDistrictIds.has(matchedMaster.id.toLowerCase()));
        const nameMatches = allowedDistrictNames.has(d.districtName.trim().toLowerCase());
        return Boolean(idMatches || nameMatches);
      }

      return false;
    });
  }, [rawDistricts, territoryDistricts, adminData]);

  // Auto-select if the admin only has 1 district in scope (e.g. DISTRICT_ADMIN)
  useEffect(() => {
    if (availableDistricts.length === 1 && !docId) {
      const only = availableDistricts[0];
      setDocId(only.id);
      setSearchQuery(`${only.districtName} (${only.id})`);
    }
  }, [availableDistricts, docId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!docId || docId.length < 4) return; 
    const unsubscribe = ratesService.subscribeToDistrictRates(docId, (data) => {
      if (data) {
        setRates({
          broilerArlo: data.broilerArlo?.toString() || "", broilerMarket: data.broilerMarket?.toString() || "",
          eggArlo: data.eggArlo?.toString() || "", eggMarket: data.eggMarket?.toString() || ""
        });
        setZoneMeta({
          stateCode: data.stateCode || "Unknown",
          stateName: data.stateName || "Unknown", 
          districtCode: data.districtCode || docId,
          districtName: data.districtName || "Unknown",
          updatedAt: data.updatedAt || null, 
          updatedBy: data.updatedBy || "Unknown", 
          lastTargetDateUpdated: data.lastTargetDateUpdated || "" 
        });
        setMessage({ text: "", type: "" });
      } else {
        setZoneMeta(null);
        setRates({ broilerArlo: "", broilerMarket: "", eggArlo: "", eggMarket: "" });
        setMessage({ text: "District document not found in database.", type: "error" });
      }
    });
    return () => unsubscribe();
  }, [docId]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneMeta || !zoneMeta.stateCode || !zoneMeta.districtCode || !dateStrings.today) {
      setMessage({ text: "System not fully initialized or missing zone codes.", type: "error" });
      return;
    }

    // Double-check territory authorization before writing
    if (!availableDistricts.some((d) => d.id === docId)) {
      setMessage({ text: "Unauthorized: District is outside your assigned territory.", type: "error" });
      return;
    }

    setIsSaving(true);
    setMessage({ text: "", type: "" });

    try {
      const formattedTargetDate = targetDay === "tomorrow" ? dateStrings.tomorrow : dateStrings.today;
      const currentDates = zoneMeta.lastTargetDateUpdated || "";
      const updatedDatesArray = currentDates.split(",").map(d => d.trim()).filter(Boolean);
      
      if (!updatedDatesArray.includes(formattedTargetDate)) updatedDatesArray.push(formattedTargetDate);
      const newTargetDateString = updatedDatesArray.slice(-5).join(", ");

      await ratesService.updateDailyRates(docId, {
        broilerArlo: Number(rates.broilerArlo), broilerMarket: Number(rates.broilerMarket),
        eggArlo: Number(rates.eggArlo), eggMarket: Number(rates.eggMarket), lastTargetDateUpdated: newTargetDateString 
      }, adminName); 

      const ordersRef = collectionGroup(db, "orders");
      const q = query(ordersRef, where("delivery_date", "==", formattedTargetDate));
      const querySnapshot = await getDocs(q);
      
      const batch = writeBatch(db);
      let stampedCount = 0;

      querySnapshot.forEach((orderDoc) => {
        const data = orderDoc.data();
        const validStatuses = ["CONFIRMED", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED"];
        const currentStatus = String(data.status || "").toUpperCase();
        
        if (!validStatuses.includes(currentStatus)) return; 
        
        const userId = String(data.userId || data.shopId || data.firebaseUid || "");
        const matchesDistrict =
          userId.startsWith(docId) ||
          data.districtId === docId ||
          data.districtCode === docId ||
          (zoneMeta.districtName && String(data.districtName || "").trim().toLowerCase() === zoneMeta.districtName.trim().toLowerCase());

        if (!matchesDistrict) return;

        const weight = Number(data.total_weight) || Number(data.weight) || 0;
        let newTotalCost = 0;
        let newPricePerKg = 0;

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
            updatedAt: Date.now(),
            updatedByName: adminName 
          });
          stampedCount++;
        }
      });

      const { batchId, startDate, endDate } = getBatchInfo(formattedTargetDate);
      
      const stateDocId = `${zoneMeta.stateName}_${zoneMeta.stateCode}`.replace(/\s+/g, '_');
      const distDocId = `${zoneMeta.districtName}_${zoneMeta.districtCode}`.replace(/\s+/g, '_');

      const batchDocRef = doc(db, "rateHistory", stateDocId, "districts", distDocId, "weekly_batches", batchId);
      
      batch.set(batchDocRef, {
        batchId: batchId,
        startDate: startDate,
        endDate: endDate,
        districtCode: zoneMeta.districtCode,
        districtName: zoneMeta.districtName,
        stateCode: zoneMeta.stateCode,
        stateName: zoneMeta.stateName,
        rates: {
          [formattedTargetDate]: {
            broilerArlo: Number(rates.broilerArlo),
            broilerMarket: Number(rates.broilerMarket),
            eggArlo: Number(rates.eggArlo),
            eggMarket: Number(rates.eggMarket),
            updatedAt: Date.now(),
            updatedBy: adminName
          }
        }
      }, { merge: true });

      await batch.commit();
      setMessage({ text: `Success: Rates batched to ${batchId} archive, and ${stampedCount} orders stamped.`, type: "success" });
      setTimeout(() => setMessage({ text: "", type: "" }), 5000);
    } catch (error) {
      console.error("Batch Update Error:", error);
      setMessage({ text: "Critical: Update action rejected.", type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredDistricts = availableDistricts.filter(d => 
    d.districtName.toLowerCase().includes(searchQuery.toLowerCase()) || 
    d.stateName.toLowerCase().includes(searchQuery.toLowerCase()) || 
    d.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.stateCode.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectDistrict = (district: RateDistrictOption) => {
    setDocId(district.id);
    setSearchQuery(`${district.districtName} (${district.id})`);
    setIsDropdownOpen(false);
  };

  const isSingleDistrictLocked = availableDistricts.length === 1;
  const selectedDateStr = targetDay === "today" ? dateStrings.today : dateStrings.tomorrow;
  const isAlreadyUpdated = zoneMeta?.lastTargetDateUpdated?.includes(selectedDateStr);
  const isEmergency = targetDay === "today" && !isAlreadyUpdated;

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-4xl space-y-6 lg:space-y-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Update Daily Rates</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Update district rates and securely stamp active orders.</p>
          </div>
        </div>

        <form onSubmit={handleUpdate} className="space-y-6 relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible transition-shadow hover:shadow-md duration-300">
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
                    readOnly={isSingleDistrictLocked}
                    onFocus={() => { if (!isSingleDistrictLocked) setIsDropdownOpen(true); }}
                    onChange={(e) => {
                      if (isSingleDistrictLocked) return;
                      setSearchQuery(e.target.value); setIsDropdownOpen(true);
                      if (docId) { setDocId(""); setZoneMeta(null); setRates({ broilerArlo: "", broilerMarket: "", eggArlo: "", eggMarket: "" }); }
                    }}
                    className={`h-12 w-full rounded-xl border border-slate-200 pl-11 pr-10 text-sm font-medium outline-none transition-all duration-300 ${
                      isSingleDistrictLocked
                        ? "bg-slate-100 text-slate-700 font-bold cursor-not-allowed"
                        : "bg-slate-50/50 text-slate-800 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20 active:scale-[0.99]"
                    }`}
                    placeholder="Search District or State..."
                  />
                  {!isSingleDistrictLocked && (
                    <ChevronDown className={`absolute right-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 pointer-events-none transition-transform duration-300 ${isDropdownOpen ? 'rotate-180 text-orange-500 scale-110' : ''}`} />
                  )}
                  
                  {isDropdownOpen && !isSingleDistrictLocked && (
                    <div className="absolute top-full mt-2 w-full max-h-60 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50 animate-in fade-in zoom-in-95 duration-200 stylish-scrollbar">
                      {filteredDistricts.length > 0 ? (
                        <div className="py-2">
                          {filteredDistricts.map((dist) => (
                            <button key={dist.id} type="button" onClick={() => handleSelectDistrict(dist)} className="w-full text-left px-4 py-3 hover:bg-orange-50 outline-none group/item transition-all duration-200 active:scale-[0.98]">
                              <div className="flex justify-between items-center group-hover/item:translate-x-1 transition-transform">
                                <div>
                                  <p className="text-sm font-bold text-slate-800 group-hover/item:text-orange-700">{dist.districtName} <span className="text-slate-400 font-medium">({dist.id})</span></p>
                                  <p className="text-xs font-medium text-slate-500 mt-0.5">{dist.stateName} <span className="text-slate-400">({dist.stateCode})</span></p>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="px-4 py-6 text-center text-sm font-medium text-slate-500">No districts found in your territory.</div>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="flex-1 w-full h-12">
                  {zoneMeta ? (
                    <div className="h-full bg-emerald-50 border border-emerald-200 px-5 rounded-xl flex justify-between items-center shadow-sm">
                      <div className="flex flex-col justify-center">
                        <p className="text-[14px] font-black text-emerald-900 flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {zoneMeta.districtName} Selected</p>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600/80 flex items-center gap-1 mt-0.5">
                          <Clock className="w-[10px] h-[10px]" /> Last Sync: {zoneMeta.updatedAt ? new Date(zoneMeta.updatedAt).toLocaleTimeString() : "Never"}
                        </p>
                      </div>
                    </div>
                  ) : searchQuery.length > 0 && !isDropdownOpen ? (
                     <div className="h-full flex items-center px-4 text-[12px] font-black uppercase text-slate-400">Awaiting Selection...</div>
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
                      <button type="button" onClick={() => setTargetDay("tomorrow")} className={`flex-1 h-12 rounded-xl border text-sm font-black uppercase tracking-wider transition-all duration-300 ease-out active:scale-[0.97] ${targetDay === "tomorrow" ? "bg-orange-50 border-orange-500 text-orange-700 ring-1 ring-orange-500 shadow-sm" : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:shadow-sm"}`}>
                        Tomorrow ({dateStrings.tomorrow})
                      </button>
                      <button type="button" onClick={() => setTargetDay("today")} className={`flex-1 h-12 rounded-xl border text-sm font-black uppercase tracking-wider transition-all duration-300 ease-out active:scale-[0.97] ${targetDay === "today" ? "bg-orange-50 border-orange-500 text-orange-700 ring-1 ring-orange-500 shadow-sm" : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:shadow-sm"}`}>
                        Today ({dateStrings.today})
                      </button>
                    </div>
                  </div>

                  {isAlreadyUpdated && (
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-start gap-3 shadow-sm transition-all animate-in fade-in zoom-in-95">
                      <Info className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
                      <div>
                        <p className="text-sm font-black tracking-tight">ALREADY UPDATED</p>
                        <p className="text-xs font-semibold opacity-80 mt-1">Rates for {selectedDateStr} are set. Updating overrides the database.</p>
                      </div>
                    </div>
                  )}

                  {isEmergency && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl flex items-start gap-3 animate-pulse shadow-sm transition-all">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />
                      <div>
                        <p className="text-sm font-black tracking-tight">🚨 CRITICAL: MISSED UPDATE</p>
                        <p className="text-xs font-semibold opacity-80 mt-1">Rates for today ({dateStrings.today}) not set! Update immediately.</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 transition-all duration-500" style={{ opacity: zoneMeta ? 1 : 0.4, pointerEvents: zoneMeta ? "auto" : "none" }}>
            <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
              <CardHeader className="bg-white border-b border-slate-100 pb-4 pt-5 px-6">
                <CardTitle className="flex items-center gap-2 text-[13px] font-black uppercase text-slate-800"><span className="text-orange-500 text-lg transition-transform hover:scale-110">🐔</span> Broiler Rates</CardTitle>
              </CardHeader>
              <CardContent className="p-6 bg-slate-50/50">
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase text-slate-400 pl-1">ARLO Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" size={16} />
                      <input type="number" value={rates.broilerArlo} onChange={(e) => setRates({...rates, broilerArlo: e.target.value})} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 font-black text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20" placeholder="0" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase text-slate-400 pl-1">Market Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors duration-300" size={16} />
                      <input type="number" value={rates.broilerMarket} onChange={(e) => setRates({...rates, broilerMarket: e.target.value})} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 font-black text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-slate-500/10" placeholder="0" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
              <CardHeader className="bg-white border-b border-slate-100 pb-4 pt-5 px-6">
                <CardTitle className="flex items-center gap-2 text-[13px] font-black uppercase text-slate-800"><span className="text-orange-500 text-lg transition-transform hover:scale-110">🥚</span> Egg Rates</CardTitle>
              </CardHeader>
              <CardContent className="p-6 bg-slate-50/50">
                <div className="grid grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase text-slate-400 pl-1">ARLO Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" size={16} />
                      <input type="number" value={rates.eggArlo} onChange={(e) => setRates({...rates, eggArlo: e.target.value})} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 font-black text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20" placeholder="0" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black uppercase text-slate-400 pl-1">Market Rate</label>
                    <div className="relative group">
                      <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors duration-300" size={16} />
                      <input type="number" value={rates.eggMarket} onChange={(e) => setRates({...rates, eggMarket: e.target.value})} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 font-black text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-slate-500/10" placeholder="0" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
            <div className="w-full sm:w-2/3 h-12 flex items-center">
              {message.text && (
                <span className={`flex h-full w-full sm:w-auto items-center gap-2 px-5 rounded-xl border ${message.type === "error" ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-700"} text-[13px] font-bold animate-in fade-in zoom-in-95`}>
                  {message.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />} {message.text}
                </span>
              )}
            </div>
            <Button 
              type="submit" 
              disabled={isSaving || !zoneMeta} 
              className="group w-full sm:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-12 px-8 font-black disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100 disabled:hover:shadow-md"
            >
              <Save className="mr-2 h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5" /> 
              {isSaving ? "SYNCING..." : "UPDATE LIVE RATES & STAMP ORDERS"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}