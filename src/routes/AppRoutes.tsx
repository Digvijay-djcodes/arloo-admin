import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner"; 
import { useAuth } from "@/context/AuthContext"; // We need this for the smart redirect

import DashboardLayout from "@/components/layout/DashboardLayout";
import Dashboard from "@/pages/Dashboard";
import LiveOrders from "@/pages/LiveOrders";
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
import RestaurantLiveOrders from "@/pages/RestaurantLiveOrders";
import AdminManagement from "@/pages/AdminManagement";

// 1. THE SMART REDIRECT COMPONENT
// This checks who logged in, and sends them to their correct home page.
const RoleBasedRedirect = () => {
  const { adminData, loading } = useAuth();
  
  if (loading) return null; // Let the ProtectedRoute handle loading state
  
  if (adminData?.role === "SUPER_ADMIN") return <Navigate to="/super-dashboard" replace />;
  if (adminData?.role === "DISTRICT_ADMIN") return <Navigate to="/district-dashboard" replace />;
  if (adminData?.role === "ZONE_ADMIN") return <Navigate to="/zone-dashboard" replace />;
  
  // Fallback if they have no role
  return <Navigate to="/login" replace />;
};

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Toaster 
        position="top-center" 
        richColors 
        toastOptions={{
          style: {
            borderRadius: '14px',
            boxShadow: '0 8px 40px rgba(0, 0, 0, 0.08)',
            border: '1px solid rgba(226, 232, 240, 0.8)',
            padding: '14px 18px',
          },
          classNames: {
            toast: 'font-sans',
            title: 'text-[14px] font-bold text-slate-900 tracking-tight',
            description: 'text-[13px] font-medium text-slate-500 mt-0.5',
            icon: 'mr-1',
          }
        }}
      />
      
<Routes>
        <Route path="/login" element={<Login />} />
        
        {/* Level 1 Security: Must be logged in */}
        <Route element={<ProtectedRoute> <DashboardLayout /> </ProtectedRoute>}>
          
          <Route path="/" element={<RoleBasedRedirect />} />
          
          {/* Dashboards (Allowed for their respective roles) */}
          <Route path="/super-dashboard" element={<Dashboard />} />
          <Route path="/district-dashboard" element={<Dashboard />} />
          <Route path="/zone-dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings/>} />

          {/* ========================================== */}
          {/* LEVEL 2 SECURITY: STRICT ROLE LOCKDOWNS    */}
          {/* ========================================== */}

          {/* 🔴 SUPER ADMIN ONLY ROUTES */}
          <Route element={<RoleProtectedRoute allowedRoles={["SUPER_ADMIN"]} />}>
            <Route path="/zones" element={<div>Zone Management Construction Site 🚧</div>} />
            <Route path="/admins" element={<AdminManagement />} />
            <Route path="/today-transactions" element={<TodayTransactions />} />
            <Route path="/payment-history" element={<PaymentHistory />} />
          </Route>

          {/* 🔵 DISTRICT ADMIN ONLY ROUTES */}
          <Route element={<RoleProtectedRoute allowedRoles={["DISTRICT_ADMIN"]} />}>
            <Route path="/rates" element={<DailyRates />} />
            <Route path="/rate-history" element={<RateHistory />} />
          </Route>

          {/* 🟠 ZONE ADMIN ONLY ROUTES */}
          <Route element={<RoleProtectedRoute allowedRoles={["ZONE_ADMIN"]} />}>
            <Route path="/live-orders/restaurants" element={<RestaurantLiveOrders />} />
            <Route path="/live-orders/shops" element={<ShopEquipmentLiveOrders />} />
            <Route path="/live-orders/:orderNo" element={<OrderDetails />} />
            <Route path="/delivery-partners" element={<DeliveryPartners />} />
          </Route>

          {/* 🟡 SHARED ROUTES (Super & Zone) */}
          <Route element={<RoleProtectedRoute allowedRoles={["SUPER_ADMIN", "ZONE_ADMIN"]} />}>
            <Route path="/order-history" element={<OrderHistory />} />
            <Route path="/order-history/:orderNo" element={<OrderDetails />} />
          </Route>

        </Route>
      </Routes>
    </BrowserRouter>
  );
}