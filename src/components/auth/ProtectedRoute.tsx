import { Navigate } from "react-router-dom";
import { auth } from "@/lib/firebase";

export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!auth.currentUser) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}