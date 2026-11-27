import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";

export interface User { id: string; email: string; name: string }
interface AuthResponse { token: string; user: User }
interface AuthCtx {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>(null!);
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    api<User>("/auth/me").then(setUser).catch(() => localStorage.removeItem("token"));
  }, []);

  const save = (r: AuthResponse) => {
    localStorage.setItem("token", r.token);
    setUser(r.user);
  };

  const value: AuthCtx = {
    user,
    login: async (email, password) =>
      save(await api<AuthResponse>("/auth/login", { method: "POST", body: { email, password } })),
    register: async (name, email, password) =>
      save(await api<AuthResponse>("/auth/register", { method: "POST", body: { name, email, password } })),
    logout: () => {
      localStorage.removeItem("token");
      setUser(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
