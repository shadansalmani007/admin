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

function normalizeText(value = "") {
  return String(value || "").trim().toLowerCase();
}

function getStopIdentity(stop = {}, fallbackIndex = -1) {
  return stop?._id || stop?.id || `__index_${fallbackIndex}`;
}

function getStopSequence(stop = {}, fallbackIndex = 0) {
  const numericSequence = Number(stop?.sequence);

  if (Number.isFinite(numericSequence) && numericSequence > 0) {
    return numericSequence;
  }

  return fallbackIndex + 1;
}

export function splitStopsForForm(stops = [], source = "", destination = "") {
  const normalizedStops = Array.isArray(stops) ? stops : [];
  const orderedStops = normalizedStops
    .map((stop, index) => ({
      stop,
      index,
      id: getStopIdentity(stop, index),
      sequence: getStopSequence(stop, index),
      cityKey: normalizeText(stop?.city),
    }))
    .sort((left, right) => {
      if (left.sequence !== right.sequence) {
        return left.sequence - right.sequence;
      }

      return left.index - right.index;
    });
  const sourceCityKey = normalizeText(source);
  const destinationCityKey = normalizeText(destination);

  const sourceStopEntry =
    orderedStops.find(({ stop }) => stop?.isSource) ||
    orderedStops.find(({ cityKey }) => cityKey && cityKey === sourceCityKey) ||
    orderedStops[0] ||
    null;
  const destinationStopEntry =
    orderedStops.find(({ stop }) => stop?.isDestination) ||
    orderedStops.find(({ cityKey, id }) => cityKey && cityKey === destinationCityKey && id !== sourceStopEntry?.id) ||
    orderedStops[orderedStops.length - 1] ||
    null;
  const sourceStop = sourceStopEntry?.stop || null;
  const destinationStop = destinationStopEntry?.stop || null;
  const intermediateStops = orderedStops
    .filter((stop) => {
      if (stop.id === sourceStopEntry?.id) {
        return false;
      }

      if (stop.id === destinationStopEntry?.id) {
        return false;
      }

      if (stop.stop?.isSource || stop.stop?.isDestination) {
        return false;
      }

      if (stop.cityKey && (stop.cityKey === sourceCityKey || stop.cityKey === destinationCityKey)) {
        return false;
      }

      return true;
    })
    .map((stop) => ({
      _id: stop.stop?._id || stop.stop?.id || "",
      city: String(stop.stop?.city || "").trim(),
      arrivalTime: String(stop.stop?.arrivalTime || "").trim(),
      departureTime: String(stop.stop?.departureTime || "").trim(),
      price:
        stop.stop?.price === undefined || stop.stop?.price === null || stop.stop?.price === ""
          ? ""
          : String(stop.stop.price).trim(),
      pickupPoints: normalizePointCollection(stop.stop?.pickupPoints),
      dropPoints: normalizePointCollection(stop.stop?.dropPoints),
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
