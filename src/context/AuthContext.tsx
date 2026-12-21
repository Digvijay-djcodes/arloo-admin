/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import { getAuth, onAuthStateChanged, signOut } from "firebase/auth";
import type { User } from "firebase/auth";
// NEW IMPORTS: We need Firestore to fetch the admin's database profile
import { doc, onSnapshot } from "firebase/firestore";
import app, { db } from "../lib/firebase"; // Make sure { db } is exported from your firebase file
import type { AdminRecord } from "../services/admins.service"; // Import our new type

// UPDATE: We add adminData to our global context
interface AuthContextType {
  user: User | null;
  adminData: AdminRecord | null; // <-- Now every component can read the role!
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, adminData: null, loading: true });

const IDLE_TIMEOUT_MS = 15 * 60 * 1000; 

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  // NEW STATE: To hold the database profile
  const [adminData, setAdminData] = useState<AdminRecord | null>(null);
  const [loading, setLoading] = useState(true);
  
  const timeoutRef = useRef<number | null>(null);
  const lastActivityRef = useRef<number>(0); 

  const enforceLogout = useCallback(async () => {
    const auth = getAuth(app);
    await signOut(auth);
    sessionStorage.clear(); 
    console.log("Security: Session terminated due to inactivity.");
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    if (user) {
      timeoutRef.current = window.setTimeout(enforceLogout, IDLE_TIMEOUT_MS);
    }
  }, [user, enforceLogout]);

  // UPDATE: The Auth Listener now fetches the Firestore document
  useEffect(() => {
    const auth = getAuth(app);
    
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        // If logged in, fetch their specific Admin document from Firestore
        const adminRef = doc(db, "admins", currentUser.uid);
        
        // We use onSnapshot so if someone changes their role in the DB, it updates instantly
        const unsubscribeDoc = onSnapshot(adminRef, (docSnap) => {
          if (docSnap.exists()) {
            setAdminData({ uid: docSnap.id, ...docSnap.data() } as AdminRecord);
          } else {
            setAdminData(null);
          }
          setLoading(false); // Done loading only after we get both User and Admin data
        });

        // Cleanup the document listener if they log out
        return () => unsubscribeDoc();
      } else {
        // If logged out, clear the data
        setAdminData(null);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // Performance-Optimized Activity Monitor remains exactly the same...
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
    // Make adminData available to the whole app
    <AuthContext.Provider value={{ user, adminData, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);