import React, { createContext, useContext, useState, useEffect } from "react";
import { apiService } from "../services/api";
import type { User } from "../types";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, companyName: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize session from localStorage
  useEffect(() => {
    const cachedUser = localStorage.getItem("asksphere_user");
    const cachedToken = localStorage.getItem("asksphere_token");
    if (cachedUser && cachedToken) {
      try {
        setUser(JSON.parse(cachedUser));
      } catch (e) {
        localStorage.removeItem("asksphere_user");
        localStorage.removeItem("asksphere_token");
      }
    }
    setLoading(false);
  }, []);

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const data = await apiService.auth.login(email, password);
      localStorage.setItem("asksphere_token", data.access_token);
      
      const userProfile: User = {
        id: data.user.id,
        email: data.user.email,
        company_id: data.user.company_id,
        company_name: data.user.company_name,
        created_at: new Date().toISOString()
      };
      
      localStorage.setItem("asksphere_user", JSON.stringify(userProfile));
      setUser(userProfile);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, companyName: string) => {
    setLoading(true);
    try {
      // 1. Sign up
      await apiService.auth.signup(email, password, companyName);
      // 2. Automatically log in on success
      await signIn(email, password);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLoading(true);
    try {
      await apiService.auth.logout();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
export default AuthProvider;
