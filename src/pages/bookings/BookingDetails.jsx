import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, RefreshCcw, Save } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  getBookingById,
  updateBookingStatus,
} from "../../api/adminApi";
import ErrorMessage from "../../components/common/ErrorMessage";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatLabel,
} from "../../utils/helpers";
import { showToast } from "../../utils/toast";
import {
  bookingDetailsFromResponse,
  bookingStatusOptions,
  getBookingBus,
  getBookedForDisplay,
  getBookingRecord,
  getBookingRoute,
  getBookingSchedule,
  getBookingTitle,
  getCustomerDisplayName,
  getCustomerEmail,
  getCustomerPhone,
  getStatusUpdatePayload,
  normalizeBookingError,
  paymentStatusOptions,
} from "./bookingUtils";

function DetailCard({ label, value }) {
  const hasValue = value !== undefined && value !== null && value !== "";

  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <div className="mt-2 break-words text-sm font-semibold text-slate-700">
        {hasValue ? value : "N/A"}
      </div>
    </div>
  );
}

function SeatCard({ seat }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
        {seat.seatNumber}
      </p>
      <p className="mt-2 text-sm font-semibold text-slate-700">
        {seat.passengerName || "Passenger"}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Age {seat.passengerAge ?? "N/A"} | {formatLabel(seat.passengerGender || "N/A")}
      </p>
    </div>
  );
}

function PaymentRow({ payment }) {
  return (
    <tr className="border-b border-slate-50 last:border-b-0">
      <td className="px-4 py-3 text-sm text-slate-600">
        {payment.reference || payment.transactionReference || payment.providerReference || "N/A"}
      </td>
      <td className="px-4 py-3 text-sm font-semibold text-slate-700">
        {formatCurrency(payment.amount || payment.totalAmount || 0, payment.currency || "USD")}
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={payment.status || payment.paymentStatus || "pending"} />
      </td>
      <td className="px-4 py-3 text-sm text-slate-600">
        {formatLabel(payment.method || payment.paymentMethod || "N/A")}
      </td>
      <td className="px-4 py-3 text-sm text-slate-600">{formatDateTime(payment.createdAt)}</td>
    </tr>
  );
}

function BookingDetails() {
  const { id } = useParams();
  const location = useLocation();
  const [payload, setPayload] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [statusForm, setStatusForm] = useState({
    bookingStatus: "",
    paymentStatus: "",
  });
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  const booking = useMemo(() => getBookingRecord(payload), [payload]);
  const bus = useMemo(() => getBookingBus(booking), [booking]);
  const route = useMemo(() => getBookingRoute(booking), [booking]);
  const schedule = useMemo(() => getBookingSchedule(booking), [booking]);
  const payments = payload?.payments || [];
  const seatAvailability = payload?.seatAvailability || null;
  const title = useMemo(() => getBookingTitle(booking), [booking]);

  async function loadBooking() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await getBookingById(id);
      const nextPayload = bookingDetailsFromResponse(response);
      const nextBooking = getBookingRecord(nextPayload);
      setPayload(nextPayload);
      setStatusForm({
        bookingStatus: nextBooking?.bookingStatus || "pending",
        paymentStatus: nextBooking?.paymentStatus || "",
      });
    } catch (nextError) {
      setError(normalizeBookingError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadBooking();
  }, [id]);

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

  function handleChange(event) {
    const { name, value } = event.target;
    setStatusForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await updateBookingStatus(id, getStatusUpdatePayload(statusForm));
      setNotice(response.message || "Booking status updated successfully.");
      await loadBooking();
      window.dispatchEvent(new Event("bookings:refresh"));
      window.dispatchEvent(new Event("dashboard:refresh"));
    } catch (nextError) {
      setError(normalizeBookingError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading booking details..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={loadBooking} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/bookings"
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Full admin booking details, travel context, seats, payments, and status actions.
          </p>
        </div>
        <button
          type="button"
          onClick={loadBooking}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <RefreshCcw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {notice ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {notice}
        </div>
      ) : null}

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Booking Overview</h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <DetailCard label="Booking Number" value={booking?.bookingNumber} />
              <DetailCard label="Booking Status" value={<StatusBadge status={booking?.bookingStatus} />} />
              <DetailCard label="Payment Status" value={<StatusBadge status={booking?.paymentStatus} />} />
              <DetailCard
                label="Total Amount"
                value={formatCurrency(booking?.totalAmount || 0, booking?.currency || "USD")}
              />
              <DetailCard label="Travel Date" value={formatDate(booking?.travelDate)} />
              <DetailCard
                label="Route"
                value={`${booking?.source || "N/A"} -> ${booking?.destination || "N/A"}`}
              />
              <DetailCard label="Seats" value={booking?.seatCount || booking?.seats?.length || 0} />
              <DetailCard label="Created At" value={formatDateTime(booking?.createdAt)} />
              <DetailCard label="Updated At" value={formatDateTime(booking?.updatedAt)} />
              <DetailCard label="Cancelled At" value={formatDateTime(booking?.cancelledAt)} />
              <DetailCard label="Cancellation Reason" value={booking?.cancellationReason || "N/A"} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900">Customer</h2>
              <div className="mt-6 grid grid-cols-1 gap-4">
                <DetailCard label="Name" value={getCustomerDisplayName(booking)} />
                <DetailCard label="Booked For" value={getBookedForDisplay(booking)} />
                <DetailCard label="Email" value={getCustomerEmail(booking)} />
                <DetailCard label="Phone" value={getCustomerPhone(booking)} />
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900">Bus</h2>
              <div className="mt-6 grid grid-cols-1 gap-4">
                <DetailCard label="Bus Name" value={bus?.busName} />
                <DetailCard label="Bus Number" value={bus?.busNumber} />
                <DetailCard label="Bus Type" value={formatLabel(bus?.busType || "N/A")} />
                <DetailCard
                  label="Seat Layout"
                  value={
                    bus?.seatLayoutId?.name ||
                    bus?.seatLayout?.name ||
                    bus?.seatLayoutId?.code ||
                    "N/A"
                  }
                />
                <DetailCard
                  label="Total Seats"
                  value={bus?.seatLayoutId?.totalSeats || bus?.totalSeats || "N/A"}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900">Route</h2>
              <div className="mt-6 grid grid-cols-1 gap-4">
                <DetailCard label="Source" value={route?.source || booking?.source} />
                <DetailCard label="Destination" value={route?.destination || booking?.destination} />
                <DetailCard label="Distance" value={route?.distanceKm ? `${route.distanceKm} km` : "N/A"} />
                <DetailCard label="Estimated Duration" value={route?.estimatedDuration} />
                <DetailCard
                  label="Stops"
                  value={
                    Array.isArray(route?.stops) && route.stops.length > 0
                      ? route.stops.map((stop) => stop.city || stop.name || stop).join(", ")
                      : "No stops"
                  }
                />
              </div>
            </div>

            <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900">Schedule</h2>
              <div className="mt-6 grid grid-cols-1 gap-4">
                <DetailCard label="Departure Date" value={formatDate(schedule?.departureDate)} />
                <DetailCard label="Departure Time" value={schedule?.departureTime} />
                <DetailCard label="Arrival Date" value={formatDate(schedule?.arrivalDate)} />
                <DetailCard label="Arrival Time" value={schedule?.arrivalTime} />
                <DetailCard
                  label="Base Price"
                  value={formatCurrency(schedule?.basePrice || 0, schedule?.currency || "USD")}
                />
                <DetailCard label="Schedule Status" value={formatLabel(schedule?.status || "N/A")} />
                <DetailCard label="Published" value={schedule?.isPublished ? "Yes" : "No"} />
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Seats</h2>
            {(booking?.seats || []).length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No seat records found for this booking.</p>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {(booking?.seats || []).map((seat) => (
                  <SeatCard key={`${seat.seatNumber}-${seat.passengerName}`} seat={seat} />
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Payments</h2>
            {payments.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No payments found.</p>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/80">
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">
                        Reference
                      </th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">
                        Amount
                      </th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">
                        Status
                      </th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">
                        Method
                      </th>
                      <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-400">
                        Created
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <PaymentRow
                        key={
                          payment._id ||
                          payment.id ||
                          payment.reference ||
                          payment.transactionReference
                        }
                        payment={payment}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-extrabold text-slate-900">Update Status</h2>
            <p className="mt-1 text-sm text-slate-500">
              Change booking and payment state using the admin booking status endpoint.
            </p>

            <label htmlFor="bookingStatus" className="mt-5 block text-sm font-semibold text-slate-700">
              Booking Status
            </label>
            <select
              id="bookingStatus"
              name="bookingStatus"
              value={statusForm.bookingStatus}
              onChange={handleChange}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            >
              {bookingStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <label htmlFor="paymentStatus" className="mt-5 block text-sm font-semibold text-slate-700">
              Payment Status
            </label>
            <select
              id="paymentStatus"
              name="paymentStatus"
              value={statusForm.paymentStatus}
              onChange={handleChange}
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">Keep current payment status</option>
              {paymentStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSubmitting ? "Updating..." : "Update Booking Status"}
            </button>
          </form>

          <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Seat Availability</h2>
            <div className="mt-6 grid grid-cols-1 gap-4">
              <DetailCard label="Booked Seats Count" value={seatAvailability?.bookedSeats?.length ?? 0} />
              <DetailCard label="Blocked Seats Count" value={seatAvailability?.blockedSeats?.length ?? 0} />
              <DetailCard label="Available Seats Count" value={seatAvailability?.availableCount ?? 0} />
              <DetailCard
                label="Booked Seats"
                value={seatAvailability?.bookedSeats?.join(", ") || "None"}
              />
              <DetailCard
                label="Blocked Seats"
                value={seatAvailability?.blockedSeats?.join(", ") || "None"}
              />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default BookingDetails;
