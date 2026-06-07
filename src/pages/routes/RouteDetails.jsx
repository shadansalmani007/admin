import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  DownloadCloud,
  Pencil,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  deleteEntity,
  getRouteById,
  publishEntity,
  unpublishEntity,
} from "../../api/adminApi";
import ConfirmModal from "../../components/common/ConfirmModal";
import ErrorMessage from "../../components/common/ErrorMessage";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import { formatCurrency, getEntityId, normalizeApiError } from "../../utils/helpers";
import { splitStopsForForm } from "../../utils/routeStops";
import { showToast } from "../../utils/toast";
import { getRouteDisplayName, routeFromResponse } from "./routeUtils";

function DetailCard({ label, value }) {
  const hasValue = value !== undefined && value !== null && value !== "";

  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <div className="mt-2 break-words text-sm font-semibold text-slate-700">
        {hasValue ? value : "N/A"}
      </div>
    </div>
  );
}

function PointList({ title, points, emptyText }) {
  const visiblePoints = Array.isArray(points) ? points.filter((point) => point?.name) : [];

  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{title}</p>
      {visiblePoints.length === 0 ? (
        <p className="mt-2 text-sm font-semibold text-slate-500">{emptyText}</p>
      ) : (
        <div className="mt-3 space-y-3">
          {visiblePoints.map((point) => (
            <div key={point._id || point.name} className="rounded-2xl border border-white bg-white p-3 shadow-sm">
              <p className="text-sm font-bold text-slate-800">{point.name}</p>
              {point.address ? <p className="mt-1 text-xs text-slate-500">{point.address}</p> : null}
              {point.landmark ? (
                <p className="mt-1 text-xs text-slate-500">Landmark: {point.landmark}</p>
              ) : null}
              {point.timeOffsetMinutes !== "" && point.timeOffsetMinutes !== undefined && point.timeOffsetMinutes !== null ? (
                <p className="mt-1 text-xs text-slate-500">
                  Offset: {point.timeOffsetMinutes} min
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StopSection({ title, city, pickupPoints, dropPoints, arrivalTime, departureTime, price }) {
  return (
    <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{title}</p>
          <h2 className="mt-2 text-xl font-extrabold text-slate-900">{city || "N/A"}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {price !== "" && price !== undefined && price !== null ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
              Price {formatCurrency(price)}
            </div>
          ) : null}
          {arrivalTime || departureTime ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">
              {arrivalTime ? `Arrival ${arrivalTime}` : "Arrival N/A"} | {departureTime ? `Departure ${departureTime}` : "Departure N/A"}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <PointList
          title="Pickup Points"
          points={pickupPoints}
          emptyText="No pickup points added."
        />
        <PointList
          title="Drop Points"
          points={dropPoints}
          emptyText="No drop points added."
        />
      </div>
    </div>
  );
}

function RouteDetails() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [route, setRoute] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  async function loadRoute() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await getRouteById(id);
      setRoute(routeFromResponse(response));
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadRoute();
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

  const stopGroups = useMemo(
    () => splitStopsForForm(route?.stops, route?.source, route?.destination),
    [route],
  );

  async function handlePublishToggle() {
    try {
      const response = route?.isPublished
        ? await unpublishEntity("routes", id)
        : await publishEntity("routes", id);
      setNotice(
        response.message ||
          `Route ${route?.isPublished ? "unpublished" : "published"} successfully.`,
      );
      await loadRoute();
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    }
  }

  async function handleDelete() {
    setIsSubmitting(true);

    try {
      const response = await deleteEntity("routes", id);
      navigate("/routes", {
        state: { notice: response.message || "Route deleted successfully." },
      });
    } catch (nextError) {
      setError(normalizeApiError(nextError));
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading route details..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={loadRoute} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/routes"
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {getRouteDisplayName(route)}
          </h1>

        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={route?.status || "active"} />
          <StatusBadge status={route?.isPublished ? "published" : "draft"} />
          <Link
            to={`/routes/${getEntityId(route)}/edit`}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Link>
          <button
            type="button"
            onClick={handlePublishToggle}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            {route?.isPublished ? <DownloadCloud className="h-4 w-4" /> : <UploadCloud className="h-4 w-4" />}
            {route?.isPublished ? "Unpublish" : "Publish"}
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

      <div className="rounded-[28px] border border-slate-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-extrabold text-slate-900">Route Summary</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <DetailCard label="Source" value={route?.source} />
          <DetailCard label="Destination" value={route?.destination} />
          <DetailCard
            label="Distance"
            value={route?.distanceKm ? `${route.distanceKm} km` : "N/A"}
          />
          <DetailCard label="Estimated Duration" value={route?.estimatedDuration} />
        </div>
      </div>

      <StopSection
        title="Source City"
        city={route?.source}
        pickupPoints={stopGroups.sourcePickupPoints}
        dropPoints={[]}
      />

      {stopGroups.intermediateStops.map((stop, index) => (
        <StopSection
          key={stop._id || `intermediate-${index}`}
          title={`Intermediate Stop ${index + 1}`}
          city={stop.city}
          pickupPoints={stop.pickupPoints}
          dropPoints={stop.dropPoints}
          arrivalTime={stop.arrivalTime}
          departureTime={stop.departureTime}
          price={stop.price}
        />
      ))}

      <StopSection
        title="Destination City"
        city={route?.destination}
        pickupPoints={[]}
        dropPoints={stopGroups.destinationDropPoints}
      />

      <ConfirmModal
        isOpen={confirmOpen}
        title="Delete Route?"
        description="This action will remove the selected route permanently."
        confirmLabel="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}

export default RouteDetails;
