import { useState, useEffect, useRef, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { 
  Bell, Search, ChevronDown, Menu, Package, 
  CheckCircle2, User, Settings, LogOut, X, 
  FileText, Activity, Box, ShoppingBag, ArrowRight,
  Store, MapPin, Shield, TrendingUp, History, Loader2 
} from "lucide-react"; 
import { subscribeToOrders } from "@/services/orders.service";
import { useAuth } from "@/context/AuthContext"; 
import { db } from "@/lib/firebase"; 
import { collection, getDocs } from "firebase/firestore"; 

export default function Header({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth(); 
  
  // --- Admin Session Data ---
  const [adminName, setAdminName] = useState<string>("System Admin");
  const [adminZone, setAdminZone] = useState<string>("Global Operations");
  const adminInitials = adminName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

  // --- States & Refs ---
  const [globalOrders, setGlobalOrders] = useState<any[]>([]);
  const [newOrdersCount, setNewOrdersCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  
  // Search Modal States
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0); 

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsContainerRef = useRef<HTMLDivElement>(null);

  const pageName =
    location.pathname === "/"
      ? "Dashboard"
      : location.pathname
          .replace("/", "")
          .replace("-", " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

  // --- 0. Fetch Real Identity from Firebase using Context ---
  useEffect(() => {
    const fetchAdminDetails = async () => {
      if (!user?.email) return;
      try {
        const snap = await getDocs(collection(db, "admins"));
        snap.forEach(doc => {
          if (doc.data().email?.toLowerCase() === user.email?.toLowerCase()) {
            setAdminName(doc.data().employeeName || user.email);
            setAdminZone(doc.data().zoneName || "Global Operations");
          }
        });
      } catch (error) {
        console.error("Failed to fetch admin details for header", error);
      }
    };
    fetchAdminDetails();
  }, [user]);

  // --- 1. Master Firebase Listener ---
  useEffect(() => {
    const unsubscribe = subscribeToOrders((orders: any) => {
      const allFetchedOrders = orders || [];
      setGlobalOrders(allFetchedOrders);

      const lastViewed = parseInt(localStorage.getItem("lastViewedLiveOrders") || "0", 10);
      const newPlacedOrders = allFetchedOrders.filter((o: any) => 
        o.status === "PLACED" && (o.createdAt || 0) > lastViewed
      );
      
      if (location.pathname === "/live-orders") {
        setNewOrdersCount(0);
      } else {
        setNewOrdersCount(newPlacedOrders.length);
      }
    });
    return () => unsubscribe();
  }, [location.pathname]);

  // --- 2. Click Outside Handlers ---
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) setIsNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setIsProfileOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // --- 3. Global Keyboard Shortcuts ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
      }
      if (e.key === "Escape") setIsSearchOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // --- 4. Debouncer ---
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 150); 
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    } else {
      setSearchQuery("");
      setDebouncedQuery("");
    }
  }, [isSearchOpen]);

  useEffect(() => {
    setSelectedIndex(0); 
  }, [debouncedQuery]);

  // --- 5. CLEAN, INTENT-BASED SEARCH FILTERING ---
  const activeResults = useMemo(() => {
    const normalizedQuery = debouncedQuery.toLowerCase().trim();
    if (!normalizedQuery) return [];

    const quickSearches = [
      {
        id: "quick-live",
        group: "Quick Search",
        type: "quick",
        title: `Search "${debouncedQuery}" in Live Orders`,
        icon: Box,
        path: `/live-orders?search=${encodeURIComponent(debouncedQuery)}`
      },
      {
        id: "quick-history",
        group: "Quick Search",
        type: "quick",
        title: `Search "${debouncedQuery}" in Order History`,
        icon: FileText,
        path: `/order-history?search=${encodeURIComponent(debouncedQuery)}`
      }
    ];

    const matchedOrders = globalOrders
      .filter(o =>
        (o.orderNo || "").toLowerCase().includes(normalizedQuery) ||
        (o.shopName || "").toLowerCase().includes(normalizedQuery) ||
        (o.ownerPhone || "").includes(normalizedQuery)
      )
      .slice(0, 4) 
      .map(o => ({
        id: o.orderNo,
        group: "Matching Orders",
        type: "order",
        title: o.orderNo,
        subtitle: o.shopName || o.ownerName,
        status: o.status,
      }));

    const systemPages = [
      { id: "page-1", group: "Navigation", type: "page", title: "Dashboard", path: "/", icon: Activity },
      { id: "page-2", group: "Navigation", type: "page", title: "Live Orders", path: "/live-orders", icon: Box },
      { id: "page-3", group: "Navigation", type: "page", title: "Order History", path: "/order-history", icon: FileText },
      { id: "page-4", group: "Navigation", type: "page", title: "Daily Rates", path: "/daily-rates", icon: TrendingUp },
      { id: "page-5", group: "Navigation", type: "page", title: "Rate History", path: "/rate-history", icon: History },
      { id: "page-6", group: "Navigation", type: "page", title: "Shops & Restaurants", path: "/shops", icon: Store },
      { id: "page-7", group: "Navigation", type: "page", title: "Zone Management", path: "/zone-management", icon: MapPin },
      { id: "page-8", group: "Navigation", type: "page", title: "Admin Management", path: "/admin-management", icon: Shield },
      { id: "page-9", group: "Navigation", type: "page", title: "Profile", path: "/profile", icon: User },
      { id: "page-10", group: "Navigation", type: "page", title: "Settings", path: "/settings", icon: Settings },
    ];
    const matchedPages = systemPages.filter(p => p.title.toLowerCase().includes(normalizedQuery));

    return [...quickSearches, ...matchedOrders, ...matchedPages];
  }, [debouncedQuery, globalOrders]);

  // --- 6. Execution & Navigation ---
  const executeSearchAction = (item: any) => {
    setIsSearchOpen(false);
    if (item.type === "quick" || item.type === "page") {
      navigate(item.path);
    } else if (item.type === "order") {
      const isHistory = item.status === "DELIVERED" || item.status === "CANCELLED";
      navigate(isHistory ? `/order-history/${item.title}` : `/live-orders/${item.title}`);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (activeResults.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % activeResults.length);
      scrollSelectedIntoView(selectedIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + activeResults.length) % activeResults.length);
      scrollSelectedIntoView(selectedIndex - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const selectedItem = activeResults[selectedIndex];
      if (selectedItem) executeSearchAction(selectedItem);
    }
  };

  const scrollSelectedIntoView = (index: number) => {
    const safeIndex = (index + activeResults.length) % activeResults.length;
    const element = document.getElementById(`search-result-${safeIndex}`);
    if (element && resultsContainerRef.current) {
      element.scrollIntoView({ behavior: "auto", block: "nearest" });
    }
  };

  const handleLogout = async () => {
    try {
      if (logout) {
        await logout(); 
      } else {
        sessionStorage.clear();
      }
      navigate("/login");
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  return (
    <>
      {/* Restored exact original padding: px-6 universally to perfectly match content layout below */}
      <header className="sticky top-0 z-40 flex h-[72px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/80 px-6 backdrop-blur-lg gap-4">
        
        {/* LEFT COLUMN: Menu & Title. min-w-0 ensures truncation works gracefully */}
        <div className="flex items-center gap-4 shrink min-w-0">
          <button 
            onClick={onOpenSidebar}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-transform active:scale-95 md:hidden border border-slate-200/60"
          >
            <Menu size={20} strokeWidth={2.5} />
          </button>
          <h1 className="truncate text-[22px] font-black tracking-tight text-slate-900">
            {pageName}
          </h1>
        </div>

        {/* CENTER COLUMN: Flex-1 shock absorber keeping it perfectly responsive */}
        <div className="hidden md:flex flex-1 min-w-0 px-4 justify-center">
          <button 
            onClick={() => setIsSearchOpen(true)}
            className="group flex w-56 lg:w-72 items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-2.5 text-sm text-slate-400 transition-all duration-300 ease-out active:scale-[0.98] hover:bg-white hover:border-slate-300 hover:shadow-md"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Search size={16} strokeWidth={2.5} className="shrink-0 group-hover:text-orange-500 transition-colors" />
              <span className="truncate font-bold text-slate-500 group-hover:text-slate-700 transition-colors">Search everywhere...</span>
            </div>
            <kbd className="hidden lg:flex shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-black text-slate-400 shadow-sm group-hover:border-slate-300 transition-colors ml-2">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* RIGHT COLUMN: Actions. shrink-0 ensures they never collapse */}
        <div className="flex shrink-0 items-center justify-end gap-4">
          
          {/* Mobile Search Icon */}
          <button 
            onClick={() => setIsSearchOpen(true)}
            className="flex md:hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-all duration-300 ease-out active:scale-90 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm"
          >
            <Search size={20} strokeWidth={2.5} />
          </button>

          {/* Notification Center */}
          <div className="relative shrink-0" ref={notifRef}>
            <button 
              onClick={() => setIsNotifOpen(!isNotifOpen)}
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-300 ease-out active:scale-90 ${
                isNotifOpen ? "bg-slate-100 text-slate-900 shadow-inner" : "text-slate-400 hover:bg-slate-50 hover:text-slate-900 hover:shadow-sm"
              }`}
            >
              <Bell size={20} strokeWidth={2.5} className={isNotifOpen ? "scale-110 transition-transform" : "transition-transform"} />
              {newOrdersCount > 0 && (
                <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-500 animate-pulse" />
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 top-[calc(100%+12px)] w-80 bg-white border border-slate-200/80 shadow-2xl rounded-[24px] overflow-hidden z-50 animate-in fade-in zoom-in-95 origin-top-right">
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                  <h3 className="text-[14px] font-black uppercase tracking-widest text-slate-900">Notifications</h3>
                  {newOrdersCount > 0 && (
                    <span className="flex items-center justify-center px-2 py-0.5 rounded-md bg-rose-100 text-[10px] font-black text-rose-600">
                      {newOrdersCount} New
                    </span>
                  )}
                </div>

                <div className="max-h-[320px] overflow-y-auto stylish-scrollbar">
                  {newOrdersCount > 0 ? (
                    <div 
                      onClick={() => { setIsNotifOpen(false); navigate("/live-orders"); }}
                      className="group p-4 hover:bg-slate-50 cursor-pointer transition-colors border-b border-slate-100 last:border-0 flex items-start gap-4 active:bg-slate-100"
                    >
                      <div className="flex shrink-0 h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-500 border border-orange-100 shadow-sm mt-0.5 group-hover:scale-110 transition-transform duration-300">
                        <Package size={18} strokeWidth={2.5} />
                      </div>
                      <div>
                        <p className="text-[14px] font-black text-slate-900 tracking-tight group-hover:text-orange-600 transition-colors">New Orders Pending</p>
                        <p className="text-[12px] font-bold text-slate-500 mt-0.5 leading-snug">
                          You have {newOrdersCount} new order{newOrdersCount > 1 ? 's' : ''} awaiting dispatch assignment.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="py-10 flex flex-col items-center justify-center gap-3 text-center px-6">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 scale-110">
                        <CheckCircle2 size={24} strokeWidth={2.5} />
                      </div>
                      <div>
                        <p className="text-[14px] font-black text-slate-900">You're all caught up!</p>
                        <p className="text-[12px] font-bold text-slate-400 mt-1">No new operational alerts at the moment.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* FIX: Changed from sm:block to md:block so the line vanishes perfectly when search becomes an icon */}
          <div className="hidden md:block h-6 w-px bg-slate-200 shrink-0" />

          {/* Profile Dropdown */}
          <div className="relative shrink-0" ref={profileRef}>
            <button 
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className={`flex items-center gap-3 rounded-full border p-1 lg:pr-3 transition-all duration-300 ease-out active:scale-[0.97] hover:shadow-md ${
                isProfileOpen ? "border-slate-300 bg-slate-50 shadow-sm" : "border-transparent hover:border-slate-200 hover:bg-white"
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-orange-200 bg-orange-50 text-[13px] font-black tracking-wider text-orange-600 shadow-sm">
                {adminInitials}
              </div>
              <div className="hidden lg:block text-left min-w-0">
                <p className="truncate text-[13px] font-black leading-tight text-slate-900 max-w-[120px]">
                  {adminName}
                </p>
                <p className="truncate text-[10px] font-black uppercase tracking-widest leading-tight text-slate-400 mt-0.5 max-w-[120px]">
                  {adminZone}
                </p>
              </div>
              <ChevronDown size={16} strokeWidth={3} className={`hidden lg:block shrink-0 text-slate-400 ml-1 transition-transform duration-300 ${isProfileOpen ? "rotate-180" : ""}`} />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 top-[calc(100%+12px)] w-56 bg-white border border-slate-200/80 shadow-2xl rounded-[24px] overflow-hidden z-50 animate-in fade-in zoom-in-95 origin-top-right">
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex flex-col lg:hidden">
                   <p className="text-[14px] font-black text-slate-900">{adminName}</p>
                   <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{adminZone}</p>
                </div>
                
                <div className="p-2 space-y-1">
                  <button 
                    onClick={() => { setIsProfileOpen(false); navigate("/profile"); }} 
                    className="group flex w-full items-center gap-3 px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-all duration-300 ease-out hover:bg-slate-50 hover:text-slate-900 hover:translate-x-1 active:scale-[0.98] rounded-xl"
                  >
                    <User size={16} strokeWidth={2.5} className="text-slate-400 group-hover:text-slate-600 group-hover:scale-110 transition-all" />
                    My Profile
                  </button>
                  <button 
                    onClick={() => { setIsProfileOpen(false); navigate("/settings"); }} 
                    className="group flex w-full items-center gap-3 px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-all duration-300 ease-out hover:bg-orange-50 hover:text-orange-600 hover:translate-x-1 active:scale-[0.98] rounded-xl"
                  >
                    <Settings size={16} strokeWidth={2.5} className="text-slate-400 group-hover:text-orange-500 group-hover:scale-110 transition-all" />
                    Settings
                  </button>
                </div>
                
                <div className="p-2 border-t border-slate-100 bg-slate-50/50">
                  <button 
                    onClick={handleLogout} 
                    className="group flex w-full items-center gap-3 px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-all duration-300 ease-out hover:bg-rose-50 hover:text-rose-600 hover:translate-x-1 active:scale-[0.98] rounded-xl"
                  >
                    <LogOut size={16} strokeWidth={2.5} className="text-slate-400 group-hover:text-rose-500 group-hover:scale-110 transition-all" />
                    Log Out safely
                  </button>
                </div>
              </div>
            )}
          </div>
          
        </div>
      </header>

      {/* Global Command Palette */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4">
          <div 
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsSearchOpen(false)}
          />
          
          <div className="relative w-full max-w-2xl bg-white rounded-[24px] shadow-2xl overflow-hidden border border-slate-200/80 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center px-6 border-b border-slate-100">
              <Search size={22} strokeWidth={2.5} className="text-orange-500 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search Orders, Shops, or type 'Settings'..."
                className="w-full h-[72px] bg-transparent border-0 px-4 text-[16px] font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-0"
              />
              {searchQuery && (
                <div className="mr-2">
                  <Loader2 size={16} className={`text-slate-300 ${searchQuery !== debouncedQuery ? 'animate-spin' : 'opacity-0'}`} />
                </div>
              )}
              <button 
                onClick={() => setIsSearchOpen(false)}
                className="shrink-0 p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900 transition-all active:scale-90"
              >
                <X size={20} strokeWidth={2.5} />
              </button>
            </div>
            
            <div ref={resultsContainerRef} className="max-h-[60vh] overflow-y-auto bg-slate-50/30 stylish-scrollbar p-3 px-4">
              
              {!searchQuery.trim() && (
                <div className="text-center py-10">
                  <p className="text-[13px] font-bold text-slate-500">
                    Type to quickly find orders, shop owners, or system pages.
                  </p>
                </div>
              )}

              {searchQuery.trim() && activeResults.length === 0 && searchQuery === debouncedQuery && (
                 <div className="text-center py-10">
                    <p className="text-[14px] font-black text-slate-900">No results found</p>
                 </div>
              )}

              {activeResults.length > 0 && (
                <div className="space-y-1">
                  {activeResults.map((item, index) => {
                    const isSelected = index === selectedIndex;
                    const isOrder = item.type === "order";
                    const showGroupHeader = index === 0 || activeResults[index - 1].group !== item.group;

                    return (
                      <div key={`${item.type}-${item.id}-${index}`}>
                        {showGroupHeader && (
                          <div className="px-3 py-2 mt-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                            {item.group}
                          </div>
                        )}
                        <div 
                          id={`search-result-${index}`}
                          onMouseEnter={() => setSelectedIndex(index)}
                          onClick={() => executeSearchAction(item)}
                          className={`flex items-center justify-between p-3 rounded-xl cursor-pointer border transition-all duration-200 active:scale-[0.98] ${
                            isSelected 
                              ? "bg-white border-slate-300 shadow-md transform scale-[1.01]" 
                              : "border-transparent hover:border-slate-200/60 hover:bg-white/50"
                          }`}
                        >
                          <div className="flex items-center gap-4">
                            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-300 ${
                              isSelected ? "scale-110" : "" 
                            } ${
                              isOrder ? "bg-orange-50 text-orange-500 border border-orange-100" : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}>
                              {isOrder ? <ShoppingBag size={18} strokeWidth={2.5} /> : <item.icon size={18} strokeWidth={2.5} />}
                            </div>
                            <div>
                              <p className={`text-[14px] font-black transition-colors ${isSelected && isOrder ? 'text-orange-600' : 'text-slate-900'}`}>{item.title}</p>
                              {item.subtitle && <p className="text-[12px] font-bold text-slate-500">{item.subtitle}</p>}
                            </div>
                          </div>
                          
                          {isOrder && (
                            <div className="text-right">
                               <span className={`inline-flex px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-widest border ${
                                 item.status === "DELIVERED" || item.status === "CANCELLED" ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                               }`}>
                                 {item.status}
                               </span>
                            </div>
                          )}
                          {!isOrder && isSelected && (
                            <ArrowRight size={16} className="text-orange-500 mr-2" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            
            <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-400">
              <span>ARLOO COMMAND PALETTE</span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="flex items-center justify-center w-5 h-5 bg-slate-100 rounded border border-slate-200 shadow-sm text-slate-600 leading-none">↑</span>
                  <span className="flex items-center justify-center w-5 h-5 bg-slate-100 rounded border border-slate-200 shadow-sm text-slate-600 leading-none">↓</span>
                  <span className="ml-1">Navigate</span>
                </div>
                <div className="flex items-center gap-1.5 ml-2">
                  <span className="flex items-center justify-center px-2 h-5 bg-slate-100 rounded border border-slate-200 shadow-sm text-slate-600 leading-none">↵ Enter</span>
                  <span className="ml-1">Select</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}