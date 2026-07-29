import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bus, MapPinned, Save } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createEntity,
  getEntity,
  getRoutes,
  getSchedules,
  updateRoute,
  updateEntity,
  updateSchedule,
} from "../../api/adminApi";
import ErrorMessage from "../../components/common/ErrorMessage";
import Loader from "../../components/common/Loader";
import { buildRoutePayload, normalizeRouteFormValues } from "../routes/routeUtils";
import {
  extractCollection,
  extractEntity,
  extractPagination,
  formatCurrency,
  formatDate,
  formatLabel,
  getEntityId,
  normalizeApiError,
  stripEmptyValues,
} from "../../utils/helpers";

const BUS_TYPE_OPTIONS = [
  { label: "Seater", value: "seater" },
  { label: "Sleeper", value: "sleeper" },
  { label: "Semi Sleeper", value: "semi-sleeper" },
];

const PRICE_STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

const PAGE_SIZE = 100;

const defaultFormValues = {
  targetType: "schedule",
  scheduleId: "",
  routeId: "",
  busType: "",
  name: "",
  price: "",
  confirmPrice: "",
  effectiveDate: "",
  status: "active",
};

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

function SelectionCard({ icon: Icon, title, description, isActive, isDisabled, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      className={`rounded-[26px] border p-5 text-left transition ${
        isActive
          ? "border-indigo-300 bg-indigo-50 shadow-sm"
          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
      } ${isDisabled ? "cursor-not-allowed opacity-60" : ""}`}
    >
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
          isActive ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"
        }`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-sm font-extrabold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
    </button>
  );
}

function DetailCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-700">{value || "N/A"}</p>
    </div>
  );
}

function mergeSelectedEntity(items, selectedEntity) {
  if (!selectedEntity) {
    return items;
  }

  const selectedId = getEntityId(selectedEntity);

  if (!selectedId || items.some((item) => getEntityId(item) === selectedId)) {
    return items;
  }

  return [selectedEntity, ...items];
}

async function fetchAllItems(fetcher, params = {}) {
  const items = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    const response = await fetcher({
      ...params,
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

  return items;
}

function getScheduleBus(schedule) {
  return schedule?.bus || schedule?.busId || null;
}

function getScheduleRoute(schedule) {
  return schedule?.route || schedule?.routeId || null;
}

function getSchedulePrice(schedule) {
  return schedule?.baseFare ?? schedule?.basePrice ?? schedule?.price ?? "";
}

function getScheduleBusType(schedule) {
  return getScheduleBus(schedule)?.busType || "";
}

function getRouteId(routeValue) {
  return typeof routeValue === "object" ? getEntityId(routeValue) : routeValue || "";
}

function resolveRouteEntity(routeValue, routes) {
  const routeId = getRouteId(routeValue);

  if (!routeId) {
    return typeof routeValue === "object" ? routeValue : null;
  }

  return (
    routes.find((route) => String(getEntityId(route)) === String(routeId)) ||
    (typeof routeValue === "object" ? routeValue : null)
  );
}

function getScheduleOptionLabel(schedule) {
  const bus = getScheduleBus(schedule);
  const route = getScheduleRoute(schedule);
  const fare = getSchedulePrice(schedule);

  return [
    bus?.busName || bus?.busNumber || "Unnamed bus",
    route ? `${route.source || "Source"} to ${route.destination || "Destination"}` : "Route not linked",
    schedule?.departureDate ? formatDate(schedule.departureDate) : "No departure date",
    fare !== "" ? formatCurrency(fare) : "No fare",
  ].join(" - ");
}

function getRouteOptionLabel(route) {
  return [
    `${route?.source || "Unknown source"} to ${route?.destination || "Unknown destination"}`,
    route?.estimatedDuration || "Duration N/A",
    route?.distanceKm ? `${route.distanceKm} km` : "Distance N/A",
  ].join(" - ");
}

function getAutoRoutePriceName(route, busType) {
  const routeName = route ? `${route.source || "Route"} to ${route.destination || "Destination"}` : "Route";
  const busTypeLabel = busType ? formatLabel(busType) : "General";
  return `${routeName} ${busTypeLabel} Price`;
}

function normalizePricingFormValues(pricingRecord) {
  const routeId = getRouteId(pricingRecord?.routeId);
  const priceValue = pricingRecord?.price ?? pricingRecord?.amount;

  return {
    targetType: "route",
    scheduleId: "",
    routeId: routeId ? String(routeId) : "",
    busType: pricingRecord?.busType || "",
    name: pricingRecord?.name || "",
    price: priceValue === undefined || priceValue === null ? "" : String(priceValue),
    confirmPrice: priceValue === undefined || priceValue === null ? "" : String(priceValue),
    effectiveDate: pricingRecord?.effectiveDate ? String(pricingRecord.effectiveDate).slice(0, 10) : "",
    status: pricingRecord?.status || "active",
  };
}

function validatePricingForm(values) {
  const fieldErrors = {};

  if (values.targetType === "schedule") {
    if (!String(values.scheduleId || "").trim()) {
      fieldErrors.scheduleId = ["Please select a published schedule."];
    }
  } else {
    if (!String(values.routeId || "").trim()) {
      fieldErrors.routeId = ["Please select a published route."];
    }

    if (!String(values.busType || "").trim()) {
      fieldErrors.busType = ["Please select the bus type for this route price."];
    }
  }

  if (values.price === "" || values.price === null || values.price === undefined) {
    fieldErrors.price = ["Please enter a price amount."];
  } else if (!Number.isFinite(Number(values.price)) || Number(values.price) <= 0) {
    fieldErrors.price = ["Price must be greater than 0."];
  }

  if (!String(values.confirmPrice || "").trim()) {
    fieldErrors.confirmPrice = ["Please confirm the price."];
  } else if (Number(values.confirmPrice) !== Number(values.price)) {
    fieldErrors.confirmPrice = ["Confirmed price must match the price amount."];
  }

  return fieldErrors;
}

function validateIntermediateStopPrices(intermediateStops = []) {
  return intermediateStops.reduce((fieldErrors, stop, index) => {
    const priceValue = String(stop?.price ?? "").trim();

    if (priceValue !== "" && (!Number.isFinite(Number(priceValue)) || Number(priceValue) <= 0)) {
      fieldErrors[`scheduleIntermediateStops.${index}.price`] = [
        "Intermediate stop price must be greater than 0.",
      ];
    }

    return fieldErrors;
  }, {});
}

function mapScheduleRouteFieldErrors(fieldErrors = {}, intermediateStopCount = 0) {
  return Object.entries(fieldErrors).reduce((mappedErrors, [fieldKey, value]) => {
    mappedErrors[fieldKey] = value;

    const stopPriceMatch = fieldKey.match(/^stops\.(\d+)\.price$/);

    if (stopPriceMatch) {
      const stopIndex = Number(stopPriceMatch[1]) - 1;

      if (stopIndex >= 0 && stopIndex < intermediateStopCount) {
        mappedErrors[`scheduleIntermediateStops.${stopIndex}.price`] = value;
      }
    }

    const intermediateStopPriceMatch = fieldKey.match(/^intermediateStops\.(\d+)\.price$/);

    if (intermediateStopPriceMatch) {
      mappedErrors[`scheduleIntermediateStops.${intermediateStopPriceMatch[1]}.price`] = value;
    }

    return mappedErrors;
  }, {});
}

function PricingForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [formValues, setFormValues] = useState(defaultFormValues);
  const [schedules, setSchedules] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [scheduleRouteFormValues, setScheduleRouteFormValues] = useState(null);

  const pageTitle = useMemo(
    () => (isEditMode ? "Edit Route Price" : "Price Management"),
    [isEditMode],
  );

  const selectedSchedule = useMemo(
    () => schedules.find((schedule) => String(getEntityId(schedule)) === String(formValues.scheduleId)) || null,
    [formValues.scheduleId, schedules],
  );

  const selectedRoute = useMemo(
    () => routes.find((route) => String(getEntityId(route)) === String(formValues.routeId)) || null,
    [formValues.routeId, routes],
  );

  const selectedScheduleBus = useMemo(() => getScheduleBus(selectedSchedule), [selectedSchedule]);
  const selectedScheduleRoute = useMemo(() => getScheduleRoute(selectedSchedule), [selectedSchedule]);
  const resolvedSelectedScheduleRoute = useMemo(
    () => resolveRouteEntity(selectedScheduleRoute, routes),
    [routes, selectedScheduleRoute],
  );
  const publishedSchedules = useMemo(
    () => schedules.filter((schedule) => schedule?.isPublished),
    [schedules],
  );
  const publishedRoutes = useMemo(
    () => routes.filter((route) => route?.isPublished),
    [routes],
  );

  useEffect(() => {
    async function loadPricingData() {
      setIsLoading(true);
      setError(null);

      try {
        const [schedulesResponse, routesResponse, pricingResponse] = await Promise.all([
          fetchAllItems(getSchedules),
          fetchAllItems(getRoutes),
          isEditMode ? getEntity("pricing", id) : Promise.resolve(null),
        ]);

        const pricingRecord = pricingResponse ? extractEntity(pricingResponse) : null;
        const routeEntity =
          pricingRecord && typeof pricingRecord.routeId === "object" ? pricingRecord.routeId : null;
        const scheduleItems = Array.isArray(schedulesResponse) ? schedulesResponse : extractCollection(schedulesResponse);
        const routeItems = Array.isArray(routesResponse) ? routesResponse : extractCollection(routesResponse);

        setSchedules(scheduleItems);
        setRoutes(mergeSelectedEntity(routeItems, routeEntity));

        if (pricingRecord) {
          setFormValues(normalizePricingFormValues(pricingRecord));
        } else {
          setFormValues((current) => ({
            ...current,
            targetType: scheduleItems.some((schedule) => schedule?.isPublished) ? "schedule" : "route",
          }));
        }
      } catch (nextError) {
        setError(normalizeApiError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadPricingData();
  }, [id, isEditMode]);

  useEffect(() => {
    if (formValues.targetType !== "schedule" || !resolvedSelectedScheduleRoute) {
      setScheduleRouteFormValues(null);
      return;
    }

    setScheduleRouteFormValues(normalizeRouteFormValues(resolvedSelectedScheduleRoute));
  }, [formValues.targetType, resolvedSelectedScheduleRoute]);

  function clearFieldError(fieldKey) {
    setFieldErrors((current) => {
      if (!current[fieldKey]) {
        return current;
      }

      const next = { ...current };
      delete next[fieldKey];
      return next;
    });
  }

  function handleTargetTypeChange(nextTargetType) {
    if (isEditMode) {
      return;
    }

    setFormValues((current) => ({
      ...current,
      targetType: nextTargetType,
    }));
    setFieldErrors({});
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setFormValues((current) => ({
      ...current,
      [name]: value,
    }));
    clearFieldError(name);
  }

  function handleScheduleChange(event) {
    const nextScheduleId = event.target.value;
    const nextSchedule =
      schedules.find((schedule) => String(getEntityId(schedule)) === String(nextScheduleId)) || null;
    const nextPrice = nextSchedule ? getSchedulePrice(nextSchedule) : "";

    setFormValues((current) => ({
      ...current,
      scheduleId: nextScheduleId,
      price: nextPrice === "" ? current.price : String(nextPrice),
      confirmPrice: nextPrice === "" ? current.confirmPrice : String(nextPrice),
    }));
    clearFieldError("scheduleId");
    clearFieldError("price");
    clearFieldError("confirmPrice");
  }

  function handleScheduleIntermediateStopPriceChange(index, value) {
    setScheduleRouteFormValues((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        intermediateStops: current.intermediateStops.map((stop, stopIndex) =>
          stopIndex === index
            ? {
              ...stop,
              price: value,
            }
            : stop,
        ),
      };
    });
    clearFieldError(`scheduleIntermediateStops.${index}.price`);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const validationErrors = {
      ...validatePricingForm(formValues),
      ...(formValues.targetType === "schedule"
        ? validateIntermediateStopPrices(scheduleRouteFormValues?.intermediateStops)
        : {}),
    };

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError({
        message: "Please fix the highlighted pricing fields before submitting.",
        errors: Object.values(validationErrors).flat(),
      });
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      if (formValues.targetType === "schedule") {
        const selectedRouteId = getRouteId(resolvedSelectedScheduleRoute);

        if (selectedRouteId && scheduleRouteFormValues) {
          await updateRoute(selectedRouteId, buildRoutePayload(scheduleRouteFormValues));
        }

        await updateSchedule(formValues.scheduleId, {
          baseFare: Number(formValues.price),
        });

        navigate(`/schedules/${formValues.scheduleId}`, {
          state: {
            notice: selectedRouteId && scheduleRouteFormValues?.intermediateStops?.length
              ? "Schedule fare and intermediate stop prices updated successfully."
              : "Schedule fare updated successfully.",
          },
        });
        return;
      }

      const routePayload = stripEmptyValues({
        name: String(formValues.name || "").trim() || getAutoRoutePriceName(selectedRoute, formValues.busType),
        type: "route-price",
        routeId: formValues.routeId,
        busType: formValues.busType,
        price: Number(formValues.price),
        effectiveDate: formValues.effectiveDate,
        status: formValues.status,
      });

      const response = isEditMode
        ? await updateEntity("pricing", id, routePayload)
        : await createEntity("pricing", routePayload);
      const nextId = getEntityId(extractEntity(response)) || id;

      navigate(nextId ? `/pricing/${nextId}` : "/pricing", {
        state: {
          notice: response.message || `Route price ${isEditMode ? "updated" : "created"} successfully.`,
        },
      });
    } catch (nextError) {
      const normalizedError = normalizeApiError(nextError);
      setError(normalizedError);
      setFieldErrors(
        formValues.targetType === "schedule"
          ? mapScheduleRouteFieldErrors(
            normalizedError.fieldErrors || {},
            scheduleRouteFormValues?.intermediateStops?.length || 0,
          )
          : normalizedError.fieldErrors || {},
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading pricing setup..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/pricing"
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{pageTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Update a published schedule fare directly or manage a published-route price rule.
          </p>
        </div>
      </div>

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      {!isEditMode ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <SelectionCard
            icon={Bus}
            title="Published Schedule Price"
            description="Select a published scheduled bus and set the live fare the client should see."
            isActive={formValues.targetType === "schedule"}
            isDisabled={publishedSchedules.length === 0}
            onClick={() => handleTargetTypeChange("schedule")}
          />
          <SelectionCard
            icon={MapPinned}
            title="Published Route Price"
            description="Create a route-level price for published routes and choose the bus type it applies to."
            isActive={formValues.targetType === "route"}
            isDisabled={publishedRoutes.length === 0}
            onClick={() => handleTargetTypeChange("route")}
          />
        </div>
      ) : null}

      {publishedSchedules.length === 0 && !isEditMode ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
          No published schedules are available yet. Publish a schedule first if you want to update a live bus fare.
        </div>
      ) : null}

      {publishedRoutes.length === 0 && formValues.targetType === "route" ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
          No published routes are available yet. Publish a route first before creating a route price.
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              {formValues.targetType === "schedule" ? "Schedule Fare Setup" : "Route Price Setup"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {formValues.targetType === "schedule"
                ? "Choose the published schedule bus, then set the new fare amount."
                : "Choose the published route, bus type, and the price you want clients to see."}
            </p>
          </div>

          {formValues.targetType === "schedule" ? (
            <div className="space-y-6">
              <div>
                <label htmlFor="scheduleId" className="mb-2 block text-sm font-semibold text-slate-700">
                  Published Schedule
                </label>
                <select
                  id="scheduleId"
                  name="scheduleId"
                  value={formValues.scheduleId}
                  onChange={handleScheduleChange}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="">Select a published schedule</option>
                  {publishedSchedules.map((schedule) => (
                    <option key={getEntityId(schedule)} value={getEntityId(schedule)}>
                      {getScheduleOptionLabel(schedule)}
                    </option>
                  ))}
                </select>
                <FieldError errors={fieldErrors.scheduleId} />
              </div>

              {selectedSchedule ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <DetailCard
                    label="Bus"
                    value={selectedScheduleBus?.busName || selectedScheduleBus?.busNumber}
                  />
                  <DetailCard
                    label="Route"
                    value={
                      selectedScheduleRoute
                        ? `${selectedScheduleRoute.source || "Source"} to ${selectedScheduleRoute.destination || "Destination"}`
                        : "N/A"
                    }
                  />
                  <DetailCard label="Current Fare" value={formatCurrency(getSchedulePrice(selectedSchedule))} />
                  <DetailCard
                    label="Travel Date"
                    value={selectedSchedule?.departureDate ? formatDate(selectedSchedule.departureDate) : "N/A"}
                  />
                </div>
              ) : null}

              {selectedSchedule ? (
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">Intermediate Station Pricing</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        Update the linked route&apos;s stop-wise prices for this published schedule flow.
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                      {(scheduleRouteFormValues?.intermediateStops || []).length} intermediate stop
                      {(scheduleRouteFormValues?.intermediateStops || []).length === 1 ? "" : "s"}
                    </span>
                  </div>

                  {scheduleRouteFormValues?.intermediateStops?.length ? (
                    <div className="mt-5 space-y-4">
                      {scheduleRouteFormValues.intermediateStops.map((stop, index) => (
                        <div
                          key={stop._id || `schedule-stop-${index}`}
                          className="rounded-2xl border border-slate-200 bg-white p-4"
                        >
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
                            <div>
                              <p className="text-sm font-extrabold text-slate-900">{stop.city || `Stop ${index + 1}`}</p>
                              <p className="mt-1 text-xs text-slate-500">
                                Arrival {stop.arrivalTime || "N/A"} | Departure {stop.departureTime || "N/A"}
                              </p>
                            </div>

                            <div>
                              <label
                                htmlFor={`schedule-stop-price-${index}`}
                                className="mb-2 block text-sm font-semibold text-slate-700"
                              >
                                Stop Price
                              </label>
                              <input
                                id={`schedule-stop-price-${index}`}
                                type="number"
                                min="1"
                                value={stop.price || ""}
                                onChange={(event) => handleScheduleIntermediateStopPriceChange(index, event.target.value)}
                                placeholder="450"
                                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                              />
                              <p className="mt-2 text-xs text-slate-400">
                                Leave empty if this stop should not have its own fare.
                              </p>
                              <FieldError errors={fieldErrors[`scheduleIntermediateStops.${index}.price`] || []} />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-4 text-sm text-slate-500">
                      No intermediate stations are configured on this route yet.
                    </div>
                  )}
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="price" className="mb-2 block text-sm font-semibold text-slate-700">
                    Price
                  </label>
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="1"
                    value={formValues.price}
                    onChange={handleChange}
                    placeholder="500"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <FieldError errors={fieldErrors.price} />
                </div>

                <div>
                  <label htmlFor="confirmPrice" className="mb-2 block text-sm font-semibold text-slate-700">
                    Confirm Price
                  </label>
                  <input
                    id="confirmPrice"
                    name="confirmPrice"
                    type="number"
                    min="1"
                    value={formValues.confirmPrice}
                    onChange={handleChange}
                    placeholder="500"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <FieldError errors={fieldErrors.confirmPrice} />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="routeId" className="mb-2 block text-sm font-semibold text-slate-700">
                    Published Route
                  </label>
                  <select
                    id="routeId"
                    name="routeId"
                    value={formValues.routeId}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">Select a published route</option>
                    {routes
                      .filter((route) => route?.isPublished || String(getEntityId(route)) === String(formValues.routeId))
                      .map((route) => (
                        <option key={getEntityId(route)} value={getEntityId(route)}>
                          {getRouteOptionLabel(route)}
                        </option>
                      ))}
                  </select>
                  <FieldError errors={fieldErrors.routeId} />
                </div>

                <div>
                  <label htmlFor="busType" className="mb-2 block text-sm font-semibold text-slate-700">
                    Bus Type
                  </label>
                  <select
                    id="busType"
                    name="busType"
                    value={formValues.busType}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">Select bus type</option>
                    {BUS_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <FieldError errors={fieldErrors.busType} />
                </div>
              </div>

              {selectedRoute ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <DetailCard label="Source" value={selectedRoute.source} />
                  <DetailCard label="Destination" value={selectedRoute.destination} />
                  <DetailCard label="Distance" value={selectedRoute.distanceKm ? `${selectedRoute.distanceKm} km` : "N/A"} />
                  <DetailCard label="Duration" value={selectedRoute.estimatedDuration} />
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="price" className="mb-2 block text-sm font-semibold text-slate-700">
                    Price
                  </label>
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="1"
                    value={formValues.price}
                    onChange={handleChange}
                    placeholder="650"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <FieldError errors={fieldErrors.price} />
                </div>

                <div>
                  <label htmlFor="confirmPrice" className="mb-2 block text-sm font-semibold text-slate-700">
                    Confirm Price
                  </label>
                  <input
                    id="confirmPrice"
                    name="confirmPrice"
                    type="number"
                    min="1"
                    value={formValues.confirmPrice}
                    onChange={handleChange}
                    placeholder="650"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <FieldError errors={fieldErrors.confirmPrice} />
                </div>

                <div>
                  <label htmlFor="effectiveDate" className="mb-2 block text-sm font-semibold text-slate-700">
                    Effective Date
                  </label>
                  <input
                    id="effectiveDate"
                    name="effectiveDate"
                    type="date"
                    value={formValues.effectiveDate}
                    onChange={handleChange}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <FieldError errors={fieldErrors.effectiveDate} />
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
                    {PRICE_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <FieldError errors={fieldErrors.status} />
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="name" className="mb-2 block text-sm font-semibold text-slate-700">
                    Price Title
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={formValues.name}
                    onChange={handleChange}
                    placeholder={
                      selectedRoute ? getAutoRoutePriceName(selectedRoute, formValues.busType) : "Delhi to Jaipur Seater Price"
                    }
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <p className="mt-2 text-xs text-slate-400">
                    Leave this empty if you want the title to be generated automatically from the selected route and bus type.
                  </p>
                  <FieldError errors={fieldErrors.name} />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link
            to="/pricing"
            className="rounded-2xl bg-slate-100 px-5 py-3 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-200"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={
              isSubmitting ||
              (formValues.targetType === "schedule" && publishedSchedules.length === 0) ||
              (formValues.targetType === "route" && publishedRoutes.length === 0)
            }
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {isSubmitting
              ? "Saving..."
              : formValues.targetType === "schedule"
                ? "Update Schedule Price"
                : isEditMode
                  ? "Update Route Price"
                  : "Create Route Price"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default PricingForm;
