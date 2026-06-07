import {
  BOOKING_STATUS_OPTIONS,
  PRICE_DIRECTION_OPTIONS,
  STATUS_OPTIONS,
} from "./constants";
import {
  ensureArray,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatLabel,
} from "./helpers";
import { formatRouteStops } from "../pages/routes/routeUtils";

const statusField = {
  name: "status",
  label: "Status",
  type: "select",
  options: STATUS_OPTIONS.map((option) => ({
    label: formatLabel(option),
    value: option,
  })),
  placeholder: "Choose a status",
};

const BUS_TYPE_FORM_OPTIONS = [
  { label: "Seater", value: "seater" },
  { label: "Sleeper", value: "sleeper" },
  { label: "Semi Sleeper", value: "semi-sleeper" },
];

function validatePricingForm(values) {
  const fieldErrors = {};

  if (!String(values.routeId || "").trim()) {
    fieldErrors.routeId = ["Please select or enter a route first."];
  }

  if (!String(values.busType || "").trim()) {
    fieldErrors.busType = ["Please select a bus type."];
  }

  if (values.price === "" || values.price === null || values.price === undefined) {
    fieldErrors.price = ["Please enter a price amount."];
  } else if (!Number.isFinite(Number(values.price)) || Number(values.price) <= 0) {
    fieldErrors.price = ["Price must be greater than 0."];
  }

  return fieldErrors;
}

function transformPricingPayload(values) {
  return {
    name: values.name,
    type: values.type,
    direction: values.direction,
    routeId: values.routeId,
    busId: values.busId,
    busType: values.busType,
    price: values.price === "" ? undefined : Number(values.price),
    effectiveDate: values.effectiveDate,
    status: values.status,
  };
}

export const resourceConfigs = {
  seatLayouts: {
    key: "seatLayouts",
    singularLabel: "Seat Layout",
    pluralLabel: "Seat Layouts",
    routeBase: "/seat-layouts",
    apiResource: "seat-layouts",
    showRawSnapshot: false,
    searchFields: ["name", "code", "layoutType", "deckType", "status"],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
    allowPublish: false,
    headerDescription: null,
    headerActions: [
      { label: "Add Bus", to: "/buses/new", variant: "primary" },
      { label: "Create Route", to: "/routes/new", variant: "primary" },
    ],
    defaultValues: {
      name: "",
      layoutType: "",
      code: "",
      deckType: "single",
      totalSeats: "",
      status: "active",
    },
    columns: [
      { label: "Layout", render: (item) => item.name || item.code || "Unnamed layout" },
      { label: "Code", render: (item) => item.code || "N/A" },
      { label: "Layout Type", render: (item) => formatLabel(item.layoutType || "N/A") },
      { label: "Total Seats", render: (item) => item.totalSeats || item.capacity || "N/A" },
      { label: "Status", type: "status", key: "status" },
    ],
    detailFields: [
      { key: "name", label: "Name" },
      { key: "code", label: "Code" },
      { key: "layoutType", label: "Layout Type", format: formatLabel },
      { key: "totalSeats", label: "Total Seats" },
      { key: "rows", label: "Rows" },
      { key: "columns", label: "Columns" },
      { key: "status", label: "Status", format: formatLabel },
      { key: "createdAt", label: "Created", format: formatDateTime },
    ],
    formFields: [
      { name: "name", label: "Layout Name", type: "text", required: true, placeholder: "Executive 2x2 layout" },
      { name: "layoutType", label: "Layout Type", type: "text", placeholder: "2x2_seater" },
      {
        name: "deckType",
        label: "Deck Type",
        type: "select",
        options: [
          { label: "Single Deck", value: "single" },
          { label: "Double Deck", value: "double" },
        ],
      },
      { name: "totalSeats", label: "Total Seats", type: "number", placeholder: "45" },
      statusField,
    ],
  },
  buses: {
    key: "buses",
    singularLabel: "Bus",
    pluralLabel: "Buses",
    routeBase: "/buses",
    apiResource: "buses",
    showRawSnapshot: false,
    searchFields: ["busName", "busNumber", "busType", "totalSeats", "seatLayout", "isPublished"],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
    allowPublish: true,
    primaryActionLabel: "Register Bus",
    defaultValues: {
      busName: "",
      busNumber: "",
      seatLayout: "",
      busType: "",
      totalSeats: "",
      amenities: "",
    },
    summaryCards: [
      {
        label: "Active Fleet",
        value: (items) => items.filter((item) => item.isActive !== false).length,
        tone: "emerald",
      },
      {
        label: "Published",
        value: (items) => items.filter((item) => item.isPublished).length,
        tone: "indigo",
      },
      {
        label: "Seat Layouts Linked",
        value: (items) => items.filter((item) => item.seatLayout || item.seatLayoutId).length,
        tone: "amber",
      },
    ],
    columns: [
      { label: "Bus Name", render: (item) => item.busName || item.name || "N/A" },
      { label: "Bus Number", render: (item) => item.busNumber || "N/A" },
      { label: "Bus Type", render: (item) => formatLabel(item.busType || "N/A") },
      { label: "Seats", render: (item) => item.totalSeats || item.capacity || "N/A" },
      { label: "Published", render: (item) => (item.isPublished ? "Yes" : "No") },
    ],
    detailFields: [
      { key: "busName", label: "Bus Name" },
      { key: "busNumber", label: "Bus Number" },
      { key: "busType", label: "Bus Type", format: formatLabel },
      { key: "seatLayout", label: "Seat Layout" },
      { key: "totalSeats", label: "Total Seats" },
      { key: "amenities", label: "Amenities" },
      { key: "isPublished", label: "Published", format: (value) => (value ? "Yes" : "No") },
      { key: "createdAt", label: "Created", format: formatDateTime },
      { key: "updatedAt", label: "Updated", format: formatDateTime },
    ],
    formFields: [
      { name: "busName", label: "Bus Name", type: "text", required: true, placeholder: "Volvo AC Sleeper" },
      { name: "busNumber", label: "Bus Number", type: "text", required: true, placeholder: "BUS-102" },
      { name: "seatLayout", label: "Seat Layout", type: "text", placeholder: "Paste seat layout id" },
      { name: "busType", label: "Bus Type", type: "text", placeholder: "sleeper" },
      { name: "totalSeats", label: "Total Seats", type: "number", placeholder: "45" },
      { name: "amenities", label: "Amenities", type: "textarea", rows: 4, placeholder: "WiFi, AC, USB charging" },
    ],
  },
  routes: {
    key: "routes",
    singularLabel: "Route",
    pluralLabel: "Routes",
    routeBase: "/routes",
    apiResource: "routes",
    showRawSnapshot: false,
    headerDescription: null,
    searchFields: [
      "source",
      "origin",
      "destination",
      "estimatedDuration",
      "distanceKm",
      "status",
      "stops.city",
      "stops.pickupPoints.name",
      "stops.dropPoints.name",
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
    allowPublish: true,
    headerActions: [{ label: "Add Schedule", to: "/schedules/new", variant: "primary" }],
    defaultValues: {
      source: "",
      destination: "",
      stops: "",
      distanceKm: "",
      estimatedDuration: "",
    },
    columns: [
      { label: "Source", render: (item) => item.source || item.origin || "N/A" },
      { label: "Destination", render: (item) => item.destination || "N/A" },
      { label: "Distance", render: (item) => item.distanceKm || item.distance || "N/A" },
      { label: "Duration", render: (item) => item.estimatedDuration || "N/A" },
      { label: "Status", type: "status", key: "status" },
    ],
    detailFields: [
      { key: "name", label: "Name" },
      { key: "source", label: "Source" },
      { key: "destination", label: "Destination" },
      { key: "stops", label: "Stops", format: formatRouteStops },
      { key: "distanceKm", label: "Distance (km)" },
      { key: "estimatedDuration", label: "Estimated Duration" },
      { key: "isPublished", label: "Published", format: (value) => (value ? "Yes" : "No") },
      { key: "createdAt", label: "Created", format: formatDateTime },
      { key: "updatedAt", label: "Updated", format: formatDateTime },
    ],
    formFields: [
      { name: "source", label: "Source", type: "text", required: true, placeholder: "Lusaka" },
      { name: "destination", label: "Destination", type: "text", required: true, placeholder: "Ndola" },
      { name: "stops", label: "Stops", type: "text", placeholder: "Kabwe, Kapiri Mposhi" },
      { name: "distanceKm", label: "Distance (km)", type: "number", placeholder: "320" },
      { name: "estimatedDuration", label: "Estimated Duration", type: "text", placeholder: "4h 30m" },
    ],
  },
  schedules: {
    key: "schedules",
    singularLabel: "Schedule",
    pluralLabel: "Schedules",
    routeBase: "/schedules",
    apiResource: "schedules",
    actionsLayout: "below",
    searchFields: [
      "bus.busName",
      "bus.busNumber",
      "busId.busName",
      "busId.busNumber",
      "route.source",
      "route.destination",
      "routeId.source",
      "routeId.destination",
      "status",
      "departureDate",
      "departureTime",
    ],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
    allowPublish: true,
    showPricingAction: true,
    defaultValues: {
      bus: "",
      route: "",
      departureDate: "",
      departureTime: "",
      arrivalDate: "",
      arrivalTime: "",
      baseFare: "",
      status: "scheduled",
    },
    columns: [
      {
        label: "Bus Name",
        render: (item) => item.bus?.busName || item.busId?.busName || item.busName || "N/A",
      },
      {
        label: "Bus Number",
        render: (item) => item.bus?.busNumber || item.busId?.busNumber || "N/A",
      },
      {
        label: "Route",
        render: (item) =>
          `${item.route?.source || item.routeId?.source || "N/A"} -> ${
            item.route?.destination || item.routeId?.destination || "N/A"
          }`,
      },
      {
        label: "Departure",
        render: (item) =>
          `${formatDate(item.departureDate || item.date)} • ${item.departureTime || "N/A"}`,
      },
      {
        label: "Arrival",
        render: (item) =>
          `${formatDate(item.arrivalDate)} • ${item.arrivalTime || "N/A"}`,
      },
      {
        label: "Base Fare",
        render: (item) => formatCurrency(item.baseFare || item.basePrice || item.price || 0),
      },
      {
        label: "Seats",
        render: (item) =>
          `${item.availableSeats ?? "N/A"} / ${item.totalSeats ?? item.bus?.totalSeats ?? item.busId?.totalSeats ?? "N/A"}`,
      },
      { label: "Published", render: (item) => (item.isPublished ? "Yes" : "No") },
    ],
    detailFields: [
      { key: "bus.busName", label: "Bus Name" },
      { key: "bus.busNumber", label: "Bus Number" },
      { key: "route.source", label: "Source" },
      { key: "route.destination", label: "Destination" },
      { key: "departureDate", label: "Departure Date", format: formatDate },
      { key: "departureTime", label: "Departure Time" },
      { key: "arrivalDate", label: "Arrival Date", format: formatDate },
      { key: "arrivalTime", label: "Arrival Time" },
      { key: "baseFare", label: "Base Fare", format: formatCurrency },
      { key: "totalSeats", label: "Total Seats" },
      { key: "availableSeats", label: "Available Seats" },
      { key: "status", label: "Status", format: formatLabel },
      { key: "isPublished", label: "Published", format: (value) => (value ? "Yes" : "No") },
      { key: "createdAt", label: "Created", format: formatDateTime },
      { key: "updatedAt", label: "Updated", format: formatDateTime },
    ],
    formFields: [
      { name: "bus", label: "Bus", type: "text", required: true, placeholder: "Selected bus id" },
      { name: "route", label: "Route", type: "text", required: true, placeholder: "Selected route id" },
      { name: "departureDate", label: "Departure Date", type: "date" },
      { name: "departureTime", label: "Departure Time", type: "text", placeholder: "10:00" },
      { name: "arrivalDate", label: "Arrival Date", type: "date" },
      { name: "arrivalTime", label: "Arrival Time", type: "text", placeholder: "15:00" },
      { name: "baseFare", label: "Base Fare", type: "number", placeholder: "500" },
      statusField,
    ],
    pricingFields: [
      { name: "amount", label: "Amount", type: "number", required: true, placeholder: "250" },
      {
        name: "direction",
        label: "Adjustment Type",
        type: "select",
        options: PRICE_DIRECTION_OPTIONS.map((value) => ({
          label: formatLabel(value),
          value,
        })),
      },
      { name: "reason", label: "Reason", type: "textarea", rows: 4, placeholder: "Holiday demand uplift" },
      { name: "effectiveDate", label: "Effective Date", type: "date" },
    ],
  },
  bookings: {
    key: "bookings",
    singularLabel: "Booking",
    pluralLabel: "Bookings",
    routeBase: "/bookings",
    apiResource: "bookings",
    searchFields: ["bookingReference", "customerName", "status", "routeName"],
    allowCreate: false,
    allowEdit: false,
    allowDelete: false,
    allowPublish: false,
    showStatusUpdater: true,
    defaultValues: {},
    columns: [
      { label: "Reference", render: (item) => item.bookingReference || item.reference || "N/A" },
      { label: "Customer", render: (item) => item.customerName || item.customer?.name || "N/A" },
      { label: "Travel Date", render: (item) => formatDate(item.travelDate || item.createdAt) },
      { label: "Amount", render: (item) => formatCurrency(item.amount || item.totalAmount || 0) },
      { label: "Status", type: "status", key: "status" },
    ],
    detailFields: [
      { key: "bookingReference", label: "Reference" },
      { key: "customerName", label: "Customer Name" },
      { key: "customer.email", label: "Customer Email" },
      { key: "customer.phone", label: "Customer Phone" },
      { key: "routeName", label: "Route" },
      { key: "travelDate", label: "Travel Date", format: formatDate },
      { key: "amount", label: "Amount", format: formatCurrency },
      { key: "status", label: "Status", format: formatLabel },
      { key: "createdAt", label: "Booked At", format: formatDateTime },
    ],
    statusOptions: BOOKING_STATUS_OPTIONS.map((value) => ({
      label: formatLabel(value),
      value,
    })),
  },
  customers: {
    key: "customers",
    singularLabel: "Customer",
    pluralLabel: "Customers",
    routeBase: "/customers",
    apiResource: "customers",
    searchFields: ["name", "email", "phone", "status"],
    allowCreate: false,
    allowEdit: false,
    allowDelete: false,
    allowPublish: false,
    showRawSnapshot: false,
    getTitle: (entity) => entity?.customer?.name || "Customer",
    getStatus: (entity) => (entity?.customer?.isActive === false ? "inactive" : "active"),
    defaultValues: {},
    columns: [
      { label: "Name", render: (item) => item.name || "N/A" },
      { label: "Email", render: (item) => item.email || "N/A" },
      { label: "Phone", render: (item) => item.phone || "N/A" },
      { label: "Joined", render: (item) => formatDate(item.createdAt) },
      { label: "Status", type: "status", key: "status" },
    ],
    detailFields: [
      { key: "customer.name", label: "Name" },
      { key: "customer.email", label: "Email" },
      { key: "customer.phone", label: "Phone" },
      {
        key: "customer.isActive",
        label: "Status",
        format: (value) => (value === false ? "Inactive" : "Active"),
      },
      { key: "customer.role", label: "Role", format: formatLabel },
      { key: "stats.totalBookings", label: "Total Bookings" },
      { key: "stats.confirmedBookings", label: "Confirmed Bookings" },
      { key: "stats.paidPayments", label: "Paid Payments" },
      { key: "customer.createdAt", label: "Joined", format: formatDateTime },
      { key: "customer.updatedAt", label: "Updated", format: formatDateTime },
    ],
  },
  pricing: {
    key: "pricing",
    singularLabel: "Pricing Rule",
    pluralLabel: "Pricing Rules",
    heroKicker: null,
    headerDescription: null,
    routeBase: "/pricing",
    apiResource: "pricing",
    searchFields: ["name", "type", "direction", "status"],
    allowCreate: true,
    allowEdit: true,
    allowDelete: true,
    allowPublish: false,
    validateForm: validatePricingForm,
    transformPayload: transformPricingPayload,
    defaultValues: {
      name: "",
      type: "",
      direction: "increase",
      routeId: "",
      busId: "",
      busType: "",
      price: "",
      effectiveDate: "",
      status: "active",
    },
    columns: [
      { label: "Name", render: (item) => item.name || "N/A" },
      { label: "Type", render: (item) => formatLabel(item.type || "general") },
      { label: "Bus Type", render: (item) => formatLabel(item.busType || "N/A") },
      { label: "Direction", render: (item) => formatLabel(item.direction || "increase") },
      { label: "Price", render: (item) => formatCurrency(item.price || item.amount || 0) },
      { label: "Status", type: "status", key: "status" },
    ],
    detailFields: [
      { key: "name", label: "Name" },
      { key: "type", label: "Type", format: formatLabel },
      { key: "busType", label: "Bus Type", format: formatLabel },
      { key: "direction", label: "Direction", format: formatLabel },
      { key: "price", label: "Price", format: formatCurrency },
      { key: "routeId", label: "Route ID" },
      { key: "busId", label: "Bus ID" },
      { key: "effectiveDate", label: "Effective Date", format: formatDate },
      { key: "status", label: "Status", format: formatLabel },
      { key: "createdAt", label: "Created", format: formatDateTime },
      { key: "updatedAt", label: "Updated", format: formatDateTime },
    ],
    formFields: [
      { name: "name", label: "Rule Name", type: "text", placeholder: "Weekend surge" },
      { name: "type", label: "Type", type: "text", placeholder: "seasonal" },
      { name: "routeId", label: "Route ID", type: "text", required: true, placeholder: "Route id" },
      {
        name: "busType",
        label: "Bus Type",
        type: "select",
        required: true,
        options: BUS_TYPE_FORM_OPTIONS,
        placeholder: "Select bus type",
      },
      { name: "busId", label: "Bus ID", type: "text", placeholder: "Optional bus id" },
      {
        name: "direction",
        label: "Adjustment Type",
        type: "select",
        options: PRICE_DIRECTION_OPTIONS.map((value) => ({
          label: formatLabel(value),
          value,
        })),
      },
      { name: "price", label: "Price", type: "number", required: true, placeholder: "150" },
      { name: "effectiveDate", label: "Effective Date", type: "date" },
      statusField,
    ],
  },
};

export function getResourceConfig(resourceKey) {
  return resourceConfigs[resourceKey];
}

export function getResourceOptions() {
  return Object.values(resourceConfigs);
}

export function getDetailRows(config, entity) {
  return ensureArray(config?.detailFields).map((field) => {
    const value = field.key.includes(".")
      ? field.key.split(".").reduce((current, segment) => current?.[segment], entity)
      : entity?.[field.key];
    const formattedValue = field.format ? field.format(value, entity) : value;
    const hasValue =
      formattedValue !== undefined && formattedValue !== null && formattedValue !== "";

    return {
      label: field.label,
      value: hasValue ? formattedValue : "N/A",
    };
  });
}
