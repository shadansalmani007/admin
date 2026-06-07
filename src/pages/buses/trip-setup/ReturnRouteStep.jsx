import { useEffect, useMemo, useState } from "react";
import EmptyState from "./EmptyState";
import RouteCard from "./RouteCard";
import RouteDetailsForm from "./RouteDetailsForm";
import { getRouteLabel } from "./tripSetupUtils";

function ModeCard({ title, description, isActive, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[28px] border p-5 text-left transition ${
        isActive
          ? "border-indigo-300 bg-indigo-50 shadow-sm"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <h3 className="text-base font-black text-slate-950">{title}</h3>
      <p className="mt-2 text-sm text-slate-500">{description}</p>
    </button>
  );
}

function ReturnRouteStep({
  mainRoutePreview,
  returnRouteMode,
  onModeChange,
  reverseRoutePreview,
  matchingReturnRoutes = [],
  selectedReturnRouteId,
  onSelectExistingRoute,
  returnRouteSearch,
  onReturnRouteSearchChange,
  filteredReturnRoutes = [],
  returnRouteValues,
  returnRouteFieldErrors,
  onReturnRouteFieldChange,
  onReturnRoutePointChange,
  onAddReturnRoutePoint,
  onRemoveReturnRoutePoint,
  onReturnRouteStopChange,
  onAddReturnRouteStop,
  onRemoveReturnRouteStop,
  duplicateReturnRoute,
  onUseRecommendedRoute,
}) {
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const recommendedRoute = useMemo(
    () =>
      matchingReturnRoutes.find((route) => String(route._id || route.id) === String(selectedReturnRouteId)) ||
      matchingReturnRoutes[0] ||
      null,
    [matchingReturnRoutes, selectedReturnRouteId],
  );
  const isUsingRecommendedFlow = returnRouteMode === "auto" || returnRouteMode === "existing";

  useEffect(() => {
    if (returnRouteMode === "manual") {
      setShowAdvancedOptions(true);
    }
  }, [returnRouteMode]);

  return (
    <div className="glass-panel p-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-black text-slate-950">Step 3: Set up the return route</h2>
        <p className="mt-2 text-sm text-slate-500">
          Main route: {getRouteLabel(mainRoutePreview)}. We already prepared the reverse direction for the return trip.
        </p>
      </div>

      {isUsingRecommendedFlow && !showAdvancedOptions ? (
        <div className="mt-6 rounded-[28px] border border-emerald-200 bg-emerald-50 p-5">
          {matchingReturnRoutes.length > 0 ? (
            <>
              <h3 className="text-sm font-black uppercase tracking-[0.18em] text-emerald-700">Recommended return route found</h3>
              <p className="mt-2 text-sm text-emerald-800">
                We found the reverse route already, so the easiest option is to reuse it and continue.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-4">
                {(recommendedRoute ? [recommendedRoute] : matchingReturnRoutes.slice(0, 1)).map((route) => (
                  <RouteCard
                    key={route._id || route.id}
                    route={route}
                    isSelected={String(route._id || route.id) === String(selectedReturnRouteId)}
                    onSelect={() => onSelectExistingRoute(route)}
                    actionLabel="Keep this return route"
                  />
                ))}
              </div>
              {matchingReturnRoutes.length > 1 ? (
                <p className="mt-3 text-xs text-emerald-700">
                  {matchingReturnRoutes.length - 1} more matching return route
                  {matchingReturnRoutes.length - 1 === 1 ? "" : "s"} available if you want to compare them.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <h3 className="text-sm font-black uppercase tracking-[0.18em] text-emerald-700">Return route ready to create</h3>
              <p className="mt-2 text-sm text-emerald-800">
                No reverse route exists yet. We will create it automatically with the same cities, stops, distance, and duration.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="subtle-panel p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Going route</p>
                  <p className="mt-2 text-sm font-semibold text-slate-700">{getRouteLabel(mainRoutePreview)}</p>
                </div>
                <div className="subtle-panel p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Return route to create</p>
                  <p className="mt-2 text-sm font-semibold text-slate-700">{getRouteLabel(reverseRoutePreview)}</p>
                </div>
              </div>
            </>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => setShowAdvancedOptions(true)} className="secondary-button">
              Change return route
            </button>
          </div>
        </div>
      ) : null}

      {showAdvancedOptions ? (
        <div className="mt-6 space-y-5 rounded-[28px] border border-slate-200 bg-slate-50/70 p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-base font-black text-slate-950">Need something different?</h3>
              <p className="mt-1 text-sm text-slate-500">
                Most teams can keep the recommended return route. Only change this when the return path is actually different.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  onUseRecommendedRoute();
                  setShowAdvancedOptions(false);
                }}
                className="secondary-button"
              >
                Use recommended route
              </button>
              <button type="button" onClick={() => setShowAdvancedOptions(false)} className="secondary-button">
                Hide advanced options
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <ModeCard
              title="Auto-create reverse route"
              description="Best when the return route is simply the opposite direction."
              isActive={returnRouteMode === "auto"}
              onClick={() => onModeChange("auto")}
            />
            <ModeCard
              title="Select existing return route"
              description="Use this if the reverse route is already available."
              isActive={returnRouteMode === "existing"}
              onClick={() => onModeChange("existing")}
            />
            <ModeCard
              title="Create return route manually"
              description="Use this only when the return route needs different stop details."
              isActive={returnRouteMode === "manual"}
              onClick={() => onModeChange("manual")}
            />
          </div>
        </div>
      ) : null}

      {returnRouteMode === "auto" && showAdvancedOptions ? (
        <div className="mt-6 rounded-[28px] border border-emerald-200 bg-emerald-50 p-5">
          <h3 className="text-sm font-black uppercase tracking-[0.18em] text-emerald-700">Automatic reverse route</h3>
          <p className="mt-2 text-sm text-emerald-800">
            The system will save the return route as {getRouteLabel(reverseRoutePreview)} if you keep this option.
          </p>
        </div>
      ) : null}

      {returnRouteMode === "existing" && showAdvancedOptions ? (
        <div className="mt-6 space-y-5">
          <div className="max-w-lg">
            <label className="mb-2 block text-sm font-semibold text-slate-700">Find a return route</label>
            <input
              type="search"
              value={returnRouteSearch}
              onChange={(event) => onReturnRouteSearchChange(event.target.value)}
              placeholder="Search by source or destination"
              className="surface-input"
            />
          </div>

          {matchingReturnRoutes.length === 0 ? (
            <EmptyState
              title="No return route found"
              description="Create the reverse route automatically or fill it manually if needed."
              actionLabel="Auto-create reverse route"
              onAction={() => onModeChange("auto")}
              tone="amber"
            />
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredReturnRoutes.map((route) => (
                <RouteCard
                  key={route._id || route.id}
                  route={route}
                  isSelected={String(route._id || route.id) === String(selectedReturnRouteId)}
                  onSelect={() => onSelectExistingRoute(route)}
                  actionLabel="Use this return route"
                />
              ))}
            </div>
          )}

          {returnRouteFieldErrors.selectedReturnRouteId?.length ? (
            <p className="text-sm font-semibold text-rose-600">{returnRouteFieldErrors.selectedReturnRouteId[0]}</p>
          ) : null}
        </div>
      ) : null}

      {returnRouteMode === "manual" ? (
        <div className="mt-6 space-y-5">
          {duplicateReturnRoute ? (
            <div className="rounded-[26px] border border-amber-200 bg-amber-50 p-5">
              <h3 className="text-sm font-black uppercase tracking-[0.18em] text-amber-700">Return route already exists</h3>
              <p className="mt-2 text-sm text-amber-800">
                The reverse direction is already available. Reuse it instead of creating a duplicate.
              </p>
              <button
                type="button"
                onClick={() => {
                  onModeChange("existing");
                  onSelectExistingRoute(duplicateReturnRoute);
                }}
                className="secondary-button mt-4"
              >
                Use existing return route
              </button>
            </div>
          ) : null}

          <RouteDetailsForm
            values={returnRouteValues}
            fieldErrors={returnRouteFieldErrors}
            onFieldChange={onReturnRouteFieldChange}
            onPointChange={onReturnRoutePointChange}
            onAddPoint={onAddReturnRoutePoint}
            onRemovePoint={onRemoveReturnRoutePoint}
            onStopChange={onReturnRouteStopChange}
            onAddStop={onAddReturnRouteStop}
            onRemoveStop={onRemoveReturnRouteStop}
            lockEndpoints
          />
        </div>
      ) : null}
    </div>
  );
}

export default ReturnRouteStep;
