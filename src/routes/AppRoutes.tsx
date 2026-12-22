import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import RoleProtectedRoute from "@/components/auth/RoleProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { HOME } from "@/lib/navigation";
import { PERMISSIONS, ROLES } from "@/lib/permissions";
import ActivityLog from "@/pages/ActivityLog";
import AdminManagement from "@/pages/AdminManagement";
import DailyRates from "@/pages/DailyRates";
import Dashboard from "@/pages/Dashboard";
import DeliveryPartners from "@/pages/DeliveryPartners";
import DriverKyc from "@/pages/DriverKyc";
import Login from "@/pages/login";
import OrderDetails from "@/pages/OrderDetails";
import OrderHistory from "@/pages/OrderHistory";
import PartnerDetails from "@/pages/PartnerDetails";
import PaymentHistory from "@/pages/PaymentHistory";
import Profile from "@/pages/Profile";
import RateHistory from "@/pages/RateHistory";
import Settings from "@/pages/Settings";
import ShopDetails from "@/pages/ShopDetails";
import ShopEquipmentLiveOrders from "@/pages/ShopEquipmentLiveOrders";
import ShopKyc from "@/pages/ShopKyc";
import Shops from "@/pages/ShopsAndRestaurants";
import TodayTransactions from "@/pages/TodayTransactions";
import ZonesManagement from "@/pages/ZonesManagement";
import type { AdminRole } from "@/services/admins.service";

/*
 * Pages that exist but are not in use yet: RestaurantLiveOrders (restaurants come later) and LiveOrders.
 * Settings has a route but no menu entry, because the shop app does not read those settings yet.
 */

const RoleBasedRedirect = () => {
  const { adminData } = useAuth();
  return <Navigate to={adminData ? HOME[adminData.role] || "/login" : "/login"} replace />;
};

const allow = (roles: AdminRole[]) => <RoleProtectedRoute allowedRoles={roles} />;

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
          {ROLES.map((role) => (
            <Route key={role} element={allow([role])}><Route path={HOME[role]} element={<Dashboard />} /></Route>
          ))}

          <Route element={allow(ROLES)}>
            <Route path="/live-orders" element={<Navigate to="/live-orders/shops" replace />} />
            <Route path="/live-orders/shops" element={<ShopEquipmentLiveOrders />} />
            <Route path="/live-orders/:orderNo" element={<OrderDetails />} />
            <Route path="/order-history" element={<OrderHistory />} />
            <Route path="/order-history/:orderNo" element={<OrderDetails />} />
            <Route path="/today-transactions" element={<TodayTransactions />} />
            <Route path="/payment-history" element={<PaymentHistory />} />
            <Route path="/rates" element={<DailyRates />} />
            <Route path="/rate-history" element={<RateHistory />} />
            <Route path="/shops" element={<Shops />} />
            <Route path="/shops/:uid" element={<ShopDetails />} />
            <Route path="/delivery-partners" element={<DeliveryPartners />} />
            <Route path="/delivery-partners/:id" element={<PartnerDetails />} />
          </Route>
          <Route element={allow(PERMISSIONS.reviewKyc)}><Route path="/shop-kyc" element={<ShopKyc />} /><Route path="/driver-kyc" element={<DriverKyc />} /></Route>
          <Route element={allow(PERMISSIONS.manageZones)}><Route path="/zones" element={<ZonesManagement />} /></Route>
          <Route element={allow(PERMISSIONS.manageAdmins)}><Route path="/admins" element={<AdminManagement />} /></Route>
          <Route element={allow(PERMISSIONS.viewActivity)}><Route path="/activity" element={<ActivityLog />} /></Route>
          <Route element={allow(["SUPER_ADMIN"])}><Route path="/settings" element={<Settings />} /></Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
