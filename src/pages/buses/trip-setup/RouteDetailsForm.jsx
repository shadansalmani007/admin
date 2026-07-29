import { Plus, Trash2 } from "lucide-react";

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

function PointEditor({
  title,
  helperText,
  points = [],
  fieldPrefix,
  fieldErrors = {},
  addLabel,
  onAdd,
  onChange,
  onRemove,
}) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-slate-50/70 p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900">{title}</h4>
          <p className="mt-1 text-xs text-slate-500">{helperText}</p>
        </div>
        <button type="button" onClick={onAdd} className="secondary-button px-3 py-2 text-xs">
          <Plus className="h-3.5 w-3.5" />
          {addLabel}
        </button>
      </div>

      <div className="space-y-3">
        {points.map((point, index) => (
          <div key={`${fieldPrefix}-${index}`} className="rounded-[24px] border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                {title} {index + 1}
              </p>
              <button
                type="button"
                onClick={() => onRemove(index)}
                className="inline-flex items-center gap-1 text-xs font-bold text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Point name</label>
                <input
                  type="text"
                  value={point.name}
                  onChange={(event) => onChange(index, "name", event.target.value)}
                  placeholder="Main bus stand"
                  className="surface-input"
                />
                <p className="mt-2 text-xs text-slate-400">This name is shown to your team while picking stops.</p>
                <FieldError errors={fieldErrors[`${fieldPrefix}.${index}.name`]} />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Time offset in minutes</label>
                <input
                  type="number"
                  min="0"
                  value={point.timeOffsetMinutes}
                  onChange={(event) => onChange(index, "timeOffsetMinutes", event.target.value)}
                  placeholder="0"
                  className="surface-input"
                />
                <p className="mt-2 text-xs text-slate-400">
                  Leave `0` if pickup or drop happens right at the city timing.
                </p>
                <FieldError errors={fieldErrors[`${fieldPrefix}.${index}.timeOffsetMinutes`]} />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Address</label>
                <input
                  type="text"
                  value={point.address}
                  onChange={(event) => onChange(index, "address", event.target.value)}
                  placeholder="Optional address"
                  className="surface-input"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Landmark</label>
                <input
                  type="text"
                  value={point.landmark}
                  onChange={(event) => onChange(index, "landmark", event.target.value)}
                  placeholder="Optional landmark"
                  className="surface-input"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <FieldError errors={fieldErrors[fieldPrefix]} />
    </div>
  );
}

function RouteDetailsForm({
  values,
  fieldErrors = {},
  onFieldChange,
  onPointChange,
  onAddPoint,
  onRemovePoint,
  onStopChange,
  onAddStop,
  onRemoveStop,
  lockEndpoints = false,
}) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Source city</label>
          <input
            type="text"
            name="source"
            value={values.source}
            onChange={onFieldChange}
            readOnly={lockEndpoints}
            placeholder="Mansa"
            className={`surface-input ${lockEndpoints ? "cursor-not-allowed bg-slate-100 text-slate-500" : ""}`}
          />
          <p className="mt-2 text-xs text-slate-400">
            {lockEndpoints
              ? "This is fixed from the going trip so the return trip stays in reverse order."
              : "Start city for the going trip."}
          </p>
          <FieldError errors={fieldErrors.source} />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Destination city</label>
          <input
            type="text"
            name="destination"
            value={values.destination}
            onChange={onFieldChange}
            readOnly={lockEndpoints}
            placeholder="Jaipur"
            className={`surface-input ${lockEndpoints ? "cursor-not-allowed bg-slate-100 text-slate-500" : ""}`}
          />
          <p className="mt-2 text-xs text-slate-400">
            {lockEndpoints
              ? "This is also fixed from the going trip."
              : "Last city where the bus journey ends."}
          </p>
          <FieldError errors={fieldErrors.destination} />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Distance</label>
          <input
            type="number"
            min="1"
            name="distanceKm"
            value={values.distanceKm}
            onChange={onFieldChange}
            placeholder="320"
            className="surface-input"
          />
          <p className="mt-2 text-xs text-slate-400">Add the total route distance in kilometers.</p>
          <FieldError errors={fieldErrors.distanceKm} />
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">Estimated duration</label>
          <input
            type="text"
            name="estimatedDuration"
            value={values.estimatedDuration}
            onChange={onFieldChange}
            placeholder="8h"
            className="surface-input"
          />
          <p className="mt-2 text-xs text-slate-400">Example: `8h`, `7h 30m`, or `Overnight`.</p>
          <FieldError errors={fieldErrors.estimatedDuration} />
        </div>
      </div>

      <PointEditor
        title={`Pickup points in ${values.source || "the source city"}`}
        helperText="Add at least one place where passengers can board."
        points={values.sourcePickupPoints}
        fieldPrefix="sourcePickupPoints"
        fieldErrors={fieldErrors}
        addLabel="Add pickup point"
        onAdd={() => onAddPoint("sourcePickupPoints")}
        onChange={(index, field, value) => onPointChange("sourcePickupPoints", index, field, value)}
        onRemove={(index) => onRemovePoint("sourcePickupPoints", index)}
      />

      <div className="rounded-[28px] border border-slate-200 bg-slate-50/70 p-4">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Stops / via cities</h4>
            <p className="mt-1 text-xs text-slate-500">
              Add only the cities this trip actually passes through. Leave empty if it is a direct trip.
            </p>
          </div>
          <button type="button" onClick={onAddStop} className="secondary-button px-3 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add via city
          </button>
        </div>

        {values.intermediateStops.length === 0 ? (
          <div className="rounded-[22px] border border-dashed border-slate-200 bg-white px-4 py-5 text-sm text-slate-500">
            No via cities added yet. This is fine for a direct trip.
          </div>
        ) : (
          <div className="space-y-3">
            {values.intermediateStops.map((stop, index) => (
              <div key={`stop-${index}`} className="rounded-[24px] border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                    Via city {index + 1}
                  </p>
                  <button
                    type="button"
                    onClick={() => onRemoveStop(index)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">City</label>
                    <input
                      type="text"
                      value={stop.city}
                      onChange={(event) => onStopChange(index, "city", event.target.value)}
                      placeholder="Sikar"
                      className="surface-input"
                    />
                    <FieldError errors={fieldErrors[`intermediateStops.${index}.city`]} />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">Arrival time</label>
                    <input
                      type="time"
                      value={stop.arrivalTime}
                      onChange={(event) => onStopChange(index, "arrivalTime", event.target.value)}
                      className="surface-input"
                    />
                    <FieldError errors={fieldErrors[`intermediateStops.${index}.arrivalTime`]} />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">Departure time</label>
                    <input
                      type="time"
                      value={stop.departureTime}
                      onChange={(event) => onStopChange(index, "departureTime", event.target.value)}
                      className="surface-input"
                    />
                    <FieldError errors={fieldErrors[`intermediateStops.${index}.departureTime`]} />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">Price</label>
                    <input
                      type="number"
                      min="1"
                      value={stop.price || ""}
                      onChange={(event) => onStopChange(index, "price", event.target.value)}
                      placeholder="200"
                      className="surface-input"
                    />
                    <p className="mt-2 text-xs text-slate-400">Optional fare up to this intermediate station.</p>
                    <FieldError errors={fieldErrors[`intermediateStops.${index}.price`]} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <PointEditor
        title={`Drop points in ${values.destination || "the destination city"}`}
        helperText="Add at least one place where passengers get down."
        points={values.destinationDropPoints}
        fieldPrefix="destinationDropPoints"
        fieldErrors={fieldErrors}
        addLabel="Add drop point"
        onAdd={() => onAddPoint("destinationDropPoints")}
        onChange={(index, field, value) => onPointChange("destinationDropPoints", index, field, value)}
        onRemove={(index) => onRemovePoint("destinationDropPoints", index)}
      />
    </div>
  );
}

export default RouteDetailsForm;
