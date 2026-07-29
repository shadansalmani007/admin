import {
  extractCollection,
  extractEntity,
  flattenErrors,
  formatCurrency,
  formatLabel,
  getEntityId,
  getFriendlyErrorMessage,
  normalizeFieldErrors,
} from "../../utils/helpers";

export const bookingStatusOptions = [
  { label: "Pending", value: "pending" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Cancelled", value: "cancelled" },
  { label: "Completed", value: "completed" },
];

export const paymentStatusOptions = [
  { label: "Pending", value: "pending" },
  { label: "Paid", value: "paid" },
  { label: "Failed", value: "failed" },
  { label: "Refunded", value: "refunded" },
];

function startOfToday() {
  const value = new Date();
  value.setHours(0, 0, 0, 0);
  return value;
}

function startOfTomorrow() {
  const value = startOfToday();
  value.setDate(value.getDate() + 1);
  return value;
}

export function bookingsFromResponse(response) {
  return extractCollection(response);
}

export function bookingDetailsFromResponse(response) {
  return extractEntity(response);
}

export function getBookingRecord(payload) {
  return payload?.booking || payload || null;
}

export function getBookingCustomer(booking) {
  return booking?.customerId || booking?.customer || null;
}

export function getBookingBus(booking) {
  return booking?.bus || booking?.busId || null;
}

export function getBookingRoute(booking) {
  return booking?.route || booking?.routeId || null;
}

export function getBookingSchedule(booking) {
  return booking?.schedule || booking?.scheduleId || null;
}

export function getBusNumberText(booking) {
  const bus = getBookingBus(booking);
  const schedule = getBookingSchedule(booking);
  const scheduleBus = schedule?.bus || schedule?.busId || null;

  return bus?.busNumber || scheduleBus?.busNumber || booking?.busNumber || "N/A";
}

export function getBusNameText(booking) {
  const bus = getBookingBus(booking);
  const schedule = getBookingSchedule(booking);
  const scheduleBus = schedule?.bus || schedule?.busId || null;

  return bus?.busName || scheduleBus?.busName || booking?.busName || "N/A";
}

export function getBookingTitle(booking) {
  return (
    booking?.bookingNumber ||
    booking?.bookingReference ||
    getEntityId(booking) ||
    "Booking"
  );
}

export function getCustomerDisplayName(booking) {
  const customer = getBookingCustomer(booking);
  return booking?.customerName || customer?.name || "Unknown customer";
}

export function getCustomerEmail(booking) {
  const customer = getBookingCustomer(booking);
  return booking?.contactEmail || customer?.email || "N/A";
}

export function getCustomerPhone(booking) {
  const customer = getBookingCustomer(booking);
  return booking?.contactPhone || customer?.phone || "N/A";
}

export function getBookedForDisplay(booking) {
  const value = booking?.bookedFor;

  if (Array.isArray(value)) {
    return value.filter(Boolean).join(", ");
  }

  return value || "";
}

export function getRouteDisplayText(booking) {
  const route = getBookingRoute(booking);
  const source = booking?.source || route?.source || "N/A";
  const destination = booking?.destination || route?.destination || "N/A";
  return `${source} -> ${destination}`;
}

export function getSeatSummary(booking) {
  const seats = Array.isArray(booking?.seats) ? booking.seats : [];

  if (!seats.length) {
    return "No seats";
  }

  return seats.map((seat) => seat.seatNumber).join(", ");
}

export function getPaymentAmountText(booking) {
  return formatCurrency(booking?.totalAmount || 0, booking?.currency || "USD");
}

export function getBookingLifecycleGroup(booking) {
  const today = startOfToday();
  const tomorrow = startOfTomorrow();
  const travelDate = booking?.travelDate ? new Date(booking.travelDate) : null;

  if (booking?.bookingStatus === "cancelled") {
    return "cancelled";
  }

  if (booking?.bookingStatus === "completed") {
    return "completed";
  }

  if (!travelDate || Number.isNaN(travelDate.getTime())) {
    return "recent";
  }

  if (travelDate >= tomorrow) {
    return "upcoming";
  }

  if (travelDate < today) {
    return "past";
  }

  return "current";
}

export function sortBookingsByRecent(items = []) {
  return [...items].sort((left, right) => {
    const leftTime = new Date(left?.createdAt || 0).getTime();
    const rightTime = new Date(right?.createdAt || 0).getTime();
    return rightTime - leftTime;
  });
}

export function groupBookings(items = []) {
  const recent = sortBookingsByRecent(items);

  return {
    recent,
    upcoming: recent.filter((item) => getBookingLifecycleGroup(item) === "upcoming"),
    current: recent.filter((item) => getBookingLifecycleGroup(item) === "current"),
    past: recent.filter((item) => getBookingLifecycleGroup(item) === "past"),
    cancelled: recent.filter((item) => getBookingLifecycleGroup(item) === "cancelled"),
    completed: recent.filter((item) => getBookingLifecycleGroup(item) === "completed"),
  };
}

export function normalizeBookingError(error) {
  const response = error?.response?.data;
  const errors = flattenErrors(response?.errors);

  return {
    message: getFriendlyErrorMessage(response, error, errors),
    errors,
    fieldErrors: normalizeFieldErrors(response?.errors),
  };
}

export function getSummaryCards(stats = {}, groups = {}) {
  return [
    {
      key: "total",
      label: "Total Bookings",
      value: Number(stats?.totalBookings || 0),
      detail: "Overall booking count from dashboard stats.",
    },
    {
      key: "today",
      label: "Today",
      value: Number(stats?.todayBookings || groups?.current?.length || 0),
      detail: "Bookings with a travel date matching today.",
    },
    {
      key: "upcoming",
      label: "Upcoming",
      value: Number(groups?.upcoming?.length || 0),
      detail: "Future travel bookings from the loaded booking list.",
    },
    {
      key: "past",
      label: "Past",
      value: Number(groups?.past?.length || 0),
      detail: "Past travel bookings from the loaded booking list.",
    },
    {
      key: "cancelled",
      label: "Cancelled",
      value: Number(stats?.cancelledBookings || groups?.cancelled?.length || 0),
      detail: "Cancelled bookings visible to admin.",
    },
    {
      key: "revenue",
      label: "Revenue",
      value: formatCurrency(stats?.totalRevenue || 0),
      detail: "Paid booking revenue from dashboard stats.",
      featured: true,
    },
  ];
}

export function getStatusUpdatePayload(values) {
  const payload = {
    bookingStatus: values.bookingStatus,
  };

  if (values.paymentStatus) {
    payload.paymentStatus = values.paymentStatus;
  }

  return payload;
}

export function getBookingStatusText(value) {
  return formatLabel(value || "");
}
