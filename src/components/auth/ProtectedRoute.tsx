import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth(); 

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <div className="animate-pulse text-slate-400 font-bold uppercase tracking-widest text-sm flex items-center gap-2">
           Verifying Secure Session...
        </div>
      </div>
    );
  }

  // If tab was closed or the 15-minute idle timeout triggered, they get kicked out.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}