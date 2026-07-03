import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAuth, setPersistence, browserSessionPersistence } from "firebase/auth";
import {
  User,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  Package,
  MapPin,
  Users,
  TrendingUp,
  ShieldCheck,
} from "lucide-react";

import { loginWithEmployeeId } from "@/services/auth.service";
import ArloLogo from "@/assets/arlo_icon.png";

const FEATURES = [
  { icon: Package, title: "Orders", subtitle: "Management" },
  { icon: MapPin, title: "Zones", subtitle: "Administration" },
  { icon: Users, title: "Delivery", subtitle: "Partners" },
  { icon: TrendingUp, title: "Daily", subtitle: "Rates" },
];

export default function Login() {
  const navigate = useNavigate();

  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    try {
      setLoading(true);

      // Enforce tab-lifecycle security before login
      const auth = getAuth();
      await setPersistence(auth, browserSessionPersistence);

      const result = await loginWithEmployeeId(employeeId, password);

      console.log("Login Success:");

      sessionStorage.setItem("currentAdminId", result.user.uid);
      sessionStorage.setItem("currentAdminName", result.admin.employeeName);
      sessionStorage.setItem(
        "currentAdminZone",
        result.admin.zone || "Global Operations"
      );

      navigate("/");
    } catch (error: unknown) {
      console.error("Login Error:", error);
      const message = error instanceof Error ? error.message : "Login Failed";
      alert(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50">
      {/* Curve definitions — shared clip-path + glow line for the panel edge */}
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <clipPath id="arloPanelClip" clipPathUnits="objectBoundingBox">
            <path d="M0,0 L0.84,0 C0.97,0.25 0.97,0.65 0.78,1 L0,1 Z" />
          </clipPath>
          <filter id="arloGlowBlur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
      </svg>

      {/* Left Branding Panel */}
      <div className="hidden lg:block lg:w-[46%] relative h-full">
        <div
          className="absolute inset-0 overflow-hidden bg-gradient-to-br from-black via-neutral-950 to-orange-700"
          style={{ clipPath: "url(#arloPanelClip)" }}
        >
          {/* Dot grid texture */}
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(circle, rgba(255,255,255,0.4) 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />

          {/* Soft glow blobs */}
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-orange-600 rounded-full blur-3xl opacity-30" />
          <div className="absolute top-1/3 -right-32 w-[420px] h-[420px] bg-orange-500 rounded-full blur-3xl opacity-25" />
        </div>

        {/* Concentric globe-style rings */}
        <div className="absolute top-1/2 right-[-380px] w-[900px] h-[900px] border border-orange-300/15 rounded-full -translate-y-1/2 pointer-events-none" />
        <div className="absolute top-1/2 right-[-650px] w-[1300px] h-[1300px] border border-orange-300/10 rounded-full -translate-y-1/2 pointer-events-none" />
        <div className="absolute top-1/2 right-[-900px] w-[1700px] h-[1700px] border border-orange-200/[0.07] rounded-full -translate-y-1/2 pointer-events-none" />

        {/* Glow line tracing the curved edge */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <path
            d="M84,0 C97,25 97,65 78,100"
            fill="none"
            stroke="#fb923c"
            strokeWidth="2.5"
            opacity="0.45"
            filter="url(#arloGlowBlur)"
          />
          <path
            d="M84,0 C97,25 97,65 78,100"
            fill="none"
            stroke="#fed7aa"
            strokeWidth="0.4"
            opacity="0.75"
          />
        </svg>

        {/* Content */}
        <div className="relative z-10 flex flex-col h-full px-12 py-9">
          <div className="flex-1 flex flex-col justify-center">
            <div className="relative mb-8 w-fit">
              {/* soft halo behind the box */}
              <div className="absolute -inset-5 bg-orange-500/25 rounded-full blur-2xl" />

              <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-400 via-orange-500 to-red-600 shadow-lg shadow-black/40 flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-white/15 to-transparent" />
                <img
                  src={ArloLogo}
                  alt="ARLO"
                  className="relative w-14 h-14 object-contain"
                />
              </div>
            </div>

            <h1 className="text-5xl font-black text-white tracking-tight leading-none">
              ARLO
            </h1>
            <p className="text-xl font-bold text-white/90 tracking-[0.3em] mt-2 mb-5">
              ADMIN PORTAL
            </p>

            <div className="w-14 h-1 bg-orange-500 rounded-full mb-5" />

            <h2 className="text-lg font-semibold text-white mb-2">
              Poultry Operations Management System
            </h2>
            <p className="text-white/60 max-w-md mb-8 leading-relaxed text-sm">
              Centralized platform for managing orders, delivery partners,
              zones, daily rates and operational workflows.
            </p>

            <div className="grid grid-cols-2 gap-3 max-w-md">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-orange-400/25 bg-white/5 p-3.5 hover:bg-white/10 transition-colors"
                  >
                    <Icon size={18} className="text-orange-400 mb-2.5" />
                    <p className="text-white font-semibold leading-tight text-sm">
                      {feature.title}
                    </p>
                    <p className="text-white/50 text-xs">{feature.subtitle}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center gap-2 text-white/50 text-sm pt-4">
            <ShieldCheck size={14} />
            <span>
              <span className="text-white font-semibold">ARLO</span> Admin
              Portal &nbsp;•&nbsp; Version 1.0
            </span>
          </div>
        </div>
      </div>

      {/* Right Login Section */}
      <div className="flex-1 h-full overflow-y-auto flex items-center justify-center px-6 py-8 lg:p-8">
        <div className="w-full max-w-md mx-auto">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-[0_20px_60px_rgba(249,115,22,0.15)] hover:shadow-[0_25px_70px_rgba(249,115,22,0.25)] transition-all duration-300">
            {/* Logo */}
            <div className="flex justify-center mb-4">
              <img
                src={ArloLogo}
                alt="ARLO"
                className="w-12 h-12 object-contain"
              />
            </div>

            {/* Header */}
            <div className="text-center mb-2">
              <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">
                Welcome Back
              </h1>
              <p className="text-slate-500 mt-2">
                Sign in to ARLO Admin Portal
              </p>
            </div>

            <div className="flex justify-center mb-6">
              <div className="w-12 h-1 bg-orange-500 rounded-full" />
            </div>

            {/* Employee ID */}
            <div className="mb-5">
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Employee ID
              </label>

              <div className="relative">
                <User
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="Enter your Employee ID"
                  className="w-full h-12 pl-11 pr-4 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                />
              </div>
            </div>

            {/* Password */}
            <div className="mb-6">
              <label className="block mb-2 text-sm font-medium text-slate-700">
                Password
              </label>

              <div className="relative">
                <Lock
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your Password"
                  className="w-full h-12 pl-11 pr-11 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Login Button */}
            <button
              onClick={handleLogin}
              disabled={loading}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold transition-all duration-200 shadow-lg hover:shadow-xl hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 flex items-center justify-center gap-2"
            >
              {loading ? (
                "Signing In..."
              ) : (
                <>
                  Sign In
                  <ArrowRight size={18} />
                </>
              )}
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3 my-6">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400">or</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* Secure note */}
            <div className="flex items-center justify-center gap-2 text-slate-500 text-sm">
              <ShieldCheck size={16} className="text-orange-500" />
              Secure login with employee credentials
            </div>

            <button
              type="button"
              onClick={() => navigate("/setup-admin")}
              className="mt-4 w-full text-center text-sm font-semibold text-orange-600 hover:text-orange-700"
            >
              Create first admin account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
