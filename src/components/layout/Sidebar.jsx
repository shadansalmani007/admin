import {
  BadgeDollarSign,
  Bus,
  CalendarDays,
  LayoutDashboard,
  MapPinned,
  Route,
  Users,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { APP_NAME } from "../../utils/constants";
import { useAuth } from "../../store/authStore.jsx";
import { getInitials } from "../../utils/helpers";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/buses", label: "Buses", icon: Bus },
  { to: "/routes", label: "Routes", icon: Route },
  { to: "/schedules", label: "Schedules", icon: CalendarDays },
  { to: "/bookings", label: "Bookings", icon: MapPinned },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/pricing", label: "Pricing", icon: BadgeDollarSign },
];

function Sidebar({ isOpen, onClose }) {
  const { adminUser } = useAuth();

  return (
    <>
      <aside
        className={`fixed left-0 top-0 z-40 flex h-full w-80 flex-col border-r border-white/70 bg-white/72 shadow-[0_24px_90px_-46px_rgba(15,23,42,0.55)] backdrop-blur-2xl transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-slate-100/80 px-6 py-7">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_100%)] shadow-[0_18px_40px_-20px_rgba(29,78,216,0.8)]">
              <Bus className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-black leading-tight text-slate-900">
                <Bus className="h-4.5 w-4.5 text-sky-600" />
                <span>{APP_NAME}</span>
              </h1>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-600">Fleet command</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-6">
          <p className="mb-3 px-3 text-xs font-black uppercase tracking-[0.24em] text-slate-400">
            Main Menu
          </p>
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-slate-950 text-white shadow-[0_18px_36px_-26px_rgba(15,23,42,0.9)]"
                    : "text-slate-600 hover:bg-white/90 hover:text-slate-900"
                }`
              }
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/75 text-inherit shadow-sm transition group-hover:bg-white">
                <Icon className="h-4.5 w-4.5" />
              </span>
              {label}
            </NavLink>
          ))}

        </nav>

        <div className="border-t border-slate-100/80 px-4 py-5">
          <div className="rounded-[28px] border border-slate-100 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(239,246,255,0.96))] px-4 py-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-indigo-500 to-blue-600 text-sm font-bold text-white shadow-lg shadow-blue-200/60">
                {getInitials(adminUser?.name || adminUser?.email || "AD")}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800">
                  {adminUser?.name || "Admin User"}
                </p>
                <p className="truncate text-xs font-medium text-slate-500">
                  {adminUser?.role || adminUser?.email || "Administrator"}
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs font-medium leading-relaxed text-slate-500">
              Use the top header for quick login, logout, and notifications on every page.
            </p>
          </div>
        </div>
      </aside>

      {isOpen ? (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-sm lg:hidden"
        />
      ) : null}
    </>
  );
}

export default Sidebar;
