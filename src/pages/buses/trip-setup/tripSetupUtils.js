import { formatDate, getEntityId } from "../../../utils/helpers";
import { defaultRouteValues, normalizeRouteFormValues } from "../../routes/routeUtils";
import { defaultScheduleValues } from "../../schedules/scheduleUtils";
import { createEmptyPoint, createEmptyIntermediateStop } from "../../../utils/routeStops";

export function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

export function isMatchingDirection(route, source, destination) {
  return (
    normalizeText(route?.source) === normalizeText(source) &&
    normalizeText(route?.destination) === normalizeText(destination)
  );
}

export function findMatchingRoute(routes = [], source = "", destination = "", excludeId = "") {
  return routes.find((route) => {
    const routeId = String(getEntityId(route) || "");

    if (excludeId && routeId === String(excludeId)) {
      return false;
    }

    return isMatchingDirection(route, source, destination);
  }) || null;
}

export function getRouteLabel(route) {
  if (!route) {
    return "Route not selected";
  }

  return [route?.source || "Source", route?.destination || "Destination"].join(" to ");
}

export function getRouteStopsCount(route) {
  if (Array.isArray(route?.stops) && route.stops.length > 0) {
    return route.stops.length;
  }

  return 0;
}

export function getRouteStatusLabel(route) {
  if (route?.isPublished) {
    return "Published";
  }

  return route?.status === "inactive" ? "Inactive" : "Active";
}

export function getRouteStatusTone(route) {
  if (route?.isPublished) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (route?.status === "inactive") {
    return "border-slate-200 bg-slate-100 text-slate-600";
  }

  return "border-sky-200 bg-sky-50 text-sky-700";
}

export function getScheduleBus(schedule) {
  return schedule?.bus || schedule?.busId || null;
}

export function getScheduleRoute(schedule) {
  return schedule?.route || schedule?.routeId || null;
}

export function getScheduleStatusLabel(schedule) {
  return schedule?.isPublished ? "Published" : "Draft";
}

export function getScheduleStatusTone(schedule) {
  return schedule?.isPublished
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
}

export function getBusLabel(bus) {
  if (!bus) {
    return "Bus not selected";
  }

  return [bus?.busName || "Unnamed bus", bus?.busNumber || "No bus number"]
    .filter(Boolean)
    .join(" - ");
}

export function formatTravelTime(value) {
  const normalized = String(value || "").trim();
  return normalized || "TBD";
}

export function getDayDifferenceLabel(departureDate, arrivalDate) {
  if (!departureDate || !arrivalDate) {
    return "";
  }

  const start = new Date(`${departureDate}T00:00:00`);
  const end = new Date(`${arrivalDate}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "";
  }

  const diffDays = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return "Same day";
  }

  if (diffDays === 1) {
    return "Next day";
  }

  return `After ${diffDays} days`;
}

export function getDayDifferenceCount(departureDate, arrivalDate) {
  if (!departureDate || !arrivalDate) {
    return null;
  }

  const start = new Date(`${departureDate}T00:00:00`);
  const end = new Date(`${arrivalDate}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null;
  }

  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

export function getScheduleTimingLabel(schedule) {
  return {
    departure: [formatDate(schedule?.departureDate), formatTravelTime(schedule?.departureTime)]
      .filter((part) => part && part !== "N/A")
      .join(" "),
    arrival: [
      formatDate(schedule?.arrivalDate),
      formatTravelTime(schedule?.arrivalTime),
      getDayDifferenceLabel(schedule?.departureDate, schedule?.arrivalDate),
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export function getSchedulePreview(schedule) {
  const route = getScheduleRoute(schedule);
  const bus = getScheduleBus(schedule);
  const timing = getScheduleTimingLabel(schedule);

  return {
    routeLabel: getRouteLabel(route),
    busLabel: getBusLabel(bus),
    departure: timing.departure || "Not set",
    arrival: timing.arrival || "Not set",
  };
}

export function getArrivalDayOption(departureDate, arrivalDate) {
  if (!departureDate || !arrivalDate) {
    return "sameDay";
  }

  const start = new Date(`${departureDate}T00:00:00`);
  const end = new Date(`${arrivalDate}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "custom";
  }

  const diffDays = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) {
    return "sameDay";
  }

  if (diffDays === 1) {
    return "nextDay";
  }

  return "custom";
}

export function syncArrivalDate(departureDate, dayOption, fallbackArrivalDate = "") {
  const normalizedDepartureDate = String(departureDate || "").trim();

  if (!normalizedDepartureDate) {
    return fallbackArrivalDate;
  }

  if (dayOption === "custom") {
    return fallbackArrivalDate || normalizedDepartureDate;
  }

  const departure = new Date(`${normalizedDepartureDate}T00:00:00`);

  if (Number.isNaN(departure.getTime())) {
    return fallbackArrivalDate;
  }

  if (dayOption === "nextDay") {
    departure.setDate(departure.getDate() + 1);
  }

  return departure.toISOString().slice(0, 10);
}

function parseTimeToMinutes(value) {
  const normalizedValue = String(value || "").trim().toUpperCase();

  if (!normalizedValue) {
    return null;
  }

  const twelveHourMatch = normalizedValue.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);

  if (twelveHourMatch) {
    const [, rawHour, rawMinute = "00", meridiem] = twelveHourMatch;
    const hour = Number(rawHour);
    const minute = Number(rawMinute);

    if (!Number.isInteger(hour) || hour < 1 || hour > 12 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
      return null;
    }

    const normalizedHour = meridiem === "PM" && hour !== 12 ? hour + 12 : meridiem === "AM" && hour === 12 ? 0 : hour;
    return normalizedHour * 60 + minute;
  }

  const twentyFourHourMatch = normalizedValue.match(/^(\d{1,2})(?::(\d{2}))$/);

  if (!twentyFourHourMatch) {
    return null;
  }

  const [, rawHour, rawMinute] = twentyFourHourMatch;
  const hour = Number(rawHour);
  const minute = Number(rawMinute);

  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
    return null;
  }

  return hour * 60 + minute;
}

export function shiftDateByDays(dateValue, days) {
  const normalizedDate = String(dateValue || "").trim();

  if (!normalizedDate) {
    return "";
  }

  const result = new Date(`${normalizedDate}T00:00:00`);

  if (Number.isNaN(result.getTime())) {
    return "";
  }

  result.setDate(result.getDate() + Number(days || 0));
  return result.toISOString().slice(0, 10);
}

export function buildSuggestedReturnSchedule(schedule) {
  const departureDate = String(schedule?.departureDate || "").trim();
  const arrivalDate = String(schedule?.arrivalDate || "").trim();
  const departureTime = String(schedule?.departureTime || "").trim();
  const arrivalTime = String(schedule?.arrivalTime || "").trim();
  const tripDaySpan = getDayDifferenceCount(departureDate, arrivalDate);

  let suggestedDepartureDate = arrivalDate || departureDate;
  const suggestedDepartureTime = departureTime || arrivalTime;
  const arrivalMinutes = parseTimeToMinutes(arrivalTime);
  const returnDepartureMinutes = parseTimeToMinutes(suggestedDepartureTime);

  if (
    suggestedDepartureDate &&
    arrivalMinutes !== null &&
    returnDepartureMinutes !== null &&
    returnDepartureMinutes <= arrivalMinutes
  ) {
    suggestedDepartureDate = shiftDateByDays(suggestedDepartureDate, 1);
  }

  return {
    ...defaultScheduleValues,
    departureDate: suggestedDepartureDate,
    departureTime: suggestedDepartureTime,
    arrivalDate:
      suggestedDepartureDate && tripDaySpan !== null
        ? shiftDateByDays(suggestedDepartureDate, Math.max(tripDaySpan, 0))
        : suggestedDepartureDate,
    arrivalTime: arrivalTime || departureTime,
    baseFare:
      schedule?.baseFare === undefined || schedule?.baseFare === null || schedule?.baseFare === ""
        ? schedule?.basePrice ?? ""
        : schedule.baseFare,
    status: schedule?.status || defaultScheduleValues.status,
  };
}

function clonePoint(point = {}) {
  return {
    ...createEmptyPoint(),
    name: String(point?.name || "").trim(),
    address: String(point?.address || "").trim(),
    landmark: String(point?.landmark || "").trim(),
    timeOffsetMinutes:
      point?.timeOffsetMinutes === undefined ||
      point?.timeOffsetMinutes === null ||
      point?.timeOffsetMinutes === ""
        ? ""
        : String(point.timeOffsetMinutes),
  };
}

export function getReverseRouteDraft(route) {
  const normalizedRoute = normalizeRouteFormValues(route || defaultRouteValues);

  return {
    ...defaultRouteValues,
    source: normalizedRoute.destination,
    destination: normalizedRoute.source,
    sourceArrivalTime: normalizedRoute.destinationArrivalTime || normalizedRoute.sourceArrivalTime || "00:00",
    sourceDepartureTime:
      normalizedRoute.destinationDepartureTime || normalizedRoute.sourceDepartureTime || "00:00",
    sourcePickupPoints: normalizedRoute.destinationDropPoints.map(clonePoint),
    destinationDropPoints: normalizedRoute.sourcePickupPoints.map(clonePoint),
    intermediateStops: normalizedRoute.intermediateStops
      .slice()
      .reverse()
      .map((stop) => ({
        ...createEmptyIntermediateStop(),
        city: String(stop?.city || "").trim(),
        arrivalTime: String(stop?.arrivalTime || "").trim(),
        departureTime: String(stop?.departureTime || "").trim(),
        price:
          stop?.price === undefined || stop?.price === null || stop?.price === ""
            ? ""
            : String(stop.price).trim(),
      })),
    distanceKm: normalizedRoute.distanceKm,
    estimatedDuration: normalizedRoute.estimatedDuration,
    status: normalizedRoute.status || "active",
  };
}

export function getCreatedEntityId(response) {
  return (
    getEntityId(response?.data) ||
    getEntityId(response?.data?.item) ||
    getEntityId(response?.data?.record) ||
    getEntityId(response?.data?.trip) ||
    getEntityId(response?.data?.goingTrip) ||
    ""
  );
}

export function getPublishFlowRouteValues(values) {
  const fallbackTime = "00:00";

  return {
    ...values,
    sourceArrivalTime: String(values?.sourceArrivalTime || "").trim() || fallbackTime,
    sourceDepartureTime: String(values?.sourceDepartureTime || "").trim() || fallbackTime,
  };
}

export function getStepStatus(index, currentStepIndex) {
  if (index < currentStepIndex) {
    return "completed";
  }

  if (index === currentStepIndex) {
    return "current";
  }

  return "upcoming";
}
