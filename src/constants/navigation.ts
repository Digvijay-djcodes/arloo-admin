import {
  LayoutDashboard,
  ShoppingCart,
  History,
  IndianRupee,
  Store,
  User,
  MapPinned,
  ShieldCheck,
} from "lucide-react";

export const navigation = [
  {
    label: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
  },
  {
    label: "Live Orders",
    path: "/live-orders",
    icon: ShoppingCart,
  },
  {
    label: "Order History",
    path: "/order-history",
    icon: History,
  },
  {
    label: "Daily Rates",
    path: "/daily-rates",
    icon: IndianRupee,
  },
  {
    label: "Rate History",
    path: "/rate-history",
    icon: History,
  },
  {
    label: "Today's Transactions",
    path: "/today-transactions",
    icon: IndianRupee,
  },
  {
    label: "Payment History",
    path: "/payment-history",
    icon: History,
  },
  {
    label: "Shops & Restaurants",
    path: "/shops",
    icon: Store,
  },
  {
    label: "Zone Management",
    path: "/zones",
    icon: MapPinned,
  },
  {
    label: "Admin Management",
    path: "/admins",
    icon: ShieldCheck,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: User,
  },
];