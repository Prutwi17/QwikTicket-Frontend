import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { clearSession, loadSession, saveSession, subscribeAuthExpired } from "../lib/session";
import type { AuthResponse, UserDto } from "../types/api";

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  role?: "CUSTOMER" | "OWNER";
}

interface AuthContextValue {
  user: UserDto | null;
  login(email: string, password: string): Promise<UserDto>;
  register(input: RegisterInput): Promise<UserDto>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(() => loadSession()?.user ?? null);

  // The axios layer fires this when a refresh finally fails — the session is gone.
  useEffect(() => {
    const off = subscribeAuthExpired(() => setUser(null));
    return () => {
      off();
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<UserDto> => {
    const { data } = await api.post<AuthResponse>("/api/auth/login", { email, password });
    saveSession(data);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<UserDto> => {
    const { data } = await api.post<AuthResponse>("/api/auth/register", input);
    saveSession(data);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
