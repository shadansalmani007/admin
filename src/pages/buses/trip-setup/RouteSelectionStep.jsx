import EmptyState from "./EmptyState";
import RouteCard from "./RouteCard";
import RouteDetailsForm from "./RouteDetailsForm";

function StepModeCard({ title, description, isActive, onClick }) {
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

function RouteSelectionStep({
  tripType,
  routes = [],
  routeMode,
  onRouteModeChange,
  routeSearch,
  onRouteSearchChange,
  filteredRoutes = [],
  selectedRouteId,
  onSelectRoute,
  routeValues,
  routeFieldErrors,
  onRouteFieldChange,
  onRoutePointChange,
  onAddRoutePoint,
  onRemoveRoutePoint,
  onRouteStopChange,
  onAddRouteStop,
  onRemoveRouteStop,
  duplicateRoute,
}) {
  return (
    <div className="glass-panel p-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-black text-slate-950">Step 2: Select or create the main route</h2>
        <p className="mt-2 text-sm text-slate-500">
          Use an existing route if it already exists. Create a new route only when you do not find the correct one.
        </p>
      </div>

      <div className="mt-5 rounded-[26px] border border-sky-100 bg-sky-50/80 p-4">
        <p className="text-sm font-semibold text-sky-900">
          {tripType === "roundTrip"
            ? "Round trip selected: first set up the going route. We will guide you to the return route in the next step."
            : "One-way trip selected: you only need one route and one schedule."}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StepModeCard
          title="Select existing route"
          description="Fastest option when the route is already in the system. Just pick it and continue."
          isActive={routeMode === "existing"}
          onClick={() => onRouteModeChange("existing")}
        />
        <StepModeCard
          title="Create new route"
          description="Use this only if you do not see the route above."
          isActive={routeMode === "new"}
          onClick={() => onRouteModeChange("new")}
        />
      </div>

      {routeMode === "existing" ? (
        <div className="mt-6 space-y-5">
          <div className="max-w-lg">
            <label className="mb-2 block text-sm font-semibold text-slate-700">Find a route</label>
            <input
              type="search"
              value={routeSearch}
              onChange={(event) => onRouteSearchChange(event.target.value)}
              placeholder="Search by source or destination"
              className="surface-input"
            />
          </div>

          {routes.length === 0 ? (
            <EmptyState
              title="No route found"
              description="Create a new route to continue with trip setup."
              actionLabel="Create route"
              onAction={() => onRouteModeChange("new")}
              tone="sky"
            />
          ) : filteredRoutes.length === 0 ? (
            <EmptyState
              title="No route matches your search"
              description="Try another city name, or switch to creating a new route."
              tone="amber"
            />
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredRoutes.map((route) => (
                <RouteCard
                  key={route._id || route.id}
                  route={route}
                  isSelected={String(route._id || route.id) === String(selectedRouteId)}
                  onSelect={() => onSelectRoute(route)}
                />
              ))}
            </div>
          )}

          {routeFieldErrors.selectedRouteId?.length ? (
            <p className="text-sm font-semibold text-rose-600">{routeFieldErrors.selectedRouteId[0]}</p>
          ) : null}
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {duplicateRoute ? (
            <div className="rounded-[26px] border border-amber-200 bg-amber-50 p-5">
              <h3 className="text-sm font-black uppercase tracking-[0.18em] text-amber-700">Similar route already exists</h3>
              <p className="mt-2 text-sm text-amber-800">
                We found `{duplicateRoute.source}` to `{duplicateRoute.destination}` already in the system. Use the
                existing route to avoid creating a duplicate.
              </p>
              <button
                type="button"
                onClick={() => {
                  onRouteModeChange("existing");
                  onSelectRoute(duplicateRoute);
                }}
                className="secondary-button mt-4"
              >
                Use existing route instead
              </button>
            </div>
          ) : null}

          <RouteDetailsForm
            values={routeValues}
            fieldErrors={routeFieldErrors}
            onFieldChange={onRouteFieldChange}
            onPointChange={onRoutePointChange}
            onAddPoint={onAddRoutePoint}
            onRemovePoint={onRemoveRoutePoint}
            onStopChange={onRouteStopChange}
            onAddStop={onAddRouteStop}
            onRemoveStop={onRemoveRouteStop}
          />
        </div>
      )}
    </div>
  );
}

export default RouteSelectionStep;
