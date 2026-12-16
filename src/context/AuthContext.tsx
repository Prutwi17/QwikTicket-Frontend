import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { clearSession, loadSession, saveSession, subscribeAuthExpired } from "../lib/session";
import type { AuthResponse, RegisterResponse, UserDto } from "../types/api";

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  role?: "CUSTOMER" | "OWNER";
}

export interface GoogleTokenInput {
  credential?: string;
  accessToken?: string;
  role?: "CUSTOMER" | "OWNER";
}

interface AuthContextValue {
  user: UserDto | null;
  login(email: string, password: string): Promise<UserDto>;
  loginWithGoogle(input: GoogleTokenInput): Promise<UserDto>;
  register(input: RegisterInput): Promise<RegisterResponse>;
  verifyEmail(email: string, code: string): Promise<UserDto>;
  resendVerification(email: string): Promise<RegisterResponse>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(() => loadSession()?.user ?? null);

  useEffect(() => {
    const off = subscribeAuthExpired(() => setUser(null));
    return () => {
      off();
    };
  }, []);

  const acceptAuth = useCallback((data: AuthResponse): UserDto => {
    saveSession(data);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<UserDto> => {
      const { data } = await api.post<AuthResponse>("/api/auth/login", { email, password });
      return acceptAuth(data);
    },
    [acceptAuth],
  );

  const loginWithGoogle = useCallback(
    async (input: GoogleTokenInput): Promise<UserDto> => {
      const { data } = await api.post<AuthResponse>("/api/auth/google", input);
      return acceptAuth(data);
    },
    [acceptAuth],
  );

  const register = useCallback(async (input: RegisterInput): Promise<RegisterResponse> => {
    const { data } = await api.post<RegisterResponse>("/api/auth/register", input);
    return data;
  }, []);

  const verifyEmail = useCallback(
    async (email: string, code: string): Promise<UserDto> => {
      const { data } = await api.post<AuthResponse>("/api/auth/verify-email", { email, code });
      return acceptAuth(data);
    },
    [acceptAuth],
  );

  const resendVerification = useCallback(async (email: string): Promise<RegisterResponse> => {
    const { data } = await api.post<RegisterResponse>("/api/auth/resend-verification", { email });
    return data;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, login, loginWithGoogle, register, verifyEmail, resendVerification, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
