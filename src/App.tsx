import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Dashboard } from "./components/Dashboard";
import { LoginPage } from "./components/LoginPage";
import {
  AuthenticatedSessionPayload,
  logoutApi,
  setOnUnauthorizedHandler,
} from "./services/authService";
import { getSavedTheme, saveTheme } from "./utils/storage";

const AdminDashboard = lazy(() =>
  import("./components/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  }))
);

export default function App() {
  // Never auto-restore sessions on reload/restart; always require fresh sign-in
  const [session, setSession] = useState<AuthenticatedSessionPayload | null>(
    null
  );
  const [theme, setTheme] = useState<"light" | "dark">(() => getSavedTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    saveTheme(theme);
  }, [theme]);

  const handleLogout = useCallback(() => {
    setSession((prev) => {
      if (prev) {
        void logoutApi(prev.token);
      } else {
        void logoutApi();
      }
      return null;
    });
  }, []);

  useEffect(() => {
    setOnUnauthorizedHandler(() => {
      setSession(null);
    });
    return () => setOnUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    // Clear any stale server session cookies on fresh page load/reload
    void logoutApi();
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleAuthenticated = (authSession: AuthenticatedSessionPayload) => {
    if (!authSession?.user) return;
    setSession(authSession);
  };

  if (!session?.user) {
    const loginElement = (
      <LoginPage
        onAuthenticated={handleAuthenticated}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
    return (
      <Routes>
        <Route path="/login" element={loginElement} />
        <Route path="*" element={loginElement} />
      </Routes>
    );
  }

  if (session.user.role === "ADMIN") {
    return (
      <Suspense
        fallback={
          <div className="min-h-dvh w-full bg-[#f6f5f7] dark:bg-slate-950 flex items-center justify-center">
            <div className="w-7 h-7 rounded-full border-2 border-[#ff4b2b] border-t-transparent animate-spin" />
          </div>
        }
      >
        <Routes>
          <Route
            path="/admin"
            element={
              <AdminDashboard
                adminUser={session.user}
                authToken={session.token}
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onUpdateAdminUser={(updatedUser) =>
                  setSession((prev) =>
                    prev ? { ...prev, user: updatedUser } : null
                  )
                }
                onLogout={handleLogout}
              />
            }
          />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Suspense>
    );
  }

  const dashboardElement = (
    <Dashboard
      user={session.user}
      authToken={session.token}
      initialSettings={session.settings}
      initialTransactions={session.transactions}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      onLogout={handleLogout}
    />
  );

  return (
    <Routes>
      <Route path="/overview" element={dashboardElement} />
      <Route path="/ledger" element={dashboardElement} />
      <Route path="/analytics" element={dashboardElement} />
      <Route path="/advisor" element={dashboardElement} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}
