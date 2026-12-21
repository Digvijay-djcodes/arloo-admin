import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { useAuth } from "@/context/AuthContext";

import DashboardLayout from "@/components/layout/DashboardLayout";
import Dashboard from "@/pages/Dashboard";
import OrderHistory from "@/pages/OrderHistory";
import OrderDetails from "@/pages/OrderDetails";
import Login from "@/pages/login";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import Shops from "@/pages/ShopsAndRestaurants";
import Profile from "@/pages/Profile";
import RateHistory from "@/pages/RateHistory";
import Settings from "@/pages/Settings";
import DailyRates from "@/pages/DailyRates";
import PaymentHistory from "@/pages/PaymentHistory";
import TodayTransactions from "@/pages/TodayTransactions";
import RoleProtectedRoute from "@/components/auth/RoleProtectedRoute";
import DeliveryPartners from "@/pages/DeliveryPartners";
import ShopEquipmentLiveOrders from "@/pages/ShopEquipmentLiveOrders";
import AdminManagement from "@/pages/AdminManagement";
import ZonesManagement from "@/pages/ZonesManagement";

const RoleBasedRedirect = () => {
  const { adminData, loading } = useAuth();
  if (loading) return null;

  const homeByRole: Record<string, string> = {
    SUPER_ADMIN: "/super-dashboard",
    STATE_ADMIN: "/state-dashboard",
    REGIONAL_ADMIN: "/regional-dashboard",
    DISTRICT_ADMIN: "/district-dashboard",
    ZONE_ADMIN: "/zone-dashboard",
  };

  const target = adminData?.role ? homeByRole[adminData.role] : undefined;
  return <Navigate to={target || "/login"} replace />;
};

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-center"
        richColors
        toastOptions={{
          style: {
            borderRadius: "14px",
            boxShadow: "0 8px 40px rgba(0, 0, 0, 0.08)",
            border: "1px solid rgba(226, 232, 240, 0.8)",
            padding: "14px 18px",
          },
          classNames: {
            toast: "font-sans",
            title: "text-[14px] font-bold text-slate-900 tracking-tight",
            description: "text-[13px] font-medium text-slate-500 mt-0.5",
            icon: "mr-1",
          },
        }}
      />

      <Routes>
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
          <Route path="/" element={<RoleBasedRedirect />} />
          <Route path="/profile" element={<Profile />} />

          {/* Role Dashboards */}
          <Route element={<RoleProtectedRoute allowedRoles={["SUPER_ADMIN"]} />}>
            <Route path="/super-dashboard" element={<Dashboard />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route element={<RoleProtectedRoute allowedRoles={["STATE_ADMIN"]} />}>
            <Route path="/state-dashboard" element={<Dashboard />} />
          </Route>
          <Route element={<RoleProtectedRoute allowedRoles={["REGIONAL_ADMIN"]} />}>
            <Route path="/regional-dashboard" element={<Dashboard />} />
          </Route>
          <Route element={<RoleProtectedRoute allowedRoles={["DISTRICT_ADMIN"]} />}>
            <Route path="/district-dashboard" element={<Dashboard />} />
          </Route>
          <Route element={<RoleProtectedRoute allowedRoles={["ZONE_ADMIN"]} />}>
            <Route path="/zone-dashboard" element={<Dashboard />} />
          </Route>

          {/* Super & State Admin Setup + Payments */}
          <Route element={<RoleProtectedRoute allowedRoles={["SUPER_ADMIN", "STATE_ADMIN"]} />}>
            <Route path="/zones" element={<ZonesManagement />} />
            <Route path="/admins" element={<AdminManagement />} />
            <Route path="/payment-history" element={<PaymentHistory />} />
          </Route>

          {/* Super, State, Regional & District Ledgers & Rates */}
          <Route element={<RoleProtectedRoute allowedRoles={["SUPER_ADMIN", "STATE_ADMIN", "REGIONAL_ADMIN", "DISTRICT_ADMIN"]} />}>
            <Route path="/today-transactions" element={<TodayTransactions />} />
            <Route path="/rates" element={<DailyRates />} />
            <Route path="/rate-history" element={<RateHistory />} />
          </Route>

          {/* All 5 Roles: Live Operations, Delivery Partners, Shops & History */}
          <Route element={<RoleProtectedRoute allowedRoles={["SUPER_ADMIN", "STATE_ADMIN", "REGIONAL_ADMIN", "DISTRICT_ADMIN", "ZONE_ADMIN"]} />}>
            <Route path="/live-orders/shops" element={<ShopEquipmentLiveOrders />} />
            <Route path="/live-orders/:orderNo" element={<OrderDetails />} />
            <Route path="/delivery-partners" element={<DeliveryPartners />} />
            <Route path="/shops" element={<Shops />} />
            <Route path="/order-history" element={<OrderHistory />} />
            <Route path="/order-history/:orderNo" element={<OrderDetails />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}