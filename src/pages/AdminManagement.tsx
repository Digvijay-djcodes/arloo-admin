import { useEffect, useState } from "react";
import {
  Shield, UserPlus, User, Mail, MapPin, Lock, BadgeCheck,
  ShieldOff, ShieldCheck, Eye, EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  subscribeToAdmins, createAdmin, setAdminActive,
} from "@/services/admins.service";
import type { AdminRecord } from "@/services/admins.service";

const inputClass =
  "w-full h-11 pl-10 pr-4 border border-slate-300 rounded-xl text-sm font-medium " +
  "focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all";

export default function AdminManagement() {
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [employeeId, setEmployeeId] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [email, setEmail] = useState("");
  const [zone, setZone] = useState("");
  const [password, setPassword] = useState("");

  const currentAdminName =
    sessionStorage.getItem("currentAdminName") || "Unknown Admin";

  useEffect(() => {
    const unsubscribe = subscribeToAdmins((list) => {
      setAdmins(
        [...list].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      );
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const resetForm = () => {
    setEmployeeId(""); setEmployeeName(""); setEmail("");
    setZone(""); setPassword(""); setShowPassword(false);
  };

  const handleCreate = async () => {
    if (!employeeId.trim() || !employeeName.trim() || !email.trim() || !password) {
      toast.error("Fill in Employee ID, Name, Email and Password");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setSaving(true);
    try {
      await createAdmin({
        employeeId: employeeId.trim(),
        employeeName: employeeName.trim(),
        email: email.trim(),
        zone: zone.trim(),
        password,
        createdBy: currentAdminName,
      });
      toast.success(`Admin "${employeeName.trim()}" created — they can log in now`);
      resetForm();
      setDialogOpen(false);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to create admin";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = (admin: AdminRecord) => {
    const action = admin.isActive ? "deactivated" : "reactivated";
    const promise = setAdminActive(admin.uid, !admin.isActive);
    toast.promise(promise, {
      loading: "Updating…",
      success: `${admin.employeeName} ${action}`,
      error: "Update failed",
    });
  };

  const activeCount = admins.filter((a) => a.isActive).length;

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">
              Admin Management
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-500">
              {activeCount} active admin{activeCount === 1 ? "" : "s"} · deactivated admins cannot log in
            </p>
          </div>

          <Button
            onClick={() => setDialogOpen(true)}
            className="rounded-xl bg-orange-500 text-white shadow-md hover:bg-orange-600 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-out h-11 px-6 font-bold"
          >
            <UserPlus className="mr-2 h-[18px] w-[18px]" /> Add Admin
          </Button>
        </div>

        <Card className="rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
            <CardTitle className="flex items-center gap-3 text-xl font-black text-slate-900">
              <Shield size={20} className="text-orange-500" />
              Admin Accounts
              <span className="flex shrink-0 items-center justify-center px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                {admins.length}
              </span>
            </CardTitle>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80">
                  <TableRow className="border-b border-slate-200 hover:bg-transparent">
                    <TableHead className="pl-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Employee ID</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Name</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Email</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Zone</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Status</TableHead>
                    <TableHead className="pr-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading || admins.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-48 text-center">
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">
                          {loading ? "Loading…" : "No admins yet — add the first one"}
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    admins.map((admin, idx) => (
                      <TableRow
                        key={admin.uid}
                        className={`border-b border-slate-100 ${idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"}`}
                      >
                        <TableCell className="py-4 pl-6 font-black text-[14px] text-slate-900">
                          {admin.employeeId}
                        </TableCell>
                        <TableCell className="py-4 font-bold text-slate-700">{admin.employeeName}</TableCell>
                        <TableCell className="py-4 font-medium text-slate-500">{admin.email}</TableCell>
                        <TableCell className="py-4 font-medium text-slate-500">{admin.zone || "—"}</TableCell>
                        <TableCell className="py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest ${
                              admin.isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${admin.isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
                            {admin.isActive ? "Active" : "Inactive"}
                          </span>
                        </TableCell>
                        <TableCell className="py-4 pr-6">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleActive(admin)}
                            className={`rounded-xl font-bold transition-all active:scale-95 ${
                              admin.isActive
                                ? "border-rose-200 text-rose-600 hover:bg-rose-50"
                                : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                            }`}
                          >
                            {admin.isActive
                              ? (<><ShieldOff className="mr-1.5 h-4 w-4" /> Deactivate</>)
                              : (<><ShieldCheck className="mr-1.5 h-4 w-4" /> Activate</>)}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Add Admin Dialog ── */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!saving) setDialogOpen(open); }}>
        <DialogContent className="sm:max-w-[480px] bg-white border border-slate-200/80 shadow-2xl rounded-[24px] p-6 sm:p-8 font-sans">
          <DialogHeader className="mb-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 border border-orange-100 shadow-sm">
                <UserPlus size={20} strokeWidth={2.5} />
              </div>
              <div>
                <DialogTitle className="text-xl font-black tracking-tight text-slate-900">
                  Add Admin
                </DialogTitle>
                <p className="text-[13px] font-bold text-slate-400 mt-0.5">
                  Creates the login account and admin record
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4">
            <div className="relative">
              <BadgeCheck size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text" value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="Employee ID (e.g. ARLO-EMP-002)"
                className={inputClass}
              />
            </div>

            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text" value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                placeholder="Full name"
                className={inputClass}
              />
            </div>

            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email" value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (used to sign in)"
                className={inputClass}
              />
            </div>

            <div className="relative">
              <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text" value={zone}
                onChange={(e) => setZone(e.target.value)}
                placeholder="Zone (optional, e.g. Warangal)"
                className={inputClass}
              />
            </div>

            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                className={inputClass + " pr-11"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="pt-6 flex justify-end gap-3">
            <button
              onClick={() => { if (!saving) { resetForm(); setDialogOpen(false); } }}
              className="flex-1 h-12 border border-slate-200 text-slate-600 font-black rounded-xl transition-all duration-300 ease-out hover:bg-slate-50 hover:shadow-md active:scale-[0.97] text-[14px] shadow-sm"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={saving}
              className="flex-1 h-12 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-black rounded-xl shadow-md transition-all duration-300 ease-out text-[14px] hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {saving ? "Creating…" : "Create Admin"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
