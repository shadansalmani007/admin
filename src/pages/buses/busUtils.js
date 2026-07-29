import {
  extractCollection,
  extractEntity,
  flattenErrors,
  formatLabel,
  getEntityId,
  getFriendlyErrorMessage,
  sanitizeErrorText,
} from "../../utils/helpers";

export const BUS_FIELD_LABELS = {
  busName: "Bus Name",
  busNumber: "Bus Number",
  busType: "Bus Type",
  totalSeats: "Total Seats",
  seatLayout: "Seat Layout",
  seatLayoutId: "Seat Layout",
  seatLayoutConfig: "Seat Layout",
  name: "Layout Name",
  status: "Layout Status",
  selectedSettingTypeId: "Seat Setting Type",
  leftTotalSeats: "Left Total Seats",
  rightTotalSeats: "Right Total Seats",
  leftRows: "Left Rows",
  rightRows: "Right Rows",
  leftSeatsPerRow: "Left Seats Per Row",
  rightSeatsPerRow: "Right Seats Per Row",
  backSeatsCount: "Back Seats Count",
  layoutStructure: "Generated Seat Layout",
  amenities: "Amenities",
  isActive: "Active Status",
  isPublished: "Published Status",
};

function getAutoSeatLayoutName(totalSeats) {
  const numericSeats = Number(totalSeats);
  return Number.isFinite(numericSeats) && numericSeats > 0 ? `${numericSeats} Seat Layout` : "Seat Layout";
}

function isGeneratedSeatLayoutName(value = "") {
  return /^\d+\s+seat(?:\s+static)?\s+layout$/i.test(String(value || "").trim()) || /^\d+\s+seated$/i.test(String(value || "").trim());
}

export function getSeatLayoutDisplayName(layout) {
  if (!layout) {
    return "Unknown layout";
  }

  const totalSeats = getSeatLayoutTotalSeats(layout);
  const name = String(layout.name || "").trim();
  const layoutName = String(layout.layoutName || "").trim();
  const title = String(layout.title || "").trim();
  const preferredName = name || layoutName || title;

  if (totalSeats > 0 && (!preferredName || isGeneratedSeatLayoutName(preferredName))) {
    return getAutoSeatLayoutName(totalSeats);
  }

  return preferredName || layout.code || `Layout ${getEntityId(layout)}`;
}

export function inferBusTypeFromSeatLayout(layout, fallbackBusType = "") {
  const layoutType = String(layout?.layoutType || "").toLowerCase();
  const title = String(layout?.title || layout?.name || "").toLowerCase();
  const sourceText = `${layoutType} ${title}`;

  if (sourceText.includes("sleeper")) {
    return "sleeper";
  }

  if (sourceText.includes("luxury") || sourceText.includes("semi")) {
    return "semi-sleeper";
  }

  if (sourceText.includes("seater") || sourceText.includes("seat")) {
    return "seater";
  }

  return String(fallbackBusType || "").trim() || "seater";
}

export function getSeatLayoutTotalSeats(layout) {
  const totalSeats = layout?.totalSeats ?? layout?.total_seat ?? layout?.capacity;
  return Number.isFinite(Number(totalSeats)) && Number(totalSeats) > 0 ? Number(totalSeats) : 0;
}

export function getSeatLayoutMap(layouts = []) {
  return layouts.reduce((accumulator, layout) => {
    const id = getEntityId(layout);

    if (id) {
      accumulator[id] = layout;
    }

    return accumulator;
  }, {});
}

export function getBusSeatLayout(bus, seatLayoutMap = {}) {
  if (bus?.seatLayout && typeof bus.seatLayout === "object") {
    return bus.seatLayout;
  }

  if (bus?.seatLayout && typeof bus.seatLayout === "string") {
    return seatLayoutMap[bus.seatLayout] || null;
  }

  if (bus?.seatLayoutId && typeof bus.seatLayoutId === "object") {
    return bus.seatLayoutId;
  }

  const seatLayoutId = typeof bus?.seatLayoutId === "string" ? bus.seatLayoutId : undefined;
  return seatLayoutId ? seatLayoutMap[seatLayoutId] : null;
}

export function getBusSeatLayoutName(bus, seatLayoutMap = {}) {
  const layout = getBusSeatLayout(bus, seatLayoutMap);
  return layout ? getSeatLayoutDisplayName(layout) : "Unknown layout";
}

export function getAmenitiesText(value) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }

  return value || "";
}

export function parseAmenities(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function normalizeBusFormValues(bus) {
  return {
    busName: bus?.busName || "",
    busNumber: bus?.busNumber || "",
    busType: bus?.busType || "",
    totalSeats:
      bus?.totalSeats === undefined || bus?.totalSeats === null
        ? ""
        : String(bus.totalSeats),
    seatLayout:
      typeof bus?.seatLayout === "object"
        ? getEntityId(bus.seatLayout) || ""
        : bus?.seatLayout ||
          (typeof bus?.seatLayoutId === "object"
            ? getEntityId(bus.seatLayoutId) || ""
            : bus?.seatLayoutId || ""),
    amenities: getAmenitiesText(bus?.amenities),
  };
}

export function buildBusPayload(formValues, seatLayoutPayload = null) {
  const payload = {
    busName: String(formValues.busName || "").trim(),
    busNumber: String(formValues.busNumber || "").trim(),
    totalSeats: Number(formValues.totalSeats),
    amenities: parseAmenities(formValues.amenities),
  };

  if (seatLayoutPayload) {
    payload.seatLayoutConfig = seatLayoutPayload;
  } else if (String(formValues.seatLayout || "").trim()) {
    payload.seatLayout = String(formValues.seatLayout || "").trim();
  }

  return payload;
}

export function validateBusForm(formValues) {
  const fieldErrors = {};

  if (!String(formValues.busName || "").trim()) {
    fieldErrors.busName = ["Bus name is required."];
  }

  if (!String(formValues.busNumber || "").trim()) {
    fieldErrors.busNumber = ["Bus number is required."];
  }

  if (formValues.totalSeats === "" || formValues.totalSeats === null || formValues.totalSeats === undefined) {
    fieldErrors.totalSeats = ["Total seats is required."];
  } else if (!Number.isFinite(Number(formValues.totalSeats)) || Number(formValues.totalSeats) <= 0) {
    fieldErrors.totalSeats = ["Total seats must be a positive number."];
  }

  return fieldErrors;
}

function getFieldKey(error) {
  const rawPath = error?.path || error?.param || error?.field || "";
  const normalizedPath = rawPath.replace(/^body\./, "");
  const condensedPath = normalizedPath.replace(/^seatLayoutConfig\./, "");
  const fieldMap = {
    total_seat: "selectedSettingTypeId",
    setting_type_id: "selectedSettingTypeId",
    left_total_seats: "leftTotalSeats",
    right_total_seats: "rightTotalSeats",
    left_rows: "leftRows",
    right_rows: "rightRows",
    left_seats_per_row: "leftSeatsPerRow",
    right_seats_per_row: "rightSeatsPerRow",
    back_seats_count: "backSeatsCount",
    seat_layout: "layoutStructure",
    layoutStructure: "layoutStructure",
  };
  const mappedPath = fieldMap[condensedPath] || condensedPath;
  return BUS_FIELD_LABELS[mappedPath] ? mappedPath : null;
}

function getFieldMessage(error) {
  return sanitizeErrorText(error?.msg || error?.message || "Invalid value.");
}

export function normalizeBusApiError(error) {
  const response = error?.response?.data;
  const rawErrors = Array.isArray(response?.errors) ? response.errors : [];
  const fieldErrors = {};
  const errors = flattenErrors(response?.errors);

  rawErrors.forEach((entry) => {
    if (typeof entry === "string") {
      return;
    }

    const fieldKey = getFieldKey(entry);
    const message = getFieldMessage(entry);

    if (fieldKey) {
      fieldErrors[fieldKey] = [...(fieldErrors[fieldKey] || []), message];
    }
  });

  return {
    message: getFriendlyErrorMessage(response, error, errors),
    errors,
    fieldErrors,
  };
}

export function seatLayoutsFromResponse(response) {
  return extractCollection(response);
}

export function busFromResponse(response) {
  return extractEntity(response);
}

export function busesFromResponse(response) {
  return extractCollection(response);
}

export function deriveBusListSummary(buses = []) {
  return {
    total: buses.length,
    active: buses.filter((bus) => bus?.isActive !== false).length,
    published: buses.filter((bus) => bus?.isPublished).length,
  };
}

export function formatBusType(busType) {
  return formatLabel(busType || "");
}

export function getBusWorkflowState(bus, routes = [], schedules = []) {
  const busId = getEntityId(bus);
  const linkedSchedules = schedules.filter((schedule) => {
    const scheduleBusId =
      typeof (schedule?.bus || schedule?.busId) === "object"
        ? getEntityId(schedule?.bus || schedule?.busId)
        : schedule?.bus || schedule?.busId;
    return scheduleBusId === busId;
  });
  const linkedRoutes = linkedSchedules
    .map((schedule) => {
      const routeId =
        typeof (schedule?.route || schedule?.routeId) === "object"
          ? getEntityId(schedule?.route || schedule?.routeId)
          : schedule?.route || schedule?.routeId;

      return routes.find((route) => getEntityId(route) === routeId);
    })
    .filter(Boolean);
  const hasSchedules = linkedSchedules.length > 0;
  const hasPublishedRoute = linkedRoutes.some((route) => route?.isPublished);
  const hasPublishedSchedule = linkedSchedules.some((schedule) => schedule?.isPublished);
  const isFullyPublished = Boolean(bus?.isPublished) && hasPublishedRoute && hasPublishedSchedule;

  if (isFullyPublished) {
    return {
      label: "Live for Booking",
      tone: "emerald",
    };
  }

  if (hasSchedules) {
    return {
      label: "Trip Setup Added",
      tone: "amber",
    };
  }

  if (bus?.isPublished) {
    return {
      label: "Bus Published Only",
      tone: "amber",
    };
  }

  if (linkedRoutes.length > 0) {
    return {
      label: "Trip Setup Started",
      tone: "indigo",
    };
  }

  return {
    label: "Bus Details Only",
    tone: "slate",
  };
}
