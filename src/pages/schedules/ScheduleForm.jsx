import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRightLeft, Save } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Loader from "../../components/common/Loader";
import ErrorMessage from "../../components/common/ErrorMessage";
import {
  createSchedule,
  getRoutes,
  getScheduleById,
  getSchedules,
  listBuses,
  updateSchedule,
} from "../../api/adminApi";
import {
  extractCollection,
  extractPagination,
  formatDate,
  formatLabel,
  getEntityId,
} from "../../utils/helpers";
import {
  buildRoundTripPayload,
  buildSchedulePayload,
  defaultReturnTripValues,
  defaultScheduleValues,
  getTodayDateInputValue,
  normalizeScheduleError,
  normalizeScheduleFormValues,
  scheduleFromResponse,
  validateScheduleForm,
} from "./scheduleUtils";

const INPUT_CLASS_NAME = "surface-input";
const PAGE_SIZE = 100;

function getLaterDate(firstDate, secondDate) {
  const normalizedFirstDate = String(firstDate || "").trim();
  const normalizedSecondDate = String(secondDate || "").trim();

  if (!normalizedFirstDate) {
    return normalizedSecondDate;
  }

  if (!normalizedSecondDate) {
    return normalizedFirstDate;
  }

  return normalizedFirstDate > normalizedSecondDate ? normalizedFirstDate : normalizedSecondDate;
}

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

function getBusSeatLayoutName(bus) {
  const seatLayout =
    typeof bus?.seatLayout === "object"
      ? bus.seatLayout
      : typeof bus?.seatLayoutId === "object"
        ? bus.seatLayoutId
        : null;

  if (!seatLayout) {
    return "Not assigned";
  }

  return seatLayout.name || seatLayout.code || seatLayout.layoutType || "Assigned layout";
}

function getBusOptionLabel(bus) {
  const segments = [
    bus?.busName || "Unnamed bus",
    bus?.busNumber || "No number",
    formatLabel(bus?.busType || "Unknown type"),
    `${bus?.totalSeats || 0} seats`,
  ];

  if (!bus?.isPublished) {
    segments.push("Unpublished");
  }

  return segments.join(" - ");
}

function getRouteOptionLabel(route) {
  const segments = [
    `${route?.source || "Unknown source"} to ${route?.destination || "Unknown destination"}`,
    route?.estimatedDuration || "Duration N/A",
  ];

  if (!route?.isPublished) {
    segments.push("Unpublished");
  }

  return segments.join(" - ");
}

function DetailCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-700">{value || "N/A"}</p>
    </div>
  );
}

function getScheduleBus(schedule) {
  return schedule?.bus || schedule?.busId || null;
}

function getScheduleRoute(schedule) {
  return schedule?.route || schedule?.routeId || null;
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

function isDateBefore(firstDate, secondDate) {
  const normalizedFirstDate = String(firstDate || "").trim();
  const normalizedSecondDate = String(secondDate || "").trim();

  if (!normalizedFirstDate || !normalizedSecondDate) {
    return false;
  }

  return normalizedFirstDate < normalizedSecondDate;
}

function isDateOnOrAfter(firstDate, secondDate) {
  const normalizedFirstDate = String(firstDate || "").trim();
  const normalizedSecondDate = String(secondDate || "").trim();

  if (!normalizedFirstDate || !normalizedSecondDate) {
    return false;
  }

  return normalizedFirstDate >= normalizedSecondDate;
}

function getScheduleOptionLabel(schedule) {
  const route = getScheduleRoute(schedule);
  const bus = getScheduleBus(schedule);
  const departureLabel = schedule?.departureDate ? `${formatDate(schedule.departureDate)} ${schedule?.departureTime || ""}`.trim() : "No departure";
  const arrivalLabel = schedule?.arrivalDate ? `${formatDate(schedule.arrivalDate)} ${schedule?.arrivalTime || ""}`.trim() : "No arrival";

  return [
    `${route?.source || "Source"} to ${route?.destination || "Destination"}`,
    bus?.busName || bus?.busNumber || "Unnamed bus",
    bus?.busNumber && bus?.busName ? bus.busNumber : null,
    `Departure ${departureLabel}`,
    `Arrival ${arrivalLabel}`,
  ]
    .filter(Boolean)
    .join(" - ");
}

function buildInitialFormValues(initialBusId, initialRouteId) {
  return {
    ...defaultScheduleValues,
    bus: initialBusId,
    route: initialRouteId,
    returnTripEnabled: false,
    returnTripMode: "existing",
    existingReturnScheduleId: "",
    returnTrip: {
      ...defaultReturnTripValues,
      bus: initialBusId,
    },
  };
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

function ScheduleForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEditMode = Boolean(id);
  const initialBusId = searchParams.get("bus") || searchParams.get("busId") || "";
  const initialRouteId = searchParams.get("route") || searchParams.get("routeId") || "";
  const returnSchedulesLoadedRef = useRef(false);
  const [formValues, setFormValues] = useState(() => buildInitialFormValues(initialBusId, initialRouteId));
  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [returnSchedules, setReturnSchedules] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingReturnSchedules, setIsLoadingReturnSchedules] = useState(false);
  const [error, setError] = useState(null);
  const [returnSchedulesError, setReturnSchedulesError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const pageTitle = useMemo(
    () => (isEditMode ? "Edit Schedule Assignment" : "Create Schedule Assignment"),
    [isEditMode],
  );
  const todayDate = useMemo(() => getTodayDateInputValue(), []);

  const selectedBus = useMemo(
    () => buses.find((bus) => String(getEntityId(bus)) === String(formValues.bus)) || null,
    [buses, formValues.bus],
  );
  const selectedRoute = useMemo(
    () => routes.find((route) => String(getEntityId(route)) === String(formValues.route)) || null,
    [formValues.route, routes],
  );
  const reverseSource = selectedRoute?.destination || "";
  const reverseDestination = selectedRoute?.source || "";
  const matchingReturnRoutes = useMemo(
    () =>
      routes.filter((route) => {
        if (!reverseSource || !reverseDestination) {
          return false;
        }

        return isMatchingDirection(route, reverseSource, reverseDestination);
      }),
    [reverseDestination, reverseSource, routes],
  );
  const selectedReturnRoute = useMemo(
    () =>
      matchingReturnRoutes.find(
        (route) => String(getEntityId(route)) === String(formValues.returnTrip?.route || ""),
      ) || null,
    [formValues.returnTrip?.route, matchingReturnRoutes],
  );
  const existingReturnSchedules = useMemo(
    () =>
      returnSchedules.filter((schedule) => {
        const route = getScheduleRoute(schedule);

        if (!route || !reverseSource || !reverseDestination) {
          return false;
        }

        return (
          isMatchingDirection(route, reverseSource, reverseDestination) &&
          isDateOnOrAfter(schedule?.departureDate, todayDate)
        );
      }),
    [returnSchedules, reverseDestination, reverseSource, todayDate],
  );
  const selectedExistingReturnSchedule = useMemo(
    () =>
      existingReturnSchedules.find(
        (schedule) =>
          String(getEntityId(schedule)) === String(formValues.existingReturnScheduleId || ""),
      ) || null,
    [existingReturnSchedules, formValues.existingReturnScheduleId],
  );
  const returnTripSelectionValue = useMemo(() => {
    if (formValues.returnTripMode === "new") {
      return "__manual__";
    }

    return formValues.existingReturnScheduleId || "";
  }, [formValues.existingReturnScheduleId, formValues.returnTripMode]);
  const showManualReturnTripSection =
    formValues.returnTripEnabled &&
    (formValues.returnTripMode === "new" ||
      (!isLoadingReturnSchedules &&
        reverseSource &&
        reverseDestination &&
        existingReturnSchedules.length === 0));
  const publishedBusCount = useMemo(
    () => buses.filter((bus) => bus?.isPublished).length,
    [buses],
  );
  const publishedRouteCount = useMemo(
    () => routes.filter((route) => route?.isPublished).length,
    [routes],
  );
  const canSubmit = buses.length > 0 && routes.length > 0;

  useEffect(() => {
    async function loadForm() {
      setIsLoading(true);
      setError(null);

      try {
        const [busItems, routeItems, scheduleResponse] = await Promise.all([
          fetchAllItems(listBuses, { status: "active" }),
          fetchAllItems(getRoutes, { status: "active" }),
          isEditMode ? getScheduleById(id) : Promise.resolve(null),
        ]);

        const schedule = scheduleResponse ? scheduleFromResponse(scheduleResponse) : null;
        const mergedBusItems = mergeSelectedEntity(busItems, schedule?.bus || schedule?.busId);
        const mergedRouteItems = mergeSelectedEntity(routeItems, schedule?.route || schedule?.routeId);

        setBuses(mergedBusItems);
        setRoutes(mergedRouteItems);

        if (schedule) {
          setFormValues((current) => ({
            ...current,
            ...normalizeScheduleFormValues(schedule),
          }));
        }
      } catch (nextError) {
        setError(normalizeScheduleError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadForm();
  }, [id, isEditMode]);

  useEffect(() => {
    if (isEditMode || !formValues.returnTripEnabled) {
      return;
    }

    setFormValues((current) => {
      const currentRouteId = current.returnTrip?.route || "";
      const routeStillValid = matchingReturnRoutes.some(
        (route) => String(getEntityId(route)) === String(currentRouteId),
      );
      const nextRouteId = routeStillValid ? currentRouteId : getEntityId(matchingReturnRoutes[0]) || "";

      if (nextRouteId === currentRouteId) {
        return current;
      }

      return {
        ...current,
        returnTrip: {
          ...current.returnTrip,
          route: nextRouteId,
        },
      };
    });
  }, [formValues.returnTripEnabled, isEditMode, matchingReturnRoutes]);

  useEffect(() => {
    if (!formValues.returnTripEnabled || formValues.returnTripMode !== "existing") {
      return;
    }

    if (!selectedExistingReturnSchedule && formValues.existingReturnScheduleId) {
      setFormValues((current) => ({
        ...current,
        existingReturnScheduleId: "",
      }));
    }
  }, [
    formValues.existingReturnScheduleId,
    formValues.returnTripEnabled,
    formValues.returnTripMode,
    selectedExistingReturnSchedule,
  ]);

  useEffect(() => {
    if (
      isEditMode ||
      !formValues.returnTripEnabled ||
      formValues.returnTripMode === "new" ||
      isLoadingReturnSchedules ||
      !reverseSource ||
      !reverseDestination ||
      existingReturnSchedules.length > 0 ||
      formValues.existingReturnScheduleId
    ) {
      return;
    }

    setFormValues((current) => ({
      ...current,
      returnTripMode: "new",
    }));
  }, [
    existingReturnSchedules.length,
    formValues.existingReturnScheduleId,
    formValues.returnTripEnabled,
    formValues.returnTripMode,
    isEditMode,
    isLoadingReturnSchedules,
    reverseDestination,
    reverseSource,
  ]);

  useEffect(() => {
    if (isEditMode || !formValues.returnTripEnabled || returnSchedulesLoadedRef.current) {
      return undefined;
    }

    let isMounted = true;

    async function loadReturnSchedules() {
      setIsLoadingReturnSchedules(true);
      setReturnSchedulesError("");

      try {
        if (!isMounted) {
          return;
        }

        const items = await fetchAllItems(getSchedules, { status: "active" });

        if (!isMounted) {
          return;
        }

        setReturnSchedules(items);
        returnSchedulesLoadedRef.current = true;
      } catch (nextError) {
        if (!isMounted) {
          return;
        }

        setReturnSchedulesError(normalizeScheduleError(nextError).message);
      } finally {
        if (isMounted) {
          setIsLoadingReturnSchedules(false);
        }
      }
    }

    loadReturnSchedules();

    return () => {
      isMounted = false;
    };
  }, [formValues.returnTripEnabled, isEditMode]);

  function clearFieldError(fieldName) {
    setFieldErrors((current) => {
      if (!current[fieldName]) {
        return current;
      }

      const next = { ...current };
      delete next[fieldName];
      return next;
    });
  }

  function clearReturnTripErrors() {
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([key]) =>
            key !== "returnTripMode" &&
            key !== "existingReturnScheduleId" &&
            !key.startsWith("returnTrip."),
        ),
      ),
    );
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((current) => {
      const nextValues = {
        ...current,
        [name]: value,
      };

      if (
        name === "departureDate" &&
        (!String(current.arrivalDate || "").trim() || isDateBefore(current.arrivalDate, value))
      ) {
        nextValues.arrivalDate = value;
      }

      return nextValues;
    });
    clearFieldError(name);

    if (name === "departureDate") {
      clearFieldError("arrivalDate");
    }
  }

  function handleReturnTripFieldChange(event) {
    const { name, value } = event.target;

    setFormValues((current) => ({
      ...current,
      returnTrip: (() => {
        const nextReturnTrip = {
          ...current.returnTrip,
          [name]: value,
        };

        if (
          name === "departureDate" &&
          (!String(current.returnTrip?.arrivalDate || "").trim() ||
            isDateBefore(current.returnTrip?.arrivalDate, value))
        ) {
          nextReturnTrip.arrivalDate = value;
        }

        return nextReturnTrip;
      })(),
    }));

    clearFieldError(`returnTrip.${name}`);

    if (name === "departureDate") {
      clearFieldError("returnTrip.arrivalDate");
    }
  }

  function handleReturnTripToggle() {
    setFormValues((current) => {
      const nextEnabled = !current.returnTripEnabled;

      if (!nextEnabled) {
        return {
          ...current,
          returnTripEnabled: false,
          returnTripMode: "existing",
          existingReturnScheduleId: "",
          returnTrip: {
            ...defaultReturnTripValues,
            bus: current.bus,
            baseFare: current.baseFare,
            status: current.status || "scheduled",
          },
        };
      }

      return {
        ...current,
        returnTripEnabled: true,
        existingReturnScheduleId: "",
        returnTrip: {
          ...defaultReturnTripValues,
          ...current.returnTrip,
          bus: current.returnTrip?.bus || current.bus,
          departureDate: current.returnTrip?.departureDate || current.arrivalDate,
          arrivalDate: current.returnTrip?.arrivalDate || current.arrivalDate,
          baseFare: current.returnTrip?.baseFare || current.baseFare,
          status: current.returnTrip?.status || current.status || "scheduled",
        },
      };
    });

    clearReturnTripErrors();
    setReturnSchedulesError("");
  }

  function handleExistingReturnScheduleChange(event) {
    const nextValue = event.target.value;

    setFormValues((current) => ({
      ...current,
      returnTripMode: nextValue === "__manual__" ? "new" : "existing",
      existingReturnScheduleId:
        nextValue && nextValue !== "__manual__" ? nextValue : "",
    }));

    clearFieldError("returnTripMode");
    clearFieldError("existingReturnScheduleId");

    if (nextValue === "__manual__") {
      return;
    }

    setFieldErrors((current) => {
      const next = { ...current };
      Object.keys(next)
        .filter((key) => key.startsWith("returnTrip."))
        .forEach((key) => {
          delete next[key];
        });
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const validationErrors = validateScheduleForm(formValues, {
      existingReturnSchedule: selectedExistingReturnSchedule,
      requireReturnTripRoute: false,
    });

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError({
        message: "Please fix the highlighted schedule fields before submitting.",
        errors: Object.values(validationErrors).flat(),
      });
      return;
    }

    if (!canSubmit) {
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const payload =
        !isEditMode && formValues.returnTripEnabled
          ? buildRoundTripPayload(formValues, {
              goingRoute: selectedRoute,
              returnRoute: selectedReturnRoute,
            })
          : buildSchedulePayload(formValues);

      const response =
        isEditMode
          ? await updateSchedule(id, payload)
          : await createSchedule(payload);
      const schedule = scheduleFromResponse(response);
      const scheduleId = getEntityId(schedule) || id;

      navigate(scheduleId ? `/schedules/${scheduleId}` : "/schedules", {
        state: {
          notice: response.message || `Schedule ${isEditMode ? "updated" : "created"} successfully.`,
        },
      });
    } catch (nextError) {
      const normalizedError = normalizeScheduleError(nextError);
      setError(normalizedError);
      setFieldErrors(normalizedError.fieldErrors || {});
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading schedule form..." />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <span className="section-kicker">Schedule builder</span>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">{pageTitle}</h1>
            <p className="mt-3 max-w-2xl text-sm text-sky-100/82 sm:text-base">
              Assign an existing bus to an existing route for a specific travel date and time.
            </p>
          </div>
          <Link
            to="/schedules"
            className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to="/schedules" className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <Link to="/schedules" className="secondary-button">
          Schedules
        </Link>
        {!isEditMode ? (
          <button
            type="button"
            onClick={handleReturnTripToggle}
            className={
              formValues.returnTripEnabled
                ? "primary-button"
                : "secondary-button"
            }
          >
            <ArrowRightLeft className="h-4 w-4" />
            {formValues.returnTripEnabled ? "Remove return trip" : "Add return trip"}
          </button>
        ) : null}
      </div>

      {buses.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
          No buses found. Please create a bus first.
        </div>
      ) : null}

      {routes.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
          No routes found. Please create a route first.
        </div>
      ) : null}

      {buses.length > 0 && routes.length > 0 && (publishedBusCount === 0 || publishedRouteCount === 0) ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
          Create and publish a bus and route before publishing a schedule.
        </div>
      ) : null}

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="glass-panel p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Going Trip</h2>
              <p className="mt-1 text-sm text-slate-500">
                Pick an existing bus and route. The schedule becomes the actual assignment between them.
              </p>
            </div>
            {!isEditMode ? (
              <div className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700">
                {formValues.returnTripEnabled ? "Return trip enabled" : "One-way trip"}
              </div>
            ) : null}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="bus" className="mb-2 block text-sm font-semibold text-slate-700">
                Bus
              </label>
              <select
                id="bus"
                name="bus"
                value={formValues.bus}
                onChange={handleChange}
                className={INPUT_CLASS_NAME}
              >
                <option value="">Select a bus</option>
                {buses.map((bus) => (
                  <option key={getEntityId(bus)} value={getEntityId(bus)}>
                    {getBusOptionLabel(bus)}
                  </option>
                ))}
              </select>
              <FieldError errors={fieldErrors.bus} />
            </div>

            <div>
              <label htmlFor="route" className="mb-2 block text-sm font-semibold text-slate-700">
                Route
              </label>
              <select
                id="route"
                name="route"
                value={formValues.route}
                onChange={handleChange}
                className={INPUT_CLASS_NAME}
              >
                <option value="">Select a route</option>
                {routes.map((route) => (
                  <option key={getEntityId(route)} value={getEntityId(route)}>
                    {getRouteOptionLabel(route)}
                  </option>
                ))}
              </select>
              <FieldError errors={fieldErrors.route} />
            </div>
          </div>

          {selectedBus || selectedRoute ? (
            <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
              {selectedBus ? (
                <div className="rounded-3xl border border-indigo-100 bg-indigo-50/70 p-5">
                  <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-indigo-700">
                    Selected Bus
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <DetailCard label="Bus Name" value={selectedBus.busName} />
                    <DetailCard label="Bus Number" value={selectedBus.busNumber} />
                    <DetailCard label="Bus Type" value={formatLabel(selectedBus.busType || "")} />
                    <DetailCard label="Total Seats" value={selectedBus.totalSeats} />
                    <DetailCard label="Seat Layout" value={getBusSeatLayoutName(selectedBus)} />
                    <DetailCard label="Published" value={selectedBus.isPublished ? "Yes" : "No"} />
                  </div>
                </div>
              ) : null}

              {selectedRoute ? (
                <div className="rounded-3xl border border-emerald-100 bg-emerald-50/70 p-5">
                  <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-emerald-700">
                    Selected Route
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <DetailCard label="Source" value={selectedRoute.source} />
                    <DetailCard label="Destination" value={selectedRoute.destination} />
                    <DetailCard label="Distance" value={selectedRoute.distanceKm ? `${selectedRoute.distanceKm} km` : "N/A"} />
                    <DetailCard label="Estimated Duration" value={selectedRoute.estimatedDuration} />
                    <DetailCard label="Stops" value={`${selectedRoute.stops?.length || 0}`} />
                    <DetailCard label="Published" value={selectedRoute.isPublished ? "Yes" : "No"} />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="glass-panel p-6">
          <h2 className="text-lg font-extrabold text-slate-900">Going Trip Timing & Fare</h2>
          <p className="mt-1 text-sm text-slate-500">
            These values define when this bus runs on the selected route and what the base fare will be.
          </p>
          <p className="mt-2 text-xs font-medium text-slate-400">
            Use trip start fields for source departure, and destination reach fields for when the bus
            arrives at the destination.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="departureDate" className="mb-2 block text-sm font-semibold text-slate-700">
                Trip Start Date
              </label>
              <input
                id="departureDate"
                name="departureDate"
                type="date"
                value={formValues.departureDate}
                onChange={handleChange}
                min={todayDate}
                className={INPUT_CLASS_NAME}
              />
              <FieldError errors={fieldErrors.departureDate} />
            </div>

            <div>
              <label htmlFor="departureTime" className="mb-2 block text-sm font-semibold text-slate-700">
                Trip Start Time
              </label>
              <input
                id="departureTime"
                name="departureTime"
                type="text"
                value={formValues.departureTime}
                onChange={handleChange}
                placeholder="10:00 or 8:00 PM"
                className={INPUT_CLASS_NAME}
              />
              <FieldError errors={fieldErrors.departureTime} />
            </div>

            <div>
              <label htmlFor="arrivalDate" className="mb-2 block text-sm font-semibold text-slate-700">
                Destination Reach Date
              </label>
              <input
                id="arrivalDate"
                name="arrivalDate"
                type="date"
                value={formValues.arrivalDate}
                onChange={handleChange}
                min={getLaterDate(todayDate, formValues.departureDate)}
                className={INPUT_CLASS_NAME}
              />
              <FieldError errors={fieldErrors.arrivalDate} />
            </div>

            <div>
              <label htmlFor="arrivalTime" className="mb-2 block text-sm font-semibold text-slate-700">
                Destination Reach Time
              </label>
              <input
                id="arrivalTime"
                name="arrivalTime"
                type="text"
                value={formValues.arrivalTime}
                onChange={handleChange}
                placeholder="15:00 or 8:00 AM"
                className={INPUT_CLASS_NAME}
              />
              <FieldError errors={fieldErrors.arrivalTime} />
            </div>

            <div>
              <label htmlFor="baseFare" className="mb-2 block text-sm font-semibold text-slate-700">
                Base Fare
              </label>
              <input
                id="baseFare"
                name="baseFare"
                type="number"
                min="1"
                value={formValues.baseFare}
                onChange={handleChange}
                placeholder="500"
                className={INPUT_CLASS_NAME}
              />
              <FieldError errors={fieldErrors.baseFare} />
            </div>
          </div>
        </div>

        {!isEditMode && formValues.returnTripEnabled ? (
          <div className="glass-panel p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Return Trip</h2>
                <p className="mt-1 text-sm text-slate-500">
                  First check for an existing reverse trip. If none is available, enter the return
                  trip manually below.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
                <ArrowRightLeft className="h-4 w-4" />
                Direction reversed automatically
              </div>
            </div>

            {selectedRoute ? (
              <div className="mt-6 rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-sky-50 p-5">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-500">Round Trip Direction</p>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <DetailCard label="Going Trip" value={`${selectedRoute.source || "Source"} to ${selectedRoute.destination || "Destination"}`} />
                  <DetailCard label="Return Source" value={reverseSource || "Select a going route first"} />
                  <DetailCard label="Return Destination" value={reverseDestination || "Select a going route first"} />
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
                Select the going route first to prepare the reverse trip automatically.
              </div>
            )}

            <div className="mt-6 rounded-3xl border border-slate-100 bg-slate-50/80 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
                    Existing Return Trip
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Showing reverse trips for {reverseSource || "return source"} to{" "}
                    {reverseDestination || "return destination"}.
                  </p>
                </div>
                {isLoadingReturnSchedules ? (
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm">
                    Loading trips...
                  </span>
                ) : existingReturnSchedules.length > 0 ? (
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    {existingReturnSchedules.length} match{existingReturnSchedules.length === 1 ? "" : "es"}
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                    No existing trip found
                  </span>
                )}
              </div>

              {returnSchedulesError ? (
                <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                  {returnSchedulesError}
                </div>
              ) : null}

              <div className="mt-5">
                <label
                  htmlFor="existingReturnScheduleId"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Return Trip
                </label>
                <select
                  id="existingReturnScheduleId"
                  name="existingReturnScheduleId"
                  value={returnTripSelectionValue}
                  onChange={handleExistingReturnScheduleChange}
                  disabled={!reverseSource || !reverseDestination}
                  className={INPUT_CLASS_NAME}
                >
                  <option value="">
                    {reverseSource && reverseDestination
                      ? "Select existing return trip"
                      : "Select the going route first"}
                  </option>
                  {existingReturnSchedules.map((schedule) => (
                    <option key={getEntityId(schedule)} value={getEntityId(schedule)}>
                      {getScheduleOptionLabel(schedule)}
                    </option>
                  ))}
                  <option value="__manual__">Enter return trip manually</option>
                </select>
                <FieldError errors={fieldErrors.returnTripMode} />
                <FieldError errors={fieldErrors.existingReturnScheduleId} />
              </div>

              {selectedExistingReturnSchedule ? (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <DetailCard label="Route" value={`${getScheduleRoute(selectedExistingReturnSchedule)?.source || "Source"} to ${getScheduleRoute(selectedExistingReturnSchedule)?.destination || "Destination"}`} />
                  <DetailCard label="Bus" value={getScheduleBus(selectedExistingReturnSchedule)?.busName || getScheduleBus(selectedExistingReturnSchedule)?.busNumber} />
                  <DetailCard label="Start" value={`${formatDate(selectedExistingReturnSchedule.departureDate)} ${selectedExistingReturnSchedule.departureTime || ""}`.trim()} />
                  <DetailCard label="Destination" value={`${formatDate(selectedExistingReturnSchedule.arrivalDate)} ${selectedExistingReturnSchedule.arrivalTime || ""}`.trim()} />
                </div>
              ) : null}
            </div>

            {showManualReturnTripSection ? (
              <div className="mt-6 rounded-3xl border border-indigo-100 bg-indigo-50/60 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
                      Manual Return Trip
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Add return bus, date, time, and fare details for the reverse trip.
                    </p>
                  </div>
                  {selectedReturnRoute ? (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
                      Reverse route linked
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Return Route
                    </label>
                    <input
                      type="text"
                      value={
                        selectedReturnRoute
                          ? `${selectedReturnRoute.source || "Source"} to ${selectedReturnRoute.destination || "Destination"}`
                          : reverseSource && reverseDestination
                            ? `${reverseSource} to ${reverseDestination}`
                            : ""
                      }
                      readOnly
                      className={`${INPUT_CLASS_NAME} cursor-not-allowed bg-white text-slate-600`}
                    />
                    {selectedReturnRoute ? (
                      <p className="mt-2 text-xs font-medium text-slate-500">
                        Existing reverse route will be linked automatically.
                      </p>
                    ) : (
                      <p className="mt-2 text-xs font-medium text-amber-600">
                        No saved reverse route found. The return trip will use the reverse direction automatically.
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="returnBus" className="mb-2 block text-sm font-semibold text-slate-700">
                      Return Bus
                    </label>
                    <select
                      id="returnBus"
                      name="bus"
                      value={formValues.returnTrip.bus}
                      onChange={handleReturnTripFieldChange}
                      className={INPUT_CLASS_NAME}
                    >
                      <option value="">Select a bus</option>
                      {buses.map((bus) => (
                        <option key={getEntityId(bus)} value={getEntityId(bus)}>
                          {getBusOptionLabel(bus)}
                        </option>
                      ))}
                    </select>
                    <FieldError errors={fieldErrors["returnTrip.bus"]} />
                  </div>

                  <div>
                    <label htmlFor="returnDepartureDate" className="mb-2 block text-sm font-semibold text-slate-700">
                      Return Start Date & Time
                    </label>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        id="returnDepartureDate"
                        name="departureDate"
                        type="date"
                        value={formValues.returnTrip.departureDate}
                        onChange={handleReturnTripFieldChange}
                        min={
                          getLaterDate(
                            todayDate,
                            formValues.arrivalDate || formValues.departureDate,
                          )
                        }
                        className={INPUT_CLASS_NAME}
                      />
                      <input
                        id="returnDepartureTime"
                        name="departureTime"
                        type="text"
                        value={formValues.returnTrip.departureTime}
                        onChange={handleReturnTripFieldChange}
                        placeholder="10:00 or 8:00 PM"
                        className={INPUT_CLASS_NAME}
                      />
                    </div>
                    <FieldError errors={fieldErrors["returnTrip.departureDate"]} />
                    <FieldError errors={fieldErrors["returnTrip.departureTime"]} />
                  </div>

                  <div>
                    <label htmlFor="returnArrivalDate" className="mb-2 block text-sm font-semibold text-slate-700">
                      Return Destination Date & Time
                    </label>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        id="returnArrivalDate"
                        name="arrivalDate"
                        type="date"
                        value={formValues.returnTrip.arrivalDate}
                        onChange={handleReturnTripFieldChange}
                        min={getLaterDate(todayDate, formValues.returnTrip.departureDate)}
                        className={INPUT_CLASS_NAME}
                      />
                      <input
                        id="returnArrivalTime"
                        name="arrivalTime"
                        type="text"
                        value={formValues.returnTrip.arrivalTime}
                        onChange={handleReturnTripFieldChange}
                        placeholder="15:00 or 8:00 AM"
                        className={INPUT_CLASS_NAME}
                      />
                    </div>
                    <FieldError errors={fieldErrors["returnTrip.arrivalDate"]} />
                    <FieldError errors={fieldErrors["returnTrip.arrivalTime"]} />
                  </div>

                  <div>
                    <label htmlFor="returnBaseFare" className="mb-2 block text-sm font-semibold text-slate-700">
                      Return Base Fare
                    </label>
                    <input
                      id="returnBaseFare"
                      name="baseFare"
                      type="number"
                      min="1"
                      value={formValues.returnTrip.baseFare}
                      onChange={handleReturnTripFieldChange}
                      placeholder="500"
                      className={INPUT_CLASS_NAME}
                    />
                    <FieldError errors={fieldErrors["returnTrip.baseFare"]} />
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link to="/schedules" className="secondary-button">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || !canSubmit}
            className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {isSubmitting ? "Saving..." : isEditMode ? "Update Schedule" : "Create Schedule"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ScheduleForm;
