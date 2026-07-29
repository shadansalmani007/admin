import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Loader from "../../components/common/Loader";
import ErrorMessage from "../../components/common/ErrorMessage";
import {
  createRoute,
  getRoutes,
  getRouteById,
  publishRoute,
  updateRoute,
} from "../../api/adminApi";
import { extractCollection, extractPagination, getEntityId } from "../../utils/helpers";
import {
  buildRoutePayload,
  createEmptyIntermediateStop,
  createEmptyPoint,
  defaultRouteValues,
  normalizeRouteError,
  normalizeRouteFormValues,
  routeFromResponse,
  ROUTE_STATUS_OPTIONS,
  validateRouteForm,
} from "./routeUtils";

const PAGE_SIZE = 200;

function FieldError({ errors = [] }) {
  if (!errors.length) {
    return null;
  }

  return (
    <ul className="mt-2 space-y-1 text-xs font-medium text-rose-600">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

function PointCard({
  title,
  point,
  onChange,
  onRemove,
  fieldErrors,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-bold text-slate-700">{title}</h4>
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Name
          </label>
          <input
            type="text"
            value={point.name}
            onChange={(event) => onChange("name", event.target.value)}
            placeholder="Point name"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          <FieldError errors={fieldErrors.name} />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Address
          </label>
          <input
            type="text"
            value={point.address}
            onChange={(event) => onChange("address", event.target.value)}
            placeholder="Address"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Landmark
          </label>
          <input
            type="text"
            value={point.landmark}
            onChange={(event) => onChange("landmark", event.target.value)}
            placeholder="Landmark"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Time Offset Minutes
          </label>
          <input
            type="number"
            min="0"
            value={point.timeOffsetMinutes}
            onChange={(event) => onChange("timeOffsetMinutes", event.target.value)}
            placeholder="0"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          <FieldError errors={fieldErrors.timeOffsetMinutes} />
        </div>
      </div>
    </div>
  );
}

function PointsSection({
  title,
  subtitle,
  points,
  fieldErrors,
  onAdd,
  onChange,
  onRemove,
  emptyText,
  addLabel,
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-800">{title}</h3>
          {subtitle ? <p className="mt-1 text-xs text-slate-500">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
        >
          <Plus className="h-3.5 w-3.5" />
          {addLabel}
        </button>
      </div>

      {points.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-4 text-sm text-slate-500">
          {emptyText}
        </div>
      ) : (
        <div className="space-y-4">
          {points.map((point, index) => (
            <PointCard
              key={point._id || `${title}-${index}`}
              title={`${addLabel.replace("Add ", "")} ${index + 1}`}
              point={point}
              onChange={(field, value) => onChange(index, field, value)}
              onRemove={() => onRemove(index)}
              fieldErrors={{
                name: fieldErrors?.[`${index}.name`] || [],
                timeOffsetMinutes: fieldErrors?.[`${index}.timeOffsetMinutes`] || [],
              }}
            />
          ))}
        </div>
      )}

      <FieldError errors={fieldErrors?.section || []} />
    </div>
  );
}

function StopTimingSection({
  title,
  subtitle,
  arrivalName,
  departureName,
  arrivalValue,
  departureValue,
  arrivalErrors,
  departureErrors,
  onChange,
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-5">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        {subtitle ? <p className="mt-1 text-xs text-slate-500">{subtitle}</p> : null}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Bus Arival Time
          </label>
          <input
            type="text"
            name={arrivalName}
            value={arrivalValue}
            onChange={onChange}
            placeholder="8:00 PM or 20:00"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          <FieldError errors={arrivalErrors} />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Departure Time
          </label>
          <input
            type="text"
            name={departureName}
            value={departureValue}
            onChange={onChange}
            placeholder="8:15 PM or 20:15"
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
          />
          <FieldError errors={departureErrors} />
        </div>
      </div>
    </div>
  );
}

function IntermediateStopCard({
  stop,
  index,
  fieldErrors,
  onChange,
  onAddPickupPoint,
  onChangePickupPoint,
  onRemovePickupPoint,
  onAddDropPoint,
  onChangeDropPoint,
  onRemoveDropPoint,
  onRemoveStop,
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-800">
            Intermediate Stop: {stop.city || "New stop"}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Add city details, then optionally define pickup and drop points inside this stop.
          </p>
        </div>
        <button
          type="button"
          onClick={onRemoveStop}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove Stop
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            City
          </label>
          <input
            type="text"
            value={stop.city}
            onChange={(event) => onChange("city", event.target.value)}
            placeholder="Delhi"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
          <FieldError errors={fieldErrors.city} />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Bus Arrival Time
          </label>
          <input
            type="text"
            value={stop.arrivalTime}
            onChange={(event) => onChange("arrivalTime", event.target.value)}
            placeholder="8:30 PM or 20:30"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
          <FieldError errors={fieldErrors.arrivalTime} />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Departure Time
          </label>
          <input
            type="text"
            value={stop.departureTime}
            onChange={(event) => onChange("departureTime", event.target.value)}
            placeholder="8:40 PM or 20:40"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
          <FieldError errors={fieldErrors.departureTime} />
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Price
          </label>
          <input
            type="number"
            min="0"
            value={stop.price || ""}
            onChange={(event) => onChange("price", event.target.value)}
            placeholder="450"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
          <p className="mt-2 text-xs text-slate-500">Optional fare up to this station.</p>
          <FieldError errors={fieldErrors.price} />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <PointsSection
          title={`Pickup points in ${stop.city || "this stop"}`}
          subtitle="Optional. If you add a pickup point, its name is required."
          points={stop.pickupPoints}
          fieldErrors={{
            section: fieldErrors.pickupPointsSection,
            ...fieldErrors.pickupPoints,
          }}
          onAdd={onAddPickupPoint}
          onChange={onChangePickupPoint}
          onRemove={onRemovePickupPoint}
          emptyText="No pickup points added for this intermediate stop."
          addLabel="Add pickup point"
        />

        <PointsSection
          title={`Drop points in ${stop.city || "this stop"}`}
          subtitle="Optional. If you add a drop point, its name is required."
          points={stop.dropPoints}
          fieldErrors={{
            section: fieldErrors.dropPointsSection,
            ...fieldErrors.dropPoints,
          }}
          onAdd={onAddDropPoint}
          onChange={onChangeDropPoint}
          onRemove={onRemoveDropPoint}
          emptyText="No drop points added for this intermediate stop."
          addLabel="Add drop point"
        />
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label, helperText }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <div>
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        {helperText ? <p className="mt-1 text-xs text-slate-500">{helperText}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onChange}
        className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border p-1 transition ${
          checked ? "border-indigo-600 bg-indigo-600" : "border-slate-300 bg-slate-200"
        }`}
      >
        <span
          className="block h-5 w-5 rounded-full bg-white shadow-sm transition"
          style={{ transform: checked ? "translateX(20px)" : "translateX(0)" }}
        />
      </button>
    </div>
  );
}

function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

function isMatchingDirection(route, source, destination) {
  return (
    normalizeText(route?.source) === normalizeText(source) &&
    normalizeText(route?.destination) === normalizeText(destination)
  );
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

function buildReverseRouteValues(values) {
  return {
    ...defaultRouteValues,
    source: String(values.destination || "").trim(),
    destination: String(values.source || "").trim(),
    sourceArrivalTime: String(values.destinationArrivalTime || values.sourceArrivalTime || "00:00").trim() || "00:00",
    sourceDepartureTime:
      String(values.destinationDepartureTime || values.sourceDepartureTime || "00:00").trim() || "00:00",
    sourcePickupPoints: (values.destinationDropPoints || []).map(clonePoint),
    destinationDropPoints: (values.sourcePickupPoints || []).map(clonePoint),
    intermediateStops: (values.intermediateStops || [])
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
    distanceKm: values.distanceKm,
    estimatedDuration: values.estimatedDuration,
    status: values.status || "active",
  };
}

function RouteForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [formValues, setFormValues] = useState(defaultRouteValues);
  const [routes, setRoutes] = useState([]);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [returnRouteEnabled, setReturnRouteEnabled] = useState(false);
  const [existingReturnRouteId, setExistingReturnRouteId] = useState("");
  const [returnTripDayOption, setReturnTripDayOption] = useState("sameDay");

  const pageTitle = useMemo(
    () => (isEditMode ? "Edit Route" : "Create Route"),
    [isEditMode],
  );

  const matchingReturnRoutes = useMemo(
    () =>
      routes.filter((route) =>
        isMatchingDirection(route, formValues.destination, formValues.source),
      ),
    [formValues.destination, formValues.source, routes],
  );

  useEffect(() => {
    async function loadRoute() {
      if (!isEditMode) {
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await getRouteById(id);
        setFormValues(normalizeRouteFormValues(routeFromResponse(response)));
      } catch (nextError) {
        setError(normalizeRouteError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadRoute();
  }, [id, isEditMode]);

  useEffect(() => {
    async function loadRoutes() {
      if (isEditMode) {
        return;
      }

      try {
        const items = [];
        let page = 1;
        let hasMore = true;

        while (hasMore) {
          const response = await getRoutes({
            page,
            limit: PAGE_SIZE,
            pageSize: PAGE_SIZE,
          });
          const currentItems = extractCollection(response);
          const pagination = extractPagination(response);

          items.push(...currentItems);

          if (pagination?.totalPages) {
            hasMore = page < Number(pagination.totalPages);
          } else {
            hasMore = currentItems.length === PAGE_SIZE;
          }

          page += 1;
        }

        setRoutes(items);
      } catch (_nextError) {
        setRoutes([]);
      }
    }

    loadRoutes();
  }, [isEditMode]);

  useEffect(() => {
    if (!returnRouteEnabled) {
      return;
    }

    setExistingReturnRouteId((current) => {
      const isStillValid = matchingReturnRoutes.some(
        (route) => String(getEntityId(route)) === String(current),
      );

      if (isStillValid) {
        return current;
      }

      return String(getEntityId(matchingReturnRoutes[0]) || "");
    });
  }, [matchingReturnRoutes, returnRouteEnabled]);

  useEffect(() => {
    if (String(formValues.source || "").trim() && formValues.sourcePickupPoints.length === 0) {
      setFormValues((current) => ({
        ...current,
        sourcePickupPoints: [createEmptyPoint()],
      }));
    }
  }, [formValues.source, formValues.sourcePickupPoints.length]);

  useEffect(() => {
    if (String(formValues.destination || "").trim() && formValues.destinationDropPoints.length === 0) {
      setFormValues((current) => ({
        ...current,
        destinationDropPoints: [createEmptyPoint()],
      }));
    }
  }, [formValues.destination, formValues.destinationDropPoints.length]);

  function clearFieldError(fieldKey) {
    setFieldErrors((current) => {
      const next = { ...current };
      Object.keys(next).forEach((key) => {
        if (key === fieldKey || key.startsWith(`${fieldKey}.`)) {
          delete next[key];
        }
      });
      return next;
    });
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((current) => ({
      ...current,
      [name]: value,
    }));
    clearFieldError(name);
  }

  function updatePointCollection(collectionKey, index, field, value) {
    setFormValues((current) => ({
      ...current,
      [collectionKey]: current[collectionKey].map((point, pointIndex) =>
        pointIndex === index
          ? {
              ...point,
              [field]: value,
            }
          : point,
      ),
    }));
    clearFieldError(`${collectionKey}.${index}.${field}`);
    clearFieldError(collectionKey);
  }

  function addPoint(collectionKey) {
    setFormValues((current) => ({
      ...current,
      [collectionKey]: [...current[collectionKey], createEmptyPoint()],
    }));
    clearFieldError(collectionKey);
  }

  function removePoint(collectionKey, index) {
    setFormValues((current) => ({
      ...current,
      [collectionKey]: current[collectionKey].filter((_, pointIndex) => pointIndex !== index),
    }));
    clearFieldError(collectionKey);
  }

  function addIntermediateStop() {
    setFormValues((current) => ({
      ...current,
      intermediateStops: [...current.intermediateStops, createEmptyIntermediateStop()],
    }));
    clearFieldError("intermediateStops");
  }

  function updateIntermediateStop(index, field, value) {
    setFormValues((current) => ({
      ...current,
      intermediateStops: current.intermediateStops.map((stop, stopIndex) =>
        stopIndex === index
          ? {
              ...stop,
              [field]: value,
            }
          : stop,
      ),
    }));
    clearFieldError(`intermediateStops.${index}.${field}`);
  }

  function removeIntermediateStop(index) {
    setFormValues((current) => ({
      ...current,
      intermediateStops: current.intermediateStops.filter((_, stopIndex) => stopIndex !== index),
    }));
    clearFieldError(`intermediateStops.${index}`);
  }

  function addIntermediatePoint(stopIndex, key) {
    setFormValues((current) => ({
      ...current,
      intermediateStops: current.intermediateStops.map((stop, index) =>
        index === stopIndex
          ? {
              ...stop,
              [key]: [...stop[key], createEmptyPoint()],
            }
          : stop,
      ),
    }));
  }

  function updateIntermediatePoint(stopIndex, key, pointIndex, field, value) {
    setFormValues((current) => ({
      ...current,
      intermediateStops: current.intermediateStops.map((stop, index) =>
        index === stopIndex
          ? {
              ...stop,
              [key]: stop[key].map((point, indexInCollection) =>
                indexInCollection === pointIndex
                  ? {
                      ...point,
                      [field]: value,
                    }
                  : point,
              ),
            }
          : stop,
      ),
    }));
    clearFieldError(`intermediateStops.${stopIndex}.${key}.${pointIndex}.${field}`);
  }

  function removeIntermediatePoint(stopIndex, key, pointIndex) {
    setFormValues((current) => ({
      ...current,
      intermediateStops: current.intermediateStops.map((stop, index) =>
        index === stopIndex
          ? {
              ...stop,
              [key]: stop[key].filter((_, indexInCollection) => indexInCollection !== pointIndex),
            }
          : stop,
      ),
    }));
  }

  function pointFieldErrors(prefix) {
    const result = {};

    Object.entries(fieldErrors).forEach(([key, value]) => {
      if (key === prefix) {
        result.section = value;
        return;
      }

      if (key.startsWith(`${prefix}.`)) {
        result[key.slice(prefix.length + 1)] = value;
      }
    });

    return result;
  }

  function intermediateStopFieldErrors(stopIndex) {
    const result = {
      city: fieldErrors[`intermediateStops.${stopIndex}.city`] || [],
      arrivalTime: fieldErrors[`intermediateStops.${stopIndex}.arrivalTime`] || [],
      departureTime: fieldErrors[`intermediateStops.${stopIndex}.departureTime`] || [],
      price: fieldErrors[`intermediateStops.${stopIndex}.price`] || [],
      pickupPoints: {},
      dropPoints: {},
      pickupPointsSection: fieldErrors[`intermediateStops.${stopIndex}.pickupPoints`] || [],
      dropPointsSection: fieldErrors[`intermediateStops.${stopIndex}.dropPoints`] || [],
    };

    Object.entries(fieldErrors).forEach(([key, value]) => {
      const pickupPrefix = `intermediateStops.${stopIndex}.pickupPoints.`;
      const dropPrefix = `intermediateStops.${stopIndex}.dropPoints.`;

      if (key.startsWith(pickupPrefix)) {
        result.pickupPoints[key.slice(pickupPrefix.length)] = value;
      }

      if (key.startsWith(dropPrefix)) {
        result.dropPoints[key.slice(dropPrefix.length)] = value;
      }
    });

    return result;
  }

  function mapServerFieldErrors(nextFieldErrors) {
    const mappedErrors = {};
    const destinationStopIndex = formValues.intermediateStops.length + 1;

    Object.entries(nextFieldErrors || {}).forEach(([key, value]) => {
      const stopMatch = key.match(/^stops\.(\d+)\.(.+)$/);

      if (!stopMatch) {
        mappedErrors[key] = value;
        return;
      }

      const stopIndex = Number(stopMatch[1]);
      const stopField = stopMatch[2];

      if (stopIndex === 0) {
        if (stopField === "city") {
          mappedErrors.source = value;
          return;
        }

        if (stopField === "arrivalTime") {
          mappedErrors.sourceArrivalTime = value;
          return;
        }

        if (stopField === "departureTime") {
          mappedErrors.sourceDepartureTime = value;
          return;
        }

        if (stopField.startsWith("pickupPoints.")) {
          mappedErrors[`sourcePickupPoints.${stopField.slice("pickupPoints.".length)}`] = value;
          return;
        }
      }

      if (stopIndex === destinationStopIndex) {
        if (stopField === "city") {
          mappedErrors.destination = value;
          return;
        }

        if (stopField === "arrivalTime") {
          mappedErrors.destinationArrivalTime = value;
          return;
        }

        if (stopField === "departureTime") {
          mappedErrors.destinationDepartureTime = value;
          return;
        }

        if (stopField.startsWith("dropPoints.")) {
          mappedErrors[`destinationDropPoints.${stopField.slice("dropPoints.".length)}`] = value;
          return;
        }
      }

      if (stopIndex > 0 && stopIndex < destinationStopIndex) {
        mappedErrors[`intermediateStops.${stopIndex - 1}.${stopField}`] = value;
        return;
      }

      mappedErrors[key] = value;
    });

    return mappedErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const validationErrors = validateRouteForm(formValues);

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError({
        message: "Please fix the highlighted route fields before submitting.",
        errors: Object.values(validationErrors).flat(),
      });
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const payload = buildRoutePayload(formValues);
      const response = isEditMode
        ? await updateRoute(id, payload)
        : await createRoute(payload);
      const route = routeFromResponse(response);
      const routeId = getEntityId(route) || id;
      let resolvedReturnRouteId = String(existingReturnRouteId || getEntityId(matchingReturnRoutes[0]) || "");
      const shouldReuseExistingReturnRoute =
        !isEditMode &&
        returnRouteEnabled &&
        matchingReturnRoutes.some((item) => String(getEntityId(item)) === String(existingReturnRouteId || getEntityId(matchingReturnRoutes[0])));
      let notice = response.message || `Route ${isEditMode ? "updated" : "created"} successfully.`;

      if (!isEditMode && returnRouteEnabled && !shouldReuseExistingReturnRoute) {
        const reverseRouteResponse = await createRoute(buildRoutePayload(buildReverseRouteValues(formValues)));
        resolvedReturnRouteId = String(getEntityId(routeFromResponse(reverseRouteResponse)) || "");
        notice = "Route and return route created successfully.";
      } else if (shouldReuseExistingReturnRoute) {
        notice = "Route created successfully. Existing reverse route was reused.";
      }

      if (!isEditMode && routeId) {
        const routeIdsToPublish = [routeId];

        if (returnRouteEnabled && resolvedReturnRouteId) {
          routeIdsToPublish.push(resolvedReturnRouteId);
        }

        await Promise.all([...new Set(routeIdsToPublish)].map((nextRouteId) => publishRoute(nextRouteId)));
        notice =
          returnRouteEnabled && resolvedReturnRouteId
            ? "Route and return route created and published successfully."
            : "Route created and published successfully.";
      }

      navigate(routeId ? `/routes/${routeId}` : "/routes", {
        state: {
          notice,
        },
      });
    } catch (nextError) {
      const normalizedError = normalizeRouteError(nextError);
      setError(normalizedError);
      setFieldErrors(mapServerFieldErrors(normalizedError.fieldErrors || {}));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading route form..." />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <span className="section-kicker">Route builder</span>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">{pageTitle}</h1>

          </div>

        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to="/routes" className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm">
          Routes
        </div>
      </div>

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="glass-panel p-6">
          <div className="mb-5">
            <h2 className="text-lg font-extrabold text-slate-900">Basic Route Details</h2>
            <p className="mt-1 text-sm text-slate-500">
              Keep the route simple here, then define local pickup and drop points below.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="source" className="mb-2 block text-sm font-semibold text-slate-700">
                Source
              </label>
              <input
                id="source"
                name="source"
                type="text"
                value={formValues.source}
                onChange={handleChange}
                placeholder="Chandigarh"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.source} />
            </div>

            <div>
              <label htmlFor="destination" className="mb-2 block text-sm font-semibold text-slate-700">
                Destination
              </label>
              <input
                id="destination"
                name="destination"
                type="text"
                value={formValues.destination}
                onChange={handleChange}
                placeholder="Mumbai"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.destination} />
            </div>

            <div>
              <label htmlFor="distanceKm" className="mb-2 block text-sm font-semibold text-slate-700">
                Distance (km)
              </label>
              <input
                id="distanceKm"
                name="distanceKm"
                type="number"
                min="1"
                value={formValues.distanceKm}
                onChange={handleChange}
                placeholder="1650"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.distanceKm} />
            </div>

            <div>
              <label htmlFor="estimatedDuration" className="mb-2 block text-sm font-semibold text-slate-700">
                Estimated Duration
              </label>
              <input
                id="estimatedDuration"
                name="estimatedDuration"
                type="text"
                value={formValues.estimatedDuration}
                onChange={handleChange}
                placeholder="28h"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.estimatedDuration} />
            </div>

            <div>
              <label htmlFor="status" className="mb-2 block text-sm font-semibold text-slate-700">
                Status
              </label>
              <select
                id="status"
                name="status"
                value={formValues.status}
                onChange={handleChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              >
                {ROUTE_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldError errors={fieldErrors.status} />
            </div>
          </div>

          {!isEditMode ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <Toggle
                checked={returnRouteEnabled}
                onChange={() =>
                  setReturnRouteEnabled((current) => {
                    const nextEnabled = !current;

                    if (!nextEnabled) {
                      setExistingReturnRouteId("");
                      setReturnTripDayOption("sameDay");
                    }

                    return nextEnabled;
                  })
                }
                label="Create return route"
                helperText="Reverse route will use destination to source automatically."
              />

              {returnRouteEnabled && String(formValues.source || "").trim() && String(formValues.destination || "").trim() ? (
                <div className="mt-4 space-y-3">
                  {matchingReturnRoutes.length > 0 ? (
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Existing reverse route
                      </label>
                      <select
                        value={existingReturnRouteId}
                        onChange={(event) => setExistingReturnRouteId(event.target.value)}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                      >
                        {matchingReturnRoutes.map((route) => (
                          <option key={getEntityId(route)} value={getEntityId(route)}>
                            {route?.source || "Source"} to {route?.destination || "Destination"}
                          </option>
                        ))}
                      </select>
                      <p className="mt-2 text-xs text-slate-500">
                        Reverse route already exists. It will be reused, so no duplicate route will be created.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                      Return route will be created as {formValues.destination || "Destination"} to {formValues.source || "Source"}.
                    </div>
                  )}

                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="grid grid-cols-1 gap-4 md:max-w-xs">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                          Return trip day
                        </label>
                        <select
                          value={returnTripDayOption}
                          onChange={(event) => setReturnTripDayOption(event.target.value)}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                        >
                          <option value="sameDay">Same day</option>
                          <option value="nextDay">Next day</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {String(formValues.source || "").trim() ? (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <StopTimingSection
              title={`Source stop timing for ${formValues.source}`}
              subtitle="The backend requires both arrival and departure time even for the source stop."
              arrivalName="sourceArrivalTime"
              departureName="sourceDepartureTime"
              arrivalValue={formValues.sourceArrivalTime}
              departureValue={formValues.sourceDepartureTime}
              arrivalErrors={fieldErrors.sourceArrivalTime}
              departureErrors={fieldErrors.sourceDepartureTime}
              onChange={handleChange}
            />

            <PointsSection
              title={`Pickup points in ${formValues.source}`}
              subtitle="Admin must add at least one pickup point for the source city."
              points={formValues.sourcePickupPoints}
              fieldErrors={pointFieldErrors("sourcePickupPoints")}
              onAdd={() => addPoint("sourcePickupPoints")}
              onChange={(index, field, value) => updatePointCollection("sourcePickupPoints", index, field, value)}
              onRemove={(index) => removePoint("sourcePickupPoints", index)}
              emptyText="Enter a source city to start adding pickup points."
              addLabel="Add pickup point"
            />
          </div>
        ) : null}

        <div className="glass-panel p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Intermediate Stops</h2>
              <p className="mt-1 text-sm text-slate-500">
                Add intermediate cities and optionally define local pickup and drop points for each.
              </p>
            </div>
            <button
              type="button"
              onClick={addIntermediateStop}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add intermediate stop
            </button>
          </div>

          {formValues.intermediateStops.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
              No intermediate stops added yet.
            </div>
          ) : (
            <div className="space-y-5">
              {formValues.intermediateStops.map((stop, index) => (
                <IntermediateStopCard
                  key={stop._id || `stop-${index}`}
                  stop={stop}
                  index={index}
                  fieldErrors={intermediateStopFieldErrors(index)}
                  onChange={(field, value) => updateIntermediateStop(index, field, value)}
                  onAddPickupPoint={() => addIntermediatePoint(index, "pickupPoints")}
                  onChangePickupPoint={(pointIndex, field, value) =>
                    updateIntermediatePoint(index, "pickupPoints", pointIndex, field, value)
                  }
                  onRemovePickupPoint={(pointIndex) =>
                    removeIntermediatePoint(index, "pickupPoints", pointIndex)
                  }
                  onAddDropPoint={() => addIntermediatePoint(index, "dropPoints")}
                  onChangeDropPoint={(pointIndex, field, value) =>
                    updateIntermediatePoint(index, "dropPoints", pointIndex, field, value)
                  }
                  onRemoveDropPoint={(pointIndex) =>
                    removeIntermediatePoint(index, "dropPoints", pointIndex)
                  }
                  onRemoveStop={() => removeIntermediateStop(index)}
                />
              ))}
            </div>
          )}
        </div>

        {String(formValues.destination || "").trim() ? (
          <div className="space-y-4">
            <PointsSection
              title={`Drop points in ${formValues.destination}`}
              subtitle="Admin must add at least one drop point for the destination city."
              points={formValues.destinationDropPoints}
              fieldErrors={pointFieldErrors("destinationDropPoints")}
              onAdd={() => addPoint("destinationDropPoints")}
              onChange={(index, field, value) => updatePointCollection("destinationDropPoints", index, field, value)}
              onRemove={(index) => removePoint("destinationDropPoints", index)}
              emptyText="Enter a destination city to start adding drop points."
              addLabel="Add drop point"
            />
          </div>
        ) : null}

        <div className="glass-panel p-6">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link to="/routes" className="secondary-button">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSubmitting
                ? "Saving..."
                : isEditMode
                  ? "Update Route"
                  : "Create Route"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default RouteForm;
