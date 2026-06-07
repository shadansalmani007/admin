import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  Armchair,
  ArrowLeft,
  Briefcase,
  BusFront,
  LayoutGrid,
  Plus,
  Save,
  Settings2,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Loader from "../../components/common/Loader";
import ErrorMessage from "../../components/common/ErrorMessage";
import { createEntity, getEntity, updateEntity } from "../../api/adminApi";
import { getEntityId } from "../../utils/helpers";
import { useSeatLayoutStore } from "../../store/seatLayoutStore";
import {
  buildGeneratedLayout,
  buildSeatLayoutPayload,
  createCustomSeatSetting,
  defaultSeatLayoutFormValues,
  getManualSeatSettingError,
  getSuggestedLayoutName,
  normalizeSeatLayoutEditorState,
  normalizeSeatLayoutError,
  resolveSeatStructureDraft,
  seatLayoutFromResponse,
  STATIC_SEAT_SETTINGS,
  validateSeatLayoutConfig,
  type FieldErrors,
  type GeneratedLayout,
  type LayoutSeatCell,
  type SeatLayoutFormValues,
  type SeatSettingOption,
} from "./seatLayoutUtils";

function FieldError({ errors = [] }: { errors?: string[] }) {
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

function SeatButton({
  cell,
  isLuggageMode,
  isSelected,
  onClick,
}: {
  cell: LayoutSeatCell | null;
  isLuggageMode: boolean;
  isSelected: boolean;
  onClick: (cell: LayoutSeatCell) => void;
}) {
  if (!cell) {
    return (
      <div className="h-24 rounded-[30px] border border-dashed border-slate-200 bg-gradient-to-br from-slate-50 to-white p-2 shadow-inner" />
    );
  }

  const isLuggage = cell.kind === "luggage";
  const baseClasses = isLuggage
    ? "border-amber-200 bg-gradient-to-br from-amber-50 via-amber-100 to-orange-100 text-amber-900 shadow-amber-100/80 hover:border-amber-300 hover:shadow-lg"
    : "border-slate-200 bg-gradient-to-br from-white via-slate-50 to-indigo-50 text-slate-800 shadow-slate-200/70 hover:border-indigo-300 hover:shadow-lg";
  const selectedClasses = isSelected
    ? "ring-2 ring-indigo-300 ring-offset-2 ring-offset-white -translate-y-0.5"
    : "hover:-translate-y-0.5";

  return (
    <button
      type="button"
      onClick={() => onClick(cell)}
      className={`group flex h-24 w-full flex-col items-center justify-center rounded-[30px] border px-3 py-3 text-center shadow-md transition duration-200 ${baseClasses} ${selectedClasses}`}
    >
      {isLuggage ? (
        <>
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/70 shadow-sm ring-1 ring-amber-200">
            <Briefcase className="h-5 w-5 text-amber-700" />
          </div>
          <span className="mt-2 text-sm font-extrabold text-amber-900">Luggage</span>
          <span className="mt-1 rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-amber-700">
            Storage Area
          </span>
        </>
      ) : (
        <>
          <div className="flex items-center gap-1.5">
            <Armchair className="h-4 w-4" />
            <span className="text-[10px] font-black uppercase tracking-[0.18em]">{cell.section}</span>
          </div>
          <span className="mt-1 text-sm font-extrabold">{`Seat ${cell.seatNumber}`}</span>
          {isLuggageMode ? (
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Select for luggage
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}

function SeatLayoutForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const redirectTo = location.state?.redirectTo as string | undefined;
  const [formValues, setFormValues] = useState<SeatLayoutFormValues>(defaultSeatLayoutFormValues);
  const [seatSettings, setSeatSettings] = useState<SeatSettingOption[]>(STATIC_SEAT_SETTINGS);
  const [selectedSettingTypeId, setSelectedSettingTypeId] = useState<number | null>(null);
  const [manualTotalSeat, setManualTotalSeat] = useState("");
  const [leftTotalSeats, setLeftTotalSeats] = useState("");
  const [rightTotalSeats, setRightTotalSeats] = useState("");
  const [leftRows, setLeftRows] = useState("");
  const [rightRows, setRightRows] = useState("");
  const [leftSeatsPerRow, setLeftSeatsPerRow] = useState("");
  const [rightSeatsPerRow, setRightSeatsPerRow] = useState("");
  const [backSeatsCount, setBackSeatsCount] = useState("0");
  const [generatedLayout, setGeneratedLayout] = useState<GeneratedLayout | null>(null);
  const [isLuggageMode, setIsLuggageMode] = useState(false);
  const [luggageSpaces, setLuggageSpaces] = useState<string[]>([]);
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; errors?: string[] } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [hasCustomName, setHasCustomName] = useState(isEditMode);
  const upsertSeatLayout = useSeatLayoutStore(
    (state: { upsertSeatLayout: (layout: unknown) => void }) => state.upsertSeatLayout,
  );

  const pageTitle = useMemo(
    () => (isEditMode ? "Edit Bus Seat Layout Settings" : "Bus Seat Layout Settings"),
    [isEditMode],
  );
  const selectedSetting = useMemo(
    () => seatSettings.find((option) => option.id === selectedSettingTypeId) || null,
    [seatSettings, selectedSettingTypeId],
  );
  const resolvedSeatDraft = useMemo(
    () =>
      resolveSeatStructureDraft({
        leftTotalSeats,
        rightTotalSeats,
        leftRows,
        rightRows,
        leftSeatsPerRow,
        rightSeatsPerRow,
        backSeatsCount,
      }),
    [
      backSeatsCount,
      leftRows,
      leftSeatsPerRow,
      leftTotalSeats,
      rightRows,
      rightSeatsPerRow,
      rightTotalSeats,
    ],
  );
  const distributedSeatTotal = resolvedSeatDraft.distributedSeatTotal;
  const suggestedName = useMemo(
    () =>
      getSuggestedLayoutName(
        selectedSetting?.title || "",
        leftSeatsPerRow,
        rightSeatsPerRow,
        backSeatsCount,
      ),
    [backSeatsCount, leftSeatsPerRow, rightSeatsPerRow, selectedSetting],
  );
  const selectedSeat = useMemo(
    () => generatedLayout?.seatCells.find((cell) => cell.id === selectedSeatId) || null,
    [generatedLayout, selectedSeatId],
  );

  useEffect(() => {
    if (!suggestedName) {
      return;
    }

    if (isEditMode && hasCustomName) {
      return;
    }

    if (!hasCustomName || !String(formValues.name || "").trim()) {
      setFormValues((current) =>
        current.name === suggestedName
          ? current
          : {
              ...current,
              name: suggestedName,
            },
      );
    }
  }, [formValues.name, hasCustomName, isEditMode, suggestedName]);

  useEffect(() => {
    const normalizedRows = Number(leftRows);
    const normalizedSeatsPerRow = Number(leftSeatsPerRow);

    if (normalizedRows > 0 && normalizedSeatsPerRow > 0) {
      const nextTotal = String(normalizedRows * normalizedSeatsPerRow);

      setLeftTotalSeats((current) => (current === nextTotal ? current : nextTotal));
    }
  }, [leftRows, leftSeatsPerRow]);

  useEffect(() => {
    const normalizedRows = Number(rightRows);
    const normalizedSeatsPerRow = Number(rightSeatsPerRow);

    if (normalizedRows > 0 && normalizedSeatsPerRow > 0) {
      const nextTotal = String(normalizedRows * normalizedSeatsPerRow);

      setRightTotalSeats((current) => (current === nextTotal ? current : nextTotal));
    }
  }, [rightRows, rightSeatsPerRow]);

  function clearGeneratedLayoutState() {
    setGeneratedLayout(null);
    setIsLuggageMode(false);
    setSelectedSeatId(null);
    setLuggageSpaces([]);
  }

  function clearFieldError(fieldName: string) {
    setFieldErrors((current) => {
      if (!current[fieldName]) {
        return current;
      }

      const nextErrors = { ...current };
      delete nextErrors[fieldName];
      return nextErrors;
    });
  }

  function handleStructureStateChange(
    setter: Dispatch<SetStateAction<string>>,
    fieldName: string,
    value: string,
  ) {
    setter(value);
    clearGeneratedLayoutState();
    setError(null);
    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors[fieldName];
      delete nextErrors.layoutStructure;
      return nextErrors;
    });
  }

  useEffect(() => {
    async function loadSeatLayout() {
      if (!isEditMode) {
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await getEntity("seat-layouts", id);
        const nextState = normalizeSeatLayoutEditorState(seatLayoutFromResponse(response));
        const nextSetting =
          nextState.seatSettings.find((option) => option.id === nextState.selectedSettingTypeId) || null;

        setFormValues(nextState.formValues);
        setSeatSettings(nextState.seatSettings);
        setSelectedSettingTypeId(nextState.selectedSettingTypeId);
        setManualTotalSeat(nextState.manualTotalSeat);
        setLeftTotalSeats(nextState.leftTotalSeats);
        setRightTotalSeats(nextState.rightTotalSeats);
        setLeftRows(nextState.leftRows);
        setRightRows(nextState.rightRows);
        setLeftSeatsPerRow(nextState.leftSeatsPerRow);
        setRightSeatsPerRow(nextState.rightSeatsPerRow);
        setBackSeatsCount(nextState.backSeatsCount);
        setLuggageSpaces(nextState.luggageSpaces);
        const nextSuggestedName = getSuggestedLayoutName(
          nextSetting?.title || "",
          nextState.leftSeatsPerRow,
          nextState.rightSeatsPerRow,
          nextState.backSeatsCount,
        );
        setHasCustomName(
          Boolean(nextState.formValues.name && nextState.formValues.name !== nextSuggestedName),
        );

        if (nextSetting) {
          const validation = validateSeatLayoutConfig(nextSetting, {
            leftTotalSeats: nextState.leftTotalSeats,
            rightTotalSeats: nextState.rightTotalSeats,
            leftRows: nextState.leftRows,
            rightRows: nextState.rightRows,
            leftSeatsPerRow: nextState.leftSeatsPerRow,
            rightSeatsPerRow: nextState.rightSeatsPerRow,
            backSeatsCount: nextState.backSeatsCount,
            name: nextState.formValues.name,
            status: nextState.formValues.status,
          });

          if (validation.normalizedConfig) {
            setGeneratedLayout(buildGeneratedLayout(validation.normalizedConfig, nextState.luggageSpaces));
          }
        }
      } catch (nextError) {
        setError(normalizeSeatLayoutError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadSeatLayout();
  }, [id, isEditMode]);

  function handleFormValueChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = event.target;

    if (name === "name") {
      setHasCustomName(true);
    }

    setFormValues((current) => ({
      ...current,
      [name]: value,
    }));
    setError(null);
    clearFieldError(name);
  }

  function handleSeatSettingChange(event: ChangeEvent<HTMLSelectElement>) {
    const rawValue = event.target.value;
    const nextId = rawValue === "" ? null : Number(rawValue);

    setSelectedSettingTypeId(nextId !== null && Number.isFinite(nextId) ? nextId : null);
    clearGeneratedLayoutState();
    setError(null);
    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors.selectedSettingTypeId;
      delete nextErrors.layoutStructure;
      return nextErrors;
    });
  }

  function handleAddSetting() {
    const manualError = getManualSeatSettingError(manualTotalSeat, seatSettings);

    if (manualError) {
      setFieldErrors((current) => ({
        ...current,
        manualTotalSeat: [manualError],
      }));
      return;
    }

    const nextSeatCount = Number(manualTotalSeat);
    const nextOption = createCustomSeatSetting(nextSeatCount, seatSettings);

    setSeatSettings((current) => [...current, nextOption]);
    setSelectedSettingTypeId(nextOption.id);
    setManualTotalSeat("");
    clearGeneratedLayoutState();
    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors.manualTotalSeat;
      delete nextErrors.selectedSettingTypeId;
      return nextErrors;
    });
  }

  function handleGenerateLayout() {
    const validation = validateSeatLayoutConfig(selectedSetting, {
      leftTotalSeats,
      rightTotalSeats,
      leftRows,
      rightRows,
      leftSeatsPerRow,
      rightSeatsPerRow,
      backSeatsCount,
      name: formValues.name,
      status: formValues.status,
    });

    if (!validation.normalizedConfig) {
      setGeneratedLayout(null);
      setSelectedSeatId(null);
      setFieldErrors(validation.fieldErrors);
      setError({
        message: "Please fix the highlighted fields before generating the seat layout.",
        errors: Object.values(validation.fieldErrors).flat(),
      });
      return;
    }

    const nextLayout = buildGeneratedLayout(validation.normalizedConfig, luggageSpaces);
    setGeneratedLayout(nextLayout);
    setIsLuggageMode(false);
    setSelectedSeatId(null);
    setError(null);
    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors.layoutStructure;
      return nextErrors;
    });
  }

  function handleSeatClick(cell: LayoutSeatCell) {
    if (!generatedLayout) {
      return;
    }

    if (!isLuggageMode) {
      setSelectedSeatId((current) => (current === cell.id ? null : cell.id));
      return;
    }

    const nextLuggageSpaces = luggageSpaces.includes(cell.id)
      ? luggageSpaces.filter((entry) => entry !== cell.id)
      : [...luggageSpaces, cell.id];

    const validation = validateSeatLayoutConfig(selectedSetting, {
      leftTotalSeats,
      rightTotalSeats,
      leftRows,
      rightRows,
      leftSeatsPerRow,
      rightSeatsPerRow,
      backSeatsCount,
      name: formValues.name,
      status: formValues.status,
    });

    if (!validation.normalizedConfig) {
      return;
    }

    setLuggageSpaces(nextLuggageSpaces);
    setGeneratedLayout(buildGeneratedLayout(validation.normalizedConfig, nextLuggageSpaces));
    setSelectedSeatId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const validation = validateSeatLayoutConfig(selectedSetting, {
      leftTotalSeats,
      rightTotalSeats,
      leftRows,
      rightRows,
      leftSeatsPerRow,
      rightSeatsPerRow,
      backSeatsCount,
      name: formValues.name,
      status: formValues.status,
    });

    if (!validation.normalizedConfig) {
      setFieldErrors(validation.fieldErrors);
      setError({
        message: "Please fix the highlighted fields before submitting.",
        errors: Object.values(validation.fieldErrors).flat(),
      });
      return;
    }

    if (!generatedLayout) {
      setFieldErrors((current) => ({
        ...current,
        layoutStructure: ["Generate the seat layout before saving."],
      }));
      setError({
        message: "Generate the seat layout before saving.",
        errors: ["Generate the seat layout before saving."],
      });
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const payload = buildSeatLayoutPayload(
        formValues,
        generatedLayout,
        validation.normalizedConfig.selectedSetting,
        validation.normalizedConfig,
      );
      const response = isEditMode
        ? await updateEntity("seat-layouts", id, payload)
        : await createEntity("seat-layouts", payload);
      const seatLayout = seatLayoutFromResponse(response);

      if (seatLayout) {
        upsertSeatLayout(seatLayout);
      }

      if (redirectTo) {
        navigate(redirectTo, {
          state: {
            notice:
              (response as { message?: string }).message ||
              "Seat layout created successfully. You can now select it while creating a bus.",
          },
        });
        return;
      }

      const nextId = getEntityId(seatLayout) || id;
      navigate(nextId ? `/seat-layouts/${nextId}` : "/seat-layouts", {
        state: {
          notice:
            (response as { message?: string }).message ||
            `Seat layout ${isEditMode ? "updated" : "created"} successfully.`,
        },
      });
    } catch (nextError) {
      const normalizedError = normalizeSeatLayoutError(nextError);
      setError(normalizedError);
      setFieldErrors(normalizedError.fieldErrors || {});
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading seat layout..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={redirectTo || "/seat-layouts"}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{pageTitle}</h1>
        </div>
      </div>

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">
              <Settings2 className="h-3.5 w-3.5" />
              Basic Setup
            </div>
            {selectedSetting ? (
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                {selectedSetting.title} • {selectedSetting.total_seat} seats
              </span>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label htmlFor="seat-setting-type" className="mb-2 block text-sm font-semibold text-slate-700">
                Seat Setting Type
              </label>
              <select
                id="seat-setting-type"
                value={selectedSettingTypeId ?? ""}
                onChange={handleSeatSettingChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">Select Setting Type</option>
                {seatSettings.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.title}
                  </option>
                ))}
              </select>
              <FieldError errors={fieldErrors.selectedSettingTypeId} />
            </div>

            <div>
              <label htmlFor="name" className="mb-2 block text-sm font-semibold text-slate-700">
                Layout Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                value={formValues.name}
                onChange={handleFormValueChange}
                placeholder="48 Seated Layout (2+3 Back 5)"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.name} />
            </div>

            <div className="lg:col-span-2">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
                <div>
                  <label htmlFor="manual-total-seat" className="mb-2 block text-sm font-semibold text-slate-700">
                    Add Custom Seat Setting
                  </label>
                  <input
                    id="manual-total-seat"
                    type="number"
                    min="1"
                    value={manualTotalSeat}
                    onChange={(event) => {
                      setManualTotalSeat(event.target.value);
                      clearFieldError("manualTotalSeat");
                    }}
                    placeholder="Enter total bus seats"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <FieldError errors={fieldErrors.manualTotalSeat} />
                </div>

                <div>
                  <div aria-hidden="true" className="mb-2 h-5" />
                  <button
                    type="button"
                    onClick={handleAddSetting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    <Plus className="h-4 w-4" />
                    Add Setting
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-600">
                <LayoutGrid className="h-3.5 w-3.5" />
                Seat Structure
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-slate-900">Define the seating split</h2>
            </div>

            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
              Total {distributedSeatTotal || 0} / {selectedSetting?.total_seat || 0}
            </span>
          </div>

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-slate-900">Left Side</p>
                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-600">
                    {resolvedSeatDraft.leftTotalSeats || 0} seats
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label htmlFor="left-total-seats" className="mb-2 block text-sm font-semibold text-slate-700">
                      Total Seats
                    </label>
                    <input
                      id="left-total-seats"
                      type="number"
                      min="0"
                      value={leftTotalSeats}
                      onChange={(event) =>
                        handleStructureStateChange(setLeftTotalSeats, "leftTotalSeats", event.target.value)
                      }
                      placeholder="32"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    />
                    <FieldError errors={fieldErrors.leftTotalSeats} />
                  </div>

                  <div>
                    <label htmlFor="left-rows" className="mb-2 block text-sm font-semibold text-slate-700">
                      Rows
                    </label>
                    <input
                      id="left-rows"
                      type="number"
                      min="0"
                      value={leftRows}
                      onChange={(event) =>
                        handleStructureStateChange(setLeftRows, "leftRows", event.target.value)
                      }
                      placeholder="16"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    />
                    <FieldError errors={fieldErrors.leftRows} />
                  </div>

                  <div>
                    <label htmlFor="left-seats-per-row" className="mb-2 block text-sm font-semibold text-slate-700">
                      Seats Per Row
                    </label>
                    <input
                      id="left-seats-per-row"
                      type="number"
                      min="1"
                      value={leftSeatsPerRow}
                      onChange={(event) =>
                        handleStructureStateChange(setLeftSeatsPerRow, "leftSeatsPerRow", event.target.value)
                      }
                      placeholder="2"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    />
                    <FieldError errors={fieldErrors.leftSeatsPerRow} />
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-slate-900">Right Side</p>
                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-600">
                    {resolvedSeatDraft.rightTotalSeats || 0} seats
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label htmlFor="right-total-seats" className="mb-2 block text-sm font-semibold text-slate-700">
                      Total Seats
                    </label>
                    <input
                      id="right-total-seats"
                      type="number"
                      min="0"
                      value={rightTotalSeats}
                      onChange={(event) =>
                        handleStructureStateChange(setRightTotalSeats, "rightTotalSeats", event.target.value)
                      }
                      placeholder="10"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    />
                    <FieldError errors={fieldErrors.rightTotalSeats} />
                  </div>

                  <div>
                    <label htmlFor="right-rows" className="mb-2 block text-sm font-semibold text-slate-700">
                      Rows
                    </label>
                    <input
                      id="right-rows"
                      type="number"
                      min="0"
                      value={rightRows}
                      onChange={(event) =>
                        handleStructureStateChange(setRightRows, "rightRows", event.target.value)
                      }
                      placeholder="4"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    />
                    <FieldError errors={fieldErrors.rightRows} />
                  </div>

                  <div>
                    <label htmlFor="right-seats-per-row" className="mb-2 block text-sm font-semibold text-slate-700">
                      Seats Per Row
                    </label>
                    <input
                      id="right-seats-per-row"
                      type="number"
                      min="1"
                      value={rightSeatsPerRow}
                      onChange={(event) =>
                        handleStructureStateChange(setRightSeatsPerRow, "rightSeatsPerRow", event.target.value)
                      }
                      placeholder="3"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    />
                    <FieldError errors={fieldErrors.rightSeatsPerRow} />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <label htmlFor="back-seats-count" className="mb-2 block text-sm font-semibold text-slate-700">
                  Back Seats Count
                </label>
                <input
                  id="back-seats-count"
                  type="number"
                  min="0"
                  value={backSeatsCount}
                  onChange={(event) =>
                    handleStructureStateChange(setBackSeatsCount, "backSeatsCount", event.target.value)
                  }
                  placeholder="5"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
                <FieldError errors={fieldErrors.backSeatsCount} />
              </div>

              <button
                type="button"
                onClick={handleGenerateLayout}
                className="inline-flex items-center justify-center gap-2 self-end rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:shadow-lg"
              >
                <LayoutGrid className="h-4 w-4" />
                Generate Seat Layout
              </button>
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Left {resolvedSeatDraft.leftTotalSeats || 0}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Right {resolvedSeatDraft.rightTotalSeats || 0}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Back {backSeatsCount || 0}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  Total {distributedSeatTotal || 0}
                </span>
              </div>
              <FieldError errors={fieldErrors.layoutStructure} />
            </div>
          </div>
        </section>

        <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">
                <BusFront className="h-3.5 w-3.5" />
                Generated Seat Layout
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-slate-900">Preview the bus layout</h2>
            </div>
          </div>

          {!generatedLayout ? (
            <div className="mt-6 rounded-[28px] border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
              <p className="text-base font-bold text-slate-700">Generate the seat layout to preview it here.</p>
              <p className="mt-2 text-sm text-slate-500">
                Once generated, seats become clickable and luggage mode can be enabled.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Seats {generatedLayout.totalSeat}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Luggage {generatedLayout.luggageSpaces.length}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Rows {generatedLayout.rows}
                </span>
              </div>

              {isLuggageMode ? (
                <div className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                  Luggage mode is active. Click any generated seat to toggle that position as luggage space and automatically shift seat numbering forward.
                </div>
              ) : selectedSeat ? (
                <div className="mt-5 rounded-3xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-800">
                  {selectedSeat.kind === "luggage"
                    ? `Selected luggage position: ${selectedSeat.id}.`
                    : `Selected seat ${selectedSeat.seatNumber} on the ${selectedSeat.section} side.`}
                </div>
              ) : null}

              <div className="mt-5 rounded-[30px] bg-gradient-to-b from-slate-50 via-white to-slate-50 p-4 shadow-inner sm:p-5">
                <div className="mx-auto max-w-5xl rounded-[30px] bg-white p-4 shadow-sm sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                        Main Preview
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                        Click seats to inspect
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsLuggageMode((current) => !current);
                        setSelectedSeatId(null);
                      }}
                      className={`inline-flex min-w-[240px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 py-3 text-sm font-extrabold shadow-lg transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                        isLuggageMode
                          ? "border border-[#6e0f1f] bg-[#5e0d1d] !text-white shadow-[#7a1124]/30 hover:bg-[#741126] focus:ring-[#7a1124]/35"
                          : "border border-[#7a1124] bg-white !text-[#7a1124] shadow-[#7a1124]/10 hover:bg-[#fff7f8] hover:!text-black focus:ring-[#7a1124]/25"
                      }`}
                    >
                      <Briefcase
                        className={`h-4 w-4 shrink-0 ${
                          isLuggageMode ? "!text-white" : "!text-[#7a1124]"
                        }`}
                      />
                      <span className={isLuggageMode ? "!text-white" : "!text-[#7a1124]"}>
                        {isLuggageMode ? "Luggage Selection On" : "Select Luggage Area"}
                      </span>
                    </button>
                  </div>

                  {/* <div className="mx-auto flex max-w-sm items-center justify-center gap-3 rounded-[24px] border border-slate-700 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white shadow-xl">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12 ring-1 ring-white/15">
                      <BusFront className="h-5 w-5 text-white" />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-200">Bus Front</p>
                      <p className="mt-0.5 text-sm font-extrabold text-white">Driver Area</p>
                    </div>
                  </div> */}

                  <div className="mt-6 rounded-[26px] bg-white/90 p-3 sm:p-4">
                    <div className="space-y-3">
                        {generatedLayout.sideRows.map((row) => (
                          <div
                            key={`side-row-${row.rowNumber}`}
                            className="rounded-[22px] bg-gradient-to-r from-white via-slate-50 to-white p-3 shadow-sm"
                          >
                            <div className="mb-3 flex items-center justify-between gap-3">
                              <span className="rounded-full bg-slate-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                                Row {row.rowNumber}
                              </span>
                            </div>

                            <div
                              className="grid items-center gap-4"
                              style={{ gridTemplateColumns: "minmax(0,1fr) 96px minmax(0,1fr)" }}
                            >
                              <div
                                className="grid gap-3"
                                style={{
                                  gridTemplateColumns: `repeat(${generatedLayout.leftSeatsPerRow}, minmax(0, 1fr))`,
                                }}
                              >
                                {row.leftCells.map((cell, index) => (
                                  <SeatButton
                                    key={cell?.id || `left-empty-${row.rowNumber}-${index}`}
                                    cell={cell}
                                    isLuggageMode={isLuggageMode}
                                    isSelected={Boolean(cell && selectedSeatId === cell.id)}
                                    onClick={handleSeatClick}
                                  />
                                ))}
                              </div>

                              <div className="flex h-20 flex-col items-center justify-center rounded-[24px] bg-gradient-to-b from-slate-50 to-white text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400 shadow-inner">
                                <span>Aisle</span>
                                <span className="mt-1 text-[10px] text-slate-300">Walkway</span>
                              </div>

                              <div
                                className="grid gap-3"
                                style={{
                                  gridTemplateColumns: `repeat(${generatedLayout.rightSeatsPerRow}, minmax(0, 1fr))`,
                                }}
                              >
                                {row.rightCells.map((cell, index) => (
                                  <SeatButton
                                    key={cell?.id || `right-empty-${row.rowNumber}-${index}`}
                                    cell={cell}
                                    isLuggageMode={isLuggageMode}
                                    isSelected={Boolean(cell && selectedSeatId === cell.id)}
                                    onClick={handleSeatClick}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {generatedLayout.backRows.length > 0 ? (
                    <div className="mt-6 rounded-[26px] bg-white/90 p-4 shadow-sm sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-slate-800">Back Seats</p>
                        </div>
                        <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                          {generatedLayout.backSeatsCount} configured
                        </span>
                      </div>

                      <div className="mt-4 space-y-3">
                        {generatedLayout.backRows.map((row) => (
                          <div
                            key={`back-row-${row.rowNumber}`}
                            className="rounded-[22px] bg-gradient-to-r from-slate-50 via-white to-slate-50 p-3 shadow-sm"
                          >
                            <div className="mb-3 flex items-center justify-between gap-3">
                              <span className="rounded-full bg-slate-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                                Back Row {row.rowNumber}
                              </span>
                            </div>
                            <div
                              className="grid gap-3"
                            style={{ gridTemplateColumns: `repeat(${row.cells.length}, minmax(0, 1fr))` }}
                          >
                              {row.cells.map((cell, index) => (
                                <SeatButton
                                  key={cell?.id || `back-empty-${row.rowNumber}-${index}`}
                                  cell={cell}
                                  isLuggageMode={isLuggageMode}
                                  isSelected={Boolean(cell && selectedSeatId === cell.id)}
                                  onClick={handleSeatClick}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          )}
        </section>

        <section className="rounded-[30px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              to={redirectTo || "/seat-layouts"}
              className="rounded-2xl bg-slate-100 px-5 py-3 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-200"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSubmitting ? "Saving..." : isEditMode ? "Update Seat Layout" : "Create Seat Layout"}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}

export default SeatLayoutForm;
