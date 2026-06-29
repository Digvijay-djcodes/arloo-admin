import { useState, useEffect, useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { navigation } from "@/constants/navigation";
import { Settings, LogOut, X } from "lucide-react"; 
import { toast } from "sonner";
import { subscribeToOrders } from "@/services/orders.service";

// Import your custom logo
import arloLogo from "@/assets/arlo_icon.png";

export default function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [unseenCount, setUnseenCount] = useState(0);
  const prevOrdersRef = useRef<any[]>([]);
  const initialLoadRef = useRef(true);

  // 1. Clear badge when the Admin actually visits the Live Orders page
  useEffect(() => {
    if (location.pathname === "/live-orders") {
      localStorage.setItem("lastViewedLiveOrders", Date.now().toString());
      setUnseenCount(0); 
    }
  }, [location.pathname]);

  // 2. Real-Time Order Listener
  useEffect(() => {
    const unsubscribe = subscribeToOrders((firebaseOrders: any) => {
      const orders = firebaseOrders || [];
      const lastViewed = parseInt(localStorage.getItem("lastViewedLiveOrders") || "0", 10);

      // Filter: Only count "PLACED" orders that are newer than our last viewed timestamp
      const newPlacedOrders = orders.filter((o: any) => 
        o.status === "PLACED" && (o.createdAt || 0) > lastViewed
      );

      // Update sidebar badge count
      if (location.pathname !== "/live-orders") {
        setUnseenCount(newPlacedOrders.length);
      } else {
        localStorage.setItem("lastViewedLiveOrders", Date.now().toString());
        setUnseenCount(0);
      }

      // 3. Trigger Popup Alert for BRAND NEW orders coming in live
      if (!initialLoadRef.current) {
        const prevIds = new Set(prevOrdersRef.current.map((o: any) => o.id));
        const brandNewOrders = orders.filter((o: any) => !prevIds.has(o.id) && o.status === "PLACED");

        brandNewOrders.forEach((newOrder: any) => {
          // Show the Sonner Toast Popup
          toast.success(`🚨 New Order: ${newOrder.orderNo}`, {
            description: `${newOrder.shopName} just placed a new order!`,
            duration: 8000,
          });
          
          // Play a notification "Ding" sound
          try {
             const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3'); 
             audio.play();
          } catch (e) {
             // Browsers block autoplay sometimes
          }
        });
      }

      prevOrdersRef.current = orders;
      initialLoadRef.current = false;
    });

    return () => unsubscribe();
  }, [location.pathname]);

  const handleLogout = () => {
    sessionStorage.clear();
    navigate("/login");
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm md:hidden transition-all duration-300"
          onClick={onClose}
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[260px] shrink-0 flex-col border-r border-slate-200/80 bg-white transition-transform duration-300 ease-in-out md:sticky md:top-0 md:translate-x-0 ${
        isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
      }`}>
        
        <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-slate-100 px-6">
          <div className="flex items-center gap-3 hover:scale-[1.02] active:scale-[0.97] transition-transform cursor-pointer">
            <img 
              src={arloLogo} 
              alt="Arloo Logo" 
              className="h-7 w-auto shrink-0 object-contain drop-shadow-sm" 
            />
            <h1 className="text-[22px] font-black tracking-tighter text-slate-900">
              ARLOO <span className="font-bold text-slate-300">ADMIN</span>
            </h1>
          </div>
          <button onClick={onClose} className="rounded-full bg-slate-50 p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-900 md:hidden transition-colors active:scale-95">
            <X size={18} strokeWidth={3} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-6 stylish-scrollbar">
          <p className="mb-3 px-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
            Main Menu
          </p>
          {navigation.map((item) => {
            const Icon = item.icon;
            const isLiveOrders = item.label === "Live Orders";

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                // ANIMATION INJECTION: Scale pop, hover glide, ring border
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-xl px-3 py-3 text-[14px] font-bold transition-all duration-300 ease-out active:scale-[0.97] overflow-hidden ${
                    isActive
                      ? "bg-orange-50 text-orange-600 shadow-sm ring-1 ring-orange-500/20"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 hover:translate-x-1"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Active Pill Indicator */}
                    <div 
                      className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-1/2 bg-orange-500 rounded-r-full transition-all duration-300 ${
                        isActive ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-full"
                      }`}
                    />
                    
                    {/* Icon Scale & Color Transition */}
                    <Icon 
                      size={20} 
                      strokeWidth={isActive ? 2.5 : 2} 
                      className={`transition-all duration-300 ${
                        isActive ? "text-orange-500 scale-110 ml-1" : "text-slate-400 group-hover:text-orange-500 group-hover:scale-110"
                      }`} 
                    />
                    <span className="relative z-10">{item.label}</span>
                    
                    {isLiveOrders && unseenCount > 0 && (
                      <span className="relative z-10 ml-auto flex h-[22px] min-w-[22px] items-center justify-center rounded-lg bg-rose-500 px-1.5 text-[11px] font-black text-white shadow-sm animate-pulse">
                        {unseenCount} New
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-slate-100 px-4 py-5 bg-slate-50/50">
          
          <NavLink
            to="/settings"
            onClick={onClose}
            className={({ isActive }) =>
              `group relative flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[14px] font-bold transition-all duration-300 ease-out active:scale-[0.97] overflow-hidden ${
                isActive
                  ? "bg-orange-50 text-orange-600 shadow-sm ring-1 ring-orange-500/20"
                  : "text-slate-500 hover:bg-white hover:text-slate-900 hover:translate-x-1 hover:shadow-sm"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-1/2 bg-orange-500 rounded-r-full transition-all duration-300 ${isActive ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-full"}`} />
                <Settings 
                  size={20} 
                  strokeWidth={isActive ? 2.5 : 2} 
                  className={`transition-all duration-300 ${isActive ? "text-orange-500 scale-110 ml-1" : "text-slate-400 group-hover:text-slate-600 group-hover:scale-110"}`} 
                />
                <span className="relative z-10">Settings</span>
              </>
            )}
          </NavLink>

          <button 
            onClick={handleLogout}
            className="group relative flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[14px] font-bold text-slate-500 transition-all duration-300 ease-out active:scale-[0.97] hover:bg-rose-50 hover:text-rose-600 hover:translate-x-1 hover:shadow-sm"
          >
            <LogOut 
              size={20} 
              strokeWidth={2} 
              className="text-slate-400 transition-all duration-300 group-hover:text-rose-500 group-hover:scale-110" 
            />
            <span>Log Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}