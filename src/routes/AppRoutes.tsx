import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner"; 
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

export default function AppRoutes() {
  return (
    <BrowserRouter>
      {/* 
        TOASTER:
      */}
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
            icon: 'mr-1', // Gives the icon a tiny bit more breathing room
          }
        }}
      />
      
      <Routes>
        <Route path="/login" element={<Login />} />
        
        <Route element={<ProtectedRoute> <DashboardLayout /> </ProtectedRoute>}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/live-orders" element={<LiveOrders />} />
          <Route path="/live-orders/:orderNo" element={<OrderDetails />} />
          <Route path="/order-history" element={<OrderHistory />} />
          <Route path="/order-history/:orderNo" element={<OrderDetails />} />
          <Route path="/shops" element={<Shops />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/rate-history" element={<RateHistory />} />
          <Route path="/settings" element={<Settings/>} />
          <Route path="/daily-rates" element={<DailyRates/>} />
          <Route path="/payment-history" element={<PaymentHistory />} />
          <Route path="/today-transactions" element={<TodayTransactions />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}