import { CheckCircle2, MapPinned, Milestone, Timer } from "lucide-react";
import { getRouteLabel, getRouteStatusLabel, getRouteStatusTone, getRouteStopsCount } from "./tripSetupUtils";

function RouteCard({
  route,
  isSelected = false,
  onSelect,
  actionLabel = "Use this route",
}) {
  return (
    <article
      className={`rounded-[28px] border p-5 transition ${
        isSelected
          ? "border-emerald-300 bg-emerald-50/80 shadow-sm"
          : "border-slate-200 bg-white/90 hover:-translate-y-0.5 hover:border-slate-300"
      }`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getRouteStatusTone(route)}`}>
              {getRouteStatusLabel(route)}
            </span>
            {isSelected ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Selected
              </span>
            ) : null}
          </div>

          <div>
            <h3 className="text-xl font-black text-slate-950">{getRouteLabel(route)}</h3>
            <p className="mt-2 text-sm text-slate-500">
              Pick this route if the bus already travels in this direction.
            </p>
          </div>
        </div>

        <button type="button" onClick={onSelect} className={isSelected ? "secondary-button" : "primary-button"}>
          {isSelected ? "Selected" : actionLabel}
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="subtle-panel p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            <MapPinned className="h-3.5 w-3.5" />
            Stops
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-700">{getRouteStopsCount(route)}</p>
        </div>

        <div className="subtle-panel p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            <Milestone className="h-3.5 w-3.5" />
            Distance
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-700">
            {route?.distanceKm || route?.distance || "Not added"}{route?.distanceKm || route?.distance ? " km" : ""}
          </p>
        </div>

        <div className="subtle-panel p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            <Timer className="h-3.5 w-3.5" />
            Estimated duration
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-700">{route?.estimatedDuration || "Not added"}</p>
        </div>
      </div>
    </article>
  );
}

export default RouteCard;
