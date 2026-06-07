import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  DownloadCloud,
  Eye,
  Pencil,
  Plus,
  RefreshCcw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import EmptyState from "../../components/common/EmptyState";
import ErrorMessage from "../../components/common/ErrorMessage";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import {
  deleteBus,
  getRoutes,
  getSchedules,
  listBuses,
  listSeatLayouts,
  publishBus,
  unpublishBus,
} from "../../api/adminApi";
import { extractCollection, extractPagination, getEntityId, matchesSearch } from "../../utils/helpers";
import { showToast } from "../../utils/toast";
import {
  deriveBusListSummary,
  formatBusType,
  getAmenitiesText,
  getBusSeatLayoutName,
  getSeatLayoutMap,
  getBusWorkflowState,
  normalizeBusApiError,
} from "./busUtils";

function Notice({ message, tone = "emerald" }) {
  if (!message) {
    return null;
  }

  const toneClassMap = {
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
  };

  return (
    <div className={`rounded-[24px] border px-4 py-3 text-sm font-semibold shadow-sm ${toneClassMap[tone]}`}>
      {message}
    </div>
  );
}

function SummaryCard({ label, value, detail, tone }) {
  return (
    <div className="glass-panel p-5">
      <div className={`inline-flex rounded-xl px-3 py-1 text-xs font-black uppercase tracking-[0.18em] ${tone}`}>
        {label}
      </div>
      <p className="mt-4 text-3xl font-black text-slate-900">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{detail}</p>
    </div>
  );
}

function WorkflowBadge({ workflow }) {
  const classMap = {
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-700",
    slate: "border-slate-200 bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] ${
        classMap[workflow.tone] || classMap.indigo
      }`}
    >
      {workflow.label}
    </span>
  );
}

function BusCard({
  bus,
  seatLayoutMap,
  routes,
  schedules,
  onDelete,
  onPublishToggle,
  onPublishBusOnly,
}) {
  const id = getEntityId(bus);
  const workflow = getBusWorkflowState(bus, routes, schedules);

  return (
    <article className="group relative overflow-hidden rounded-[32px] border border-white/70 bg-white/92 p-5 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.42)] backdrop-blur transition hover:-translate-y-1 hover:shadow-[0_30px_80px_-34px_rgba(15,23,42,0.48)]">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 via-indigo-500 to-cyan-400" />
      <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-sky-100/60 blur-3xl transition duration-500 group-hover:scale-125" />

      <div className="relative">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-sky-700">
                Fleet Bus
              </span>
              <WorkflowBadge workflow={workflow} />
            </div>

            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-950">
                {bus.busName || "Unnamed bus"}
              </h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500">
                <span className="font-semibold text-slate-700">{bus.busNumber || "No bus number"}</span>
                <span>{formatBusType(bus.busType)}</span>
                <span>{bus.totalSeats ?? "N/A"} seats</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={bus.isPublished ? "published" : "unpublished"} />
            <StatusBadge status={bus.isActive ? "active" : "inactive"} />
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Seat Layout</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{getBusSeatLayoutName(bus, seatLayoutMap)}</p>
          </div>

          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Amenities</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{getAmenitiesText(bus.amenities) || "Not added"}</p>
          </div>

          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Search Status</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{workflow.label}</p>
          </div>

          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Availability</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{bus.isActive ? "Ready for operations" : "Inactive"}</p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-slate-100 pt-4">
          <Link
            to={`/buses/${id}`}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50"
          >
            <Eye className="h-4 w-4" />
            View
          </Link>

          <Link
            to={`/buses/${id}/edit`}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Link>

          {bus.isPublished ? (
            <button
              type="button"
              onClick={() => onPublishToggle(bus, false)}
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-700 transition hover:-translate-y-0.5 hover:bg-amber-100"
            >
              <DownloadCloud className="h-4 w-4" />
              Unpublish
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onPublishBusOnly(bus)}
                className="inline-flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-700 transition hover:-translate-y-0.5 hover:bg-sky-100"
              >
                <UploadCloud className="h-4 w-4" />
                Publish Bus 
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onDelete(bus)}
            className="inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:-translate-y-0.5 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}

function Buses() {
  const PAGE_SIZE = 200;
  const location = useLocation();
  const navigate = useNavigate();
  const [buses, setBuses] = useState([]);
  const [seatLayouts, setSeatLayouts] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmState, setConfirmState] = useState({ isOpen: false, bus: null });
  const [actionLoading, setActionLoading] = useState(false);
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  const seatLayoutMap = useMemo(() => getSeatLayoutMap(seatLayouts), [seatLayouts]);
  const filteredBuses = useMemo(() => {
    if (!searchTerm) {
      return buses;
    }

    return buses.filter((bus) => {
      const matchesCoreFields = matchesSearch(bus, searchTerm, [
        "busName",
        "busNumber",
        "busType",
        "totalSeats",
        "isActive",
        "isPublished",
      ]);

      if (matchesCoreFields) {
        return true;
      }

      return getBusSeatLayoutName(bus, seatLayoutMap)
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
    });
  }, [buses, searchTerm, seatLayoutMap]);
  const summary = useMemo(() => deriveBusListSummary(buses), [buses]);

  useEffect(() => {
    if (location.state?.notice) {
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    if (!notice) {
      return;
    }

    if (skipInitialNoticeToastRef.current) {
      skipInitialNoticeToastRef.current = false;
      return;
    }

    showToast({
      type: "success",
      title: "Success",
      message: notice,
    });
  }, [notice]);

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

  async function loadPage() {
    setIsLoading(true);
    setError(null);

    try {
      const [busItems, seatLayoutItems, routeItems, scheduleItems] = await Promise.all([
        fetchAllItems(listBuses),
        fetchAllItems(listSeatLayouts),
        fetchAllItems(getRoutes),
        fetchAllItems(getSchedules),
      ]);
      setBuses(busItems);
      setSeatLayouts(seatLayoutItems);
      setRoutes(routeItems);
      setSchedules(scheduleItems);
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadPage();
  }, []);

  async function handleDelete() {
    if (!confirmState.bus) {
      return;
    }

    setActionLoading(true);

    try {
      const response = await deleteBus(getEntityId(confirmState.bus));
      setNotice(response.message || "Bus deleted successfully.");
      setConfirmState({ isOpen: false, bus: null });
      await loadPage();
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePublishToggle(bus, shouldPublish) {
    if (shouldPublish) {
      navigate(`/buses/${getEntityId(bus)}/publish-flow`, {
        state: {
          selectedBusName: bus.busName,
        },
      });
      return;
    }

    try {
      const response = await unpublishBus(getEntityId(bus));
      setNotice(response.message || "Bus unpublished successfully.");
      await loadPage();
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
    }
  }

  async function handlePublishBusOnly(bus) {
    try {
      const response = await publishBus(getEntityId(bus));
      setNotice(response.message || "Bus published successfully.");
      await loadPage();
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
    }
  }

  if (isLoading) {
    return <Loader label="Loading buses..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={loadPage} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel py-5 text-white">
        <div className="absolute -left-10 top-0 h-32 w-32 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-36 w-36 rounded-full bg-indigo-300/20 blur-3xl" />

        <div className="relative flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap gap-3">
              <span className="metric-chip">{summary.total} buses in fleet</span>
              <span className="metric-chip">{summary.active} active now</span>
              <span className="metric-chip">{summary.published} published</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadPage}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
            <Link
              to="/buses/new"
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-slate-950/20 transition hover:-translate-y-0.5"
            >
              <Plus className="h-4 w-4" />
              Register Bus
            </Link>
          </div>
        </div>
      </section>

      <Notice message={notice} />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Total Fleet"
          value={summary.total}
          detail="Total buses returned from the fleet endpoint."
          tone="bg-indigo-50 text-indigo-700"
        />
        <SummaryCard
          label="Active Fleet"
          value={summary.active}
          detail="Buses currently available for operations."
          tone="bg-emerald-50 text-emerald-700"
        />
        <SummaryCard
          label="Published"
          value={summary.published}
          detail="Buses already pushed through the publish chain."
          tone="bg-violet-50 text-violet-700"
        />
      </section>

      <section className="glass-panel p-5">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-sky-700">
              Fleet directory
            </div>
            <h2 className="mt-3 text-xl font-black text-slate-900">Browse current buses</h2>
            <p className="text-sm text-slate-500">Showing {filteredBuses.length} records from the current response.</p>
          </div>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search buses..."
            className="surface-input sm:max-w-xs"
          />
        </div>

        {filteredBuses.length === 0 ? (
          <div className="pt-5">
            <EmptyState
              title="No buses found"
              description="The bus list is currently empty."
              actionLabel="Create Bus"
              action={() => navigate("/buses/new")}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 pt-5">
            {filteredBuses.map((bus) => (
              <BusCard
                key={getEntityId(bus)}
                bus={bus}
                seatLayoutMap={seatLayoutMap}
                routes={routes}
                schedules={schedules}
                onDelete={(currentBus) => setConfirmState({ isOpen: true, bus: currentBus })}
                onPublishToggle={handlePublishToggle}
                onPublishBusOnly={handlePublishBusOnly}
              />
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        isOpen={confirmState.isOpen}
        title="Delete Bus?"
        description="This will permanently remove the selected bus."
        confirmLabel="Delete"
        onCancel={() => setConfirmState({ isOpen: false, bus: null })}
        onConfirm={handleDelete}
        isSubmitting={actionLoading}
      />
    </div>
  );
}

export default Buses;
