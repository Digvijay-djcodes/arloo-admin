import React, { useState, useEffect, useRef } from "react";
import { Globe, Map, MapPin, CheckCircle2, Search, Plus, Power, ChevronDown, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/context/AuthContext";
import { fetchAllTerritories, createState, createDistrict, createZone, toggleTerritoryActive } from "@/services/territory.service";
import type { DistrictItem, StateItem, ZoneItem } from "@/types/territory";

type TabType = "ZONES" | "DISTRICTS" | "STATES";

interface StatCardProps { label: string; value: string; icon: React.ElementType; tone: "orange" | "blue" | "green" | "purple"; }
const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  purple: { cardBg: "bg-violet-100/70", border: "border-violet-200", iconBg: "bg-violet-500", iconText: "text-white" },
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

export default function ZonesManagement() {
  const { adminData } = useAuth();
  const isStateAdmin = adminData?.role === "STATE_ADMIN";
  const lockedStateId = isStateAdmin ? adminData?.stateId || "" : "";

  const [activeTab, setActiveTab] = useState<TabType>("ZONES");
  const [states, setStates] = useState<StateItem[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState(lockedStateId || "ALL");
  const [districtFilter, setDistrictFilter] = useState("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", stateId: lockedStateId, districtId: "" });

  const loadTerritories = async () => {
    try {
      const data = await fetchAllTerritories();
      setStates(data.states);
      setDistricts(data.districts);
      setZones(data.zones);
      if (!isStateAdmin && data.states.length === 0) setActiveTab("STATES");
    } catch {
      toast.error("Failed to load territories.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTerritories(); }, []);

  useEffect(() => {
    if (lockedStateId) {
      setStateFilter(lockedStateId);
      setForm((p) => ({ ...p, stateId: lockedStateId }));
    }
  }, [lockedStateId]);

  const scopedStates = isStateAdmin ? states.filter((s) => s.id === lockedStateId) : states;
  const scopedDistricts = isStateAdmin ? districts.filter((d) => d.stateId === lockedStateId) : districts;
  const scopedZones = isStateAdmin ? zones.filter((z) => z.stateId === lockedStateId) : zones;

  const openModal = () => {
    setForm({ name: "", code: "", stateId: lockedStateId || scopedStates[0]?.id || "", districtId: "" });
    setIsModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (activeTab === "STATES") {
        await createState(form.name, form.code);
        toast.success("State added!");
      } else if (activeTab === "DISTRICTS") {
        const parentState = scopedStates.find((s) => s.id === (lockedStateId || form.stateId));
        if (!parentState) throw new Error("Please select a State first.");
        await createDistrict(form.name, parentState);
        toast.success("District added!");
      } else {
        const parentDistrict = scopedDistricts.find((d) => d.id === form.districtId);
        if (!parentDistrict) throw new Error("Please select a District first.");
        await createZone(form.name, parentDistrict);
        toast.success("Zone added!");
      }
      setIsModalOpen(false);
      await loadTerritories();
    } catch (err: any) {
      toast.error(err.message || "Failed to save territory.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggle = async (col: "states" | "districts" | "zones", id: string, current: boolean) => {
    try {
      await toggleTerritoryActive(col, id, !current);
      toast.success(current ? "Marked inactive." : "Activated.");
      if (col === "states") setStates((p) => p.map((x) => (x.id === id ? { ...x, isActive: !current } : x)));
      if (col === "districts") setDistricts((p) => p.map((x) => (x.id === id ? { ...x, isActive: !current } : x)));
      if (col === "zones") setZones((p) => p.map((x) => (x.id === id ? { ...x, isActive: !current } : x)));
    } catch {
      toast.error("Failed to update status.");
    }
  };

  const q = search.toLowerCase().trim();
  const filteredStates = scopedStates.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));
  const filteredDistricts = scopedDistricts.filter((d) => d.name.toLowerCase().includes(q) && (stateFilter === "ALL" || d.stateId === stateFilter));
  const filteredZones = scopedZones.filter((z) => z.name.toLowerCase().includes(q) && (stateFilter === "ALL" || z.stateId === stateFilter) && (districtFilter === "ALL" || z.districtId === districtFilter));

  const tabs: { id: TabType; label: string; count: number }[] = [
    { id: "ZONES", label: "Zones", count: scopedZones.length },
    { id: "DISTRICTS", label: "Districts", count: scopedDistricts.length },
    ...(!isStateAdmin ? [{ id: "STATES" as TabType, label: "States", count: scopedStates.length }] : []),
  ];

  const modalDistricts = scopedDistricts.filter((d) => d.isActive && (!form.stateId || d.stateId === form.stateId));
  const addLabel = activeTab === "STATES" ? "Add State" : activeTab === "DISTRICTS" ? "Add District" : "Add Zone";
  const inputClass = "h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20";

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Zone Management</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Configure operating states, districts, and delivery zones.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-slate-200/60 p-1.5 rounded-2xl shadow-inner">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => { setActiveTab(t.id); setSearch(""); }}
                  className={`px-5 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300 ease-out active:scale-95 ${activeTab === t.id ? "bg-white text-orange-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  {t.label} ({t.count})
                </button>
              ))}
            </div>
            <Button onClick={openModal} className="group rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold">
              <Plus className="mr-2 h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-90" /> {addLabel}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Active States" value={String(scopedStates.filter((s) => s.isActive).length)} icon={Globe} tone="purple" />
          <StatCard label="Active Districts" value={String(scopedDistricts.filter((d) => d.isActive).length)} icon={Map} tone="blue" />
          <StatCard label="Active Zones" value={String(scopedZones.filter((z) => z.isActive).length)} icon={MapPin} tone="orange" />
          <StatCard label="Total Territories" value={String(scopedStates.length + scopedDistricts.length + scopedZones.length)} icon={CheckCircle2} tone="green" />
        </div>

        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${activeTab.toLowerCase()}...`} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20" />
              </div>
              {activeTab !== "STATES" && !isStateAdmin && (
                <div className="w-full sm:w-[200px]">
                  <PremiumSelect value={stateFilter} onChange={(v) => { setStateFilter(v); setDistrictFilter("ALL"); }} options={[{ label: "All States", value: "ALL" }, ...scopedStates.map((s) => ({ label: s.name, value: s.id }))]} />
                </div>
              )}
              {activeTab === "ZONES" && (
                <div className="w-full sm:w-[200px]">
                  <PremiumSelect value={districtFilter} onChange={setDistrictFilter} options={[{ label: "All Districts", value: "ALL" }, ...scopedDistricts.filter((d) => stateFilter === "ALL" || d.stateId === stateFilter).map((d) => ({ label: d.name, value: d.id }))]} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
                {activeTab === "STATES" ? "Operating States" : activeTab === "DISTRICTS" ? "Operating Districts" : "Delivery Zones"}
                <span className="flex shrink-0 items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                  {activeTab === "STATES" ? filteredStates.length : activeTab === "DISTRICTS" ? filteredDistricts.length : filteredZones.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md">
                    <TableRow className="border-b border-slate-200 hover:bg-transparent">
                      <TableHead className="pl-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Name</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">{activeTab === "STATES" ? "Code" : activeTab === "DISTRICTS" ? "State" : "District & State"}</TableHead>
                      <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Status</TableHead>
                      <TableHead className="pr-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow><TableCell colSpan={4} className="h-48 text-center text-sm font-bold text-slate-400 uppercase tracking-widest">Loading...</TableCell></TableRow>
                    ) : activeTab === "STATES" ? (
                      filteredStates.length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="h-48 text-center text-sm font-bold text-slate-400 uppercase tracking-widest">No states added yet</TableCell></TableRow>
                      ) : filteredStates.map((s, idx) => (
                        <TableRow key={s.id} className={`group border-b border-slate-100 transition-all hover:bg-orange-50/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}>
                          <TableCell className="py-4 pl-6 font-black text-sm text-slate-900">{s.name}</TableCell>
                          <TableCell className="py-4"><span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs font-black text-slate-700">{s.code}</span></TableCell>
                          <TableCell className="py-4"><StatusPill active={s.isActive} /></TableCell>
                          <TableCell className="py-4 pr-6"><ToggleBtn active={s.isActive} onClick={() => handleToggle("states", s.id, s.isActive)} /></TableCell>
                        </TableRow>
                      ))
                    ) : activeTab === "DISTRICTS" ? (
                      filteredDistricts.length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="h-48 text-center text-sm font-bold text-slate-400 uppercase tracking-widest">No districts added yet</TableCell></TableRow>
                      ) : filteredDistricts.map((d, idx) => (
                        <TableRow key={d.id} className={`group border-b border-slate-100 transition-all hover:bg-orange-50/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}>
                          <TableCell className="py-4 pl-6 font-black text-sm text-slate-900">{d.name}</TableCell>
                          <TableCell className="py-4 font-bold text-sm text-slate-600">{d.stateName}</TableCell>
                          <TableCell className="py-4"><StatusPill active={d.isActive} /></TableCell>
                          <TableCell className="py-4 pr-6"><ToggleBtn active={d.isActive} onClick={() => handleToggle("districts", d.id, d.isActive)} /></TableCell>
                        </TableRow>
                      ))
                    ) : filteredZones.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="h-48 text-center text-sm font-bold text-slate-400 uppercase tracking-widest">No zones added yet</TableCell></TableRow>
                    ) : filteredZones.map((z, idx) => (
                      <TableRow key={z.id} className={`group border-b border-slate-100 transition-all hover:bg-orange-50/50 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}>
                        <TableCell className="py-4 pl-6 font-black text-sm text-slate-900">{z.name}</TableCell>
                        <TableCell className="py-4 font-bold text-sm text-slate-600">{z.districtName} · <span className="text-slate-400">{z.stateName}</span></TableCell>
                        <TableCell className="py-4"><StatusPill active={z.isActive} /></TableCell>
                        <TableCell className="py-4 pr-6"><ToggleBtn active={z.isActive} onClick={() => handleToggle("zones", z.id, z.isActive)} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ADD TERRITORY MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 bg-white shadow-2xl overflow-visible animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900">{addLabel}</h3>
                <p className="mt-0.5 text-xs font-bold text-slate-500">Add a new operational area to your hierarchy.</p>
              </div>
              <button type="button" onClick={() => !isSaving && setIsModalOpen(false)} className="group rounded-xl p-2 text-slate-400 transition-all active:scale-90 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {activeTab !== "STATES" && !isStateAdmin && (
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">State</label>
                  <PremiumSelect value={form.stateId} onChange={(val) => setForm({ ...form, stateId: val, districtId: "" })} options={[{ label: "Select State...", value: "" }, ...scopedStates.filter((s) => s.isActive).map((s) => ({ label: s.name, value: s.id }))]} />
                </div>
              )}

              {activeTab === "ZONES" && (
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">District</label>
                  <PremiumSelect value={form.districtId} onChange={(val) => setForm({ ...form, districtId: val })} options={[{ label: "Select District...", value: "" }, ...modalDistricts.map((d) => ({ label: d.name, value: d.id }))]} />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">
                  {activeTab === "STATES" ? "State Name" : activeTab === "DISTRICTS" ? "District Name" : "Zone Name"}
                </label>
                <input required type="text" placeholder={activeTab === "STATES" ? "e.g. Jharkhand" : activeTab === "DISTRICTS" ? "e.g. Dhanbad" : "e.g. Sindri Zone 1"} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
              </div>

              {activeTab === "STATES" && (
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">State Code</label>
                  <input required type="text" maxLength={4} placeholder="e.g. JH" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className={inputClass} />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5 mt-2">
                <button type="button" disabled={isSaving} onClick={() => setIsModalOpen(false)} className="rounded-xl border border-slate-200 bg-white px-6 h-11 text-sm font-bold text-slate-700 transition-all active:scale-95 hover:bg-slate-50 hover:text-orange-600 shadow-sm">Cancel</button>
                <Button type="submit" disabled={isSaving} className="rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:-translate-y-0.5 active:scale-[0.97] transition-all h-11 px-6 font-bold">{isSaving ? "Saving..." : addLabel}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusPill({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border ${active ? "bg-emerald-100 border-emerald-200 text-emerald-700" : "bg-rose-100 border-rose-200 text-rose-700"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-rose-500"}`} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function ToggleBtn({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <Button size="sm" variant="outline" onClick={onClick} className={`rounded-xl font-bold transition-all active:scale-[0.96] ${active ? "border-rose-200 bg-white text-rose-600 hover:bg-rose-50" : "border-emerald-200 bg-white text-emerald-600 hover:bg-emerald-50"}`}>
      <Power className="mr-1.5 h-3.5 w-3.5" /> {active ? "Disable" : "Enable"}
    </Button>
  );
}