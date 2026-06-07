import { CheckCircle2, Clock3, Route as RouteIcon, Ticket, Bus as BusIcon } from "lucide-react";
import { getSchedulePreview, getScheduleStatusLabel, getScheduleStatusTone } from "./tripSetupUtils";

function ScheduleCard({
  schedule,
  isSelected = false,
  onSelect,
  actionLabel = "Use this schedule",
}) {
  const preview = getSchedulePreview(schedule);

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
            <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getScheduleStatusTone(schedule)}`}>
              {getScheduleStatusLabel(schedule)}
            </span>
            {isSelected ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Selected
              </span>
            ) : null}
          </div>

          <div>
            <h3 className="text-xl font-black text-slate-950">{preview.routeLabel}</h3>
            <p className="mt-2 text-sm text-slate-500">
              Reuse an existing trip timing instead of creating a new one.
            </p>
          </div>
        </div>

        <button type="button" onClick={onSelect} className={isSelected ? "secondary-button" : "primary-button"}>
          {isSelected ? "Selected" : actionLabel}
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="subtle-panel p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            <BusIcon className="h-3.5 w-3.5" />
            Bus
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-700">{preview.busLabel}</p>
        </div>
        <div className="subtle-panel p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            <Clock3 className="h-3.5 w-3.5" />
            Departure
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-700">{preview.departure}</p>
        </div>
        <div className="subtle-panel p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            <RouteIcon className="h-3.5 w-3.5" />
            Arrival
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-700">{preview.arrival}</p>
        </div>
        <div className="subtle-panel p-4">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
            <Ticket className="h-3.5 w-3.5" />
            Fare
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-700">
            {schedule?.baseFare ?? schedule?.basePrice ?? schedule?.price ?? "Not added"}
          </p>
        </div>
      </div>
    </article>
  );
}

export default ScheduleCard;
