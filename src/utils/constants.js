const DEFAULT_PRODUCTION_API_BASE_URL = "https://bus-booking-backend-seven.vercel.app/api";
const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const API_BASE_URL =
  configuredApiBaseUrl || (import.meta.env.DEV ? "/api" : DEFAULT_PRODUCTION_API_BASE_URL);

const normalizedBaseUrl = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "") || "/";
export const ROUTER_BASENAME = normalizedBaseUrl === "/" ? undefined : normalizedBaseUrl;

export const ADMIN_TOKEN_KEY = "adminToken";
export const ADMIN_USER_KEY = "adminUser";

export const APP_NAME = "Likili Motorways";

export const STATUS_OPTIONS = [
  "active",
  "inactive",
  "pending",
  "draft",
  "published",
  "archived",
  "ready",
  "cancelled",
  "completed",
];

export const BOOKING_STATUS_OPTIONS = [
  "pending",
  "confirmed",
  "cancelled",
  "completed",
];

export const PRICE_DIRECTION_OPTIONS = ["increase", "decrease"];

export const ROUTE_META = {
  "/dashboard": {
    title: "Dashboard",
    description: "Track operations, bookings, fleet usage, and revenue.",
  },
  "/seat-layouts": {
    title: "Seat Layouts",
    description: "Manage seat templates and layout definitions.",
  },
  "/buses": {
    title: "Bus Management",
    description: "Manage buses, fleet details, and publishing state.",
  },
  "/routes": {
    title: "Routes",
    description: "Manage route definitions, stops, and route publishing.",
  },
  "/schedules": {
    title: "Schedules",
    description: "Manage trip schedules, timing, and pricing adjustments.",
  },
  "/bookings": {
    title: "Bookings",
    description: "Review bookings and update booking status.",
  },
  "/customers": {
    title: "Customers",
    description: "View customer information and activity.",
  },
  "/pricing": {
    title: "Pricing",
    description: "Manage pricing rules, increases, and decreases.",
  },
};
