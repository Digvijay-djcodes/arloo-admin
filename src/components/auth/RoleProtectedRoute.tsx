import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import type { AdminRole } from "@/services/admins.service";

interface RoleProtectedRouteProps {
  allowedRoles: AdminRole[];
}

export default function RoleProtectedRoute({ allowedRoles }: RoleProtectedRouteProps) {
  const { adminData, loading } = useAuth();

  // Wait for Firebase to figure out who this is
  if (loading) {
    return <div className="flex h-screen w-full items-center justify-center bg-slate-50 animate-pulse" />;
  }

  // VULNERABILITY FIX: If they have no role, or their role is NOT in the allowed list,
  // kick them back to the root (which will auto-redirect them to their safe home page)
  if (!adminData?.role || !allowedRoles.includes(adminData.role)) {
    console.warn(`SECURITY: Unauthorized access attempt blocked for role: ${adminData?.role}`);
    return <Navigate to="/" replace />;
  }

  // If they pass the check, render the page
  return <Outlet />;
}