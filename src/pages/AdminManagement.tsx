import React, { useState, useEffect, useRef } from "react";
import { db } from "@/lib/firebase";
import { initializeApp, deleteApp, getApp, getApps } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import { collection, getDocs, doc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import {
  ShieldCheck,
  Crown,
  UserCheck,
  UserMinus,
  Search,
  Plus,
  Key,
  Copy,
  Power,
  ChevronDown,
  Check,
  X,
  Info,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// --- Schema matching your Firestore 'admins' collection ---
interface AdminUser {
  id: string; // Firebase Auth UID
  employeeName: string;
  employeeId: string;
  email: string;
  phone: string;
  role: "SUPER_ADMIN" | "ZONE_ADMIN" | "DISTRICT_ADMIN";
  zoneId: string;
  districtId: string;
  isActive: boolean;
  createdBy?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  createdAt?: any;
}

// --- Cryptographically Secure 8-Character Password Generator ---
const generateRandomPassword = (length = 8): string => {
  const charset = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (val) => charset[val % charset.length]).join("");
};

// --- Safe Time Parser for Mixed Firestore Timestamp & Legacy String Entries ---
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getSortableTime = (dateVal: any): number => {
  if (!dateVal) return 0;
  if (typeof dateVal.toMillis === "function") return dateVal.toMillis();
  if (dateVal.seconds) return dateVal.seconds * 1000;
  if (typeof dateVal === "string") {
    const parsed = new Date(dateVal).getTime();
    return isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

// --- THEME COMPONENTS (Matched to TodayTransactions & RestaurantLiveOrders) ---
interface StatCardProps {
  label: string;
  value: string;
  subtext?: string;
  icon: React.ElementType;
  tone: "orange" | "blue" | "green" | "red";
}

const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  red: { cardBg: "bg-rose-100/70", border: "border-rose-200", iconBg: "bg-rose-500", iconText: "text-white" },
};

function StatCard({ label, value, subtext, icon: Icon, tone }: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <div
      className={`group flex h-full items-start justify-between rounded-[24px] border ${styles.border} ${styles.cardBg} p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg`}
    >
      <div>
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 mb-1">{label}</p>
        <p className="text-2xl font-black tracking-tight text-slate-900 transition-transform duration-300 group-hover:scale-105 origin-left">
          {value}
        </p>
        {subtext && <p className="mt-1 text-xs font-medium text-slate-500">{subtext}</p>}
      </div>
      <div
        className={`self-center flex-shrink-0 rounded-xl ${styles.iconBg} p-3 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}
      >
        <Icon className={`h-5 w-5 ${styles.iconText}`} />
      </div>
    </div>
  );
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
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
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
          isOpen
            ? "border-orange-400 bg-white shadow-sm"
            : "border-slate-200 text-slate-700 hover:bg-slate-50 hover:shadow-sm"
        }`}
      >
        <span className="truncate font-bold text-slate-700">{selectedLabel}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${
            isOpen ? "rotate-180 text-orange-500 scale-110" : ""
          }`}
        />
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

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export default function AdminManagement() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserUid, setCurrentUserUid] = useState<string | null>(() => getAuth().currentUser?.uid || null);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newCredentials, setNewCredentials] = useState<{ email: string; password: string } | null>(null);

  const [formData, setFormData] = useState({
    employeeName: "",
    employeeId: "",
    email: "",
    phone: "",
    role: "DISTRICT_ADMIN" as AdminUser["role"],
  });

  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUserUid(user?.uid || null);
    });
    return () => unsubscribe();
  }, []);

  const fetchAdmins = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "admins"));
      const adminList = querySnapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      })) as AdminUser[];
      setAdmins(adminList);
    } catch (error) {
      toast.error("Failed to load administrators.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, roleFilter]);

  const resetForm = () => {
    setFormData({
      employeeName: "",
      employeeId: "",
      email: "",
      phone: "",
      role: "DISTRICT_ADMIN",
    });
  };

  const handleCloseCreateModal = () => {
    if (isCreating) return;
    setIsCreateModalOpen(false);
    resetForm();
  };

  // --- Core Provisioning Logic via Isolated Secondary App ---
  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanName = formData.employeeName.trim();
    const cleanEmployeeId = formData.employeeId.trim();
    const cleanEmail = formData.email.trim();
    const cleanPhone = formData.phone.trim();

    const duplicateEmpId = admins.some(
      (a) => (a.employeeId || "").trim().toLowerCase() === cleanEmployeeId.toLowerCase()
    );
    if (duplicateEmpId) {
      toast.error(`Employee ID "${cleanEmployeeId}" is already assigned.`);
      return;
    }

    setIsCreating(true);

    const generatedPassword = generateRandomPassword(8);
    const ghostAppName = `GhostApp-${Date.now()}`;
    const secondaryApp = initializeApp(getApp().options, ghostAppName);
    const secondaryAuth = getAuth(secondaryApp);

    try {
      const userCredential = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, generatedPassword);
      const newUid = userCredential.user.uid;

      // Destroy secondary instance immediately so primary Super Admin session stays untouched
      await signOut(secondaryAuth);
      await deleteApp(secondaryApp);

      const mainAuth = getAuth();
      const creatorEmail = mainAuth.currentUser?.email || "System";

      const newAdminData = {
        employeeName: cleanName,
        employeeId: cleanEmployeeId,
        email: cleanEmail,
        phone: cleanPhone,
        role: formData.role,
        zoneId: "",
        districtId: "",
        isActive: true,
        createdBy: creatorEmail,
        createdAt: serverTimestamp(),
      };

      await setDoc(doc(db, "admins", newUid), newAdminData);

      toast.success("Admin provisioned successfully!");
      setIsCreateModalOpen(false);
      setNewCredentials({ email: cleanEmail, password: generatedPassword });
      resetForm();
      fetchAdmins();
    } catch (error: any) {
      if (getApps().some((existingApp) => existingApp.name === ghostAppName)) {
        await deleteApp(secondaryApp);
      }
      toast.error(error.message || "Failed to create admin account.");
    } finally {
      setIsCreating(false);
    }
  };

  // --- Suspend / Restore Access ---
  const toggleSuspendAdmin = async (adminId: string, currentStatus: boolean) => {
    const activeUid = currentUserUid || getAuth().currentUser?.uid;
    if (adminId === activeUid) {
      toast.error("You cannot suspend your own active account.");
      return;
    }

    try {
      const adminRef = doc(db, "admins", adminId);
      await updateDoc(adminRef, { isActive: !currentStatus });
      toast.success(currentStatus ? "Admin access suspended." : "Admin access restored.");
      setAdmins((prev) => prev.map((a) => (a.id === adminId ? { ...a, isActive: !currentStatus } : a)));
    } catch (error) {
      toast.error("Failed to update admin status.");
    }
  };

  const copyCredentials = () => {
    if (newCredentials) {
      navigator.clipboard.writeText(`Email: ${newCredentials.email}\nPassword: ${newCredentials.password}`);
      toast.success("Credentials copied to clipboard!");
    }
  };

  // Search, Filter & Sort
  const filteredAdmins = admins
    .filter((admin) => {
      const query = search.toLowerCase().trim();
      const matchesSearch =
        (admin.employeeName || "").toLowerCase().includes(query) ||
        (admin.email || "").toLowerCase().includes(query) ||
        (admin.employeeId || "").toLowerCase().includes(query) ||
        (admin.phone || "").includes(query);
      const matchesRole = roleFilter === "ALL" ? true : admin.role === roleFilter;
      return matchesSearch && matchesRole;
    })
    .sort((a, b) => getSortableTime(b.createdAt) - getSortableTime(a.createdAt));

  const totalPages = Math.ceil(filteredAdmins.length / itemsPerPage);
  const paginatedAdmins = filteredAdmins.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // KPI Metrics
  const superAdminsCount = admins.filter((a) => a.role === "SUPER_ADMIN").length;
  const activeAdminsCount = admins.filter((a) => a.isActive).length;
  const suspendedCount = admins.filter((a) => !a.isActive).length;

  const hasAnyFilterActive = search !== "" || roleFilter !== "ALL";
  const clearAllFilters = () => {
    setSearch("");
    setRoleFilter("ALL");
  };

  const filterRoleOptions = [
    { label: "All Roles", value: "ALL" },
    { label: "Super Admin", value: "SUPER_ADMIN" },
    { label: "Zone Admin", value: "ZONE_ADMIN" },
    { label: "District Admin", value: "DISTRICT_ADMIN" },
  ];

  const createRoleOptions = [
    { label: "District Admin", value: "DISTRICT_ADMIN" },
    { label: "Zone Admin", value: "ZONE_ADMIN" },
    { label: "Super Admin", value: "SUPER_ADMIN" },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6 lg:space-y-8">
        
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">Admin Directory</h2>
            <p className="mt-1 text-sm font-medium text-slate-500">Manage personnel, roles, and system access.</p>
          </div>
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="group w-full sm:w-auto rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold"
          >
            <Plus className="mr-2 h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-90" /> Create Admin
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Personnel" value={String(admins.length)} subtext="Registered admin accounts" icon={ShieldCheck} tone="blue" />
          <StatCard label="Super Admins" value={String(superAdminsCount)} subtext="Global system access" icon={Crown} tone="orange" />
          <StatCard label="Active Access" value={String(activeAdminsCount)} subtext="Currently enabled" icon={UserCheck} tone="green" />
          <StatCard label="Suspended" value={String(suspendedCount)} subtext="Revoked access" icon={UserMinus} tone="red" />
        </div>

        {/* Search & Filter Card */}
        <div className="relative z-20">
          <Card className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-visible">
            <CardContent className="p-5 overflow-visible flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 group-focus-within:text-orange-500 transition-colors duration-300" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, email, phone, or ID..."
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div className="flex w-full sm:w-auto items-center gap-3">
                {hasAnyFilterActive && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="group flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-5 text-sm font-bold text-rose-600 transition-all duration-300 ease-out active:scale-[0.96] hover:bg-rose-100 hover:shadow-sm"
                  >
                    <X className="h-4 w-4 shrink-0 stroke-[3px] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-90" />{" "}
                    Clear
                  </button>
                )}
                <div className="w-full sm:w-[220px]">
                  <PremiumSelect value={roleFilter} onChange={setRoleFilter} options={filterRoleOptions} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Directory Table Card */}
        <div className="relative z-0">
          <Card className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-hidden transition-shadow hover:shadow-md duration-300">
            <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
                  Personnel Ledger
                  <span className="flex shrink-0 items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                    {filteredAdmins.length}
                  </span>
                </CardTitle>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-slate-50/80 backdrop-blur-md">
                    <TableRow className="border-b border-slate-200 hover:bg-transparent">
                      <TableHead className="pl-6 py-4 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">
                        Personnel
                      </TableHead>
                      <TableHead className="py-4 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">
                        Role
                      </TableHead>
                      <TableHead className="py-4 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">
                        Assignment
                      </TableHead>
                      <TableHead className="py-4 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">
                        Contact
                      </TableHead>
                      <TableHead className="py-4 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">
                        Status
                      </TableHead>
                      <TableHead className="pr-6 py-4 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading || paginatedAdmins.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-64 text-center">
                          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">
                            {loading ? "Loading directory..." : "No personnel found"}
                          </p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedAdmins.map((admin, idx) => {
                        const isSelf = admin.id === currentUserUid;
                        const isGlobal = admin.role === "SUPER_ADMIN";

                        return (
                          <TableRow
                            key={admin.id}
                            className={`group border-b border-slate-100 transition-all duration-200 active:bg-orange-100/50 hover:bg-orange-50/50 ${
                              idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"
                            }`}
                          >
                            <TableCell className="py-4 pl-6">
                              <div className="flex flex-col">
                                <span className="font-black text-[14px] text-slate-900 group-hover:text-orange-600 transition-colors">
                                  {admin.employeeName}
                                </span>
                                <span className="text-[11px] font-bold text-slate-400">ID: {admin.employeeId}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-4">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border ${
                                  admin.role === "SUPER_ADMIN"
                                    ? "bg-orange-100 border-orange-200 text-orange-700"
                                    : admin.role === "ZONE_ADMIN"
                                    ? "bg-blue-100 border-blue-200 text-blue-700"
                                    : "bg-slate-100 border-slate-200 text-slate-700"
                                }`}
                              >
                                {admin.role.replace("_", " ")}
                              </span>
                            </TableCell>
                            <TableCell className="py-4">
                              {isGlobal ? (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-slate-200 bg-slate-100 text-slate-700">
                                  Global
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border border-amber-200 bg-amber-50 text-amber-700">
                                  {admin.zoneId || admin.districtId || "Unassigned"}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="py-4">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[13px] font-bold text-slate-700">{admin.email}</span>
                                <span className="text-[12px] font-bold text-slate-500">
                                  <Phone size={10} className="inline mr-1 text-slate-400" />
                                  {admin.phone}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest border ${
                                  admin.isActive
                                    ? "bg-emerald-100 border-emerald-200 text-emerald-700"
                                    : "bg-rose-100 border-rose-200 text-rose-700"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    admin.isActive ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                                  }`}
                                />
                                {admin.isActive ? "Active" : "Suspended"}
                              </span>
                            </TableCell>
                            <TableCell className="py-4 pr-6">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isSelf}
                                onClick={() => toggleSuspendAdmin(admin.id, admin.isActive)}
                                className={`rounded-xl font-bold transition-all duration-300 ease-out active:scale-[0.96] ${
                                  isSelf
                                    ? "border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed"
                                    : admin.isActive
                                    ? "border-rose-200 bg-white text-rose-600 hover:bg-rose-50 hover:shadow-sm"
                                    : "border-emerald-200 bg-white text-emerald-600 hover:bg-emerald-50 hover:shadow-sm"
                                }`}
                              >
                                <Power className="mr-1.5 h-4 w-4" />
                                {isSelf ? "Current Session" : admin.isActive ? "Suspend" : "Restore"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination Footer (Matched to TodayTransactions & RestaurantLiveOrders) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 bg-white px-6 py-4 rounded-b-[24px]">
                <p className="text-sm font-bold text-slate-500 text-center sm:text-left">
                  {filteredAdmins.length === 0
                    ? "Showing 0 admins"
                    : `Showing ${(currentPage - 1) * itemsPerPage + 1} - ${Math.min(
                        currentPage * itemsPerPage,
                        filteredAdmins.length
                      )} of ${filteredAdmins.length}`}
                </p>
                <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                    className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 disabled:opacity-40 shadow-sm"
                  >
                    Prev
                  </button>
                  <div className="flex items-center gap-1 px-1 overflow-x-auto stylish-scrollbar">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1))
                      .map((page, index, array) => (
                        <React.Fragment key={page}>
                          {index > 0 && page - array[index - 1] > 1 && (
                            <span className="px-2 text-slate-300 font-bold">...</span>
                          )}
                          <button
                            type="button"
                            onClick={() => setCurrentPage(page)}
                            className={`flex h-10 min-w-[40px] items-center justify-center rounded-xl text-sm font-black transition-all duration-300 ease-out active:scale-90 ${
                              currentPage === page
                                ? "bg-orange-500 text-white shadow-md shadow-orange-500/20 scale-105"
                                : "text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {page}
                          </button>
                        </React.Fragment>
                      ))}
                  </div>
                  <button
                    type="button"
                    disabled={currentPage === totalPages || totalPages === 0}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    className="flex-1 sm:flex-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 disabled:opacity-40 shadow-sm"
                  >
                    Next
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* --- CREATE ADMIN MODAL --- */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-[24px] border border-slate-200/80 bg-white shadow-2xl overflow-visible animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h3 className="text-xl font-black tracking-tight text-slate-900">Create Admin</h3>
                <p className="mt-0.5 text-xs font-bold text-slate-500">
                  Generate credentials and assign role permissions.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseCreateModal}
                disabled={isCreating}
                className="group rounded-xl p-2 text-slate-400 transition-all duration-300 ease-out active:scale-90 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X className="h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateAdmin} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">
                    Full Name
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Rahul Sharma"
                    value={formData.employeeName}
                    onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">
                    Employee ID
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. EMP-104"
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">
                    Email Address
                  </label>
                  <input
                    required
                    type="email"
                    placeholder="admin@arloo.in"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">
                    Phone Number
                  </label>
                  <input
                    required
                    type="tel"
                    placeholder="+91 9876543210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm font-bold text-slate-800 outline-none transition-all duration-300 placeholder:font-medium placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:shadow-md focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              {/* Role Assignment */}
              <div className="space-y-2.5">
                <label className="block px-1 text-[11px] font-black uppercase tracking-widest text-slate-400">
                  Role Assignment
                </label>
                <PremiumSelect
                  value={formData.role}
                  onChange={(val) => setFormData({ ...formData, role: val as AdminUser["role"] })}
                  options={createRoleOptions}
                />

                {formData.role !== "SUPER_ADMIN" && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-orange-200/80 bg-orange-50/70 px-3.5 py-3 text-xs font-bold text-orange-800 animate-in fade-in duration-200">
                    <Info className="h-4 w-4 shrink-0 text-orange-500 mt-0.5" />
                    <span>
                      {formData.role === "ZONE_ADMIN" ? "Zone" : "District"} assignment will be enabled once the Zones
                      &amp; Districts module is set up. This account will be saved as{" "}
                      <span className="font-black underline decoration-orange-400">Unassigned</span> for now.
                    </span>
                  </div>
                )}
              </div>

              {/* Modal Footer Buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5 mt-2">
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={handleCloseCreateModal}
                  className="rounded-xl border border-slate-200 bg-white px-6 h-11 text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 disabled:opacity-40 shadow-sm"
                >
                  Cancel
                </button>
                <Button
                  type="submit"
                  disabled={isCreating}
                  className="group rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {isCreating ? "Creating..." : "Create Admin"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- CREDENTIALS REVEAL MODAL --- */}
      {newCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-[24px] border border-slate-200/80 border-t-8 border-t-emerald-500 bg-white p-8 text-center shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 mb-4">
              <Key className="h-8 w-8 text-emerald-600" />
            </div>
            <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 mb-2">Account Created!</h3>
            <p className="text-sm font-medium text-slate-500 mb-6">
              Securely copy and share these credentials. The password will not be shown again.
            </p>

            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 mb-6 text-left space-y-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Email / Login ID</p>
                <p className="text-sm font-bold text-slate-900 font-mono">{newCredentials.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                  Generated Password
                </p>
                <p className="text-lg font-black text-emerald-600 font-mono tracking-widest">
                  {newCredentials.password}
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                onClick={copyCredentials}
                className="group flex-1 rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 font-bold"
              >
                <Copy className="mr-2 h-4 w-4 transition-transform duration-300 group-hover:scale-110" /> Copy Details
              </Button>
              <button
                type="button"
                onClick={() => setNewCredentials(null)}
                className="flex-1 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 transition-all duration-300 ease-out active:scale-95 hover:bg-slate-50 hover:text-orange-600 h-11 shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}