export function createEmptyPoint() {
  return {
    _id: "",
    name: "",
    address: "",
    landmark: "",
    timeOffsetMinutes: "",
    isActive: true,
  };
}

export function createEmptyIntermediateStop() {
  return {
    _id: "",
    city: "",
    arrivalTime: "",
    departureTime: "",
    price: "",
    pickupPoints: [],
    dropPoints: [],
  };
}

export function normalizePoint(point = {}) {
  return {
    _id: point?._id || point?.id || "",
    name: String(point?.name || "").trim(),
    address: String(point?.address || "").trim(),
    landmark: String(point?.landmark || "").trim(),
    timeOffsetMinutes:
      point?.timeOffsetMinutes === undefined ||
      point?.timeOffsetMinutes === null ||
      point?.timeOffsetMinutes === ""
        ? ""
        : String(point.timeOffsetMinutes).trim(),
    isActive: point?.isActive !== false,
  };
}

export function hasPointContent(point = {}) {
  const normalizedPoint = normalizePoint(point);

  return Boolean(
    normalizedPoint.name ||
      normalizedPoint.address ||
      normalizedPoint.landmark ||
      normalizedPoint.timeOffsetMinutes ||
      normalizedPoint._id,
  );
}

function normalizePointForPayload(point = {}) {
  const normalizedPoint = normalizePoint(point);

  return {
    ...(normalizedPoint._id ? { _id: normalizedPoint._id } : {}),
    name: normalizedPoint.name,
    address: normalizedPoint.address,
    landmark: normalizedPoint.landmark,
    timeOffsetMinutes:
      normalizedPoint.timeOffsetMinutes === ""
        ? 0
        : Number(normalizedPoint.timeOffsetMinutes),
    isActive: normalizedPoint.isActive,
  };
}

function normalizePointCollection(points = []) {
  if (!Array.isArray(points)) {
    return [];
  }

  return points.map(normalizePoint);
}

function buildPointCollection(points = []) {
  return normalizePointCollection(points)
    .filter(hasPointContent)
    .map(normalizePointForPayload);
}

export function splitStopsForForm(stops = [], source = "", destination = "") {
  const normalizedStops = Array.isArray(stops) ? stops : [];
  const sourceStop =
    normalizedStops.find((stop) => stop?.isSource) ||
    normalizedStops.find((stop) => String(stop?.city || "").trim() === String(source || "").trim()) ||
    null;
  const destinationStop =
    normalizedStops.find((stop) => stop?.isDestination) ||
    normalizedStops.find((stop) => String(stop?.city || "").trim() === String(destination || "").trim()) ||
    null;
  const intermediateStops = normalizedStops
    .filter((stop) => {
      const stopId = stop?._id || stop?.id;
      const sourceId = sourceStop?._id || sourceStop?.id;
      const destinationId = destinationStop?._id || destinationStop?.id;

      if (sourceId && stopId && stopId === sourceId) {
        return false;
      }

      if (destinationId && stopId && stopId === destinationId) {
        return false;
      }

      if (stop?.isSource || stop?.isDestination) {
        return false;
      }

      if (
        !stopId &&
        (String(stop?.city || "").trim() === String(source || "").trim() ||
          String(stop?.city || "").trim() === String(destination || "").trim())
      ) {
        return false;
      }

      return true;
    })
    .map((stop) => ({
      _id: stop?._id || stop?.id || "",
      city: String(stop?.city || "").trim(),
      arrivalTime: String(stop?.arrivalTime || "").trim(),
      departureTime: String(stop?.departureTime || "").trim(),
      price:
        stop?.price === undefined || stop?.price === null || stop?.price === ""
          ? ""
          : String(stop.price).trim(),
      pickupPoints: normalizePointCollection(stop?.pickupPoints),
      dropPoints: normalizePointCollection(stop?.dropPoints),
    }));

  return {
    sourceStopId: sourceStop?._id || sourceStop?.id || "",
    sourceArrivalTime: String(sourceStop?.arrivalTime || "").trim(),
    sourceDepartureTime: String(sourceStop?.departureTime || "").trim(),
    destinationStopId: destinationStop?._id || destinationStop?.id || "",
    destinationArrivalTime: String(destinationStop?.arrivalTime || "").trim(),
    destinationDepartureTime: String(destinationStop?.departureTime || "").trim(),
    sourcePickupPoints: normalizePointCollection(sourceStop?.pickupPoints),
    destinationDropPoints: normalizePointCollection(destinationStop?.dropPoints),
    intermediateStops,
  };
}

export function buildStopsPayload({
  source,
  destination,
  sourceStopId,
  destinationStopId,
  sourceArrivalTime,
  sourceDepartureTime,
  sourcePickupPoints,
  destinationDropPoints,
  intermediateStops,
}) {
  const sourceCity = String(source || "").trim();
  const destinationCity = String(destination || "").trim();
  const middleStops = Array.isArray(intermediateStops) ? intermediateStops : [];

  const sourceStop = {
    ...(sourceStopId ? { _id: sourceStopId } : {}),
    city: sourceCity,
    sequence: 1,
    isSource: true,
    isDestination: false,
    arrivalTime: String(sourceArrivalTime || "").trim(),
    departureTime: String(sourceDepartureTime || "").trim(),
    pickupPoints: buildPointCollection(sourcePickupPoints),
    dropPoints: [],
  };

  const mappedIntermediateStops = middleStops.map((stop, index) => ({
    ...(stop?._id ? { _id: stop._id } : {}),
    city: String(stop?.city || "").trim(),
    sequence: index + 2,
    isSource: false,
    isDestination: false,
    arrivalTime: String(stop?.arrivalTime || "").trim(),
    departureTime: String(stop?.departureTime || "").trim(),
    ...(stop?.price === "" || stop?.price === undefined || stop?.price === null
      ? {}
      : { price: Number(stop.price) }),
    pickupPoints: buildPointCollection(stop?.pickupPoints),
    dropPoints: buildPointCollection(stop?.dropPoints),
  }));

  const destinationStop = {
    ...(destinationStopId ? { _id: destinationStopId } : {}),
    city: destinationCity,
    sequence: mappedIntermediateStops.length + 2,
    isSource: false,
    isDestination: true,
    pickupPoints: [],
    dropPoints: buildPointCollection(destinationDropPoints),
  };

  return [sourceStop, ...mappedIntermediateStops, destinationStop];
}
