import { Bell, LogIn, LogOut, Menu } from "lucide-react";
import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../store/authStore.jsx";

const NOTIFICATION_COUNT = 3;

const sectionLabels = {
  dashboard: "Dashboard",
  buses: "Buses",
  routes: "Routes",
  schedules: "Schedules",
  bookings: "Bookings",
  customers: "Customers",
  pricing: "Pricing",
};

function Header({ onMenuClick }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { adminUser, isAuthenticated, logout } = useAuth();

  const sectionLabel = useMemo(() => {
    const [rootSegment] = location.pathname.split("/").filter(Boolean);
    return sectionLabels[rootSegment] || "Admin";
  }, [location.pathname]);

  function handleLogin() {
    navigate("/login", {
      state: { allowAuthenticated: true },
    });
  }

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 px-4 pt-4 sm:px-6 lg:px-8">
      <div className="glass-panel flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="secondary-button px-3 py-3 lg:hidden"
          >
            <Menu className="h-5 w-5 text-slate-600" />
          </button>

          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-sky-600">
              Admin navigation
            </p>
            <h1 className="truncate text-xl font-extrabold text-slate-900 sm:text-2xl">
              {sectionLabel}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={`Notifications ${NOTIFICATION_COUNT}`}
            className="secondary-button relative px-3 py-3"
          >
            <Bell className="h-5 w-5 text-slate-600" />
            <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white shadow-sm">
              {NOTIFICATION_COUNT}
            </span>
          </button>

          <div className="hidden text-right sm:block">
            <p className="text-sm font-bold text-slate-800">
              {adminUser?.name || "Admin User"}
            </p>
            <p className="max-w-[220px] truncate text-xs font-medium text-slate-500">
              {adminUser?.email || adminUser?.role || "Administrator"}
            </p>
          </div>

          <button
            type="button"
            onClick={isAuthenticated ? handleLogout : handleLogin}
            className={
              isAuthenticated
                ? "inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                : "inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            }
          >
            {isAuthenticated ? <LogOut className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            <span className="hidden sm:inline">{isAuthenticated ? "Logout" : "Login"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default Header;
