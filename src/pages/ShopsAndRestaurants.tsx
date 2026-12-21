import React, { useState, useEffect, useRef } from "react";
import { Search, Store, MapPin, Phone, User, CheckCircle, Clock, ShieldAlert, ChevronDown, Check, X } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import { toast } from "sonner";
import { db } from "@/lib/firebase";
import { subscribeToShops } from "@/services/shops.service";
import { fetchAllTerritories, isRecordInAdminScope } from "@/services/territory.service";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import type { Shop } from "@/types/shop";
import type { ZoneItem } from "@/types/territory";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ScopedShop = Shop & Record<string, any>;

function ZoneSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (val: string) => void;
  options: { label: string; value: string }[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  const selectedLabel = options.find((o) => o.value === value)?.label || options[0]?.label || "Select";

  return (
    <div className="relative w-full" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex h-12 w-full items-center justify-between rounded-xl border bg-slate-50/50 px-4 text-sm outline-none transition-all duration-200 ${
          isOpen ? "border-orange-400 bg-white shadow-sm" : "border-slate-200 text-slate-700 hover:bg-slate-50"
        }`}
      >
        <span className="truncate font-bold text-slate-700">{selectedLabel}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180 text-orange-500" : ""}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-[110] w-full overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl animate-in fade-in zoom-in-95">
          <div className="max-h-60 overflow-y-auto stylish-scrollbar">
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-all ${
                  value === opt.value
                    ? "bg-orange-50 text-orange-700 font-bold"
                    : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {value === opt.value && <Check className="h-4 w-4 shrink-0 text-orange-500" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Shops() {
  const { adminData } = useAuth();
  const [shops, setShops] = useState<ScopedShop[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState<"ALL" | "Chicken Shop" | "Restaurant">("ALL");
  const [zoneFilter, setZoneFilter] = useState("ALL");

  const [assignShop, setAssignShop] = useState<ScopedShop | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToShops((fetchedShops) => {
      const sorted = [...fetchedShops].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setShops(sorted as ScopedShop[]);
      setLoading(false);
    });
    fetchAllTerritories()
      .then((t) => setZones(t.zones))
      .catch(() => {});
    return () => unsubscribe();
  }, []);

  const scopedZones = zones.filter((z) => z.isActive && isRecordInAdminScope(z, adminData));

  const scopedShops = shops.filter((s) => {
    if (isRecordInAdminScope({ stateId: s.stateId, districtId: s.districtId, zoneId: s.zoneId }, adminData)) return true;
    // Allow admins to see unassigned shops so they can map them into a zone
    if (!s.zoneId) return true;
    return false;
  });

  const filteredShops = scopedShops.filter((shop) => {
    const matchesSearch =
      shop.shopName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      shop.ownerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      shop.ownerPhone?.includes(searchTerm);

    const matchesRole = filterRole === "ALL" || shop.role === filterRole;
    const matchesZone =
      zoneFilter === "ALL"
        ? true
        : zoneFilter === "UNASSIGNED"
        ? !shop.zoneId
        : shop.zoneId === zoneFilter;

    return matchesSearch && matchesRole && matchesZone;
  });

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignShop) return;
    setIsSaving(true);
    try {
      const z = zones.find((item) => item.id === selectedZoneId);
      await updateDoc(doc(db, "shopInfo", assignShop.id), {
        stateId: z?.stateId || "",
        stateName: z?.stateName || "",
        districtId: z?.districtId || "",
        districtName: z?.districtName || "",
        zoneId: z?.id || "",
        zoneName: z?.name || "",
      });
      toast.success("Shop zone updated!");
      setAssignShop(null);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update shop zone.");
    } finally {
      setIsSaving(false);
    }
  };

  const totalShops = scopedShops.length;
  const activeShops = scopedShops.filter((s) => s.shopComplete).length;
  const pendingShops = totalShops - activeShops;

  const zoneFilterOptions = [
    { label: "All Zones", value: "ALL" },
    { label: "Unassigned", value: "UNASSIGNED" },
    ...scopedZones.map((z) => ({ label: `${z.name} (${z.districtName})`, value: z.id })),
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8 font-sans">
      <div className="mx-auto max-w-7xl">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">Shops & Restaurants</h1>
            <p className="text-sm font-medium text-slate-500 mt-1">Manage live merchant profiles and assign operating zones.</p>
          </div>

          <div className="flex items-center gap-3 bg-white border border-slate-200/80 p-1.5 rounded-2xl shadow-sm">
            <div className="px-4 py-2 bg-slate-50 rounded-xl border border-slate-100 flex flex-col items-center min-w-[90px]">
              <span className="text-lg font-black text-slate-900">{totalShops}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">Total</span>
            </div>
            <div className="px-4 py-2 bg-emerald-50 rounded-xl border border-emerald-100 flex flex-col items-center min-w-[90px]">
              <span className="text-lg font-black text-emerald-700">{activeShops}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600/70 mt-0.5">Active</span>
            </div>
            <div className="px-4 py-2 bg-amber-50 rounded-xl border border-amber-100 flex flex-col items-center min-w-[90px]">
              <span className="text-lg font-black text-amber-700">{pendingShops}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-600/70 mt-0.5">Incomplete</span>
            </div>
          </div>
        </div>

        {/* Toolbar: Search and Filters */}
        <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-4 mb-8 flex flex-col lg:flex-row gap-3 items-center justify-between">
          <div className="relative w-full lg:flex-1 group">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by shop name, owner, or phone..."
              className="w-full h-12 pl-12 pr-4 border border-slate-200 rounded-xl bg-slate-50/50 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all focus:bg-white"
            />
          </div>

          <div className="w-full lg:w-[220px]">
            <ZoneSelect value={zoneFilter} onChange={setZoneFilter} options={zoneFilterOptions} />
          </div>

          <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 w-full lg:w-auto overflow-x-auto stylish-scrollbar">
            {["ALL", "Chicken Shop", "Restaurant"].map((role) => (
              <button
                key={role}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                onClick={() => setFilterRole(role as any)}
                className={`flex-1 lg:flex-none whitespace-nowrap px-5 py-2 rounded-lg text-sm font-bold transition-all duration-300 ease-out active:scale-95 ${
                  filterRole === role
                    ? "bg-white text-orange-600 shadow-sm border border-slate-200/60"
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
                className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm hover:shadow-xl transition-all duration-300 ease-out hover:-translate-y-1 overflow-hidden flex flex-col"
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
                        className="flex shrink-0 h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 object-cover shadow-sm"
                      />
                    ) : (
                      <div className="flex shrink-0 h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 border border-orange-200 text-orange-600 shadow-inner">
                        <Store size={24} />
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

                {/* Card Body */}
                <div className="p-6 flex-1 space-y-4 bg-slate-50/30">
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
                      <MapPin size={12} /> Address
                    </span>
                    <p className="text-sm font-medium text-slate-600 leading-snug line-clamp-2">
                      {shop.shopAddress ? `${shop.shopAddress}, ${shop.shopState || ""}` : "Address not provided"}
                    </p>
                  </div>

                  {/* Assigned Territory Row */}
                  <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Assigned Zone</p>
                      {shop.zoneName ? (
                        <p className="text-xs font-black text-slate-800 truncate">
                          {shop.zoneName} · <span className="font-bold text-slate-400">{shop.districtName}</span>
                        </p>
                      ) : (
                        <p className="text-xs font-bold text-amber-600">Unassigned</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAssignShop(shop);
                        setSelectedZoneId(shop.zoneId || "");
                      }}
                      className="shrink-0 rounded-xl border-orange-200 text-orange-600 font-bold hover:bg-orange-50 active:scale-95"
                    >
                      <MapPin className="mr-1 h-3.5 w-3.5" /> {shop.zoneName ? "Change" : "Assign"}
                    </Button>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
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

      {/* ASSIGN ZONE MODAL */}
      {assignShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 bg-white shadow-2xl overflow-visible animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900">Assign Shop Zone</h3>
                <p className="mt-0.5 text-xs font-bold text-slate-500">{assignShop.shopName || "Merchant"}</p>
              </div>
              <button type="button" onClick={() => !isSaving && setAssignShop(null)} className="group rounded-xl p-2 text-slate-400 transition-all active:scale-90 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>
            <form onSubmit={handleSaveZone} className="p-6 space-y-5">
              <div className="space-y-1.5">
                <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Operating Zone</label>
                <ZoneSelect
                  value={selectedZoneId}
                  onChange={setSelectedZoneId}
                  options={[{ label: "Unassigned", value: "" }, ...scopedZones.map((z) => ({ label: `${z.name} · ${z.districtName} (${z.stateName})`, value: z.id }))]}
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                <button type="button" disabled={isSaving} onClick={() => setAssignShop(null)} className="rounded-xl border border-slate-200 bg-white px-6 h-11 text-sm font-bold text-slate-700 transition-all active:scale-95 hover:bg-slate-50 hover:text-orange-600 shadow-sm">Cancel</button>
                <Button type="submit" disabled={isSaving} className="rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:-translate-y-0.5 active:scale-[0.97] transition-all h-11 px-6 font-bold">{isSaving ? "Saving..." : "Save Zone"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}