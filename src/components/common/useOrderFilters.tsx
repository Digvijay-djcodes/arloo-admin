import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Select, type Option } from "@/components/common/ui";
import { useLive, useMyDistricts, useMyZones, type LiveOrder } from "@/context/DataContext";
import { PAY_LABEL, payState, productKind, type PayState, type ProductKind } from "@/lib/orders";
import type { Territory } from "@/types/territory";

export const ALL = "ALL";
export const NO_ZONE = "NONE";

const KINDS: Record<ProductKind, string> = { CHICKEN: "Chicken", CAGE: "Cages", EGG: "Eggs", MUTTON: "Mutton", EQUIPMENT: "Equipment" };

/** State, district and zone filter, only as far as there is something to choose. */
export function usePlaceFilter(start = ALL) {
  const { scope, directory } = useLive();
  const allDistricts = useMyDistricts();
  const zones = useMyZones();
  const [state, setState] = useState(ALL);
  const [district, setDistrict] = useState(ALL);
  const [zone, setZone] = useState(start);

  // States of the admin's area: more than one only for those above a state (the Super Admin)
  const states = useMemo(() => {
    const ids = new Set(allDistricts.map((d) => d.stateId));
    return directory.states.filter((s) => ids.has(s.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [allDistricts, directory]);
  const districts = state === ALL ? allDistricts : allDistricts.filter((d) => d.stateId === state);
  const zoneOptions: Option[] = [
    { label: "All zones", value: ALL },
    ...zones.filter((z) => (state === ALL || z.stateId === state) && (district === ALL || z.districtId === district))
      .map((z) => ({ label: district === ALL && districts.length > 1 ? `${z.name} · ${z.districtName}` : z.name, value: z.id })),
    { label: "No zone", value: NO_ZONE },
  ];
  return {
    active: state !== ALL || district !== ALL || zone !== ALL,
    key: `${state}|${district}|${zone}`,
    clear: () => { setState(ALL); setDistrict(ALL); setZone(ALL); },
    matches: (t: Territory) => (state === ALL || t.stateId === state)
      && (district === ALL || t.districtId === district)
      && (zone === ALL || (zone === NO_ZONE ? !t.zoneId : t.zoneId === zone)),
    controls: scope?.role === "ZONE_ADMIN" ? null : (
      <>
        {states.length > 1 && (
          <Select
            label="State" value={state} onChange={(v) => { setState(v); setDistrict(ALL); setZone(ALL); }} className="sm:w-48"
            options={[{ label: "All states", value: ALL }, ...states.map((s) => ({ label: s.name, value: s.id }))]}
          />
        )}
        {districts.length > 1 && (
          <Select
            label="District" value={district} onChange={(v) => { setDistrict(v); setZone(ALL); }} className="sm:w-48"
            options={[{ label: "All districts", value: ALL }, ...districts.map((d) => ({ label: d.name, value: d.id }))]}
          />
        )}
        <Select label="Zone" value={zone} onChange={setZone} options={zoneOptions} className="sm:w-48" />
      </>
    ),
  };
}

/** Search, place, product and payment: the filters every list of orders shares. */
export function useOrderFilters(options: { payment?: boolean } = {}) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("search") || "");
  // A search from the header while the page is already open
  const asked = params.get("search") || "";
  const [seen, setSeen] = useState(asked);
  if (asked !== seen) {
    setSeen(asked);
    setSearch(asked);
  }
  const [kind, setKind] = useState(ALL);
  const [pay, setPay] = useState(params.get("pay") || ALL);
  const place = usePlaceFilter(params.get("zone") || ALL);

  const text = search.trim().toLowerCase();
  const matches = (o: LiveOrder) =>
    (!text || `${o.orderNo} ${o.shopName} ${o.ownerName} ${o.ownerPhone}`.toLowerCase().includes(text))
    && place.matches(o.territory) && (kind === ALL || productKind(o) === kind) && (pay === ALL || payState(o) === pay);

  const payOptions = useMemo(() => (["DUE", "NO_BILL", "CASH", "ONLINE", "CREDIT"] as PayState[])
    .map((p) => ({ label: PAY_LABEL[p], value: p as string })), []);

  return {
    search, setSearch, matches,
    active: Boolean(text) || place.active || kind !== ALL || pay !== ALL,
    key: `${text}|${place.key}|${kind}|${pay}`,
    clear: () => { setSearch(""); setKind(ALL); setPay(ALL); place.clear(); setParams({}, { replace: true }); },
    controls: (
      <>
        {place.controls}
        <Select label="Product" value={kind} onChange={setKind} className="sm:w-40"
          options={[{ label: "All products", value: ALL }, ...Object.entries(KINDS).map(([value, label]) => ({ label, value }))]} />
        {options.payment && (
          <Select label="Payment" value={pay} onChange={setPay} className="sm:w-44"
            options={[{ label: "All payments", value: ALL }, ...payOptions]} />
        )}
      </>
    ),
  };
}
