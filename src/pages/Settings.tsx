import { useState, useEffect } from "react";
import { 
  Store, Megaphone, Phone, Save, 
  Power, Loader2, ShieldCheck 
} from "lucide-react";
import { toast } from "sonner";
import { getAppConfig, updateAppConfig, type AppConfig } from "@/services/settings.service";

type ToggleProps = {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
  danger?: boolean;
  disabled?: boolean;
};

const Toggle = ({ label, description, checked, onChange, danger = false, disabled = false }: ToggleProps) => (
  <div className="flex items-center justify-between py-5">
    <div className="pr-8">
      <p className={`text-[14px] font-black tracking-tight ${danger ? 'text-rose-600' : 'text-slate-900'}`}>{label}</p>
      <p className="text-[12px] font-bold text-slate-500 mt-0.5 leading-snug">{description}</p>
    </div>
    <button
      onClick={onChange}
      disabled={disabled}
      className={`relative shrink-0 inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 ${
        checked 
          ? (danger ? "bg-rose-500 focus:ring-rose-500/20" : "bg-emerald-500 focus:ring-emerald-500/20") 
          : "bg-slate-200 focus:ring-slate-500/20"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-sm ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  </div>
);

export default function Settings() {
  const [activeTab, setActiveTab] = useState("operations");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [config, setConfig] = useState<AppConfig | null>(null);

  // Fetch LIVE data from Firebase when the page loads
  useEffect(() => {
    const loadConfig = async () => {
      setIsLoading(true);
      const data = await getAppConfig();
      setConfig(data);
      setIsLoading(false);
    };
    loadConfig();
  }, []);

  const handleSave = async () => {
    if (!config) return;
    
    setIsSaving(true);
    const success = await updateAppConfig(config);
    setIsSaving(false);

    if (success) {
      toast.success("System configurations updated!", {
        description: "Your changes are now live on the customer app.",
      });
    } else {
      toast.error("Failed to save settings.", {
        description: "Please check your database connection and try again.",
      });
    }
  };

  const tabs = [
    { id: "operations", label: "Store Operations", icon: Store },
    { id: "announcements", label: "Live Announcements", icon: Megaphone },
    { id: "support", label: "Support Routing", icon: Phone },
  ];

  if (isLoading || !config) {
    return (
      <div className="min-h-[calc(100vh-72px)] bg-[#FAFAFB] flex flex-col items-center justify-center gap-4">
        <Loader2 size={32} className="animate-spin text-orange-500" />
        <p className="text-[13px] font-black uppercase tracking-widest text-slate-400">Loading Live Config...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#FAFAFB] p-6 lg:p-8 font-sans">
      <div className="mx-auto max-w-6xl">
        
        {/* Page Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-[36px] font-black text-slate-900 tracking-tighter">Live Settings</h1>
            <p className="text-[14px] font-bold text-slate-500 mt-1">Manage global variables pushed directly to the customer app.</p>
          </div>
          <button 
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-black text-[14px] shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {isSaving ? <Loader2 size={18} strokeWidth={2.5} className="animate-spin" /> : <Save size={18} strokeWidth={2.5} />}
            {isSaving ? "Syncing to Database..." : "Save Changes"}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 relative">
          
          {/* Left Sidebar Tabs */}
          <div className="lg:col-span-3">
            <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-3 sticky top-[104px]">
              <div className="space-y-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      // Upgraded Micro-interactions here
                      className={`group relative w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-[14px] font-black transition-all duration-300 ease-out active:scale-[0.97] overflow-hidden ${
                        isActive 
                          ? "bg-orange-50 text-orange-600 shadow-sm ring-1 ring-orange-500/20" 
                          : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 hover:translate-x-1"
                      }`}
                    >
                      {/* Active Pill Indicator */}
                      <div 
                        className={`absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-1/2 bg-orange-500 rounded-r-full transition-all duration-300 ${
                          isActive ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-full"
                        }`}
                      />
                      
                      <Icon 
                        size={18} 
                        strokeWidth={isActive ? 2.5 : 2} 
                        // Icon Scale Animation
                        className={`transition-all duration-300 ${
                          isActive ? "text-orange-500 scale-110 ml-1" : "text-slate-400 group-hover:text-orange-400 group-hover:scale-110"
                        }`} 
                      />
                      <span className="relative z-10 transition-transform duration-300">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Content Area */}
          <div className="lg:col-span-9 space-y-6">
            
            {/* OPERATIONS TAB */}
            {activeTab === "operations" && (
              <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="p-6 sm:p-8 border-b border-slate-100">
                  <div className="flex items-center gap-4 mb-1">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 shadow-sm">
                      <Power size={20} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h2 className="text-xl font-black tracking-tight text-slate-900">Master Operations Switch</h2>
                      <p className="text-[13px] font-bold text-slate-400">Control global order flow and app status.</p>
                    </div>
                  </div>
                </div>

                <div className="p-6 sm:p-8">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl px-6">
                    <Toggle 
                      label="Store is Open & Accepting Orders" 
                      description="Toggle this off to immediately block all customers from placing new orders in the app. Useful for emergencies or heavy backlog."
                      checked={config.isStoreOpen}
                      onChange={() => setConfig({...config, isStoreOpen: !config.isStoreOpen})}
                      danger={!config.isStoreOpen}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ANNOUNCEMENTS TAB */}
            {activeTab === "announcements" && (
              <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="p-6 sm:p-8 border-b border-slate-100">
                  <div className="flex items-center gap-4 mb-1">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 shadow-sm">
                      <Megaphone size={20} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h2 className="text-xl font-black tracking-tight text-slate-900">Global App Announcement</h2>
                      <p className="text-[13px] font-bold text-slate-400">Push a live alert banner to the top of the customer app.</p>
                    </div>
                  </div>
                </div>

                <div className="p-6 sm:p-8 space-y-6 max-w-2xl">
                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Banner Message</label>
                    <textarea
                      disabled={isSaving}
                      value={config.announcement}
                      onChange={(e) => setConfig({...config, announcement: e.target.value})}
                      placeholder="e.g., Heavy rain in the area today. Deliveries may be delayed."
                      className="w-full rounded-xl border border-slate-200 p-4 text-[14px] font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm min-h-[120px] resize-none disabled:opacity-50"
                    />
                    <p className="text-[11px] font-bold text-slate-400 mt-1">Leave this field entirely blank to hide the banner from the app.</p>
                  </div>
                </div>
              </div>
            )}

            {/* SUPPORT TAB */}
            {activeTab === "support" && (
              <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="p-6 sm:p-8 border-b border-slate-100">
                  <div className="flex items-center gap-4 mb-1">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-sm">
                      <Phone size={20} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h2 className="text-xl font-black tracking-tight text-slate-900">Support Routing</h2>
                      <p className="text-[13px] font-bold text-slate-400">Manage the contact information shown to customers.</p>
                    </div>
                  </div>
                </div>

                <div className="p-6 sm:p-8 space-y-6 max-w-lg">
                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Active Helpdesk Phone Number</label>
                    <div className="relative">
                      <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="tel"
                        disabled={isSaving}
                        value={config.supportPhone}
                        onChange={(e) => setConfig({...config, supportPhone: e.target.value})}
                        placeholder="e.g. 9876543210"
                        className="w-full h-12 rounded-xl border border-slate-200 pl-11 pr-4 text-[14px] font-bold text-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-sm disabled:opacity-50"
                      />
                    </div>
                    <p className="text-[11px] font-bold text-slate-400 mt-1">This is the number dialed when a customer taps "Call Support" in the app.</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400 opacity-80 cursor-default pt-4 pb-10">
              <ShieldCheck size={14} strokeWidth={2.5} className="text-emerald-500" />
              <span>Protected by ARLO Live-Sync Protocol</span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}