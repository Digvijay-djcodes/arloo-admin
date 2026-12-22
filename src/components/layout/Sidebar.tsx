import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { LogOut, X } from "lucide-react";
import arloLogo from "@/assets/arlo_icon.png";
import { useAuth } from "@/context/AuthContext";
import { useLive } from "@/context/DataContext";
import { auth } from "@/lib/firebase";
import { fleetCases } from "@/lib/fleet";
import { DASHBOARD_ICON, HOME, navFor, SECTIONS } from "@/lib/navigation";
import { ROLE_LABEL } from "@/lib/permissions";
import { cn } from "@/lib/utils";

function Item({ to, label, icon: Icon, badge, onClick }: {
  to: string; label: string; icon: React.ElementType; badge?: number; onClick: () => void;
}) {
  return (
    <NavLink
      to={to} onClick={onClick}
      className={({ isActive }) => cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange-500",
        isActive ? "bg-orange-50 text-orange-600 ring-1 ring-orange-500/20" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900",
      )}
    >
      <Icon size={19} className="shrink-0" />
      <span className="truncate">{label}</span>
      {Boolean(badge) && (
        <span className="ml-auto flex h-[22px] min-w-[22px] items-center justify-center rounded-lg bg-rose-500 px-1.5 text-[11px] font-black text-white tabular-nums">
          {badge}
        </span>
      )}
    </NavLink>
  );
}

export default function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { adminData } = useAuth();
  const { orders, shops, scope, partners, drivers, vehicles } = useLive();
  const links = navFor(adminData?.role);
  const badges: Record<string, number> = {
    "/live-orders/shops": orders.filter((o) => o.status === "PLACED").length,
    "/shop-kyc": shops.filter((s) => s.kyc?.status === "PENDING_REVIEW").length,
    "/driver-kyc": fleetCases(partners, drivers, vehicles).filter((c) => c.status === "PENDING_REVIEW").length,
  };

  const logOut = async () => {
    await signOut(auth);
    sessionStorage.clear();
    navigate("/login");
  };

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-[70] flex h-screen w-[250px] shrink-0 flex-col border-r border-slate-200/80 bg-white transition-transform duration-300 lg:static lg:visible lg:translate-x-0",
        isOpen ? "translate-x-0 shadow-2xl" : "invisible -translate-x-full",
      )}>
        <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-slate-100 px-5">
          <div className="flex items-center gap-3">
            <img src={arloLogo} alt="" className="h-7 w-auto shrink-0 object-contain" />
            <p className="text-xl font-black tracking-tighter text-slate-900">ARLOO <span className="font-bold text-slate-300">ADMIN</span></p>
          </div>
          <button type="button" aria-label="Close menu" onClick={onClose} className="rounded-full bg-slate-50 p-2 text-slate-400 hover:text-slate-900 lg:hidden">
            <X size={18} />
          </button>
        </div>

        <nav className="stylish-scrollbar flex-1 overflow-y-auto px-3 py-5">
          <div className="mb-4 rounded-2xl border border-orange-100 bg-orange-50/60 px-4 py-3">
            <p className="text-xs font-black text-orange-600">{adminData ? ROLE_LABEL[adminData.role] : ""}</p>
            <p className="mt-0.5 text-xs font-semibold text-slate-500">{scope?.label || "No area assigned"}</p>
          </div>
          {adminData && <Item to={HOME[adminData.role]} label="Dashboard" icon={DASHBOARD_ICON} onClick={onClose} />}
          {SECTIONS.map((section) => {
            const items = links.filter((l) => l.section === section);
            return items.length > 0 && (
              <div key={section} className="mt-5 space-y-1">
                <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">{section}</p>
                {items.map((l) => <Item key={l.path} to={l.path} label={l.label} icon={l.icon} badge={badges[l.path]} onClick={onClose} />)}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button type="button" onClick={logOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600">
            <LogOut size={19} /> Log out
          </button>
        </div>
      </aside>
    </>
  );
}
