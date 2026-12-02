"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { api, apiRaw, getToken, setToken, clearToken } from "./api";

type AuthCtx = {
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTok] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setTok(getToken());
    setReady(true);
  }, []);

  async function login(email: string, password: string) {
    const data = await api<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(data.access_token);
    setTok(data.access_token);
  }

  async function logout() {
    try { await apiRaw("/auth/logout", { method: "POST" }); } catch {}
    clearToken();
    setTok(null);
  }

  return <Ctx.Provider value={{ token, ready, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
};
