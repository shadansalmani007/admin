import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BadgeDollarSign,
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
  deleteEntity,
  getScheduleById,
  publishSchedule,
  unpublishSchedule,
} from "../../api/adminApi";
import {
  extractEntity,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatLabel,
  getEntityId,
  normalizeApiError,
} from "../../utils/helpers";
import { showToast } from "../../utils/toast";

function DetailCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-700">{value || "N/A"}</p>
    </div>
  );
}

function getSeatLayout(schedule) {
  const bus = schedule?.bus || schedule?.busId;

  if (!bus) {
    return null;
  }

  if (typeof bus.seatLayout === "object") {
    return bus.seatLayout;
  }

  if (typeof bus.seatLayoutId === "object") {
    return bus.seatLayoutId;
  }

  return null;
}

function ScheduleDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [schedule, setSchedule] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  const bus = useMemo(() => schedule?.bus || schedule?.busId || null, [schedule]);
  const route = useMemo(() => schedule?.route || schedule?.routeId || null, [schedule]);
  const seatLayout = useMemo(() => getSeatLayout(schedule), [schedule]);

  async function loadSchedule() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await getScheduleById(id);
      setSchedule(extractEntity(response));
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadSchedule();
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
    try {
      const response = schedule?.isPublished
        ? await unpublishSchedule(id)
        : await publishSchedule(id);
      setNotice(
        response.message ||
          `Schedule ${schedule?.isPublished ? "unpublished" : "published"} successfully.`,
      );
      await loadSchedule();
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    }
  }

  async function handleDelete() {
    setIsSubmitting(true);

    try {
      const response = await deleteEntity("schedules", id);
      navigate("/schedules", {
        state: { notice: response.message || "Schedule deleted successfully." },
      });
    } catch (nextError) {
      setError(normalizeApiError(nextError));
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading schedule details..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={loadSchedule} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/schedules"
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          {schedule?.status ? <StatusBadge status={schedule.status} /> : null}
          <Link
            to={`/schedules/${id}/edit`}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Link>
          <Link
            to={`/schedules/${id}/pricing`}
            className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <BadgeDollarSign className="h-4 w-4" />
            Update Pricing
          </Link>
          <button
            type="button"
            onClick={handlePublishToggle}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            {schedule?.isPublished ? <DownloadCloud className="h-4 w-4" /> : <UploadCloud className="h-4 w-4" />}
            {schedule?.isPublished ? "Unpublish" : "Publish"}
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {notice ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Selected Bus</h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <DetailCard label="Bus Name" value={bus?.busName} />
              <DetailCard label="Bus Number" value={bus?.busNumber} />
              <DetailCard label="Bus Type" value={formatLabel(bus?.busType || "")} />
              <DetailCard label="Bus Status" value={bus?.status ? formatLabel(bus.status) : "N/A"} />
              <DetailCard label="Published" value={bus?.isPublished ? "Yes" : "No"} />
              <DetailCard label="Seat Layout" value={seatLayout?.name || seatLayout?.code || seatLayout?.layoutType || "Not assigned"} />
              <DetailCard label="Bus Seats" value={bus?.totalSeats} />
              <DetailCard label="Amenities" value={Array.isArray(bus?.amenities) ? bus.amenities.join(", ") : bus?.amenities} />
            </div>
          </div>

          <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Selected Route</h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <DetailCard label="Source" value={route?.source} />
              <DetailCard label="Destination" value={route?.destination} />
              <DetailCard label="Distance" value={route?.distanceKm ? `${route.distanceKm} km` : "N/A"} />
              <DetailCard label="Estimated Duration" value={route?.estimatedDuration} />
              <DetailCard label="Route Status" value={route?.status ? formatLabel(route.status) : "N/A"} />
              <DetailCard label="Published" value={route?.isPublished ? "Yes" : "No"} />
              <DetailCard label="Stops" value={route?.stops?.length ? `${route.stops.length} stop${route.stops.length === 1 ? "" : "s"}` : "No stops"} />
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">Schedule</h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <DetailCard label="Departure Date" value={formatDate(schedule?.departureDate)} />
              <DetailCard label="Departure Time" value={schedule?.departureTime} />
              <DetailCard label="Arrival Date" value={formatDate(schedule?.arrivalDate)} />
              <DetailCard label="Arrival Time" value={schedule?.arrivalTime} />
              <DetailCard label="Base Fare" value={formatCurrency(schedule?.baseFare ?? schedule?.basePrice ?? 0)} />
              <DetailCard label="Total Seats" value={schedule?.totalSeats ?? bus?.totalSeats} />
              <DetailCard label="Available Seats" value={schedule?.availableSeats} />
              <DetailCard label="Published" value={schedule?.isPublished ? "Yes" : "No"} />
              <DetailCard label="Created" value={formatDateTime(schedule?.createdAt)} />
              <DetailCard label="Updated" value={formatDateTime(schedule?.updatedAt)} />
            </div>
          </div>

        </div>
      </div>

      <ConfirmModal
        isOpen={confirmOpen}
        title="Delete Schedule?"
        description="This action will remove the selected schedule from active records."
        confirmLabel="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}

export default ScheduleDetails;
