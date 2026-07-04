import { useState, useEffect } from "react";
import { collection, getDocs } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext"; 
import { db } from "@/lib/firebase";
import { 
  User, Mail, Phone, Briefcase, MapPin, 
  KeyRound, BadgeCheck, Building2, Clock, Loader2, Calendar 
} from "lucide-react";

type FirestoreTimestamp = { toDate: () => Date } | Date | string | number | null;

//FIXED: Safe interface prevents any TypeScript property errors
interface AdminData {
  employeeName?: string;
  email?: string;
  employeeId?: string;
  role?: string;
  zoneId?: string;
  isActive?: boolean;
  createdAt?: FirestoreTimestamp;
  phone?: string;
  [key: string]: unknown;
}

export default function Profile() {
  const { user, loading: authLoading } = useAuth();
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchAdminProfile = async () => {
      if (authLoading) return;
      
      const sessionEmail = String(user?.email || "").toLowerCase().trim();
      
      if (!sessionEmail) {
        setErrorMsg("No authenticated user found in session.");
        setLoading(false);
        return;
      }

      try {
        const adminsRef = collection(db, "admins");
        const snapshot = await getDocs(adminsRef);

        let foundData: AdminData | null = null;
        
        //FIXED: Client-side mapping bypasses strict case-sensitivity issues
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.email && String(data.email).toLowerCase().trim() === sessionEmail) {
            foundData = data as AdminData;
          }
        });

        if (foundData) {
          setAdminData(foundData);
        } else {
          setErrorMsg(`Database record not found for email: ${sessionEmail}`);
        }
      } catch (error) {
        console.error("Error fetching admin profile:", error);
        setErrorMsg("Failed to connect to the database.");
      } finally {
        setLoading(false);
      }
    };

    fetchAdminProfile();
  }, [user, authLoading]);

  const getInitials = (name?: string) => {
    if (!name) return "AD";
    return String(name).split(" ").map((n) => n[0]).join("").toUpperCase().substring(0, 2);
  };

  const formatRole = (r?: string) => {
    if (!r) return "Admin";
    return String(r).replace("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  };

  const formatCreatedAt = (date: any) => {
    if (!date) return "N/A";
    try {
      if (typeof date.toDate === 'function') {
        return date.toDate().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      }
      return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return String(date);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 text-orange-500 animate-spin" />
        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading Profile...</p>
      </div>
    );
  }

  if (errorMsg || !adminData) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex flex-col items-center justify-center gap-4">
        <p className="text-sm font-medium text-rose-500">{errorMsg}</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 bg-white border border-slate-200 rounded-lg shadow-sm text-sm font-bold text-slate-600 hover:bg-slate-50">
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFB] -m-6 p-6 lg:p-8 font-sans">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">My Profile</h1>
            <p className="text-sm font-medium text-slate-500 mt-1">View your operational account and system details.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 lg:gap-8">
          <div className="xl:col-span-4 space-y-6">
            <div className="group bg-white border border-slate-200/80 rounded-[24px] shadow-sm overflow-hidden relative transition-all duration-300 hover:shadow-md">
              <div className="h-24 bg-gradient-to-r from-orange-100 to-orange-50 border-b border-orange-200/50" />
              <div className="px-6 pb-6 sm:px-8 sm:pb-8 relative">
                <div className="absolute -top-12 left-6 sm:left-8">
                  <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-1 shadow-lg shadow-orange-500/20">
                    <div className="h-full w-full rounded-[14px] border-2 border-white/20 flex items-center justify-center bg-orange-500 text-white text-3xl font-black transition-transform duration-500 group-hover:scale-110">
                      {getInitials(adminData.employeeName)}
                    </div>
                  </div>
                </div>
                <div className="absolute top-4 right-6 sm:right-8">
                  <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest shadow-sm ${adminData.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${adminData.isActive ? "bg-emerald-500 animate-pulse" : "bg-rose-500"}`} /> 
                    {adminData.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="pt-16">
                  <h2 className="text-xl font-black text-slate-900 group-hover:text-orange-600 transition-colors">{adminData.employeeName}</h2>
                  <p className="text-sm font-bold text-slate-400 uppercase tracking-wider mt-0.5 flex items-center gap-1.5">
                    <BadgeCheck size={14} className="text-orange-500" /> {formatRole(adminData.role)}
                  </p>
                </div>
                <div className="mt-8 space-y-4">
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600 bg-slate-50 px-4 py-3 rounded-xl border border-slate-100">
                    <MapPin size={16} className="text-slate-400 shrink-0" />
                    <span className="truncate">{adminData.zoneId || "Unassigned Zone"}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600 bg-slate-50 px-4 py-3 rounded-xl border border-slate-100">
                    <Building2 size={16} className="text-slate-400 shrink-0" />
                    <span>ARLO Operations HQ</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-6 sm:p-8">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-4">Session Details</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-500 border border-indigo-100">
                    <Clock size={14} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">Login Time</p>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">Today at {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-500 border border-emerald-100">
                    <Calendar size={14} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800">Account Created</p>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">{formatCreatedAt(adminData.createdAt)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="xl:col-span-8 space-y-6 lg:space-y-8">
            <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-6 sm:p-8">
              <div className="flex items-center gap-3 mb-8">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-500 border border-orange-100">
                  <User size={18} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Personal Information</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Full Name</label>
                  <div className="relative">
                    <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="text" readOnly value={adminData.employeeName || ""} className="w-full h-11 border border-slate-200 rounded-xl pl-10 pr-4 text-sm font-semibold text-slate-700 bg-slate-50/50 outline-none" />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Employee ID</label>
                  <div className="relative">
                    <Briefcase size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="text" readOnly value={adminData.employeeId || ""} className="w-full h-11 border border-slate-200 rounded-xl pl-10 pr-4 text-sm font-semibold text-slate-700 bg-slate-50/50 outline-none" />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Email Address</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="email" readOnly value={adminData.email || ""} className="w-full h-11 border border-slate-200 rounded-xl pl-10 pr-4 text-sm font-semibold text-slate-700 bg-slate-50/50 outline-none" />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Phone Number</label>
                  <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="tel" readOnly value={adminData.phone || "-"} className="w-full h-11 border border-slate-200 rounded-xl pl-10 pr-4 text-sm font-semibold text-slate-700 bg-slate-50/50 outline-none" />
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-white border border-slate-200/80 rounded-[24px] shadow-sm p-6 sm:p-8">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-500 border border-rose-100">
                    <KeyRound size={18} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">Security Details</h3>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl border border-slate-200 bg-slate-50/50">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Account Password</h4>
                  <p className="text-xs font-medium text-slate-500 mt-1 max-w-[280px]">
                    To modify your password, please contact the Master Administrator.
                  </p>
                </div>
                <button disabled className="px-5 py-2.5 bg-white border border-slate-200 text-slate-400 font-bold rounded-xl shadow-sm cursor-not-allowed text-sm w-full sm:w-auto">
                  Change Password
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}