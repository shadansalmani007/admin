import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Loader from "../../../components/common/Loader";
import ErrorMessage from "../../../components/common/ErrorMessage";
import ConfirmModal from "../../../components/common/ConfirmModal";
import {
  createRoute,
  createSchedule,
  getRoutes,
  getSchedules,
  listBuses,
  publishBus,
  publishRoute,
  publishSchedule,
} from "../../../api/adminApi";
import { extractCollection, extractPagination, getEntityId, matchesSearch } from "../../../utils/helpers";
import { showToast } from "../../../utils/toast";
import { normalizeBusApiError } from "../busUtils";
import {
  buildRoutePayload,
  createEmptyIntermediateStop,
  createEmptyPoint,
  defaultRouteValues,
  validateRouteForm,
} from "../../routes/routeUtils";
import {
  buildSchedulePayload,
  defaultScheduleValues,
  getTodayDateInputValue,
  normalizeScheduleFormValues,
  validateScheduleForm,
} from "../../schedules/scheduleUtils";
import RouteDetailsForm from "./RouteDetailsForm";
import {
  buildSuggestedReturnSchedule,
  findMatchingRoute,
  getArrivalDayOption,
  getBusLabel,
  getCreatedEntityId,
  getPublishFlowRouteValues,
  getReverseRouteDraft,
  getRouteStopsCount,
  getScheduleBus,
  getScheduleRoute,
  syncArrivalDate,
} from "./tripSetupUtils";

const PAGE_SIZE = 200;
const ARROW = "\u2192";
const TRIP_STATUS_OPTIONS = [
  { value: "scheduled", label: "Scheduled" },
  { value: "cancelled", label: "Cancelled" },
  { value: "completed", label: "Completed" },
];

function buildRouteDraft() {
  return {
    ...defaultRouteValues,
    sourcePickupPoints: [createEmptyPoint()],
    destinationDropPoints: [createEmptyPoint()],
  };
}

function buildScheduleDraft() {
  return {
    ...defaultScheduleValues,
  };
}

function FieldError({ errors = [] }) {
  if (!errors.length) {
    return null;
  }

  return (
    <ul className="mt-1.5 space-y-1 text-xs font-medium text-rose-600">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

function Section({ title, description, children, actions = null }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-black text-slate-900 sm:text-lg">{title}</h2>
          {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
        </div>
        {actions}
      </div>
      <div className="pt-4">{children}</div>
    </section>
  );
}

function InlineFieldHeader({ label, action = null }) {
  return (
    <div className="mb-2 flex min-h-10 flex-col justify-center gap-2 sm:flex-row sm:items-center sm:justify-between">
      <label className="block text-sm font-semibold text-slate-700">{label}</label>
      {action}
    </div>
  );
}

function ModeSwitch({ options = [], value, onChange }) {
  return (
    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
      {options.map((option) => {
        const isActive = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
              isActive ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SearchField({ value, onChange, placeholder }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="surface-input pl-10"
      />
    </div>
  );
}

function SummaryGrid({ items = [] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{item.label}</p>
          <p className="mt-1 text-sm font-semibold text-slate-800">{item.value || "N/A"}</p>
        </div>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, label, helperText }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
      <div>
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        {helperText ? <p className="mt-0.5 text-xs text-slate-500">{helperText}</p> : null}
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

function formatTimeDisplay(value) {
  const normalized = String(value || "").trim().toUpperCase();

  if (!normalized) {
    return "TBD";
  }

  const twelveHourMatch = normalized.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);

  if (twelveHourMatch) {
    const [, rawHour, rawMinute = "00", meridiem] = twelveHourMatch;
    return `${String(rawHour).padStart(2, "0")}:${rawMinute} ${meridiem}`;
  }

  const twentyFourHourMatch = normalized.match(/^(\d{1,2})(?::(\d{2}))$/);

  if (!twentyFourHourMatch) {
    return normalized;
  }

  const [, rawHour, rawMinute] = twentyFourHourMatch;
  const hour = Number(rawHour);
  const suffix = hour >= 12 ? "PM" : "AM";
  const twelveHour = hour % 12 === 0 ? 12 : hour % 12;

  return `${String(twelveHour).padStart(2, "0")}:${rawMinute} ${suffix}`;
}

function formatRouteLabel(route) {
  if (!route) {
    return "Route not selected";
  }

  return `${route?.source || "Source"} ${ARROW} ${route?.destination || "Destination"}`;
}

function isDateOnOrAfter(dateValue, compareDate) {
  const normalizedDateValue = String(dateValue || "").trim();
  const normalizedCompareDate = String(compareDate || "").trim();

  if (!normalizedDateValue || !normalizedCompareDate) {
    return false;
  }

  return normalizedDateValue >= normalizedCompareDate;
}

function formatRouteOptionLabel(route) {
  const suffix = route?.isPublished ? "" : " | Draft";
  return `${formatRouteLabel(route)}${suffix}`;
}

function getScheduleBusId(schedule) {
  const bus = getScheduleBus(schedule);
  return typeof bus === "object" ? getEntityId(bus) : bus;
}

function getScheduleRouteId(schedule) {
  const route = getScheduleRoute(schedule);
  return typeof route === "object" ? getEntityId(route) : route;
}

function getScheduleOptionLabel(schedule, routeOverride = null) {
  const route = routeOverride || getScheduleRoute(schedule);
  const dayLabel = getArrivalDayOption(schedule?.departureDate, schedule?.arrivalDate) === "nextDay" ? "Next Day" : "";

  return [
    formatRouteLabel(route),
    `${formatTimeDisplay(schedule?.departureTime)} ${ARROW} ${formatTimeDisplay(schedule?.arrivalTime)}`,
    dayLabel,
  ]
    .filter(Boolean)
    .join(" | ");
}

function getScheduleSummaryItems(schedule, routeOverride = null) {
  const route = routeOverride || getScheduleRoute(schedule);
  const dayOption = getArrivalDayOption(schedule?.departureDate, schedule?.arrivalDate);

  return [
    { label: "Source time", value: formatTimeDisplay(schedule?.departureTime) },
    { label: "Destination time", value: formatTimeDisplay(schedule?.arrivalTime) },
    {
      label: "Duration",
      value: route?.estimatedDuration || (dayOption === "nextDay" ? "Next Day" : "Same Day"),
    },
    { label: "Stops", value: String(getRouteStopsCount(route)) },
  ];
}

function CompactScheduleEditor({
  values,
  fieldErrors,
  onFieldChange,
  onNextDayToggle,
  nextDayChecked,
  statusReadOnly = false,
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Source time</label>
          <input
            type="text"
            value={values.departureTime}
            onChange={(event) => onFieldChange("departureTime", event.target.value)}
            placeholder="8:00 PM"
            className="surface-input"
          />
          <FieldError errors={fieldErrors.departureTime} />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Destination time</label>
          <input
            type="text"
            value={values.arrivalTime}
            onChange={(event) => onFieldChange("arrivalTime", event.target.value)}
            placeholder="8:00 AM"
            className="surface-input"
          />
          <FieldError errors={fieldErrors.arrivalTime} />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Base fare</label>
          <input
            type="number"
            min="1"
            value={values.baseFare}
            onChange={(event) => onFieldChange("baseFare", event.target.value)}
            placeholder="500"
            className="surface-input"
          />
          <FieldError errors={fieldErrors.baseFare} />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Trip status</label>
          <select
            value={values.status}
            disabled={statusReadOnly}
            onChange={(event) => onFieldChange("status", event.target.value)}
            className="surface-input disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          >
            {TRIP_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError errors={fieldErrors.status} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Toggle
          checked={nextDayChecked}
          onChange={onNextDayToggle}
          label="Destination next day"
          helperText="Turn this on for overnight trips."
        />
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Destination date</p>
          <p className="mt-1 text-sm font-semibold text-slate-800">{values.arrivalDate || "Select source date first"}</p>
          <FieldError errors={fieldErrors.arrivalDate} />
        </div>
      </div>
    </div>
  );
}

function normalizeSubmissionError(error) {
  if (error?.message) {
    return error;
  }

  return normalizeBusApiError(error);
}

function TripSetupWizard({ busId }) {
  const navigate = useNavigate();
  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = useState(false);

  const [selectedBusId, setSelectedBusId] = useState(busId || "");
  const [returnTripEnabled, setReturnTripEnabled] = useState(false);

  const [routeMode, setRouteMode] = useState("existing");
  const [routeSearch, setRouteSearch] = useState("");
  const [selectedRouteId, setSelectedRouteId] = useState("");
  const [routeValues, setRouteValues] = useState(() => buildRouteDraft());
  const [routeFieldErrors, setRouteFieldErrors] = useState({});

  const [scheduleMode, setScheduleMode] = useState("existing");
  const [scheduleSearch, setScheduleSearch] = useState("");
  const [selectedScheduleId, setSelectedScheduleId] = useState("");
  const [scheduleValues, setScheduleValues] = useState(() => buildScheduleDraft());
  const [scheduleFieldErrors, setScheduleFieldErrors] = useState({});

  const [returnRouteMode, setReturnRouteMode] = useState("existing");
  const [returnRouteSearch, setReturnRouteSearch] = useState("");
  const [selectedReturnRouteId, setSelectedReturnRouteId] = useState("");
  const [returnRouteValues, setReturnRouteValues] = useState(() => buildRouteDraft());
  const [returnRouteFieldErrors, setReturnRouteFieldErrors] = useState({});

  const [returnScheduleMode, setReturnScheduleMode] = useState("existing");
  const [returnScheduleSearch, setReturnScheduleSearch] = useState("");
  const [selectedReturnScheduleId, setSelectedReturnScheduleId] = useState("");
  const [returnScheduleValues, setReturnScheduleValues] = useState(() => buildScheduleDraft());
  const [returnScheduleFieldErrors, setReturnScheduleFieldErrors] = useState({});
  const [isReturnScheduleCustomized, setIsReturnScheduleCustomized] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const todayDate = useMemo(() => getTodayDateInputValue(), []);

  const selectedBus = useMemo(
    () => buses.find((bus) => String(getEntityId(bus)) === String(selectedBusId)) || null,
    [buses, selectedBusId],
  );

  const filteredRoutes = useMemo(
    () =>
      routes.filter((route) =>
        matchesSearch(route, routeSearch, ["source", "destination", "estimatedDuration", "status"]),
      ),
    [routeSearch, routes],
  );

  const selectedRoute = useMemo(
    () => routes.find((route) => String(getEntityId(route)) === String(selectedRouteId)) || null,
    [routes, selectedRouteId],
  );

  const mainRoutePreview = routeMode === "existing" ? selectedRoute : routeValues;

  const duplicateRoute = useMemo(
    () =>
      routeMode === "new"
        ? findMatchingRoute(routes, routeValues.source, routeValues.destination)
        : null,
    [routeMode, routeValues.destination, routeValues.source, routes],
  );

  const reverseRoutePreview = useMemo(
    () => getReverseRouteDraft(mainRoutePreview || buildRouteDraft()),
    [mainRoutePreview],
  );

  const matchingReturnRoutes = useMemo(
    () =>
      routes.filter((route) =>
        findMatchingRoute([route], reverseRoutePreview.source, reverseRoutePreview.destination),
      ),
    [reverseRoutePreview.destination, reverseRoutePreview.source, routes],
  );

  const filteredReturnRoutes = useMemo(
    () =>
      matchingReturnRoutes.filter((route) =>
        matchesSearch(route, returnRouteSearch, ["source", "destination", "estimatedDuration", "status"]),
      ),
    [matchingReturnRoutes, returnRouteSearch],
  );

  const selectedReturnRoute = useMemo(
    () =>
      matchingReturnRoutes.find((route) => String(getEntityId(route)) === String(selectedReturnRouteId)) || null,
    [matchingReturnRoutes, selectedReturnRouteId],
  );

  const duplicateReturnRoute = useMemo(
    () =>
      returnRouteMode === "new"
        ? findMatchingRoute(routes, returnRouteValues.source, returnRouteValues.destination)
        : null,
    [returnRouteMode, returnRouteValues.destination, returnRouteValues.source, routes],
  );

  const busSchedules = useMemo(
    () => schedules.filter((schedule) => String(getScheduleBusId(schedule)) === String(selectedBusId)),
    [schedules, selectedBusId],
  );

  const existingGoingSchedules = useMemo(() => {
    if (routeMode !== "existing" || !selectedRouteId) {
      return [];
    }

    return busSchedules.filter(
      (schedule) =>
        String(getScheduleRouteId(schedule)) === String(selectedRouteId) &&
        isDateOnOrAfter(schedule?.departureDate, todayDate),
    );
  }, [busSchedules, routeMode, selectedRouteId, todayDate]);

  const filteredGoingSchedules = useMemo(
    () =>
      existingGoingSchedules.filter((schedule) =>
        matchesSearch(schedule, scheduleSearch, ["departureTime", "arrivalTime", "departureDate", "arrivalDate"]),
      ),
    [existingGoingSchedules, scheduleSearch],
  );

  const selectedExistingSchedule = useMemo(
    () =>
      existingGoingSchedules.find((schedule) => String(getEntityId(schedule)) === String(selectedScheduleId)) || null,
    [existingGoingSchedules, selectedScheduleId],
  );

  const existingReturnSchedules = useMemo(() => {
    if (returnRouteMode !== "existing" || !selectedReturnRouteId) {
      return [];
    }

    return busSchedules.filter(
      (schedule) =>
        String(getScheduleRouteId(schedule)) === String(selectedReturnRouteId) &&
        isDateOnOrAfter(schedule?.departureDate, todayDate),
    );
  }, [busSchedules, returnRouteMode, selectedReturnRouteId, todayDate]);

  const filteredReturnSchedules = useMemo(
    () =>
      existingReturnSchedules.filter((schedule) =>
        matchesSearch(schedule, returnScheduleSearch, ["departureTime", "arrivalTime", "departureDate", "arrivalDate"]),
      ),
    [existingReturnSchedules, returnScheduleSearch],
  );

  const selectedExistingReturnSchedule = useMemo(
    () =>
      existingReturnSchedules.find((schedule) => String(getEntityId(schedule)) === String(selectedReturnScheduleId)) ||
      null,
    [existingReturnSchedules, selectedReturnScheduleId],
  );

  const resolvedReturnRoutePreview = useMemo(() => {
    if (returnRouteMode === "existing") {
      return selectedReturnRoute;
    }

    return returnRouteValues;
  }, [returnRouteMode, returnRouteValues, selectedReturnRoute]);

  const goingScheduleReference = useMemo(
    () => (scheduleMode === "existing" ? selectedExistingSchedule : scheduleValues) || scheduleValues,
    [scheduleMode, scheduleValues, selectedExistingSchedule],
  );

  const returnScheduleReference = useMemo(
    () =>
      (returnScheduleMode === "existing" ? selectedExistingReturnSchedule : returnScheduleValues) ||
      returnScheduleValues,
    [returnScheduleMode, returnScheduleValues, selectedExistingReturnSchedule],
  );

  const goingNextDayChecked = useMemo(
    () => getArrivalDayOption(scheduleValues.departureDate, scheduleValues.arrivalDate) === "nextDay",
    [scheduleValues.arrivalDate, scheduleValues.departureDate],
  );

  const returnNextDayChecked = useMemo(
    () => getArrivalDayOption(returnScheduleValues.departureDate, returnScheduleValues.arrivalDate) === "nextDay",
    [returnScheduleValues.arrivalDate, returnScheduleValues.departureDate],
  );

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

  useEffect(() => {
    async function loadForm() {
      setIsLoading(true);
      setError(null);

      try {
        const [busItems, routeItems, scheduleItems] = await Promise.all([
          fetchAllItems(listBuses),
          fetchAllItems(getRoutes),
          fetchAllItems(getSchedules),
        ]);

        setBuses(Array.isArray(busItems) ? busItems : extractCollection(busItems));
        setRoutes(Array.isArray(routeItems) ? routeItems : extractCollection(routeItems));
        setSchedules(Array.isArray(scheduleItems) ? scheduleItems : extractCollection(scheduleItems));
      } catch (nextError) {
        setError(normalizeBusApiError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadForm();
  }, []);

  useEffect(() => {
    setReturnRouteValues(getReverseRouteDraft(mainRoutePreview || buildRouteDraft()));
  }, [mainRoutePreview]);

  useEffect(() => {
    if (!returnTripEnabled) {
      return;
    }

    if (matchingReturnRoutes.length > 0) {
      setSelectedReturnRouteId((current) => {
        const isStillValid = matchingReturnRoutes.some((route) => String(getEntityId(route)) === String(current));
        return isStillValid ? current : String(getEntityId(matchingReturnRoutes[0]) || "");
      });

      setReturnRouteMode((current) => (current === "new" ? current : "existing"));
      return;
    }

    setSelectedReturnRouteId("");
    setReturnRouteMode("new");
  }, [matchingReturnRoutes, returnTripEnabled]);

  useEffect(() => {
    if (scheduleMode === "existing" && existingGoingSchedules.length === 0) {
      setScheduleMode("new");
    }

    setSelectedScheduleId((current) => {
      const isStillValid = existingGoingSchedules.some((schedule) => String(getEntityId(schedule)) === String(current));
      return isStillValid ? current : String(getEntityId(existingGoingSchedules[0]) || "");
    });
  }, [existingGoingSchedules, scheduleMode]);

  useEffect(() => {
    if (returnScheduleMode === "existing" && existingReturnSchedules.length === 0) {
      setReturnScheduleMode("new");
    }

    setSelectedReturnScheduleId((current) => {
      const isStillValid = existingReturnSchedules.some(
        (schedule) => String(getEntityId(schedule)) === String(current),
      );
      return isStillValid ? current : String(getEntityId(existingReturnSchedules[0]) || "");
    });
  }, [existingReturnSchedules, returnScheduleMode]);

  useEffect(() => {
    if (!returnTripEnabled || returnScheduleMode !== "new" || isReturnScheduleCustomized) {
      return;
    }

    const suggestedValues = buildSuggestedReturnSchedule(goingScheduleReference);

    setReturnScheduleValues((current) => {
      const nextValues = {
        ...current,
        ...suggestedValues,
      };

      const hasChanged =
        current.departureDate !== nextValues.departureDate ||
        current.departureTime !== nextValues.departureTime ||
        current.arrivalDate !== nextValues.arrivalDate ||
        current.arrivalTime !== nextValues.arrivalTime ||
        String(current.baseFare || "") !== String(nextValues.baseFare || "") ||
        current.status !== nextValues.status;

      return hasChanged ? nextValues : current;
    });
  }, [goingScheduleReference, isReturnScheduleCustomized, returnScheduleMode, returnTripEnabled]);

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

  function clearNestedError(setter, key) {
    setter((current) => {
      if (!current[key]) {
        return current;
      }

      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleTopLevelChange(fieldName, value) {
    if (fieldName === "bus") {
      setSelectedBusId(value);
      clearFieldError("bus");
      setError(null);
      return;
    }

    if (fieldName === "route") {
      setSelectedRouteId(value);
      clearFieldError("route");
      setError(null);
      return;
    }
  }

  function handleRouteModeChange(nextMode) {
    setRouteMode(nextMode);
    setRouteFieldErrors({});
    clearFieldError("route");
    setError(null);

    if (nextMode === "new" && selectedRoute) {
      setRouteValues((current) => ({
        ...current,
        source: current.source || selectedRoute.source || "",
        destination: current.destination || selectedRoute.destination || "",
        distanceKm: current.distanceKm || String(selectedRoute.distanceKm || ""),
        estimatedDuration: current.estimatedDuration || selectedRoute.estimatedDuration || "",
      }));
    }
  }

  function handleScheduleModeChange(nextMode) {
    setScheduleMode(nextMode);
    setScheduleFieldErrors({});
    clearFieldError("schedule");
    setError(null);

    if (nextMode === "new" && selectedExistingSchedule) {
      setScheduleValues((current) => ({
        ...current,
        ...normalizeScheduleFormValues(selectedExistingSchedule),
      }));
    }
  }

  function handleReturnRouteModeChange(nextMode) {
    setReturnRouteMode(nextMode);
    setReturnRouteFieldErrors({});
    clearFieldError("returnRoute");
    setError(null);
  }

  function handleReturnScheduleModeChange(nextMode) {
    setReturnScheduleMode(nextMode);
    setReturnScheduleFieldErrors({});
    clearFieldError("returnSchedule");
    setError(null);

    if (nextMode === "new" && selectedExistingReturnSchedule) {
      setReturnScheduleValues((current) => ({
        ...current,
        ...normalizeScheduleFormValues(selectedExistingReturnSchedule),
      }));
    }
  }

  function updateRouteField(setter, errorSetter, name, value) {
    setter((current) => ({
      ...current,
      [name]: value,
    }));
    clearNestedError(errorSetter, name);
    setError(null);
  }

  function updatePointCollection(setter, errorSetter, collectionKey, index, field, value) {
    setter((current) => ({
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
    clearNestedError(errorSetter, `${collectionKey}.${index}.${field}`);
    clearNestedError(errorSetter, collectionKey);
    setError(null);
  }

  function addPoint(setter, errorSetter, collectionKey) {
    setter((current) => ({
      ...current,
      [collectionKey]: [...current[collectionKey], createEmptyPoint()],
    }));
    clearNestedError(errorSetter, collectionKey);
    setError(null);
  }

  function removePoint(setter, collectionKey, index) {
    setter((current) => ({
      ...current,
      [collectionKey]: (() => {
        const remaining = current[collectionKey].filter((_, pointIndex) => pointIndex !== index);
        return remaining.length > 0 ? remaining : [createEmptyPoint()];
      })(),
    }));
    setError(null);
  }

  function updateStopCollection(setter, errorSetter, index, field, value) {
    setter((current) => ({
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
    clearNestedError(errorSetter, `intermediateStops.${index}.${field}`);
    setError(null);
  }

  function addStop(setter) {
    setter((current) => ({
      ...current,
      intermediateStops: [...current.intermediateStops, createEmptyIntermediateStop()],
    }));
    setError(null);
  }

  function removeStop(setter, index) {
    setter((current) => ({
      ...current,
      intermediateStops: current.intermediateStops.filter((_, stopIndex) => stopIndex !== index),
    }));
    setError(null);
  }

  function updateScheduleField(setter, errorSetter, values, fieldName, value, nextDayChecked) {
    setter((current) => ({
      ...current,
      [fieldName]: value,
      arrivalDate:
        fieldName === "departureDate"
          ? syncArrivalDate(value, nextDayChecked ? "nextDay" : "sameDay", current.arrivalDate)
          : current.arrivalDate,
    }));

    clearNestedError(errorSetter, fieldName);
    setError(null);
  }

  function toggleNextDay(setter, errorSetter, values, checked) {
    setter((current) => ({
      ...current,
      arrivalDate: syncArrivalDate(
        current.departureDate,
        checked ? "nextDay" : "sameDay",
        current.arrivalDate,
      ),
    }));
    clearNestedError(errorSetter, "arrivalDate");
    setError(null);
  }

  function handleReturnTripToggle() {
    setReturnTripEnabled((current) => !current);
    setReturnRouteFieldErrors({});
    setReturnScheduleFieldErrors({});
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => key !== "returnRoute" && key !== "returnSchedule"),
      ),
    );
    setError(null);
  }

  function validateForm() {
    const nextFieldErrors = {};
    let nextRouteFieldErrors = {};
    let nextScheduleFieldErrors = {};
    let nextReturnRouteFieldErrors = {};
    let nextReturnScheduleFieldErrors = {};

    if (!selectedBusId) {
      nextFieldErrors.bus = ["Bus is required."];
    }

    if (routeMode === "existing") {
      if (!selectedRouteId) {
        nextFieldErrors.route = ["Route is required."];
      }
    } else {
      nextRouteFieldErrors = validateRouteForm(getPublishFlowRouteValues(routeValues));

      if (duplicateRoute) {
        nextRouteFieldErrors.source = [
          ...(nextRouteFieldErrors.source || []),
          "This route already exists. Use the existing route instead.",
        ];
      }
    }

    if (scheduleMode === "existing") {
      if (!selectedScheduleId) {
        nextFieldErrors.schedule = ["Schedule is required."];
      }
    } else {
      nextScheduleFieldErrors = validateScheduleForm({
        ...scheduleValues,
        bus: selectedBusId || "__pending__",
        route: routeMode === "existing" ? selectedRouteId : "__pending__",
      });
    }

    if (scheduleMode === "existing" && selectedScheduleId && !selectedExistingSchedule) {
      nextFieldErrors.schedule = ["Select a current or future schedule."];
    }

    if (returnTripEnabled) {
      if (returnRouteMode === "existing") {
        if (!selectedReturnRouteId) {
          nextFieldErrors.returnRoute = ["Return route is required."];
        }
      } else {
        nextReturnRouteFieldErrors = validateRouteForm(getPublishFlowRouteValues(returnRouteValues));

        if (duplicateReturnRoute) {
          nextReturnRouteFieldErrors.source = [
            ...(nextReturnRouteFieldErrors.source || []),
            "This reverse route already exists. Select it from the dropdown instead.",
          ];
        }
      }

      if (returnScheduleMode === "existing") {
        const existingReturnValidation = validateScheduleForm(
          {
            ...goingScheduleReference,
            bus: selectedBusId || "__pending__",
            route: routeMode === "existing" ? selectedRouteId : "__pending__",
            baseFare:
              goingScheduleReference?.baseFare ??
              goingScheduleReference?.basePrice ??
              scheduleValues.baseFare ??
              1,
            returnTripEnabled: true,
            returnTripMode: "existing",
            existingReturnScheduleId: selectedReturnScheduleId,
          },
          {
            existingReturnSchedule: selectedExistingReturnSchedule,
            requireReturnTripRoute: false,
          },
        );

        if (!selectedReturnScheduleId) {
          nextFieldErrors.returnSchedule = ["Return schedule is required."];
        }

        if (selectedReturnScheduleId && !selectedExistingReturnSchedule) {
          nextFieldErrors.returnSchedule = ["Select a current or future return schedule."];
        }

        if (existingReturnValidation.existingReturnScheduleId?.length) {
          nextFieldErrors.returnSchedule = existingReturnValidation.existingReturnScheduleId;
        }
      } else {
        const returnValidation = validateScheduleForm(
          {
            ...goingScheduleReference,
            bus: selectedBusId || "__pending__",
            route: routeMode === "existing" ? selectedRouteId : "__pending__",
            baseFare:
              goingScheduleReference?.baseFare ??
              goingScheduleReference?.basePrice ??
              scheduleValues.baseFare ??
              1,
            returnTripEnabled: true,
            returnTripMode: "new",
            returnTrip: {
              ...returnScheduleValues,
              bus: selectedBusId || "__pending__",
              route: returnRouteMode === "existing" ? selectedReturnRouteId : "__pending__",
            },
          },
          {
            requireReturnTripRoute: false,
          },
        );

        Object.entries(returnValidation).forEach(([key, value]) => {
          if (key.startsWith("returnTrip.")) {
            nextReturnScheduleFieldErrors[key.replace("returnTrip.", "")] = value;
          }
        });
      }
    }

    setFieldErrors(nextFieldErrors);
    setRouteFieldErrors(nextRouteFieldErrors);
    setScheduleFieldErrors(nextScheduleFieldErrors);
    setReturnRouteFieldErrors(nextReturnRouteFieldErrors);
    setReturnScheduleFieldErrors(nextReturnScheduleFieldErrors);

    const allErrors = [
      ...Object.values(nextFieldErrors).flat(),
      ...Object.values(nextRouteFieldErrors).flat(),
      ...Object.values(nextScheduleFieldErrors).flat(),
      ...Object.values(nextReturnRouteFieldErrors).flat(),
      ...Object.values(nextReturnScheduleFieldErrors).flat(),
    ];

    if (allErrors.length > 0) {
      setError({
        message: "Please fix the highlighted trip fields before saving.",
        errors: allErrors,
      });
      return false;
    }

    return true;
  }

  async function handleFinalize(mode) {
    const isValid = validateForm();

    if (!isValid) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let mainRouteId = selectedRouteId;
      let returnRouteId = selectedReturnRouteId;

      if (routeMode === "new") {
        const routeResponse = await createRoute(buildRoutePayload(getPublishFlowRouteValues(routeValues)));
        mainRouteId = String(getCreatedEntityId(routeResponse));
      }

      if (!mainRouteId) {
        throw { message: "Main route could not be saved. Please review the route setup and try again." };
      }

      if (returnTripEnabled && returnRouteMode === "new") {
        const routeResponse = await createRoute(buildRoutePayload(getPublishFlowRouteValues(returnRouteValues)));
        returnRouteId = String(getCreatedEntityId(routeResponse));
      }

      let goingScheduleId = selectedScheduleId;
      let returnScheduleId = selectedReturnScheduleId;

      if (scheduleMode === "new") {
        const scheduleResponse = await createSchedule(
          buildSchedulePayload({
            ...scheduleValues,
            bus: selectedBusId,
            route: mainRouteId,
          }),
        );
        goingScheduleId = String(getCreatedEntityId(scheduleResponse));
      }

      if (!goingScheduleId) {
        throw { message: "Going schedule could not be saved. Please review the schedule setup and try again." };
      }

      if (returnTripEnabled && returnScheduleMode === "new") {
        const scheduleResponse = await createSchedule(
          buildSchedulePayload({
            ...returnScheduleValues,
            bus: selectedBusId,
            route: returnRouteId,
          }),
        );
        returnScheduleId = String(getCreatedEntityId(scheduleResponse));
      }

      if (mode === "publish") {
        const routeIdsToPublish = [mainRouteId, returnRouteId].filter(Boolean);
        const scheduleIdsToPublish = [goingScheduleId, returnScheduleId].filter(Boolean);

        await Promise.all([...new Set(routeIdsToPublish)].map((routeId) => publishRoute(routeId)));
        await publishBus(selectedBusId);
        await Promise.all([...new Set(scheduleIdsToPublish)].map((scheduleId) => publishSchedule(scheduleId)));
      }

      const notice = mode === "publish" ? "Trip setup completed successfully." : "Trip setup saved as draft.";

      showToast({
        type: "success",
        title: mode === "publish" ? "Trip published" : "Draft saved",
        message: notice,
      });

      navigate(`/buses/${selectedBusId || busId}`, {
        state: {
          notice,
        },
      });
    } catch (nextError) {
      setError(normalizeSubmissionError(nextError));
    } finally {
      setIsSubmitting(false);
      setIsPublishConfirmOpen(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading trip setup..." />;
  }

  const goingRouteSummary = mainRoutePreview ? formatRouteLabel(mainRoutePreview) : "Not selected";
  const returnRouteSummary = resolvedReturnRoutePreview ? formatRouteLabel(resolvedReturnRoutePreview) : "Not selected";
  const goingTimeSummary =
    goingScheduleReference?.departureTime || goingScheduleReference?.arrivalTime
      ? `${formatTimeDisplay(goingScheduleReference?.departureTime)} ${ARROW} ${formatTimeDisplay(
          goingScheduleReference?.arrivalTime,
        )}${
          getArrivalDayOption(goingScheduleReference?.departureDate, goingScheduleReference?.arrivalDate) === "nextDay"
            ? " Next Day"
            : ""
        }`
      : "Not set";
  const returnTimeSummary =
    returnScheduleReference?.departureTime || returnScheduleReference?.arrivalTime
      ? `${formatTimeDisplay(returnScheduleReference?.departureTime)} ${ARROW} ${formatTimeDisplay(
          returnScheduleReference?.arrivalTime,
        )}${
          getArrivalDayOption(returnScheduleReference?.departureDate, returnScheduleReference?.arrivalDate) ===
          "nextDay"
            ? " Next Day"
            : ""
        }`
      : "Not set";

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <span className="section-kicker">Trip setup</span>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl">
              Create a trip without the extra steps
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-sky-100/85 sm:text-base">
              Choose a bus, route, and schedule from compact dropdowns. Create new route or timing only when needed.
            </p>
          </div>

          <Link
            to={`/buses/${busId}`}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to bus
          </Link>
        </div>
      </section>

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      {(buses.length === 0 || routes.length === 0) && !error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          {buses.length === 0
            ? "No buses are available yet. Create a bus first."
            : "No routes are available yet. Create a route first."}
        </div>
      ) : null}

      <div className="space-y-4">
        <Section
          title="Basic Trip"
          description="Start with the bus, route, schedule choice, and basic trip status."
        >
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">Select Bus</label>
                <select
                  value={selectedBusId}
                  onChange={(event) => handleTopLevelChange("bus", event.target.value)}
                  className="surface-input"
                >
                  <option value="">Select bus</option>
                  {buses.map((bus) => (
                    <option key={getEntityId(bus)} value={getEntityId(bus)}>
                      {getBusLabel(bus)}
                    </option>
                  ))}
                </select>
                <FieldError errors={fieldErrors.bus} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <InlineFieldHeader
                  label="Select Route"
                  action={
                    <button
                      type="button"
                      onClick={() => handleRouteModeChange(routeMode === "existing" ? "new" : "existing")}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {routeMode === "existing" ? "Create new route" : "Use existing route"}
                    </button>
                  }
                />

                {routeMode === "existing" ? (
                  <div className="space-y-3">
                    <SearchField
                      value={routeSearch}
                      onChange={setRouteSearch}
                      placeholder="Search route by city"
                    />
                    <select
                      value={selectedRouteId}
                      onChange={(event) => handleTopLevelChange("route", event.target.value)}
                      className="surface-input"
                    >
                      <option value="">Select route</option>
                      {filteredRoutes.map((route) => (
                        <option key={getEntityId(route)} value={getEntityId(route)}>
                          {formatRouteOptionLabel(route)}
                      </option>
                    ))}
                  </select>
                  <FieldError errors={fieldErrors.route} />
                </div>
              ) : (
                <div>
                  {duplicateRoute ? (
                    <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      This route already exists. Switch back to the dropdown and reuse it.
                    </div>
                  ) : null}
                  <RouteDetailsForm
                    values={routeValues}
                    fieldErrors={routeFieldErrors}
                    onFieldChange={(event) =>
                      updateRouteField(setRouteValues, setRouteFieldErrors, event.target.name, event.target.value)
                    }
                    onPointChange={(collectionKey, index, field, value) =>
                      updatePointCollection(setRouteValues, setRouteFieldErrors, collectionKey, index, field, value)
                    }
                    onAddPoint={(collectionKey) => addPoint(setRouteValues, setRouteFieldErrors, collectionKey)}
                    onRemovePoint={(collectionKey, index) => removePoint(setRouteValues, collectionKey, index)}
                    onStopChange={(index, field, value) =>
                      updateStopCollection(setRouteValues, setRouteFieldErrors, index, field, value)
                    }
                    onAddStop={() => addStop(setRouteValues)}
                    onRemoveStop={(index) => removeStop(setRouteValues, index)}
                  />
                </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <InlineFieldHeader
                  label="Schedule"
                  action={
                    <ModeSwitch
                      value={scheduleMode}
                      onChange={handleScheduleModeChange}
                      options={[
                        { value: "existing", label: "Existing" },
                        { value: "new", label: "Create New" },
                      ]}
                    />
                  }
                />

                {scheduleMode === "existing" ? (
                  <div className="space-y-3">
                    <SearchField
                      value={scheduleSearch}
                      onChange={setScheduleSearch}
                      placeholder="Search schedule by time or date"
                    />
                    <select
                      value={selectedScheduleId}
                      onChange={(event) => {
                        setSelectedScheduleId(event.target.value);
                        clearFieldError("schedule");
                        setError(null);
                      }}
                      disabled={!selectedBusId || routeMode !== "existing" || !selectedRouteId}
                      className="surface-input disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      <option value="">Select existing schedule</option>
                      {filteredGoingSchedules.map((schedule) => (
                        <option key={getEntityId(schedule)} value={getEntityId(schedule)}>
                          {getScheduleOptionLabel(schedule)}
                        </option>
                      ))}
                    </select>
                    <FieldError errors={fieldErrors.schedule} />
                    {!selectedBusId || (routeMode === "existing" && !selectedRouteId) ? (
                      <p className="text-xs text-slate-500">Select bus and route first to see matching schedules.</p>
                    ) : null}
                  </div>
                ) : (
                  null
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Departure date</label>
                  <input
                    type="date"
                    value={
                      scheduleMode === "existing"
                        ? String(selectedExistingSchedule?.departureDate || "").slice(0, 10)
                        : scheduleValues.departureDate
                    }
                    disabled={scheduleMode === "existing"}
                    onChange={(event) =>
                      updateScheduleField(
                        setScheduleValues,
                        setScheduleFieldErrors,
                        scheduleValues,
                        "departureDate",
                        event.target.value,
                        goingNextDayChecked,
                      )
                    }
                    min={todayDate}
                    className="surface-input disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                  />
                  <FieldError errors={scheduleFieldErrors.departureDate} />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">Trip status</label>
                  <select
                    value={scheduleMode === "existing" ? selectedExistingSchedule?.status || "scheduled" : scheduleValues.status}
                    disabled={scheduleMode === "existing"}
                    onChange={(event) =>
                      updateScheduleField(
                        setScheduleValues,
                        setScheduleFieldErrors,
                        scheduleValues,
                        "status",
                        event.target.value,
                        goingNextDayChecked,
                      )
                    }
                    className="surface-input disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    {TRIP_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(selectedBus || mainRoutePreview) && routeMode === "existing" ? (
                <details className="rounded-xl border border-slate-200 bg-slate-50">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-semibold text-slate-700">
                    View details
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  </summary>
                  <div className="border-t border-slate-200 px-3 py-3">
                    <SummaryGrid
                      items={[
                        { label: "Bus", value: selectedBus ? getBusLabel(selectedBus) : "Not selected" },
                        { label: "Route", value: goingRouteSummary },
                        {
                          label: "Route type",
                          value: selectedRoute?.isPublished ? "Published" : selectedRoute ? "Draft" : "N/A",
                        },
                        { label: "Stops", value: mainRoutePreview ? String(getRouteStopsCount(mainRoutePreview)) : "0" },
                      ]}
                    />
                  </div>
                </details>
              ) : null}
            </div>
          </div>
        </Section>

        <Section
          title="Schedule Details"
          description="Reuse an existing schedule, or enter only the few timing fields needed for a new one."
        >
          {scheduleMode === "existing" ? (
            selectedExistingSchedule ? (
              <div className="space-y-3">
                <SummaryGrid items={getScheduleSummaryItems(selectedExistingSchedule, mainRoutePreview)} />
                <p className="text-xs text-slate-500">{getScheduleOptionLabel(selectedExistingSchedule, mainRoutePreview)}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Choose an existing schedule above to see its summary.</p>
            )
          ) : (
            <CompactScheduleEditor
              values={scheduleValues}
              fieldErrors={scheduleFieldErrors}
              onFieldChange={(fieldName, value) =>
                updateScheduleField(
                  setScheduleValues,
                  setScheduleFieldErrors,
                  scheduleValues,
                  fieldName,
                  value,
                  goingNextDayChecked,
                )
              }
              onNextDayToggle={() =>
                toggleNextDay(
                  setScheduleValues,
                  setScheduleFieldErrors,
                  scheduleValues,
                  !goingNextDayChecked,
                )
              }
              nextDayChecked={goingNextDayChecked}
            />
          )}
        </Section>

        <Section
          title="Return Trip Setup"
          description="Turn this on only when you want to create the reverse trip in the same flow."
          actions={
            <div className="w-full max-w-sm sm:w-auto">
              <Toggle
                checked={returnTripEnabled}
                onChange={handleReturnTripToggle}
                label="Enable Return Trip"
                helperText={returnTripEnabled ? "Return trip is included." : "Only one-way trip will be created."}
              />
            </div>
          }
        >
          {!returnTripEnabled ? (
            <p className="text-sm text-slate-500">Return trip is off. Only the going trip will be saved.</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <label className="block text-sm font-semibold text-slate-700">Select Return Route</label>
                    <button
                      type="button"
                      onClick={() => handleReturnRouteModeChange(returnRouteMode === "existing" ? "new" : "existing")}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {returnRouteMode === "existing" ? "Create reverse route" : "Use existing return route"}
                    </button>
                  </div>

                  {returnRouteMode === "existing" ? (
                    <div className="space-y-3">
                      <SearchField
                        value={returnRouteSearch}
                        onChange={setReturnRouteSearch}
                        placeholder="Search return route"
                      />
                      <select
                        value={selectedReturnRouteId}
                        onChange={(event) => {
                          setSelectedReturnRouteId(event.target.value);
                          clearFieldError("returnRoute");
                          setError(null);
                        }}
                        disabled={matchingReturnRoutes.length === 0}
                        className="surface-input disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        <option value="">Select return route</option>
                        {filteredReturnRoutes.map((route) => (
                          <option key={getEntityId(route)} value={getEntityId(route)}>
                            {formatRouteOptionLabel(route)}
                          </option>
                        ))}
                      </select>
                      <FieldError errors={fieldErrors.returnRoute} />
                      {matchingReturnRoutes.length > 0 ? (
                        <p className="text-xs text-emerald-700">
                          Reverse route suggested automatically: {formatRouteLabel(matchingReturnRoutes[0])}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500">No reverse route exists yet. Use Create reverse route.</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-800">
                        Create reverse route: {formatRouteLabel(returnRouteValues)}
                      </div>
                      {duplicateReturnRoute ? (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                          Reverse route already exists. Switch back and select it from the dropdown.
                        </div>
                      ) : null}
                      <details className="rounded-xl border border-slate-200 bg-white">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-semibold text-slate-700">
                          View details
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        </summary>
                        <div className="border-t border-slate-200 px-3 py-3">
                          <RouteDetailsForm
                            values={returnRouteValues}
                            fieldErrors={returnRouteFieldErrors}
                            onFieldChange={(event) =>
                              updateRouteField(
                                setReturnRouteValues,
                                setReturnRouteFieldErrors,
                                event.target.name,
                                event.target.value,
                              )
                            }
                            onPointChange={(collectionKey, index, field, value) =>
                              updatePointCollection(
                                setReturnRouteValues,
                                setReturnRouteFieldErrors,
                                collectionKey,
                                index,
                                field,
                                value,
                              )
                            }
                            onAddPoint={(collectionKey) => addPoint(setReturnRouteValues, setReturnRouteFieldErrors, collectionKey)}
                            onRemovePoint={(collectionKey, index) => removePoint(setReturnRouteValues, collectionKey, index)}
                            onStopChange={(index, field, value) =>
                              updateStopCollection(setReturnRouteValues, setReturnRouteFieldErrors, index, field, value)
                            }
                            onAddStop={() => addStop(setReturnRouteValues)}
                            onRemoveStop={(index) => removeStop(setReturnRouteValues, index)}
                            lockEndpoints
                          />
                        </div>
                      </details>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <label className="block text-sm font-semibold text-slate-700">Return Schedule</label>
                    <ModeSwitch
                      value={returnScheduleMode}
                      onChange={handleReturnScheduleModeChange}
                      options={[
                        { value: "existing", label: "Existing" },
                        { value: "new", label: "Create New" },
                      ]}
                    />
                  </div>

                  {returnScheduleMode === "existing" ? (
                    <div className="space-y-3">
                      <SearchField
                        value={returnScheduleSearch}
                        onChange={setReturnScheduleSearch}
                        placeholder="Search return schedule"
                      />
                      <select
                        value={selectedReturnScheduleId}
                        onChange={(event) => {
                          setSelectedReturnScheduleId(event.target.value);
                          clearFieldError("returnSchedule");
                          setError(null);
                        }}
                        disabled={returnRouteMode !== "existing" || !selectedReturnRouteId}
                        className="surface-input disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        <option value="">Select existing return schedule</option>
                        {filteredReturnSchedules.map((schedule) => (
                          <option key={getEntityId(schedule)} value={getEntityId(schedule)}>
                            {getScheduleOptionLabel(schedule, selectedReturnRoute)}
                          </option>
                        ))}
                      </select>
                      <FieldError errors={fieldErrors.returnSchedule} />
                    </div>
                  ) : (
                    <CompactScheduleEditor
                      values={returnScheduleValues}
                      fieldErrors={returnScheduleFieldErrors}
                      onFieldChange={(fieldName, value) => {
                        setIsReturnScheduleCustomized(true);
                        updateScheduleField(
                          setReturnScheduleValues,
                          setReturnScheduleFieldErrors,
                          returnScheduleValues,
                          fieldName,
                          value,
                          returnNextDayChecked,
                        );
                      }}
                      onNextDayToggle={() => {
                        setIsReturnScheduleCustomized(true);
                        toggleNextDay(
                          setReturnScheduleValues,
                          setReturnScheduleFieldErrors,
                          returnScheduleValues,
                          !returnNextDayChecked,
                        );
                      }}
                      nextDayChecked={returnNextDayChecked}
                    />
                  )}
                </div>
              </div>

              {returnScheduleMode === "existing" ? (
                selectedExistingReturnSchedule ? (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <SummaryGrid items={getScheduleSummaryItems(selectedExistingReturnSchedule, selectedReturnRoute)} />
                    <p className="text-xs text-slate-500">
                      {getScheduleOptionLabel(selectedExistingReturnSchedule, selectedReturnRoute)}
                    </p>
                  </div>
                ) : null
              ) : null}
            </div>
          )}
        </Section>

        <Section title="Final Summary" description="Review the trip before saving as draft or publishing it.">
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-black text-slate-900">Going Trip</p>
              <div className="mt-3 grid gap-2 text-sm text-slate-700">
                <p>
                  <span className="font-semibold text-slate-900">Bus:</span> {selectedBus ? getBusLabel(selectedBus) : "Not selected"}
                </p>
                <p>
                  <span className="font-semibold text-slate-900">Route:</span> {goingRouteSummary}
                </p>
                <p>
                  <span className="font-semibold text-slate-900">Time:</span> {goingTimeSummary}
                </p>
              </div>
            </div>

            {returnTripEnabled ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-black text-slate-900">Return Trip</p>
                <div className="mt-3 grid gap-2 text-sm text-slate-700">
                  <p>
                    <span className="font-semibold text-slate-900">Route:</span> {returnRouteSummary}
                  </p>
                  <p>
                    <span className="font-semibold text-slate-900">Time:</span> {returnTimeSummary}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => handleFinalize("draft")}
                disabled={isSubmitting}
                className="secondary-button disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Saving..." : "Save Draft"}
              </button>
              <button
                type="button"
                onClick={() => setIsPublishConfirmOpen(true)}
                disabled={isSubmitting}
                className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
              >
                Publish Trip
              </button>
            </div>
          </div>
        </Section>
      </div>

      <ConfirmModal
        isOpen={isPublishConfirmOpen}
        title="Publish this trip setup?"
        description="This will publish the selected bus, route, and schedule records used in this setup."
        confirmLabel="Publish Trip"
        cancelLabel="Cancel"
        onConfirm={() => handleFinalize("publish")}
        onCancel={() => setIsPublishConfirmOpen(false)}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}

export default TripSetupWizard;
