import React, { useEffect, useState, useRef } from "react";
import { collection, onSnapshot, doc, updateDoc, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Users, UserCheck, UserMinus, Truck, Search,
  Phone, Power, Loader2, ArrowRight, ChevronDown, Check, X, Plus, MapPin,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { fetchAllTerritories, isRecordInAdminScope } from "@/services/territory.service";
import type { DistrictItem, StateItem, ZoneItem } from "@/types/territory";

interface DeliveryPartner {
  id: string;
  name: string;
  phone: string;
  vehicleNumber?: string;
  active: boolean;
  currentOrderId?: string | null;
  currentOrderStatus?: string | null;
  stateId?: string;
  stateName?: string;
  districtId?: string;
  districtName?: string;
  zoneId?: string;
  zoneName?: string;
  createdAt?: number;
}

interface StatCardProps {
  label: string;
  value: string;
  subtext?: string;
  icon: React.ElementType;
  tone: "orange" | "blue" | "green" | "red" | "purple";
}

function PremiumSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
}: {
  value: string;
  onChange: (val: string) => void;
  options: { label: string; value: string }[];
  placeholder?: string;
}) {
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
        onClick={() => setIsOpen(!isOpen)}
        className={`flex h-12 w-full items-center justify-between rounded-xl border bg-slate-50/50 pl-4 pr-4 text-sm outline-none transition-all duration-300 ease-out active:scale-[0.98] focus:ring-2 focus:ring-orange-500/20 ${
          isOpen ? "border-orange-400 bg-white shadow-sm" : "border-slate-200 text-slate-700 hover:bg-slate-50 hover:shadow-sm"
        }`}
      >
        <span className="truncate font-bold text-slate-700">{selectedLabel}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${isOpen ? "rotate-180 text-orange-500 scale-110" : ""}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-[110] w-full overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl transition-all duration-200 animate-in fade-in zoom-in-95">
          <div className="max-h-60 overflow-y-auto pr-1 stylish-scrollbar">
            {options.map((option) => {
              const isSelected = value === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-all duration-200 active:scale-[0.98] ${
                    isSelected
                      ? "bg-orange-50 text-orange-700 font-bold translate-x-1"
                      : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 hover:translate-x-1"
                  }`}
                >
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

export default function DeliveryPartners() {
  const navigate = useNavigate();
  const { adminData } = useAuth();
  const [partners, setPartners] = useState<DeliveryPartner[]>([]);
  const [, setStates] = useState<StateItem[]>([]);
  const [, setDistricts] = useState<DistrictItem[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [zoneFilter, setZoneFilter] = useState("ALL");

  // Add Partner Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newPartner, setNewPartner] = useState({ name: "", phone: "", vehicleNumber: "", zoneId: "" });

  // Assign Zone Modal for existing partner
  const [assignPartner, setAssignPartner] = useState<DeliveryPartner | null>(null);
  const [assignZoneId, setAssignZoneId] = useState("");

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "delivery_partners"),
      (snapshot) => {
        setPartners(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as DeliveryPartner)));
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching fleet:", error);
        toast.error("Failed to load delivery partners");
        setLoading(false);
      }
    );

    fetchAllTerritories()
      .then((t) => {
        setStates(t.states);
        setDistricts(t.districts);
        setZones(t.zones);
      })
      .catch(() => {});

    return () => unsubscribe();
  }, []);

  const scopedZones = zones.filter((z) => z.isActive && isRecordInAdminScope(z, adminData));

  const openAddModal = () => {
    const defaultZone = adminData?.role === "ZONE_ADMIN" ? adminData.zoneId || "" : scopedZones[0]?.id || "";
    setNewPartner({ name: "", phone: "", vehicleNumber: "", zoneId: defaultZone });
    setIsAddOpen(true);
  };

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartner.name.trim() || !newPartner.phone.trim()) return;
    setIsSaving(true);
    try {
      const selectedZone = zones.find((z) => z.id === newPartner.zoneId);
      await addDoc(collection(db, "delivery_partners"), {
        name: newPartner.name.trim(),
        phone: newPartner.phone.trim(),
        vehicleNumber: newPartner.vehicleNumber.trim().toUpperCase(),
        active: true,
        currentOrderId: null,
        currentOrderStatus: null,
        stateId: selectedZone?.stateId || adminData?.stateId || "",
        stateName: selectedZone?.stateName || adminData?.stateName || "",
        districtId: selectedZone?.districtId || adminData?.districtIds?.[0] || "",
        districtName: selectedZone?.districtName || adminData?.districtNames?.[0] || "",
        zoneId: selectedZone?.id || (adminData?.role === "ZONE_ADMIN" ? adminData.zoneId || "" : ""),
        zoneName: selectedZone?.name || (adminData?.role === "ZONE_ADMIN" ? adminData.zoneName || "" : ""),
        createdAt: Date.now(),
      });
      toast.success("Delivery partner added!");
      setIsAddOpen(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to add delivery partner.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveZoneAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignPartner) return;
    setIsSaving(true);
    try {
      const selectedZone = zones.find((z) => z.id === assignZoneId);
      await updateDoc(doc(db, "delivery_partners", assignPartner.id), {
        stateId: selectedZone?.stateId || "",
        stateName: selectedZone?.stateName || "",
        districtId: selectedZone?.districtId || "",
        districtName: selectedZone?.districtName || "",
        zoneId: selectedZone?.id || "",
        zoneName: selectedZone?.name || "",
      });
      toast.success("Partner zone updated!");
      setAssignPartner(null);
    } catch {
      toast.error("Failed to update partner zone.");
    } finally {
      setIsSaving(false);
    }
  };

  const togglePartnerStatus = async (partnerId: string, currentStatus: boolean, hasActiveOrder: boolean) => {
    if (currentStatus && hasActiveOrder) {
      toast.error("Cannot take driver offline while they are on an active assignment.");
      return;
    }
    try {
      await updateDoc(doc(db, "delivery_partners", partnerId), { active: !currentStatus });
      toast.success(currentStatus ? "Driver marked Offline" : "Driver marked Available");
    } catch (error) {
      console.error("Error toggling status:", error);
      toast.error("Failed to update status");
    }
  };

  const scopedPartners = partners.filter((p) => {
    if (isRecordInAdminScope(p, adminData)) return true;
    // Allow Super/State admins to also see unassigned drivers so they can assign them
    if ((adminData?.role === "SUPER_ADMIN" || adminData?.role === "STATE_ADMIN") && !p.zoneId) return true;
    return false;
  });

  const totalFleet = scopedPartners.length;
  const availableDrivers = scopedPartners.filter((p) => p.active && !p.currentOrderId).length;
  const busyDrivers = scopedPartners.filter((p) => p.active && p.currentOrderId).length;
  const offlineDrivers = scopedPartners.filter((p) => !p.active).length;

  const filteredPartners = scopedPartners
    .filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.phone.includes(searchQuery);

      let matchesStatus = true;
      const isAvailable = p.active && !p.currentOrderId;
      const isAssigned = p.active && p.currentOrderId && p.currentOrderStatus === "ASSIGNED";
      const isOutOnDelivery = p.active && p.currentOrderId && p.currentOrderStatus !== "ASSIGNED";
      const isOffline = !p.active;

      if (statusFilter === "AVAILABLE") matchesStatus = !!isAvailable;
      if (statusFilter === "ASSIGNED") matchesStatus = !!isAssigned;
      if (statusFilter === "OUT_ON_DELIVERY") matchesStatus = !!isOutOnDelivery;
      if (statusFilter === "OFFLINE") matchesStatus = isOffline;

      const matchesZone =
        zoneFilter === "ALL"
          ? true
          : zoneFilter === "UNASSIGNED"
          ? !p.zoneId
          : p.zoneId === zoneFilter;

      return matchesSearch && matchesStatus && matchesZone;
    })
    .sort((a, b) => {
      if (a.active && a.currentOrderId && (!b.active || !b.currentOrderId)) return -1;
      if (b.active && b.currentOrderId && (!a.active || !a.currentOrderId)) return 1;
      if (a.active && !b.active) return -1;
      if (!a.active && b.active) return 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  const statusOptions = [
    { label: "All Statuses", value: "ALL" },
    { label: "Available", value: "AVAILABLE" },
    { label: "Assigned (At Shop)", value: "ASSIGNED" },
    { label: "Out on Delivery", value: "OUT_ON_DELIVERY" },
    { label: "Offline", value: "OFFLINE" },
  ];

  const zoneFilterOptions = [
    { label: "All Zones", value: "ALL" },
    { label: "Unassigned", value: "UNASSIGNED" },
    ...scopedZones.map((z) => ({ label: `${z.name} (${z.districtName})`, value: z.id })),
  ];

  const inputClass = "h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20";

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-100px)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Fleet Management</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Monitor, onboard, and assign zones to delivery personnel.</p>
          </div>
          <Button
            onClick={openAddModal}
            className="group w-full sm:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold"
          >
            <Plus className="mr-2 h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-90" /> Add Delivery Partner
          </Button>
        </div>

        {/* TOP STATS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Fleet" value={String(totalFleet)} icon={Users} tone="orange" />
          <StatCard label="Available Now" value={String(availableDrivers)} icon={UserCheck} tone="green" />
          <StatCard label="Active / Busy" value={String(busyDrivers)} icon={Truck} tone="blue" />
          <StatCard label="Offline" value={String(offlineDrivers)} icon={UserMinus} tone="purple" />
        </div>

        {/* SEARCH & FILTER BAR CARD */}
        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1 group">
                  <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by Partner Name or Contact Number..."
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                {adminData?.role !== "ZONE_ADMIN" && (
                  <div className="relative w-full sm:w-[220px]">
                    <PremiumSelect value={zoneFilter} onChange={setZoneFilter} options={zoneFilterOptions} />
                  </div>
                )}

                <div className="relative w-full sm:w-[210px]">
                  <PremiumSelect value={statusFilter} onChange={setStatusFilter} options={statusOptions} />
                </div>

                {(statusFilter !== "ALL" || zoneFilter !== "ALL") && (
                  <button
                    onClick={() => {
                      setStatusFilter("ALL");
                      setZoneFilter("ALL");
                    }}
                    className="group flex h-12 w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-5 text-sm font-bold text-rose-600 transition-all duration-300 ease-out active:scale-[0.96] hover:bg-rose-100 hover:shadow-sm"
                  >
                    <X className="h-4 w-4 shrink-0 stroke-[3px] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-90" /> Clear
                  </button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* FLEET TABLE CARD */}
        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
                Partner Roster
                <span className="flex shrink-0 items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                  {filteredPartners.length}
                </span>
              </CardTitle>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md">
                    <TableRow className="border-b border-slate-200 hover:bg-transparent">
                      <TableHead className="pl-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Partner</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Zone</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Contact</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Status</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Current Load</TableHead>
                      <TableHead className="pr-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Admin Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPartners.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-48 text-center">
                          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">No partners found</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPartners.map((partner, idx) => {
                        const hasActiveOrder = partner.active && partner.currentOrderId;
                        const isAvailable = partner.active && !partner.currentOrderId;
                        const isAssignedOnly = hasActiveOrder && partner.currentOrderStatus === "ASSIGNED";
                        const isActuallyOut = hasActiveOrder && partner.currentOrderStatus !== "ASSIGNED";

                        return (
                          <TableRow
                            key={partner.id}
                            className={`group border-b border-slate-100 transition-all duration-200 hover:bg-orange-50/40 ${
                              idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"
                            }`}
                          >
                            <TableCell className="py-4 pl-6">
                              <div className="flex flex-col">
                                <span className="font-black text-[14px] text-slate-900">{partner.name}</span>
                                {partner.vehicleNumber && (
                                  <span className="text-[11px] font-bold text-slate-400">{partner.vehicleNumber}</span>
                                )}
                              </div>
                            </TableCell>

                            <TableCell className="py-4">
                              {partner.zoneName ? (
                                <span className="text-xs font-bold text-slate-700">
                                  {partner.zoneName}
                                  {partner.districtName && <span className="block text-[11px] font-medium text-slate-400">{partner.districtName}</span>}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-amber-200 bg-amber-50 text-amber-700">
                                  Unassigned
                                </span>
                              )}
                            </TableCell>

                            <TableCell className="py-4 font-bold text-slate-600 truncate">
                              <a href={`tel:${partner.phone}`} className="inline-flex items-center gap-1.5 hover:text-orange-500 transition-colors">
                                <Phone className="h-3.5 w-3.5" /> {partner.phone}
                              </a>
                            </TableCell>

                            <TableCell className="py-4">
                              {isActuallyOut ? (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-blue-700 shadow-sm">
                                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" /> Out on Delivery
                                </span>
                              ) : isAssignedOnly ? (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-indigo-700 shadow-sm">
                                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" /> Assigned
                                </span>
                              ) : isAvailable ? (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-700 shadow-sm">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Available
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-slate-700 shadow-sm opacity-80">
                                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" /> Offline
                                </span>
                              )}
                            </TableCell>

                            <TableCell className="py-3">
                              {partner.currentOrderId ? (
                                <button
                                  onClick={() => navigate(`/live-orders/${partner.currentOrderId}`)}
                                  className="group/link flex items-center gap-1 text-sm font-black text-orange-600 hover:text-orange-700 transition-colors"
                                >
                                  {partner.currentOrderId}
                                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover/link:translate-x-1" />
                                </button>
                              ) : (
                                <span className="text-sm font-bold text-slate-300 italic">-</span>
                              )}
                            </TableCell>

                            <TableCell className="py-4 pr-6">
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setAssignPartner(partner);
                                    setAssignZoneId(partner.zoneId || "");
                                  }}
                                  className="rounded-xl border-orange-200 bg-white text-orange-600 font-bold transition-all active:scale-95 hover:bg-orange-50"
                                >
                                  <MapPin className="mr-1 h-3.5 w-3.5" /> Zone
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => togglePartnerStatus(partner.id, partner.active, !!partner.currentOrderId)}
                                  className={`rounded-xl font-bold transition-all duration-300 ease-out active:scale-95 ${
                                    partner.active
                                      ? "border-rose-200 text-rose-600 hover:bg-rose-50 hover:shadow-sm"
                                      : "border-emerald-200 text-emerald-600 hover:bg-emerald-50 hover:shadow-sm"
                                  }`}
                                >
                                  <Power className="mr-1.5 h-4 w-4" />
                                  {partner.active ? "Force Offline" : "Mark Available"}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ADD DELIVERY PARTNER MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 bg-white shadow-2xl overflow-visible animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900">Add Delivery Partner</h3>
                <p className="mt-0.5 text-xs font-bold text-slate-500">Register a driver and assign their operating zone.</p>
              </div>
              <button type="button" onClick={() => !isSaving && setIsAddOpen(false)} className="group rounded-xl p-2 text-slate-400 transition-all active:scale-90 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>

            <form onSubmit={handleAddPartner} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Driver Full Name</label>
                <input required type="text" placeholder="e.g. Suresh Kumar" value={newPartner.name} onChange={(e) => setNewPartner({ ...newPartner, name: e.target.value })} className={inputClass} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Phone Number</label>
                  <input required type="tel" placeholder="+91 9876543210" value={newPartner.phone} onChange={(e) => setNewPartner({ ...newPartner, phone: e.target.value })} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Vehicle No. (Optional)</label>
                  <input type="text" placeholder="e.g. JH10AB1234" value={newPartner.vehicleNumber} onChange={(e) => setNewPartner({ ...newPartner, vehicleNumber: e.target.value })} className={inputClass} />
                </div>
              </div>

              {adminData?.role !== "ZONE_ADMIN" && (
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Assigned Zone</label>
                  <PremiumSelect
                    value={newPartner.zoneId}
                    onChange={(val) => setNewPartner({ ...newPartner, zoneId: val })}
                    options={[{ label: "Select Zone (Optional)", value: "" }, ...scopedZones.map((z) => ({ label: `${z.name} · ${z.districtName}`, value: z.id }))]}
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5 mt-2">
                <button type="button" disabled={isSaving} onClick={() => setIsAddOpen(false)} className="rounded-xl border border-slate-200 bg-white px-6 h-11 text-sm font-bold text-slate-700 transition-all active:scale-95 hover:bg-slate-50 hover:text-orange-600 shadow-sm">Cancel</button>
                <Button type="submit" disabled={isSaving} className="rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:-translate-y-0.5 active:scale-[0.97] transition-all h-11 px-6 font-bold">{isSaving ? "Adding..." : "Add Partner"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN ZONE MODAL */}
      {assignPartner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 bg-white shadow-2xl overflow-visible animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900">Assign Driver Zone</h3>
                <p className="mt-0.5 text-xs font-bold text-slate-500">{assignPartner.name} · {assignPartner.phone}</p>
              </div>
              <button type="button" onClick={() => !isSaving && setAssignPartner(null)} className="group rounded-xl p-2 text-slate-400 transition-all active:scale-90 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>
            <form onSubmit={handleSaveZoneAssign} className="p-6 space-y-5">
              <div className="space-y-1.5">
                <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Operating Zone</label>
                <PremiumSelect
                  value={assignZoneId}
                  onChange={setAssignZoneId}
                  options={[{ label: "Unassigned", value: "" }, ...scopedZones.map((z) => ({ label: `${z.name} · ${z.districtName}`, value: z.id }))]}
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                <button type="button" disabled={isSaving} onClick={() => setAssignPartner(null)} className="rounded-xl border border-slate-200 bg-white px-6 h-11 text-sm font-bold text-slate-700 transition-all active:scale-95 hover:bg-slate-50 hover:text-orange-600 shadow-sm">Cancel</button>
                <Button type="submit" disabled={isSaving} className="rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:-translate-y-0.5 active:scale-[0.97] transition-all h-11 px-6 font-bold">{isSaving ? "Saving..." : "Save Zone"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}