/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import { getAuth, onAuthStateChanged, signOut } from "firebase/auth";
import type { User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { toast } from "sonner";
import app, { db } from "../lib/firebase";
import { normalizeAdminRecord, type AdminRecord } from "../services/admins.service";

interface AuthContextType {
  user: User | null;
  adminData: AdminRecord | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, adminData: null, loading: true });
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [adminData, setAdminData] = useState<AdminRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const timeoutRef = useRef<number | null>(null);
  const lastActivityRef = useRef<number>(0);

  const enforceLogout = useCallback(async () => {
    await signOut(getAuth(app));
    sessionStorage.clear();
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    if (user) timeoutRef.current = window.setTimeout(enforceLogout, IDLE_TIMEOUT_MS);
  }, [user, enforceLogout]);

  useEffect(() => {
    const auth = getAuth(app);
    let unsubscribeDoc: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubscribeDoc) unsubscribeDoc();
      setUser(currentUser);

      if (currentUser) {
        unsubscribeDoc = onSnapshot(doc(db, "admins", currentUser.uid), async (docSnap) => {
          if (docSnap.exists()) {
            const record = normalizeAdminRecord(docSnap.id, docSnap.data());
            if (!record.isActive) {
              toast.error("Your admin access has been suspended.");
              await enforceLogout();
              setAdminData(null);
            } else {
              setAdminData(record);
            }
          } else {
            setAdminData(null);
          }
          setLoading(false);
        });
      } else {
        setAdminData(null);
        setLoading(false);
      }
    });

    return () => {
      if (unsubscribeDoc) unsubscribeDoc();
      unsubscribeAuth();
    };
  }, [enforceLogout]);

  useEffect(() => {
    const events = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"];
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current > 1000) {
        resetIdleTimer();
        lastActivityRef.current = now;
      }
    };

    if (user) {
      resetIdleTimer();
      events.forEach((e) => window.addEventListener(e, handleActivity));
    } else if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
    }

    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      events.forEach((e) => window.removeEventListener(e, handleActivity));
    };
  }, [user, resetIdleTimer]);

  return <AuthContext.Provider value={{ user, adminData, loading }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);