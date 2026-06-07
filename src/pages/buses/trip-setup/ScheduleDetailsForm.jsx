import { useMemo } from "react";
import { getTodayDateInputValue } from "../../schedules/scheduleUtils";
import { getDayDifferenceLabel, getRouteLabel } from "./tripSetupUtils";

function getLaterDate(firstDate, secondDate) {
  const normalizedFirstDate = String(firstDate || "").trim();
  const normalizedSecondDate = String(secondDate || "").trim();

  if (!normalizedFirstDate) {
    return normalizedSecondDate;
  }

  if (!normalizedSecondDate) {
    return normalizedFirstDate;
  }

  return normalizedFirstDate > normalizedSecondDate ? normalizedFirstDate : normalizedSecondDate;
}

function FieldError({ errors = [] }) {
  if (!errors.length) {
    return null;
  }

  return (
    <ul className="mt-2 space-y-1 text-xs font-medium text-rose-600">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

function ScheduleDetailsForm({
  title,
  description,
  values,
  fieldErrors = {},
  busLabel,
  route,
  dayOption,
  onFieldChange,
  onDayOptionChange,
  showCustomArrivalDate = false,
}) {
  const routeLabel = getRouteLabel(route);
  const arrivalDayLabel = getDayDifferenceLabel(values.departureDate, values.arrivalDate);
  const todayDate = useMemo(() => getTodayDateInputValue(), []);

  return (
    <div className="space-y-5">
      <div>
        <h4 className="text-base font-black text-slate-900">{title}</h4>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Bus</label>
          <input
            type="text"
            value={busLabel}
            readOnly
            className="surface-input cursor-not-allowed bg-slate-100 text-slate-500"
          />
          <p className="mt-2 text-xs text-slate-400">This setup is for the bus you opened from the bus list.</p>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Route</label>
          <input
            type="text"
            value={routeLabel}
            readOnly
            className="surface-input cursor-not-allowed bg-slate-100 text-slate-500"
          />
          <p className="mt-2 text-xs text-slate-400">The trip will follow this route.</p>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Departure date</label>
          <input
            type="date"
            name="departureDate"
            value={values.departureDate}
            onChange={onFieldChange}
            min={todayDate}
            className="surface-input"
          />
          <p className="mt-2 text-xs text-slate-400">The day the bus leaves the source city.</p>
          <FieldError errors={fieldErrors.departureDate} />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Departure time</label>
          <input
            type="text"
            name="departureTime"
            value={values.departureTime}
            onChange={onFieldChange}
            placeholder="8:00 PM"
            className="surface-input"
          />
          <p className="mt-2 text-xs text-slate-400">Use `20:00` or `8:00 PM`.</p>
          <FieldError errors={fieldErrors.departureTime} />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Arrival day</label>
          <select value={dayOption} onChange={(event) => onDayOptionChange(event.target.value)} className="surface-input">
            <option value="sameDay">Same day</option>
            <option value="nextDay">Next day</option>
            <option value="custom">Choose exact date</option>
          </select>
          <p className="mt-2 text-xs text-slate-400">
            Choose `Next day` for overnight travel. Current trip: {arrivalDayLabel || "not set yet"}.
          </p>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Arrival time</label>
          <input
            type="text"
            name="arrivalTime"
            value={values.arrivalTime}
            onChange={onFieldChange}
            placeholder="8:00 AM"
            className="surface-input"
          />
          <p className="mt-2 text-xs text-slate-400">The time the bus reaches the destination city.</p>
          <FieldError errors={fieldErrors.arrivalTime} />
        </div>

        {showCustomArrivalDate ? (
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">Arrival date</label>
            <input
              type="date"
              name="arrivalDate"
              value={values.arrivalDate}
              onChange={onFieldChange}
              min={getLaterDate(todayDate, values.departureDate)}
              className="surface-input"
            />
            <p className="mt-2 text-xs text-slate-400">Use this only when the trip does not end on the same or next day.</p>
            <FieldError errors={fieldErrors.arrivalDate} />
          </div>
        ) : null}

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Fare / price</label>
          <input
            type="number"
            min="1"
            name="baseFare"
            value={values.baseFare}
            onChange={onFieldChange}
            placeholder="500"
            className="surface-input"
          />
          <p className="mt-2 text-xs text-slate-400">Base fare used while creating the trip.</p>
          <FieldError errors={fieldErrors.baseFare} />
        </div>
      </div>

      {!showCustomArrivalDate ? <FieldError errors={fieldErrors.arrivalDate} /> : null}

      <div className="rounded-[28px] border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-500">Trip preview</p>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
          <div className="rounded-[22px] border border-white/70 bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-900">{route?.source || "Source city"}</p>
            <p className="mt-2 text-sm text-slate-500">{values.departureTime || "Departure time"}</p>
          </div>
          <div className="text-center text-xl font-black text-indigo-500">-&gt;</div>
          <div className="rounded-[22px] border border-white/70 bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-900">{route?.destination || "Destination city"}</p>
            <p className="mt-2 text-sm text-slate-500">
              {values.arrivalTime || "Arrival time"} {arrivalDayLabel ? `(${arrivalDayLabel})` : ""}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ScheduleDetailsForm;
