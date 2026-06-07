import {
  extractEntity,
  flattenErrors,
  formatLabel,
  getFriendlyErrorMessage,
  sanitizeErrorText,
} from "../../utils/helpers";

export const SCHEDULE_FIELD_LABELS = {
  bus: "Bus",
  route: "Route",
  departureDate: "Trip Start Date",
  departureTime: "Trip Start Time",
  arrivalDate: "Destination Reach Date",
  arrivalTime: "Destination Reach Time",
  baseFare: "Base Fare",
  status: "Status",
  returnTripMode: "Return Trip Mode",
  existingReturnScheduleId: "Existing Return Trip",
  "returnTrip.route": "Return Route (Optional)",
  "returnTrip.bus": "Return Bus",
  "returnTrip.departureDate": "Return Departure Date",
  "returnTrip.departureTime": "Return Departure Time",
  "returnTrip.arrivalDate": "Return Arrival Date",
  "returnTrip.arrivalTime": "Return Arrival Time",
  "returnTrip.baseFare": "Return Base Fare",
};

export const defaultScheduleValues = {
  bus: "",
  route: "",
  departureDate: "",
  departureTime: "",
  arrivalDate: "",
  arrivalTime: "",
  baseFare: "",
  status: "scheduled",
};

export const defaultReturnTripValues = {
  route: "",
  bus: "",
  departureDate: "",
  departureTime: "",
  arrivalDate: "",
  arrivalTime: "",
  baseFare: "",
  status: "scheduled",
};

export function getTodayDateInputValue() {
  const now = new Date();
  const timezoneOffset = now.getTimezoneOffset() * 60 * 1000;
  return new Date(now.getTime() - timezoneOffset).toISOString().slice(0, 10);
}

export function scheduleFromResponse(response) {
  const data = response?.data;

  if (data?.goingTrip) {
    return data.goingTrip;
  }

  if (data?.trip) {
    return data.trip;
  }

  return extractEntity(response);
}

function getReferenceId(value) {
  if (!value) {
    return "";
  }

  if (typeof value === "object") {
    return value?._id || value?.id || "";
  }

  return value;
}

function getScheduleFieldValue(values, modernKey, legacyKey) {
  if (values?.[modernKey] !== undefined && values?.[modernKey] !== null && values?.[modernKey] !== "") {
    return values[modernKey];
  }

  return values?.[legacyKey];
}

export function normalizeScheduleFormValues(schedule) {
  return {
    bus: getReferenceId(schedule?.bus || schedule?.busId),
    route: getReferenceId(schedule?.route || schedule?.routeId),
    departureDate: schedule?.departureDate ? String(schedule.departureDate).slice(0, 10) : "",
    departureTime: schedule?.departureTime || "",
    arrivalDate: schedule?.arrivalDate ? String(schedule.arrivalDate).slice(0, 10) : "",
    arrivalTime: schedule?.arrivalTime || "",
    baseFare:
      (schedule?.baseFare ?? schedule?.basePrice) === undefined ||
      (schedule?.baseFare ?? schedule?.basePrice) === null
        ? ""
        : String(schedule?.baseFare ?? schedule?.basePrice),
    status: schedule?.status || "scheduled",
  };
}

export function validateScheduleForm(values, options = {}) {
  return validateScheduleFormWithOptions(values, options);
}

function appendFieldError(fieldErrors, fieldName, message) {
  if (!message) {
    return;
  }

  fieldErrors[fieldName] = [...(fieldErrors[fieldName] || []), message];
}

function parseTimeValue(value) {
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

    return {
      hours: normalizedHour,
      minutes: minute,
    };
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

  return {
    hours: hour,
    minutes: minute,
  };
}

function buildComparableDate(dateValue, timeValue) {
  const normalizedDate = String(dateValue || "").trim();
  const parsedTime = parseTimeValue(timeValue);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate) || !parsedTime) {
    return null;
  }

  const [year, month, day] = normalizedDate.split("-").map(Number);
  const result = new Date(year, month - 1, day, parsedTime.hours, parsedTime.minutes, 0, 0);

  if (Number.isNaN(result.getTime())) {
    return null;
  }

  return result;
}

function buildDateTimeString(dateValue, timeValue) {
  const normalizedDate = String(dateValue || "").trim();
  const parsedTime = parseTimeValue(timeValue);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate) || !parsedTime) {
    return "";
  }

  return `${normalizedDate}T${String(parsedTime.hours).padStart(2, "0")}:${String(parsedTime.minutes).padStart(2, "0")}`;
}

function validateTripFields(values, prefix = "", options = {}) {
  const fieldErrors = {};
  const busValue = String(getScheduleFieldValue(values, "bus", "busId") || "").trim();
  const routeValue = String(getScheduleFieldValue(values, "route", "routeId") || "").trim();
  const baseFareValue = getScheduleFieldValue(values, "baseFare", "basePrice");
  const fieldName = (name) => (prefix ? `${prefix}.${name}` : name);
  const requireRoute = options.requireRoute ?? true;
  const allowPastDates = options.allowPastDates ?? false;
  const todayDate = getTodayDateInputValue();

  if (!busValue) {
    fieldErrors[fieldName("bus")] = ["Bus is required."];
  }

  if (requireRoute && !routeValue) {
    fieldErrors[fieldName("route")] = ["Route is required."];
  }

  if (!String(values.departureDate || "").trim()) {
    fieldErrors[fieldName("departureDate")] = ["Departure date is required."];
  } else if (!allowPastDates && String(values.departureDate).trim() < todayDate) {
    fieldErrors[fieldName("departureDate")] = ["Departure date cannot be in the past."];
  }

  if (!String(values.departureTime || "").trim()) {
    fieldErrors[fieldName("departureTime")] = ["Departure time is required."];
  }

  if (!String(values.arrivalDate || "").trim()) {
    fieldErrors[fieldName("arrivalDate")] = ["Arrival date is required."];
  } else if (!allowPastDates && String(values.arrivalDate).trim() < todayDate) {
    fieldErrors[fieldName("arrivalDate")] = ["Arrival date cannot be in the past."];
  } else if (
    String(values.departureDate || "").trim() &&
    String(values.arrivalDate || "").trim() < String(values.departureDate || "").trim()
  ) {
    fieldErrors[fieldName("arrivalDate")] = ["Arrival date cannot be before departure date."];
  }

  if (!String(values.arrivalTime || "").trim()) {
    fieldErrors[fieldName("arrivalTime")] = ["Arrival time is required."];
  }

  if (baseFareValue === "" || baseFareValue === null || baseFareValue === undefined) {
    fieldErrors[fieldName("baseFare")] = ["Base fare is required."];
  } else if (!Number.isFinite(Number(baseFareValue)) || Number(baseFareValue) <= 0) {
    fieldErrors[fieldName("baseFare")] = ["Base fare must be greater than 0."];
  }

  return fieldErrors;
}

export function validateScheduleFormWithOptions(values, options = {}) {
  const fieldErrors = validateTripFields(values, "", options);

  if (!values?.returnTripEnabled) {
    return fieldErrors;
  }

  if (!String(values.returnTripMode || "").trim()) {
    fieldErrors.returnTripMode = ["Choose how you want to handle the return trip."];
    return fieldErrors;
  }

  if (values.returnTripMode === "existing") {
    if (!String(values.existingReturnScheduleId || "").trim()) {
      fieldErrors.existingReturnScheduleId = ["Please choose an existing return trip."];
    }

    const goingArrival = buildComparableDate(values.arrivalDate, values.arrivalTime);
    const existingReturnSchedule = options.existingReturnSchedule || null;
    const existingReturnDeparture = existingReturnSchedule
      ? buildComparableDate(existingReturnSchedule.departureDate, existingReturnSchedule.departureTime)
      : null;

    if (goingArrival && existingReturnDeparture && existingReturnDeparture <= goingArrival) {
      appendFieldError(
        fieldErrors,
        "existingReturnScheduleId",
        "The selected return trip must depart after the going trip arrives.",
      );
    }

    return fieldErrors;
  }

  Object.assign(
    fieldErrors,
    validateTripFields(values.returnTrip || {}, "returnTrip", {
      requireRoute: options.requireReturnTripRoute ?? true,
      allowPastDates: options.allowPastDates ?? false,
    }),
  );

  const returnTripValues = values.returnTrip || {};
  const returnDeparture = buildComparableDate(returnTripValues.departureDate, returnTripValues.departureTime);
  const returnArrival = buildComparableDate(returnTripValues.arrivalDate, returnTripValues.arrivalTime);
  const goingArrival = buildComparableDate(values.arrivalDate, values.arrivalTime);

  if (
    String(returnTripValues.departureDate || "").trim() &&
    String(returnTripValues.departureTime || "").trim() &&
    !returnDeparture
  ) {
    appendFieldError(
      fieldErrors,
      "returnTrip.departureTime",
      "Use a valid return departure time like 20:00 or 8:00 PM.",
    );
  }

  if (
    String(returnTripValues.arrivalDate || "").trim() &&
    String(returnTripValues.arrivalTime || "").trim() &&
    !returnArrival
  ) {
    appendFieldError(
      fieldErrors,
      "returnTrip.arrivalTime",
      "Use a valid return arrival time like 20:00 or 8:00 PM.",
    );
  }

  if (goingArrival && returnDeparture && returnDeparture <= goingArrival) {
    appendFieldError(
      fieldErrors,
      "returnTrip.departureTime",
      "Return departure must be after the going trip arrival date and time.",
    );
  }

  if (returnDeparture && returnArrival && returnArrival <= returnDeparture) {
    appendFieldError(
      fieldErrors,
      "returnTrip.arrivalTime",
      "Return arrival must be after the return departure date and time.",
    );
  }

  return fieldErrors;
}

export function buildSchedulePayload(values) {
  const busValue = getScheduleFieldValue(values, "bus", "busId");
  const routeValue = getScheduleFieldValue(values, "route", "routeId");
  const baseFareValue = getScheduleFieldValue(values, "baseFare", "basePrice");

  return {
    bus: busValue,
    route: routeValue,
    departureDate: values.departureDate,
    departureTime: values.departureTime,
    arrivalDate: values.arrivalDate,
    arrivalTime: values.arrivalTime,
    baseFare: Number(baseFareValue),
    status: values.status || "scheduled",
  };
}

function buildTripPayload(values, route, source, destination) {
  const busValue = getScheduleFieldValue(values, "bus", "busId");
  const routeValue = getScheduleFieldValue(values, "route", "routeId");
  const baseFareValue = getScheduleFieldValue(values, "baseFare", "basePrice");

  return {
    ...(routeValue ? { routeId: routeValue } : {}),
    busId: busValue,
    source: source || route?.source || "",
    destination: destination || route?.destination || "",
    departureDateTime: buildDateTimeString(values.departureDate, values.departureTime),
    arrivalDateTime: buildDateTimeString(values.arrivalDate, values.arrivalTime),
    departureDate: values.departureDate,
    departureTime: values.departureTime,
    arrivalDate: values.arrivalDate,
    arrivalTime: values.arrivalTime,
    baseFare: Number(baseFareValue),
    status: values.status || "scheduled",
  };
}

export function buildRoundTripPayload(values, options = {}) {
  const goingRoute = options.goingRoute || null;
  const returnRoute = options.returnRoute || null;

  const payload = {
    goingTrip: buildTripPayload(
      values,
      goingRoute,
      goingRoute?.source || "",
      goingRoute?.destination || "",
    ),
    returnTripEnabled: true,
    returnTripMode: values.returnTripMode,
  };

  if (values.returnTripMode === "existing") {
    payload.existingReturnScheduleId = values.existingReturnScheduleId;
    return payload;
  }

  payload.returnTrip = buildTripPayload(
    values.returnTrip || {},
    returnRoute,
    returnRoute?.source || goingRoute?.destination || "",
    returnRoute?.destination || goingRoute?.source || "",
  );

  return payload;
}

export function normalizeScheduleError(error) {
  const response = error?.response?.data;
  const rawErrors = Array.isArray(response?.errors) ? response.errors : [];
  const fieldErrors = {};
  const errors = flattenErrors(response?.errors);

  rawErrors.forEach((entry) => {
    if (typeof entry === "string") {
      return;
    }

    const rawPath = entry?.path || entry?.param || entry?.field || "";
    const fieldKey = rawPath
      .replace(/^body\./, "")
      .replace(/^goingTrip\.busId$/, "bus")
      .replace(/^goingTrip\.routeId$/, "route")
      .replace(/^goingTrip\.baseFare$/, "baseFare")
      .replace(/^goingTrip\.departureDateTime$/, "departureTime")
      .replace(/^goingTrip\.arrivalDateTime$/, "arrivalTime")
      .replace(/^returnTrip\.busId$/, "returnTrip.bus")
      .replace(/^returnTrip\.routeId$/, "returnTrip.route")
      .replace(/^returnTrip\.baseFare$/, "returnTrip.baseFare")
      .replace(/^returnTrip\.departureDateTime$/, "returnTrip.departureTime")
      .replace(/^returnTrip\.arrivalDateTime$/, "returnTrip.arrivalTime")
      .replace(/^busId$/, "bus")
      .replace(/^routeId$/, "route")
      .replace(/^basePrice$/, "baseFare");
    const message = sanitizeErrorText(entry?.msg || entry?.message || "Invalid value.");

    if (SCHEDULE_FIELD_LABELS[fieldKey]) {
      fieldErrors[fieldKey] = [...(fieldErrors[fieldKey] || []), message];
    }
  });

  return {
    message: getFriendlyErrorMessage(response, error, errors),
    errors,
    fieldErrors,
  };
}

export function formatScheduleStatus(status) {
  return formatLabel(status || "");
}
