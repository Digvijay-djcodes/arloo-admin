import { useState, useEffect } from "react";
import { Search, Store, MapPin, Phone, User, CheckCircle, Clock, ShieldAlert } from "lucide-react";
import { subscribeToShops } from "@/services/shops.service";
import type { Shop } from "@/types/shop";

export default function Shops() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState<"ALL" | "Chicken Shop" | "Restaurant">("ALL");

  useEffect(() => {
    const unsubscribe = subscribeToShops((fetchedShops) => {
      const sorted = fetchedShops.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setShops(sorted);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const filteredShops = shops.filter((shop) => {
    const matchesSearch =
      shop.shopName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      shop.ownerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      shop.ownerPhone?.includes(searchTerm);

    const matchesRole = filterRole === "ALL" || shop.role === filterRole;
    return matchesSearch && matchesRole;
  });

  const totalShops = shops.length;
  const activeShops = shops.filter(s => s.shopComplete).length;
  const pendingShops = totalShops - activeShops;

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8 font-sans">
      <div className="mx-auto max-w-7xl">
        
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">Shops & Restaurants</h1>
            <p className="text-sm font-medium text-slate-500 mt-1">Manage live registered merchant profiles and details.</p>
          </div>

          {/* Quick Stats Summary */}
          <div className="flex items-center gap-3 bg-white border border-slate-200/80 p-1.5 rounded-2xl shadow-sm">
            <div className="px-4 py-2 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center min-w-[90px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md cursor-default">
              <span className="text-lg font-black text-slate-900">{totalShops}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">Total</span>
            </div>
            <div className="px-4 py-2 bg-emerald-50 rounded-xl border border-emerald-100 flex flex-col items-center min-w-[90px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md cursor-default">
              <span className="text-lg font-black text-emerald-700">{activeShops}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600/70 mt-0.5">Active</span>
            </div>
            <div className="px-4 py-2 bg-amber-50 rounded-xl border border-amber-100 flex flex-col items-center min-w-[90px] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md cursor-default">
              <span className="text-lg font-black text-amber-700">{pendingShops}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-600/70 mt-0.5">Incomplete</span>
            </div>
          </div>
        </div>

        {/* Toolbar: Search and Filters */}
        <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-4 mb-8 flex flex-col md:flex-row gap-4 items-center justify-between">
          
          <div className="relative w-full md:max-w-md group">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by shop name, owner, or phone..."
              className="w-full h-12 pl-12 pr-4 border border-slate-200 rounded-xl bg-slate-50/50 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all focus:bg-white"
            />
          </div>

          <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 w-full md:w-auto overflow-x-auto stylish-scrollbar">
            {["ALL", "Chicken Shop", "Restaurant"].map((role) => (
              <button
                key={role}
                onClick={() => setFilterRole(role as any)}
                className={`flex-1 md:flex-none whitespace-nowrap px-6 py-2.5 rounded-lg text-sm font-bold transition-all duration-300 ease-out active:scale-95 ${
                  filterRole === role
                    ? "bg-white text-orange-600 shadow-sm border border-slate-200/60 scale-105"
                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        {/* Shop Grid */}
        {loading ? (
          <div className="py-20 text-center text-sm font-bold text-slate-400 uppercase tracking-widest flex flex-col items-center gap-3">
            <div className="h-8 w-8 border-4 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
            Loading Live Data...
          </div>
        ) : filteredShops.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-[24px] p-16 text-center shadow-sm">
            <div className="h-16 w-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-slate-100">
              <Store className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">No Shops Found</h3>
            <p className="text-sm text-slate-500 font-medium">Try adjusting your search or filters to find what you're looking for.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredShops.map((shop) => (
              <div 
                key={shop.id} 
                className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm hover:shadow-xl transition-all duration-300 ease-out hover:-translate-y-1 active:scale-[0.98] overflow-hidden flex flex-col cursor-pointer"
              >
                {/* Card Header */}
                <div className="p-6 border-b border-slate-100 relative">
                  <div className="absolute top-6 right-6">
                    {shop.shopComplete ? (
                      <span className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-[10px] font-bold uppercase tracking-widest">
                        <CheckCircle size={12} /> Active
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-[10px] font-bold uppercase tracking-widest">
                        <Clock size={12} /> Incomplete
                      </span>
                    )}
                  </div>

                  <div className="flex items-start gap-4 pr-24">
                    {shop.shopImageUrl ? (
                      <img 
                        src={shop.shopImageUrl} 
                        alt={shop.shopName} 
                        className="flex shrink-0 h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 object-cover shadow-sm transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex shrink-0 h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 border border-orange-200 text-orange-600 shadow-inner">
                        <Store size={24} className="transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" />
                      </div>
                    )}
                    
                    <div>
                      <h3 className="text-lg font-black text-slate-900 leading-tight group-hover:text-orange-600 transition-colors line-clamp-1">
                        {shop.shopName || "Unnamed Shop"}
                      </h3>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-1">
                        {shop.role || "Unknown Role"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Body - Details Grid */}
                <div className="p-6 flex-1 space-y-5 bg-slate-50/30 transition-colors duration-300 group-hover:bg-orange-50/30">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                        <User size={12} /> Owner
                      </span>
                      <p className="text-sm font-semibold text-slate-800 truncate">{shop.ownerName || "-"}</p>
                    </div>
                    <div>
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                        <Phone size={12} /> Contact
                      </span>
                      <p className="text-sm font-semibold text-slate-800">{shop.ownerPhone || "-"}</p>
                    </div>
                  </div>

                  <div>
                    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                      <MapPin size={12} /> Location
                    </span>
                    <p className="text-sm font-medium text-slate-600 leading-snug line-clamp-2">
                      {shop.shopAddress ? `${shop.shopAddress}, ${shop.shopState || ''}` : "Address not provided"}
                    </p>
                  </div>
                </div>

                {/* Card Footer - Technical Specs */}
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between transition-colors duration-300 group-hover:bg-orange-50/50">
                  <div className="flex items-center gap-2">
                    <ShieldAlert size={14} className="text-slate-400" />
                    <span className="text-xs font-medium text-slate-500">
                      License: <strong className="text-slate-700">{shop.licenseNumber || "N/A"}</strong>
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 bg-white px-2 py-1 rounded-md border border-slate-200 truncate max-w-[120px]">
                    ID: {shop.userId || shop.id}
                  </span>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}