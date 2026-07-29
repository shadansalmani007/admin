import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeDollarSign,
  Bus,
  CalendarDays,
  Clock3,
  DownloadCloud,
  Eye,
  Pencil,
  Plus,
  RefreshCcw,
  Route,
  Search,
  SignalHigh,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  deleteEntity,
  listEntities,
  publishEntity,
  unpublishEntity,
} from "../../api/adminApi";
import ConfirmModal from "../../components/common/ConfirmModal";
import EmptyState from "../../components/common/EmptyState";
import ErrorMessage from "../../components/common/ErrorMessage";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import {
  extractCollection,
  extractPagination,
  formatCurrency,
  formatDate,
  getEntityId,
  normalizeApiError,
} from "../../utils/helpers";
import { getResourceConfig } from "../../utils/resourceConfigs";
import { showToast } from "../../utils/toast";

const PAGE_SIZE = 100;

function Notice({ message }) {
  if (!message) {
    return null;
  }

  return (
    <div className="rounded-[24px] border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-semibold text-emerald-700 shadow-sm">
      {message}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accentClass }) {
  return (
    <div className="relative overflow-hidden rounded-[24px] border border-white/70 bg-white/88 p-4 shadow-[0_14px_40px_-26px_rgba(15,23,42,0.35)] backdrop-blur">
      <div className={`absolute inset-x-0 top-0 h-1.5 ${accentClass}`} />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-slate-400">{label}</p>
          <p className="mt-3 text-2xl font-black tracking-tight text-slate-900">{value}</p>
        </div>
        <div className="rounded-xl bg-slate-100 p-2.5 text-slate-700">
          <Icon className="h-4.5 w-4.5" />
        </div>
      </div>
    </div>
  );
}

function FilterChip({ label, value }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-900">{value}</span>
    </div>
  );
}

function ScheduleActionButtons({ config, id, item, onDelete, onPublishToggle }) {
  return (
    <div className="flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-slate-100 pt-4">
      <StatusBadge status={item?.status || "scheduled"} />

      <Link
        to={`${config.routeBase}/${id}`}
        className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50"
      >
        <Eye className="h-4 w-4" />
        View
      </Link>

      <Link
        to={`${config.routeBase}/${id}/edit`}
        className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50"
      >
        <Pencil className="h-4 w-4" />
        Edit
      </Link>

      <Link
        to={`${config.routeBase}/${id}/pricing`}
        className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100"
      >
        <BadgeDollarSign className="h-4 w-4" />
        Pricing
      </Link>

      <button
        type="button"
        onClick={() => onPublishToggle(item, !item.isPublished)}
        className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-100"
      >
        {item.isPublished ? <DownloadCloud className="h-4 w-4" /> : <UploadCloud className="h-4 w-4" />}
        {item.isPublished ? "Unpublish" : "Publish"}
      </button>

      <button
        type="button"
        onClick={() => onDelete(item)}
        className="inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:-translate-y-0.5 hover:bg-rose-100"
      >
        <Trash2 className="h-4 w-4" />
        Delete
      </button>
    </div>
  );
}

function getScheduleBus(item) {
  return item?.bus || item?.busId || {};
}

function getScheduleRoute(item) {
  return item?.route || item?.routeId || {};
}

function getRouteLabel(item) {
  const route = getScheduleRoute(item);
  return `${route.source || "Unknown source"} to ${route.destination || "Unknown destination"}`;
}

function matchesScheduleSearch(item, query) {
  const normalizedQuery = String(query || "").trim().toLowerCase();

  if (!normalizedQuery) {
    return true;
  }

  const route = getScheduleRoute(item);
  const bus = getScheduleBus(item);
  const haystack = [
    route?.source,
    route?.destination,
    getRouteLabel(item),
    bus?.busName,
    bus?.busNumber,
    bus?.busType,
    item?.departureDate,
    item?.arrivalDate,
    item?.departureTime,
    item?.arrivalTime,
    item?.status,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(normalizedQuery);
}

function getSeatMetrics(item) {
  const bus = getScheduleBus(item);
  const totalSeats = Number(item?.totalSeats ?? bus?.totalSeats);
  const availableSeats = Number(item?.availableSeats);

  if (!Number.isFinite(totalSeats) || !Number.isFinite(availableSeats) || totalSeats <= 0) {
    return {
      totalSeats: null,
      availableSeats: null,
      bookedSeats: null,
      fillRate: null,
    };
  }

  const safeAvailableSeats = Math.max(0, availableSeats);
  const bookedSeats = Math.max(0, totalSeats - safeAvailableSeats);
  const fillRate = Math.min(100, Math.round((bookedSeats / totalSeats) * 100));

  return {
    totalSeats,
    availableSeats: safeAvailableSeats,
    bookedSeats,
    fillRate,
  };
}

function ScheduleCard({ config, item, onDelete, onPublishToggle }) {
  const id = getEntityId(item);
  const bus = getScheduleBus(item);
  const route = getScheduleRoute(item);
  const seats = getSeatMetrics(item);
  const fare = item?.baseFare ?? item?.basePrice ?? item?.price ?? 0;
  const publishedClass = item?.isPublished
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <article className="group relative overflow-hidden rounded-[32px] border border-white/70 bg-white/92 p-5 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.42)] backdrop-blur transition hover:-translate-y-1 hover:shadow-[0_30px_80px_-34px_rgba(15,23,42,0.48)]">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 via-indigo-500 to-cyan-400" />
      <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-sky-100/60 blur-3xl transition duration-500 group-hover:scale-125" />

      <div className="relative">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-sky-700">
                <Route className="h-3.5 w-3.5" />
                Route
              </span>
              <span className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-bold ${publishedClass}`}>
                {item?.isPublished ? "Published" : "Draft"}
              </span>
            </div>

            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-950">{getRouteLabel(item)}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500">
                <span className="inline-flex items-center gap-2">
                  <Bus className="h-4 w-4 text-slate-400" />
                  {bus?.busName || "Unnamed bus"}
                </span>
                <span className="inline-flex items-center gap-2">
                  <SignalHigh className="h-4 w-4 text-slate-400" />
                  {bus?.busNumber || "No bus number"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Fare</p>
              <p className="mt-1 text-lg font-black text-slate-900">{formatCurrency(fare)}</p>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_auto_1fr]">
          <div className="rounded-[24px] border border-slate-200 bg-slate-50/85 p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400">Departure</p>
            <p className="mt-3 text-xl font-black text-slate-900">{item?.departureTime || "TBD"}</p>
            <p className="mt-1 inline-flex items-center gap-2 text-sm text-slate-500">
              <CalendarDays className="h-4 w-4 text-slate-400" />
              {formatDate(item?.departureDate || item?.date)}
            </p>
          </div>

          <div className="hidden items-center justify-center xl:flex">
            <div className="inline-flex items-center gap-3 rounded-full bg-slate-950 px-4 py-3 text-sm font-semibold text-white shadow-lg">
              <Clock3 className="h-4 w-4" />
              Ride Window
              <ArrowRight className="h-4 w-4" />
            </div>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-slate-50/85 p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-slate-400">Arrival</p>
            <p className="mt-3 text-xl font-black text-slate-900">{item?.arrivalTime || "TBD"}</p>
            <p className="mt-1 inline-flex items-center gap-2 text-sm text-slate-500">
              <CalendarDays className="h-4 w-4 text-slate-400" />
              {formatDate(item?.arrivalDate)}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Seats Open</p>
            <p className="mt-2 text-lg font-black text-slate-900">
              {seats.availableSeats ?? "N/A"}
              {seats.totalSeats ? <span className="text-sm font-semibold text-slate-400"> / {seats.totalSeats}</span> : null}
            </p>
          </div>

          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Booked</p>
            <p className="mt-2 text-lg font-black text-slate-900">{seats.bookedSeats ?? "N/A"}</p>
          </div>

          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Fill Rate</p>
            <p className="mt-2 text-lg font-black text-slate-900">{seats.fillRate !== null ? `${seats.fillRate}%` : "N/A"}</p>
          </div>

          <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">Bus Type</p>
            <p className="mt-2 text-lg font-black text-slate-900">{bus?.busType || "N/A"}</p>
          </div>
        </div>

        <div className="mt-5">
          <ScheduleActionButtons
            config={config}
            id={id}
            item={item}
            onDelete={onDelete}
            onPublishToggle={onPublishToggle}
          />
        </div>
      </div>
    </article>
  );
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

function Schedules() {
  const config = getResourceConfig("schedules");
  const location = useLocation();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [confirmState, setConfirmState] = useState({ isOpen: false, item: null });
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  const filteredItems = useMemo(
    () => items.filter((item) => matchesScheduleSearch(item, searchQuery)),
    [items, searchQuery],
  );

  const stats = useMemo(() => {
    const publishedCount = items.filter((item) => item?.isPublished).length;
    const routeCount = new Set(
      items.map((item) => {
        const route = getScheduleRoute(item);
        return `${route?.source || "unknown"}-${route?.destination || "unknown"}`;
      }),
    ).size;

    const fares = items
      .map((item) => Number(item?.baseFare ?? item?.basePrice ?? item?.price))
      .filter((value) => Number.isFinite(value) && value > 0);

    const averageFare = fares.length > 0 ? fares.reduce((sum, value) => sum + value, 0) / fares.length : 0;
    const openSeats = items.reduce((sum, item) => {
      const value = Number(item?.availableSeats);
      return Number.isFinite(value) ? sum + value : sum;
    }, 0);

    return {
      total: items.length,
      published: publishedCount,
      routes: routeCount,
      openSeats,
      averageFare,
      drafts: items.length - publishedCount,
    };
  }, [items]);

  async function fetchItems() {
    setIsLoading(true);
    setError(null);

    try {
      const allItems = await fetchAllItems((params) => listEntities(config.apiResource, params));
      setItems(allItems);
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchItems();
  }, [config.apiResource]);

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

  useEffect(() => {
    if (location.state?.notice) {
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  async function handleDelete() {
    if (!confirmState.item) {
      return;
    }

    setActionLoading(true);

    try {
      const id = getEntityId(confirmState.item);
      const response = await deleteEntity(config.apiResource, id);
      setNotice(response.message || "Schedule deleted successfully.");
      setConfirmState({ isOpen: false, item: null });
      await fetchItems();
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePublishToggle(item, shouldPublish) {
    try {
      const id = getEntityId(item);
      const response = shouldPublish
        ? await publishEntity(config.apiResource, id)
        : await unpublishEntity(config.apiResource, id);

      setNotice(response.message || `Schedule ${shouldPublish ? "published" : "unpublished"} successfully.`);
      await fetchItems();
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    }
  }

  if (isLoading) {
    return <Loader label="Loading schedules control center..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={fetchItems} />;
  }

  return (
    <div className="space-y-6 page-enter">
      <section className="relative overflow-hidden rounded-[36px] border border-slate-200/70 bg-[linear-gradient(135deg,#020617_0%,#0f172a_35%,#1d4ed8_100%)] px-6 py-7 text-white shadow-[0_28px_80px_-36px_rgba(15,23,42,0.85)] sm:px-8">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-28 w-28 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.28em] text-sky-100 backdrop-blur">
              Schedules Control Center
            </span>
            <div className="mt-5 flex flex-wrap gap-3">
              <FilterChip label="Live schedules" value={stats.total} />
              <FilterChip label="Published" value={stats.published} />
              <FilterChip label="Routes covered" value={stats.routes} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={fetchItems}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
            <Link
              to="/schedules/new"
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-slate-950/20 transition hover:-translate-y-0.5"
            >
              <Plus className="h-4 w-4" />
              Add Schedule
            </Link>
          </div>
        </div>
      </section>

      <Notice message={notice} />

      <section className="rounded-[32px] border border-white/70 bg-white/88 p-5 shadow-[0_16px_60px_-30px_rgba(15,23,42,0.25)] backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-slate-400">Search schedules</p>
            <h2 className="mt-2 text-xl font-black tracking-tight text-slate-950">Find route, city, or bus quickly</h2>
            <p className="mt-1 text-sm text-slate-500">
              Search by source, destination, bus name, bus number, status, or time. Example: `patiala`
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <FilterChip label="Showing" value={`${filteredItems.length} of ${items.length}`} />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label className="relative block flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search schedules like Patiala, Delhi, BUS-102..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Clear Search
            </button>
          ) : null}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={CalendarDays}
          label="Total Schedules"
          value={stats.total}
          accentClass="bg-gradient-to-r from-sky-500 to-cyan-400"
        />
        <StatCard
          icon={SignalHigh}
          label="Published"
          value={stats.published}
          accentClass="bg-gradient-to-r from-emerald-500 to-lime-400"
        />
        <StatCard
          icon={Bus}
          label="Open Seats"
          value={stats.openSeats}
          accentClass="bg-gradient-to-r from-amber-500 to-orange-400"
        />
        <StatCard
          icon={BadgeDollarSign}
          label="Average Fare"
          value={formatCurrency(stats.averageFare)}
          accentClass="bg-gradient-to-r from-indigo-500 to-fuchsia-500"
        />
      </section>

      {filteredItems.length === 0 ? (
        <div className="rounded-[32px] border border-white/70 bg-white/85 p-5 shadow-[0_16px_60px_-30px_rgba(15,23,42,0.25)]">
          <EmptyState
            title="No schedules found"
            description="Try a different search or create a new schedule to populate this workspace."
            action={() => navigate("/schedules/new")}
            actionLabel="Create Schedule"
          />
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-5">
          {filteredItems.map((item) => (
            <ScheduleCard
              key={getEntityId(item)}
              config={config}
              item={item}
              onDelete={(currentItem) => setConfirmState({ isOpen: true, item: currentItem })}
              onPublishToggle={handlePublishToggle}
            />
          ))}
        </section>
      )}

      <ConfirmModal
        isOpen={confirmState.isOpen}
        title="Delete Schedule?"
        description="This will permanently remove the selected schedule."
        confirmLabel="Delete"
        onCancel={() => setConfirmState({ isOpen: false, item: null })}
        onConfirm={handleDelete}
        isSubmitting={actionLoading}
      />
    </div>
  );
}

export default Schedules;
