import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle, CheckCircle2, ClipboardCheck, Clock, IdCard, IndianRupee, MapPin, PackageX, Receipt, RotateCcw, ShieldAlert, UserPlus, Users,
} from "lucide-react";
import { StatCard, type Tone } from "@/components/common/ui";
import { useLive, useMyDistricts } from "@/context/DataContext";
import { coverageGaps } from "@/lib/coverage";
import { fleetCases } from "@/lib/fleet";
import { dayLabel, todayKey } from "@/lib/format";
import { isFailed, isLate, payState, productKind } from "@/lib/orders";
import { can } from "@/lib/permissions";
import { subscribeToAdmins, type AdminRecord } from "@/services/admins.service";
import { effectiveDay, isRateSet } from "@/services/rates.service";

interface Task { label: string; count: number; hint: string; to: string; icon: React.ElementType; tone: Tone }

/** What the admin has to do now. Only what is waiting is shown; a click opens that list. */
export default function WorkList() {
  const navigate = useNavigate();
  const { orders, shops, rates, scope, directory, partners, drivers, vehicles } = useLive();
  const districts = useMyDistricts();
  const role = scope?.role;
  const [admins, setAdmins] = useState<AdminRecord[] | null>(null);
  const seesAdmins = can(role, "manageAdmins");
  useEffect(() => (seesAdmins ? subscribeToAdmins(setAdmins) : undefined), [seesAdmins]);

  const count = (test: (o: (typeof orders)[number]) => boolean) => orders.filter(test).length;
  const withShops = new Set(shops.map((s) => s.territory.districtId));
  const day = effectiveDay();

  const tasks = ([
    { label: "Confirm orders", count: count((o) => o.status === "PLACED"), hint: "new orders waiting", to: "/live-orders/shops?view=new", icon: AlertCircle, tone: "orange" },
    { label: "Assign drivers", count: count((o) => o.status === "CONFIRMED"), hint: "confirmed, no driver", to: "/live-orders/shops?view=driver", icon: UserPlus, tone: "amber" },
    { label: "Failed deliveries", count: count((o) => isFailed(o)), hint: "driver came back, plan again", to: "/live-orders/shops?view=failed", icon: PackageX, tone: "rose" },
    { label: "Late deliveries", count: count((o) => isLate(o)), hint: "delivery day has passed", to: "/live-orders/shops?view=late", icon: Clock, tone: "rose" },
    ...(can(role, "editRates") ? [{
      label: "Set rates", count: districts.filter((d) => withShops.has(d.id) && !isRateSet(rates.get(d.id))).length,
      hint: `districts, for ${day === todayKey() ? "today" : dayLabel(day)}`, to: "/rates", icon: IndianRupee, tone: "purple",
    }] : []),
    ...(can(role, "reviewKyc") ? [{
      label: "Shop KYC", count: shops.filter((s) => s.kyc?.status === "PENDING_REVIEW").length, hint: "shops waiting", to: "/shop-kyc", icon: ClipboardCheck, tone: "blue",
    }, {
      label: "Driver KYC", count: fleetCases(partners, drivers, vehicles).filter((c) => c.status === "PENDING_REVIEW").length, hint: "owners, vehicles, drivers", to: "/driver-kyc", icon: IdCard, tone: "blue",
    }] : []),
    ...(can(role, "manageZones") ? [{
      label: "Shops without zone", count: shops.filter((s) => !s.territory.zoneId).length, hint: "give them a zone", to: "/shops?zone=NONE", icon: MapPin, tone: "amber",
    }] : []),
    { label: "Cage bills", count: count((o) => o.status === "DELIVERED" && productKind(o) === "CAGE" && payState(o) === "NO_BILL"), hint: "delivered, no bill yet", to: "/order-history?pay=NO_BILL", icon: Receipt, tone: "purple" },
    ...(can(role, "settleRefunds") ? [{
      label: "Refunds", count: count((o) => o.refundStatus === "PENDING"), hint: "cancelled after payment", to: "/today-transactions?tab=REFUND", icon: RotateCcw, tone: "rose",
    }] : []),
    ...(admins ? [{
      label: "Areas without admin", count: coverageGaps(directory, admins, shops).length, hint: "have shops, no own admin", to: "/admins?tab=gaps", icon: role === "SUPER_ADMIN" ? ShieldAlert : Users, tone: "slate",
    }] : []),
  ] as Task[]).filter((t) => t.count > 0);

  return (
    <section aria-label="To do now">
      <h3 className="mb-3 text-lg font-black text-slate-900">To do now</h3>
      {tasks.length === 0 ? (
        <div className="flex items-center gap-3 rounded-[24px] border border-emerald-200 bg-emerald-50 p-5 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5" /> Nothing is waiting for you.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {tasks.map((t) => (
            <StatCard key={t.label} label={t.label} value={t.count} hint={t.hint} icon={t.icon} tone={t.tone} onClick={() => navigate(t.to)} />
          ))}
        </div>
      )}
    </section>
  );
}
