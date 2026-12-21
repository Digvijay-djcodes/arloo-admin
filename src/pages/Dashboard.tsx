import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  IndianRupee, TrendingUp, TrendingDown, Store, Package,
  Activity, MapPin, ChevronDown, Check, ArrowLeft, Flame,
  Award, ShoppingBag, Loader2,
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { subscribeToOrders } from "@/services/orders.service";
import { subscribeToShops } from "@/services/shops.service";
import { fetchAllTerritories } from "@/services/territory.service";
import { useAuth } from "@/context/AuthContext";
import type { Order } from "@/types/order";
import type { DistrictItem, StateItem, ZoneItem } from "@/types/territory";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type TimeframeKey = "2D" | "7D" | "30D" | "90D";

const TIMEFRAME_DAYS: Record<TimeframeKey, number> = {
  "2D": 2,
  "7D": 7,
  "30D": 30,
  "90D": 90,
};

const parseAmount = (val: string | number | undefined): number => {
  if (val === undefined || val === null) return 0;
  const s = String(val).toUpperCase();
  if (s === "PENDING" || s === "NAN") return 0;
  const n = Number(s.replace(/[^0-9.-]+/g, ""));
  return isNaN(n) ? 0 : n;
};

const calcDelta = (current: number, previous: number): number | null => {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
};

function DeltaBadge({ delta, suffix = "vs prev" }: { delta: number | null; suffix?: string }) {
  if (delta === null) return null;
  const isUp = delta >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-black tracking-tight ${
        isUp
          ? "bg-emerald-500/15 text-emerald-700 border border-emerald-200/80"
          : "bg-rose-500/15 text-rose-700 border border-rose-200/80"
      }`}
    >
      {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {isUp ? `+${delta}%` : `${delta}%`}
      {suffix && <span className="font-bold opacity-75 ml-0.5">{suffix}</span>}
    </span>
  );
}

interface StatCardProps {
  label: string;
  value: string;
  subtext: string;
  delta: number | null;
  icon: React.ElementType;
  tone: "orange" | "blue" | "green" | "purple";
}

const toneStyles: Record<StatCardProps["tone"], { cardBg: string; border: string; iconBg: string; iconText: string }> = {
  orange: { cardBg: "bg-orange-100/70", border: "border-orange-200", iconBg: "bg-orange-500", iconText: "text-white" },
  blue: { cardBg: "bg-blue-100/70", border: "border-blue-200", iconBg: "bg-blue-500", iconText: "text-white" },
  green: { cardBg: "bg-emerald-100/70", border: "border-emerald-200", iconBg: "bg-emerald-500", iconText: "text-white" },
  purple: { cardBg: "bg-violet-100/70", border: "border-violet-200", iconBg: "bg-violet-500", iconText: "text-white" },
};

function StatCard({ label, value, subtext, delta, icon: Icon, tone }: StatCardProps) {
  const styles = toneStyles[tone];
  return (
    <div className={`group flex h-full items-start justify-between rounded-[24px] border ${styles.border} ${styles.cardBg} p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg`}>
      <div className="space-y-1.5">
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-500">{label}</p>
        <p className="text-2xl font-black tracking-tight text-slate-900 transition-transform duration-300 group-hover:scale-105 origin-left">{value}</p>
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <DeltaBadge delta={delta} suffix="" />
          <span className="text-xs font-bold text-slate-500">{subtext}</span>
        </div>
      </div>
      <div className={`self-center flex-shrink-0 rounded-xl ${styles.iconBg} p-3 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}>
        <Icon className={`h-5 w-5 ${styles.iconText}`} />
      </div>
    </div>
  );
}

function ScopeSelect({
  value,
  onChange,
  options,
  disabled = false,
}: {
  value: string;
  onChange: (val: string) => void;
  options: { label: string; value: string }[];
  disabled?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, []);

  const selectedLabel = options.find((o) => o.value === value)?.label || options[0]?.label || "Select";

  return (
    <div className="relative min-w-[175px]" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`flex h-10 w-full items-center justify-between rounded-xl border px-3.5 text-xs font-bold outline-none transition-all duration-200 ${
          disabled
            ? "border-slate-200 bg-slate-100/80 text-slate-500 cursor-not-allowed"
            : isOpen
            ? "border-orange-400 bg-white text-slate-900 shadow-sm"
            : "border-slate-200 bg-white text-slate-700 hover:border-orange-300 active:scale-[0.98]"
        }`}
      >
        <span className="truncate">{selectedLabel}</span>
        {!disabled && <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180 text-orange-500" : ""}`} />}
      </button>
      {isOpen && !disabled && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-50 w-full min-w-[200px] overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 shadow-xl animate-in fade-in zoom-in-95">
          <div className="max-h-60 overflow-y-auto stylish-scrollbar">
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs transition-all ${
                  value === opt.value
                    ? "bg-orange-50 text-orange-700 font-black"
                    : "text-slate-600 font-bold hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {value === opt.value && <Check className="h-3.5 w-3.5 shrink-0 text-orange-500" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { adminData } = useAuth();
  const role = adminData?.role || "ZONE_ADMIN";

  const [orders, setOrders] = useState<Order[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [shops, setShops] = useState<any[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [timeframe, setTimeframe] = useState<TimeframeKey>("7D");
  const [selectedStateId, setSelectedStateId] = useState<string>("ALL");
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>("ALL");
  const [selectedZoneId, setSelectedZoneId] = useState<string>("ALL");

  // Lock initial drill-down scope based on logged-in admin role
  useEffect(() => {
    if (!adminData) return;
    if (adminData.role === "STATE_ADMIN") {
      setSelectedStateId(adminData.stateId || "ALL");
      setSelectedDistrictId("ALL");
      setSelectedZoneId("ALL");
    } else if (adminData.role === "REGIONAL_ADMIN") {
      setSelectedStateId(adminData.stateId || "ALL");
      setSelectedDistrictId("ALL");
      setSelectedZoneId("ALL");
    } else if (adminData.role === "DISTRICT_ADMIN") {
      const distId = adminData.districtIds?.[0] || adminData.assignedDistrictId || "ALL";
      setSelectedStateId(adminData.stateId || "ALL");
      setSelectedDistrictId(distId);
      setSelectedZoneId("ALL");
    } else if (adminData.role === "ZONE_ADMIN") {
      const distId = adminData.districtIds?.[0] || adminData.assignedDistrictId || "ALL";
      setSelectedStateId(adminData.stateId || "ALL");
      setSelectedDistrictId(distId);
      setSelectedZoneId(adminData.zoneId || "ALL");
    }
  }, [adminData]);

  useEffect(() => {
    const unsubOrders = subscribeToOrders((list) => {
      setOrders(list as Order[]);
      setLoading(false);
    });
    const unsubShops = subscribeToShops((list) => setShops(list));
    fetchAllTerritories()
      .then((t) => {
        setStates(t.states);
        setDistricts(t.districts);
        setZones(t.zones);
      })
      .catch(() => {});

    return () => {
      unsubOrders();
      unsubShops();
    };
  }, []);

  // Build fast shop lookup so orders inherit shop territory if order doc lacks zoneId
  const shopLookup = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const byId = new Map<string, any>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const byName = new Map<string, any>();
    shops.forEach((s) => {
      if (s.id) byId.set(s.id, s);
      if (s.userId) byId.set(String(s.userId), s);
      if (s.shopName) byName.set(String(s.shopName).trim().toLowerCase(), s);
    });
    return { byId, byName };
  }, [shops]);

  // Enrich every order with resolved territory IDs & names
  const enrichedOrders = useMemo(() => {
    return orders.map((o) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = o as any;
      const buyerUid = raw.uid || raw.userId || raw.shopId || "";
      const matchedShop =
        (buyerUid && shopLookup.byId.get(String(buyerUid))) ||
        (o.shopName && shopLookup.byName.get(o.shopName.trim().toLowerCase()));

      const stateId = raw.stateId || matchedShop?.stateId || "";
      const districtId = raw.districtId || matchedShop?.districtId || "";
      const zoneId = raw.zoneId || matchedShop?.zoneId || "";

      const stateObj = states.find((s) => s.id === stateId);
      const distObj = districts.find((d) => d.id === districtId);
      const zoneObj = zones.find((z) => z.id === zoneId);

      return {
        ...o,
        _stateId: stateId,
        _stateName: raw.stateName || matchedShop?.stateName || stateObj?.name || "Unassigned State",
        _districtId: districtId,
        _districtName: raw.districtName || matchedShop?.districtName || distObj?.name || "Unassigned District",
        _zoneId: zoneId,
        _zoneName: raw.zoneName || matchedShop?.zoneName || zoneObj?.name || "Unassigned Zone",
        _shopKey: buyerUid || o.shopName || o.id,
        _shopType: o.isRestaurant ? "Restaurant" : o.isEquipment ? "Equipment" : "Chicken Shop",
      };
    });
  }, [orders, shopLookup, states, districts, zones]);

  // Filter orders & shops to the active drill-down selection + admin ceiling
  const regionalDistrictSet = useMemo(
    () => new Set(adminData?.districtIds || (adminData?.assignedDistrictId ? [adminData.assignedDistrictId] : [])),
    [adminData]
  );

  const matchesActiveScope = (item: { stateId?: string; districtId?: string; zoneId?: string }) => {
    if (role === "STATE_ADMIN" && adminData?.stateId && item.stateId !== adminData.stateId) return false;
    if (role === "REGIONAL_ADMIN" && regionalDistrictSet.size > 0 && (!item.districtId || !regionalDistrictSet.has(item.districtId))) return false;
    if (role === "DISTRICT_ADMIN" && regionalDistrictSet.size > 0 && (!item.districtId || !regionalDistrictSet.has(item.districtId))) return false;
    if (role === "ZONE_ADMIN" && adminData?.zoneId && item.zoneId !== adminData.zoneId) return false;

    if (selectedStateId !== "ALL" && item.stateId !== selectedStateId) return false;
    if (selectedDistrictId !== "ALL" && item.districtId !== selectedDistrictId) return false;
    if (selectedZoneId !== "ALL" && item.zoneId !== selectedZoneId) return false;
    return true;
  };

  const scopedOrders = useMemo(
    () =>
      enrichedOrders.filter((o) =>
        matchesActiveScope({ stateId: o._stateId, districtId: o._districtId, zoneId: o._zoneId })
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enrichedOrders, role, adminData, selectedStateId, selectedDistrictId, selectedZoneId]
  );

  const scopedShops = useMemo(
    () =>
      shops.filter((s) =>
        matchesActiveScope({ stateId: s.stateId, districtId: s.districtId, zoneId: s.zoneId })
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shops, role, adminData, selectedStateId, selectedDistrictId, selectedZoneId]
  );

  // Time windows: Current N days vs Previous N days (for Revenue Up / Down %)
  const analytics = useMemo(() => {
    const days = TIMEFRAME_DAYS[timeframe];
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const currentStart = startOfToday.getTime() - (days - 1) * 86400000;
    const prevStart = currentStart - days * 86400000;

    const isValidOrder = (o: Order) => String(o.status || "").toUpperCase().replace(/\s+/g, "_") !== "CANCELLED";
    const isDelivered = (o: Order) => String(o.status || "").toUpperCase().replace(/\s+/g, "_") === "DELIVERED";

    const currentOrders = scopedOrders.filter((o) => (o.createdAt || 0) >= currentStart && (o.createdAt || 0) <= now);
    const prevOrders = scopedOrders.filter((o) => (o.createdAt || 0) >= prevStart && (o.createdAt || 0) < currentStart);

    const validCurr = currentOrders.filter(isValidOrder);
    const validPrev = prevOrders.filter(isValidOrder);

    const currRev = validCurr.reduce((s, o) => s + parseAmount(o.total_cost), 0);
    const prevRev = validPrev.reduce((s, o) => s + parseAmount(o.total_cost), 0);

    const currDelivered = currentOrders.filter(isDelivered).length;
    const prevDelivered = prevOrders.filter(isDelivered).length;

    const currAov = validCurr.length > 0 ? Math.round(currRev / validCurr.length) : 0;
    const prevAov = validPrev.length > 0 ? Math.round(prevRev / validPrev.length) : 0;

    const activeBuyerSet = new Set(validCurr.map((o) => o._shopKey));
    const prevBuyerSet = new Set(validPrev.map((o) => o._shopKey));

    // Daily Trend Chart Data
    const trend: { name: string; Revenue: number; Orders: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const label = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      const dateKey = d.toLocaleDateString("en-GB");

      const dayOrders = validCurr.filter(
        (o) => o.createdAt && new Date(o.createdAt).toLocaleDateString("en-GB") === dateKey
      );
      trend.push({
        name: label,
        Revenue: dayOrders.reduce((s, o) => s + parseAmount(o.total_cost), 0),
        Orders: dayOrders.length,
      });
    }

    // Heatmap Grouping:
    // - If Zone selected -> Shop-level heatmap inside that Zone
    // - Else if District selected -> Zone-level heatmap inside that District
    // - Else if State selected (or Regional Admin) -> District-level heatmap
    // - Else (Super Admin All India) -> State-level heatmap
    type HeatLevel = "STATE" | "DISTRICT" | "ZONE" | "SHOP";
    const heatLevel: HeatLevel =
      selectedZoneId !== "ALL"
        ? "SHOP"
        : selectedDistrictId !== "ALL"
        ? "ZONE"
        : selectedStateId !== "ALL" || role === "REGIONAL_ADMIN"
        ? "DISTRICT"
        : "STATE";

    const heatMap = new Map<
      string,
      { id: string; name: string; subtitle: string; currRev: number; prevRev: number; orders: number; clickable: boolean }
    >();

    // Seed configured child territories so 0-order zones still appear visibly in heatmap
    if (heatLevel === "STATE") {
      states.filter((s) => s.isActive).forEach((s) =>
        heatMap.set(s.id, { id: s.id, name: s.name, subtitle: s.code, currRev: 0, prevRev: 0, orders: 0, clickable: true })
      );
    } else if (heatLevel === "DISTRICT") {
      districts
        .filter((d) => d.isActive && (selectedStateId === "ALL" || d.stateId === selectedStateId) && (role !== "REGIONAL_ADMIN" || regionalDistrictSet.has(d.id)))
        .forEach((d) =>
          heatMap.set(d.id, { id: d.id, name: d.name, subtitle: d.stateName, currRev: 0, prevRev: 0, orders: 0, clickable: true })
        );
    } else if (heatLevel === "ZONE") {
      zones
        .filter((z) => z.isActive && z.districtId === selectedDistrictId)
        .forEach((z) =>
          heatMap.set(z.id, { id: z.id, name: z.name, subtitle: z.districtName, currRev: 0, prevRev: 0, orders: 0, clickable: true })
        );
    }

    const getBucket = (o: (typeof enrichedOrders)[number]) => {
      if (heatLevel === "STATE") return { id: o._stateId || "unassigned", name: o._stateName, sub: "State", clickable: Boolean(o._stateId) };
      if (heatLevel === "DISTRICT") return { id: o._districtId || "unassigned", name: o._districtName, sub: o._stateName, clickable: Boolean(o._districtId) };
      if (heatLevel === "ZONE") return { id: o._zoneId || "unassigned", name: o._zoneName, sub: o._districtName, clickable: Boolean(o._zoneId) };
      return { id: o._shopKey, name: o.shopName || "Unknown Shop", sub: o._shopType, clickable: false };
    };

    validCurr.forEach((o) => {
      const b = getBucket(o);
      const entry = heatMap.get(b.id) || { id: b.id, name: b.name, subtitle: b.sub, currRev: 0, prevRev: 0, orders: 0, clickable: b.clickable };
      entry.currRev += parseAmount(o.total_cost);
      entry.orders += 1;
      heatMap.set(b.id, entry);
    });

    validPrev.forEach((o) => {
      const b = getBucket(o);
      const entry = heatMap.get(b.id) || { id: b.id, name: b.name, subtitle: b.sub, currRev: 0, prevRev: 0, orders: 0, clickable: b.clickable };
      entry.prevRev += parseAmount(o.total_cost);
      heatMap.set(b.id, entry);
    });

    const heatTiles = Array.from(heatMap.values())
      .filter((t) => t.id !== "unassigned" || t.currRev > 0 || t.prevRev > 0)
      .sort((a, b) => b.currRev - a.currRev);

    const maxHeatRev = Math.max(...heatTiles.map((t) => t.currRev), 1);

    // Top Performing Shops Leaderboard
    const shopPerfMap = new Map<
      string,
      {
        key: string;
        shopName: string;
        ownerName: string;
        type: string;
        zoneName: string;
        districtName: string;
        orders: number;
        delivered: number;
        currRev: number;
        prevRev: number;
        lastOrderAt: number;
      }
    >();

    validCurr.forEach((o) => {
      const existing = shopPerfMap.get(o._shopKey) || {
        key: o._shopKey,
        shopName: o.shopName || "Unnamed Shop",
        ownerName: o.ownerName || "-",
        type: o._shopType,
        zoneName: o._zoneName,
        districtName: o._districtName,
        orders: 0,
        delivered: 0,
        currRev: 0,
        prevRev: 0,
        lastOrderAt: 0,
      };
      existing.orders += 1;
      if (isDelivered(o)) existing.delivered += 1;
      existing.currRev += parseAmount(o.total_cost);
      existing.lastOrderAt = Math.max(existing.lastOrderAt, o.createdAt || 0);
      shopPerfMap.set(o._shopKey, existing);
    });

    validPrev.forEach((o) => {
      const existing = shopPerfMap.get(o._shopKey);
      if (existing) existing.prevRev += parseAmount(o.total_cost);
    });

    const topShops = Array.from(shopPerfMap.values()).sort((a, b) => b.currRev - a.currRev);

    return {
      currRev,
      revDelta: calcDelta(currRev, prevRev),
      totalOrders: validCurr.length,
      deliveredCount: currDelivered,
      ordersDelta: calcDelta(validCurr.length, validPrev.length),
      deliveredDelta: calcDelta(currDelivered, prevDelivered),
      currAov,
      aovDelta: calcDelta(currAov, prevAov),
      activeBuyers: activeBuyerSet.size,
      buyersDelta: calcDelta(activeBuyerSet.size, prevBuyerSet.size),
      trend,
      heatLevel,
      heatTiles,
      maxHeatRev,
      topShops,
    };
  }, [scopedOrders, timeframe, selectedStateId, selectedDistrictId, selectedZoneId, role, states, districts, zones, regionalDistrictSet]);

  // Available dropdown options per role
  const availableStates = states.filter((s) => s.isActive);
  const availableDistricts = districts.filter(
    (d) =>
      d.isActive &&
      (selectedStateId === "ALL" || d.stateId === selectedStateId) &&
      (role !== "REGIONAL_ADMIN" || regionalDistrictSet.has(d.id))
  );
  const availableZones = zones.filter(
    (z) => z.isActive && (selectedDistrictId === "ALL" || z.districtId === selectedDistrictId)
  );

  const handleHeatTileClick = (tileId: string) => {
    if (analytics.heatLevel === "STATE") {
      setSelectedStateId(tileId);
      setSelectedDistrictId("ALL");
      setSelectedZoneId("ALL");
    } else if (analytics.heatLevel === "DISTRICT") {
      setSelectedDistrictId(tileId);
      setSelectedZoneId("ALL");
    } else if (analytics.heatLevel === "ZONE") {
      setSelectedZoneId(tileId);
    }
  };

  const canStepUp =
    (role !== "ZONE_ADMIN" && selectedZoneId !== "ALL") ||
    ((role === "SUPER_ADMIN" || role === "STATE_ADMIN" || role === "REGIONAL_ADMIN") && selectedDistrictId !== "ALL") ||
    (role === "SUPER_ADMIN" && selectedStateId !== "ALL");

  const handleStepUp = () => {
    if (selectedZoneId !== "ALL" && role !== "ZONE_ADMIN") {
      setSelectedZoneId("ALL");
    } else if (selectedDistrictId !== "ALL" && role !== "DISTRICT_ADMIN" && role !== "ZONE_ADMIN") {
      setSelectedDistrictId("ALL");
    } else if (selectedStateId !== "ALL" && role === "SUPER_ADMIN") {
      setSelectedStateId("ALL");
    }
  };

  const currentScopeTitle =
    selectedZoneId !== "ALL"
      ? zones.find((z) => z.id === selectedZoneId)?.name || adminData?.zoneName || "Zone"
      : selectedDistrictId !== "ALL"
      ? districts.find((d) => d.id === selectedDistrictId)?.name || adminData?.districtNames?.[0] || "District"
      : selectedStateId !== "ALL"
      ? states.find((s) => s.id === selectedStateId)?.name || adminData?.stateName || "State"
      : role === "REGIONAL_ADMIN"
      ? "Assigned Region"
      : "All India";

  const heatSectionTitle =
    analytics.heatLevel === "STATE"
      ? "State-Wise Revenue Heatmap"
      : analytics.heatLevel === "DISTRICT"
      ? "District-Wise Revenue Heatmap"
      : analytics.heatLevel === "ZONE"
      ? "Zone-Wise Revenue Heatmap"
      : "Zone Shop Revenue Heatmap";

  const getHeatCellClasses = (rev: number, max: number) => {
    const ratio = rev / max;
    if (rev === 0) return "border-slate-200/80 bg-slate-50/70 hover:border-slate-300";
    if (ratio >= 0.7) return "border-orange-300 bg-gradient-to-br from-orange-100 to-amber-50 hover:border-orange-400 shadow-sm";
    if (ratio >= 0.35) return "border-amber-200 bg-amber-50/80 hover:border-amber-300";
    return "border-emerald-200/80 bg-emerald-50/50 hover:border-emerald-300";
  };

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
        {/* HEADER + DRILL-DOWN & TIMEFRAME BAR */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-[28px] font-extrabold tracking-tight text-slate-900">
                {currentScopeTitle} <span className="text-orange-500">Analytics</span>
              </h2>
              {canStepUp && (
                <button
                  type="button"
                  onClick={handleStepUp}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm transition-all hover:border-orange-300 hover:text-orange-600 active:scale-95"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </button>
              )}
            </div>
            <p className="mt-1 text-sm font-medium text-slate-500">
              Live revenue velocity, zone heatmap, and top-performing merchants.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* State Selector (Super Admin) */}
            {role === "SUPER_ADMIN" && (
              <ScopeSelect
                value={selectedStateId}
                onChange={(v) => {
                  setSelectedStateId(v);
                  setSelectedDistrictId("ALL");
                  setSelectedZoneId("ALL");
                }}
                options={[{ label: "All States", value: "ALL" }, ...availableStates.map((s) => ({ label: s.name, value: s.id }))]}
              />
            )}

            {/* District Selector (Super, State, Regional) */}
            {(role === "SUPER_ADMIN" || role === "STATE_ADMIN" || role === "REGIONAL_ADMIN") && (
              <ScopeSelect
                value={selectedDistrictId}
                onChange={(v) => {
                  setSelectedDistrictId(v);
                  setSelectedZoneId("ALL");
                }}
                options={[{ label: "All Districts", value: "ALL" }, ...availableDistricts.map((d) => ({ label: d.name, value: d.id }))]}
              />
            )}

            {/* Zone Selector (All except Zone Admin who is locked to 1 zone) */}
            {role !== "ZONE_ADMIN" && selectedDistrictId !== "ALL" && (
              <ScopeSelect
                value={selectedZoneId}
                onChange={setSelectedZoneId}
                options={[{ label: "All Zones in District", value: "ALL" }, ...availableZones.map((z) => ({ label: z.name, value: z.id }))]}
              />
            )}

            {/* Timeframe Switcher: 2D / 7D / 30D / 90D */}
            <div className="flex bg-slate-200/70 p-1 rounded-xl border border-slate-200/60">
              {(["2D", "7D", "30D", "90D"] as TimeframeKey[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-black tracking-wider uppercase transition-all active:scale-95 ${
                    timeframe === tf ? "bg-white text-orange-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4 LIVE KPI CARDS WITH UP/DOWN % */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label={`Revenue (${timeframe})`}
            value={`₹${analytics.currRev.toLocaleString("en-IN")}`}
            subtext={`prev ${TIMEFRAME_DAYS[timeframe]}d`}
            delta={analytics.revDelta}
            icon={IndianRupee}
            tone="orange"
          />
          <StatCard
            label={`Orders (${timeframe})`}
            value={String(analytics.totalOrders)}
            subtext={`${analytics.deliveredCount} delivered`}
            delta={analytics.ordersDelta}
            icon={Package}
            tone="blue"
          />
          <StatCard
            label="Avg Order Value"
            value={`₹${analytics.currAov.toLocaleString("en-IN")}`}
            subtext="per order"
            delta={analytics.aovDelta}
            icon={ShoppingBag}
            tone="purple"
          />
          <StatCard
            label="Ordering Shops"
            value={`${analytics.activeBuyers} / ${scopedShops.length}`}
            subtext="active buyers"
            delta={analytics.buyersDelta}
            icon={Store}
            tone="green"
          />
        </div>

        {/* REVENUE TREND GRAPH + INTERACTIVE AREA HEATMAP */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* REVENUE PULSE CHART */}
          <Card className="lg:col-span-5 rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
            <CardHeader className="border-b border-slate-100 bg-white pb-3 pt-4 px-5">
              <CardTitle className="text-base font-black text-slate-900 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-orange-500" /> Revenue Trajectory ({timeframe})
                </span>
                <DeltaBadge delta={analytics.revDelta} suffix="" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 flex-1 min-h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.trend} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revHeatGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: "bold" }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: "bold" }} tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                  <Tooltip
                    contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.12)", fontWeight: "bold", color: "#0f172a" }}
                    formatter={(val: number, name: string) => [name === "Revenue" ? `₹${val.toLocaleString("en-IN")}` : val, name]}
                  />
                  <Area type="monotone" dataKey="Revenue" stroke="#f97316" strokeWidth={3} fillOpacity={1} fill="url(#revHeatGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* CLICKABLE REVENUE HEATMAP */}
          <Card className="lg:col-span-7 rounded-[24px] border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
            <CardHeader className="border-b border-slate-100 bg-white pb-3 pt-4 px-5">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-500" /> {heatSectionTitle}
                </CardTitle>
                <span className="text-[11px] font-bold text-slate-400">
                  {analytics.heatLevel !== "SHOP" ? "Click a tile to drill down" : "Shop intensity inside zone"}
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-5 flex-1">
              {analytics.heatTiles.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center text-center">
                  <MapPin className="h-8 w-8 text-slate-300 mb-2" />
                  <p className="text-sm font-bold text-slate-500">No territory or order data in this scope</p>
                  <p className="text-xs font-medium text-slate-400 mt-1">Assign zones to your shops to see live area heatmaps.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {analytics.heatTiles.map((tile) => {
                    const share = analytics.currRev > 0 ? Math.round((tile.currRev / analytics.currRev) * 100) : 0;
                    const barWidth = Math.max(6, Math.round((tile.currRev / analytics.maxHeatRev) * 100));
                    const delta = calcDelta(tile.currRev, tile.prevRev);

                    return (
                      <button
                        key={tile.id}
                        type="button"
                        disabled={!tile.clickable}
                        onClick={() => tile.clickable && handleHeatTileClick(tile.id)}
                        className={`group text-left rounded-2xl border p-4 transition-all duration-200 ${getHeatCellClasses(
                          tile.currRev,
                          analytics.maxHeatRev
                        )} ${tile.clickable ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98]" : "cursor-default"}`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="min-w-0">
                            <p className="text-sm font-black text-slate-900 truncate group-hover:text-orange-600 transition-colors">
                              {tile.name}
                            </p>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                              {tile.subtitle} · {share}% share
                            </p>
                          </div>
                          <DeltaBadge delta={delta} suffix="" />
                        </div>

                        <div className="flex items-baseline justify-between mt-3">
                          <span className="text-lg font-black text-slate-900">
                            ₹{tile.currRev.toLocaleString("en-IN")}
                          </span>
                          <span className="text-xs font-bold text-slate-500">{tile.orders} orders</span>
                        </div>

                        <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-orange-500 transition-all duration-500"
                            style={{ width: `${tile.currRev > 0 ? barWidth : 0}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* TOP PERFORMING SHOPS & RESTAURANTS LEADERBOARD */}
        <Card className="rounded-[24px] border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          <CardHeader className="border-b border-slate-100 bg-white pb-4 pt-5 px-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2.5 text-xl font-black text-slate-900">
                <Award className="h-5 w-5 text-orange-500" />
                Top Revenue Shops & Restaurants ({timeframe})
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-500">
                  {analytics.topShops.length}
                </span>
              </CardTitle>
              <span className="text-xs font-bold text-slate-400">Ranked by gross order value in selected scope</span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80">
                  <TableRow className="border-b border-slate-200 hover:bg-transparent">
                    <TableHead className="pl-6 w-[70px] text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Rank</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Merchant</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Zone / District</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Orders</TableHead>
                    <TableHead className="text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Revenue ({timeframe})</TableHead>
                    <TableHead className="pr-6 text-[11px] font-black uppercase tracking-widest text-slate-500 h-12">Trend</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analytics.topShops.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-44 text-center">
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">
                          No orders recorded in this period
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    analytics.topShops.slice(0, 15).map((shop, idx) => {
                      const shopDelta = calcDelta(shop.currRev, shop.prevRev);
                      return (
                        <TableRow
                          key={shop.key}
                          className={`border-b border-slate-100 transition-colors hover:bg-orange-50/40 ${
                            idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"
                          }`}
                        >
                          <TableCell className="py-4 pl-6">
                            <span
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black ${
                                idx === 0
                                  ? "bg-orange-500 text-white shadow-sm"
                                  : idx === 1
                                  ? "bg-slate-800 text-white"
                                  : idx === 2
                                  ? "bg-amber-200 text-amber-900"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              #{idx + 1}
                            </span>
                          </TableCell>
                          <TableCell className="py-4">
                            <div className="flex flex-col">
                              <span className="font-black text-sm text-slate-900">{shop.shopName}</span>
                              <span className="text-[11px] font-bold text-slate-400">
                                {shop.ownerName} · {shop.type}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="py-4">
                            <span className="text-xs font-bold text-slate-700">{shop.zoneName}</span>
                            <span className="block text-[11px] font-medium text-slate-400">{shop.districtName}</span>
                          </TableCell>
                          <TableCell className="py-4 font-black text-sm text-slate-800">
                            {shop.orders}{" "}
                            <span className="text-[11px] font-bold text-emerald-600">({shop.delivered} del.)</span>
                          </TableCell>
                          <TableCell className="py-4 font-black text-[15px] text-slate-900">
                            ₹{shop.currRev.toLocaleString("en-IN")}
                          </TableCell>
                          <TableCell className="py-4 pr-6">
                            <DeltaBadge delta={shopDelta} suffix="" />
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
  );
}