import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  Bus,
  CircleDollarSign,
  Eye,
  Map,
  Wallet,
} from "lucide-react";
import { getBookings, getDashboardStats } from "../api/adminApi";
import Loader from "../components/common/Loader";
import ErrorMessage from "../components/common/ErrorMessage";
import EmptyState from "../components/common/EmptyState";
import StatusBadge from "../components/common/StatusBadge";
import ActivityChart from "../components/charts/ActivityChart";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getInitials,
  normalizeApiError,
} from "../utils/helpers";
import {
  bookingsFromResponse,
  getBookedForDisplay,
  getCustomerDisplayName,
  getPaymentAmountText,
  getRouteDisplayText,
  groupBookings,
} from "./bookings/bookingUtils";

const defaultChart = {
  labels: ["Recent", "Upcoming", "Current", "Past", "Cancelled", "Completed"],
  bookings: [0, 0, 0, 0, 0, 0],
  completed: [0, 0, 0, 0, 0, 0],
};

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recentBookings, setRecentBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  async function loadDashboard() {
    setIsLoading(true);
    setError(null);

    try {
      const [statsResponse, bookingsResponse] = await Promise.all([
        getDashboardStats(),
        getBookings({ page: 1, limit: 10 }),
      ]);

      setStats(statsResponse?.data || {});
      setRecentBookings(bookingsFromResponse(bookingsResponse));
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    const handleRefresh = () => {
      loadDashboard();
    };

    window.addEventListener("bookings:refresh", handleRefresh);
    window.addEventListener("dashboard:refresh", handleRefresh);

    return () => {
      window.removeEventListener("bookings:refresh", handleRefresh);
      window.removeEventListener("dashboard:refresh", handleRefresh);
    };
  }, []);

  const groups = useMemo(() => groupBookings(recentBookings), [recentBookings]);
  const chartData = useMemo(() => {
    const activity = stats?.activity || stats?.weeklyActivity || stats?.chart || null;

    if (activity?.labels && activity?.bookings && activity?.completed) {
      return {
        labels: activity.labels,
        bookings: activity.bookings,
        completed: activity.completed,
      };
    }

    return {
      labels: defaultChart.labels,
      bookings: [
        groups.recent.length,
        groups.upcoming.length,
        groups.current.length,
        groups.past.length,
        groups.cancelled.length,
        groups.completed.length,
      ],
      completed: [0, 0, 0, 0, groups.cancelled.length, groups.completed.length],
    };
  }, [groups, stats]);

  const cards = [
    {
      label: "Today Bookings",
      value: Number(stats?.todayBookings || 0),
      detail: "Travel bookings scheduled for today.",
      icon: BadgeCheck,
      accent: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Total Bookings",
      value: Number(stats?.totalBookings || 0),
      detail: "Overall bookings returned by admin dashboard stats.",
      icon: BadgeCheck,
      accent: "bg-blue-50 text-blue-600",
    },
    {
      label: "Active Buses",
      value: Number(stats?.activeBuses || 0),
      detail: "Buses currently active in the system.",
      icon: Bus,
      accent: "bg-violet-50 text-violet-600",
    },
    {
      label: "Active Routes",
      value: Number(stats?.activeRoutes || 0),
      detail: "Routes currently active in the system.",
      icon: Map,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Pending Payments",
      value: Number(stats?.pendingPayments || 0),
      detail: "Bookings still waiting on payment completion.",
      icon: Wallet,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Revenue",
      value: formatCurrency(stats?.totalRevenue || 0),
      detail: `Today: ${formatCurrency(stats?.todayRevenue || 0)}`,
      icon: CircleDollarSign,
      accent: "bg-indigo-600 text-white",
      featured: true,
    },
  ];

  if (isLoading) {
    return <Loader label="Loading dashboard..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={loadDashboard} />;
  }

  if (!stats) {
    return (
      <EmptyState
        title="No dashboard data available"
        description="The dashboard endpoint did not return any usable data."
        action={loadDashboard}
        actionLabel="Reload Dashboard"
      />
    );
  }

  return (
    <div className="page-shell">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className={`card-hover rounded-[30px] border p-5 shadow-[0_24px_70px_-40px_rgba(15,23,42,0.34)] backdrop-blur ${
                card.featured
                  ? "border-indigo-500/20 bg-gradient-to-br from-slate-950 via-indigo-900 to-blue-700 shadow-indigo-300/30"
                  : "border-white/70 bg-white/84"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${card.accent}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-black uppercase tracking-[0.16em] ${
                    card.featured ? "bg-white/20 text-indigo-100" : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  Live
                </span>
              </div>
              <div className="mt-4">
                <p className={`text-sm font-medium ${card.featured ? "text-indigo-200" : "text-slate-400"}`}>
                  {card.label}
                </p>
                <p className={`mt-1 text-3xl font-extrabold ${card.featured ? "text-white" : "text-slate-800"}`}>
                  {card.value}
                </p>
                <p className={`mt-1 text-xs ${card.featured ? "text-indigo-200" : "text-slate-400"}`}>
                  {card.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="glass-panel p-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-sky-700">
              Booking activity
            </div>
            <h3 className="mt-3 text-xl font-black text-slate-800">Recent movement</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Current booking distribution from the loaded admin booking records.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-indigo-500" />
              <span className="text-xs font-semibold text-slate-500">Bookings</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-slate-500">Completed/Cancelled</span>
            </div>
          </div>
        </div>
        <div className="relative h-72">
          <ActivityChart
            labels={chartData.labels}
            bookings={chartData.bookings}
            completed={chartData.completed}
          />
        </div>
      </div>

      <div className="glass-panel p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <div className="inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-indigo-700">
              Recent bookings
            </div>
            <h3 className="mt-3 text-xl font-black text-slate-800">Latest customer activity</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Latest booking records sorted by creation time.
            </p>
          </div>
          <Link
            to="/bookings"
            className="secondary-button px-3 py-2 text-xs"
          >
            View All
          </Link>
        </div>

        {recentBookings.length === 0 ? (
          <EmptyState
            title="No recent bookings"
            description="The booking list endpoint did not return any recent bookings."
          />
        ) : (
          <div className="space-y-4">
            {recentBookings.map((booking) => (
              <article
                key={booking._id || booking.id || booking.bookingNumber}
                className="rounded-[24px] border border-slate-100 bg-white px-5 py-4 shadow-[0_18px_48px_-34px_rgba(15,23,42,0.28)]"
              >
                <div className="grid gap-4 border-b border-slate-100 pb-4 md:grid-cols-[1fr_1.2fr_1.2fr_0.9fr]">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                      Booking
                    </p>
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      {booking.bookingNumber || "N/A"}
                    </p>
                    <p className="text-xs text-slate-400">{formatDateTime(booking.createdAt)}</p>
                  </div>

                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                      Customer
                    </p>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                        {getInitials(getCustomerDisplayName(booking))}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-700">
                          {getCustomerDisplayName(booking)}
                        </p>
                        {getBookedForDisplay(booking) ? (
                          <p className="text-xs font-medium text-indigo-600">
                            Booked For: {getBookedForDisplay(booking)}
                          </p>
                        ) : null}
                        <p className="text-xs text-slate-400">{booking.contactPhone || "N/A"}</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                      Route
                    </p>
                    <p className="mt-2 text-sm text-slate-600">{getRouteDisplayText(booking)}</p>
                  </div>

                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                      Travel
                    </p>
                    <p className="mt-2 text-sm text-slate-600">{formatDate(booking.travelDate)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-start gap-3 pt-4">
                  <p className="text-sm font-semibold text-slate-700">
                    Amount: {getPaymentAmountText(booking)}
                  </p>
                  <StatusBadge status={booking.paymentStatus || booking.bookingStatus} />
                  <Link
                    to={`/bookings/${booking._id || booking.id}`}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </Link>
                  {booking.bookingStatus && booking.paymentStatus !== booking.bookingStatus ? (
                    <span className="text-xs font-medium text-slate-400">
                      Booking: {booking.bookingStatus}
                    </span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
