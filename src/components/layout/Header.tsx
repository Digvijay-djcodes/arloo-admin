import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, Menu, Package, Search, Store, X } from "lucide-react";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useLive } from "@/context/DataContext";
import { DASHBOARD_ICON, HOME, navFor, PROFILE_ICON } from "@/lib/navigation";
import { byUrgency, orderLink, productName, quantity } from "@/lib/orders";
import { ROLE_LABEL } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const initials = (name: string) => name.split(/\s+/).map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "A";

export default function Header({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const { adminData } = useAuth();
  const { orders, scope } = useLive();
  const [searching, setSearching] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const bell = useRef<HTMLDivElement>(null);
  const waiting = orders.filter((o) => o.status === "PLACED").sort(byUrgency);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearching(true); }
      if (e.key === "Escape") setBellOpen(false);
    };
    const click = (e: MouseEvent) => { if (!bell.current?.contains(e.target as Node)) setBellOpen(false); };
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", click);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("mousedown", click); };
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 flex h-[72px] shrink-0 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-lg sm:px-6 lg:px-8">
        <button type="button" aria-label="Open menu" onClick={onOpenSidebar} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 lg:hidden">
          <Menu size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="hidden text-xs font-semibold text-slate-500 sm:block">Your area</p>
          <p className="truncate text-sm font-black tracking-tight text-slate-900 sm:text-base">{scope?.label || "No area assigned"}</p>
        </div>

        <button type="button" aria-label="Search" onClick={() => setSearching(true)} className="flex h-10 shrink-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-500 hover:border-orange-300 hover:bg-white md:w-64">
          <Search size={16} />
          <span className="hidden flex-1 text-left md:block">Search orders, shops...</span>
          <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-400 md:block">Ctrl K</kbd>
        </button>

        <div className="relative shrink-0" ref={bell}>
          <button
            type="button" aria-label={`${waiting.length} new orders`} aria-expanded={bellOpen} onClick={() => setBellOpen(!bellOpen)}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <Bell size={20} />
            {waiting.length > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-500" />}
          </button>
          {bellOpen && (
            <div className="animate-in absolute right-0 top-12 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <p className="border-b border-slate-100 px-4 py-3 text-sm font-black text-slate-900">
                {waiting.length > 0 ? `${waiting.length} order${waiting.length > 1 ? "s" : ""} to confirm` : "No new orders"}
              </p>
              {waiting.slice(0, 5).map((o) => (
                <Link key={o.path} to={orderLink(o)} onClick={() => setBellOpen(false)} className="block border-b border-slate-100 px-4 py-3 hover:bg-orange-50/60">
                  <span className="block truncate text-sm font-bold text-slate-900">{o.shopName}</span>
                  <span className="block truncate text-xs font-medium text-slate-500">{o.orderNo} · {quantity(o)} {productName(o)}</span>
                </Link>
              ))}
              {waiting.length > 0 && (
                <Link to="/live-orders/shops?view=new" onClick={() => setBellOpen(false)} className="block px-4 py-3 text-center text-sm font-bold text-orange-600 hover:bg-orange-50/60">See all</Link>
              )}
            </div>
          )}
        </div>

        <Link to="/profile" aria-label="My profile" className="flex shrink-0 items-center gap-3 rounded-full p-1 hover:bg-slate-50 xl:pr-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-orange-200 bg-orange-50 text-[13px] font-black text-orange-600">
            {initials(adminData?.employeeName || "")}
          </span>
          <span className="hidden max-w-36 text-left xl:block">
            <span className="block truncate text-sm font-black leading-tight text-slate-900">{adminData?.employeeName}</span>
            <span className="block truncate text-xs font-medium text-slate-500">{adminData && ROLE_LABEL[adminData.role]}</span>
          </span>
        </Link>
      </header>
      {searching && <SearchPanel onClose={() => setSearching(false)} />}
    </>
  );
}

interface Result { key: string; to: string; title: string; hint: string; icon: React.ElementType; extra?: React.ReactNode }

function SearchPanel({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { adminData } = useAuth();
  const { orders, shops } = useLive();
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const q = text.trim().toLowerCase();

  const results: Result[] = !q ? [] : [
    ...orders
      .filter((o) => `${o.orderNo} ${o.shopName} ${o.ownerPhone || ""}`.toLowerCase().includes(q))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5)
      .map((o) => ({ key: o.path, to: orderLink(o), title: o.orderNo, hint: o.shopName, icon: Package, extra: <OrderStatusBadge status={o.status} /> })),
    ...shops
      .filter((s) => `${s.shopName} ${s.ownerName} ${s.ownerPhone} ${s.pincode}`.toLowerCase().includes(q)).slice(0, 5)
      .map((s) => ({ key: s.uid, to: `/shops/${s.uid}`, title: s.shopName, hint: `Shop · ${s.ownerName}`, icon: Store })),
    ...[
      ...(adminData ? [{ path: HOME[adminData.role], label: "Dashboard", icon: DASHBOARD_ICON }] : []),
      ...navFor(adminData?.role), { path: "/profile", label: "My Profile", icon: PROFILE_ICON },
    ].filter((l) => l.label.toLowerCase().includes(q))
      .map((l) => ({ key: l.path, to: l.path, title: l.label, hint: "Page", icon: l.icon })),
  ];
  const open = (r: Result | undefined) => { if (r) { onClose(); navigate(r.to); } };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-in relative w-full max-w-xl overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5">
          <Search size={20} className="shrink-0 text-orange-500" />
          <input
            autoFocus value={text} aria-label="Search" placeholder="Order number, shop, phone or page"
            onChange={(e) => { setText(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter") open(results[at]);
              if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(at + 1, results.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
            }}
            className="h-16 w-full min-w-0 bg-transparent text-base font-semibold text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button type="button" aria-label="Close search" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><X size={20} /></button>
        </div>
        <div className="stylish-scrollbar max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <p className="px-4 py-10 text-center text-sm font-semibold text-slate-400">{q ? "Nothing found in your area" : "Type to search your area"}</p>
          )}
          {results.map((r, i) => (
            <button
              key={r.key} type="button" onMouseEnter={() => setAt(i)} onClick={() => open(r)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left", i === at && "bg-orange-50")}
            >
              <r.icon size={18} className="shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-slate-900">{r.title}</span>
                <span className="block truncate text-xs font-medium text-slate-500">{r.hint}</span>
              </span>
              {r.extra}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
