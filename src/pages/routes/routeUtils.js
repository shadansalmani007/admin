import {
  extractEntity,
  flattenErrors,
  formatLabel,
  getFriendlyErrorMessage,
  sanitizeErrorText,
} from "../../utils/helpers";
import {
  buildStopsPayload,
  createEmptyIntermediateStop,
  createEmptyPoint,
  hasPointContent,
  normalizePoint,
  splitStopsForForm,
} from "../../utils/routeStops";

export const ROUTE_FIELD_LABELS = {
  source: "Source",
  destination: "Destination",
  distanceKm: "Distance",
  estimatedDuration: "Estimated Duration",
  status: "Status",
  sourcePickupPoints: "Source pickup points",
  destinationDropPoints: "Destination drop points",
  intermediateStops: "Intermediate stops",
  "intermediateStops.price": "Intermediate stop price",
};

export const ROUTE_STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

export const defaultRouteValues = {
  source: "",
  destination: "",
  sourceStopId: "",
  sourceArrivalTime: "",
  sourceDepartureTime: "",
  destinationStopId: "",
  destinationArrivalTime: "",
  destinationDepartureTime: "",
  sourcePickupPoints: [],
  destinationDropPoints: [],
  intermediateStops: [],
  stops: [],
  distanceKm: "",
  estimatedDuration: "",
  status: "active",
};

export function createEmptyStop(sequence = 1) {
  return {
    city: "",
    arrivalTime: "",
    departureTime: "",
    sequence: String(sequence),
  };
}

export function routeFromResponse(response) {
  return extractEntity(response);
}

export function getRouteDisplayName(route) {
  if (!route) {
    return "Unknown route";
  }

  return (
    route.name ||
    [route.source || route.origin, route.destination].filter(Boolean).join(" -> ") ||
    "Unnamed route"
  );
}

export function normalizeRouteFormValues(route) {
  const splitStops = splitStopsForForm(route?.stops, route?.source || route?.origin, route?.destination);

  return {
    source: route?.source || route?.origin || "",
    destination: route?.destination || "",
    sourceStopId: splitStops.sourceStopId,
    sourceArrivalTime: splitStops.sourceArrivalTime,
    sourceDepartureTime: splitStops.sourceDepartureTime,
    destinationStopId: splitStops.destinationStopId,
    destinationArrivalTime: splitStops.destinationArrivalTime,
    destinationDepartureTime: splitStops.destinationDepartureTime,
    sourcePickupPoints: splitStops.sourcePickupPoints,
    destinationDropPoints: splitStops.destinationDropPoints,
    intermediateStops: splitStops.intermediateStops,
    distanceKm:
      route?.distanceKm === undefined || route?.distanceKm === null
        ? route?.distance || ""
        : String(route.distanceKm),
    estimatedDuration: route?.estimatedDuration || "",
    status: route?.status || "active",
  };
}

function normalizePoints(points = []) {
  if (!Array.isArray(points)) {
    return [];
  }

  return points.map(normalizePoint);
}

function normalizeIntermediateStops(stops = []) {
  if (!Array.isArray(stops)) {
    return [];
  }

  return stops.map((stop) => ({
    _id: stop?._id || stop?.id || "",
    city: String(stop?.city || "").trim(),
    arrivalTime: String(stop?.arrivalTime || "").trim(),
    departureTime: String(stop?.departureTime || "").trim(),
    price:
      stop?.price === undefined || stop?.price === null || stop?.price === ""
        ? ""
        : String(stop.price).trim(),
    pickupPoints: normalizePoints(stop?.pickupPoints),
    dropPoints: normalizePoints(stop?.dropPoints),
  }));
}

export function buildRoutePayload(values) {
  const legacyStops =
    Array.isArray(values.stops) &&
    values.stops
      .map((stop, index) => ({
        city: String(stop?.city || "").trim(),
        arrivalTime: String(stop?.arrivalTime || "").trim(),
        departureTime: String(stop?.departureTime || "").trim(),
        sequence:
          stop?.sequence === undefined || stop?.sequence === null || stop?.sequence === ""
            ? index + 1
            : Number(stop.sequence),
      }))
      .filter((stop) => stop.city || stop.arrivalTime || stop.departureTime || stop.sequence);

  const hasLegacyStops = Array.isArray(legacyStops) && legacyStops.length > 0;
  const hasStructuredStopSections =
    (Array.isArray(values.sourcePickupPoints) && values.sourcePickupPoints.length > 0) ||
    (Array.isArray(values.destinationDropPoints) && values.destinationDropPoints.length > 0) ||
    (Array.isArray(values.intermediateStops) && values.intermediateStops.length > 0) ||
    Boolean(values.sourceStopId) ||
    Boolean(values.destinationStopId);

  return Object.entries({
    source: String(values.source || "").trim(),
    destination: String(values.destination || "").trim(),
    stops:
      hasLegacyStops && !hasStructuredStopSections
        ? legacyStops
          : buildStopsPayload({
            source: values.source,
            destination: values.destination,
            sourceStopId: values.sourceStopId,
            destinationStopId: values.destinationStopId,
            sourceArrivalTime: values.sourceArrivalTime,
            sourceDepartureTime: values.sourceDepartureTime,
            sourcePickupPoints: values.sourcePickupPoints,
            destinationDropPoints: values.destinationDropPoints,
            intermediateStops: values.intermediateStops,
          }),
    distanceKm: values.distanceKm === "" ? undefined : Number(values.distanceKm),
    estimatedDuration: String(values.estimatedDuration || "").trim(),
    status: values.status,
  }).reduce((accumulator, [key, value]) => {
    if (value === "" || value === null || value === undefined) {
      return accumulator;
    }

    accumulator[key] = value;
    return accumulator;
  }, {});
}

function validatePointList(points, fieldPrefix, fieldErrors, sectionLabel) {
  const normalizedPoints = normalizePoints(points);
  const filledPoints = normalizedPoints.filter(hasPointContent);

  filledPoints.forEach((point, index) => {
    if (!point.name) {
      fieldErrors[`${fieldPrefix}.${index}.name`] = [`${sectionLabel} name is required.`];
    }

    if (
      point.timeOffsetMinutes !== "" &&
      (!Number.isFinite(Number(point.timeOffsetMinutes)) || Number(point.timeOffsetMinutes) < 0)
    ) {
      fieldErrors[`${fieldPrefix}.${index}.timeOffsetMinutes`] = [
        "Time offset minutes must be a number greater than or equal to 0.",
      ];
    }
  });

  return filledPoints;
}

export function validateRouteForm(values) {
  const fieldErrors = {};
  const source = String(values.source || "").trim();
  const destination = String(values.destination || "").trim();
  const normalizedLegacyStops = Array.isArray(values.stops)
    ? values.stops.map((stop) => ({
        city: String(stop?.city || "").trim(),
        arrivalTime: String(stop?.arrivalTime || "").trim(),
        departureTime: String(stop?.departureTime || "").trim(),
        sequence: String(stop?.sequence || "").trim(),
      }))
    : [];
  const hasLegacyStops = normalizedLegacyStops.some(
    (stop) => stop.city || stop.arrivalTime || stop.departureTime || stop.sequence,
  );
  const hasStructuredStopSections =
    Array.isArray(values.sourcePickupPoints) &&
    Array.isArray(values.destinationDropPoints) &&
    Array.isArray(values.intermediateStops) &&
    ((values.sourcePickupPoints.length > 0 ||
      values.destinationDropPoints.length > 0 ||
      values.intermediateStops.length > 0 ||
      Boolean(values.sourceStopId) ||
      Boolean(values.destinationStopId)));

  if (!source) {
    fieldErrors.source = ["Source is required."];
  }

  if (!destination) {
    fieldErrors.destination = ["Destination is required."];
  }

  if (source && destination && source.toLowerCase() === destination.toLowerCase()) {
    fieldErrors.destination = ["Source and destination cannot be the same."];
  }

  if (values.distanceKm === "" || values.distanceKm === null || values.distanceKm === undefined) {
    fieldErrors.distanceKm = ["Distance is required."];
  } else if (!Number.isFinite(Number(values.distanceKm)) || Number(values.distanceKm) <= 0) {
    fieldErrors.distanceKm = ["Distance must be a positive number."];
  }

  if (!String(values.estimatedDuration || "").trim()) {
    fieldErrors.estimatedDuration = ["Estimated duration is required."];
  }

  if (!String(values.status || "").trim()) {
    fieldErrors.status = ["Status is required."];
  }

  if (hasLegacyStops && !hasStructuredStopSections) {
    normalizedLegacyStops.forEach((stop, index) => {
      if (!stop.city) {
        fieldErrors[`stops.${index}.city`] = ["Stop city is required."];
      }

      if (!stop.arrivalTime) {
        fieldErrors[`stops.${index}.arrivalTime`] = ["Arrival time is required."];
      }

      if (!stop.departureTime) {
        fieldErrors[`stops.${index}.departureTime`] = ["Departure time is required."];
      }

      if (!stop.sequence) {
        fieldErrors[`stops.${index}.sequence`] = ["Sequence is required."];
      } else if (!Number.isInteger(Number(stop.sequence)) || Number(stop.sequence) <= 0) {
        fieldErrors[`stops.${index}.sequence`] = ["Sequence must be a positive whole number."];
      }
    });

    return fieldErrors;
  }

  const sourcePickupPoints = validatePointList(
    values.sourcePickupPoints,
    "sourcePickupPoints",
    fieldErrors,
    "Pickup point",
  );
  const destinationDropPoints = validatePointList(
    values.destinationDropPoints,
    "destinationDropPoints",
    fieldErrors,
    "Drop point",
  );

  if (!sourcePickupPoints.some((point) => point.name)) {
    fieldErrors.sourcePickupPoints = [`Please add at least one pickup point for ${source || "the source city"}.`];
  }

  if (!destinationDropPoints.some((point) => point.name)) {
    fieldErrors.destinationDropPoints = [
      `Please add at least one drop point for ${destination || "the destination city"}.`,
    ];
  }

  if (!String(values.sourceArrivalTime || "").trim()) {
    fieldErrors.sourceArrivalTime = ["Source arrival time is required."];
  }

  if (!String(values.sourceDepartureTime || "").trim()) {
    fieldErrors.sourceDepartureTime = ["Source departure time is required."];
  }

  normalizeIntermediateStops(values.intermediateStops).forEach((stop, stopIndex) => {
    if (!stop.city) {
      fieldErrors[`intermediateStops.${stopIndex}.city`] = ["Intermediate stop city is required."];
    }

    if (!stop.arrivalTime) {
      fieldErrors[`intermediateStops.${stopIndex}.arrivalTime`] = ["Arrival time is required."];
    }

    if (!stop.departureTime) {
      fieldErrors[`intermediateStops.${stopIndex}.departureTime`] = ["Departure time is required."];
    }

    if (
      stop.price !== "" &&
      (!Number.isFinite(Number(stop.price)) || Number(stop.price) <= 0)
    ) {
      fieldErrors[`intermediateStops.${stopIndex}.price`] = [
        "Intermediate stop price must be greater than 0.",
      ];
    }

    validatePointList(
      stop.pickupPoints,
      `intermediateStops.${stopIndex}.pickupPoints`,
      fieldErrors,
      "Pickup point",
    );
    validatePointList(
      stop.dropPoints,
      `intermediateStops.${stopIndex}.dropPoints`,
      fieldErrors,
      "Drop point",
    );
  });

  return fieldErrors;
}

export function formatRouteStops(stops) {
  if (!Array.isArray(stops) || stops.length === 0) {
    return "No stops";
  }

  return stops
    .map((stop) => {
      const parts = [stop?.city || "Unknown city"];
      const pickupCount = Array.isArray(stop?.pickupPoints) ? stop.pickupPoints.filter((point) => point?.name).length : 0;
      const dropCount = Array.isArray(stop?.dropPoints) ? stop.dropPoints.filter((point) => point?.name).length : 0;

      if (pickupCount) {
        parts.push(`Pickup: ${pickupCount}`);
      }

      if (dropCount) {
        parts.push(`Drop: ${dropCount}`);
      }

      return parts.join(" | ");
    })
    .join(" || ");
}

export function normalizeRouteError(error) {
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
      .replace(/\[(\d+)\]/g, ".$1");
    const message = sanitizeErrorText(entry?.msg || entry?.message || "Invalid value.");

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

export {
  createEmptyIntermediateStop,
  createEmptyPoint,
};

export function formatRouteStatus(status) {
  return formatLabel(status || "");
}
