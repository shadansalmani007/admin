import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Eye, RefreshCcw } from "lucide-react";
import { getBookings, getDashboardStats } from "../../api/adminApi";
import EmptyState from "../../components/common/EmptyState";
import ErrorMessage from "../../components/common/ErrorMessage";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import {
  formatDate,
  formatDateTime,
  getInitials,
} from "../../utils/helpers";
import { showToast } from "../../utils/toast";
import {
  getBookedForDisplay,
  getBusNameText,
  bookingStatusOptions,
  bookingsFromResponse,
  getBusNumberText,
  getCustomerDisplayName,
  getCustomerEmail,
  getCustomerPhone,
  getPaymentAmountText,
  getRouteDisplayText,
  getSeatSummary,
  getSummaryCards,
  groupBookings,
  normalizeBookingError,
} from "./bookingUtils";

const groupOptions = [
  { key: "recent", label: "Recent" },
  { key: "upcoming", label: "Upcoming" },
  { key: "current", label: "Current" },
  { key: "past", label: "Past" },
  { key: "cancelled", label: "Cancelled" },
  { key: "completed", label: "Completed" },
];

const paymentStatusOptions = [
  { label: "All Payments", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Paid", value: "paid" },
  { label: "Failed", value: "failed" },
  { label: "Refunded", value: "refunded" },
];

function Notice({ message }) {
  if (!message) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
      {message}
    </div>
  );
}

function SummaryCards({ cards }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.key}
          className={`rounded-2xl border p-5 shadow-sm ${
            card.featured
              ? "border-indigo-200 bg-gradient-to-br from-indigo-600 to-indigo-800 text-white"
              : "border-slate-100 bg-white"
          }`}
        >
          <p className={`text-sm font-bold ${card.featured ? "text-indigo-100" : "text-slate-500"}`}>
            {card.label}
          </p>
          <p className={`mt-3 text-3xl font-black ${card.featured ? "text-white" : "text-slate-900"}`}>
            {card.value}
          </p>
          <p className={`mt-1 text-xs ${card.featured ? "text-indigo-100" : "text-slate-400"}`}>
            {card.detail}
          </p>
        </div>
      ))}
    </div>
  );
}

function Bookings() {
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [activeGroup, setActiveGroup] = useState("recent");
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    bookingStatus: "",
    paymentStatus: "",
    customerId: "",
    date: "",
  });
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  async function loadBookings(nextFilters = filters) {
    setIsLoading(true);
    setError(null);

    try {
      const [statsResponse, bookingsResponse] = await Promise.all([
        getDashboardStats(),
        getBookings({
          page: nextFilters.page,
          limit: nextFilters.limit,
          bookingStatus: nextFilters.bookingStatus || undefined,
          paymentStatus: nextFilters.paymentStatus || undefined,
          customerId: nextFilters.customerId || undefined,
          date: nextFilters.date || undefined,
        }),
      ]);

      setStats(statsResponse?.data || {});
      setItems(bookingsFromResponse(bookingsResponse));
      setPagination(bookingsResponse?.pagination || null);
    } catch (nextError) {
      setError(normalizeBookingError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  useEffect(() => {
    if (location.state?.notice) {
      setNotice(location.state.notice);
    }
  }, [location.state]);

  useEffect(() => {
    if (!notice) {
      return;
    }

    if (skipInitialNoticeToastRef.current) {
      skipInitialNoticeToastRef.current = false;
      return;
    }

    showToast({
      type: "success",
      title: "Success",
      message: notice,
    });
  }, [notice]);

  useEffect(() => {
    const handleRefresh = () => {
      loadBookings();
    };

    window.addEventListener("bookings:refresh", handleRefresh);
    return () => window.removeEventListener("bookings:refresh", handleRefresh);
  }, [filters]);

  const groups = useMemo(() => groupBookings(items), [items]);
  const visibleItems = useMemo(
    () => (activeGroup === "recent" ? groups.recent : groups[activeGroup] || []),
    [activeGroup, groups],
  );
  const summaryCards = useMemo(() => getSummaryCards(stats, groups), [groups, stats]);

  function handleFilterChange(event) {
    const { name, value } = event.target;
    setFilters((current) => ({
      ...current,
      page: 1,
      [name]: value,
    }));
  }

  async function applyFilters(event) {
    event.preventDefault();
    const nextFilters = {
      ...filters,
      page: 1,
    };
    setFilters(nextFilters);
    await loadBookings(nextFilters);
  }

  async function handlePageChange(nextPage) {
    const nextFilters = {
      ...filters,
      page: nextPage,
    };
    setFilters(nextFilters);
    await loadBookings(nextFilters);
  }

  if (isLoading) {
    return <Loader label="Loading bookings..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={() => loadBookings()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Bookings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Review recent bookings, filter records, and track current, past, and upcoming travel.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadBookings()}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <RefreshCcw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <Notice message={notice} />
      <SummaryCards cards={summaryCards} />

      <form
        onSubmit={applyFilters}
        className="rounded-[28px] border border-slate-100 bg-white p-5 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label htmlFor="bookingStatus" className="mb-2 block text-sm font-semibold text-slate-700">
              Booking Status
            </label>
            <select
              id="bookingStatus"
              name="bookingStatus"
              value={filters.bookingStatus}
              onChange={handleFilterChange}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">All statuses</option>
              {bookingStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="paymentStatus" className="mb-2 block text-sm font-semibold text-slate-700">
              Payment Status
            </label>
            <select
              id="paymentStatus"
              name="paymentStatus"
              value={filters.paymentStatus}
              onChange={handleFilterChange}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            >
              {paymentStatusOptions.map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="customerId" className="mb-2 block text-sm font-semibold text-slate-700">
              Customer ID
            </label>
            <input
              id="customerId"
              name="customerId"
              type="text"
              value={filters.customerId}
              onChange={handleFilterChange}
              placeholder="Optional customer id"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="date" className="mb-2 block text-sm font-semibold text-slate-700">
              Travel Date
            </label>
            <input
              id="date"
              name="date"
              type="date"
              value={filters.date}
              onChange={handleFilterChange}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:shadow-lg"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        {groupOptions.map((option) => {
          const count =
            option.key === "recent" ? groups.recent.length : (groups[option.key] || []).length;

          return (
            <button
              key={option.key}
              type="button"
              onClick={() => setActiveGroup(option.key)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                activeGroup === option.key
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              {option.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="rounded-[28px] border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {groupOptions.find((option) => option.key === activeGroup)?.label || "Recent"} Bookings
            </h2>
            <p className="text-sm text-slate-400">
              Showing {visibleItems.length} booking record{visibleItems.length === 1 ? "" : "s"} from the current API response.
            </p>
          </div>
          {pagination ? (
            <p className="text-xs font-semibold text-slate-400">
              Page {pagination.page} of {pagination.totalPages} | Total {pagination.total}
            </p>
          ) : null}
        </div>

        {visibleItems.length === 0 ? (
          <div className="pt-5">
            <EmptyState
              title="No bookings found"
              description="No bookings matched the selected filters and frontend grouping."
            />
          </div>
        ) : (
          <div className="overflow-x-auto pt-5">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Booking</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Customer</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Route</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Bus Name</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Bus Number</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Travel</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Seats</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Amount</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Payment</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Booking Status</th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">Created</th>
                  <th className="px-4 py-3 text-right text-[11px] font-bold uppercase text-slate-400">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {visibleItems.map((booking) => (
                  <tr key={booking._id || booking.id || booking.bookingNumber} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 text-sm text-slate-600">
                      <p className="font-semibold text-slate-800">{booking.bookingNumber || "N/A"}</p>
                      {booking.cancellationReason ? (
                        <p className="mt-1 text-xs text-rose-600">
                          Reason: {booking.cancellationReason}
                        </p>
                      ) : null}
                      {booking.cancelledAt ? (
                        <p className="mt-1 text-xs text-slate-400">
                          Cancelled: {formatDateTime(booking.cancelledAt)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-600">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                          {getInitials(getCustomerDisplayName(booking))}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800">{getCustomerDisplayName(booking)}</p>
                          {getBookedForDisplay(booking) ? (
                            <p className="text-xs font-medium text-indigo-600">
                              Booked For: {getBookedForDisplay(booking)}
                            </p>
                          ) : null}
                          <p className="text-xs text-slate-400">{getCustomerEmail(booking)}</p>
                          <p className="text-xs text-slate-400">{getCustomerPhone(booking)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-600">{getRouteDisplayText(booking)}</td>
                    <td className="px-4 py-3.5 text-sm font-medium text-slate-700">{getBusNameText(booking)}</td>
                    <td className="px-4 py-3.5 text-sm font-medium text-slate-700">{getBusNumberText(booking)}</td>
                    <td className="px-4 py-3.5 text-sm text-slate-600">{formatDate(booking.travelDate)}</td>
                    <td className="px-4 py-3.5 text-sm text-slate-600">{getSeatSummary(booking)}</td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-slate-700">
                      {getPaymentAmountText(booking)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={booking.paymentStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={booking.bookingStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-sm text-slate-600">
                      {formatDateTime(booking.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/bookings/${booking._id || booking.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination ? (
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => handlePageChange(Math.max((pagination.page || 1) - 1, 1))}
              disabled={(pagination.page || 1) <= 1}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Previous
            </button>
            <p className="text-sm text-slate-500">
              Page {pagination.page} of {pagination.totalPages}
            </p>
            <button
              type="button"
              onClick={() =>
                handlePageChange(
                  Math.min((pagination.page || 1) + 1, pagination.totalPages || 1),
                )
              }
              disabled={(pagination.page || 1) >= (pagination.totalPages || 1)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Next
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default Bookings;
