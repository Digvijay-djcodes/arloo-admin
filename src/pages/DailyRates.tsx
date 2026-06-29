import { useState, useEffect } from "react";
import { Save, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { getRatesByDistrict, updateDistrictRates } from "@/services/rates.service";

export default function DailyRates() {
  const [districtCode, setDistrictCode] = useState("2401");
  const [rates, setRates] = useState({ 
    broilerArlo: 0, 
    broilerMarket: 0, 
    eggArlo: 0, 
    eggMarket: 0 
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fetchRates = async () => {
    setIsLoading(true);
    const data = await getRatesByDistrict(districtCode);
    if (data) {
      setRates({
        broilerArlo: data.broilerArlo,
        broilerMarket: data.broilerMarket,
        eggArlo: data.eggArlo,
        eggMarket: data.eggMarket,
      });
    } else {
      toast.error("District code not found.");
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchRates();
  }, [districtCode]);

  const handleSave = async () => {
    setIsSaving(true);
    const adminName = sessionStorage.getItem("currentAdminName") || "Admin";
    const success = await updateDistrictRates(districtCode, rates, adminName);
    setIsSaving(false);

    if (success) {
      toast.success("Rates updated for district " + districtCode);
    } else {
      toast.error("Failed to save rates.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] p-8">
      <div className="max-w-xl mx-auto">
        <h1 className="text-3xl font-black text-slate-900 mb-8">Daily Rates</h1>

        <div className="bg-white p-8 rounded-[24px] border border-slate-200 shadow-sm space-y-6">
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 mb-2 block">District Code</label>
            <div className="relative">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                value={districtCode} 
                onChange={(e) => setDistrictCode(e.target.value)}
                className="w-full h-14 pl-12 pr-4 border border-slate-200 rounded-xl font-bold text-slate-900 focus:border-orange-500 outline-none"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="py-10 text-center"><Loader2 className="animate-spin mx-auto text-orange-500" /></div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {Object.entries(rates).map(([key, value]) => (
                <div key={key}>
                  <label className="text-[10px] font-black uppercase text-slate-400 capitalize">{key.replace(/([A-Z])/g, ' $1')}</label>
                  <input 
                    type="number"
                    value={value}
                    onChange={(e) => setRates({...rates, [key]: Number(e.target.value)})}
                    className="w-full h-12 border border-slate-200 rounded-xl px-4 mt-1 font-bold text-slate-900 focus:border-orange-500 outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          <button 
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="w-full h-14 bg-orange-500 text-white font-black rounded-xl hover:bg-orange-600 transition-all shadow-lg flex items-center justify-center gap-2"
          >
            {isSaving ? <Loader2 className="animate-spin" /> : <Save size={20} />}
            {isSaving ? "Saving..." : "Save District Rates"}
          </button>
        </div>
      </div>
    </div>
  );
}