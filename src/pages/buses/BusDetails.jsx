import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  DownloadCloud,
  Pencil,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import ConfirmModal from "../../components/common/ConfirmModal";
import ErrorMessage from "../../components/common/ErrorMessage";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import {
  deleteBus,
  getBusById,
  publishBus,
  getRoutes,
  getSchedules,
  listSeatLayouts,
  unpublishBus,
} from "../../api/adminApi";
import { extractCollection, extractPagination, formatDateTime } from "../../utils/helpers";
import { showToast } from "../../utils/toast";
import {
  busFromResponse,
  formatBusType,
  getAmenitiesText,
  getBusSeatLayoutName,
  getBusWorkflowState,
  getSeatLayoutMap,
  normalizeBusApiError,
  seatLayoutsFromResponse,
} from "./busUtils";

function BusDetails() {
  const PAGE_SIZE = 200;
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [bus, setBus] = useState(null);
  const [seatLayouts, setSeatLayouts] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  const seatLayoutMap = useMemo(() => getSeatLayoutMap(seatLayouts), [seatLayouts]);
  const workflow = useMemo(
    () => getBusWorkflowState(bus, routes, schedules),
    [bus, routes, schedules],
  );
  const workflowClassMap = {
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-700",
    slate: "border-slate-200 bg-slate-100 text-slate-600",
  };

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

  async function loadBusDetails() {
    setIsLoading(true);
    setError(null);

    try {
      const [busResponse, seatLayoutsResponse, routeItems, scheduleItems] = await Promise.all([
        getBusById(id),
        listSeatLayouts({ page: 1, limit: PAGE_SIZE, pageSize: PAGE_SIZE }),
        fetchAllItems(getRoutes),
        fetchAllItems(getSchedules),
      ]);
      setBus(busFromResponse(busResponse));
      setSeatLayouts(seatLayoutsFromResponse(seatLayoutsResponse));
      setRoutes(routeItems);
      setSchedules(scheduleItems);
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadBusDetails();
  }, [id]);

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

  async function handlePublishToggle() {
    if (!bus) {
      return;
    }

    if (!bus.isPublished) {
      navigate(`/buses/${id}/publish-flow`);
      return;
    }

    try {
      const response = await unpublishBus(id);
      setNotice(response.message || "Bus unpublished successfully.");
      await loadBusDetails();
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
    }
  }

  async function handlePublishBusOnly() {
    if (!bus) {
      return;
    }

    try {
      const response = await publishBus(id);
      setNotice(response.message || "Bus published successfully.");
      await loadBusDetails();
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
    }
  }

  async function handleDelete() {
    setIsSubmitting(true);

    try {
      const response = await deleteBus(id);
      navigate("/buses", {
        state: { notice: response.message || "Bus deleted successfully." },
      });
    } catch (nextError) {
      setError(normalizeBusApiError(nextError));
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading bus details..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={loadBusDetails} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <span className="section-kicker">Bus detail</span>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">
              {bus?.busName || "Bus Details"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] ${
                workflowClassMap[workflow.tone] || workflowClassMap.indigo
              }`}
            >
              {workflow.label}
            </span>
            <StatusBadge status={bus?.isPublished ? "published" : "unpublished"} />
            <StatusBadge status={bus?.isActive ? "active" : "inactive"} />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to="/buses" className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <Link to={`/buses/${id}/edit`} className="secondary-button">
          <Pencil className="h-4 w-4" />
          Edit
        </Link>
        <button type="button" onClick={() => setConfirmOpen(true)} className="danger-button">
          <Trash2 className="h-4 w-4" />
          Delete
        </button>
        {!bus?.isPublished ? (
          <button type="button" onClick={handlePublishBusOnly} className="secondary-button">
            <UploadCloud className="h-4 w-4" />
            Publish Bus
          </button>
        ) : null}
      </div>

      {notice ? (
        <div className="rounded-[24px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 shadow-sm">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="glass-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-sky-700">
                Fleet snapshot
              </div>
              <h2 className="mt-3 text-xl font-black text-slate-900">Bus details</h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {!bus?.isPublished ? (
                <button
                  type="button"
                  onClick={handlePublishBusOnly}
                  className="inline-flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-700 transition hover:bg-sky-100"
                >
                  <UploadCloud className="h-4 w-4" />
                  Publish Bus 
                </button>
              ) : null}
              {bus?.isPublished ? (
                <button
                  type="button"
                  onClick={handlePublishToggle}
                  className="inline-flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700 transition hover:bg-amber-100"
                >
                  <DownloadCloud className="h-4 w-4" />
                  Unpublish
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Bus Name</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{bus?.busName || "N/A"}</p>
            </div>
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Bus Number</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{bus?.busNumber || "N/A"}</p>
            </div>
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Bus Type</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{formatBusType(bus?.busType)}</p>
            </div>
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Total Seats</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{bus?.totalSeats ?? "N/A"}</p>
            </div>
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Seat Layout</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{getBusSeatLayoutName(bus, seatLayoutMap)}</p>
            </div>
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Amenities</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{getAmenitiesText(bus?.amenities) || "No amenities listed"}</p>
            </div>
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Bus Status</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{workflow.label}</p>
            </div>
            <div className="subtle-panel p-4">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Created</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{formatDateTime(bus?.createdAt)}</p>
            </div>
            <div className="subtle-panel p-4 md:col-span-2">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Updated</p>
              <p className="mt-2 text-sm font-semibold text-slate-700">{formatDateTime(bus?.updatedAt)}</p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass-panel p-6">
            <div className="space-y-3">
              {!bus?.isPublished ? (
                <button
                  type="button"
                  onClick={handlePublishBusOnly}
                  className="w-full rounded-2xl border border-sky-200 bg-sky-50 px-5 py-3 text-sm font-bold text-sky-700 transition hover:bg-sky-100"
                >
                  Publish Bus 
                </button>
              ) : null}
              {bus?.isPublished ? (
                <button
                  type="button"
                  onClick={handlePublishToggle}
                  className="w-full rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm font-bold text-amber-700 transition hover:bg-amber-100"
                >
                  Unpublish Bus
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmOpen}
        title="Delete Bus?"
        description="This action will permanently remove the selected bus."
        confirmLabel="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}

export default BusDetails;
