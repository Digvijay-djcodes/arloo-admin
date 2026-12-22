import {
  Activity, Banknote, ClipboardCheck, CreditCard, History, IdCard, IndianRupee, LayoutDashboard, MapPin, ScrollText,
  ShieldCheck, Store, Truck, Users,
} from "lucide-react";
import { PERMISSIONS, ROLES } from "@/lib/permissions";
import type { AdminRole } from "@/services/admins.service";

export const HOME: Record<AdminRole, string> = {
  SUPER_ADMIN: "/super-dashboard",
  STATE_ADMIN: "/state-dashboard",
  REGIONAL_ADMIN: "/regional-dashboard",
  DISTRICT_ADMIN: "/district-dashboard",
  ZONE_ADMIN: "/zone-dashboard",
};

export interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  section: "Daily work" | "Money" | "Network" | "Control";
  roles: AdminRole[];
}

const ITEMS: NavItem[] = [
  { label: "Live Orders", path: "/live-orders/shops", icon: Activity, section: "Daily work", roles: ROLES },
  { label: "Order History", path: "/order-history", icon: History, section: "Daily work", roles: ROLES },
  { label: "Shop KYC", path: "/shop-kyc", icon: ClipboardCheck, section: "Daily work", roles: PERMISSIONS.reviewKyc },
  { label: "Driver KYC", path: "/driver-kyc", icon: IdCard, section: "Daily work", roles: PERMISSIONS.reviewKyc },
  { label: "Today's Transactions", path: "/today-transactions", icon: Banknote, section: "Money", roles: ROLES },
  { label: "Payment History", path: "/payment-history", icon: CreditCard, section: "Money", roles: ROLES },
  { label: "Daily Rates", path: "/rates", icon: IndianRupee, section: "Money", roles: ROLES },
  { label: "Rate History", path: "/rate-history", icon: History, section: "Money", roles: ROLES },
  { label: "Shops", path: "/shops", icon: Store, section: "Network", roles: ROLES },
  { label: "Delivery Partners", path: "/delivery-partners", icon: Truck, section: "Network", roles: ROLES },
  { label: "Zones", path: "/zones", icon: MapPin, section: "Network", roles: PERMISSIONS.manageZones },
  { label: "Admins", path: "/admins", icon: Users, section: "Control", roles: PERMISSIONS.manageAdmins },
  { label: "Activity", path: "/activity", icon: ScrollText, section: "Control", roles: PERMISSIONS.viewActivity },
];

export const SECTIONS: NavItem["section"][] = ["Daily work", "Money", "Network", "Control"];

export const navFor = (role: AdminRole | undefined): NavItem[] => ITEMS.filter((i) => role && i.roles.includes(role));

export const DASHBOARD_ICON = LayoutDashboard;
export const PROFILE_ICON = ShieldCheck;
