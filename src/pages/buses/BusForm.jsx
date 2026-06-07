import { useEffect, useMemo, useRef, useState } from "react";
import {
  Armchair,
  ArrowLeft,
  Briefcase,
  BusFront,
  LayoutGrid,
  LoaderCircle,
  Plus,
  Save,
  Settings2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Loader from "../../components/common/Loader";
import ErrorMessage from "../../components/common/ErrorMessage";
import { createBus, getBusById, getEntity, publishBus, updateBus } from "../../api/adminApi";
import {
  buildBusPayload,
  BUS_FIELD_LABELS,
  busFromResponse,
  normalizeBusApiError,
  normalizeBusFormValues,
  validateBusForm,
} from "./busUtils";
import {
  buildGeneratedLayout,
  buildSeatLayoutPayload,
  createCustomSeatSetting,
  defaultSeatLayoutFormValues,
  getManualSeatSettingError,
  getSuggestedLayoutName,
  normalizeSeatLayoutEditorState,
  resolveSeatStructureDraft,
  seatLayoutFromResponse,
  STATIC_SEAT_SETTINGS,
  validateSeatLayoutConfig,
} from "../seat-layouts/seatLayoutUtils";

const defaultBusValues = {
  busName: "",
  busNumber: "",
  totalSeats: "",
  amenities: "",
};

function getDefaultSeatLayoutState() {
  return {
    formValues: { ...defaultSeatLayoutFormValues },
    seatSettings: [...STATIC_SEAT_SETTINGS],
    selectedSettingTypeId: null,
    manualTotalSeat: "",
    leftTotalSeats: "",
    rightTotalSeats: "",
    leftRows: "",
    rightRows: "",
    leftSeatsPerRow: "2",
    rightSeatsPerRow: "3",
    backSeatsCount: "0",
    generatedLayout: null,
    isLuggageMode: false,
    luggageSpaces: [],
    selectedSeatId: null,
    hasCustomName: false,
  };
}

function getSeatLayoutStateFromRecord(layout) {
  const nextState = normalizeSeatLayoutEditorState(layout);
  const nextSetting =
    nextState.seatSettings.find((option) => option.id === nextState.selectedSettingTypeId) || null;
  const nextSuggestedName = getSuggestedLayoutName(
    nextSetting?.title || "",
    nextState.leftSeatsPerRow,
    nextState.rightSeatsPerRow,
    nextState.backSeatsCount,
  );
  let generatedLayout = null;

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
      status: "active",
    });

    if (validation.normalizedConfig) {
      generatedLayout = buildGeneratedLayout(validation.normalizedConfig, nextState.luggageSpaces);
    }
  }

  return {
    ...nextState,
    generatedLayout,
    isLuggageMode: false,
    selectedSeatId: null,
    hasCustomName: Boolean(
      nextState.formValues.name && nextState.formValues.name !== nextSuggestedName,
    ),
  };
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

function SeatButton({ cell, isLuggageMode, isSelected, onClick }) {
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

function BusForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [busValues, setBusValues] = useState(defaultBusValues);
  const [seatLayoutState, setSeatLayoutState] = useState(getDefaultSeatLayoutState);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingLayout, setIsGeneratingLayout] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const generateLayoutTimeoutRef = useRef(null);
  const generatedLayoutSectionRef = useRef(null);

  const pageTitle = useMemo(() => (isEditMode ? "Edit Bus" : "Create Bus"), [isEditMode]);
  const selectedSetting = useMemo(
    () =>
      seatLayoutState.seatSettings.find(
        (option) => option.id === seatLayoutState.selectedSettingTypeId,
      ) || null,
    [seatLayoutState.seatSettings, seatLayoutState.selectedSettingTypeId],
  );
  const resolvedSeatDraft = useMemo(
    () =>
      resolveSeatStructureDraft({
        leftTotalSeats: seatLayoutState.leftTotalSeats,
        rightTotalSeats: seatLayoutState.rightTotalSeats,
        leftRows: seatLayoutState.leftRows,
        rightRows: seatLayoutState.rightRows,
        leftSeatsPerRow: seatLayoutState.leftSeatsPerRow,
        rightSeatsPerRow: seatLayoutState.rightSeatsPerRow,
        backSeatsCount: seatLayoutState.backSeatsCount,
      }),
    [
      seatLayoutState.backSeatsCount,
      seatLayoutState.leftRows,
      seatLayoutState.leftSeatsPerRow,
      seatLayoutState.leftTotalSeats,
      seatLayoutState.rightRows,
      seatLayoutState.rightSeatsPerRow,
      seatLayoutState.rightTotalSeats,
    ],
  );
  const suggestedLayoutName = useMemo(
    () =>
      getSuggestedLayoutName(
        selectedSetting?.title || "",
        seatLayoutState.leftSeatsPerRow,
        seatLayoutState.rightSeatsPerRow,
        seatLayoutState.backSeatsCount,
      ),
    [
      seatLayoutState.backSeatsCount,
      seatLayoutState.leftSeatsPerRow,
      seatLayoutState.rightSeatsPerRow,
      selectedSetting,
    ],
  );
  const selectedSeat = useMemo(
    () =>
      seatLayoutState.generatedLayout?.seatCells.find(
        (cell) => cell.id === seatLayoutState.selectedSeatId,
      ) || null,
    [seatLayoutState.generatedLayout, seatLayoutState.selectedSeatId],
  );

  useEffect(() => {
    if (!suggestedLayoutName) {
      return;
    }

    setSeatLayoutState((current) => {
      if (current.hasCustomName && String(current.formValues.name || "").trim()) {
        return current;
      }

      if (current.formValues.name === suggestedLayoutName) {
        return current;
      }

      return {
        ...current,
        formValues: {
          ...current.formValues,
          name: suggestedLayoutName,
        },
      };
    });
  }, [suggestedLayoutName]);

  useEffect(() => {
    const normalizedRows = Number(seatLayoutState.leftRows);
    const normalizedSeatsPerRow = Number(seatLayoutState.leftSeatsPerRow);

    if (normalizedRows > 0 && normalizedSeatsPerRow > 0) {
      const nextTotal = String(normalizedRows * normalizedSeatsPerRow);

      setSeatLayoutState((current) =>
        current.leftTotalSeats === nextTotal
          ? current
          : {
              ...current,
              leftTotalSeats: nextTotal,
            },
      );
    }
  }, [seatLayoutState.leftRows, seatLayoutState.leftSeatsPerRow]);

  useEffect(() => {
    const normalizedRows = Number(seatLayoutState.rightRows);
    const normalizedSeatsPerRow = Number(seatLayoutState.rightSeatsPerRow);

    if (normalizedRows > 0 && normalizedSeatsPerRow > 0) {
      const nextTotal = String(normalizedRows * normalizedSeatsPerRow);

      setSeatLayoutState((current) =>
        current.rightTotalSeats === nextTotal
          ? current
          : {
              ...current,
              rightTotalSeats: nextTotal,
            },
      );
    }
  }, [seatLayoutState.rightRows, seatLayoutState.rightSeatsPerRow]);

  useEffect(() => {
    const derivedTotalSeats =
      seatLayoutState.generatedLayout?.totalSeat ||
      selectedSetting?.total_seat ||
      resolvedSeatDraft.distributedSeatTotal;

    setBusValues((current) => {
      const nextTotalSeats = derivedTotalSeats ? String(derivedTotalSeats) : "";

      if (current.totalSeats === nextTotalSeats) {
        return current;
      }

      return {
        ...current,
        totalSeats: nextTotalSeats,
      };
    });
  }, [
    resolvedSeatDraft.distributedSeatTotal,
    seatLayoutState.generatedLayout,
    selectedSetting,
  ]);

  useEffect(() => {
    async function loadForm() {
      setIsLoading(true);
      setError(null);

      try {
        if (!isEditMode) {
          setBusValues(defaultBusValues);
          setSeatLayoutState(getDefaultSeatLayoutState());
          return;
        }

        const busResponse = await getBusById(id);
        const nextBus = busFromResponse(busResponse);
        const normalizedBus = normalizeBusFormValues(nextBus);
        let seatLayoutRecord =
          typeof nextBus?.seatLayout === "object"
            ? nextBus.seatLayout
            : typeof nextBus?.seatLayoutId === "object"
              ? nextBus.seatLayoutId
              : null;

        if (!seatLayoutRecord && normalizedBus.seatLayout) {
          try {
            const seatLayoutResponse = await getEntity("seat-layouts", normalizedBus.seatLayout);
            seatLayoutRecord = seatLayoutFromResponse(seatLayoutResponse);
          } catch {
            seatLayoutRecord = null;
          }
        }

        setBusValues({
          busName: normalizedBus.busName,
          busNumber: normalizedBus.busNumber,
          totalSeats: normalizedBus.totalSeats,
          amenities: normalizedBus.amenities,
        });
        setSeatLayoutState(
          seatLayoutRecord
            ? getSeatLayoutStateFromRecord(seatLayoutRecord)
            : getDefaultSeatLayoutState(),
        );
      } catch (nextError) {
        setError(normalizeBusApiError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadForm();
  }, [id, isEditMode]);

  useEffect(() => {
    return () => {
      if (generateLayoutTimeoutRef.current) {
        window.clearTimeout(generateLayoutTimeoutRef.current);
      }
    };
  }, []);

  function clearFieldError(fieldName) {
    setFieldErrors((current) => {
      if (!current[fieldName]) {
        return current;
      }

      const nextErrors = { ...current };
      delete nextErrors[fieldName];
      return nextErrors;
    });
  }

  function handleBusChange(event) {
    const { name, value } = event.target;

    setBusValues((current) => ({
      ...current,
      [name]: value,
    }));
    setError(null);
    clearFieldError(name);
  }

  function handleSeatLayoutFieldChange(event) {
    const { name, value } = event.target;

    setSeatLayoutState((current) => ({
      ...current,
      formValues: {
        ...current.formValues,
        [name]: value,
      },
      hasCustomName: name === "name" ? true : current.hasCustomName,
    }));
    setError(null);
    clearFieldError(name);
  }

  function handleSeatSettingChange(event) {
    const rawValue = event.target.value;
    const nextId = rawValue === "" ? null : Number(rawValue);

    setSeatLayoutState((current) => ({
      ...current,
      selectedSettingTypeId: nextId !== null && Number.isFinite(nextId) ? nextId : null,
      generatedLayout: null,
      isLuggageMode: false,
      selectedSeatId: null,
      luggageSpaces: [],
    }));
    setError(null);
    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors.selectedSettingTypeId;
      delete nextErrors.layoutStructure;
      return nextErrors;
    });
  }

  function handleStructureStateChange(fieldName, value) {
    setSeatLayoutState((current) => ({
      ...current,
      [fieldName]: value,
      generatedLayout: null,
      isLuggageMode: false,
      selectedSeatId: null,
      luggageSpaces: [],
    }));
    setError(null);
    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors[fieldName];
      delete nextErrors.layoutStructure;
      return nextErrors;
    });
  }

  function handleAddSetting() {
    const manualError = getManualSeatSettingError(
      seatLayoutState.manualTotalSeat,
      seatLayoutState.seatSettings,
    );

    if (manualError) {
      setFieldErrors((current) => ({
        ...current,
        manualTotalSeat: [manualError],
      }));
      return;
    }

    const nextSeatCount = Number(seatLayoutState.manualTotalSeat);
    const nextOption = createCustomSeatSetting(nextSeatCount, seatLayoutState.seatSettings);

    setSeatLayoutState((current) => ({
      ...current,
      seatSettings: [...current.seatSettings, nextOption],
      selectedSettingTypeId: nextOption.id,
      manualTotalSeat: "",
      generatedLayout: null,
      isLuggageMode: false,
      selectedSeatId: null,
      luggageSpaces: [],
    }));
    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors.manualTotalSeat;
      delete nextErrors.selectedSettingTypeId;
      return nextErrors;
    });
  }

  function getLayoutValidation() {
    return validateSeatLayoutConfig(selectedSetting, {
      leftTotalSeats: seatLayoutState.leftTotalSeats,
      rightTotalSeats: seatLayoutState.rightTotalSeats,
      leftRows: seatLayoutState.leftRows,
      rightRows: seatLayoutState.rightRows,
      leftSeatsPerRow: seatLayoutState.leftSeatsPerRow,
      rightSeatsPerRow: seatLayoutState.rightSeatsPerRow,
      backSeatsCount: seatLayoutState.backSeatsCount,
      name: seatLayoutState.formValues.name,
      status: "active",
    });
  }

  function handleGenerateLayout() {
    if (isGeneratingLayout) {
      return;
    }

    setIsGeneratingLayout(true);

    if (generateLayoutTimeoutRef.current) {
      window.clearTimeout(generateLayoutTimeoutRef.current);
    }

    generateLayoutTimeoutRef.current = window.setTimeout(() => {
      const validation = getLayoutValidation();

      if (!validation.normalizedConfig) {
        setFieldErrors((current) => ({
          ...current,
          ...validation.fieldErrors,
        }));
        setError({
          message: "Please fix the highlighted fields before generating the seat layout.",
          errors: Object.entries(validation.fieldErrors).flatMap(([field, messages]) =>
            messages.map((message) => `${BUS_FIELD_LABELS[field] || field}: ${message}`),
          ),
        });
        setIsGeneratingLayout(false);
        return;
      }

      const nextLayout = buildGeneratedLayout(
        validation.normalizedConfig,
        seatLayoutState.luggageSpaces,
      );

      setSeatLayoutState((current) => ({
        ...current,
        generatedLayout: nextLayout,
        isLuggageMode: false,
        selectedSeatId: null,
      }));
      window.requestAnimationFrame(() => {
        generatedLayoutSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
        window.setTimeout(() => {
          window.scrollBy({
            top: window.innerHeight * 0.45,
            behavior: "smooth",
          });
        }, 250);
      });
      setError(null);
      setFieldErrors((current) => {
        const nextErrors = { ...current };
        delete nextErrors.layoutStructure;
        return nextErrors;
      });
      setIsGeneratingLayout(false);
      generateLayoutTimeoutRef.current = null;
    }, 500);
  }

  function handleSeatClick(cell) {
    if (!seatLayoutState.generatedLayout) {
      return;
    }

    if (!seatLayoutState.isLuggageMode) {
      setSeatLayoutState((current) => ({
        ...current,
        selectedSeatId: current.selectedSeatId === cell.id ? null : cell.id,
      }));
      return;
    }

    const nextLuggageSpaces = seatLayoutState.luggageSpaces.includes(cell.id)
      ? seatLayoutState.luggageSpaces.filter((entry) => entry !== cell.id)
      : [...seatLayoutState.luggageSpaces, cell.id];
    const validation = getLayoutValidation();

    if (!validation.normalizedConfig) {
      return;
    }

    setSeatLayoutState((current) => ({
      ...current,
      luggageSpaces: nextLuggageSpaces,
      generatedLayout: buildGeneratedLayout(validation.normalizedConfig, nextLuggageSpaces),
      selectedSeatId: null,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const busValidationErrors = validateBusForm(busValues);
    const layoutValidation = getLayoutValidation();

    if (
      Object.keys(busValidationErrors).length > 0 ||
      !layoutValidation.normalizedConfig
    ) {
      const nextFieldErrors = {
        ...busValidationErrors,
        ...(layoutValidation.fieldErrors || {}),
      };

      setFieldErrors(nextFieldErrors);
      setError({
        message: "Please fix the highlighted fields before submitting.",
        errors: Object.entries(nextFieldErrors).flatMap(([field, messages]) =>
          messages.map((message) => `${BUS_FIELD_LABELS[field] || field}: ${message}`),
        ),
      });
      return;
    }

    if (!seatLayoutState.generatedLayout) {
      setFieldErrors((current) => ({
        ...current,
        layoutStructure: ["Generate the seat layout before saving the bus."],
      }));
      setError({
        message: "Generate the seat layout before saving the bus.",
        errors: ["Generate the seat layout before saving the bus."],
      });
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const seatLayoutPayload = buildSeatLayoutPayload(
        {
          ...seatLayoutState.formValues,
          status: "active",
        },
        seatLayoutState.generatedLayout,
        layoutValidation.normalizedConfig.selectedSetting,
        layoutValidation.normalizedConfig,
      );
      delete seatLayoutPayload.status;
      const payload = buildBusPayload(busValues, seatLayoutPayload);
      const response = isEditMode ? await updateBus(id, payload) : await createBus(payload);
      const nextBus = busFromResponse(response);
      const nextId = nextBus?._id || nextBus?.id || id;
      let notice = response.message || `Bus ${isEditMode ? "updated" : "created"} successfully.`;

      if (!isEditMode && nextId) {
        const publishResponse = await publishBus(nextId);
        notice = publishResponse?.message || "Bus created and published successfully.";
      }

      navigate(nextId ? `/buses/${nextId}` : "/buses", {
        state: {
          notice,
        },
      });
    } catch (nextError) {
      const normalizedError = normalizeBusApiError(nextError);
      setError(normalizedError);
      setFieldErrors(normalizedError.fieldErrors || {});
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label={`Loading bus ${isEditMode ? "details" : "form"}...`} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel py-5 text-white">
        <div className="absolute -left-10 top-0 h-32 w-32 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-36 w-36 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-2xl">
            <span className="section-kicker">Fleet builder</span>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">{pageTitle}</h1>
            <p className="mt-2 max-w-xl text-sm text-sky-100/82">
              Create the bus and configure its seat layout in the same workflow.
            </p>
          </div>
          <Link
            to="/buses"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to="/buses" className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm">
          Buses
        </div>
      </div>

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="glass-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Bus Details</h2>
              <p className="mt-1 text-sm text-slate-500">
                Fill in the main fleet record before publishing.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              Single Flow Setup
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="busName" className="mb-2 block text-sm font-semibold text-slate-700">
                Bus Name
              </label>
              <input
                id="busName"
                name="busName"
                type="text"
                value={busValues.busName}
                onChange={handleBusChange}
                placeholder="Volvo Executive"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.busName} />
            </div>

            <div>
              <label htmlFor="busNumber" className="mb-2 block text-sm font-semibold text-slate-700">
                Bus Number
              </label>
              <input
                id="busNumber"
                name="busNumber"
                type="text"
                value={busValues.busNumber}
                onChange={handleBusChange}
                placeholder="BUS-102"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.busNumber} />
            </div>

            <div>
              <label htmlFor="totalSeats" className="mb-2 block text-sm font-semibold text-slate-700">
                Total Seats
              </label>
              <input
                id="totalSeats"
                name="totalSeats"
                type="text"
                value={busValues.totalSeats}
                readOnly
                placeholder="Generated from layout"
                className="w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 outline-none"
              />
              <p className="mt-2 text-xs text-slate-400">
                This value is derived from the seat layout builder below.
              </p>
              <FieldError errors={fieldErrors.totalSeats} />
            </div>

            <div>
              <label htmlFor="amenities" className="mb-2 block text-sm font-semibold text-slate-700">
                Amenities
              </label>
              <input
                id="amenities"
                name="amenities"
                type="text"
                value={busValues.amenities}
                onChange={handleBusChange}
                placeholder="AC, Charging Point, Water Bottle"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <p className="mt-2 text-xs text-slate-400">Separate multiple amenities with commas.</p>
              <FieldError errors={fieldErrors.amenities} />
            </div>
          </div>
        </section>

        <section
          ref={generatedLayoutSectionRef}
          className="glass-panel p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">
              <Settings2 className="h-3.5 w-3.5" />
              Seat Layout Setup
            </div>
            {selectedSetting ? (
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                {seatLayoutState.generatedLayout
                  ? `${seatLayoutState.generatedLayout.totalSeat} seats`
                  : `${selectedSetting.title} template`}
              </span>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div>
              <label htmlFor="manualTotalSeat" className="mb-2 block text-sm font-semibold text-slate-700">
                Seat Setting Type
              </label>
              <select
                id="seat-setting-type"
                value={seatLayoutState.selectedSettingTypeId ?? ""}
                onChange={handleSeatSettingChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">Select Setting Type</option>
                {seatLayoutState.seatSettings.map((option) => (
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
                value={seatLayoutState.formValues.name}
                onChange={handleSeatLayoutFieldChange}
                placeholder="40 Seated Layout (2+3)"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.name} />
            </div>

            <div>
              <label htmlFor="manualTotalSeat" className="mb-2 block text-sm font-semibold text-slate-700">
                Add Custom Seat Count
              </label>
              <div className="flex gap-3">
                <input
                  id="manualTotalSeat"
                  type="number"
                  min="1"
                  value={seatLayoutState.manualTotalSeat}
                  onChange={(event) =>
                    setSeatLayoutState((current) => ({
                      ...current,
                      manualTotalSeat: event.target.value,
                    }))
                  }
                  placeholder="48"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={handleAddSetting}
                  className="inline-flex items-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </div>
              <FieldError errors={fieldErrors.manualTotalSeat} />
            </div>
          </div>

          <div className="mt-6 space-y-4">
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
                      value={seatLayoutState.leftTotalSeats}
                      onChange={(event) =>
                        handleStructureStateChange("leftTotalSeats", event.target.value)
                      }
                      placeholder="16"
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
                      value={seatLayoutState.leftRows}
                      onChange={(event) =>
                        handleStructureStateChange("leftRows", event.target.value)
                      }
                      placeholder="8"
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
                      value={seatLayoutState.leftSeatsPerRow}
                      onChange={(event) =>
                        handleStructureStateChange("leftSeatsPerRow", event.target.value)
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
                      value={seatLayoutState.rightTotalSeats}
                      onChange={(event) =>
                        handleStructureStateChange("rightTotalSeats", event.target.value)
                      }
                      placeholder="24"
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
                      value={seatLayoutState.rightRows}
                      onChange={(event) =>
                        handleStructureStateChange("rightRows", event.target.value)
                      }
                      placeholder="8"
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
                      value={seatLayoutState.rightSeatsPerRow}
                      onChange={(event) =>
                        handleStructureStateChange("rightSeatsPerRow", event.target.value)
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
                  value={seatLayoutState.backSeatsCount}
                  onChange={(event) =>
                    handleStructureStateChange("backSeatsCount", event.target.value)
                  }
                  placeholder="5"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
                <FieldError errors={fieldErrors.backSeatsCount} />
              </div>

              <button
                type="button"
                onClick={handleGenerateLayout}
                disabled={isGeneratingLayout}
                className="inline-flex items-center justify-center gap-2 self-end rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-80"
              >
                {isGeneratingLayout ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <LayoutGrid className="h-4 w-4" />
                )}
                {isGeneratingLayout ? "Generating..." : "Generate Seat Layout"}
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
                  Back {seatLayoutState.backSeatsCount || 0}
                </span>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  Total {resolvedSeatDraft.distributedSeatTotal || 0}
                </span>
              </div>
              <FieldError errors={fieldErrors.layoutStructure} />
            </div>
          </div>
        </section>

        <section className="glass-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">
                <BusFront className="h-3.5 w-3.5" />
                Generated Seat Layout
              </div>
              <h2 className="mt-3 text-lg font-extrabold text-slate-900">Preview the bus layout</h2>
            </div>
          </div>

          {!seatLayoutState.generatedLayout ? (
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
                  Seats {seatLayoutState.generatedLayout.totalSeat}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Luggage {seatLayoutState.generatedLayout.luggageSpaces.length}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Rows {seatLayoutState.generatedLayout.rows}
                </span>
              </div>

              {seatLayoutState.isLuggageMode ? (
                <div className="mt-5 rounded-3xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                  Luggage mode is active. Click any generated seat to toggle that position as luggage space.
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
                      onClick={() =>
                        setSeatLayoutState((current) => ({
                          ...current,
                          isLuggageMode: !current.isLuggageMode,
                          selectedSeatId: null,
                        }))
                      }
                      className={`inline-flex min-w-[240px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 py-3 text-sm font-extrabold shadow-lg transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                        seatLayoutState.isLuggageMode
                          ? "border border-[#6e0f1f] bg-[#5e0d1d] !text-white shadow-[#7a1124]/30 hover:bg-[#741126] focus:ring-[#7a1124]/35"
                          : "border border-[#7a1124] bg-white !text-[#7a1124] shadow-[#7a1124]/10 hover:bg-[#fff7f8] hover:!text-black focus:ring-[#7a1124]/25"
                      }`}
                    >
                      <Briefcase
                        className={`h-4 w-4 shrink-0 ${
                          seatLayoutState.isLuggageMode ? "!text-white" : "!text-[#7a1124]"
                        }`}
                      />
                      <span className={seatLayoutState.isLuggageMode ? "!text-white" : "!text-[#7a1124]"}>
                        {seatLayoutState.isLuggageMode ? "Luggage Selection On" : "Select Luggage Area"}
                      </span>
                    </button>
                  </div>

                  <div className="mt-6 rounded-[26px] bg-white/90 p-3 sm:p-4">
                    <div className="space-y-3">
                      {seatLayoutState.generatedLayout.sideRows.map((row) => (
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
                                gridTemplateColumns: `repeat(${seatLayoutState.generatedLayout.leftSeatsPerRow}, minmax(0, 1fr))`,
                              }}
                            >
                              {row.leftCells.map((cell, index) => (
                                <SeatButton
                                  key={cell?.id || `left-empty-${row.rowNumber}-${index}`}
                                  cell={cell}
                                  isLuggageMode={seatLayoutState.isLuggageMode}
                                  isSelected={Boolean(cell && seatLayoutState.selectedSeatId === cell.id)}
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
                                gridTemplateColumns: `repeat(${seatLayoutState.generatedLayout.rightSeatsPerRow}, minmax(0, 1fr))`,
                              }}
                            >
                              {row.rightCells.map((cell, index) => (
                                <SeatButton
                                  key={cell?.id || `right-empty-${row.rowNumber}-${index}`}
                                  cell={cell}
                                  isLuggageMode={seatLayoutState.isLuggageMode}
                                  isSelected={Boolean(cell && seatLayoutState.selectedSeatId === cell.id)}
                                  onClick={handleSeatClick}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {seatLayoutState.generatedLayout.backRows.length > 0 ? (
                    <div className="mt-6 rounded-[26px] bg-white/90 p-4 shadow-sm sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-slate-800">Back Seats</p>
                        </div>
                        <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                          {seatLayoutState.generatedLayout.backSeatsCount} configured
                        </span>
                      </div>

                      <div className="mt-4 space-y-3">
                        {seatLayoutState.generatedLayout.backRows.map((row) => (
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
                                  isLuggageMode={seatLayoutState.isLuggageMode}
                                  isSelected={Boolean(cell && seatLayoutState.selectedSeatId === cell.id)}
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

        <section className="glass-panel p-6">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link to="/buses" className="secondary-button">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSubmitting ? "Saving..." : isEditMode ? "Update Bus" : "Create Bus"}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}

export default BusForm;
