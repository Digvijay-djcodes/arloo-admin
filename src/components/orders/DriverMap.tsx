import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Panel, Pill } from "@/components/common/ui";
import type { GeoPoint } from "@/context/DataContext";

/** One open shop of the trip, in the order the driver goes (from the server). */
interface LiveStop { uid: string; n: number; lat: number | null; lng: number | null; km: number | null; min: number | null; end: number | null }

/** liveLocation/{tripId}: written by the driver app about every 30 seconds during the trip. Admins only. */
interface Live {
  lat: number; lng: number; at: number; accuracy?: number | null; driverName?: string; driverPhone?: string; vehicleNo?: string;
  /** Every open shop, in order, and the road through all of them (OpenRouteService). routeEnds[i]: where leg i ends. */
  stops?: LiveStop[]; routePts?: number[] | null; routeEnds?: number[] | null; routeOk?: boolean;
}

const TRUCK = '<path fill="#fff" d="M20,8h-3L17,4L3,4c-1.1,0 -2,0.9 -2,2v11h2c0,1.66 1.34,3 3,3s3,-1.34 3,-3h6c0,1.66 1.34,3 3,3s3,-1.34 3,-3h2v-5l-3,-4zM6,18.5c-0.83,0 -1.5,-0.67 -1.5,-1.5s0.67,-1.5 1.5,-1.5 1.5,0.67 1.5,1.5 -0.67,1.5 -1.5,1.5zM19.5,9.5l1.96,2.5L17,12L17,9.5h2.5zM18,18.5c-0.83,0 -1.5,-0.67 -1.5,-1.5s0.67,-1.5 1.5,-1.5 1.5,0.67 1.5,1.5 -0.67,1.5 -1.5,1.5z"/>';
const SHOP = '<path fill="#fff" d="M20,4H4v2h16V4zM21,14v-2l-1,-5H4l-1,5v2h1v6h10v-6h4v6h2v-6h1zM12,18H6v-4h6v4z"/>';
const pin = (svg: string, fill: string, size = 40) => L.divIcon({
  className: "",
  html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${fill};border:3px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.35)"><svg viewBox="0 0 24 24" width="${size * 0.55}" height="${size * 0.55}">${svg}</svg></div>`,
  iconSize: [size, size], iconAnchor: [size / 2, size / 2],
});

function ago(ms: number) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s} sec ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}
const km = (a: GeoPoint, b: GeoPoint) => {
  const r = (d: number) => (d * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
};

const num = (n: number, fill: string, size = 30) => L.divIcon({
  className: "",
  html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${fill};border:3px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.3);color:#fff;font:800 13px system-ui">${n}</div>`,
  iconSize: [size, size], iconAnchor: [size / 2, size / 2],
});

/**
 * Where the driver of this order is now, on OpenStreetMap: the road through the trip's shops in the driver's
 * order, blue up to this order's shop. Only while the trip runs.
 */
export default function DriverMap({ tripId, shopUid, shop: orderShop, shopName }: { tripId: string; shopUid: string; shop?: GeoPoint; shopName: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const truck = useRef<L.Marker | null>(null);
  const pins = useRef<L.LayerGroup | null>(null);
  const road = useRef<L.Polyline | null>(null);
  const after = useRef<L.Polyline | null>(null);
  const framed = useRef(false);
  const [live, setLive] = useState<Live | null | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => onSnapshot(doc(db, "liveLocation", tripId),
    (snap) => setLive(snap.exists() ? (snap.data() as Live) : null),
    () => setLive(null)), [tripId]);
  // "2 min ago" keeps counting between updates
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);

  useEffect(() => {
    if (!box.current || map.current || !live) return;
    const m = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([live.lat, live.lng], 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    after.current = L.polyline([], { color: "#94A3B8", weight: 5, opacity: 0.9, dashArray: "8 10", lineCap: "round" }).addTo(m);
    road.current = L.polyline([], { color: "#1E88E5", weight: 6, opacity: 0.85, lineCap: "round" }).addTo(m);
    pins.current = L.layerGroup().addTo(m);
    truck.current = L.marker([live.lat, live.lng], { icon: pin(TRUCK, "#C93C34", 44), zIndexOffset: 1000 }).addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; truck.current = null; pins.current = null; road.current = null; after.current = null; framed.current = false; };
  }, [live ? "on" : "off"]); // eslint-disable-line react-hooks/exhaustive-deps

  const stops = live?.stops ?? [];
  const mine = stops.find((s) => s.uid === shopUid);
  // This order's shop: from the trip, else from the shop's profile
  const shop: GeoPoint | undefined = mine && mine.lat != null && mine.lng != null ? { lat: mine.lat, lng: mine.lng } : orderShop;
  const pts = live?.routeOk && live.routePts && live.routePts.length >= 4 ? live.routePts : null;
  const full = pts ? Array.from({ length: pts.length / 2 }, (_, i) => [pts[i * 2], pts[i * 2 + 1]] as [number, number]) : [];
  // The driver is on the way to the first shop: cut the road there, at the point nearest to the driver
  let near = 0;
  if (live && full.length) {
    const last = Math.min(live.routeEnds?.[0] ?? full.length - 1, full.length - 1);
    let best = Infinity;
    for (let i = 0; i <= last; i++) { const d = km({ lat: live.lat, lng: live.lng }, { lat: full[i][0], lng: full[i][1] }); if (d < best) { best = d; near = i; } }
  }
  const myEnd = mine?.end ?? null;
  // Distance and time left to this shop: the server's figures less the road already driven
  let leftKm: number | null = null, leftMin: number | null = null;
  if (mine && mine.km != null) {
    let done = 0;
    for (let i = 1; i <= near && i < full.length; i++) done += km({ lat: full[i - 1][0], lng: full[i - 1][1] }, { lat: full[i][0], lng: full[i][1] });
    leftKm = Math.max(0, mine.km - done);
    if (mine.min != null) {
      const wait = (mine.n - 1) * 10;
      leftMin = Math.round(Math.max(0, mine.min - wait) * (mine.km > 0 ? leftKm / mine.km : 0)) + wait;
    }
  }

  useEffect(() => {
    const m = map.current;
    if (!live || !m || !truck.current || !road.current || !after.current || !pins.current) return;
    truck.current.setLatLng([live.lat, live.lng]);
    truck.current.bindTooltip(`${live.driverName || "Driver"}${live.vehicleNo ? ` · ${live.vehicleNo}` : ""}`);
    pins.current.clearLayers();
    for (const s of stops) {
      if (s.lat == null || s.lng == null) continue;
      const me = s.uid === shopUid;
      L.marker([s.lat, s.lng], { icon: me ? pin(SHOP, "#2E7D32", 38) : num(s.n, "#64748B"), zIndexOffset: me ? 500 : 0 })
        .bindTooltip(me ? `${s.n}. ${shopName} (this order)` : `Stop ${s.n} of this trip`).addTo(pins.current);
    }
    if (!mine && shop) L.marker([shop.lat, shop.lng], { icon: pin(SHOP, "#2E7D32", 38) }).bindTooltip(shopName).addTo(pins.current);

    const here: [number, number] = [live.lat, live.lng];
    let blue: [number, number][] = [];
    let grey: [number, number][] = [];
    if (full.length) {
      const upTo = myEnd != null ? Math.min(myEnd, full.length - 1) : full.length - 1;
      blue = [here, ...full.slice(near + 1, upTo + 1)];
      grey = myEnd != null && upTo < full.length - 1 ? full.slice(upTo) : [];
    } else if (shop) blue = [here, [shop.lat, shop.lng]];
    road.current.setLatLngs(blue);
    road.current.setStyle({ dashArray: full.length ? undefined : "8 10" });
    after.current.setLatLngs(grey);
    if (!framed.current && (blue.length > 1 || stops.length)) {
      framed.current = true;
      // The box was hidden until the first place came, so Leaflet must measure it again first
      m.invalidateSize();
      const b = L.latLngBounds([here, ...blue]);
      for (const s of stops) if (s.lat != null && s.lng != null) b.extend([s.lat, s.lng]);
      m.fitBounds(b.pad(0.1), { maxZoom: 16 });
    } else if (!blue.length && !stops.length) m.panTo(here);
  }, [live, shop?.lat, shop?.lng, shopUid]); // eslint-disable-line react-hooks/exhaustive-deps

  const old = live ? now - live.at > 5 * 60_000 : false;
  const open = stops.length;
  return (
    <Panel title="Driver live">
      <div className="p-5">
      {live === undefined && <p className="text-sm font-medium text-slate-500">Looking for the driver…</p>}
      {live === null && <p className="text-sm font-medium text-slate-500">No location yet. It comes once the driver's app sends it, about every 30 seconds during the trip.</p>}
      {live && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-bold text-slate-900">{live.driverName || "Driver"}{live.vehicleNo && ` · ${live.vehicleNo}`}</span>
            <Pill tone={old ? "amber" : "green"}>{old ? `Last seen ${ago(live.at)}` : `Updated ${ago(live.at)}`}</Pill>
            {mine && open > 1 && <Pill tone="slate">Stop {mine.n} of {open}{mine.n > 1 ? ` · ${mine.n - 1} shop${mine.n > 2 ? "s" : ""} first` : " · next"}</Pill>}
            {shop && pts && leftKm != null && <Pill tone="blue">{leftKm.toFixed(1)} km by road{leftMin != null && ` · about ${leftMin} min`}</Pill>}
            {shop && !pts && <Pill tone="blue">{km({ lat: live.lat, lng: live.lng }, shop).toFixed(1)} km from the shop (straight line)</Pill>}
            {!shop && <Pill tone="amber">The shop has no map location yet</Pill>}
            {live.driverPhone && <a href={`tel:${live.driverPhone}`} className="ml-auto font-bold text-orange-600 hover:underline">Call {live.driverPhone}</a>}
          </div>
          {open > 1 && <p className="text-xs font-medium text-slate-500">Shops are in the quickest order from where the driver is. Blue: the road to this shop. Grey: the rest of the trip.</p>}
          {old && <p className="text-xs font-semibold text-amber-700">The driver's phone has not sent a place for a while: it may be off, out of network, or the location is switched off.</p>}
        </div>
      )}
      <div ref={box} className={live ? "mt-3 h-80 w-full overflow-hidden rounded-xl border border-slate-200" : "hidden"} />
      </div>
    </Panel>
  );
}
