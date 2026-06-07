import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BadgeDollarSign, DownloadCloud, Eye, Pencil, Plus, RefreshCcw, Trash2, UploadCloud } from "lucide-react";
import {
  deleteEntity,
  listEntities,
  publishEntity,
  unpublishEntity,
} from "../../api/adminApi";
import {
  extractCollection,
  extractPagination,
  getEntityId,
  matchesSearch,
  normalizeApiError,
} from "../../utils/helpers";
import { showToast } from "../../utils/toast";
import Loader from "./Loader";
import ErrorMessage from "./ErrorMessage";
import EmptyState from "./EmptyState";
import ConfirmModal from "./ConfirmModal";
import StatusBadge from "./StatusBadge";

const PAGE_SIZE = 100;

function Notice({ message, tone = "emerald" }) {
  if (!message) {
    return null;
  }

  const tones = {
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
  };

  return (
    <div className={`rounded-[24px] border px-4 py-3 text-sm font-semibold shadow-sm ${tones[tone]}`}>
      {message}
    </div>
  );
}

function SummaryCards({ config, items }) {
  if (!config.summaryCards?.length) {
    return null;
  }

  const toneMap = {
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    indigo: "bg-indigo-50 text-indigo-700",
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {config.summaryCards.map((card) => (
        <div key={card.label} className="glass-panel p-5">
          <div className={`inline-flex rounded-xl px-3 py-1 text-xs font-black uppercase tracking-[0.18em] ${toneMap[card.tone] || toneMap.indigo}`}>
            {card.label}
          </div>
          <p className="mt-4 text-3xl font-black text-slate-900">{card.value(items)}</p>
          <p className="mt-1 text-sm text-slate-500">Live count based on the current API response.</p>
        </div>
      ))}
    </div>
  );
}

function ActionButtons({ config, id, item, onDelete, onPublishToggle, align = "end" }) {
  const justifyClass = align === "start" ? "justify-start" : "justify-end";

  return (
    <div className={`flex flex-wrap ${justifyClass} gap-x-[1.625rem] gap-y-2`}>
      <Link
        to={`${config.routeBase}/${id}`}
        className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:bg-slate-50"
      >
        <Eye className="h-3.5 w-3.5" />
        View
      </Link>

      {config.allowEdit ? (
        <Link
          to={`${config.routeBase}/${id}/edit`}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:bg-slate-50"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Link>
      ) : null}

      {config.showPricingAction ? (
        <Link
          to={`${config.routeBase}/${id}/pricing`}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100"
        >
          <BadgeDollarSign className="h-3.5 w-3.5" />
          Pricing
        </Link>
      ) : null}

      {config.allowPublish ? (
        <button
          type="button"
          onClick={() => onPublishToggle(item, !item.isPublished)}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-100"
        >
          {item.isPublished ? <DownloadCloud className="h-3.5 w-3.5" /> : <UploadCloud className="h-3.5 w-3.5" />}
          {item.isPublished ? "Unpublish" : "Publish"}
        </button>
      ) : null}

      {config.allowDelete ? (
        <button
          type="button"
          onClick={() => onDelete(item)}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 transition hover:-translate-y-0.5 hover:bg-rose-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      ) : null}
    </div>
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

function EntityListPage({ config }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [confirmState, setConfirmState] = useState({ isOpen: false, item: null });
  const [actionLoading, setActionLoading] = useState(false);
  const skipInitialNoticeToastRef = useRef(Boolean(location.state?.notice));
  const showActionsBelow = config.actionsLayout === "below";

  const filteredItems = useMemo(
    () => items.filter((item) => matchesSearch(item, searchTerm, config.searchFields)),
    [config.searchFields, items, searchTerm],
  );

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
      setNotice(response.message || `${config.singularLabel} deleted successfully.`);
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

      setNotice(
        response.message ||
          `${config.singularLabel} ${shouldPublish ? "published" : "unpublished"} successfully.`,
      );
      await fetchItems();
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    }
  }

  if (isLoading) {
    return <Loader label={`Loading ${config.pluralLabel.toLowerCase()}...`} />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} action={fetchItems} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-28 w-28 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            {config.heroKicker === null ? null : (
              <span className="section-kicker">{config.heroKicker || `${config.pluralLabel} Workspace`}</span>
            )}
            <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">
              {config.pluralLabel}
            </h1>
            {config.headerDescription === null ? null : (
              <p className="mt-3 max-w-2xl text-sm text-sky-100/82 sm:text-base">
                {config.headerDescription ||
                  `Manage ${config.pluralLabel.toLowerCase()} with a cleaner control surface designed for quick daily admin work.`}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <span className="metric-chip">{items.length} total records</span>
              <span className="metric-chip">{filteredItems.length} visible now</span>
              <span className="metric-chip">{searchTerm ? "Search active" : "Full directory"}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 xl:justify-end">
            {config.headerActions?.map((action) => (
              <Link
                key={action.label}
                to={action.to}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  action.variant === "primary"
                    ? "bg-white text-slate-950 shadow-lg shadow-slate-950/20 hover:-translate-y-0.5"
                    : "border border-white/20 bg-white/10 text-white backdrop-blur hover:bg-white/15"
                }`}
              >
                <Plus className="h-4 w-4" />
                {action.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={fetchItems}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
            {config.allowCreate ? (
              <Link
                to={`${config.routeBase}/new`}
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-slate-950/20 transition hover:-translate-y-0.5"
              >
                <Plus className="h-4 w-4" />
                {config.primaryActionLabel || `Add ${config.singularLabel}`}
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <Notice message={notice} />
      <SummaryCards config={config} items={items} />

      <div className="glass-panel p-5">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-sky-700">
              Directory
            </div>
            <h2 className="mt-3 text-xl font-black text-slate-900">Browse current records</h2>
            <p className="text-sm text-slate-500">Showing {filteredItems.length} records from the current response.</p>
          </div>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder={`Search ${config.pluralLabel.toLowerCase()}...`}
            className="surface-input sm:max-w-xs"
          />
        </div>

        {filteredItems.length === 0 ? (
          <div className="pt-5">
            <EmptyState
              title={`No ${config.pluralLabel.toLowerCase()} found`}
              description={`The API returned an empty list for ${config.pluralLabel.toLowerCase()}.`}
              action={config.allowCreate ? () => navigate(`${config.routeBase}/new`) : undefined}
              actionLabel={config.allowCreate ? `Create ${config.singularLabel}` : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto pt-5">
            <table className="surface-table min-w-full">
              <thead>
                <tr>
                  {config.columns.map((column) => (
                    <th key={column.label}>{column.label}</th>
                  ))}
                  {showActionsBelow ? null : <th className="text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const id = getEntityId(item);

                  return (
                    <Fragment key={id}>
                      <tr>
                        {config.columns.map((column) => (
                          <td key={column.label}>
                            {column.type === "status" ? (
                              <StatusBadge status={item[column.key]} />
                            ) : (
                              column.render(item)
                            )}
                          </td>
                        ))}
                        {showActionsBelow ? null : (
                          <td>
                            <ActionButtons
                              config={config}
                              id={id}
                              item={item}
                              onDelete={(currentItem) => setConfirmState({ isOpen: true, item: currentItem })}
                              onPublishToggle={handlePublishToggle}
                            />
                          </td>
                        )}
                      </tr>
                      {showActionsBelow ? (
                        <tr className="bg-transparent shadow-none hover:translate-y-0 hover:shadow-none">
                          <td
                            colSpan={config.columns.length}
                            className="rounded-[22px] border border-slate-100 bg-slate-50/70 px-4 pb-4 pt-0"
                          >
                            <ActionButtons
                              config={config}
                              id={id}
                              item={item}
                              align="start"
                              onDelete={(currentItem) => setConfirmState({ isOpen: true, item: currentItem })}
                              onPublishToggle={handlePublishToggle}
                            />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={confirmState.isOpen}
        title={`Delete ${config.singularLabel}?`}
        description={`This will permanently remove the selected ${config.singularLabel.toLowerCase()}.`}
        confirmLabel="Delete"
        onCancel={() => setConfirmState({ isOpen: false, item: null })}
        onConfirm={handleDelete}
        isSubmitting={actionLoading}
      />
    </div>
  );
}

export default EntityListPage;
