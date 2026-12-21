import React, { useState, useEffect, useRef } from "react";
import { ShieldCheck, Crown, UserCheck, UserMinus, Search, Plus, Key, Copy, Power, ChevronDown, Check, X, Info, Phone, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { subscribeToAdmins, createAdmin, updateAdminTerritory, setAdminActive, type AdminRecord, type AdminRole } from "@/services/admins.service";
import { fetchAllTerritories } from "@/services/territory.service";
import type { DistrictItem, StateItem, ZoneItem } from "@/types/territory";

const ROLE_META: Record<AdminRole, { label: string; badge: string }> = {
  SUPER_ADMIN: { label: "Super Admin", badge: "bg-orange-100 border-orange-200 text-orange-700" },
  STATE_ADMIN: { label: "State Admin", badge: "bg-violet-100 border-violet-200 text-violet-700" },
  REGIONAL_ADMIN: { label: "Regional Admin", badge: "bg-blue-100 border-blue-200 text-blue-700" },
  DISTRICT_ADMIN: { label: "District Admin", badge: "bg-amber-100 border-amber-200 text-amber-700" },
  ZONE_ADMIN: { label: "Zone Admin", badge: "bg-slate-100 border-slate-200 text-slate-700" },
};

const generatePassword = (len = 8) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(len)), (n) => chars[n % chars.length]).join("");
};

// --- THEME COMPONENTS ---
interface StatCardProps { label: string; value: string; icon: React.ElementType; tone: "orange" | "blue" | "green" | "red"; }
const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  red: { cardBg: "bg-rose-100/70", border: "border-rose-200", iconBg: "bg-rose-500", iconText: "text-white" },
};

function StatCard({ label, value, icon: Icon, tone }: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <div className={`group flex h-full items-start justify-between rounded-[24px] border ${styles.border} ${styles.cardBg} p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg`}>
      <div>
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">{label}</p>
        <p className="text-2xl font-black tracking-tight text-slate-900 transition-transform duration-300 group-hover:scale-105 origin-left">{value}</p>
      </div>
      <div className={`self-center flex-shrink-0 rounded-xl ${styles.iconBg} p-3 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
        <Icon className={`h-5 w-5 ${styles.iconText}`} />
      </div>
    </div>
  );
}

function PremiumSelect({ value, onChange, options, placeholder = "Select..." }: { value: string; onChange: (val: string) => void; options: { label: string; value: string }[]; placeholder?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setIsOpen(false); };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);
  const selectedLabel = options.find((opt) => opt.value === value)?.label || placeholder;

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <button type="button" onClick={() => setIsOpen(!isOpen)} className={`flex h-12 w-full items-center justify-between rounded-xl border bg-slate-50/50 pl-4 pr-4 text-sm outline-none transition-all duration-300 ease-out active:scale-[0.98] focus:ring-2 focus:ring-orange-500/20 ${isOpen ? "border-orange-400 bg-white shadow-sm" : "border-slate-200 text-slate-700 hover:bg-slate-50 hover:shadow-sm"}`}>
        <span className="truncate font-bold text-slate-700">{selectedLabel}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${isOpen ? "rotate-180 text-orange-500 scale-110" : ""}`} />
      </button>
      {isOpen && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-[110] w-full overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl transition-all duration-200 animate-in fade-in zoom-in-95">
          <div className="max-h-60 overflow-y-auto pr-1 stylish-scrollbar">
            {options.map((opt) => (
              <button key={opt.value} type="button" onClick={() => { onChange(opt.value); setIsOpen(false); }} className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-all duration-200 active:scale-[0.98] ${value === opt.value ? "bg-orange-50 text-orange-700 font-bold translate-x-1" : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 hover:translate-x-1"}`}>
                <span className="truncate">{opt.label}</span>
                {value === opt.value && <Check className="h-4 w-4 shrink-0 text-orange-500 scale-110" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TerritoryFields({
  role, stateId, districtIds, zoneId, lockState, states, districts, zones, onChange,
}: {
  role: AdminRole;
  stateId: string;
  districtIds: string[];
  zoneId: string;
  lockState?: boolean;
  states: StateItem[];
  districts: DistrictItem[];
  zones: ZoneItem[];
  onChange: (patch: { stateId?: string; districtIds?: string[]; zoneId?: string }) => void;
}) {
  if (role === "SUPER_ADMIN") return null;

  const activeStates = states.filter((s) => s.isActive);
  const filteredDistricts = districts.filter((d) => d.isActive && d.stateId === stateId);
  const filteredZones = zones.filter((z) => z.isActive && z.districtId === (districtIds[0] || ""));

  if (activeStates.length === 0) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-orange-200/80 bg-orange-50/70 px-3.5 py-3 text-xs font-bold text-orange-800">
        <Info className="h-4 w-4 shrink-0 text-orange-500 mt-0.5" />
        <span>No States/Zones added yet. Saved as <span className="font-black underline decoration-orange-400">Unassigned</span> until Territories are set up.</span>
      </div>
    );
  }

  const toggleDistrict = (id: string) => {
    const next = districtIds.includes(id) ? districtIds.filter((x) => x !== id) : [...districtIds, id];
    onChange({ districtIds: next, zoneId: "" });
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
      {!lockState && (
        <div className="space-y-1.5">
          <label className="block px-1 text-[10px] font-black uppercase tracking-widest text-slate-400">State</label>
          <PremiumSelect
            value={stateId}
            onChange={(val) => onChange({ stateId: val, districtIds: [], zoneId: "" })}
            options={[{ label: "Select State (Optional)", value: "" }, ...activeStates.map((s) => ({ label: s.name, value: s.id }))]}
          />
        </div>
      )}

      {role === "REGIONAL_ADMIN" && stateId && (
        <div className="space-y-1.5">
          <label className="block px-1 text-[10px] font-black uppercase tracking-widest text-slate-400">Assigned Districts ({districtIds.length})</label>
          {filteredDistricts.length === 0 ? (
            <p className="text-xs font-bold text-slate-400 px-1">No districts added in this state yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2 pt-1">
              {filteredDistricts.map((d) => (
                <button key={d.id} type="button" onClick={() => toggleDistrict(d.id)} className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-all duration-200 active:scale-95 ${districtIds.includes(d.id) ? "border-orange-400 bg-orange-500 text-white shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-orange-300"}`}>
                  {d.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {(role === "DISTRICT_ADMIN" || role === "ZONE_ADMIN") && stateId && (
        <div className="space-y-1.5">
          <label className="block px-1 text-[10px] font-black uppercase tracking-widest text-slate-400">District</label>
          <PremiumSelect
            value={districtIds[0] || ""}
            onChange={(val) => onChange({ districtIds: val ? [val] : [], zoneId: "" })}
            options={[{ label: "Select District (Optional)", value: "" }, ...filteredDistricts.map((d) => ({ label: d.name, value: d.id }))]}
          />
        </div>
      )}

      {role === "ZONE_ADMIN" && districtIds[0] && (
        <div className="space-y-1.5">
          <label className="block px-1 text-[10px] font-black uppercase tracking-widest text-slate-400">Zone</label>
          <PremiumSelect
            value={zoneId}
            onChange={(val) => onChange({ zoneId: val })}
            options={[{ label: "Select Zone (Optional)", value: "" }, ...filteredZones.map((z) => ({ label: z.name, value: z.id }))]}
          />
        </div>
      )}
    </div>
  );
}

// --- MAIN COMPONENT ---
export default function AdminManagement() {
  const { adminData: currentAdmin } = useAuth();
  const isStateAdmin = currentAdmin?.role === "STATE_ADMIN";
  const lockedStateId = isStateAdmin ? currentAdmin?.stateId || "" : "";

  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newCredentials, setNewCredentials] = useState<{ email: string; password: string } | null>(null);
  const [assignTarget, setAssignTarget] = useState<AdminRecord | null>(null);
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  const [formData, setFormData] = useState({
    employeeName: "",
    employeeId: "",
    email: "",
    phone: "",
    role: "DISTRICT_ADMIN" as AdminRole,
    stateId: lockedStateId,
    districtIds: [] as string[],
    zoneId: "",
  });

  useEffect(() => {
    const unsub = subscribeToAdmins((list) => {
      setAdmins(list);
      setLoading(false);
    });
    fetchAllTerritories()
      .then((t) => { setStates(t.states); setDistricts(t.districts); setZones(t.zones); })
      .catch(() => toast.error("Failed to load territories."));
    return () => unsub();
  }, []);

  const buildTerritoryPayload = (role: AdminRole, stateId: string, districtIds: string[], zoneId: string) => {
    if (role === "SUPER_ADMIN") return { stateId: "", stateName: "", districtIds: [], districtNames: [], zoneId: "", zoneName: "" };
    const effectiveStateId = isStateAdmin ? lockedStateId : stateId;
    const st = states.find((s) => s.id === effectiveStateId);
    const validDists = role === "STATE_ADMIN" ? [] : districts.filter((d) => districtIds.includes(d.id));
    const zn = role === "ZONE_ADMIN" ? zones.find((z) => z.id === zoneId) : undefined;
    return {
      stateId: st?.id || effectiveStateId || "",
      stateName: st?.name || (isStateAdmin ? currentAdmin?.stateName || "" : ""),
      districtIds: validDists.map((d) => d.id),
      districtNames: validDists.map((d) => d.name),
      zoneId: zn?.id || "",
      zoneName: zn?.name || "",
    };
  };

  const resetCreate = () => {
    setIsCreateOpen(false);
    setFormData({ employeeName: "", employeeId: "", email: "", phone: "", role: "DISTRICT_ADMIN", stateId: lockedStateId, districtIds: [], zoneId: "" });
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    const password = generatePassword(8);
    try {
      const cleanEmail = formData.email.trim();
      await createAdmin({
        employeeName: formData.employeeName,
        employeeId: formData.employeeId,
        email: cleanEmail,
        phone: formData.phone,
        password,
        role: formData.role,
        ...buildTerritoryPayload(formData.role, formData.stateId, formData.districtIds, formData.zoneId),
        createdBy: currentAdmin?.email || "System",
      });
      toast.success("Admin provisioned successfully!");
      resetCreate();
      setNewCredentials({ email: cleanEmail, password });
    } catch (err: any) {
      toast.error(err.message || "Failed to create admin account.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;
    setIsSavingAssign(true);
    try {
      const payload = buildTerritoryPayload(assignTarget.role, assignTarget.stateId || "", assignTarget.districtIds || [], assignTarget.zoneId || "");
      await updateAdminTerritory(assignTarget.uid, payload);
      toast.success("Territory assignment updated!");
      setAssignTarget(null);
    } catch {
      toast.error("Failed to update territory assignment.");
    } finally {
      setIsSavingAssign(false);
    }
  };

  const toggleSuspend = async (admin: AdminRecord) => {
    if (admin.uid === currentAdmin?.uid) {
      toast.error("You cannot suspend your own active account.");
      return;
    }
    try {
      await setAdminActive(admin.uid, !admin.isActive);
      toast.success(admin.isActive ? "Admin access suspended." : "Admin access restored.");
    } catch {
      toast.error("Failed to update admin status.");
    }
  };

  const renderAssignment = (a: AdminRecord) => {
    if (a.role === "SUPER_ADMIN") return <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-slate-200 bg-slate-100 text-slate-700">Global</span>;
    const dists = a.districtNames || [];
    const label =
      a.role === "STATE_ADMIN" ? a.stateName :
      a.role === "REGIONAL_ADMIN" ? (dists.length ? `${dists.join(", ")} (${a.stateName})` : "") :
      a.role === "DISTRICT_ADMIN" ? (dists[0] ? `${dists[0]}, ${a.stateName}` : "") :
      a.zoneName ? `${a.zoneName} · ${dists[0] || ""}` : "";
    return label ? (
      <span className="text-xs font-bold text-slate-700">{label}</span>
    ) : (
      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-amber-200 bg-amber-50 text-amber-700">Unassigned</span>
    );
  };

  const scopedAdmins = isStateAdmin
    ? admins.filter((a) => a.role !== "SUPER_ADMIN" && a.stateId === lockedStateId)
    : admins;

  const filteredAdmins = scopedAdmins
    .filter((a) => {
      const q = search.toLowerCase().trim();
      const matchSearch = a.employeeName.toLowerCase().includes(q) || a.email.toLowerCase().includes(q) || a.employeeId.toLowerCase().includes(q);
      return matchSearch && (roleFilter === "ALL" || a.role === roleFilter);
    })
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const creatableRoles: AdminRole[] = isStateAdmin
    ? ["DISTRICT_ADMIN", "ZONE_ADMIN", "REGIONAL_ADMIN"]
    : ["DISTRICT_ADMIN", "ZONE_ADMIN", "REGIONAL_ADMIN", "STATE_ADMIN", "SUPER_ADMIN"];

  const filterRoles = [{ label: "All Roles", value: "ALL" }, ...Object.entries(ROLE_META).map(([value, m]) => ({ label: m.label, value }))];
  const createRoles = creatableRoles.map((value) => ({ label: ROLE_META[value].label, value }));
  const inputClass = "h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20";

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Admin Directory</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Manage hierarchical roles, territory scope, and system access.</p>
          </div>
          <Button onClick={() => { setFormData((p) => ({ ...p, stateId: lockedStateId })); setIsCreateOpen(true); }} className="group w-full sm:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold">
            <Plus className="mr-2 h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-90" /> Create Admin
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Personnel" value={String(scopedAdmins.length)} icon={ShieldCheck} tone="blue" />
          <StatCard label="Super & State" value={String(scopedAdmins.filter((a) => a.role === "SUPER_ADMIN" || a.role === "STATE_ADMIN").length)} icon={Crown} tone="orange" />
          <StatCard label="Active Access" value={String(scopedAdmins.filter((a) => a.isActive).length)} icon={UserCheck} tone="green" />
          <StatCard label="Suspended" value={String(scopedAdmins.filter((a) => !a.isActive).length)} icon={UserMinus} tone="red" />
        </div>

        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email, or ID..." className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20" />
              </div>
              <div className="flex w-full sm:w-auto items-center gap-3">
                {(search !== "" || roleFilter !== "ALL") && (
                  <button type="button" onClick={() => { setSearch(""); setRoleFilter("ALL"); }} className="group flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-5 text-sm font-bold text-rose-600 transition-all duration-300 ease-out active:scale-[0.96] hover:bg-rose-100 hover:shadow-sm">
                    <X className="h-4 w-4 shrink-0 stroke-[3px] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-90" /> Clear
                  </button>
                )}
                <div className="w-full sm:w-[220px]"><PremiumSelect value={roleFilter} onChange={setRoleFilter} options={filterRoles} /></div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
                Personnel Directory <span className="flex shrink-0 items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{filteredAdmins.length}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md">
                    <TableRow className="border-b border-slate-200 hover:bg-transparent">
                      <TableHead className="pl-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Personnel</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Role</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Territory</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Contact</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Status</TableHead>
                      <TableHead className="pr-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading || filteredAdmins.length === 0 ? (
                      <TableRow><TableCell colSpan={6} className="h-64 text-center"><p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{loading ? "Loading directory..." : "No personnel found"}</p></TableCell></TableRow>
                    ) : (
                      filteredAdmins.map((admin, idx) => {
                        const isSelf = admin.uid === currentAdmin?.uid;
                        const meta = ROLE_META[admin.role] || { label: admin.role, badge: "bg-slate-100 border-slate-200 text-slate-700" };
                        return (
                          <TableRow key={admin.uid} className={`group border-b border-slate-100 transition-all duration-200 active:bg-orange-100/50 hover:bg-orange-50/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}>
                            <TableCell className="py-4 pl-6">
                              <div className="flex flex-col">
                                <span className="font-black text-[14px] text-slate-900 group-hover:text-orange-600 transition-colors">{admin.employeeName}</span>
                                <span className="text-[11px] font-bold text-slate-400">ID: {admin.employeeId}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-4"><span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border ${meta.badge}`}>{meta.label}</span></TableCell>
                            <TableCell className="py-4">{renderAssignment(admin)}</TableCell>
                            <TableCell className="py-4">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[13px] font-bold text-slate-700">{admin.email}</span>
                                {admin.phone && <span className="text-[12px] font-bold text-slate-500"><Phone size={10} className="inline mr-1 text-slate-400" />{admin.phone}</span>}
                              </div>
                            </TableCell>
                            <TableCell className="py-4">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border ${admin.isActive ? "bg-emerald-100 border-emerald-200 text-emerald-700" : "bg-rose-100 border-rose-200 text-rose-700"}`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${admin.isActive ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} />
                                {admin.isActive ? "Active" : "Suspended"}
                              </span>
                            </TableCell>
                            <TableCell className="py-4 pr-6">
                              <div className="flex items-center gap-2">
                                {admin.role !== "SUPER_ADMIN" && (
                                  <Button size="sm" variant="outline" onClick={() => setAssignTarget({ ...admin, stateId: isStateAdmin ? lockedStateId : admin.stateId })} className="rounded-xl border-orange-200 bg-white text-orange-600 font-bold transition-all duration-300 ease-out active:scale-[0.96] hover:bg-orange-50">
                                    <MapPin className="mr-1 h-3.5 w-3.5" /> Assign
                                  </Button>
                                )}
                                <Button size="sm" variant="outline" disabled={isSelf} onClick={() => toggleSuspend(admin)} className={`rounded-xl font-bold transition-all duration-300 ease-out active:scale-[0.96] ${isSelf ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed" : admin.isActive ? "border-rose-200 bg-white text-rose-600 hover:bg-rose-50" : "border-emerald-200 bg-white text-emerald-600 hover:bg-emerald-50"}`}>
                                  <Power className="mr-1 h-3.5 w-3.5" /> {isSelf ? "Current" : admin.isActive ? "Suspend" : "Restore"}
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

      {/* CREATE ADMIN MODAL */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-[24px] border border-slate-200/80 bg-white shadow-2xl overflow-visible animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900">Create Admin</h3>
                <p className="mt-0.5 text-xs font-bold text-slate-500">Generate credentials and assign role scope.</p>
              </div>
              <button type="button" onClick={() => !isCreating && resetCreate()} disabled={isCreating} className="group rounded-xl p-2 text-slate-400 transition-all duration-300 ease-out active:scale-90 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50">
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmin} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Full Name</label>
                  <input required type="text" placeholder="e.g. Rahul Sharma" value={formData.employeeName} onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Employee ID</label>
                  <input required type="text" placeholder="e.g. EMP-104" value={formData.employeeId} onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })} className={inputClass} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Email Address</label>
                  <input required type="email" placeholder="admin@arloo.in" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Phone Number</label>
                  <input required type="tel" placeholder="+91 9876543210" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className={inputClass} />
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Role Assignment</label>
                <PremiumSelect
                  value={formData.role}
                  onChange={(val) => setFormData({ ...formData, role: val as AdminRole, stateId: lockedStateId, districtIds: [], zoneId: "" })}
                  options={createRoles}
                />
                <TerritoryFields
                  role={formData.role}
                  stateId={formData.stateId}
                  districtIds={formData.districtIds}
                  zoneId={formData.zoneId}
                  lockState={isStateAdmin}
                  states={states}
                  districts={districts}
                  zones={zones}
                  onChange={(patch) => setFormData((prev) => ({ ...prev, ...patch }))}
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5 mt-2">
                <button type="button" disabled={isCreating} onClick={resetCreate} className="rounded-xl border border-slate-200 bg-white px-6 h-11 text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 disabled:opacity-40 shadow-sm">Cancel</button>
                <Button type="submit" disabled={isCreating} className="rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold disabled:opacity-50">{isCreating ? "Creating..." : "Create Admin"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN TERRITORY MODAL */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 bg-white shadow-2xl overflow-visible animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900">Assign Territory</h3>
                <p className="mt-0.5 text-xs font-bold text-slate-500">{assignTarget.employeeName} · {ROLE_META[assignTarget.role]?.label}</p>
              </div>
              <button type="button" onClick={() => !isSavingAssign && setAssignTarget(null)} className="group rounded-xl p-2 text-slate-400 transition-all duration-300 ease-out active:scale-90 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>
            <form onSubmit={handleSaveAssignment} className="p-6 space-y-5">
              <TerritoryFields
                role={assignTarget.role}
                stateId={assignTarget.stateId || ""}
                districtIds={assignTarget.districtIds || []}
                zoneId={assignTarget.zoneId || ""}
                lockState={isStateAdmin}
                states={states}
                districts={districts}
                zones={zones}
                onChange={(patch) => setAssignTarget((prev) => (prev ? { ...prev, ...patch } : null))}
              />
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                <button type="button" disabled={isSavingAssign} onClick={() => setAssignTarget(null)} className="rounded-xl border border-slate-200 bg-white px-6 h-11 text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 shadow-sm">Cancel</button>
                <Button type="submit" disabled={isSavingAssign} className="rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold disabled:opacity-50">{isSavingAssign ? "Saving..." : "Save Assignment"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREDENTIALS REVEAL MODAL */}
      {newCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 border-t-8 border-t-emerald-500 bg-white p-8 text-center shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 mb-4"><Key className="h-8 w-8 text-emerald-600" /></div>
            <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 mb-2">Account Created!</h3>
            <p className="text-sm font-medium text-slate-500 mb-6">Securely copy and share these credentials. The password will not be shown again.</p>
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 mb-6 text-left space-y-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Email / Login ID</p>
                <p className="text-sm font-bold text-slate-900 font-mono">{newCredentials.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Generated Password</p>
                <p className="text-lg font-black text-emerald-600 font-mono tracking-widest">{newCredentials.password}</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button type="button" onClick={() => { navigator.clipboard.writeText(`Email: ${newCredentials.email}\nPassword: ${newCredentials.password}`); toast.success("Credentials copied!"); }} className="group flex-1 rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 font-bold">
                <Copy className="mr-2 h-4 w-4 transition-transform duration-300 group-hover:scale-110" /> Copy Details
              </Button>
              <button type="button" onClick={() => setNewCredentials(null)} className="flex-1 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 h-11 shadow-sm">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}