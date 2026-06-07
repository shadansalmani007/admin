import EmptyState from "./EmptyState";
import ScheduleCard from "./ScheduleCard";
import ScheduleDetailsForm from "./ScheduleDetailsForm";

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

function ScheduleSelectionStep({
  title,
  description,
  tripType,
  scheduleMode,
  onModeChange,
  scheduleSearch,
  onScheduleSearchChange,
  filteredSchedules = [],
  schedules = [],
  selectedScheduleId,
  onSelectSchedule,
  emptyActionLabel,
  onEmptyAction,
  emptyDescription,
  scheduleValues,
  scheduleFieldErrors,
  onScheduleFieldChange,
  dayOption,
  onDayOptionChange,
  busLabel,
  route,
}) {
  return (
    <div className="glass-panel p-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-black text-slate-950">{title}</h2>
        <p className="mt-2 text-sm text-slate-500">{description}</p>
      </div>

      <div className="mt-5 rounded-[26px] border border-sky-100 bg-sky-50/80 p-4">
        <p className="text-sm font-semibold text-sky-900">
          {tripType === "roundTrip"
            ? "Round trip selected: finish this schedule first, then we will help you set the return schedule."
            : "One-way trip selected: this is the last trip timing step before review."}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ModeCard
          title="Select existing schedule"
          description="Use this when the bus already has a trip timing for this route."
          isActive={scheduleMode === "existing"}
          onClick={() => onModeChange("existing")}
        />
        <ModeCard
          title="Create new schedule"
          description="Use this when no schedule exists yet for this route."
          isActive={scheduleMode === "new"}
          onClick={() => onModeChange("new")}
        />
      </div>

      {scheduleMode === "existing" ? (
        <div className="mt-6 space-y-5">
          <div className="max-w-lg">
            <label className="mb-2 block text-sm font-semibold text-slate-700">Find a schedule</label>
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
              title="No schedule found"
              description={emptyDescription}
              actionLabel={emptyActionLabel}
              onAction={onEmptyAction}
              tone="sky"
            />
          ) : filteredSchedules.length === 0 ? (
            <EmptyState
              title="No schedule matches your search"
              description="Try another date or time, or create a new schedule."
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
      ) : (
        <div className="mt-6">
          <ScheduleDetailsForm
            title={title}
            description="Fill only the trip timing and fare. The bus and route are already fixed for you."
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
      )}
    </div>
  );
}

export default ScheduleSelectionStep;
