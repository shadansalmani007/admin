import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ADMIN_TOKEN_KEY, ADMIN_USER_KEY } from "../utils/constants";

const AuthContext = createContext(null);

export function getStoredToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function getStoredUser() {
  const rawValue = localStorage.getItem(ADMIN_USER_KEY);

  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(rawValue);
  } catch {
    return null;
  }
}

export function persistAuth(token, user) {
  localStorage.setItem(ADMIN_TOKEN_KEY, token);

  if (user) {
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(ADMIN_USER_KEY);
  }
}

export function clearAuthStorage() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [adminUser, setAdminUser] = useState(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    setToken(getStoredToken());
    setAdminUser(getStoredUser());
    setIsReady(true);
  }, []);

  useEffect(() => {
    const handleLogout = () => {
      setToken(null);
      setAdminUser(null);
    };

    window.addEventListener("auth:logout", handleLogout);
    return () => window.removeEventListener("auth:logout", handleLogout);
  }, []);

  const value = useMemo(
    () => ({
      token,
      adminUser,
      isReady,
      isAuthenticated: Boolean(token),
      login(nextToken, nextUser) {
        persistAuth(nextToken, nextUser);
        setToken(nextToken);
        setAdminUser(nextUser ?? null);
      },
      logout() {
        clearAuthStorage();
        setToken(null);
        setAdminUser(null);
      },
    }),
    [adminUser, isReady, token],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
