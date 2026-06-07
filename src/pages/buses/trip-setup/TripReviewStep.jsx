import { getRouteLabel, getSchedulePreview } from "./tripSetupUtils";

function ReviewCard({ label, value, tone = "slate" }) {
  const toneMap = {
    slate: "border-slate-200 bg-white",
    emerald: "border-emerald-200 bg-emerald-50/70",
    amber: "border-amber-200 bg-amber-50/80",
  };

  return (
    <div className={`rounded-[26px] border p-5 ${toneMap[tone] || toneMap.slate}`}>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-800">{value || "Not set"}</p>
    </div>
  );
}

function TripReviewStep({
  tripType,
  mainRoute,
  goingSchedule,
  returnRoute,
  returnSchedule,
  isUsingExistingMainRoute,
  isUsingExistingGoingSchedule,
  isUsingExistingReturnRoute,
  isUsingExistingReturnSchedule,
}) {
  const goingSchedulePreview = goingSchedule ? getSchedulePreview(goingSchedule) : null;
  const returnSchedulePreview = returnSchedule ? getSchedulePreview(returnSchedule) : null;

  return (
    <div className="glass-panel p-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-black text-slate-950">Step 6: Final review</h2>
        <p className="mt-2 text-sm text-slate-500">
          Review the full trip summary before saving a draft or publishing it.
        </p>
      </div>

      <div className="mt-6 rounded-[30px] border border-slate-200 bg-slate-50/70 p-5">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ReviewCard label="Trip type" value={tripType === "roundTrip" ? "Round trip" : "One-way trip"} tone="emerald" />
          <ReviewCard
            label="Going route"
            value={`${getRouteLabel(mainRoute)}${isUsingExistingMainRoute ? " (existing)" : " (new)"}`}
            tone="slate"
          />
          <ReviewCard
            label="Going schedule"
            value={
              goingSchedulePreview
                ? `${goingSchedulePreview.departure} -> ${goingSchedulePreview.arrival}${isUsingExistingGoingSchedule ? " (existing)" : " (new)"}`
                : "Not set"
            }
            tone="slate"
          />
          <ReviewCard label="Bus" value={goingSchedulePreview?.busLabel || returnSchedulePreview?.busLabel || "Current bus"} tone="slate" />

          {tripType === "roundTrip" ? (
            <>
              <ReviewCard
                label="Return route"
                value={`${getRouteLabel(returnRoute)}${isUsingExistingReturnRoute ? " (existing)" : " (new)"} `}
                tone="slate"
              />
              <ReviewCard
                label="Return schedule"
                value={
                  returnSchedulePreview
                    ? `${returnSchedulePreview.departure} -> ${returnSchedulePreview.arrival}${isUsingExistingReturnSchedule ? " (existing)" : " (new)"}`
                    : "Not set"
                }
                tone="slate"
              />
            </>
          ) : null}
        </div>
      </div>

      <div className="mt-6 rounded-[28px] border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-5">
        <h3 className="text-sm font-black uppercase tracking-[0.18em] text-indigo-600">What happens next</h3>
        <p className="mt-2 text-sm text-slate-600">
          `Save as Draft` keeps the setup without publishing. `Publish Trip` will publish the bus, the route, and the schedule records used in this setup.
        </p>
      </div>
    </div>
  );
}

export default TripReviewStep;
