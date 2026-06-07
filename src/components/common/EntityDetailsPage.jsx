import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BadgeDollarSign, DownloadCloud, Pencil, Trash2, UploadCloud } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  deleteEntity,
  getEntity,
  publishEntity,
  unpublishEntity,
  updateBookingStatus,
} from "../../api/adminApi";
import { extractEntity, getEntityId, normalizeApiError } from "../../utils/helpers";
import { getDetailRows } from "../../utils/resourceConfigs";
import { showToast } from "../../utils/toast";
import Loader from "./Loader";
import ErrorMessage from "./ErrorMessage";
import ConfirmModal from "./ConfirmModal";
import StatusBadge from "./StatusBadge";

function EntityDetailsPage({ config }) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [entity, setEntity] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusValue, setStatusValue] = useState("");
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));

  const detailRows = useMemo(() => getDetailRows(config, entity), [config, entity]);
  const entityTitle = useMemo(
    () =>
      config.getTitle?.(entity) ||
      entity?.name ||
      entity?.title ||
      entity?.busNumber ||
      entity?.bookingReference ||
      config.singularLabel,
    [config, entity],
  );
  const entityStatus = useMemo(
    () => config.getStatus?.(entity) || entity?.status || "",
    [config, entity],
  );

  async function loadEntity() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await getEntity(config.apiResource, id);
      const currentEntity = extractEntity(response);
      setEntity(currentEntity);
      setStatusValue(currentEntity?.status || "");
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadEntity();
  }, [config.apiResource, id]);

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

  async function handleDelete() {
    setIsSubmitting(true);

    try {
      const response = await deleteEntity(config.apiResource, id);
      navigate(config.routeBase, {
        state: { notice: response.message || `${config.singularLabel} deleted successfully.` },
      });
    } catch (nextError) {
      setError(normalizeApiError(nextError));
      setIsSubmitting(false);
    }
  }

  async function handlePublishToggle() {
    try {
      const response = entity?.isPublished
        ? await unpublishEntity(config.apiResource, id)
        : await publishEntity(config.apiResource, id);
      setNotice(
        response.message ||
          `${config.singularLabel} ${entity?.isPublished ? "unpublished" : "published"} successfully.`,
      );
      await loadEntity();
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    }
  }

  async function handleBookingStatusUpdate(event) {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await updateBookingStatus(id, { status: statusValue });
      setNotice(response.message || "Booking status updated successfully.");
      await loadEntity();
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label={`Loading ${config.singularLabel.toLowerCase()} details...`} />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={loadEntity} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <span className="section-kicker">{config.singularLabel} detail</span>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">{entityTitle}</h1>
            <p className="mt-3 max-w-2xl text-sm text-sky-100/82 sm:text-base">
              A focused view of the selected {config.singularLabel.toLowerCase()} with quick actions and useful metadata in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {entityStatus ? <StatusBadge status={entityStatus} /> : null}
            <Link
              to={config.routeBase}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to={config.routeBase} className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm">
          {config.pluralLabel}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {config.allowEdit ? (
            <Link to={`${config.routeBase}/${getEntityId(entity)}/edit`} className="secondary-button">
              <Pencil className="h-4 w-4" />
              Edit
            </Link>
          ) : null}
          {config.showPricingAction ? (
            <Link
              to={`${config.routeBase}/${getEntityId(entity)}/pricing`}
              className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100"
            >
              <BadgeDollarSign className="h-4 w-4" />
              Update Pricing
            </Link>
          ) : null}
          {config.allowPublish ? (
            <button
              type="button"
              onClick={handlePublishToggle}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-100"
            >
              {entity?.isPublished ? <DownloadCloud className="h-4 w-4" /> : <UploadCloud className="h-4 w-4" />}
              {entity?.isPublished ? "Unpublish" : "Publish"}
            </button>
          ) : null}
          {config.allowDelete ? (
            <button type="button" onClick={() => setConfirmOpen(true)} className="danger-button">
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : null}
        </div>
      </div>

      {notice ? (
        <div className="rounded-[24px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 shadow-sm">
          {notice}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="glass-panel p-6">
          <div className="inline-flex rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-sky-700">
            Details
          </div>
          <h2 className="mt-3 text-xl font-black text-slate-900">Entity snapshot</h2>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {detailRows.map((row) => (
              <div key={row.label} className="subtle-panel p-4">
                <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">{row.label}</p>
                <p className="mt-2 break-words text-sm font-semibold text-slate-700">{row.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          {config.showStatusUpdater ? (
            <form onSubmit={handleBookingStatusUpdate} className="glass-panel p-6">
              <div className="inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-indigo-700">
                Quick action
              </div>
              <h2 className="mt-3 text-xl font-black text-slate-900">Update Booking Status</h2>
              <p className="mt-1 text-sm text-slate-500">
                Use the backend status endpoint to update this booking without leaving the details view.
              </p>
              <label htmlFor="status" className="mt-5 block text-sm font-semibold text-slate-700">
                New Status
              </label>
              <select
                id="status"
                value={statusValue}
                onChange={(event) => setStatusValue(event.target.value)}
                className="surface-input mt-2"
              >
                {config.statusOptions?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={isSubmitting} className="primary-button mt-5 w-full">
                {isSubmitting ? "Updating..." : "Update Status"}
              </button>
            </form>
          ) : null}
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmOpen}
        title={`Delete ${config.singularLabel}?`}
        description={`This action will remove the selected ${config.singularLabel.toLowerCase()} permanently.`}
        confirmLabel="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}

export default EntityDetailsPage;
