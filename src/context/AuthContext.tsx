/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import { getAuth, onAuthStateChanged, signOut } from "firebase/auth";
import type { User } from "firebase/auth";
import app from "../lib/firebase"; // Adjust this path to your firebase config file

interface AuthContextType {
  user: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, loading: true });

// 15 minutes in milliseconds
const IDLE_TIMEOUT_MS = 15 * 60 * 1000; 

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  
  const timeoutRef = useRef<number | null>(null);
  // LINT FIX 1: Initializing with 0 instead of Date.now() to maintain React render purity
  const lastActivityRef = useRef<number>(0); 

  const enforceLogout = useCallback(async () => {
    const auth = getAuth(app);
    await signOut(auth);
    sessionStorage.clear(); 
    console.log("Security: Session terminated due to 15 minutes of inactivity.");
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    
    if (user) {
      timeoutRef.current = window.setTimeout(enforceLogout, IDLE_TIMEOUT_MS);
    }
  }, [user, enforceLogout]);

  // 1. Standard Firebase Auth Listener
  useEffect(() => {
    const auth = getAuth(app);
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 2. Performance-Optimized Activity Monitor
  useEffect(() => {
    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'];
    
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityRef.current > 1000) {
        resetIdleTimer();
        lastActivityRef.current = now;
      }
    };

    if (user) {
      resetIdleTimer(); 
      events.forEach(event => window.addEventListener(event, handleActivity));
    } else {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current); 
    }

    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      events.forEach(event => window.removeEventListener(event, handleActivity));
    };
  }, [user, resetIdleTimer]); 

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);