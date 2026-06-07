import { useMemo, useState } from "react";
import EmptyState from "./EmptyState";
import ScheduleCard from "./ScheduleCard";
import ScheduleDetailsForm from "./ScheduleDetailsForm";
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

function ReturnScheduleStep({
  scheduleMode,
  onModeChange,
  scheduleSearch,
  onScheduleSearchChange,
  filteredSchedules = [],
  schedules = [],
  selectedScheduleId,
  onSelectSchedule,
  scheduleValues,
  scheduleFieldErrors,
  onScheduleFieldChange,
  dayOption,
  onDayOptionChange,
  busLabel,
  route,
  onUseRecommendedSchedule,
}) {
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false);
  const selectedSchedule = useMemo(
    () => schedules.find((schedule) => String(schedule._id || schedule.id) === String(selectedScheduleId)) || null,
    [schedules, selectedScheduleId],
  );

  return (
    <div className="glass-panel p-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-black text-slate-950">Step 5: Set up the return schedule</h2>
        <p className="mt-2 text-sm text-slate-500">
          Return route: {getRouteLabel(route)}. We keep the return timing simple by recommending one ready-to-use option first.
        </p>
      </div>

      <div className="mt-5 rounded-[26px] border border-sky-100 bg-sky-50/80 p-4">
        <p className="text-sm font-semibold text-sky-900">
          Return trip tip: the bus and return route are already fixed, so you only need to confirm the timing and fare.
        </p>
      </div>

      {scheduleMode === "existing" && !showAdvancedOptions ? (
        <div className="mt-6 rounded-[28px] border border-emerald-200 bg-emerald-50 p-5">
          <h3 className="text-sm font-black uppercase tracking-[0.18em] text-emerald-700">Recommended return schedule found</h3>
          <p className="mt-2 text-sm text-emerald-800">
            This bus already has a return schedule on the selected return route, so you can reuse it and continue.
          </p>

          <div className="mt-4">
            {selectedSchedule ? (
              <ScheduleCard
                schedule={selectedSchedule}
                isSelected
                onSelect={() => onSelectSchedule(selectedSchedule)}
                actionLabel="Keep this return schedule"
              />
            ) : (
              <EmptyState
                title="No return schedule selected yet"
                description="Choose the recommended return schedule to continue."
                actionLabel="Use first available return schedule"
                onAction={onUseRecommendedSchedule}
                tone="sky"
              />
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => setShowAdvancedOptions(true)} className="secondary-button">
              Change return schedule
            </button>
          </div>
        </div>
      ) : null}

      {scheduleMode === "new" ? (
        <div className="mt-6 space-y-5">
          <div className="rounded-[28px] border border-emerald-200 bg-emerald-50 p-5">
            <h3 className="text-sm font-black uppercase tracking-[0.18em] text-emerald-700">Return schedule draft is ready</h3>
            <p className="mt-2 text-sm text-emerald-800">
              We prefilled a simple return schedule based on the going trip. Edit only the fields that need to change.
            </p>
          </div>

          <ScheduleDetailsForm
            title="Return trip timing"
            description="Start with the suggested timing below. The bus and return route are already fixed for you."
            values={scheduleValues}
            fieldErrors={scheduleFieldErrors}
            busLabel={busLabel}
            route={route}
            dayOption={dayOption}
            onFieldChange={onScheduleFieldChange}
            onDayOptionChange={onDayOptionChange}
            showCustomArrivalDate={dayOption === "custom"}
          />
        </div>
      ) : null}

      <div className="mt-6 rounded-[28px] border border-slate-200 bg-slate-50/70 p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-black text-slate-950">Need a different setup?</h3>
            <p className="mt-1 text-sm text-slate-500">
              Use these options only when the recommended return schedule is not the one you want.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                onUseRecommendedSchedule();
                setShowAdvancedOptions(false);
              }}
              className="secondary-button"
            >
              Use recommended setup
            </button>
            <button
              type="button"
              onClick={() => setShowAdvancedOptions((current) => !current)}
              className="secondary-button"
            >
              {showAdvancedOptions ? "Hide advanced options" : "Show advanced options"}
            </button>
          </div>
        </div>

        {showAdvancedOptions ? (
          <>
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ModeCard
                title="Select existing return schedule"
                description="Fastest option when this bus already has a return timing on this route."
                isActive={scheduleMode === "existing"}
                onClick={() => onModeChange("existing")}
              />
              <ModeCard
                title="Create new return schedule"
                description="Use this when no return timing exists yet or you want to enter a fresh one."
                isActive={scheduleMode === "new"}
                onClick={() => onModeChange("new")}
              />
            </div>

            {scheduleMode === "existing" ? (
              <div className="mt-6 space-y-5">
                <div className="max-w-lg">
                  <label className="mb-2 block text-sm font-semibold text-slate-700">Find a return schedule</label>
                  <input
                    type="search"
                    value={scheduleSearch}
                    onChange={(event) => onScheduleSearchChange(event.target.value)}
                    placeholder="Search by date or time"
                    className="surface-input"
                  />
                </div>

                {schedules.length === 0 ? (
                  <EmptyState
                    title="No return schedule found"
                    description="Create a new return schedule to continue."
                    actionLabel="Create return schedule"
                    onAction={() => onModeChange("new")}
                    tone="sky"
                  />
                ) : filteredSchedules.length === 0 ? (
                  <EmptyState
                    title="No return schedule matches your search"
                    description="Try another date or time, or create a new return schedule."
                    tone="amber"
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {filteredSchedules.map((schedule) => (
                      <ScheduleCard
                        key={schedule._id || schedule.id}
                        schedule={schedule}
                        isSelected={String(schedule._id || schedule.id) === String(selectedScheduleId)}
                        onSelect={() => onSelectSchedule(schedule)}
                      />
                    ))}
                  </div>
                )}

                {scheduleFieldErrors.selectedScheduleId?.length ? (
                  <p className="text-sm font-semibold text-rose-600">{scheduleFieldErrors.selectedScheduleId[0]}</p>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default ReturnScheduleStep;
